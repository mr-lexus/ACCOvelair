use super::*;
use serde_json::json;

fn scene(value: Value) -> Scene {
    serde_json::from_value(value).unwrap()
}
fn data(tc: bool, abs: bool) -> Data {
    Data {
        tc_active: Some(tc),
        abs_active: Some(abs),
        ..Default::default()
    }
}
fn fixture() -> Scene {
    scene(
        json!({"widgets":[{"type":"assist","id":"both","at":{"x":0.5,"y":0.5},"lamps":[
        {"signal":"absActive","color":"#ffb761","size":50,"idle":false},
        {"signal":"tcActive","color":"#c7f464","size":36,"idle":false}]}]}),
    )
}
#[test]
fn combined_lamp_keeps_size_and_gives_tc_priority() {
    let scene = fixture();
    let mut previous = None;
    for (tc, abs, c) in [
        (true, false, [199, 244, 100, 255]),
        (false, true, [255, 183, 97, 255]),
        (true, true, [199, 244, 100, 255]),
    ] {
        let (rgba, regions) = graphics::bitmap(&scene, &data(tc, abs), 160, 120, 1.).unwrap();
        let r = &regions[0];
        assert_eq!(r.width, r.height);
        assert_eq!(r.width, 63.);
        let xy = (r.x, r.y);
        if let Some(prev) = previous {
            assert_eq!(xy, prev);
        }
        previous = Some(xy);
        let index = ((r.y as usize + 6) * 160 + r.x as usize + 6) * 4;
        assert_eq!(&rgba[index..index + 4], &c);
        assert!(rgba[0..4].iter().all(|v| *v == 0));
    }
    let (rgba, r) = graphics::bitmap(&scene, &data(false, false), 160, 120, 1.).unwrap();
    assert!(r.is_empty() && rgba.iter().all(|v| *v == 0));
}
#[test]
fn rpm_lamps_show_independent_interventions_in_wide_and_narrow_cells() {
    for columns in [1, 3] {
        let panel = scene(json!({"widgets":[{"type":"extra","key":"dash-gt-pro",
        "at":{"x":0.5,"y":0.5},"dashboard":{"columns":columns,"cells":[
            {"key":"rpm","column":1,"row":1,"width":columns,"height":1,
             "options":{"showTitle":false,"showAssists":true}}
        ]}}]}));
        let render = |tc, abs| {
            let data = Data {
                tc_active: tc,
                abs_active: abs,
                sample: json!({"rpm":7000,"maxRpm":8000,"tcLevel":4,"absLevel":3}),
                ..Default::default()
            };
            graphics::bitmap(&panel, &data, 400, 180, 1.).unwrap().0
        };
        let idle = render(Some(false), Some(false));
        assert_ne!(idle, render(None, None));
        for (tc, abs) in [(false, false), (true, false), (false, true), (true, true)] {
            let pixels = render(Some(tc), Some(abs));
            for (side, color, active) in [(0, graphics::GOOD, tc), (1, graphics::WARN, abs)] {
                let rgb = color.to_be_bytes();
                let count = pixels
                    .chunks_exact(400 * 4)
                    .flat_map(|row| row[side * 800..(side + 1) * 800].chunks_exact(4))
                    .filter(|pixel| pixel[..3] == rgb[1..])
                    .count();
                assert_eq!(
                    count > 0,
                    active,
                    "{columns} columns, TC={tc}, ABS={abs}, side={side}"
                );
            }
        }
    }
}

