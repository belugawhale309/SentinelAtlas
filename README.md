# Sentinel Atlas

Explore publicly documented attacks that used AI. The dashboard opens on the last 90 days of the reviewed collection. Switch to **All** for the complete history. Choose **AI-targeted** to study a separate collection of attacks on AI systems. That category carries no implication that the attacker used AI.

**[Open the live dashboard](https://belugawhale309.github.io/SentinelAtlas/)** · [Browse the evidence](dist/incidents.json) · [Download the Rust project](https://github.com/belugawhale309/SentinelAtlas/raw/refs/heads/main/dist/SentinelAtlas-Rust.zip) · [Build history](https://github.com/belugawhale309/SentinelAtlas/actions)

**Public link:** https://belugawhale309.github.io/SentinelAtlas/ opens in any modern browser. No account or installation is needed.

![Overview with the global map, report trends and headline counts](https://raw.githubusercontent.com/belugawhale309/SentinelAtlas/main/docs/screenshots/overview.webp)

## Screens

| Live headlines (unverified) | Incident ledger |
|---|---|
| ![Live tab with recent headlines, region filters and an unverified notice](https://raw.githubusercontent.com/belugawhale309/SentinelAtlas/main/docs/screenshots/live.webp) | ![Table of reviewed reports with country, method, source type and outcome](https://raw.githubusercontent.com/belugawhale309/SentinelAtlas/main/docs/screenshots/incidents.webp) |
| **Analytics** | **Knowledge graph** |
| ![Timeline comparing all reports with confirmed compromises](https://raw.githubusercontent.com/belugawhale309/SentinelAtlas/main/docs/screenshots/analytics.webp) | ![Graph linking an organisation to its sector, country and related entities](https://raw.githubusercontent.com/belugawhale309/SentinelAtlas/main/docs/screenshots/graph.webp) |
| **Defence guide** | **Mobile** |
| ![Defend tab with vendor-neutral technical guidance](https://raw.githubusercontent.com/belugawhale309/SentinelAtlas/main/docs/screenshots/defend.webp) | <img src="https://raw.githubusercontent.com/belugawhale309/SentinelAtlas/main/docs/screenshots/mobile.webp" alt="Overview on a phone-sized screen" width="260"> |

Screenshots were taken on 23 December 2026. Live headlines and counts change.

## Validation and confidence

Confidence here is a judgement about each part of the project, with its reason. It is not a measured probability, and individual reports are not scored.

| Part | Confidence | Why |
|---|---|---|
| Reports match their cited sources | **High** | Each source is reviewed before entry. Automated checks cover dates, IDs, links and required fields. |
| Counts, filters and charts match the dataset | **High** | Native and WebAssembly tests run on every change. |
| An incident took place as described | **Medium to high** | Of the 90 reports, 37 are disclosures by an affected organisation or product vendor, 17 are direct research, 6 come from authorities and 30 are attributed reporting. |
| AI was used in the attack | **Medium** | Many claims come from victims or investigators and cannot be checked independently. Some are disputed. |
| Global coverage | **Low** | The collection is selective. A country with few or no reports is not necessarily safer. |
| Live headlines | **Low** | Matched automatically and not reviewed. Some may be wrong or unrelated to AI attacks. |
| Timely alerts | **Low** | A test alert was posted successfully. No automatic scheduled run had been observed when this was written. |
| Defence guide | **Medium** | Based on techniques in published reports. It needs local engineering and testing. |

**Checks on 23 December 2026**

- The public site opened without signing in and showed no browser errors.
- On 23 December 2026, 74 of the then-current 80 source links opened in an automated check. The other 6 publishers refused automated access (HTTP 403), so open those in a browser. This check tested access only. It did not re-read every article.
- The page header and layout fitted at 26 widths from 320 to 1920 pixels.
- Release checks passed: data validation, Rust and WebAssembly tests, and offline tests of the live feed.

## Investigate an organisation

1. Search a company name, technique, provider or actor. Use **Primary names only** to exclude related mentions. An outcome refers to the primary subject of a report.
2. Select **7D**, **30D**, **60D**, **90D**, **1Y**, **All**, or the calendar for inclusive custom dates. **Reported** uses the disclosure or update. **Observed** uses a documented day of activity, detection or discovery and omits rows without one. All shortcuts end on the latest review day.
3. Open **Filters** and select **Compromised** for documented unauthorised access. Use **Exclude unnamed group campaigns** for named organisations only.
4. Open a result for its source, evidence, dates and relationships. Choose **Organisation timeline** for a single name or **Explore links** to traverse the knowledge graph.
5. Use **Analytics** for the disclosure or activity timeline, geographic heatmap, quantified impact, sunburst, sector comparison, supply chain and statistics. Select an interval or chart segment to inspect its records. Export the selection as CSV or JSON.

For example, search **ARTEX** on the AI-enabled view and open the knowledge graph. In AI-targeted mode, **Fireworks AI** shows two separate disclosures and a related report from Cursor. Compare **Hanpass** under both date modes. Its report date differs from the day of the intrusion.

## How to interpret the data

- The 30 December 2026 release includes **79 AI-enabled reports** and **11 reports on AI targets**. Each record includes a source URL, a short evidence note and a review date. The app displays the latest review date dynamically. Coverage is selective and time-limited. It does not estimate total global incidence or the current security posture of any organisation.
- The reviewed collection has no live attack simulations, sample records, generated severity scores or extrapolated victims. Data comes from disclosures, direct research, public authorities and reporting tied to an identified source. Attribution belongs to those publishers. Reporting can be amended or disputed.
- The unit is a report about one organisation or one grouped campaign. An unnamed campaign contributes one report even if it describes many devices or targets. Different organisations may separately disclose connected incidents. Countries represent an affected operation or an organisation’s home market. Multi-country and unspecified locations use **Global**. Markers do not geolocate attackers.
- An **AI-enabled** entry needs explicit evidence of malicious AI use, including voice imitation, AI-assisted impersonation, agent activity or assistance after initial access. An **AI-targeted** entry needs evidence concerning a model, AI deployment, credentials, model data or an AI software component. Records enter only one category.
- **Compromised** means the source reports unauthorised access, including access during at least one intrusion in a grouped campaign. **Attempted** covers attempts without documented success. **Unclear** leaves access unresolved. **Fraud** captures a transfer of funds without a demonstrated system compromise. **Misuse** records abusive service use without demonstrated intrusion. A relationship alone establishes none of these.
- Customer data covers personal records and customer secrets or configurations. **Unknown** remains unknown. Only exact reported quantities appear in impact arithmetic. Estimates, upper bounds and approximate currency amounts stay in report details. Units never mix. Coverage changes can influence apparent trends.
- Source review checks the accessible disclosure or attributed report. Automated validation checks consistency and provenance fields. It cannot independently establish the truth of a publisher's account. See [the review procedure](AGENTS.md).

## Run locally

A prebuilt dashboard is included. Use an HTTP server because browsers restrict WebAssembly and fetch from file URLs.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [localhost](http://127.0.0.1:8080/). The Rust query engine, application code, fonts, icons, map and reviewed data load from the same origin. The Live tab reads one file from GitHub. Search terms remain in the browser. Evidence links open external publishers only when selected. Private entries from earlier versions are excluded from all queries, with a local backup option if present.

## Rebuild and test

Use stable Rust with rustup, Node.js 24 and Python 3.11 or later. No npm packages, database or API keys are required.

```sh
rustup target add wasm32-unknown-unknown
rustup component add rustfmt clippy
sh scripts/check.sh
```

This validates source metadata, checks formatting, runs Clippy and native tests, compiles WebAssembly, tests the actual binary and charts, and builds the portable ZIP. Extracted releases can rebuild the ZIP with the same command. A changed dataset always requires a new WASM build. The engine rejects a dataset different from the one compiled into that release.

## Native Rust queries

```sh
cargo run --locked -- --q ARTEX --from 2026-10-01 --to 2026-12-23 --outcome Compromised
cargo run --locked -- --role AI-targeted --q "Fireworks AI" --org-only
cargo run --locked -- --observed-only --exact Hanpass --from 2026-11-01 --to 2026-11-30
cargo run --locked -- --country India --role all --named
cargo run --locked -- --help
```

The CLI defaults to AI-enabled reports across all dates and prints JSON containing counts, records and edges. The dashboard passes the selected filters and intervals to the same engine.

## Maintenance and publishing

[AGENTS.md](AGENTS.md) contains the working instructions for Codex. The release archive includes code, data, the reviewed binary and automation. Only the allowlisted files in [scripts/package.py](scripts/package.py) are distributed.

GitHub Actions runs the release checks on main pushes, pull requests, manual dispatch and weekly. The workflow produces a downloadable package. When Pages is configured to use GitHub Actions, successful main builds deploy the static dashboard. The **gh-pages** branch contains a standalone static copy for branch publishing. For branch hosting, choose **Settings → Pages → Deploy from a branch → gh-pages → /(root)**. Only one publishing source should be active. The build does not ingest headlines or infer new incidents.

## Defence guide

The **Defend** tab shows [a vendor-neutral technical guide](dist/defence-guide.md) to detection, exposure, response and lateral movement. It includes 11 attack vectors reported for ARTEX and similar agentic frameworks. It is design guidance and needs local testing.

## Live headlines and alerts

The **Live** tab shows recent headlines that mention AI in connection with an attack. It is separate from the reviewed collection, and its items are **unverified**. They never change the map, counts, analytics or `dist/incidents.json`. A headline becomes a report only through [the review procedure](AGENTS.md).

- [The live workflow](.github/workflows/live.yml) is scheduled every five minutes. GitHub can delay or skip scheduled runs, and publishers decide when their feeds update, so this is near real time at best. Do not use it as the only source for urgent security decisions.
- [scripts/live.py](scripts/live.py) reads the listed public feeds. Results from the last seven days are stored on the `live` branch, which the dashboard reads from `raw.githubusercontent.com`.
- New priority headlines open or update one GitHub issue per day, labelled `ai-attack-alert`. To be notified, choose **Watch → Custom → Issues** on this repository.
- For Slack or Discord alerts, add an incoming webhook address as the Actions secret `ALERT_WEBHOOK_URL`. Never commit that address.
- To test delivery, run the live workflow by hand with **test_alert** selected. It posts one public issue marked as a test. Close it afterwards.

## Attribution and licence

The tracker was inspired by [Nigel Walsh’s cyber tracker](https://nigelwalsh.com/cyber). Frank Ully’s [AI hacking incidents timeline](https://www.ully.com/en/ai-hacking-incidents/) (CC BY 4.0) helped locate candidate reports, each checked against the linked source. The [ARTEX IOCs](https://github.com/CipherCortex/artex-iocs) repository by Cipher Cortex (MIT) provided leads for the agentic attack vectors. No indicators from it are republished here. Sentinel Atlas uses its own interface, code and incident summaries. See [LICENSE](LICENSE) for GPLv3 and [asset notices](dist/assets/notices.txt) for map, font and icon licences. Linked publications retain their own rights.
