'use strict';
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const icon = (id, size = 18) =>
  `<svg width="${size}" height="${size}" class="ico" viewBox="0 0 24 24" aria-hidden="true"><use href="assets/icons.svg#${id}"/></svg>`;
const act = (a, v = '') => `data-a="${a}" data-v="${esc(v)}"`;
const ib = (a, id, label, v = '', cls = '') =>
  `<button class="icon-btn ${cls}" ${act(a, v)} aria-label="${esc(label)}" title="${esc(label)}">${icon(id, 17)}</button>`;
const btn = (a, label, id = '', v = '', cls = 'outline') =>
  `<button class="btn ${cls}" ${act(a, v)}>${id ? icon(id, 16) : ''}${esc(label)}</button>`;
const options = (pairs, value) =>
  pairs
    .map((p) => {
      let [v, n] = Array.isArray(p) ? p : [p, p];
      return `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(n)}</option>`;
    })
    .join('');
const select = (key, label, choices, value, id = '', cls = '') =>
  `<div class="select ${cls} ${id ? 'with-icon' : ''}">${id ? icon(id, 16) : ''}<select data-s="${key}" aria-label="${esc(label)}" title="${esc(label)}">${options(choices, value)}</select>${icon('chevron-down', 14)}</div>`;
const segments = (action, choices, value, cls = '') =>
  `<div class="segments ${cls}">${choices.map(([v, n]) => `<button ${act(action, v)} aria-pressed="${v === value}">${esc(n)}</button>`).join('')}</div>`;
const palette = [
  '#39dfef',
  '#a48cff',
  '#ffae56',
  '#5e95ff',
  '#51d4a4',
  '#ff697d',
  '#e3acff',
  '#7e90a9',
  '#55a9ca',
  '#dbca71',
  '#c37bad',
];
const sourceTypes = ['', 'Disclosure', 'Research', 'Authority', 'Reporting'],
  sourceColors = ['#8ba1bc', '#39dfef', '#a48cff', '#51d4a4', '#ffb454'];
const tone = (s) => sourceColors[sourceTypes.indexOf(s)] || sourceColors[0];
const roleOptions = ['AI-enabled', 'AI-targeted'],
  outcomes = ['Compromised', 'Attempted', 'Unclear', 'Fraud', 'Misuse'],
  dataOptions = ['Yes', 'No', 'Unknown'];
const unitNames = ['Accounts', 'Customers', 'Records', 'Workspaces'];
const dateOf = (r) => (filters.observed_only ? r.observed : r.date);
const iso = (d) => new Date(d).toISOString().slice(0, 10),
  day = 86400000;
const shift = (d, n) => iso(+new Date(d) + n * day);
const fmt = (d, kind = 'long') =>
  new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    ...{
      long: { day: 'numeric', month: 'short', year: 'numeric' },
      month: { month: 'short', year: 'numeric' },
      short: { day: 'numeric', month: 'short' },
      year: { month: 'short', year: '2-digit' },
      mo: { month: 'short' },
    }[kind],
  });
const num = (n) => n.toLocaleString('en-US'),
  compact = (n) => Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
const byCount = (g) => Object.entries(g).sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]));
const unique = (list, field) => [...new Set(list.map((x) => x[field]).filter(Boolean))].sort();
const pct = (n, d) => (d ? Math.round((n * 100) / d) + '%' : '—');
const knownCodes = {
  'United States': 'US',
  'United Kingdom': 'GB',
  'Hong Kong': 'HK',
  China: 'CN',
  'South Korea': 'KR',
  Canada: 'CA',
  India: 'IN',
  Taiwan: 'TW',
  Mexico: 'MX',
  Japan: 'JP',
  Italy: 'IT',
  Denmark: 'DK',
  'South Africa': 'ZA',
  Australia: 'AU',
  Poland: 'PL',
  'Czech Republic': 'CZ',
  Finland: 'FI',
  Moldova: 'MD',
  Switzerland: 'CH',
  Germany: 'DE',
  Ukraine: 'UA',
  Brazil: 'BR',
  Ireland: 'IE',
  Singapore: 'SG',
  Netherlands: 'NL',
};
const flag = (c) =>
  Object.hasOwn(knownCodes, c)
    ? [...knownCodes[c]].map((ch) => String.fromCodePoint(127397 + ch.charCodeAt())).join('')
    : icon('globe-2', 15);
