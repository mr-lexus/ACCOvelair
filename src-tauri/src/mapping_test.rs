use super::*;
use crate::platform::{GRAPHICS_SIZE, Mapping, PHYSICS_SIZE, STATIC_SIZE};
use std::{ffi::c_void, ptr};
use windows_sys::Win32::{
    Foundation::{CloseHandle, ERROR_ALREADY_EXISTS, GetLastError, HANDLE, INVALID_HANDLE_VALUE},
    System::Memory::{
        CreateFileMappingW, FILE_MAP_WRITE, MEMORY_MAPPED_VIEW_ADDRESS, MapViewOfFile,
        PAGE_READWRITE, UnmapViewOfFile,
    },
};
struct Publisher {
    handle: HANDLE,
    view: MEMORY_MAPPED_VIEW_ADDRESS,
    len: usize,
}
impl Publisher {
    fn new(page: &str, len: usize) -> (Self, Mapping) {
        let name = format!(r"Local\ACCOverlay-Test-{}-{}", std::process::id(), page);
        let wide: Vec<_> = name.encode_utf16().chain(Some(0)).collect();
        assert!(Mapping::open(&name, len).is_err());
        unsafe {
            let handle = CreateFileMappingW(
                INVALID_HANDLE_VALUE,
                ptr::null(),
                PAGE_READWRITE,
                0,
                len as u32,
                wide.as_ptr(),
            );
            assert!(!handle.is_null());
            assert_ne!(GetLastError(), ERROR_ALREADY_EXISTS);
            let view = MapViewOfFile(handle, FILE_MAP_WRITE, 0, 0, len);
            assert!(!view.Value.is_null());
            (
                Self { handle, view, len },
                Mapping::open(&name, len).unwrap(),
            )
        }
    }
    fn put(&mut self, i: usize, bytes: &[u8]) {
        assert!(i + bytes.len() <= self.len);
        unsafe {
            ptr::copy_nonoverlapping(
                bytes.as_ptr(),
                (self.view.Value as *mut c_void).cast::<u8>().add(i),
                bytes.len(),
            );
        }
    }
    fn string(&mut self, i: usize, s: &str) {
        self.put(
            i,
            &s.encode_utf16()
                .flat_map(u16::to_le_bytes)
                .collect::<Vec<_>>(),
        );
    }
}
impl Drop for Publisher {
    fn drop(&mut self) {
        unsafe {
            UnmapViewOfFile(self.view);
            CloseHandle(self.handle);
        }
    }
}
#[test]
fn mapped_pages_drive_a_live_frame_and_reject_an_unknown_layout() {
    let (mut physics, p) = Publisher::new("physics", PHYSICS_SIZE);
    let (mut graphics, g) = Publisher::new("graphics", GRAPHICS_SIZE);
    let (mut info, i) = Publisher::new("static", STATIC_SIZE);
    info.string(0, "1.9");
    info.string(68, "ford_mustang_gt3");
    graphics.put(4, &2_i32.to_le_bytes());
    let mut source = AccSource::new();
    source.pages = Some(Pages {
        physics: p,
        graphics: g,
        info: i,
    });
    source.poll(0);
    assert_eq!(source.feed.snapshot(0).phase, Phase::Stale);
    graphics.put(0, &2_u32.to_le_bytes());
    physics.put(0, &6_u32.to_le_bytes());
    physics.put(204, &1_f32.to_le_bytes());
    physics.put(28, &176.5_f32.to_le_bytes());
    physics.put(16, &5_i32.to_le_bytes());
    physics.put(364, &0.75_f32.to_le_bytes());
    physics.put(88, &26.4_f32.to_le_bytes());
    physics.put(92, &f32::NAN.to_le_bytes());
    physics.put(96, &27.0_f32.to_le_bytes());
    graphics.put(1360, &(-275_i32).to_le_bytes());
    graphics.put(1396, &104_725_i32.to_le_bytes());
    graphics.put(148, &105_000_i32.to_le_bytes());
    graphics.put(140, &30_000_i32.to_le_bytes());
    graphics.put(152, &450_000_f32.to_le_bytes());
    graphics.put(1580, &653_i32.to_le_bytes());
    physics.put(184, &0.03125_f32.to_le_bytes());
    physics.put(640, &(-0.125_f32).to_le_bytes());
    physics.put(712, &88.5_f32.to_le_bytes());
    physics.put(740, &24.0_f32.to_le_bytes());
    physics.put(756, &31.0_f32.to_le_bytes());
    graphics.put(1572, &2_i32.to_le_bytes());
    source.poll(12);
    let active = source.feed.snapshot(17);
    assert_eq!(active.phase, Phase::Live);
    assert_eq!(active.car_model, "ford_mustang_gt3");
    assert_eq!(
        (active.tc_active, active.abs_active),
        (Some(true), Some(false))
    );
    let json = serde_json::to_value(&active).unwrap();
    let sample = &json["sample"];
    assert_eq!(sample["speedKmh"], 176.5);
    assert_eq!(sample["gear"], 4);
    assert_eq!(sample["clutch"], 0.25);
    assert_eq!(sample["pressurePsi"][2], 27.0);
    assert!(sample["pressurePsi"][1].is_null());
    assert_eq!(sample["deltaMs"], -275);
    assert_eq!(sample["sessionMs"], 450_000);
    assert_eq!(sample["gapAheadMs"], 653);
    assert_eq!(sample["suspensionMm"][0], 31.25);
    assert_eq!(sample["slipRatio"][0], -0.125);
    assert_eq!(sample["coolantC"], 88.5);
    assert_eq!(sample["padMm"][0], 24.0);
    assert_eq!(sample["discMm"][0], 31.0);
    assert_eq!(sample["currentTyreSet"], 2);
    assert!(sample["strategyTyreSet"].is_null());
    graphics.put(4, &3_i32.to_le_bytes());
    graphics.put(0, &3_u32.to_le_bytes());
    source.poll(25);
    let paused = source.feed.snapshot(25);
    assert_eq!(paused.tc_active, None);
    assert!(serde_json::to_value(&paused).unwrap()["sample"].is_null());
    info.string(0, "9.9");
    source.poll(260);
    assert_eq!(source.feed.snapshot(260).phase, Phase::Unsupported);
}
