// Integer math helpers. Pure integer arithmetic, no floating point.

pub fn floor_div(a: i64, b: i64) -> i64 {
    a / b
}

pub fn ceil_div(a: i64, b: i64) -> i64 {
    let v = -((-a) / b);
    if v < 0 {
        0
    } else {
        v
    }
}

pub fn round_div(a: i64, b: i64) -> i64 {
    (2 * a + b) / (2 * b)
}

pub fn clamp(v: i64, lo: i64, hi: i64) -> i64 {
    if v < lo {
        lo
    } else if v > hi {
        hi
    } else {
        v
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn vectors() {
        assert_eq!(round_div(5, 2), 3);
        assert_eq!(round_div(3, 2), 2);
        assert_eq!(round_div(1, 3), 0);
        assert_eq!(round_div(50800, 120), 423);
        assert_eq!(ceil_div(70, 6), 12);
        assert_eq!(ceil_div(72, 6), 12);
        assert_eq!(floor_div(7, 2), 3);
        assert_eq!(clamp(5, 1, 3), 3);
    }
}
