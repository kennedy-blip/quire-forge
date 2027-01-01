// Exact print unit system. One tick is 1/45720 millimetre.
use crate::mathx::round_div;

pub const TICKS_PER_MM: i64 = 45720;
pub const TICKS_PER_IN: i64 = 1161288;
pub const TICKS_PER_PT: i64 = 16129;
pub const TICKS_PER_PICA: i64 = 193548;

fn positive(v: i64) -> Result<i64, &'static str> {
    if v <= 0 {
        Err("LENGTH_RANGE")
    } else {
        Ok(v)
    }
}

pub fn to_ticks_mm(mm: i64) -> Result<i64, &'static str> {
    Ok(positive(mm)? * TICKS_PER_MM)
}

pub fn to_ticks_pt(pt: i64) -> Result<i64, &'static str> {
    Ok(positive(pt)? * TICKS_PER_PT)
}

pub fn to_ticks_pica(pica: i64) -> Result<i64, &'static str> {
    Ok(positive(pica)? * TICKS_PER_PICA)
}

pub fn to_ticks_in(inches_times_1000: i64) -> Result<i64, &'static str> {
    Ok(round_div(positive(inches_times_1000)? * TICKS_PER_IN, 1000))
}

pub fn to_pt(ticks: i64) -> Result<i64, &'static str> {
    Ok(round_div(positive(ticks)?, TICKS_PER_PT))
}

pub fn to_mm100(ticks: i64) -> Result<i64, &'static str> {
    Ok(round_div(positive(ticks)? * 100, TICKS_PER_MM))
}

pub fn ticks_range_ok(ticks: i64) -> bool {
    ticks >= 1 && ticks <= 100_000_000_000
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn vectors() {
        assert_eq!(to_ticks_mm(210).unwrap(), 9601200);
        assert_eq!(to_ticks_mm(297).unwrap(), 13578840);
        assert_eq!(to_ticks_pt(612).unwrap(), 9870948);
        assert_eq!(to_ticks_in(8500).unwrap(), 9870948);
        assert_eq!(to_pt(9601200).unwrap(), 595);
        assert_eq!(to_pt(13578840).unwrap(), 842);
        assert_eq!(to_pt(9870948).unwrap(), 612);
        assert_eq!(to_mm100(731520).unwrap(), 1600);
        assert_eq!(to_ticks_mm(0).unwrap_err(), "LENGTH_RANGE");
    }
}