const badge = (s) => `<span class="source-badge" style="--tone:${tone(s)}"><i></i>${esc(s)}</span>`;
const status = (s) =>
  `<span class="status st-${s}">${icon({ Compromised: 'shield-alert', Attempted: 'shield-check', Unclear: 'circle-help', Fraud: 'triangle-alert', Misuse: 'shield-alert' }[s], 15)}${esc(s)}</span>`;
const displayImpact = (r) => (r.impact ? `${num(r.impact)} ${r.unit}` : 'Not quantified');
const srcLink = (r) =>
  `<a target="_blank" rel="noopener noreferrer" class="source" href="${esc(r.url)}">${esc(r.source)} ${icon('external-link', 14)}</a>`;
const empty = (
  title = 'No matching reports',
  desc = 'Try a wider date range or clear your filters.',
  action = 'reset',
  label = 'Clear filters',
) =>
  `<div class="empty">${icon('search-x', 30)}<h3>${esc(title)}</h3><p>${esc(desc)}</p>${action ? btn(action, label, 'rotate-ccw') : ''}</div>`;
const sectionHead = (id, title, symbol, extra = '', expand = true) =>
  `<div class="panel-head"><h2>${symbol ? icon(symbol, 19) : ''}${esc(title)}</h2><div class="actions">${extra}${expand ? ib('expand', expanded === id ? 'minimize-2' : 'maximize-2', expanded === id ? 'Collapse panel' : 'Expand panel', id) : ''}</div></div>`;
const panel = (id, html, cls = '') =>
  `<section class="panel ${cls} ${expanded === id ? 'enlarged' : ''}" id="panel-${id}">${html}</section>`;
let current,
  rows = [],
  earth,
  engine,
  rep,
  seriesDates = [],
  view = 'overview',
  sub = 'timeline',
  period = 'all',
  step = 'auto',
  expanded = '',
  page = 0,
  order = 'date',
  desc = true,
  mapMode = 'volume',
  filters,
  showLines = new Set(['total', 'compromised']),
  analysisMode = 'count',
  impactUnit = '',
  focusOrg = '',
  chartStep,
  reportEnd,
  coverageStart;
