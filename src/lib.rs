//! Query engine shared by the WebAssembly client and native tests.
//! Dates are validated ISO calendar dates, so string ordering is chronological.
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Deserialize, Debug, PartialEq)]
#[serde(deny_unknown_fields)]
struct Link {
    name: String,
    #[serde(rename = "type")]
    kind: String,
    link: String,
}
#[derive(Deserialize, Debug, PartialEq)]
#[serde(deny_unknown_fields)]
struct Entry {
    id: String,
    date: String,
    org: String,
    country: String,
    sector: String,
    method: String,
    source_kind: String,
    role: String,
    data: String,
    outcome: String,
    summary: String,
    evidence: String,
    qualifier: String,
    reviewed: String,
    observed: Option<String>,
    date_url: Option<String>,
    source: String,
    url: String,
    related: Vec<Link>,
    #[serde(default)]
    campaign: bool,
    unit: Option<String>,
    impact: Option<u64>,
}
#[derive(Deserialize, Default)]
#[serde(default)]
struct Filters {
    q: String,
    country: String,
    sector: String,
    role: String,
    method: String,
    source_kind: String,
    outcome: String,
    data: String,
    from: String,
    to: String,
    org_only: bool,
    exact: String,
    named: bool,
    observed_only: bool,
}
#[derive(Deserialize)]
struct Input {
    rows: Vec<Entry>,
    filters: Filters,
    buckets: Vec<String>,
}
#[derive(Serialize, Default)]
struct Stats {
    total: usize,
    compromised: usize,
    countries: usize,
    orgs: usize,
    campaigns: usize,
    breached: usize,
    attempted: usize,
    targeted: usize,
    fraud: usize,
    misuse: usize,
    unclear: usize,
    quantified: usize,
}
#[derive(Serialize, Default)]
struct Group {
    count: usize,
    attempts: usize,
    breaches: usize,
    compromised: usize,
    ids: Vec<usize>,
    impacts: BTreeMap<String, u64>,
}
#[derive(Serialize)]
struct Edge<'a> {
    from: &'a str,
    to: &'a str,
    kind: &'a str,
    link: &'a str,
    index: usize,
}
#[derive(Serialize, Default)]
struct Report<'a> {
    hits: Vec<usize>,
    linked: Vec<usize>,
    stats: Stats,
    series: Vec<Stats>,
    countries: BTreeMap<&'a str, Group>,
    sectors: BTreeMap<&'a str, Group>,
    methods: BTreeMap<&'a str, Group>,
    matrix: BTreeMap<&'a str, BTreeMap<&'a str, Group>>,
    edges: Vec<Edge<'a>>,
}
fn date_ok(s: &str) -> bool {
    if s.len() != 10
        || !s.is_ascii()
        || &s[4..5] != "-"
        || &s[7..8] != "-"
        || !s
            .bytes()
            .enumerate()
            .all(|(i, b)| i == 4 || i == 7 || b.is_ascii_digit())
    {
        return false;
    }
    let year = s[..4].parse::<usize>().unwrap_or_default();
    let m = s[5..7].parse::<usize>().unwrap_or_default();
    let d = s[8..].parse::<usize>().unwrap_or_default();
    let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    let days = [
        0,
        31,
        if leap { 29 } else { 28 },
        31,
        30,
        31,
        30,
        31,
        31,
        30,
        31,
        30,
        31,
    ];
    (1900..=2200).contains(&year) && m <= 12 && d > 0 && d <= days[m]
}
fn norm(s: &str) -> String {
    s.chars()
        .filter(|c| c.is_alphanumeric())
        .flat_map(char::to_lowercase)
        .collect()
}
fn matches_filter(query: &str, value: &str) -> bool {
    query.is_empty() || query == value
}
impl Entry {
    fn axis_date(&self, f: &Filters) -> &str {
        if f.observed_only {
            self.observed.as_deref().unwrap_or_default()
        } else {
            &self.date
        }
    }
    fn valid(&self) -> bool {
        date_ok(&self.date)
            && date_ok(&self.reviewed)
            && self.date <= self.reviewed
            && self
                .observed
                .as_ref()
                .is_none_or(|d| date_ok(d) && d <= &self.date)
            && self
                .date_url
                .as_ref()
                .is_none_or(|url| url.starts_with("https://"))
            && matches!(
                self.source_kind.as_str(),
                "Disclosure" | "Research" | "Authority" | "Reporting"
            )
            && matches!(self.role.as_str(), "AI-enabled" | "AI-targeted")
            && matches!(
                self.outcome.as_str(),
                "Compromised" | "Attempted" | "Unclear" | "Fraud" | "Misuse"
            )
            && matches!(self.data.as_str(), "Yes" | "No" | "Unknown")
            && self.url.starts_with("https://")
            && self.url.len() <= 2048
            && self.related.len() <= 20
            && self.related.iter().all(|r| {
                !r.name.trim().is_empty()
                    && r.name.len() <= 180
                    && r.link.len() <= 300
                    && matches!(
                        r.kind.as_str(),
                        "Actor" | "Provider" | "Organisation" | "Platform"
                    )
            })
            && [
                &self.id,
                &self.org,
                &self.country,
                &self.sector,
                &self.method,
                &self.source,
                &self.summary,
                &self.evidence,
            ]
            .iter()
            .all(|v| !v.trim().is_empty() && v.len() <= 2400)
            && self.impact.is_some() == self.unit.is_some()
            && self.impact.is_none_or(|n| n > 0 && n <= 1_000_000_000_000)
            && self.unit.as_ref().is_none_or(|u| {
                matches!(
                    u.as_str(),
                    "Records" | "Accounts" | "Customers" | "Workspaces"
                )
            })
    }
    fn match_query(&self, f: &Filters, words: &[String]) -> Option<bool> {
        if self.axis_date(f) < f.from.as_str()
            || self.axis_date(f) > f.to.as_str()
            || (f.named && self.campaign)
            || !matches_filter(&f.country, &self.country)
            || !matches_filter(&f.sector, &self.sector)
            || !matches_filter(&f.role, &self.role)
            || !matches_filter(&f.method, &self.method)
            || !matches_filter(&f.outcome, &self.outcome)
            || !matches_filter(&f.data, &self.data)
            || !matches_filter(&f.source_kind, &self.source_kind)
            || !matches_filter(&f.exact, &self.org)
        {
            return None;
        }
        if words.is_empty() {
            return Some(false);
        }
        let name = norm(&self.org);
        if words.iter().all(|s| name.contains(s)) {
            return Some(false);
        }
        if f.org_only {
            return None;
        }
        let mut fields = vec![name];
        for v in [
            &self.id,
            &self.country,
            &self.sector,
            &self.source_kind,
            &self.outcome,
            &self.role,
            &self.summary,
            &self.method,
            &self.source,
            &self.date,
            &self.evidence,
            &self.qualifier,
            self.observed.as_deref().unwrap_or_default(),
        ] {
            fields.push(norm(v));
        }
        let aliases = match self.country.as_str() {
            "United States" => "usa",
            "United Kingdom" => "uk",
            "South Korea" => "korea",
            _ => "",
        };
        fields.push(aliases.into());
        let entities: Vec<_> = self.related.iter().map(|r| norm(&r.name)).collect();
        for r in &self.related {
            fields.push(norm(&r.link));
            fields.push(norm(&r.kind));
        }
        if words
            .iter()
            .all(|w| fields.iter().chain(entities.iter()).any(|s| s.contains(w)))
        {
            Some(words.iter().any(|w| entities.iter().any(|n| n.contains(w))))
        } else {
            None
        }
    }
}
impl Stats {
    fn add(&mut self, e: &Entry) {
        self.total += 1;
        self.compromised += usize::from(e.outcome == "Compromised");
        self.breached += usize::from(e.data == "Yes");
        self.fraud += usize::from(e.outcome == "Fraud");
        self.misuse += usize::from(e.outcome == "Misuse");
        self.unclear += usize::from(e.outcome == "Unclear");
        self.campaigns += usize::from(e.campaign);
        self.attempted += usize::from(e.outcome == "Attempted");
        self.targeted += usize::from(e.role == "AI-targeted");
        self.quantified += usize::from(e.impact.is_some());
    }
}
impl Group {
    fn add(&mut self, e: &Entry, i: usize) {
        self.count += 1;
        self.attempts += usize::from(e.outcome == "Attempted");
        self.ids.push(i);
        self.breaches += usize::from(e.data == "Yes");
        self.compromised += usize::from(e.outcome == "Compromised");
        if let (Some(unit), Some(n)) = (&e.unit, e.impact) {
            *self.impacts.entry(unit.clone()).or_default() += n;
        }
    }
}
/// Only the reviewed snapshot compiled into this release can feed the dashboard.
/// Equality checks also protect the browser's record indices against stale assets.
pub const SNAPSHOT: &[u8] = include_bytes!("../dist/incidents.json");