#[test]
fn all_catalog_widgets_render_opaque_content_in_both_themes_and_languages() {
    let src = Data::default();
    for key in CATALOG
        .keys()
        .filter(|k| !matches!(k.as_str(), "assist" | "markers" | "gates" | "grid"))
    {
        let mut w =
            json!({"id":"item","type":"extra","key":key,"at":{"x":0.5,"y":0.5},"options":{}});
        if key.starts_with("dash-") {
            w["dashboard"] = json!({"columns":2,"cells":[{"key":"speed","column":1,"row":1,"width":2,"height":1,"options":{}}]});
        }
        for (locale, theme) in [("ru", "classic"), ("en", "gt90")] {
            let scene = scene(json!({"widgets":[w],"editing":true,"locale":locale,"theme":theme}));
            let (rgba, r) = graphics::bitmap(&scene, &src, 320, 200, 1.).unwrap();
            assert_eq!(r.len(), 1, "{key}");
            assert!(rgba.chunks_exact(4).any(|p| p[3] > 200), "{key}");
        }
    }
}
#[test]
fn dashboard_cell_title_changes_pixels_and_draft_does_not_change_live_scene() {
    let w = json!({"key":"dash-custom","type":"extra","at":{"x":0.5,"y":0.5},"dashboard":{"columns":2,"cells":[
        {"key":"rpm","column":1,"row":1,"width":2,"height":1,"options":{"showTitle":false}}]}});
    let live = scene(json!({"widgets":[w]}));
    let mut draft = live.clone();
    draft.widgets[0].dashboard.as_mut().unwrap().cells[0].options["showTitle"] = json!(true);
    let render = |s| {
        graphics::bitmap(s, &Data::default(), 320, 180, 1.)
            .unwrap()
            .0
    };
    assert_ne!(render(&live), render(&draft));
    assert_eq!(render(&live), render(&live));
}
#[test]
fn saved_guides_preserve_fractional_coordinates_at_all_target_sizes() {
    let scene = scene(
        json!({"widgets":[{"type":"guide","id":"g","at":{"x":0.37,"y":0.58},"color":"#ffffff","opacity":1.0}]}),
    );
    for (w, h, dpi) in [
        (1920, 1080, 1.),
        (1920, 1080, 1.5),
        (3440, 1440, 1.),
        (3440, 1440, 1.5),
    ] {
        let (rgba, r) = graphics::bitmap(&scene, &Data::default(), w, h, dpi).unwrap();
        let cx = (w as f32 * 0.37).round() as usize;
        let cy = (h as f32 * 0.58).round() as usize;
        assert!((r[0].at.x * dpi - cx as f32).abs() <= 1.);
        assert!((r[0].at.y * dpi - cy as f32).abs() <= 1.);
        assert_eq!(rgba[(cy * w as usize + cx) * 4 + 3], 255);
    }
}

#[test]
fn widget_opacity_applies_to_the_composited_tile() {
    let opaque = scene(json!({"widgets":[{"type":"extra","key":"speed","at":{"x":0.5,"y":0.5}}]}));
    let mut faded = opaque.clone();
    faded.widgets[0].opacity = Some(0.5);
    let render = |s| {
        graphics::bitmap(s, &Data::default(), 160, 120, 1.)
            .unwrap()
            .0
    };
    let full = render(&opaque);
    let half = render(&faded);
    assert!(full.chunks_exact(4).any(|p| p[3] == 255));
    for (a, b) in full.chunks_exact(4).zip(half.chunks_exact(4)) {
        assert!((a[3] as i16 - 2 * b[3] as i16).abs() <= 2);
    }
}

