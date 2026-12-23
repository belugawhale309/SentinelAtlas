'use strict';
const analyticsTabs = [
  ['timeline', 'Timeline', 'chart-line'],
  ['heatmap', 'Heatmap', 'grid-3x3'],
  ['impact', 'Impact', 'chart-scatter'],
  ['sunburst', 'Sunburst', 'chart-pie'],
  ['compare', 'Compare', 'columns-2'],
  ['supply', 'Supply chain', 'workflow'],
  ['stats', 'Statistics', 'table-2'],
];
function analytics() {
  const s = rep.stats;
  const tabs = `<div class="tabs">${analyticsTabs.map(([id, name, ic]) => btn('sub', name, ic, id, sub === id ? 'active' : '')).join('')}</div>`;
  return (
    tabs +
    `<div class="facts"><span><b>${s.total}</b> ${plural(s.total, 'report')}</span><span><b>${s.orgs}</b> named ${plural(s.orgs, 'organisation')}</span><span><b>${s.campaigns}</b> ${plural(s.campaigns, 'campaign')}</span><span><b>${s.breached}</b> customer data ${plural(s.breached, 'incident')}</span><span><b>${s.quantified}</b> quantified ${plural(s.quantified, 'impact')}</span></div>` +
    (s.total
      ? {
          timeline: () => trendPanel(true) + timeline(),
          heatmap: heatmap,
          impact: impact,
          sunburst: sunburst,
          compare: compare,
          supply: chain,
          stats: statistics,
        }[sub]()
      : panel('none', empty()))
  );
}
function timeline() {
  let groups = new Map();
  for (let i of rep.hits) {
    let key = fmt(dateOf(rows[i]), 'month');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(i);
  }
  return panel(
    'history',
    sectionHead(
      'history',
      filters.observed_only ? 'Observed activity' : 'Report history',
      'history',
      '',
      false,
    ) +
      `<div class="history">${[...groups.entries()]
        .map(
          ([k, ids]) =>
            `<div class="history-set"><h3>${k} <span class="count">${ids.length}</span></h3><div>${ids
              .map((i) => {
                let r = rows[i];
                return `<button class="event" ${act('record', i)} style="--tone:${tone(r.source_kind)}"><span>${fmt(dateOf(r), 'short')}</span><strong>${esc(r.org)}</strong><span>${esc(r.method)}</span>${status(r.outcome)}${icon('chevron-right', 16)}</button>`;
              })
              .join('')}</div></div>`,
        )
        .join('')}</div>`,
  );
}
function heatmap() {
  const countries = byCount(rep.countries),
    sectors = byCount(rep.sectors);
  const units = unique(
    rep.hits.map((i) => rows[i]),
    'unit',
  );
  const opts = [
    ['count', 'Report count'],
    ['compromised', 'Compromised'],
    ['breaches', 'Customer data'],
    ...units.map((u) => [u, 'Impact · ' + u]),
  ];
  if (!opts.some((p) => p[0] === analysisMode)) analysisMode = 'count';
  const value = (g) =>
    !g
      ? 0
      : analysisMode === 'count'
        ? g.count
        : ['compromised', 'breaches'].includes(analysisMode)
          ? g[analysisMode]
          : g.impacts[analysisMode] || 0;
  const max = Math.max(1, ...countries.flatMap(([c]) => sectors.map(([s]) => value(rep.matrix[c][s]))));
  return panel(
    'heatmap',
    sectionHead(
      'heatmap',
      'Country × sector',
      'grid-3x3',
      select('heat-mode', 'Heatmap measure', opts, analysisMode),
    ) +
      `<p class="explain">Select a row, column or cell to filter all views. A dash means no reported value.</p><div class="table-wrap"><table class="heat"><thead><tr><th>Country or region</th>${sectors.map(([s]) => `<th><button ${act('sector', s)}>${esc(s)}</button></th>`).join('')}</tr></thead><tbody>${countries
        .map(
          ([c]) =>
            `<tr><th><button ${act('country', c)}>${esc(c)}</button></th>${sectors
              .map(([s]) => {
                const g = Object.hasOwn(rep.matrix[c], s) ? rep.matrix[c][s] : null,
                  n = value(g),
                  v = compact(n);
                let color = analysisMode === 'compromised' ? '#ff637e' : '#23dded';
                return `<td>${n ? `<button style="background:color-mix(in srgb, ${color} ${Math.round(9 + 40 * Math.sqrt(n / max))}%, #0f192b)" ${act('cell', JSON.stringify([c, s]))} ${hint(c + ' · ' + s + ' · ' + num(n))}>${v}</button>` : '–'}</td>`;
              })
              .join('')}</tr>`,
        )
        .join('')}</tbody></table></div>`,
  );
}
function impact() {
  const ids = rep.hits.filter((i) => rows[i].impact),
    units = unique(
      ids.map((i) => rows[i]),
      'unit',
    );
  if (!units.includes(impactUnit))
    impactUnit =
      units.sort(
        (a, b) => ids.filter((i) => rows[i].unit === b).length - ids.filter((i) => rows[i].unit === a).length,
      )[0] || '';
  const visible = ids.filter((i) => rows[i].unit === impactUnit);
  const head = sectionHead(
    'impact',
    'Disclosed impact',
    'chart-scatter',
    units.length ? select('unit', 'Reported unit', units, impactUnit) : '',
  );
  if (!ids.length)
    return panel(
      'impact',
      head +
        empty(
          'No exact counts in this selection',
          'Open individual reports for any estimates and ranges. Unknown impact does not mean zero.',
        ),
    );
  const vals = visible.map((i) => rows[i].impact),
    lo = Math.max(0, Math.floor(Math.log10(Math.min(...vals))) - 1),
    hi = Math.ceil(Math.log10(Math.max(...vals))) + 1;
  const ticks = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const left = +new Date(filters.from),
    right = +new Date(filters.to);
  const y = (n) => 250 - (220 * (n - lo)) / (hi - lo),
    x = (d) => (right === left ? 507 : 92 + (830 * (new Date(d) - left)) / (right - left));
  const timeline =
    right === left ? [left] : Array.from({ length: 5 }, (_, i) => left + (i * (right - left)) / 4);
  const chart = `<svg viewBox="0 0 1000 295" class="impact-chart plot" role="group" aria-label="Impact over time on a logarithmic scale">${ticks.map((t) => `<path d="M78 ${y(t)}H955" stroke="#24384f" stroke-dasharray="4 4"/><text x="63" text-anchor="end" y="${y(t) + 4}">${compact(10 ** t)}</text>`).join('')}
 ${timeline.map((dt) => `<text x="${x(iso(dt))}" y="281" text-anchor="middle">${fmt(iso(dt))}</text>`).join('')}
 ${visible
   .map((i) => {
     const r = rows[i],
       color = tone(r.source_kind),
       name = r.org + ' · ' + displayImpact(r) + ' · ' + r.qualifier;
     return `<circle role="button" tabindex="0" aria-label="${esc(name)}" ${act('record', i)} ${hint(name)} cx="${x(dateOf(r))}" cy="${y(Math.log10(r.impact))}" r="${8 + Math.log10(r.impact) * 1.3}" fill="${color}" fill-opacity=".38" stroke="${color}" stroke-width="2"/>`;
   })
   .join('')}</svg>`;
  return panel(
    'impact',
    head +
      `<p class="explain">${visible.length} of ${rep.stats.total} reports have exact counts in ${impactUnit}. Each bubble is one report. The vertical axis uses powers of ten.</p><div class="table-wrap">${chart}</div><div class="pad">${visible
        .map((i) => {
          const r = rows[i];
          return `<button class="impact-row" ${act('record', i)}><strong>${esc(r.org)}</strong>${badge(r.source_kind)}<b>${displayImpact(r)}</b><span>${esc(r.qualifier)}</span></button>`;
        })
        .join('')}</div>`,
  );
}
function ringPath(a, b, inner, outer) {
  const gap = Math.min(0.008, (b - a) * 0.1);
  a += gap;
  b -= gap;
  const p = (r, t) => [230 + r * Math.sin(t), 230 - r * Math.cos(t)].join(' ');
  const arc = b - a > Math.PI ? 1 : 0;
  return `M${p(inner, a)}L${p(outer, a)} A${outer} ${outer} 0 ${arc} 1 ${p(outer, b)}L${p(inner, b)} A${inner} ${inner} 0 ${arc} 0 ${p(inner, a)}Z`;
}
function sunburst() {
  const ratio = (2 * Math.PI) / rep.stats.total;
  let p = 0,
    paths = '',
    list = '';
  const path = (start, n, inner, outer, a, v, label, color, opacity) =>
    `<path role="button" aria-label="${esc(label)}" tabindex="0" fill="${color}" opacity="${opacity}" d="${ringPath(start * ratio, (start + n) * ratio, inner, outer)}" ${act(a, v)} ${hint(label)}/>`;
  for (const [k, [c, g]] of byCount(rep.countries).entries()) {
    const color = palette[k % palette.length];
    paths += path(p, g.count, 78, 129, 'country', c, c + ' · ' + g.count, color, 1);
    list += `<button class="key" style="--tone:${color}" ${act('country', c)}><i></i><span>${esc(c)}</span><b>${g.count}</b></button>`;
    for (const [sector, group] of byCount(rep.matrix[c])) {
      paths += path(
        p,
        group.count,
        132,
        175,
        'cell',
        JSON.stringify([c, sector]),
        c + ' · ' + sector + ' · ' + group.count,
        color,
        0.65,
      );
      for (const i of group.ids) {
        const r = rows[i];
        paths += path(
          p++,
          1,
          178,
          212,
          'record',
          i,
          r.org + ' · ' + r.source_kind,
          tone(r.source_kind),
          0.95,
        );
      }
    }
  }
  return panel(
    'sunburst',
    sectionHead(
      'sunburst',
      'Incident breakdown',
      'chart-pie',
      btn('clear-slice', 'All countries', 'rotate-ccw'),
    ) +
      `<p class="explain">From the centre out, select a country, a sector or an individual report. The outer ring shows the source type.</p><div class="radial"><svg viewBox="0 0 460 460">${paths}<text x="230" y="230" text-anchor="middle" font-size="36" fill="white">${rep.stats.total}</text><text x="230" y="253" text-anchor="middle" font-size="15" fill="#becbe0">Reports</text></svg><div class="ranking">${list}</div></div>`,
  );
}
let compareA = '',
  compareB = '',
  compareUnit = 'Accounts';