fn analyse(input: &Input) -> Result<Report<'_>, String> {
    let f = &input.filters;
    let bins = &input.buckets;
    if !date_ok(&f.from)
        || !date_ok(&f.to)
        || f.from > f.to
        || bins.is_empty()
        || bins.len() > 1500
        || bins[0] != f.from
        || bins.last().is_some_and(|d| d > &f.to)
        || !bins.iter().all(|d| date_ok(d))
        || !bins.windows(2).all(|a| a[0] < a[1])
    {
        return Err("Check the date range and interval.".into());
    }
    if input.rows.len() > 3000 || f.q.len() > 500 {
        return Err("Query size limit exceeded.".into());
    }
    let reviewed: Vec<Entry> =
        serde_json::from_slice(SNAPSHOT).map_err(|_| "The embedded data could not be parsed.")?;
    if input.rows != reviewed {
        return Err(
            "The dataset differs from this Rust release. Refresh all files together.".into(),
        );
    }
    let words: Vec<_> =
        f.q.split_whitespace()
            .map(norm)
            .filter(|s| !s.is_empty())
            .collect();
    let mut result = Report {
        series: (0..bins.len()).map(|_| Stats::default()).collect(),
        ..Default::default()
    };
    let mut per_country = vec![BTreeSet::new(); bins.len()];
    let mut per_org = vec![BTreeSet::new(); bins.len()];
    let mut orgs = BTreeSet::new();
    let mut ids = BTreeSet::new();
    for (i, e) in input.rows.iter().enumerate() {
        if !e.valid() || !ids.insert(&e.id) {
            return Err(format!("Invalid or duplicate report at row {}.", i + 1));
        }
        let Some(via) = e.match_query(f, &words) else {
            continue;
        };
        result.hits.push(i);
        if via {
            result.linked.push(i)
        }
        let k = bins.partition_point(|d| d.as_str() <= e.axis_date(f)) - 1;
        result.stats.add(e);
        result.series[k].add(e);
        if !e.campaign {
            orgs.insert(&e.org);
            per_org[k].insert(&e.org);
        }
        if e.country != "Global" {
            per_country[k].insert(&e.country);
        }
        result.countries.entry(&e.country).or_default().add(e, i);
        result.sectors.entry(&e.sector).or_default().add(e, i);
        result.methods.entry(&e.method).or_default().add(e, i);
        result
            .matrix
            .entry(&e.country)
            .or_default()
            .entry(&e.sector)
            .or_default()
            .add(e, i);
        for r in &e.related {
            result.edges.push(Edge {
                from: &e.org,
                to: &r.name,
                kind: &r.kind,
                link: &r.link,
                index: i,
            });
        }
        for (to, kind, link) in [
            (&e.country, "Country", "reported in"),
            (&e.sector, "Sector", "sector"),
            (&e.method, "Method", "method"),
        ] {
            result.edges.push(Edge {
                from: &e.org,
                to,
                kind,
                link,
                index: i,
            });
        }
    }
    for (k, stat) in result.series.iter_mut().enumerate() {
        stat.countries = per_country[k].len();
        stat.orgs = per_org[k].len();
    }
    result.stats.countries = result.countries.keys().filter(|&&k| k != "Global").count();
    result.stats.orgs = orgs.len();
    result
        .hits
        .sort_by(|&a, &b| input.rows[b].axis_date(f).cmp(input.rows[a].axis_date(f)));
    Ok(result)
}
pub fn process(bytes: &[u8]) -> Vec<u8> {
    let try_query = || -> Result<Vec<u8>, String> {
        let input: Input =
            serde_json::from_slice(bytes).map_err(|_| "Invalid incident format.".to_string())?;
        serde_json::to_vec(&analyse(&input)?).map_err(|_| "Could not encode report.".to_string())
    };
    try_query().unwrap_or_else(|e| serde_json::json!({"error":e}).to_string().into_bytes())
}
// One owned input/output buffer. Only the synchronous host obtains a pointer,
// valid until the next call that mutates the buffer. No unsafe guest code.
#[cfg(target_arch = "wasm32")]
mod wasm {
    use std::cell::RefCell;
    thread_local! {static BUFFER:RefCell<Vec<u8>>=const{RefCell::new(Vec::new())};}
    #[no_mangle]
    pub extern "C" fn prepare(len: usize) -> *mut u8 {
        if len > 8 * 1024 * 1024 {
            return std::ptr::null_mut();
        }
        BUFFER.with_borrow_mut(|b| {
            b.resize(len, 0);
            b.as_mut_ptr()
        })
    }
    #[no_mangle]
    pub extern "C" fn run() -> *const u8 {
        BUFFER.with_borrow_mut(|b| {
            *b = super::process(b);
            b.as_ptr()
        })
    }
    #[no_mangle]
    pub extern "C" fn size() -> usize {
        BUFFER.with_borrow(|b| b.len())
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{json, Value};
    fn request() -> Value {
        json!({"rows":serde_json::from_slice::<Value>(SNAPSHOT).unwrap(),"filters":{"from":"2023-01-01","to":"2200-01-01"},"buckets":["2023-01-01","2026-12-01"]})
    }
    fn send(v: &Value) -> Value {
        serde_json::from_slice(&process(&serde_json::to_vec(v).unwrap())).unwrap()
    }
    #[test]
    fn dates() {
        assert!(date_ok("2024-02-29"));
        for d in [
            "2025-02-29",
            "2026-13-05",
            "2026-11-31",
            "2025-03-00",
            "20甲1-01-01",
        ] {
            assert!(!date_ok(d));
        }
    }
    #[test]
    fn snapshot() {
        let x = send(&request());
        let v = request();
        let records = v["rows"].as_array().unwrap();
        assert_eq!(x["stats"]["total"], records.len(), "{x}");
        assert_eq!(
            x["stats"]["compromised"],
            records
                .iter()
                .filter(|r| r["outcome"] == "Compromised")
                .count()
        );
        assert_eq!(
            x["stats"]["campaigns"],
            records.iter().filter(|r| r["campaign"] == true).count()
        );
        assert_eq!(
            x["series"][1]["total"],
            records
                .iter()
                .filter(|r| r["date"].as_str().unwrap() >= "2026-12-01")
                .count()
        );
    }
    #[test]
    fn rejects_edits_even_to_well_formed_fields() {
        let mut r = request();
        r["rows"][0]["summary"] = r["rows"][1]["summary"].clone();
        assert!(send(&r).get("error").is_some());
        let mut r = request();
        r["rows"].as_array_mut().unwrap().pop();
        assert!(send(&r).get("error").is_some());
    }
    #[test]
    fn exact_observation_date_does_not_fall_back_to_publication() {
        let mut r = request();
        r["filters"] =
            json!({"from":"2026-11-01","to":"2026-11-01","exact":"Hanpass","observed_only":true});
        r["buckets"] = json!(["2026-11-01"]);
        assert_eq!(send(&r)["stats"]["compromised"], 1);
        r["filters"]["observed_only"] = json!(false);
        assert_eq!(send(&r)["stats"]["total"], 0);
    }
    #[test]
    fn organisation_vs_relationship() {
        let mut r = request();
        r["filters"]["q"] = json!("Fireworks AI");
        let x = send(&r);
        assert!(!x["linked"].as_array().unwrap().is_empty());
        r["filters"]["org_only"] = json!(true);
        let x = send(&r);
        assert!(x["stats"]["total"].as_u64().unwrap() >= 2);
        assert_eq!(x["linked"], json!([]));
    }
    #[test]
    fn date_and_outcome() {
        let mut r = request();
        r["filters"] = json!({"from":"2026-12-03","to":"2026-12-03","outcome":"Compromised","exact":"DoorDash"});
        r["buckets"] = json!(["2026-12-03"]);
        let x = send(&r);
        assert_eq!(x["stats"]["total"], 1);
        assert_eq!(x["stats"]["breached"], 1);
    }
    #[test]
    fn rejects_bad_input() {
        let mut r = request();
        r["rows"][1]["url"] = json!("javascript:void(0)");
        assert!(send(&r).get("error").is_some());
        let mut r = request();
        r["buckets"] = json!([]);
        assert!(send(&r).get("error").is_some());
    }
    #[test]
    fn empty_query() {
        let mut r = request();
        r["filters"]["q"] = json!("NoMatchingName");
        let x = send(&r);
        assert_eq!(x["stats"]["total"], 0);
        assert_eq!(x["edges"], json!([]));
    }
}
