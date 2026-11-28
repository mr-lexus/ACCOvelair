use serde::Serialize;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Phase {
    #[default]
    Waiting,
    Live,
    Paused,
    Replay,
    Stale,
    Unsupported,
    Demo,
}
#[derive(Default)]
pub struct Lights {
    until: [u64; 2],
}
impl Lights {
    pub fn observe(&mut self, now: u64, active: [Option<bool>; 2]) {
        for (end, state) in self.until.iter_mut().zip(active) {
            match state {
                Some(true) => *end = now + 120,
                None => *end = 0,
                Some(false) => {}
            }
        }
    }
    pub fn at(&self, now: u64) -> [bool; 2] {
        self.until.map(|until| now < until)
    }
}

pub fn decode_physics(bytes: &[u8]) -> Option<(u32, [Option<bool>; 2])> {
    let word = |offset| bytes.get(offset..offset + 4)?.try_into().ok();
    let active = |value: f32| value.is_finite().then_some(value > 0.0);
    Some((
        u32::from_le_bytes(word(0)?),
        [
            active(f32::from_le_bytes(word(204)?)),
            active(f32::from_le_bytes(word(252)?)),
        ],
    ))
}
pub fn decode_status(bytes: &[u8]) -> Option<Phase> {
    match i32::from_le_bytes(bytes.get(4..8)?.try_into().ok()?) {
        0 => Some(Phase::Waiting),
        1 => Some(Phase::Replay),
        2 => Some(Phase::Live),
        3 => Some(Phase::Paused),
        _ => None,
    }
}
#[derive(Default)]
pub struct Counter {
    last: Option<u32>,
    pub seen: u64,
    pub skipped: u64,
    pub changed_at: u64,
    pub max_interval: u64,
}
impl Counter {
    pub fn track(&mut self, id: u32, now: u64) -> bool {
        if self.last == Some(id) {
            return false;
        }
        if let Some(prev) = self.last {
            let delta = id.wrapping_sub(prev);
            if delta < 0x8000_0000 {
                self.skipped += (delta - 1) as u64;
                self.max_interval = self.max_interval.max(now.saturating_sub(self.changed_at));
            } else {
                *self = Self::default();
            }
        }
        self.last = Some(id);
        self.seen += 1;
        self.changed_at = now;
        true
    }
    pub fn fresh(&self, now: u64) -> bool {
        self.last.is_some() && now.saturating_sub(self.changed_at) < 350
    }
}
#[cfg(test)]
#[path = "signal_tests.rs"]
mod tests;
