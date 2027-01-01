// Integration test: every golden fixture case must match the Rust engine exactly.
use quire_forge_engine::run_case;
use serde_json::Value;
use std::fs;

const FIXTURE_FILES: [&str; 6] = [
    "units-vectors.json",
    "paper-vectors.json",
    "signature-vectors.json",
    "imposition-vectors.json",
    "grain-vectors.json",
    "cover-vectors.json",
];

fn fixture_dir() -> String {
    let manifest = env!("CARGO_MANIFEST_DIR");
    let a = format!("{}/../fixtures", manifest);
    if std::path::Path::new(&a).is_dir() {
        a
    } else {
        "./fixtures".to_string()
    }
}

#[test]
fn all_fixture_vectors_match() {
    let dir = fixture_dir();
    let mut total = 0usize;
    for file in FIXTURE_FILES {
        let path = std::path::Path::new(&dir).join(file);
        let text = fs::read_to_string(&path).expect("fixture");
        let parsed: Value = serde_json::from_str(&text).expect("parse");
        let cases = parsed.get("cases").and_then(|c| c.as_array()).expect("cases");
        for case in cases {
            total += 1;
            let input = case.get("input").cloned().unwrap();
            let op = input.get("op").and_then(|o| o.as_str()).unwrap();
            let args = input.get("args").and_then(|a| a.as_array()).cloned().unwrap();
            let actual = run_case(op, &args);
            let expected = case.get("expected").cloned().unwrap();
            assert_eq!(actual, expected, "case {} in {}", case.get("id").unwrap(), file);
        }
    }
    assert!(total >= 400, "expected at least 400 vectors, got {}", total);
}
