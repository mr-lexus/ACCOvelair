use crate::{
    platform::{GRAPHICS_SIZE, Pages, wide_field},
    signals::{Counter, Lights, Phase, decode_physics, decode_status},
};
use acc_data::{Metrics, PHYSICS_END, PageView, STATIC_END};
use serde::Serialize;
use spatial::{LapPath, Point3};
use std::sync::{
    OnceLock,
    atomic::{AtomicU64, Ordering},
};
use std::time::{Duration, Instant};

#[path = "acc_data.rs"]
mod acc_data;
#[path = "spatial.rs"]
mod spatial;
pub use spatial::TrackPath;

pub fn now_ms() -> u64 {
    static START: OnceLock<Instant> = OnceLock::new();
    START.get_or_init(Instant::now).elapsed().as_millis() as u64
}
#[derive(Clone, Default, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub phase: Phase,
    pub car_model: String,
    pub tc_active: Option<bool>,
    pub abs_active: Option<bool>,
    pub last_rise_ms: Option<u64>,
    pub received: u64,
    pub skipped: u64,
    pub max_interval_ms: u64,
    pub sample_ms: Option<u64>,
    pub source_epoch: u64,
    pub sample: Option<Metrics>,
    pub track_path_id: Option<u64>,
    #[serde(skip)]
    pub track_path: Option<TrackPath>,
}
#[derive(Default)]
pub struct Feed {
    physics: Counter,
    graphics: Counter,
    lights: Lights,
    available_lights: [bool; 2],
    previous: [bool; 2],
    last_rise: Option<u64>,
    live_sample: bool,
    status: Phase,
    pub car: String,
    track: String,
    max_rpm: Option<i32>,
    session: Option<(i32, i32)>,
    epoch: u64,
    metrics: Metrics,
    physics_ms: Option<u64>,
    graphics_ms: Option<u64>,
    wheels: Option<[Point3; 4]>,
    next_positions: u64,
    path: LapPath,
}
impl Feed {
    fn graphics(&mut self, id: u32, state: Phase, now: u64) -> bool {
        let old_seen = self.graphics.seen;
        let changed = self.graphics.track(id, now);
        if (changed && old_seen > 0 && self.graphics.seen == 1)
            || (self.status != state && matches!(state, Phase::Waiting | Phase::Replay))
        {
            self.reset_session();
        } else if state == Phase::Paused && self.status != Phase::Paused {
            self.next_epoch();
        }
        self.status = state;
        if !matches!(state, Phase::Live | Phase::Demo) {
            self.clear_live();
        }
        changed
    }

    fn clear_live(&mut self) {
        self.previous = [false; 2];
        self.lights = Lights::default();
        self.available_lights = [false; 2];
        self.last_rise = None;
        self.live_sample = false;
        self.physics_ms = None;
        self.graphics_ms = None;
        self.wheels = None;
        self.metrics = Metrics::default();
        self.path.break_continuity();
        self.next_positions = 0;
    }

    fn next_epoch(&mut self) {
        static LAST_EPOCH: AtomicU64 = AtomicU64::new(0);
        self.epoch = LAST_EPOCH.fetch_add(1, Ordering::Relaxed) + 1;
    }

    fn reset_session(&mut self) {
        self.next_epoch();
        self.clear_live();
        self.path = LapPath::default();
        self.session = None;
    }

    fn physics_packet(&mut self, id: u32, values: [Option<bool>; 2], now: u64) -> bool {
        let old_seen = self.physics.seen;
        if !self.physics.track(id, now) {
            return false;
        }
        if old_seen > 0 && self.physics.seen == 1 {
            self.reset_session();
        }
        if self.physics.seen < 2
            || self.graphics.seen < 2
            || !matches!(self.status, Phase::Live | Phase::Demo)
            || !self.graphics.fresh(now)
        {
            return false;
        }
        if self.epoch == 0 {
            self.next_epoch();
        }
        let active = values.map(|state| state == Some(true));
        if active
            .iter()
            .zip(self.previous)
            .any(|(on, old)| *on && !old)
        {
            self.last_rise = Some(now);
        }
        self.previous = active;
        self.available_lights = values.map(|state| state.is_some());
        self.lights.observe(now, values);
        self.live_sample = true;
        true
    }

    #[cfg(test)]
    fn physics(&mut self, id: u32, values: [bool; 2], now: u64) {
        self.physics_packet(id, values.map(Some), now);
    }

    fn read_physics(&mut self, raw: &[u8], full: bool, now: u64) {
        if let Some((id, values)) = decode_physics(raw)
            && self.physics_packet(id, values, now)
            && full
        {
            let page = PageView(raw);
            self.physics_ms = Some(now);
            self.metrics.update_physics(&page);
            self.wheels = page.wheel_contacts();
        }
    }

