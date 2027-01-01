// Paper bulk, pages-per-inch and spine thickness.
use crate::mathx::round_div;

pub fn ppi_from_caliper(caliper_um: i64) -> Result<i64, &'static str> {
    if caliper_um <= 0 {
        return Err("PAPER_CALIPER_RANGE");
    }
    Ok(round_div(50800, caliper_um))
}

pub fn caliper_from_ppi(ppi: i64) -> Result<i64, &'static str> {
    if ppi <= 0 {
        return Err("PAPER_PPI_RANGE");
    }
    Ok(round_div(50800, ppi))
}

pub fn spine_ticks(pages: i64, caliper_um: i64) -> Result<i64, &'static str> {
    if pages <= 0 || pages % 2 != 0 {
        return Err("PAGES_INVALID");
    }
    if caliper_um <= 0 {
        return Err("PAPER_CALIPER_RANGE");
    }
    Ok(round_div(pages * caliper_um * 1143, 50))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn vectors() {
        assert_eq!(ppi_from_caliper(100).unwrap(), 508);
        assert_eq!(ppi_from_caliper(120).unwrap(), 423);
        assert_eq!(ppi_from_caliper(90).unwrap(), 564);
        assert_eq!(ppi_from_caliper(150).unwrap(), 339);
        assert_eq!(caliper_from_ppi(508).unwrap(), 100);
        assert_eq!(spine_ticks(320, 100).unwrap(), 731520);
        assert_eq!(spine_ticks(96, 120).unwrap(), 263347);
        assert_eq!(spine_ticks(47, 100).unwrap_err(), "PAGES_INVALID");
        assert_eq!(ppi_from_caliper(0).unwrap_err(), "PAPER_CALIPER_RANGE");
    }
}
