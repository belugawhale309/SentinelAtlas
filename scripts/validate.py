"""Validate evidence structure before Rust compilation. This cannot prove a claim."""
import datetime as dt
import json
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
REQUIRED = {
    'id', 'date', 'observed', 'org', 'sector', 'country', 'summary', 'evidence',
    'method', 'source', 'source_kind', 'url', 'reviewed', 'role', 'outcome',
    'data', 'campaign', 'related', 'impact', 'unit', 'qualifier'
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def day(value):
    result = dt.date.fromisoformat(value)
    require(result.isoformat() == value, 'Use YYYY-MM-DD dates')
    return result


def source_link(url):
    parsed = urlsplit(url)
    require(parsed.scheme == 'https' and parsed.hostname and parsed.path not in ('', '/')
            and not parsed.username and not parsed.password and parsed.port in (443, None)
            and parsed.hostname in DOMAINS and '\\' not in url
            and not any(c.isspace() for c in url), f'Unapproved source URL {url}')


def unique_fields(items):
    require(len(dict(items)) == len(items), 'Duplicate JSON field')
    return dict(items)


DOMAINS = set((ROOT / 'data' / 'publishers.txt').read_text().splitlines())


def validate():
    rows = json.loads((ROOT / 'dist' / 'incidents.json').read_text(), object_pairs_hook=unique_fields)
    require(isinstance(rows, list) and 0 < len(rows) <= 3000, 'Invalid number of reports')
    seen = set()
    ids = set()
    for row in rows:
        ident = row.get('id', '?')
        require(REQUIRED <= set(row) <= REQUIRED | {'date_url'}, f'{ident} fields')
        require(ident.startswith('SA-') and ident[3:].isdigit() and ident not in ids, f'{ident} ID')
        ids.add(ident)
        require(type(row['campaign']) is bool, f'{ident} campaign flag')
        require(row['role'] in {'AI-enabled', 'AI-targeted'}, f'{ident} AI role')
        require(row['source_kind'] in {'Disclosure', 'Authority', 'Research', 'Reporting'}, f'{ident} source')
        require(row['outcome'] in {'Attempted', 'Compromised', 'Unclear', 'Misuse', 'Fraud'}, f'{ident} outcome')
        require(row['data'] in {'Yes', 'No', 'Unknown'}, f'{ident} customer data')
        require(day(row['date']) <= day(row['reviewed']), f'{ident} review before disclosure')
        if row['observed'] is not None:
            require(day(row['observed']) <= day(row['date']), f'{ident} observation after disclosure')
        for key in ('org', 'country', 'sector', 'method', 'source', 'summary', 'evidence'):
            require(isinstance(row[key], str) and row[key].strip(), f'{ident} missing {key}')
        require(len(row['evidence']) >= 40 and row['evidence'] != row['summary'], f'{ident} evidence')
        source_link(row['url'])
        if 'date_url' in row:
            source_link(row['date_url'])
        for link in row['related']:
            require(set(link) == {'name', 'type', 'link'} and all(v.strip() for v in link.values()),
                    f'{ident} incomplete edge')
        if row['impact'] is not None:
            require(type(row['impact']) is int and row['impact'] > 0 and row['qualifier'].strip()
                    and row['unit'] in {'Accounts', 'Records', 'Customers', 'Workspaces'}, f'{ident} count')
        else:
            require(row['unit'] is None, f'{ident} unit without count')
        key = (row['org'].strip().casefold(), row['date'], row['method'])
        require(key not in seen, f'{ident} duplicate report')
        seen.add(key)
    require([r['date'] for r in rows] == sorted((r['date'] for r in rows), reverse=True), 'Sort by report date')
    print(f"{len(rows)} reports and {sum(r['observed'] is not None for r in rows)} precise activity dates.")
    for key in ('role', 'outcome', 'source_kind'):
        print(key, dict(Counter(r[key] for r in rows)))


if __name__ == '__main__':
    validate()
