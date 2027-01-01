// Nested-sheet imposition. Four pages per sheet.

pub struct Sheet {
    pub index: i64,
    pub depth: i64,
    pub front: [i64; 2],
    pub back: [i64; 2],
}

pub fn impose_signature(start_page: i64, pages: i64) -> Result<Vec<Sheet>, &'static str> {
    if pages < 4 || pages % 4 != 0 {
        return Err("IMPOSE_PAGES_INVALID");
    }
    if start_page < 1 {
        return Err("IMPOSE_PAGES_INVALID");
    }
    let mut sheets = Vec::new();
    let count = pages / 4;
    for j in 0..count {
        sheets.push(Sheet {
            index: j,
            depth: j,
            front: [start_page + pages - 1 - 2 * j, start_page + 2 * j],
            back: [start_page + 2 * j + 1, start_page + pages - 2 - 2 * j],
        });
    }
    Ok(sheets)
}

pub struct PlannedSheet {
    pub signature_index: i64,
    pub sheet_index: i64,
    pub start_page: i64,
    pub pages: i64,
    pub front: [i64; 2],
    pub back: [i64; 2],
    pub blank_front: Vec<i64>,
    pub blank_back: Vec<i64>,
}

pub struct PlanResult {
    pub sheets: Vec<PlannedSheet>,
    pub total_sheets: i64,
}

pub fn plan_sheets(sizes: &[i64], original_pages: i64) -> Result<PlanResult, &'static str> {
    if sizes.is_empty() {
        return Err("IMPOSE_PAGES_INVALID");
    }
    if original_pages <= 0 {
        return Err("PAGES_RANGE");
    }
    let mut sheets = Vec::new();
    let mut start_page = 1i64;
    let mut total = 0i64;
    for (si, &size) in sizes.iter().enumerate() {
        let sig = impose_signature(start_page, size)?;
        for sh in sig {
            let blank_front = sh.front.iter().filter(|&&p| p > original_pages).cloned().collect();
            let blank_back = sh.back.iter().filter(|&&p| p > original_pages).cloned().collect();
            sheets.push(PlannedSheet {
                signature_index: si as i64,
                sheet_index: sh.index,
                start_page,
                pages: size,
                front: sh.front,
                back: sh.back,
                blank_front,
                blank_back,
            });
            total += 1;
        }
        start_page += size;
    }
    Ok(PlanResult {
        sheets,
        total_sheets: total,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn vectors() {
        let s = impose_signature(1, 4).unwrap();
        assert_eq!(s[0].front, [4, 1]);
        assert_eq!(s[0].back, [2, 3]);
        let s = impose_signature(1, 32).unwrap();
        assert_eq!(s[7].front, [18, 15]);
        assert_eq!(s[7].back, [16, 17]);
        let p = plan_sheets(&[32, 16], 48).unwrap();
        assert_eq!(p.total_sheets, 12);
        assert_eq!(p.sheets[8].front, [48, 33]);
        let p = plan_sheets(&[16, 4], 18).unwrap();
        let last = p.sheets.last().unwrap();
        assert_eq!(last.front, [20, 17]);
        assert_eq!(last.blank_front, vec![20]);
        assert_eq!(last.blank_back, vec![19]);
    }
}