#[test]
fn radar_has_transparent_corners_and_separate_fill_and_traffic() {
    let data = Data {
        sample: json!({"radar":[{"x":10,"y":0},{"x":4,"y":5}]}),
        ..Default::default()
    };
    let render = |options, opacity| {
        let scene = scene(json!({"widgets":[{"type":"extra","key":"radar",
            "accent":"#00ff00","at":{"x":0.5,"y":0.5},"options":options,"opacity":opacity}]}));
        graphics::bitmap(&scene, &data, 156, 150, 1.).unwrap()
    };
    let pixel = |frame: &[u8], x: usize, y: usize| {
        let start = (y * 156 + x) * 4;
        <[u8; 4]>::try_from(&frame[start..start + 4]).unwrap()
    };
    let (default, bounds) = render(json!({}), 1.);
    assert_eq!(bounds[0].height, 150.);
    assert_eq!(pixel(&default, 4, 4)[3], 0);
    assert_eq!(pixel(&default, 1, 72)[3], 0);
    assert!((63..=65).contains(&pixel(&default, 93, 87)[3]));
    assert_eq!(pixel(&default, 78, 76), [0, 255, 0, 255]);
    assert_eq!(pixel(&default, 108, 72), [246, 248, 252, 255]);
    let (clear, _) = render(json!({"showInner":false,"opponentColor":"#123456"}), 1.);
    assert_eq!(pixel(&clear, 93, 87)[3], 0);
    assert_eq!(pixel(&clear, 108, 72), [18, 52, 86, 255]);
    assert_eq!(pixel(&clear, 90, 57), [255, 98, 115, 255]);
    let (background, _) = render(
        json!({"showBackground":true,"backgroundColor":"#1100aa",
        "backgroundOpacity":1,"innerOpacity":0}),
        1.,
    );
    assert_eq!(pixel(&background, 12, 12), [17, 0, 170, 255]);
    assert_eq!(pixel(&background, 93, 87), [17, 0, 170, 255]);
    let (faded, _) = render(json!({"innerOpacity":0.5}), 0.5);
    assert!((63..=65).contains(&pixel(&faded, 93, 87)[3]));
    assert!((127..=129).contains(&pixel(&faded, 78, 76)[3]));
    let (_, titled) = render(json!({"showTitle":true,"labels":true}), 1.);
    assert_eq!(titled[0].height, 166.);
}

#[test]
fn transparent_dashboard_preserves_cell_overrides_and_does_not_bleed_into_siblings() {
    let panel = scene(json!({"widgets":[{"type":"extra","key":"dash-custom",
    "options":{"showBackground":false,"showTitle":false,"panelStyle":"sport"},
    "dashboard":{"columns":2,"cells":[
        {"key":"gear","column":1,"row":1,"width":1,"height":1,
         "options":{"showBackground":false,"showTitle":false,"valueScale":0.75}},
        {"key":"gear","column":2,"row":1,"width":1,"height":1,
         "options":{"showTitle":false,"backgroundColor":"#4f2dc7","valueScale":1.5}}
    ]}}]}));
    let data = Data {
        sample: json!({"gear":4}),
        ..Default::default()
    };
    let (rgba, _) = graphics::bitmap(&panel, &data, 248, 58, 1.).unwrap();
    let pixel = |x: usize, y: usize| &rgba[(y * 248 + x) * 4..(y * 248 + x) * 4 + 4];
    assert_eq!(pixel(1, 1)[3], 0);
    assert_eq!(pixel(16, 16)[3], 0);
    assert_eq!(pixel(142, 16), [79, 45, 199, 255]);
    assert!(
        rgba.chunks_exact(248 * 4)
            .any(|r| r[..118 * 4].chunks_exact(4).any(|p| p[3] == 255))
    );
}

#[test]
fn transparent_inner_tiles_keep_warning_colors_and_independent_text_sizes() {
    let data = Data {
        sample: json!({"pressurePsi":[31.1,26.8,24.8,26.3]}),
        ..Default::default()
    };
    let render = |values, labels| {
        let scene = scene(
            json!({"widgets":[{"type":"extra","key":"pressure","at":{"x":0.5,"y":0.5},
            "options":{"showBackground":false,"showInner":false,"highPsi":29,"lowPsi":25,
                       "valueScale":values,"labelScale":labels,"valueColor":"#33ee55","labelColor":"#fefedd"}}]}),
        );
        graphics::bitmap(&scene, &data, 149, 104, 1.).unwrap().0
    };
    let large = render(1.5, 1.5);
    for c in [graphics::WARN, graphics::BLUE, 0x33ee55] {
        assert!(
            large
                .chunks_exact(4)
                .any(|p| p[0..3] == c.to_be_bytes()[1..])
        );
    }
    // Neither the hot nor the cold wheel should bring back its tile.
    for y in [27, 65] {
        assert_eq!(large[(149 * y + 10) * 4 + 3], 0);
    }
    let title = 149 * 16 * 4;
    let small_values = render(0.75, 1.5);
    assert_eq!(&large[..title], &small_values[..title]);
    assert_ne!(&large[title..], &small_values[title..]);
    assert_ne!(&large[..title], &render(1.5, 0.75)[..title]);
}

