'use strict';
const pages = [
  ['overview', 'Overview', 'layout-dashboard'],
  ['live', 'Live', 'radar'],
  ['incidents', 'Incidents', 'list-filter'],
  ['analytics', 'Analytics', 'chart-column'],
  ['graph', 'Knowledge graph', 'network'],
  ['defend', 'Defend', 'shield-check'],
];
const titles = {
  overview: 'AI Attack Tracker',
  live: 'Live headlines',
  incidents: 'Incident ledger',
  analytics: 'Attack analytics',
  graph: 'Entity explorer',
  defend: 'Defending against AI-enabled attacks',
};

function chrome() {
  $('#nav').innerHTML = pages
    .map(
      ([key, name, symbol]) =>
        `<button ${act('view', key)} ${view === key ? 'aria-current="page"' : ''}>${icon(symbol, 17)}<span>${key === 'graph' && window.innerWidth < 570 ? 'Graph' : name}</span></button>`,
    )
    .join('');
  $('#tools').innerHTML =
    `<button class="fresh" ${act('help')}><i></i>Reviewed ${fmt(reportEnd)}</button>${ib('help', 'circle-help', 'Coverage and sources')}<button class="btn primary" ${act('export')} aria-label="Export reports">${icon('download', 16)} <span>Export</span></button>`;
  $('#foot').innerHTML =
    `<span>${icon('database', 15)} ${rows.length} source-linked reports · Reviewed ${fmt(current)}</span><button ${act('help')}>Methodology & sources</button><a href="https://github.com/belugawhale309/SentinelAtlas" rel="noopener noreferrer" target="_blank">GitHub ${icon('external-link', 14)}</a>`;
  drawScope();
}
function drawScope() {
  if (view === 'live' || view === 'defend') {
    $('#scope').innerHTML = view === 'live' ? liveHead() : defendHead();
    return;
  }
  const fields = [
    ['country', 'All countries', 'globe-2'],
    ['role', 'Both AI roles', 'shield'],
    ['sector', 'All sectors', 'building-2'],
  ];
  const extra = extraCount(),
    dateText = fmt(filters.from) + ' – ' + fmt(filters.to);
  $('#scope').innerHTML =
    `<div class="page-heading"><div class="title-group"><h1>${titles[view]}</h1>${view === 'overview' ? ib('help', 'info', 'About these reports') : ''}</div><div class="period">${segments('period', periods, period)}<button class="calendar ${period === 'custom' ? 'on' : ''}" ${act('calendar')} title="Custom range · ${dateText}" aria-label="Custom date range">${icon('calendar-days', 17)}${period === 'custom' ? dateText : ''}</button></div></div>
 <div class="filterbar"><div class="search">${icon('search', 19)}<input aria-label="Search organisations and relationships" type="search" autocapitalize="off" spellcheck="false" autocomplete="off" maxlength="96" id="search" placeholder="${window.innerWidth < 570 ? 'Search organisations and connections…' : 'Search organisations, keywords or related entities…'}" value="${esc(filters.q)}">${filters.q ? ib('clear-q', 'x', 'Clear search') : '<kbd>/</kbd>'}</div>
 ${fields.map(([k, n, sym]) => select(k, n, [['', n], ...unique(rows, k)], filters[k], sym, filters[k] ? 'chosen' : '')).join('')}
 <button class="btn outline more ${extra ? 'chosen' : ''}" ${act('filters')}>${icon('sliders-horizontal', 17)}<span>Filters</span>${extra ? `<b>${extra}</b>` : ''}</button></div><div class="scope-note"><span>${icon('database', 14)} ${filters.role === 'AI-enabled' ? 'Attacks using AI' : filters.role === 'AI-targeted' ? 'Attacks on AI systems' : 'Both AI roles'} · ${filters.observed_only ? 'Only reports with a documented activity day' : 'Public disclosures through ' + fmt(reportEnd)}</span>${segments(
   'axis',
   [
     ['date', 'Reported'],
     ['observed', 'Observed'],
   ],
   filters.observed_only ? 'observed' : 'date',
 )}${btn('help', 'Coverage', 'info', '', 'text')}</div><div id="active"></div>`;
  drawActive();
}
function extraCount() {
  return ['source_kind', 'method', 'outcome', 'data', 'org_only', 'named', 'exact'].filter((k) => filters[k])
    .length;
}
function drawActive() {
  const tags = [
    ['country', filters.country],
    ['sector', filters.sector],
    ['source_kind', filters.source_kind],
    ['method', filters.method],
    ['outcome', filters.outcome],
    ['data', filters.data ? 'Data breach · ' + filters.data : ''],
    ['exact', filters.exact],
    ['org_only', filters.org_only ? 'Primary names only' : ''],
    ['named', filters.named ? 'Named organisations' : ''],
  ].filter((p) => p[1]);
  $('#active').innerHTML =
    tags.length || filters.q || period === 'custom'
      ? `<div class="active-filters"><span>${rep.stats.total} ${plural(rep.stats.total, 'match', 'matches')}</span>${tags.map(([k, n]) => `<button class="chip" ${act('unset', k)}>${esc(n)} ${icon('x', 14)}</button>`).join('')}${filters.q && !filters.org_only ? btn('org-only', 'Primary names only', 'building-2', '', 'text') : ''}${filters.q && view !== 'analytics' && rep.stats.total ? btn('sub', 'View timeline', 'calendar-range', 'timeline', 'text') : ''}${period !== 'all' && filters.q ? btn('period', 'Search all dates', 'calendar-days', 'all', 'text') : ''}${btn('reset', 'Clear all', 'rotate-ccw', '', 'text')}</div>${rep.linked.length ? `<p class="match-note">${rep.linked.length} related ${plural(rep.linked.length, 'match', 'matches')}. Outcomes refer to the primary organisation in each report.</p>` : ''}`
      : '';
}
function table(preview = false) {
  const fields = preview
    ? [
        ['org', 'Organisation'],
        ['method', 'Attack method'],
        ['outcome', 'Outcome'],
        ['date', filters.observed_only ? 'Observed' : 'Reported'],
      ]
    : [
        ['date', filters.observed_only ? 'Observed' : 'Reported'],
        ['org', 'Organisation'],
        ['country', 'Country'],
        ['sector', 'Sector'],
        ['method', 'Method'],
        ['role', 'AI role'],
        ['source_kind', 'Source type'],
        ['outcome', 'Outcome'],
        ['data', 'Customer data'],
      ];
  let ids = [...rep.hits],
    pageSize = 15,
    maxPage = Math.max(1, Math.ceil(ids.length / pageSize));
  if (!preview) {
    const value = (r) => (order === 'date' ? dateOf(r) : r[order].toLowerCase());
    ids.sort((i, j) => {
      const a = value(rows[i]),
        b = value(rows[j]);
      return (a > b ? 1 : a < b ? -1 : 0) * (desc ? -1 : 1);
    });
  }
  page = Math.min(page, maxPage - 1);
  const show = preview ? ids.slice(0, 6) : ids.slice(page * pageSize, (page + 1) * pageSize);
  const head = sectionHead(
    'ledger',
    preview ? 'Recent incidents' : 'Incident reports',
    preview ? 'activity' : 'list',
    preview
      ? btn('view', 'View all (' + ids.length + ')', '', 'incidents', 'text')
      : `<span class="muted">${ids.length} ${plural(ids.length, 'report')}</span>` +
          btn('export', 'Export', 'download'),
    false,
  );
  let body = `${preview ? '' : '<div class="mobile-sort">' + select('mobile-order', 'Sort by', fields, order, 'list-filter') + ib('sort', desc ? 'arrow-down-wide-narrow' : 'arrow-up-narrow-wide', 'Reverse sort', order) + '</div>'}<div class="table-wrap"><table class="ledger ${preview ? 'short' : ''}"><thead><tr>${fields.map(([k, n]) => `<th>${preview ? n : `<button ${act('sort', k)}>${n} ${icon(order === k ? (desc ? 'chevron-down' : 'chevron-up') : 'chevrons-up-down', 13)}</button>`}</th>`).join('')}<th></th></tr></thead><tbody>${show
    .map((i) => {
      const r = rows[i];
      const org = `<button class="org" ${act('record', i)}><span class="flag" aria-hidden="true">${flag(r.country)}</span><span>${esc(r.org)}${rep.linked.includes(i) ? '<small>Related match</small>' : r.campaign ? '<small>Campaign</small>' : ''}</span></button>`;
      return `<tr ${act('record', i)}>${fields.map(([k, n]) => `<td class="col-${k}">${{ org, source_kind: badge(r.source_kind), date: fmt(dateOf(r)), outcome: status(r.outcome) }[k] || esc(r[k])}</td>`).join('')}<td>${icon('chevron-right', 15)}</td></tr>`;
    })
    .join('')}</tbody></table></div>`;
  if (!preview && ids.length)
    body += `<div class="pagination"><span>${page * pageSize + 1}–${page * pageSize + show.length} of ${ids.length}</span><button class="icon-btn" aria-label="Previous page" ${act('page', '-1')} ${page ? '' : 'disabled'}>${icon('chevron-left', 17)}</button><span>${page + 1} / ${maxPage}</span><button class="icon-btn" aria-label="Next page" ${act('page', '1')} ${page + 1 < maxPage ? '' : 'disabled'}>${icon('chevron-right', 17)}</button></div>`;
  return panel('ledger', head + (ids.length ? body : empty()), 'ledger-panel');
}
function render(refresh = true, keepInput = false) {
  hideTip();
  if (refresh) compute();
  if (!keepInput) chrome();
  else drawActive();
  const s = rep.stats;
  let body;
  if (view === 'overview')
    body =
      kpis() +
      (s.total
        ? `<div class="dash">${mapPanel()}${trendPanel()}${table(true)}${methods()}</div>`
        : panel('empty', empty()));
  else if (view === 'incidents')
    body =
      `<div class="facts"><span><b>${s.orgs}</b> primary ${plural(s.orgs, 'organisation')}</span><span><b>${s.campaigns}</b> ${plural(s.campaigns, 'campaign')}</span><span><b>${s.compromised}</b> compromised</span><span><b>${s.attempted}</b> attempted</span><span><b>${s.unclear}</b> unclear</span>${s.fraud ? `<span><b>${s.fraud}</b> fraud</span>` : ''}${s.misuse ? `<span><b>${s.misuse}</b> misuse</span>` : ''}${btn('sub', 'Show timeline', 'calendar-range', 'timeline', 'text')}</div>` +
      table();
  else if (view === 'live') body = liveFeed();
  else if (view === 'defend') body = defend();
  else if (view === 'analytics') body = analytics();
  else body = knowledge();
  $('#content').innerHTML = body;
  $('#live').textContent = s.total + ' matching ' + plural(s.total, 'report');
  if (expanded && !$('#panel-' + expanded)) expanded = '';
  document.body.classList.toggle('expanding', !!expanded);
  bindGestures();
}
function go(next, tab) {
  closeDialog();
  expanded = '';
  view = next;
  page = 0;
  if (tab) sub = tab;
  render();
  window.scrollTo(0, 0);
}
function apply(next, tab) {
  page = 0;
  expanded = '';
  focusOrg = '';
  closeDialog();
  Object.assign(mapState, { x: 0, y: 0, z: 1 });
  if (next) go(next, tab);
  else render();
}
function reset(home = false) {
  filters = defaultFilter();
  if (home) filters.role = 'AI-enabled';
  setPeriod(home ? '90' : 'all');
  step = 'auto';
  compareA = compareB = '';
  showLines = new Set(['total', 'compromised']);
  apply(home ? 'overview' : null);
}
function listReports(title, ids, info = '', extra = '') {
  openDialog(
    title,
    `${info ? `<p>${esc(info)}</p>` : ''}${extra}<div class="report-list">${
      ids.length
        ? ids
            .map((i) => {
              const r = rows[i];
              return `<button class="report-mini" ${act('record', i)}><span><b>${esc(r.org)}</b><small>${fmt(r.date)} · ${esc(r.method)}</small></span>${badge(r.source_kind)}${icon('chevron-right', 16)}</button>`;
            })
            .join('')
        : '<p>No reports in this interval.</p>'
    }</div>`,
  );
}
function countryList() {
  openDialog(
    'Countries & regions',
    `<p>Locations refer to the reported organisation or operation. Multi-country reports appear under Global.</p><div class="report-list">${byCount(
      rep.countries,
    )
      .map(
        ([name, g]) =>
          `<button class="report-mini" ${act('country', name)}><span><b>${esc(name)}</b><small>${g.compromised} compromised</small></span><b>${g.count}</b>${icon('chevron-right', 15)}</button>`,
      )
      .join('')}</div>`,
  );
}
function record(i) {
  const r = rows[i];
  if (!r) return;
  const connected = rows
    .map((x, index) => ({ x, index }))
    .filter(
      ({ x, index }) =>
        index !== i &&
        (x.org === r.org ||
          x.related.some((t) => t.name === r.org) ||
          r.related.some((t) => t.name === x.org)),
    );
  const title = `<div class="title-meta"><span>${esc(r.id)} · ${r.campaign ? 'Campaign' : 'Incident'}</span>${badge(r.source_kind)}</div>`;
  const details = [
    ['Reported', fmt(r.date)],
    ['Observed activity', r.observed ? fmt(r.observed) : 'Day unspecified'],
    ['Outcome', status(r.outcome)],
    ['Location', esc(r.country)],
    ['Sector', esc(r.sector)],
    ['AI role', r.role],
    ['Method', esc(r.method)],
    ['Customer data breached', r.data],
    ['Reported impact', displayImpact(r)],
  ];
  const links = `<div class="rel-tags">${r.related.map((o) => `<button ${act('pivot', o.name)}><span>${icon((kindStyle[o.type] || [])[1], 17)} ${esc(o.name)}</span><small>${esc(o.link)}</small></button>`).join('')}</div>`;
  openDialog(
    r.org,
    `${title}<p class="summary">${esc(r.summary)}</p>
 <dl>${details.map(([label, v]) => `<div><dt>${label}</dt><dd>${v}</dd></div>`).join('')}</dl>
 ${r.qualifier ? `<p class="qualifier">${esc(r.qualifier)}</p>` : ''}
 <div class="evidence-box"><strong>Evidence for ${r.role === 'AI-enabled' ? 'AI use' : 'the AI target'}</strong><p>${esc(r.evidence)}</p><small>Source reviewed ${fmt(r.reviewed)}</small>
 <div class="source-row">${srcLink(r)} ${r.date_url ? srcLink({ source: 'Dated coverage', url: r.date_url }) : ''}</div></div>
 <div class="dialog-actions">${btn('org-history', 'Organisation timeline', 'calendar-days', r.org, 'primary') + btn('graph-org', 'Explore links', 'network', r.org)}</div>
 ${r.related.length ? '<h3>Reported connections</h3>' + links : ''}
 ${connected.length ? `<h3>Related reports · all dates</h3><div class="report-list">${connected.map(({ x, index }) => `<button class="report-mini" ${act('record', index)}><span><b>${esc(x.org)}</b><small>${fmt(x.date)} · ${esc(x.method)}</small></span>${status(x.outcome)}</button>`).join('')}</div>` : ''}
`,
    'drawer',
  );
}
function pivot(name, where = 'graph', primary = false) {
  const d = filters.from,
    t = filters.to;
  filters = {
    ...defaultFilter(),
    from: d,
    to: t,
    role: filters.role,
    observed_only: filters.observed_only,
    q: name,
    org_only: primary,
  };
  if (primary) filters.exact = name;
  if (
    !rows.some(
      (r) =>
        dateOf(r) >= d &&
        dateOf(r) <= t &&
        (r.org === name || (!primary && r.related.some((o) => o.name === name))),
    )
  )
    setPeriod('all');
  focusOrg = 'entity:' + name;
  go(where, where === 'analytics' ? 'timeline' : undefined);
}
function dateDialog() {
  openDialog(
    'Custom date range',
    `<form id="dates"><p>Both dates are included. Filtering by ${filters.observed_only ? 'observed activity day' : 'public report date'}.</p><div class="form-grid">${[
      ['from', 'From'],
      ['to', 'Through'],
    ]
      .map(
        ([key, n]) =>
          `<label>${n}<input name="${key}" type="date" value="${filters[key]}" required min="2000-01-01" max="${reportEnd}"></label>`,
      )
      .join(
        '',
      )}</div><p class="form-error" role="alert"></p><button class="btn primary" type="submit">Apply dates</button></form>`,
  );
}
function filterDialog() {
  const fields = [
    ['role', 'AI role', roleOptions],
    ['outcome', 'Outcome', outcomes],
    ['method', 'Attack method', unique(rows, 'method')],
    ['data', 'Customer data breached', dataOptions],
    ['country', 'Country or region', unique(rows, 'country')],
    ['sector', 'Sector', unique(rows, 'sector')],
    ['source_kind', 'Source type', sourceTypes.slice(1)],
  ];
  openDialog(
    'Filter reports',
    `<form id="advanced"><div class="form-grid">${fields.map(([k, n, values]) => `<label>${n}<select name="${k}">${options([['', 'All'], ...values], filters[k])}</select></label>`).join('')}</div>
 ${[
   ['org_only', 'Search primary names only'],
   ['named', 'Exclude unnamed group campaigns'],
 ]
   .map(
     ([k, n]) =>
       `<label class="check"><input type="checkbox" name="${k}" ${filters[k] ? 'checked' : ''}>${n}</label>`,
   )
   .join('')}
 <div class="dialog-actions">${btn('reset', 'Clear all', 'rotate-ccw')}<button class="btn primary" type="submit">Apply filters</button></div></form>`,
  );
}
function methodology() {
  openDialog(
    'Coverage & sources',
    `<p class="summary">Sentinel Atlas contains ${rows.length} selected public reports reviewed through ${fmt(current)}. This is a research snapshot. It cannot measure the worldwide incidence of attacks or prove that an organisation is safe.</p>
 <h3>What the two views count</h3><p><b>AI-enabled</b> requires an explicit report of AI use during a real attack, including failed attempts and post-compromise activity. <b>AI-targeted</b> covers attacks on AI systems, models or related data. These reports do not establish AI use by the attacker. Select <b>Both AI roles</b> to search across the collection. Tests, simulated incidents and speculative AI links are excluded.</p>
 <h3>Dates and search</h3><p><b>Reported</b> uses the date of publication, a disclosure or a substantive update. <b>Observed</b> uses a documented day of activity, detection or discovery. It excludes records without a precise day. Neither necessarily gives the initial compromise date. Shortcuts end on ${fmt(reportEnd)}. Calendar dates are inclusive.</p>
 <p>Use <b>Primary names only</b> to exclude related mentions. Select a report to review the evidence, explore relationships or see an organisation’s timeline. A provider, platform or investigator can appear in the graph without being compromised.</p>
 <h3>Counting and geography</h3><p>One report represents one organisation’s incident or a grouped campaign with unnamed targets. Campaigns count once and add no named victims. Linked organisations can report separately. Country markers use the affected operation or the organisation’s home country. Global entries are kept out of country counts. Coverage varies by source and period.</p>
 <h3>How to read outcomes</h3><p><b>Compromised</b> means the source reports unauthorised access to systems, devices or data. A campaign qualifies if at least one intrusion succeeded. <b>Attempted</b> indicates reported attempts without documented success. <b>Fraud</b> means money was transferred without evidence of system access. <b>Misuse</b> covers abuse of a service without demonstrated intrusion. <b>Unclear</b> leaves the outcome open.</p>
 <p>Customer data includes secrets, business records and personal information. Unknown does not mean safe. Impact charts use exact stated counts in separate units. Approximate amounts and bounds stay in the detail view. Trends and map markers count reports. The curves connect measured intervals.</p>
 <h3>Sources</h3><div class="definitions">${[
   ['Disclosure', 'Affected organisation’s own account'],
   ['Research', 'Investigator’s direct observations'],
   ['Authority', 'Government or national response team'],
   ['Reporting', 'Journalism citing an identified source'],
 ]
   .map(([k, v]) => `<div>${badge(k)}<span>${v}</span></div>`)
   .join('')}</div>
 <p>Each record links to its source. Attribution reflects that publisher’s assessment and can change. The Rust engine accepts only the reviewed release. Private notes and browser imports are excluded.</p>
 <div class="dialog-actions">${btn('view', 'Open ledger', 'list', 'incidents', 'primary') + btn('export', 'Export', 'download')}</div>
 <p>Inspired by <a href="https://nigelwalsh.com/cyber" rel="noopener noreferrer" target="_blank">Nigel Walsh’s tracker</a>. Geography from Natural Earth via World Atlas. <a href="assets/notices.txt" target="_blank" rel="noopener">Asset credits</a>.</p>`,
  );
}
function legacyBackup() {
  try {
    const raw = localStorage.getItem('sentinel.atlas.local.v1');
    return raw && raw !== '[]' ? raw : '';
  } catch {
    return '';
  }
}
function exportDialog() {
  openDialog(
    'Export reports',
    `<p>Download the ${rep.stats.total} ${plural(rep.stats.total, 'report')} matching your search, dates and filters. Exports include both date fields, source links, evidence notes and reported relationships.</p><div class="dialog-actions">${btn('csv', 'Download CSV', 'file-spreadsheet', '', 'primary') + btn('json', 'Download JSON', 'braces')}</div>
    <div class="kit"><h3>Rust project</h3><p>Includes the dashboard, Rust source, reviewed dataset, tests and automation.</p><a class="btn outline" href="SentinelAtlas-Rust.zip" download>${icon('package', 16)} SentinelAtlas-Rust.zip</a></div>
    ${legacyBackup() ? `<h3>Earlier local entries</h3><p>These unreviewed entries are kept separate from all dashboard results.</p>${btn('legacy', 'Save private backup', 'download')}` : ''}`,
  );
}
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDialog();
  }
});
dialog.addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.target,
    fd = new FormData(form),
    v = Object.fromEntries(fd);
  try {
    if (form.id === 'dates') {
      if (v.from > v.to) throw Error('The start date must come before or equal the end date.');
      Object.assign(filters, v);
      period = 'custom';
      step = 'auto';
      apply();
    } else if (form.id === 'advanced') {
      for (const k of ['named', 'org_only']) v[k] = fd.has(k);
      if (!v.org_only) filters.exact = '';
      Object.assign(filters, v);
      apply();
    }
  } catch (error) {
    const t = form.querySelector('.form-error');
    if (t) t.textContent = error.message;
    else notify(error.message);
  }
});
function toggleExpand(id) {
  expanded = expanded ? '' : id;
  render(false);
  if (expanded) $('#panel-' + id + ' [data-a="expand"]')?.focus({ preventScroll: true });
}
function action(a, v) {
  switch (a) {
    case 'close':
      closeDialog();
      break;
    case 'view':
      go(v);
      break;
    case 'sub':
      go('analytics', v);
      break;
    case 'home':
      reset(true);
      break;
    case 'reset':
      reset();
      break;
    case 'period':
      setPeriod(v);
      apply();
      break;
    case 'axis':
      filters.observed_only = v === 'observed';
      apply();
      break;
    case 'calendar':
      dateDialog();
      break;
    case 'help':
      methodology();
      break;
    case 'filters':
      filterDialog();
      break;
    case 'metric':
      if (v === 'countries') countryList();
      else if (v === 'total') go('incidents');
      else {
        if (v === 'compromised') filters.outcome = 'Compromised';
        else filters.data = 'Yes';
        apply('incidents');
      }
      break;
    case 'countries':
      countryList();
      break;
    case 'method':
    case 'country':
    case 'sector':
      filters[a] = filters[a] === v ? '' : v;
      apply();
      break;
    case 'cell':
      [filters.country, filters.sector] = JSON.parse(v);
      apply();
      break;
    case 'clear-slice':
      filters.country = filters.sector = '';
      apply();
      break;
    case 'org-only':
      filters.org_only = true;
      apply();
      break;
    case 'unset':
      filters[v] = defaultFilter()[v];
      if (v === 'org_only') filters.exact = '';
      if (v === 'exact') {
        filters.q = '';
        filters.org_only = false;
      }
      apply();
      break;
    case 'clear-q':
      filters.q = filters.exact = '';
      filters.org_only = false;
      apply();
      $('#search').focus();
      break;
    case 'record':
      record(Number(v));
      break;
    case 'pivot':
    case 'graph-org':
      pivot(v);
      break;
    case 'org-history':
      pivot(v, 'analytics', true);
      break;
    case 'sort':
      desc = order === v ? !desc : v === 'date';
      order = v;
      page = 0;
      render(false);
      break;
    case 'page':
      page += Number(v);
      render(false);
      $('#panel-ledger').scrollIntoView({ block: 'start' });
      break;
    case 'expand':
      toggleExpand(v);
      break;
    case 'mapzoom':
      changeZoom(false, v);
      break;
    case 'netzoom':
      if (v === 'reset') render(false);
      else changeZoom(true, v);
      break;
    case 'line':
      if (showLines.has(v)) {
        if (showLines.size === 1) {
          notify('Keep one series visible.');
          return;
        }
        showLines.delete(v);
      } else showLines.add(v);
      render(false);
      break;
    case 'cumulative':
      cumulative = v === 'on';
      render(false);
      break;
    case 'bucket': {
      const d = seriesDates[+v],
        to = bucketEnd(+v),
        ids = rep.hits.filter((i) => dateOf(rows[i]) >= d && dateOf(rows[i]) <= to);
      listReports(
        fmt(d) + (to !== d ? ' – ' + fmt(to) : ''),
        ids,
        ids.length + ' ' + plural(ids.length, 'report') + ' in this interval.',
        btn('range', 'Filter to this interval', 'calendar-range', v),
      );
      break;
    }
    case 'range':
      filters.from = seriesDates[+v];
      filters.to = bucketEnd(+v);
      step = 'auto';
      period = 'custom';
      apply();
      break;
    case 'node':
      focusOrg = v;
      render(false);
      break;
    case 'node-reports': {
      let n = graphModel.nodes.get(v);
      listReports(
        n.name,
        [...n.ids].sort((a, b) => a - b),
        'Includes reports that mention this entity as a connection.',
      );
      break;
    }
    case 'kind':
      if (graphKinds.has(v)) graphKinds.delete(v);
      else graphKinds.add(v);
      render(false);
      break;
    case 'export':
      exportDialog();
      break;
    case 'csv':
      downloadCSV();
      closeDialog();
      break;
    case 'json':
      download(
        'Sentinel-Atlas-' + filters.to + '.json',
        JSON.stringify(
          rep.hits.map((i) => rows[i]),
          null,
          2,
        ),
        'application/json',
      );
      closeDialog();
      break;
    case 'legacy':
      if (legacyBackup()) download('Private-unreviewed-notes.json', legacyBackup(), 'application/json');
      closeDialog();
      break;
    case 'stat': {
      const [key, val] = JSON.parse(v);
      filters[key] = val;
      apply('incidents');
      break;
    }
    case 'impact-unit':
      impactUnit = v;
      go('analytics', 'impact');
      break;
    case 'guide-retry':
      guideError = false;
      render(false);
      break;
    case 'live-region':
      liveRegion = v;
      render(false);
      break;
    case 'live-refresh':
      loadLive();
      break;
    case 'reload':
      location.reload();
  }
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  if (blockClick && el.closest('svg')) return;
  if (el.tagName === 'BUTTON' && el.closest('form')) e.preventDefault();
  hideTip();
  action(el.dataset.a, el.dataset.v);
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id !== 'search') return;
  filters.q = el.value;
  filters.exact = '';
  page = 0;
  focusOrg = '';
  const suffix = el.nextElementSibling;
  if (!suffix || !!suffix.matches('kbd') === !!el.value) suffix?.remove();
  if (!el.nextElementSibling)
    el.insertAdjacentHTML('afterend', el.value ? ib('clear-q', 'x', 'Clear search') : '<kbd>/</kbd>');
  render(true, true);
});
document.addEventListener('change', (e) => {
  const k = e.target.dataset.s,
    v = e.target.value;
  if (!k) return;
  if (['sector', 'country', 'role'].includes(k)) {
    filters[k] = v;
    apply();
    return;
  }
  switch (k) {
    case 'mobile-order':
      order = v;
      page = 0;
      break;
    case 'step':
      step = v;
      break;
    case 'map-mode':
      mapMode = v;
      break;
    case 'heat-mode':
      analysisMode = v;
      break;
    case 'unit':
      impactUnit = v;
      break;
    case 'node':
      focusOrg = v;
      break;
    case 'compare-a':
      if (compareB === v) compareB = compareA;
      compareA = v;
      break;
    case 'compare-b':
      if (compareA === v) compareA = compareB;
      compareB = v;
      break;
    case 'compare-unit':
      compareUnit = v;
      break;
  }
  render(k === 'step');
});
document.addEventListener('keydown', (e) => {
  if (dialog.open) return;
  if (e.key === 'Escape') {
    if (expanded) {
      toggleExpand(expanded);
      return;
    }
    if (e.target.id === 'search') action('clear-q', '');
  }
  if (e.key === '/' && !e.ctrlKey && !e.metaKey && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) {
    e.preventDefault();
    if (expanded) toggleExpand(expanded);
    $('#search')?.focus();
  }
  if (['Enter', ' '].includes(e.key) && e.target.getAttribute('role') === 'button') {
    e.preventDefault();
    action(e.target.dataset.a, e.target.dataset.v);
  }
});
document.addEventListener('pointermove', (e) => {
  const t = e.target.closest('[data-tip]');
  if (t && !e.buttons && e.pointerType !== 'touch') showTip(t, e.clientX, e.clientY);
  else hideTip();
});
document.addEventListener('focusin', (e) => {
  if (e.target.dataset.tip) showTip(e.target);
  else hideTip();
});
window.addEventListener('scroll', hideTip, true);
let resize;
window.addEventListener('resize', () => {
  clearTimeout(resize);
  resize = setTimeout(() => {
    if (rep && !dialog.open && !$('#search')?.matches(':focus')) render(false);
  }, 160);
});
async function init() {
  try {
    const read = async (name, type) => {
      const res = await fetch(name);
      if (!res.ok) throw Error(name + ' failed to load');
      return res[type]();
    };
    const [dataset, map, binary] = await Promise.all([
      read('incidents.json', 'json'),
      read('assets/earth.json', 'json'),
      read('atlas.wasm', 'arrayBuffer'),
    ]);
    engine = (await WebAssembly.instantiate(binary, {})).instance.exports;
    loadRows(dataset);
    earth = map;
    filters = { ...defaultFilter(), role: 'AI-enabled' };
    setPeriod('90');
    compute();
    render(false);
    startLive();
  } catch (e) {
    console.error(e);
    $('#content').innerHTML =
      empty(
        'Could not load the tracker',
        'Check WebAssembly support and access to the data files. ' + e.message,
        'reload',
        'Retry',
      ) + '<a href="incidents.json">Read the original data</a>';
  }
}
init();
