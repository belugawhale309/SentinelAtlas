import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
const load = (path) => readFileSync(new URL('../dist/' + path, import.meta.url));
const rows = JSON.parse(load('incidents.json'));
const reviewDate = rows
  .map((r) => r.reviewed)
  .sort()
  .at(-1);
const engine = (await WebAssembly.instantiate(load('atlas.wasm'), {})).instance.exports;
const query = (extra = {}, rowsIn = rows, bins = null) => {
  const filters = { from: '2023-01-01', to: reviewDate, ...extra };
  const bytes = Buffer.from(JSON.stringify({ rows: rowsIn, filters, buckets: bins || [filters.from] }));
  const ptr = engine.prepare(bytes.length);
  assert(ptr);
  new Uint8Array(engine.memory.buffer, ptr, bytes.length).set(bytes);
  const result = engine.run();
  return JSON.parse(Buffer.from(engine.memory.buffer, result, engine.size()).toString());
};
test('snapshot has dated, uniquely identified reports with source links and map coverage', () => {
  const coords = JSON.parse(load('assets/earth.json')).coords;
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
  assert.equal(new Set(rows.map((r) => [r.date, r.org, r.method].join('|'))).size, rows.length);
  for (const row of rows) {
    const url = new URL(row.url);
    assert.equal(url.protocol, 'https:');
    assert.ok(
      !url.username &&
        !url.password &&
        row.source &&
        row.summary &&
        row.date <= row.reviewed &&
        row.reviewed <= reviewDate,
    );
    assert.ok(row.country === 'Global' || coords[row.country]);
    if (row.impact) assert.ok(row.qualifier && row.unit);
  }
});
test('seven, thirty, sixty, ninety and 365 days, inclusive, match raw rows', () => {
  for (const n of [7, 30, 60, 90, 365]) {
    const from = new Date(+new Date(reviewDate) - (n - 1) * 86400000).toISOString().slice(0, 10);
    const actual = query({ from }),
      expected = rows.filter((r) => r.date >= from);
    assert.equal(actual.stats.total, expected.length);
    assert.equal(actual.stats.compromised, expected.filter((r) => r.outcome === 'Compromised').length);
    assert.equal(actual.stats.breached, expected.filter((r) => r.data === 'Yes').length);
    assert.equal(
      actual.stats.countries,
      new Set(expected.map((r) => r.country).filter((c) => c !== 'Global')).size,
    );
  }
});
test('monthly totals, sector and country counts reconcile', () => {
  const x = query({}, rows, ['2023-01-01', '2024-01-01', '2025-01-01', '2026-01-01', '2026-12-01']);
  assert.ok(rows.length > 0);
  assert.equal(x.stats.total, rows.length);
  for (const k of [
    'total',
    'compromised',
    'fraud',
    'misuse',
    'unclear',
    'breached',
    'attempted',
    'quantified',
    'targeted',
  ])
    assert.equal(
      x.series.reduce((n, s) => n + s[k], 0),
      x.stats[k],
    );
  for (const k of ['countries', 'sectors', 'methods'])
    assert.equal(
      Object.values(x[k]).reduce((n, g) => n + g.count, 0),
      rows.length,
    );
  assert.equal(x.stats.campaigns, rows.filter((r) => r.campaign).length);
  assert.equal(x.stats.orgs, new Set(rows.filter((r) => !r.campaign).map((r) => r.org)).size);
  assert.equal(
    x.matrix['United States'].Technology.count,
    rows.filter((r) => r.country === 'United States' && r.sector === 'Technology').length,
  );
  assert.equal(
    ['fraud', 'misuse', 'attempted', 'compromised', 'unclear'].reduce((n, k) => n + x.stats[k], 0),
    rows.length,
  );
});
test('related matches are distinct from primary organisation matches', () => {
  const scope = { q: 'Fireworks AI', role: 'AI-targeted', to: '2026-11-30' };
  const result = query(scope);
  assert.ok(result.linked.some((i) => rows[i].org === 'Cursor'));
  assert.ok(result.edges.some((e) => e.from === 'Cursor' && e.to === 'Fireworks AI'));
  assert.deepEqual(
    query({ ...scope, org_only: true }).hits.map((i) => rows[i].org),
    ['Fireworks AI', 'Fireworks AI'],
  );
  assert.ok(query({ q: 'artEX', role: 'AI-enabled' }).linked.some((i) => rows[i].org === 'Apify'));
  assert.ok(
    query({ q: 'artEX', org_only: true }).hits.every((i) => rows[i].org.toLowerCase().includes('artex')),
  );
});
test('observation dates never borrow report dates and have chronological bins', () => {
  const from = '2026-11-01',
    to = '2026-11-30';
  const x = query({ from, to, observed_only: true }, rows, [from, '2026-11-15']);
  assert.equal(
    x.stats.total,
    rows.filter((r) => r.observed && r.observed >= from && r.observed <= to).length,
  );
  assert.ok(x.hits.some((i) => rows[i].org === 'Hanpass'));
  assert.ok(x.hits.every((i) => rows[i].observed));
  assert.equal(x.series[0].total, x.hits.filter((i) => rows[i].observed < '2026-11-15').length);
  assert.equal(query({ from, to, exact: 'Hanpass' }).stats.total, 0);
});
test('distinguishes fraud, blocked attempts, confirmed access and campaigns', () => {
  const x = query({ exact: 'Arup', to: '2024-05-31' });
  assert.equal(x.stats.fraud, 1);
  assert.equal(x.stats.compromised, 0);
  assert.equal(
    query({ exact: 'Quickchat AI', outcome: 'Attempted', from: '2026-12-14', to: '2026-12-14' }).stats.total,
    1,
  );
  assert.equal(query({ named: true }).stats.campaigns, 0);
  assert.equal(query({ named: true, exact: 'Indian enterprises' }).stats.total, 0);
  assert.equal(query({ role: 'AI-enabled' }).stats.targeted, 0);
  assert.equal(query({ exact: 'DoorDash', role: 'AI-targeted', to: '2026-12-03' }).stats.total, 0);
});
test('impact retains exact reported units and excludes financial estimates', () => {
  const x = query({ exact: 'Apify', from: '2026-12-14', to: '2026-12-14' });
  assert.deepEqual(x.countries['Czech Republic'].impacts, { Accounts: 356809 });
  assert.equal(query({ exact: 'Arup', to: '2024-05-31' }).stats.quantified, 0);
});
test('the engine fails closed on a new source, a removed record or an altered projection', () => {
  for (const edits of [
    rows.slice(1),
    [...rows].reverse(),
    rows.map((r, i) => (i ? r : { ...r, source: rows[1].source })),
    rows.map((r, i) => (i ? r : { ...r, impact: rows.length, unit: 'Accounts' })),
  ]) {
    assert.match(query({}, edits).error, /differs/);
  }
});
test('invalid records, duplicate identities and unordered bins are rejected', () => {
  for (const changes of [
    { url: rows[0].url.replace('https:', 'http:') },
    { date: '2026-02-29' },
    { impact: 23, unit: 'Widgets' },
    { source_kind: '' },
    { role: 'Unknown' },
  ])
    assert.ok(query({}, [{ ...rows[0], ...changes }]).error);
  assert.ok(query({}, [rows[0], rows[0]]).error);
  assert.ok(query({}, rows, ['2023-01-01', '2024-01-02', '2024-01-01']).error);
  assert.equal(engine.prepare(8 * 1024 * 1024 + 1), 0);
});
test('CSV formula guards and text encoding handle untrusted strings', () => {
  const ctx = createContext({ document: { querySelector: () => null } });
  runInContext(load('core.js').toString(), ctx);
  const [enc, csv] = runInContext('[esc,csvSafe]', ctx);
  assert.equal(enc('<b>"&</b>'), '&lt;b&gt;&quot;&amp;&lt;/b&gt;');
  for (const v of ['=1+1', ' +SUM(A1:A4)', '\t@abc', '-12']) assert.ok(csv(v).startsWith('"\''));
  assert.equal(csv('A "quoted" name'), '"A ""quoted"" name"');
});
test('weekly and calendar month boundaries cross leap days correctly', () => {
  const ctx = createContext({ document: { querySelector: () => null } });
  runInContext(load('core.js').toString(), ctx);
  const interval = runInContext('interval', ctx);
  assert.deepEqual(
    [...interval('2024-02-28', '2024-03-01', 'day')],
    ['2024-02-28', '2024-02-29', '2024-03-01'],
  );
  assert.deepEqual(
    [...interval('2023-12-28', '2024-02-01', 'month')],
    ['2023-12-28', '2024-01-01', '2024-02-01'],
  );
  assert.deepEqual([...interval('2026-12-01', '2026-12-14', 'week')], ['2026-12-01', '2026-12-08']);
});

