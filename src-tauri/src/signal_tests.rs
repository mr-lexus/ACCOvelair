use super::*;
#[test]
fn independent_short_pulses_survive_between_frames() {
    let mut lights = Lights::default();
    lights.observe(2, [Some(true), Some(false)]);
    lights.observe(4, [Some(false), Some(true)]);
    lights.observe(6, [Some(false), Some(false)]);
    assert_eq!(lights.at(17), [true, true]);
    assert_eq!(lights.at(122), [false, true]);
    assert_eq!(lights.at(124), [false, false]);
}
#[test]
fn acc_settings_do_not_activate_lights() {
    let mut physics = [0; 800];
    let mut graphics = [0; 1588];
    graphics[1268..1272].copy_from_slice(&4_i32.to_le_bytes());
    graphics[1280..1284].copy_from_slice(&5_i32.to_le_bytes());
    assert_eq!(
        decode_physics(&physics).unwrap().1,
        [Some(false), Some(false)]
    );
    physics[252..256].copy_from_slice(&1_f32.to_le_bytes());
    assert_eq!(
        decode_physics(&physics).unwrap().1,
        [Some(false), Some(true)]
    );
    physics[204..208].copy_from_slice(&f32::NAN.to_le_bytes());
    assert_eq!(decode_physics(&physics).unwrap().1, [None, Some(true)]);
    assert_eq!(decode_status(&graphics), Some(Phase::Waiting));
    assert!(decode_physics(&physics[..253]).is_none());
}