    fn read_graphics(&mut self, raw: &[u8], full: bool, now: u64) {
        let page = PageView(raw);
        let state = decode_status(raw).unwrap_or(Phase::Unsupported);
        let Some(id) = page.id() else {
            return;
        };
        if !self.graphics(id, state, now) || !full || state != Phase::Live {
            return;
        }
        let session = page.session_key();
        if self.session.is_some() && self.session != session {
            self.reset_session();
        }
        self.session = session;
        let previous_lap = self.metrics.lap;
        self.metrics.update_graphics(&page);
        if matches!((previous_lap, self.metrics.lap), (Some(before), Some(after)) if after < before)
        {
            self.reset_session();
            self.session = session;
            self.metrics.update_graphics(&page);
        }
        self.graphics_ms = Some(now);

        let eligible = self.metrics.valid_lap == Some(true) && page.player_in_pit() == Some(false);
        if !eligible {
            self.path.cancel_recording();
        }
        if now < self.next_positions {
            return;
        }
        self.next_positions = now + 50;
        let spatial = page.spatial();
        self.path.observe(
            self.metrics.lap,
            self.metrics.progress,
            eligible,
            spatial.as_ref().map(|frame| frame.player_point()),
            now,
        );
        self.metrics.cars = spatial.as_ref().map(|frame| frame.map_cars());
        self.metrics.radar = self
            .physics_ms
            .filter(|age| now.saturating_sub(*age) <= 100)
            .and(self.wheels)
            .and_then(|wheels| spatial?.radar_cars(wheels));
    }

