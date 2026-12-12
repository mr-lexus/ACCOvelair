use crate::{
    platform::{Bounds, Game},
    signals::Phase,
    telemetry::{self, AccSource, Feed, Snapshot, TimerResolution, now_ms},
};
use serde::Serialize;
use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};
use tauri::{AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewWindow, ipc::Channel};
use tauri_plugin_global_shortcut::Shortcut;

#[derive(Clone, Default, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Frame {
    pub telemetry: Snapshot,
    pub editing: bool,
    pub demo: bool,
    pub game_available: bool,
    pub aspect: f64,
    pub hud_visible: bool,
    pub viewport_width: f64,
    pub latency_p95_ms: Option<u64>,
    pub notice: String,
}
#[derive(Default)]
pub struct Runtime {
    pub frame: Frame,
    pub game: Game,
    pub demo: bool,
    pub editing: bool,
    pub hud_enabled: bool,
    pub overlay_handle: isize,
    pub edit_entry: Option<(isize, u64)>,
    pub render_profile: Option<Arc<serde_json::Value>>,
    pub notice: String,
    pub shortcut_notice: String,
    pub shortcuts: [Option<Shortcut>; 2],
    pub subscribers: HashMap<String, Channel<Frame>>,
    pub latency: std::collections::VecDeque<u64>,
}
pub type Shared = Arc<Mutex<Runtime>>;
pub fn toggle_editor(shared: &Shared) -> Result<(), String> {
    let mut s = shared.lock().unwrap();
    if !s.editing && !s.demo && s.game.bounds().is_none() {
        return Err("Откройте окно ACC или включите деморежим.".into());
    }
    if !s.editing {
        if !s.subscribers.contains_key("overlay") {
            return Err("Редактор ещё не готов. Проверьте настройки в главном окне.".into());
        }
        if !s.demo {
            s.game.raise_for_edit().map_err(|e| e.to_string())?;
        }
        // Allow the shell a short activation transition while focus stays with
        // the window that initiated editing. Any other window cancels it.
        s.edit_entry = Some((crate::platform::foreground_window(), now_ms() + 250));
    }
    if s.editing {
        finish_edit(&mut s);
    } else {
        s.editing = true;
    }
    Ok(())
}

pub fn finish_edit(state: &mut Runtime) {
    state.editing = false;
    state.edit_entry = None;
    if !state.demo
        && (state.game.foreground() || crate::platform::foreground_window() == state.overlay_handle)
    {
        state.game.focus();
    }
}
fn screen_bounds(window: &WebviewWindow) -> Option<Bounds> {
    let m = window
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| window.primary_monitor().ok().flatten())?;
    Some(Bounds {
        x: m.position().x,
        y: m.position().y,
        w: m.size().width,
        h: m.size().height,
    })
}

