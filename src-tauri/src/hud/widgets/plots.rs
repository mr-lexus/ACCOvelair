use super::*;

// Fill the join between flat-ended Direct2D line segments.
fn segment(p: &Painter, from: (f32, f32), to: (f32, f32), width: f32, c: Color) {
    p.line(from, to, width, c);
    p.circle(to.0, to.1, width / 2., c, true);
}

impl Content<'_> {
    // Keep the two interventions independent, even when both fire on the same frame.
    // Narrow custom cells stack the lamps above the RPM reading.
    pub(super) fn rpm_lights(&self, p: &mut Painter, ink: Color) -> Result<f32> {
        let stacked = self.w < 210.;
        let wide = self.w >= 300.;
        let center = if stacked {
            6.
        } else if wide {
            108.
        } else {
            82.
        };
        let width = (self.w - 16. - center) / 2.;
        let y = self.y + 2.;
        let h = if stacked { 28. } else { 35. };
        for (left, name, signal, color) in [
            (true, "TC", self.data.tc_active, GOOD),
            (false, "ABS", self.data.abs_active, WARN),
        ] {
            let x = if left { 8. } else { self.w - width - 8. };
            let active = signal == Some(true);
            let fg = if active { DARK } else { MUTED };
            p.rounded(x, y, width, h, 4., if active { color } else { TILE });
            let stripe_x = if left { x + 7. } else { x + width - 20. };
            if signal.is_none() {
                p.rect(stripe_x, y + h / 2. - 1., 12., 2., MUTED);
            } else {
                for i in 0..3 {
                    let start = stripe_x + i as f32 * 4.;
                    p.line(
                        (start, y + h - 8.),
                        (start + 5., y + 8.),
                        2.5,
                        if active { DARK } else { TRACK },
                    );
                }
            }
            p.text(
                name,
                if left { x + 20. } else { x },
                y,
                width - 20.,
                h,
                if wide { 25. } else { 18. },
                fg,
                true,
                true,
            )?;
        }
        let rpm = self.number("rpm", 0);
        if stacked {
            p.text(&rpm, 9., y + h, self.w - 60., 34., 23., ink, true, false)?;
            p.right(
                self.tr("об/мин"),
                self.w - 55.,
                y + h,
                46.,
                34.,
                11.,
                MUTED,
                false,
            )?;
            Ok(y + h + 36.)
        } else {
            let size = if wide { 28. } else { 24. };
            p.text(&rpm, 0., y - 2., self.w, 26., size, ink, true, true)?;
            p.text(
                self.tr("об/мин"),
                0.,
                y + 21.,
                self.w,
                15.,
                10.,
                MUTED,
                false,
                true,
            )?;
            Ok(y + h + 8.)
        }
    }

    pub(super) fn pedals(&self, p: &mut Painter) -> Result<()> {
        let n = if self.option("clutch") == true { 3 } else { 2 };
        let horizontal = self.option("direction") == "horizontal";
        for (i, (k, label, c)) in [
            ("throttle", "Газ", GOOD),
            ("brake", "Тормоз", HOT),
            ("clutch", "Сцепление", BLUE),
        ]
        .iter()
        .take(n)
        .enumerate()
        {
            let val = self.num(k);
            let amount = val.unwrap_or_default().clamp(0., 1.) as f32;
            let number = val.map_or_else(|| "—".into(), |v| format!("{:.0}%", v * 100.));
            let labels = self.opts["labels"] != false;
            if horizontal {
                let y = self.y + i as f32 * 17.;
                let x = if labels { 68. } else { 10. };
                let width = self.w - x - 46.;
                if labels {
                    p.text(
                        self.tr(label),
                        9.,
                        y,
                        58.,
                        16.,
                        10.,
                        self.muted,
                        false,
                        false,
                    )?;
                }
                p.rect(x, y + 5., width, 7., TRACK);
                p.rect(x, y + 5., width * amount, 7., *c);
                p.right(&number, self.w - 44., y, 35., 16., 12., self.ink, true)?;
            } else {
                let width = (self.w - 8.) / n as f32;
                let x = 4. + i as f32 * width;
                let left = x + width / 2. - 13.;
                p.rect(left, self.y, 26., 43., TRACK);
                p.rect(left, self.y + 43. * (1. - amount), 26., 43. * amount, *c);
                for step in 1..8 {
                    p.rect(left, self.y + step as f32 * 43. / 8., 26., 1., DARK);
                }
                p.text(
                    &number,
                    x,
                    self.y + 45.,
                    width,
                    18.,
                    16.,
                    self.ink,
                    true,
                    true,
                )?;
                if labels {
                    p.text(
                        self.tr(label),
                        x,
                        self.y + 62.,
                        width,
                        14.,
                        9.,
                        self.muted,
                        false,
                        true,
                    )?;
                }
            }
        }
        Ok(())
    }
    pub(super) fn corners(&self, p: &mut Painter) -> Result<()> {
        let key = self.key;
        let k = match key {
            "pressure" => "pressurePsi",
            "tyre-temp" => "tyreTempC",
            "brake-temp" => "brakeTempC",
            "wheel-slip" => "slipRatio",
            "suspension" => "suspensionMm",
            _ if self.option("part") == "discs" => "discMm",
            _ => "padMm",
        };
        let kpa = self.scene.units["pressure"] == "kpa";
        let unit = match key {
            "pressure" if kpa => "kPa",
            "pressure" => "psi",
            "wheel-slip" => "%",
            "brake-life" | "suspension" => self.tr("мм"),
            _ => self.temp_unit(),
        };
        let mid = self.w / 2.;
        let width = (self.w - 42.) / 2.;
        let labels = self.opts["labels"] != false;
        // Axles keep the four readings oriented even when labels are hidden.
        for dy in [17., 55.] {
            p.rect(mid - 8., self.y + dy, 16., 1.5, TRACK);
            for dx in [-11., 7.] {
                p.rounded(mid + dx, self.y + dy - 4., 4., 10., 1.5, self.muted);
            }
        }
        p.text(
            unit,
            mid - 13.,
            self.y + 25.,
            26.,
            22.,
            11.,
            self.muted,
            false,
            true,
        )?;
        for (i, name) in ["ЛП", "ПП", "ЛЗ", "ПЗ"].iter().enumerate() {
            let val = self.s()[k][i].as_f64();
            let x = if i % 2 == 0 { 7. } else { mid + 14. };
            let y = self.y + (i / 2) as f32 * 38.;
            let hot = val.is_some_and(|v| match key {
                "pressure" => self.n("highPsi") > 0. && v > self.n("highPsi"),
                "wheel-slip" => v.abs() * 100. >= self.n("limit"),
                "tyre-temp" | "brake-temp" => self.n("highC") > 0. && v > self.n("highC"),
                _ => false,
            });
            let cold = val.is_some_and(|v| match key {
                "pressure" => self.n("lowPsi") > 0. && v < self.n("lowPsi"),
                "brake-life" => self.n("minMm") > 0. && v < self.n("minMm"),
                _ => false,
            });
            let value = match key {
                "pressure" if kpa => self.fmt(val.map(|v| v * 6.894757), 0),
                "wheel-slip" => self.fmt(val.map(|v| v * 100.), 1),
                "tyre-temp" | "brake-temp" => self.temperature(val),
                _ => self.fmt(val, 1),
            };
            let (bg, fg) = if hot {
                (0x4c2b19, WARN)
            } else if cold {
                (0x173958, BLUE)
            } else {
                (TILE, self.ink)
            };
            p.rounded(x, y, width, 35., 4., bg);
            if labels {
                p.text(
                    self.tr(name),
                    x,
                    y + 1.,
                    width,
                    12.,
                    9.,
                    self.muted,
                    false,
                    true,
                )?;
            }
            let size = if value.chars().count() > 5 { 14. } else { 18. };
            p.text(
                &value,
                x,
                y + if labels { 11. } else { 6. },
                width,
                23.,
                size,
                fg,
                true,
                true,
            )?;
            if key == "suspension" {
                if let Some(v) = val {
                    let travel = self.n("travel").max(1.);
                    p.rect(
                        x + 3.,
                        y + 32.,
                        (width - 6.) * ((v / travel + 1.) / 2.).clamp(0., 1.) as f32,
                        2.,
                        self.accent,
                    );
                }
            }
        }
        Ok(())
    }
    pub(super) fn trace(&self, p: &mut Painter) -> Result<()> {
        let (w, h) = (self.w - 20., 65.);
        let clutch = self.option("clutch") == true;
        let assists = self.option("assists") == true;
        let last = self.data.history.back().map_or(0, |p| p.time);
        let span = (self.n("seconds").clamp(2., 12.) * 1000.) as i64;
        p.rounded(10., self.y, w, h, 3., 0x070b10);
        let seconds = span / 1000;
        for i in 1..seconds {
            let x = 10. + w * i as f32 / seconds as f32;
            p.line((x, self.y), (x, self.y + h), 0.65, 0x26303b);
        }
        let mut has_segment = false;
        for i in 1..4 {
            let y = self.y + h * i as f32 / 4.;
            p.line((10., y), (10. + w, y), 1., TRACK);
        }
        let mut previous: Option<&crate::hud::Probe> = None;
        let x = |t: i64| 10. + w * (1. - (last - t) as f32 / span as f32);
        for point in self.data.history.iter().filter(|v| v.time >= last - span) {
            if let Some(prev) = previous {
                if point.time - prev.time <= 200 {
                    for (left, right, c, visible) in [
                        (prev.throttle, point.throttle, GOOD, true),
                        (prev.brake, point.brake, HOT, true),
                        (prev.clutch, point.clutch, BLUE, clutch),
                    ] {
                        if let (Some(a), Some(b), true) = (left, right, visible) {
                            has_segment = true;
                            segment(
                                p,
                                (x(prev.time), self.y + h * (1. - a.clamp(0., 1.) as f32)),
                                (x(point.time), self.y + h * (1. - b.clamp(0., 1.) as f32)),
                                2.,
                                c,
                            );
                        }
                    }
                }
            }
            if assists {
                for (active, c) in [
                    (point.tc && !previous.is_some_and(|v| v.tc), GOOD),
                    (point.abs && !previous.is_some_and(|v| v.abs), WARN),
                ] {
                    if active {
                        for i in (0..h as i32).step_by(4) {
                            p.rect(x(point.time), self.y + i as f32, 0.85, 2., c);
                        }
                    }
                }
            }
            previous = Some(point);
        }
        if !has_segment {
            p.text(
                if !self.data.sample.is_null() && self.data.history.len() < 2 {
                    self.tr("Сбор истории")
                } else {
                    "—"
                },
                10.,
                self.y,
                w,
                h,
                11.,
                self.muted,
                false,
                true,
            )?;
        }
        if self.opts["labels"] != false {
            let mut x = 10.;
            let en = self.scene.locale == "en";
            for (name, c, width, show) in [
                ("Газ", GOOD, if en { 49. } else { 29. }, true),
                ("Тормоз", HOT, if en { 40. } else { 46. }, true),
                ("Сцепление", BLUE, if en { 42. } else { 60. }, clutch),
                ("TC", GOOD, 25., assists),
                ("ABS", WARN, 30., assists),
            ] {
                if show {
                    if matches!(name, "TC" | "ABS") {
                        for offset in [6., 10., 14.] {
                            p.rect(x + 1., self.y + h + offset, 2., 2., c);
                        }
                    } else {
                        p.circle(x + 2., self.y + h + 11., 2.5, c, true);
                    }
                    p.text(
                        self.tr(name),
                        x + 9.,
                        self.y + h + 3.,
                        width - 9.,
                        16.,
                        9.5,
                        self.muted,
                        false,
                        false,
                    )?;
                    x += width;
                }
            }
        }
        Ok(())
    }
    pub(super) fn spatial(&self, p: &mut Painter) -> Result<()> {
        if self.key == "radar" {
            let (x, y) = (self.w / 2., self.y + 66.);
            let r = 60.;
            let range = self.n("range").max(1.);
            p.circle(x, y, r, CELL, true);
            p.circle(x, y, r * 0.5, TILE, true);
            p.line((x - r, y), (x + r, y), 1., TRACK);
            p.line((x, y - r), (x, y + r), 1., TRACK);
            p.circle(x, y, r, TRACK, false);
            p.circle(x, y, r * 0.5, TRACK, false);
            for tick in 0..48 {
                let t = tick as f32 * std::f32::consts::TAU / 48.;
                let (dy, dx) = t.sin_cos();
                let at = |radius| (x + radius * dx, y + radius * dy);
                if tick % 4 == 0 {
                    p.line(at(r - 6.), at(r), 1.5, self.muted);
                } else {
                    p.line(at(r - 3.), at(r), 1., TRACK);
                }
            }
            if self.opts["labels"] != false {
                let label = format!("{} {}", range, self.tr("м"));
                p.right(
                    &label,
                    self.w - 46.,
                    self.y + 117.,
                    36.,
                    16.,
                    10.,
                    self.muted,
                    false,
                )?;
            }
            if let Some(cars) = self.s()["radar"].as_array() {
                for car in cars.iter().filter(|c| dist(c) <= range) {
                    let (dx, dy) = xy(car);
                    let scale = r / range as f32;
                    let close = dx.abs() <= 4. && dy.abs() <= 6.;
                    let c = if close { HOT } else { WHITE };
                    let cx = x + dx * scale;
                    let cy = y - dy * scale;
                    p.rounded(cx - 4.5, cy - 7., 9., 14., 3., DARK);
                    p.rounded(cx - 3.5, cy - 6., 7., 12., 2., c);
                }
            } else {
                p.text(
                    self.tr("Нет координат"),
                    5.,
                    y + 18.,
                    self.w - 10.,
                    20.,
                    11.,
                    MUTED,
                    false,
                    true,
                )?;
            }
            p.line((x - 4., y - 11.), (x, y - 15.), 2., self.accent);
            p.line((x, y - 15.), (x + 4., y - 11.), 2., self.accent);
            p.rounded(x - 5., y - 9., 10., 18., 3., DARK);
            p.rounded(x - 4., y - 8., 8., 16., 2., self.accent);
            p.rect(x - 3., y - 4., 6., 3., contrast(self.accent));
        } else {
            let Some(points) = self.data.track_path["points"]
                .as_array()
                .filter(|p| p.len() > 1)
            else {
                return p.text(
                    self.tr("Нужен полный валидный круг"),
                    6.,
                    self.y + 35.,
                    self.w - 12.,
                    25.,
                    11.,
                    MUTED,
                    false,
                    true,
                );
            };
            let (mut xmin, mut ymin) = (f32::INFINITY, f32::INFINITY);
            let (mut xmax, mut ymax) = (f32::NEG_INFINITY, f32::NEG_INFINITY);
            for pt in points {
                let (x, y) = xy(pt);
                xmin = xmin.min(x);
                xmax = xmax.max(x);
                ymin = ymin.min(y);
                ymax = ymax.max(y);
            }
            let scale = (194. / (xmax - xmin).max(1.)).min(102. / (ymax - ymin).max(1.));
            let project = |v: &Value| {
                let (x, y) = xy(v);
                (
                    self.w / 2. + (x - (xmax + xmin) / 2.) * scale,
                    self.y + 60. - (y - (ymax + ymin) / 2.) * scale,
                )
            };
            for (thickness, c) in [(7., TRACK), (3., MUTED)] {
                let mut prev = project(&points[0]);
                for pt in &points[1..] {
                    let next = project(pt);
                    segment(p, prev, next, thickness, c);
                    prev = next;
                }
            }
            if let Some(cars) = self.s()["cars"].as_array() {
                for player in [false, true] {
                    if !player && self.option("showCars") != true {
                        continue;
                    }
                    for car in cars.iter().filter(|c| c["player"] == player) {
                        let (x, y) = project(car);
                        if x >= 8. && x <= self.w - 8. && y >= self.y && y <= self.y + 122. {
                            let r = if player { 5. } else { 3. };
                            p.circle(x, y, r + 1.5, DARK, true);
                            p.circle(x, y, r, if player { self.accent } else { WHITE }, true);
                            if player {
                                p.circle(x, y, 2., contrast(self.accent), true);
                            }
                        }
                    }
                }
            }
        }
        Ok(())
    }
}