#[test]
fn appearance_validation_accepts_legacy_profiles_and_bounds_new_values() {
    for opts in [
        json!({}),
        json!({"showTitle":false,"backgroundOpacity":0,"innerColor":"#abcdef","labelScale":1.5}),
    ] {
        assert!(valid_appearance(&json!({"key":"radar","options":opts})));
    }
    for opts in [
        json!({"showInner":1}),
        json!({"valueScale":0.74}),
        json!({"innerColor":"red"}),
        json!({"backgroundOpacity":1.01}),
    ] {
        assert!(!valid_appearance(&json!({"key":"radar","options":opts})));
    }
    assert!(valid_appearance(
        &json!({"key":"example.addon","options":{"labelScale":12}})
    ));
}

#[test]
fn dashboard_styles_change_pixels_without_changing_geometry() {
    let mut panel = scene(
        json!({"theme":"gt90","widgets":[{"type":"extra","key":"dash-gt",
        "at":{"x":0.5,"y":0.5},"options":{},"dashboard":{"columns":2,"cells":[
            {"key":"gear","column":1,"row":1,"width":1,"height":1,"options":{}},
            {"key":"speed","column":2,"row":1,"width":1,"height":1,"options":{}}
        ]}}]}),
    );
    let mut frames = Vec::new();
    for style in ["theme", "gt", "sport", "lcd", "stealth"] {
        panel.widgets[0].options["panelStyle"] = json!(style);
        let sample = Data {
            sample: json!({"speedKmh":191,"gear":5}),
            ..Default::default()
        };
        let (pixels, bounds) = graphics::bitmap(&panel, &sample, 360, 180, 1.).unwrap();
        assert_eq!(bounds[0].width, 248.);
        assert!(!frames.contains(&pixels), "{style}");
        frames.push(pixels);
    }
}

#[test]
fn instruments_handle_missing_and_boundary_values() {
    let render = |key: &str, sample| {
        let scene = scene(
            json!({"widgets":[{"type":"extra","key":key,"at":{"x":0.5,"y":0.5},"options":{}}]}),
        );
        graphics::bitmap(
            &scene,
            &Data {
                sample,
                ..Default::default()
            },
            320,
            200,
            1.,
        )
        .unwrap()
        .0
    };
    for (key, sample) in [
        ("speed-dial", json!({"speedKmh":390})),
        ("tach-dial", json!({"rpm":8200,"maxRpm":8200})),
        ("shift-lights", json!({"rpm":7790,"maxRpm":8200})),
        ("control-pad", json!({"throttle":1,"brake":1,"steering":-1})),
        (
            "lap-forecast",
            json!({"bestLapMs":91000,"deltaMs":-250,"validLap":true}),
        ),
        ("intervals", json!({"gapAheadMs":9000,"gapBehindMs":null})),
    ] {
        assert_ne!(render(key, sample), render(key, Value::Null), "{key}");
    }
    assert!(
        render(
            "lap-forecast",
            json!({"bestLapMs":91000,"deltaMs":200,"validLap":false})
        ) == render("lap-forecast", Value::Null)
    );
    assert!(
        render("shift-lights", json!({"rpm":12,"maxRpm":0})) == render("shift-lights", Value::Null)
    );
    assert!(render("gear", json!({"gear":0})) != render("gear", json!({"gear":-1})));
}
