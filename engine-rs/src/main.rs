// Fixtures CLI. Prints canonical JSON (sorted keys, compact) for every case.
use quire_forge_engine::run_case;
use serde_json::{json, Value};
use std::env;
use std::fs;

const FIXTURE_FILES: [&str; 6] = [
    "units-vectors.json",
    "paper-vectors.json",
    "signature-vectors.json",
    "imposition-vectors.json",
    "grain-vectors.json",
    "cover-vectors.json",
];

fn main() {
    let args: Vec<String> = env::args().collect();
    let mut dir = "../fixtures".to_string();
    if args.iter().any(|a| a == "--fixtures") {
        if let Some(pos) = args.iter().position(|a| a == "--fixtures") {
            if let Some(next) = args.get(pos + 1) {
                if !next.starts_with('-') {
                    dir = next.clone();
                }
            }
        }
    }
    if !std::path::Path::new(&dir).is_dir() && std::path::Path::new("./fixtures").is_dir() {
        dir = "./fixtures".to_string();
    }
    let mut out: Vec<Value> = Vec::new();
    for file in FIXTURE_FILES {
        let path = std::path::Path::new(&dir).join(file);
        let text = fs::read_to_string(&path).unwrap_or_else(|_| panic!("missing fixture {}", path.display()));
        let parsed: Value = serde_json::from_str(&text).expect("fixture parse");
        if let Some(cases) = parsed.get("cases").and_then(|c| c.as_array()) {
            for case in cases {
                let id = case.get("id").cloned().unwrap_or(Value::Null);
                let input = case.get("input").cloned().unwrap_or(json!({}));
                let op = input.get("op").and_then(|o| o.as_str()).unwrap_or("");
                let cargs = input.get("args").and_then(|a| a.as_array()).cloned().unwrap_or_default();
                let actual = run_case(op, &cargs);
                out.push(json!({ "id": id, "actual": actual }));
            }
        }
    }
    println!("{}", serde_json::to_string(&out).unwrap());
}