const plural = (n, s, pl = s + 's') => (n === 1 ? s : pl);
const defaultFilter = () => ({
  from: coverageStart,
  to: reportEnd,
  q: '',
  sector: '',
  country: '',
  source_kind: '',
  role: '',
  data: '',
  method: '',
  outcome: '',
  org_only: false,
  exact: '',
  named: false,
  observed_only: false,
});
const periods = [
  ['7', '7D'],
  ['30', '30D'],
  ['60', '60D'],
  ['90', '90D'],
  ['365', '1Y'],
  ['all', 'All'],
];
function loadRows(dataset) {
  // Preserve the exact order and contents of the reviewed Rust snapshot.
  rows = dataset;
  current = reportEnd = rows
    .map((r) => r.reviewed)
    .sort()
    .at(-1);
  coverageStart = rows
    .flatMap((r) => [r.date, r.observed])
    .filter(Boolean)
    .sort()[0];
}
function setPeriod(p) {
  period = p;
  step = 'auto';
  filters.to = reportEnd;
  filters.from = p === 'all' ? coverageStart : shift(reportEnd, 1 - Number(p));
}
function interval(from, to, unit) {
  let a = [from],
    d = from;
  while (a.length <= 1500) {
    if (unit === 'month') {
      const dt = new Date(d);
      d = iso(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 1));
    } else if (unit === 'year') d = +d.slice(0, 4) + 1 + '-01-01';
    else d = shift(d, unit === 'day' ? 1 : 7);
    if (d > to) break;
    a.push(d);
  }
  return a;
}
const bucketEnd = (k) => (seriesDates[k + 1] ? shift(seriesDates[k + 1], -1) : filters.to);
const span = () => Math.round((new Date(filters.to) - new Date(filters.from)) / day) + 1;
function autoStep() {
  const n = span();
  return n <= 45 ? 'day' : n <= 180 ? 'week' : n <= 1461 ? 'month' : 'year';
}
function engineCall(payload) {
  const data = new TextEncoder().encode(JSON.stringify(payload));
  const ptr = engine.prepare(data.length);
  if (!ptr) throw Error('The local dataset exceeds the 8 MB limit.');
  new Uint8Array(engine.memory.buffer, ptr, data.length).set(data);
  const out = engine.run();
  const result = JSON.parse(
    new TextDecoder().decode(new Uint8Array(engine.memory.buffer, out, engine.size())),
  );
  if (result.error) throw Error(result.error);
  return result;
}
function compute() {
  chartStep = step === 'auto' ? autoStep() : step;
  seriesDates = interval(filters.from, filters.to, chartStep);
  if (seriesDates.length > 240) {
    step = 'auto';
    chartStep = autoStep();
    seriesDates = interval(filters.from, filters.to, chartStep);
  }
  rep = engineCall({ rows, filters, buckets: seriesDates });
}
const dialog = $('#modal');
function openDialog(title, body, cls = '') {
  dialog.className = cls;
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2>${ib('close', 'x', 'Close')}</div><div class="body">${body}</div>`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  dialog.querySelector('.icon-btn').focus({ preventScroll: true });
}
function closeDialog() {
  if (dialog.open) dialog.close();
}
let noticeTimer;
function notify(message) {
  let n = $('#notice');
  n.textContent = message;
  n.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => (n.hidden = true), 4000);
}
const hint = (t) => `data-tip="${esc(t)}"`;
function hideTip() {
  $('#tip').hidden = true;
}
function showTip(target, x, y) {
  let tip = $('#tip');
  tip.textContent = target.dataset.tip;
  tip.hidden = false;
  let r = target.getBoundingClientRect();
  x = x ?? r.left + r.width / 2;
  y = y ?? r.top;
  tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, x + 14)) + 'px';
  tip.style.top =
    Math.max(
      8,
      y > tip.offsetHeight + 30
        ? y - tip.offsetHeight - 12
        : Math.min(innerHeight - tip.offsetHeight - 8, y + 18),
    ) + 'px';
}
const dateLabel = (d, k) =>
  chartStep === 'year'
    ? d.slice(0, 4)
    : chartStep === 'month'
      ? fmt(d, span() > 366 ? 'year' : 'mo')
      : fmt(d, 'short');
function download(name, content, mime) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type: mime }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}
function csvSafe(v) {
  const s = String(v ?? '');
  return '"' + (/^[\s\x00-\x1f]*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"';
}
function downloadCSV() {
  let fields = [
    'id',
    'date',
    'org',
    'campaign',
    'country',
    'sector',
    'method',
    'role',
    'source_kind',
    'evidence',
    'observed',
    'reviewed',
    'date_url',
    'outcome',
    'data',
    'impact',
    'unit',
    'qualifier',
    'summary',
    'related',
    'source',
    'url',
  ];
  const out = [
    fields.join(','),
    ...rep.hits.map((i) =>
      fields
        .map((k) =>
          csvSafe(
            k === 'related' ? rows[i][k].map((r) => r.name + ' (' + r.link + ')').join(' | ') : rows[i][k],
          ),
        )
        .join(','),
    ),
  ];
  download('Sentinel-Atlas-' + filters.to + '.csv', '\ufeff' + out.join('\r\n'), 'text/csv;charset=utf-8');
}