test('charts and graph render all reviewed scopes at mobile and desktop widths', () => {
  for (const width of [375, 1440]) {
    const ctx = createContext({
      document: { querySelector: () => null },
      window: { innerWidth: width },
      TextEncoder,
      TextDecoder,
      wasm: engine,
      catalogue: rows,
      map: JSON.parse(load('assets/earth.json')),
    });
    for (const name of ['core', 'charts', 'analysis', 'network'])
      runInContext(load(name + '.js').toString(), ctx);
    runInContext('engine=wasm;earth=map;loadRows(catalogue)', ctx);
    for (const role of ['AI-enabled', 'AI-targeted', '']) {
      ctx.scopeRole = role;
      for (const observed_only of [true, false]) {
        ctx.mode = observed_only;
        const html = runInContext(
          `filters={...defaultFilter(),role:scopeRole,observed_only:mode};setPeriod('all');compute();
        [kpis(),mapPanel(),trendPanel(),methods(),knowledge(),...analyticsTabs.map(([tab])=>{sub=tab;return analytics()})].join('')`,
          ctx,
        );
        assert.doesNotMatch(html, /NaN|undefined|Infinity/);
        assert.match(html, /Knowledge graph/);
        assert.match(html, /Compare sectors/);
        assert.match(html, /Source type/);
      }
    }
  }
});

test('the collection covers each region', () => {
  const { countries } = query({ role: 'AI-enabled' });
  const regions = {
    Europe: ['Belgium', 'Czech Republic', 'Finland', 'France', 'Germany', 'Netherlands', 'Spain'],
    'United Kingdom': ['United Kingdom'],
    Asia: ['Bangladesh', 'India', 'Indonesia', 'Japan', 'Singapore', 'South Korea', 'Taiwan'],
    Africa: ['Kenya', 'South Africa'],
    'Latin America': ['Argentina', 'Brazil', 'Mexico'],
  };
  for (const [region, names] of Object.entries(regions))
    assert.ok(names.some((name) => countries[name]?.count > 0), `${region} has no report`);
});

test('the defence guide renders fully and escapes markup', () => {
  const ctx = createContext({ document: { querySelector: () => null } });
  runInContext(load('core.js').toString(), ctx);
  runInContext(load('defend.js').toString(), ctx);
  const show = (text) => runInContext('renderGuide', ctx)(text);
  const html = show(load('defence-guide.md').toString());
  assert.equal(html.match(/<h2>/g).length, 11);
  assert.equal(html.match(/<table>/g).length, 6);
  assert.doesNotMatch(html, /\*\*|^\||```|https?:/m);
  assert.doesNotMatch(show('<img src=x onerror=1> **<b>**'), /<img/);
});