function compare() {
  const all = engineCall({ rows, filters: { ...filters, sector: '' }, buckets: seriesDates });
  const sectors = byCount(all.sectors).map(([s]) => s);
  if (!sectors.includes(compareA)) compareA = filters.sector || sectors[0];
  if (!sectors.includes(compareB) || compareB === compareA) compareB = sectors.find((s) => s !== compareA);
  const units = unique(
    all.hits.map((i) => rows[i]),
    'unit',
  );
  if (!units.includes(compareUnit)) compareUnit = units[0] || 'Accounts';
  let head = sectionHead(
    'compare',
    'Compare sectors',
    'columns-2',
    units.length ? select('compare-unit', 'Median impact unit', units, compareUnit) : '',
  );
  if (!compareB)
    return panel(
      'compare',
      head +
        empty(
          'Only one sector available',
          'Widen the time window or clear other filters to compare two sectors.',
        ),
    );
  const metrics = (g) => {
    const values = g.ids
      .map((i) => rows[i])
      .filter((r) => r.unit === compareUnit)
      .map((r) => r.impact)
      .sort((a, b) => a - b);
    const n = values.length;
    return [
      g.count,
      g.attempts / g.count,
      g.compromised / g.count,
      g.breaches / g.count,
      n ? (values[Math.floor(n / 2)] + values[Math.floor((n - 1) / 2)]) / 2 : null,
      g.ids.filter((i) => dateOf(rows[i]) >= shift(filters.to, -29)).length / g.count,
    ];
  };
  const a = metrics(all.sectors[compareA]),
    b = metrics(all.sectors[compareB]);
  return panel(
    'compare',
    head +
      `<p class="explain">The two sectors below replace the sector filter for this comparison. Other filters remain in effect. Last 30 days ends on ${fmt(filters.to)}.</p><div class="compare">
 <div class="pair">${select('compare-a', 'Sector A', sectors, compareA)}<b>vs</b>${select('compare-b', 'Sector B', sectors, compareB)}</div>
 ${[
   'Report count',
   'Attempted',
   'Compromised',
   'Customer data breached',
   'Median impact · ' + compareUnit,
   'In the last 30 days',
 ]
   .map((title, i) => {
     const show = (n) => (n == null ? '—' : i === 0 || i === 4 ? num(n) : pct(n, 1)),
       max = i === 0 || i === 4 ? Math.max(a[i], b[i], 1) : 1;
     const bar = (n) => `<div class="track"><div style="width:${(100 * (n || 0)) / max}%"></div></div>`;
     return `<div class="compare-row"><div><b>${show(a[i])}</b>${bar(a[i])}</div><span>${title}</span><div>${bar(b[i])}<b>${show(b[i])}</b></div></div>`;
   })
   .join('')}</div>`,
  );
}
function chain() {
  const reports = rep.hits.filter(
    (i) => rows[i].method === 'Supply chain' || rows[i].related.some((x) => x.type === 'Provider'),
  );
  const head = sectionHead(
    'supply',
    'Supply chain & provider links',
    'workflow',
    btn('view', 'Knowledge graph', 'network', 'graph'),
  );
  return panel(
    'supply',
    head +
      `<p class="explain">Links show the reported role of a provider, platform or customer. A connection alone does not establish a breach.</p>` +
      (reports.length
        ? `<div class="chains">${reports
            .map((i) => {
              const r = rows[i];
              return `<article class="chain"><button class="chain-head" ${act('record', i)}>${icon('box', 20)}<strong>${esc(r.org)}</strong><span>${fmt(dateOf(r))}</span></button><div class="branches">${r.related.map((o) => `<button ${act('pivot', o.name)}><b>${esc(o.name)}</b><small>${esc(o.link)}</small></button>`).join('') || '<p>Provider not named</p>'}</div></article>`;
            })
            .join('')}</div>`
        : empty('No provider relationships', 'Try clearing the filters to include supply-chain reports.')),
  );
}
function statistics() {
  const records = rep.hits.map((i) => rows[i]);
  const ranking = (name, key, values, colors) => {
    let content = values
      .map((v, i) => {
        const count = records.filter((r) => r[key] === v).length,
          t = colors?.[i] || palette[i % palette.length];
        const label =
          key === 'data' ? { Yes: 'Breached', No: 'No breach reported', Unknown: 'Unknown' }[v] : v;
        return `<button class="stat-row" ${act('stat', JSON.stringify([key, v]))} ${count ? '' : 'disabled'}><div><span>${esc(label)}</span><b>${count}</b> ${pct(count, records.length)}</div><span class="stat-bar"><i style="width:${(count / records.length) * 100}%;background:${t}"></i></span></button>`;
      })
      .join('');
    return panel(
      'stats-' + key,
      sectionHead('stats-' + key, name, '', '', false) + `<div class="stat-list">${content}</div>`,
    );
  };
  const units = unitNames
    .map((u) => {
      const items = records.filter((r) => r.unit === u);
      return items.length
        ? `<button class="amount" ${act('impact-unit', u)}><small>${u} · ${items.length} ${plural(items.length, 'report')}</small><b>${num(items.reduce((a, r) => a + r.impact, 0))}</b></button>`
        : '';
    })
    .join('');
  return (
    `<div class="stats-grid">${ranking('AI role', 'role', roleOptions)}${ranking('Outcome', 'outcome', outcomes, ['#ff637e', '#51d4a4', '#9badc6', '#ffae56', '#a48cff'])}${ranking('Source type', 'source_kind', sourceTypes.slice(1), sourceColors.slice(1))}${ranking('Customer data', 'data', dataOptions, ['#ff637e', '#51d4a4', '#9badc6'])}</div>` +
    panel(
      'totals',
      sectionHead('totals', 'Disclosed figures by unit', 'chart-column', '', false) +
        `<p class="explain">Only exact reported counts are added, separately for each unit. Repeated exposures may overlap. Estimates and bounds appear in the source details. Select a figure for the underlying reports.</p><div class="amounts">${units || 'No quantified impact in this selection.'}</div>`,
    ) +
    `<div class="stats-grid bottom-stats">${ranking(
      'Country or region',
      'country',
      byCount(rep.countries).map((a) => a[0]),
    )}${ranking(
      'Sector',
      'sector',
      byCount(rep.sectors).map((a) => a[0]),
    )}</div>`
  );
}
