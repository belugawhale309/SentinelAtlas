//! Offline query client for the same engine as the browser dashboard.
use serde_json::{json, Value};
use std::{env, process::ExitCode};

fn run() -> Result<(), String> {
    let mut filters = json!({"role":"AI-enabled","from":"2000-01-01","to":"2200-01-01"});
    let mut args = env::args().skip(1);
    while let Some(k) = args.next() {
        let key = k.trim_start_matches('-').replace('-', "_");
        match key.as_str() {
            "help" | "h" => {
                println!("sentinel-atlas [--q TERM] [--org-only] [--exact NAME]\n  [--from YYYY-MM-DD] [--to YYYY-MM-DD] [--country NAME] [--sector NAME]\n  [--method NAME] [--source-kind NAME] [--outcome NAME] [--role AI-enabled|AI-targeted|all]\n  [--data Yes|No|Unknown] [--named] [--observed-only]");
                return Ok(());
            }
            "org_only" | "named" | "observed_only" => filters[&key] = json!(true),
            "q" | "exact" | "from" | "to" | "country" | "sector" | "method" | "source_kind"
            | "outcome" | "role" | "data" => {
                let arg = args
                    .next()
                    .ok_or_else(|| format!("Expected a value for {k}"))?;
                if key == "role" && arg == "all" {
                    filters["role"] = json!("")
                } else {
                    filters[&key] = json!(arg)
                }
            }
            _ => return Err(format!("Unknown argument {k}. Use --help for usage.")),
        }
    }
    let rows: Value =
        serde_json::from_slice(sentinel_atlas::SNAPSHOT).map_err(|e| e.to_string())?;
    let request = json!({"rows":rows,"filters":filters,"buckets":[filters["from"]]});
    let response =
        sentinel_atlas::process(&serde_json::to_vec(&request).map_err(|e| e.to_string())?);
    let report: Value = serde_json::from_slice(&response).map_err(|e| e.to_string())?;
    if let Some(error) = report["error"].as_str() {
        return Err(error.into());
    }
    let matches: Vec<_> = report["hits"]
        .as_array()
        .ok_or("Missing report indices")?
        .iter()
        .filter_map(|n| rows.get(n.as_u64()? as usize))
        .collect();
    println!(
        "{}",
        serde_json::to_string_pretty(
            &json!({"stats":report["stats"],"records":matches,"edges":report["edges"]})
        )
        .map_err(|e| e.to_string())?
    );
    Ok(())
}
fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(message) => {
            eprintln!("{message}");
            ExitCode::FAILURE
        }
    }
}
