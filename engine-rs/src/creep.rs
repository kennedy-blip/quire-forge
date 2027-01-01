// Creep guard. Signature of N pages is N/4 nested sheets; outermost depth 0.
use crate::mathx::round_div;

pub fn sheet_shift_um(depth: i64, caliper_um: i64) -> Result<i64, &'static str> {
    if depth < 0 {
        return Err("CREEP_PAGES_INVALID");
    }
    if caliper_um <= 0 {
        return Err("PAPER_CALIPER_RANGE");
    }
    Ok(depth * caliper_um)
}

pub fn max_creep_um(pages: i64, caliper_um: i64) -> Result<i64, &'static str> {
    if pages < 4 || pages % 4 != 0 {
        return Err("CREEP_PAGES_INVALID");
    }
    if caliper_um <= 0 {
        return Err("PAPER_CALIPER_RANGE");
    }
    Ok((pages / 4 - 1) * caliper_um)
}

pub struct CreepGuard {
    pub max_creep_um: i64,
    pub max_creep_mm100: i64,
    pub fits: bool,
    pub code: &'static str,
    pub shifts: Vec<i64>,
}

pub fn creep_guard(pages: i64, caliper_um: i64, fore_edge_trim_um: i64) -> Result<CreepGuard, &'static str> {
    if pages < 4 || pages % 4 != 0 {
        return Err("CREEP_PAGES_INVALID");
    }
    if caliper_um <= 0 {
        return Err("PAPER_CALIPER_RANGE");
    }
    if fore_edge_trim_um <= 0 {
        return Err("TRIM_ALLOWANCE_RANGE");
    }
    let max = max_creep_um(pages, caliper_um)?;
    let fits = max <= fore_edge_trim_um;
    let mut shifts = Vec::new();
    let sheets = pages / 4;
    for d in 0..sheets {
        shifts.push(d * caliper_um);
    }
    Ok(CreepGuard {
        max_creep_um: max,
        max_creep_mm100: round_div(max, 10),
        fits,
        code: if fits { "CREEP_OK" } else { "CREEP_EXCEEDS_TRIM" },
        shifts,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn vectors() {
        let g = creep_guard(16, 100, 500).unwrap();
        assert_eq!(g.max_creep_um, 300);
        assert_eq!(g.shifts, vec![0, 100, 200, 300]);
        assert_eq!(g.code, "CREEP_OK");
        let g = creep_guard(32, 100, 500).unwrap();
        assert_eq!(g.max_creep_um, 700);
        assert_eq!(g.code, "CREEP_EXCEEDS_TRIM");
        assert_eq!(creep_guard(16, 100, 300).unwrap().fits, true);
    }
}
