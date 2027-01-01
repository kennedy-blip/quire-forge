// Grain direction and panel yield.
use crate::mathx::floor_div;

pub struct GrainFit {
    pub code: &'static str,
    pub cols: i64,
    pub rows: i64,
    pub yield_panels: i64,
    pub rotated: bool,
}

pub fn grain_fit(sheet_w: i64, sheet_h: i64, piece_w: i64, piece_h: i64, axis: &str) -> Result<GrainFit, &'static str> {
    if sheet_w <= 0 || sheet_h <= 0 || piece_w <= 0 || piece_h <= 0 {
        return Err("DIM_RANGE");
    }
    if axis != "width" && axis != "height" {
        return Err("GRAIN_AXIS_INVALID");
    }
    if axis == "height" {
        if piece_w <= sheet_w && piece_h <= sheet_h {
            let cols = floor_div(sheet_w, piece_w);
            let rows = floor_div(sheet_h, piece_h);
            return Ok(GrainFit { code: "GRAIN_ALIGNED", cols, rows, yield_panels: cols * rows, rotated: false });
        }
        return Ok(GrainFit { code: "GRAIN_IMPOSSIBLE", cols: 0, rows: 0, yield_panels: 0, rotated: false });
    }
    if piece_h <= sheet_w && piece_w <= sheet_h {
        let cols = floor_div(sheet_w, piece_h);
        let rows = floor_div(sheet_h, piece_w);
        return Ok(GrainFit { code: "GRAIN_ROTATED", cols, rows, yield_panels: cols * rows, rotated: true });
    }
    Ok(GrainFit { code: "GRAIN_IMPOSSIBLE", cols: 0, rows: 0, yield_panels: 0, rotated: true })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn vectors() {
        let mm = 45720;
        let a = grain_fit(210 * mm, 297 * mm, 148 * mm, 210 * mm, "height").unwrap();
        assert_eq!(a.code, "GRAIN_ALIGNED");
        assert_eq!(a.yield_panels, 1);
        let b = grain_fit(297 * mm, 420 * mm, 148 * mm, 210 * mm, "width").unwrap();
        assert_eq!(b.code, "GRAIN_ROTATED");
        assert_eq!(b.yield_panels, 2);
        let c = grain_fit(200 * mm, 200 * mm, 210 * mm, 210 * mm, "height").unwrap();
        assert_eq!(c.code, "GRAIN_IMPOSSIBLE");
        assert_eq!(c.yield_panels, 0);
    }
}
