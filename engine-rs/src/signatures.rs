// Signature planner. Minimum-signature decomposition over an allowed size set.
pub fn validate_allowed_sizes(allowed: &[i64]) -> Result<Vec<i64>, &'static str> {
    if allowed.is_empty() {
        return Err("ALLOWED_SIZES_INVALID");
    }
    let mut seen = Vec::new();
    for &s in allowed {
        if s < 4 || s > 64 || s % 4 != 0 {
            return Err("ALLOWED_SIZES_INVALID");
        }
        if seen.contains(&s) {
            return Err("ALLOWED_SIZES_INVALID");
        }
        seen.push(s);
    }
    Ok(allowed.to_vec())
}

fn is_better(a: &[i64], b: &[i64]) -> bool {
    if a.len() != b.len() {
        return a.len() < b.len();
    }
    for i in 0..a.len() {
        if a[i] != b[i] {
            return a[i] > b[i];
        }
    }
    false
}

pub struct SignaturePlan {
    pub original_pages: i64,
    pub padding: i64,
    pub padded_pages: i64,
    pub sizes: Vec<i64>,
    pub signature_count: i64,
}

pub fn signature_plan(pages: i64, allowed_sizes: &[i64]) -> Result<SignaturePlan, &'static str> {
    if pages <= 0 || pages > 4000 {
        return Err("PAGES_RANGE");
    }
    let sizes = validate_allowed_sizes(allowed_sizes)?;
    let padding = (4 - (pages % 4)) % 4;
    let padded = pages + padding;
    let mut dp: Vec<Option<Vec<i64>>> = vec![None; (padded + 1) as usize];
    dp[0] = Some(Vec::new());
    let mut n = 4;
    while n <= padded {
        let mut best: Option<Vec<i64>> = None;
        for &s in &sizes {
            if s > n {
                continue;
            }
            if let Some(prev) = &dp[(n - s) as usize] {
                let mut candidate = prev.clone();
                candidate.push(s);
                candidate.sort_by(|a, b| b.cmp(a));
                let replace = match &best {
                    None => true,
                    Some(b) => is_better(&candidate, b),
                };
                if replace {
                    best = Some(candidate);
                }
            }
        }
        dp[n as usize] = best;
        n += 4;
    }
    match dp[padded as usize].clone() {
        None => Err("SIGNATURE_UNREPRESENTABLE"),
        Some(sizes) => Ok(SignaturePlan {
            original_pages: pages,
            padding,
            padded_pages: padded,
            signature_count: sizes.len() as i64,
            sizes,
        }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn vectors() {
        let a = [4, 8, 16, 32];
        assert_eq!(signature_plan(48, &a).unwrap().sizes, vec![32, 16]);
        assert_eq!(signature_plan(28, &a).unwrap().sizes, vec![16, 8, 4]);
        assert_eq!(signature_plan(100, &a).unwrap().sizes, vec![32, 32, 32, 4]);
        assert_eq!(signature_plan(18, &a).unwrap().padding, 2);
        assert_eq!(signature_plan(20, &[8]).unwrap_err(), "SIGNATURE_UNREPRESENTABLE");
        assert_eq!(signature_plan(0, &a).unwrap_err(), "PAGES_RANGE");
        assert_eq!(signature_plan(20, &[6, 10]).unwrap_err(), "ALLOWED_SIZES_INVALID");
    }
}