    pub fn snapshot(&mut self, now: u64) -> Snapshot {
        let mut phase = self.status;
        if matches!(phase, Phase::Live | Phase::Demo)
            && !(self.live_sample && self.physics.fresh(now) && self.graphics.fresh(now))
        {
            phase = Phase::Stale;
            if self.live_sample {
                self.next_epoch();
                self.clear_live();
            }
        }
        let active = matches!(phase, Phase::Live | Phase::Demo);
        let lights = self.lights.at(now);
        let live_metrics_ms = self.physics_ms.filter(|ms| {
            phase == Phase::Live
                && now.saturating_sub(*ms) < 350
                && self
                    .graphics_ms
                    .is_some_and(|last| now.saturating_sub(last) < 350)
        });
        let sample = live_metrics_ms.map(|_| {
            let mut data = self.metrics.clone();
            data.max_rpm = self.max_rpm;
            data
        });
        let track_path = self.path.path.clone();
        Snapshot {
            phase,
            car_model: self.car.clone(),
            tc_active: (active && self.available_lights[0]).then_some(lights[0]),
            abs_active: (active && self.available_lights[1]).then_some(lights[1]),
            last_rise_ms: self.last_rise,
            received: self.physics.seen,
            skipped: self.physics.skipped,
            max_interval_ms: self.physics.max_interval,
            sample_ms: if phase == Phase::Demo {
                self.physics_ms
            } else {
                live_metrics_ms
            },
            source_epoch: self.epoch,
            sample,
            track_path_id: track_path.as_ref().map(|path| path.id),
            track_path,
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Layout {
    Legacy,
    Extended,
}

pub struct AccSource {
    pages: Option<Pages>,
    pub feed: Feed,
    next_open: u64,
    next_graphics: u64,
    next_info: u64,
    next_physics_data: u64,
    layout: Option<Layout>,
}
impl AccSource {
    pub fn new() -> Self {
        Self {
            pages: None,
            feed: Feed::default(),
            next_open: 0,
            next_graphics: 0,
            next_info: 0,
            next_physics_data: 0,
            layout: None,
        }
    }
    pub fn poll(&mut self, now: u64) {
        if self.pages.is_none() && now >= self.next_open {
            self.next_open = now + 500;
            self.pages = Pages::open().ok();
        }
        let Some(pages) = &self.pages else { return };
        if now >= self.next_info {
            self.next_info = now + 250;
            if let Some(raw) = pages.info.stable::<STATIC_END>() {
                let version = wide_field(&raw[..30]);
                let car = wide_field(&raw[68..134]);
                let track = wide_field(&raw[134..200]);
                let layout = match version.as_str() {
                    "1.8" => Some(Layout::Legacy),
                    "1.8.12" | "1.9" => Some(Layout::Extended),
                    _ => None,
                };
                if self.feed.car != car || self.feed.track != track || layout != self.layout {
                    self.feed = Feed::default();
                }
                self.layout = layout;
                self.feed.car = car;
                self.feed.track = track;
                self.feed.max_rpm = PageView(&raw).integer(412, 1_000..=20_000);
                if self.layout.is_none() {
                    self.feed.status = if version.is_empty() {
                        Phase::Waiting
                    } else {
                        Phase::Unsupported
                    };
                }
            }
        }
        let Some(layout) = self.layout else {
            return;
        };
        if now >= self.next_graphics {
            self.next_graphics = now + 10;
            if layout == Layout::Extended
                && let Some(raw) = pages.graphics.stable::<GRAPHICS_SIZE>()
            {
                self.feed.read_graphics(&raw, true, now);
            } else if let Some(raw) = pages.graphics.stable::<8>() {
                self.feed.read_graphics(&raw, false, now);
            }
        }
        if layout == Layout::Extended
            && now >= self.next_physics_data
            && let Some(raw) = pages.physics.stable::<PHYSICS_END>()
        {
            self.next_physics_data = now + 8;
            self.feed.read_physics(&raw, true, now);
        } else if let Some(raw) = pages.physics.stable::<256>() {
            self.feed.read_physics(&raw, false, now);
        }
        // A stopped producer may leave its mappings alive while this reader holds a handle.
        if self.feed.status == Phase::Live
            && now.saturating_sub(self.feed.graphics.changed_at) > 1200
        {
            let car = std::mem::take(&mut self.feed.car);
            *self = Self::new();
            self.feed.car = car;
            self.feed.status = Phase::Stale;
        }
    }
}
pub fn demo(feed: &mut Feed, elapsed: u64, now: u64) {
    feed.car = "demo_gt3".into();
    feed.graphics((elapsed / 10) as u32, Phase::Demo, now);
    let cycle = elapsed % 4800;
    if feed.physics_packet(
        (elapsed / 2) as u32,
        [
            Some((600..1050).contains(&cycle) || (3400..3880).contains(&cycle)),
            Some((2050..2550).contains(&cycle) || (3400..3880).contains(&cycle)),
        ],
        now,
    ) {
        feed.physics_ms = Some(elapsed);
    }
}
pub struct TimerResolution;
impl TimerResolution {
    pub fn start() -> Option<Self> {
        (unsafe { windows_sys::Win32::Media::timeBeginPeriod(1) } == 0).then_some(Self)
    }
}
impl Drop for TimerResolution {
    fn drop(&mut self) {
        unsafe {
            windows_sys::Win32::Media::timeEndPeriod(1);
        }
    }
}
pub fn sleep_until(deadline: Instant) {
    std::thread::sleep(
        deadline
            .saturating_duration_since(Instant::now())
            .min(Duration::from_millis(100)),
    );
}
#[cfg(test)]
#[path = "mapping_test.rs"]
mod mapping_test;
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn pause_replay_stale_and_reconnect_clear_active_lights() {
        let mut f = Feed::default();
        f.graphics(0, Phase::Live, 0);
        f.physics(3, [false, false], 0);
        f.graphics(1, Phase::Live, 1);
        f.physics(4, [true, false], 1);
        assert_eq!(f.snapshot(2).tc_active, Some(true));
        f.graphics(2, Phase::Paused, 3);
        assert_eq!(f.snapshot(3).tc_active, None);
        f.graphics(3, Phase::Live, 4);
        f.physics(4, [true, false], 4);
        assert_eq!(f.snapshot(5).phase, Phase::Stale);
        f.physics(5, [false, true], 6);
        assert_eq!(f.snapshot(7).abs_active, Some(true));
        assert_eq!(f.snapshot(357).phase, Phase::Stale);
        f.graphics(4, Phase::Replay, 360);
        assert_eq!(f.snapshot(361).abs_active, None);
        assert_eq!(Feed::default().snapshot(365).tc_active, None);
    }
    #[test]
    fn frozen_mapping_cannot_emit_after_first_attach_or_reopen() {
        for start in [10, 1500] {
            let mut f = Feed::default();
            for t in [start, start + 20, start + 500] {
                f.graphics(50, Phase::Live, t);
                f.physics(34, [true, true], t);
                assert_eq!(f.snapshot(t).tc_active, None);
            }
            f.graphics(51, Phase::Live, start + 505);
            f.physics(35, [true, true], start + 505);
            assert_eq!(f.snapshot(start + 505).abs_active, Some(true));
        }
    }
    #[test]
    fn count_gaps_but_ignore_repeated_packets() {
        let mut c = Counter::default();
        for (i, t) in [(9, 0), (9, 2), (12, 6)] {
            c.track(i, t);
        }
        assert_eq!((c.seen, c.skipped, c.max_interval), (2, 2, 6));
    }

    #[test]
    fn demo_publishes_a_continuous_clock_for_the_widget_previews() {
        let mut feed = Feed::default();
        demo(&mut feed, 0, 1_000);
        demo(&mut feed, 20, 1_020);
        let first = feed.snapshot(1_020);
        demo(&mut feed, 40, 1_040);
        let next = feed.snapshot(1_040);
        assert_eq!(first.phase, Phase::Demo);
        assert_eq!(first.sample_ms, Some(20));
        assert_eq!(next.sample_ms, Some(40));
        assert_eq!(first.source_epoch, next.source_epoch);
        assert!(next.sample.is_none());
    }
}
