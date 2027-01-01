// Spine, case and wrap layout.
use crate::mathx::round_div;
use serde::Serialize;

#[derive(Serialize)]
pub struct CoverLayout {
    pub spine_ticks: i64,
    pub board_w: i64,
    pub board_h: i64,
    pub case_w: i64,
    pub case_h: i64,
    pub wrap_w: i64,
    pub wrap_h: i64,
    pub spine_mm100: i64,
    pub case_mm100: i64,
    pub wrap_mm100: i64,
    pub wrap_h_mm100: i64,
}

pub fn cover_layout(
    trim_w: i64,
    trim_h: i64,
    pages: i64,
    caliper_um: i64,
    hinge_ticks: i64,
    square_ticks: i64,
    turn_in_ticks: i64,
) -> Result<CoverLayout, &'static str> {
    if trim_w <= 0 || trim_h <= 0 || hinge_ticks < 0 || square_ticks < 0 || turn_in_ticks < 0 {
        return Err("COVER_INPUT_RANGE");
    }
    if pages <= 0 || pages % 2 != 0 {
        return Err("PAGES_INVALID");
    }
    if caliper_um <= 0 {
        return Err("PAPER_CALIPER_RANGE");
    }
    let spine = round_div(pages * caliper_um * 1143, 50);
    let board_w = trim_w + 2 * square_ticks;
    let board_h = trim_h + 2 * square_ticks;
    let case_w = 2 * board_w + spine + 2 * hinge_ticks;
    let case_h = board_h;
    let wrap_w = case_w + 2 * turn_in_ticks;
    let wrap_h = case_h + 2 * turn_in_ticks;
    Ok(CoverLayout {
        spine_ticks: spine,
        board_w,
        board_h,
        case_w,
        case_h,
        wrap_w,
        wrap_h,
        spine_mm100: round_div(spine * 100, 45720),
        case_mm100: round_div(case_w * 100, 45720),
        wrap_mm100: round_div(wrap_w * 100, 45720),
        wrap_h_mm100: round_div(wrap_h * 100, 45720),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn vectors() {
        let mm = 45720;
        let c = cover_layout(148 * mm, 210 * mm, 320, 100, 8 * mm, 3 * mm, 15 * mm).unwrap();
        assert_eq!(c.spine_ticks, 731520);
        assert_eq!(c.board_w, 7040880);
        assert_eq!(c.board_h, 9875520);
        assert_eq!(c.case_w, 15544800);
        assert_eq!(c.wrap_w, 16916400);
        assert_eq!(c.wrap_h, 11247120);
        assert_eq!(c.spine_mm100, 1600);
        assert_eq!(cover_layout(0, 210 * mm, 320, 100, 0, 0, 0).unwrap_err(), "COVER_INPUT_RANGE");
        assert_eq!(cover_layout(148 * mm, 210 * mm, 321, 100, 0, 0, 0).unwrap_err(), "PAGES_INVALID");
    }
}
