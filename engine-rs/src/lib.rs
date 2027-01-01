// QUIRE-FORGE Rust engine. Mirrors src/engine in the web app function for function.
pub mod mathx;
pub mod units;
pub mod paper;
pub mod creep;
pub mod signatures;
pub mod imposition;
pub mod grain;
pub mod cover;

use serde_json::{json, Value};

fn as_i64(v: &Value) -> i64 {
    v.as_i64().unwrap_or(0)
}

fn as_vec(v: &Value) -> Vec<i64> {
    v.as_array()
        .map(|a| a.iter().map(as_i64).collect())
        .unwrap_or_default()
}

// Dispatch a fixture case operation to the engine and return canonical JSON.
pub fn run_case(op: &str, args: &[Value]) -> Value {
    let result: Result<Value, &'static str> = match op {
        "toTicksMm" => units::to_ticks_mm(as_i64(&args[0])).map(|v| json!(v)),
        "toTicksPt" => units::to_ticks_pt(as_i64(&args[0])).map(|v| json!(v)),
        "toTicksPica" => units::to_ticks_pica(as_i64(&args[0])).map(|v| json!(v)),
        "toTicksIn" => units::to_ticks_in(as_i64(&args[0])).map(|v| json!(v)),
        "toPt" => units::to_pt(as_i64(&args[0])).map(|v| json!(v)),
        "toMm100" => units::to_mm100(as_i64(&args[0])).map(|v| json!(v)),
        "ppiFromCaliper" => paper::ppi_from_caliper(as_i64(&args[0])).map(|v| json!(v)),
        "caliperFromPpi" => paper::caliper_from_ppi(as_i64(&args[0])).map(|v| json!(v)),
        "spineTicks" => paper::spine_ticks(as_i64(&args[0]), as_i64(&args[1])).map(|v| json!(v)),
        "sheetShiftUm" => creep::sheet_shift_um(as_i64(&args[0]), as_i64(&args[1])).map(|v| json!(v)),
        "maxCreepUm" => creep::max_creep_um(as_i64(&args[0]), as_i64(&args[1])).map(|v| json!(v)),
        "creepGuard" => creep::creep_guard(as_i64(&args[0]), as_i64(&args[1]), as_i64(&args[2])).map(|g| {
            json!({
                "maxCreepUm": g.max_creep_um,
                "maxCreepMm100": g.max_creep_mm100,
                "fits": g.fits,
                "code": g.code,
                "shifts": g.shifts
            })
        }),
        "signaturePlan" => signatures::signature_plan(as_i64(&args[0]), &as_vec(&args[1])).map(|p| {
            json!({
                "originalPages": p.original_pages,
                "padding": p.padding,
                "paddedPages": p.padded_pages,
                "sizes": p.sizes,
                "signatureCount": p.signature_count
            })
        }),
        "imposeSignature" => imposition::impose_signature(as_i64(&args[0]), as_i64(&args[1])).map(|sheets| {
            json!(sheets)
        }),
        "planSheets" => imposition::plan_sheets(&as_vec(&args[0]), as_i64(&args[1])).map(|p| {
            let sheets: Vec<Value> = p
                .sheets
                .iter()
                .map(|s| {
                    json!({
                        "signatureIndex": s.signature_index,
                        "sheetIndex": s.sheet_index,
                        "startPage": s.start_page,
                        "pages": s.pages,
                        "front": s.front,
                        "back": s.back,
                        "blankFront": s.blank_front,
                        "blankBack": s.blank_back
                    })
                })
                .collect();
            json!({ "sheets": sheets, "totalSheets": p.total_sheets })
        }),
        "grainFit" => grain::grain_fit(
            as_i64(&args[0]),
            as_i64(&args[1]),
            as_i64(&args[2]),
            as_i64(&args[3]),
            args[4].as_str().unwrap_or(""),
        )
        .map(|g| {
            json!({
                "code": g.code,
                "cols": g.cols,
                "rows": g.rows,
                "yield": g.yield_panels,
                "rotated": g.rotated
            })
        }),
        "coverLayout" => {
            let o = &args[0];
            cover::cover_layout(
                o.get("trimW").map(as_i64).unwrap_or(0),
                o.get("trimH").map(as_i64).unwrap_or(0),
                o.get("pages").map(as_i64).unwrap_or(0),
                o.get("caliperUm").map(as_i64).unwrap_or(0),
                o.get("hingeTicks").map(as_i64).unwrap_or(0),
                o.get("squareTicks").map(as_i64).unwrap_or(0),
                o.get("turnInTicks").map(as_i64).unwrap_or(0),
            )
            .map(|c| serde_json::to_value(c).unwrap_or(Value::Null))
        }
        _ => Err("UNKNOWN_OP"),
    };
    match result {
        Ok(v) => v,
        Err(code) => json!({ "error": code }),
    }
}