#[derive(Clone, Copy, Default, PartialEq, Eq)]
struct Surface {
    visible: bool,
    edit: bool,
    bounds: Option<Bounds>,
}
fn apply(window: &WebviewWindow, from: Surface, to: Surface) -> tauri::Result<()> {
    if from.edit != to.edit {
        window.set_ignore_cursor_events(!to.edit)?;
        window.set_focusable(to.edit)?;
    }
    if !to.visible {
        if from.visible {
            window.hide()?;
        }
        return Ok(());
    }
    if let Some(b) = to.bounds {
        if from.bounds != to.bounds || !from.visible {
            window.set_position(PhysicalPosition::new(b.x, b.y))?;
            window.set_size(PhysicalSize::new(b.w, b.h))?;
        }
    }
    if !from.visible {
        window.show()?;
    }
    if to.edit && (!from.edit || !from.visible) {
        window.set_focus()?;
    }
    Ok(())
}
pub fn start(app: &AppHandle, shared: Shared) -> tauri::Result<()> {
    let hud = app.get_webview_window("overlay").unwrap();
    let main = app.get_webview_window("main").unwrap();
    let main_hwnd = main.hwnd()?.0 as isize;
    let game_window = tauri::window::WindowBuilder::new(app, "driving-hud")
        .title("ACC Ovelair Driving HUD")
        .visible(false)
        .decorations(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .focusable(false)
        .resizable(false)
        .shadow(false)
        .no_redirection_bitmap(true)
        .transparent(true)
        .build()?;
    game_window.set_ignore_cursor_events(true)?;
    let driving_hwnd = game_window.hwnd()?.0 as isize;
    let overlay_handle = hud.hwnd()?.0 as isize;
    shared.lock().unwrap().overlay_handle = overlay_handle;
    hud.set_ignore_cursor_events(true)?;
    hud.set_focusable(false)?;
    let sample = Arc::new(Mutex::new(Snapshot::default()));
    let out = sample.clone();
    let control = shared.clone();
    std::thread::spawn(move || {
        let mut source = AccSource::new();
        let mut simulated = Feed::default();
        let mut previous = (Game(0), false);
        let mut next_publish = 0;
        let mut demo_start = 0;
        let mut timer = None;
        let mut deadline = Instant::now();
        loop {
            let now = now_ms();
            let mode = {
                let s = control.lock().unwrap();
                (s.game, s.demo)
            };
            if mode != previous {
                source = AccSource::new();
                simulated = Feed::default();
                demo_start = now;
                previous = mode;
                next_publish = now;
            }
            if mode.0.0 == 0 && !mode.1 {
                timer.take();
                *out.lock().unwrap() = Snapshot::default();
                std::thread::sleep(Duration::from_millis(100));
                deadline = Instant::now();
                continue;
            }
            if timer.is_none() {
                timer = TimerResolution::start();
            }
            if mode.1 {
                telemetry::demo(&mut simulated, now - demo_start, now);
            } else {
                source.poll(now);
            }
            if now >= next_publish {
                *out.lock().unwrap() = if mode.1 {
                    simulated.snapshot(now)
                } else {
                    source.feed.snapshot(now)
                };
                next_publish = now + 8;
            }
            deadline += Duration::from_millis(2);
            if deadline < Instant::now() {
                deadline = Instant::now() + Duration::from_millis(2);
            }
            telemetry::sleep_until(deadline);
        }
    });
    std::thread::spawn(move || {
        let mut driving = crate::driving_hud::DrivingHud::new(driving_hwnd);
        let mut retry_at = 0;
        let mut render_error = String::new();
        let mut last_rise = None;
        let mut live_since = None;
        let mut game = Game(0);
        let mut next_find = 0;
        let mut applied = Surface::default();
        let mut previous_car = String::new();
        let mut p95 = None;
        let mut next_stats = 0;
        let mut next_main_push = 0;
        let mut last_main_frame = Frame::default();
        loop {
            let now = now_ms();
            if now >= next_find {
                game = Game::find();
                next_find = now + 750;
            }
            let bounds = game.bounds();
            let mut data = sample.lock().unwrap().clone();
            let foreground = crate::platform::foreground_window();
            let (demo, edit, enabled, mut notice, entry, profile) = {
                let mut s = shared.lock().unwrap();
                if !s.demo
                    && (game != s.game
                        || !game.exists()
                        || (!previous_car.is_empty()
                            && !data.car_model.is_empty()
                            && data.car_model != previous_car))
                {
                    s.editing = false;
                    s.edit_entry = None;
                }
                s.game = game;
                if now >= next_stats {
                    let mut values: Vec<_> = s.latency.iter().copied().collect();
                    values.sort_unstable();
                    p95 =
                        (!values.is_empty()).then(|| values[(values.len() * 95).div_ceil(100) - 1]);
                    next_stats = now + 500;
                }
                if s.edit_entry.is_some_and(|(owner, deadline)| {
                    foreground != owner || foreground == overlay_handle || now > deadline
                }) {
                    s.edit_entry = None;
                }
                let notice = if s.notice.is_empty() {
                    &s.shortcut_notice
                } else {
                    &s.notice
                };
                (
                    s.demo,
                    s.editing,
                    s.hud_enabled,
                    notice.clone(),
                    s.edit_entry.is_some(),
                    s.render_profile.clone(),
                )
            };
            if !data.car_model.is_empty() {
                previous_car.clone_from(&data.car_model);
            }
            let area = if demo { screen_bounds(&main) } else { bounds };
            // Demo runs in the control window; only its editor occupies the monitor.
            let foreground_game = !demo && game.0 != 0 && foreground == game.0;
            let edit_visible = edit
                && area.is_some()
                && (foreground_game || foreground == overlay_handle || entry);
            let target = Surface {
                visible: edit_visible,
                edit: edit_visible,
                bounds: area,
            };
            if target != applied {
                match apply(&hud, applied, target) {
                    Ok(()) => applied = target,
                    Err(e) => {
                        shared.lock().unwrap().notice = format!("Окно оверлея: {e}");
                    }
                }
            }
            let dpi_window = if game.0 != 0 && !demo {
                game.0
            } else {
                main_hwnd
            };
            let dpi = unsafe {
                windows::Win32::UI::HiDpi::GetDpiForWindow(windows::Win32::Foundation::HWND(
                    dpi_window as _,
                ))
            };
            let dpi = if dpi == 0 { 96 } else { dpi };
            let mut driving_visible = false;
            if let Some((b, profile)) = area.zip(profile.as_ref()).filter(|_| {
                !edit && enabled && foreground_game && matches!(data.phase, Phase::Live)
            }) {
                if now >= retry_at {
                    match driving.present(profile, &data, b, dpi) {
                        Ok(redrawn) => {
                            driving_visible = true;
                            render_error.clear();
                            let start = *live_since.get_or_insert(now);
                            if let Some(t) = data.last_rise_ms.filter(|t| {
                                redrawn && Some(*t) != last_rise && *t >= start && *t <= now
                            }) {
                                let mut s = shared.lock().unwrap();
                                if s.latency.len() == 1024 {
                                    s.latency.pop_front();
                                }
                                s.latency.push_back(now_ms() - t);
                            }
                            last_rise = data.last_rise_ms;
                        }
                        Err(e) => {
                            driving.reset();
                            retry_at = now + 1000;
                            live_since = None;
                            render_error = format!("HUD: {e}");
                        }
                    }
                }
            } else {
                driving.hide();
                live_since = None;
                last_rise = None;
            }
            if !render_error.is_empty() {
                notice = render_error.clone();
            }
            // Update diagnostics at human-readable frequency, independently of the lamps.
            let (frame, listeners) = {
                let mut s = shared.lock().unwrap();
                if now % 500 > 35 && s.frame.telemetry.phase == data.phase {
                    data.received = s.frame.telemetry.received;
                    data.skipped = s.frame.telemetry.skipped;
                    data.max_interval_ms = s.frame.telemetry.max_interval_ms;
                }
                let frame = Frame {
                    telemetry: data,
                    editing: edit,
                    demo,
                    game_available: bounds.is_some(),
                    aspect: area.map_or(16. / 9., |b| b.w as f64 / b.h as f64),
                    hud_visible: driving_visible || applied.visible,
                    viewport_width: area.map_or(1920., |b| b.w as f64 * 96. / dpi as f64),
                    latency_p95_ms: p95,
                    notice,
                };
                let control_changed = s.frame.editing != frame.editing
                    || s.frame.demo != frame.demo
                    || s.frame.game_available != frame.game_available
                    || s.frame.aspect != frame.aspect
                    || s.frame.hud_visible != frame.hud_visible
                    || s.frame.notice != frame.notice
                    || s.frame.telemetry.phase != frame.telemetry.phase
                    || s.frame.telemetry.car_model != frame.telemetry.car_model;
                let main_due =
                    (now >= next_main_push || control_changed) && last_main_frame != frame;
                let overlay_due = control_changed || (edit && main_due);
                if main_due {
                    next_main_push = now + 100;
                    last_main_frame = frame.clone();
                }
                if s.frame != frame {
                    s.frame = frame.clone();
                }
                let listeners = s
                    .subscribers
                    .iter()
                    .filter(|(key, _)| match key.as_str() {
                        "main" => main_due,
                        "overlay" => overlay_due,
                        _ => false,
                    })
                    .map(|(k, c)| (k.clone(), c.clone()))
                    .collect::<Vec<_>>();
                (frame, listeners)
            };
            for (key, channel) in listeners {
                if channel.send(frame.clone()).is_err() {
                    let mut s = shared.lock().unwrap();
                    if s.subscribers
                        .get(&key)
                        .is_some_and(|c| c.id() == channel.id())
                    {
                        s.subscribers.remove(&key);
                    }
                }
            }
            std::thread::sleep(Duration::from_millis(17));
        }
    });
    Ok(())
}
