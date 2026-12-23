'use strict';
function smooth(pts) {
  if (!pts.length) return '';
  let line = 'M' + pts[0].join(' ');
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i],
      [a, b] = pts[i - 1],
      diff = (x - a) * 0.4;
    line += ` C${a + diff} ${b} ${x - diff} ${y} ${x} ${y}`;
  }
  return line;
}
function spark(key, color) {
  const vals = rep.series.map((x) => x[key]);
  const stride = Math.max(1, Math.ceil(vals.length / 24));
  const val = vals
    .filter((x, i) => i % stride === 0)
    .map((_, i) => vals.slice(i * stride, i * stride + stride).reduce((a, b) => a + b, 0));
  if (val.length < 2) return '';
  const max = Math.max(...val, 1),
    points = val.map((v, i) => [(i * 117) / (val.length - 1), 38 - (v * 32) / max]),
    line = smooth(points);
  return `<svg class="spark" aria-hidden="true" viewBox="0 0 122 46"><defs><linearGradient id="sp-${key}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".34"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${line} L117 46H0Z" fill="url(#sp-${key})"/><path d="${line}" stroke="${color}" fill="none" stroke-width="1.9" vector-effect="non-scaling-stroke"/><circle cx="117" cy="${points.at(-1)[1]}" r="3" fill="${color}"/></svg>`;
}
function kpis() {
  const s = rep.stats;
  return `<div class="kpis">${[
    ['total', 'Attack reports', 'radar', '#3be2ef', 'Browse all matching reports'],
    [
      'compromised',
      'Compromised',
      'shield-alert',
      '#ff637d',
      'Filter reports of confirmed unauthorised access',
    ],
    [
      'breached',
      'Customer data',
      'triangle-alert',
      '#ffb454',
      'Show reports of customer data access or exposure',
    ],
    ['countries', 'Countries & regions', 'globe-2', '#ad91ff', 'Browse affected markets'],
  ]
    .map(
      ([key, label, id, color, tip]) =>
        `<button class="metric panel" style="--accent:${color}" ${act('metric', key)} title="${tip}"><span class="metric-label"><span class="metric-icon">${icon(id, 18)}</span>${label}</span><span class="metric-value">${num(s[key])}</span>${spark(key, color)}</button>`,
    )
    .join('')}</div>`;
}
const densityColors = ['#36e4f3', '#51d4a4', '#36d8eb', '#ffb454', '#ff637d'];
const mapState = { x: 0, y: 0, z: 1 };
function markerLayout(groups) {
  const used = [];
  return groups
    .map(([country, g]) => {
      if (!Object.hasOwn(earth.coords, country)) return '';
      const [xx, yy] = earth.coords[country],
        r = 5.9 + Math.min(7, Math.log2(g.count) * 1.9);
      let x = xx,
        y = yy;
      for (let t = 0; t < 400 && used.some((o) => Math.hypot(o.x - x, o.y - y) < r + o.r + 9); t++) {
        x = xx + Math.cos(t * 2.4) * Math.sqrt(t) * 4.3;
        y = yy + Math.sin(t * 2.4) * Math.sqrt(t) * 4.3;
      }
      used.push({ x, y, r });
      const band = mapMode === 'count' ? 0 : g.count >= 10 ? 4 : g.count >= 4 ? 3 : g.count >= 2 ? 2 : 1,
        c = densityColors[band],
        tip = `${country} · ${g.count} report${g.count === 1 ? '' : 's'}\n${g.compromised} compromised · ${g.breaches} involving customer data`;
      return `<g class="pin" tabindex="0" role="button" aria-label="Filter ${esc(tip)}" ${act('country', country)} ${hint(tip)} style="color:${c}" transform="translate(${x} ${y})">
   ${Math.hypot(xx - x, yy - y) > 9 ? `<line x2="${xx - x}" y2="${yy - y}" stroke="${c}" stroke-width="1.3" opacity=".8"/>` : ''}
   <circle pointer-events="none" r="${r * 3.4}" fill="url(#glow-${band})" />
   <circle class="ring" r="${r + 4.5}" stroke="currentColor" stroke-width="1.25" fill="currentColor" fill-opacity=".12" stroke-opacity=".66"/>
   <circle r="${r}" fill="currentColor" stroke="#060f20" stroke-width="1.4"/>
   ${mapMode === 'count' ? `<text text-anchor="middle" y="4.5" font-size="13" font-weight="800" fill="#06202c">${g.count}</text>` : `<circle r="${r * 0.39}" fill="#fff" opacity=".86"/>`}
   </g>`;
    })
    .join('');
}
function mapSvg() {
  let groups = byCount(rep.countries),
    pins = markerLayout(groups);
  return `<div class="mapbox">
 <svg class="world" viewBox="0 0 1000 410" role="group" aria-label="Country overview. Select a marker to filter reports.">
 <defs>
 <pattern id="pixels" width="4.6" height="4.6" patternUnits="userSpaceOnUse"><circle cx="2.3" cy="2.3" r="1.48" fill="#5285ac"/></pattern>
 <pattern id="grid" width="81.67" height="81.67" patternUnits="userSpaceOnUse" x="10" y="0"><path d="M0 81.67V0H81.67" fill="none" stroke="#2b5579" stroke-width=".9" opacity=".4" /></pattern>
 <linearGradient id="landfill" x1="0" y1="0" x2="0.15" y2="1"><stop stop-color="#16304b"/><stop offset="1" stop-color="#0d2036"/></linearGradient>
 ${densityColors.map((c, k) => `<radialGradient id="glow-${k}"><stop stop-color="${c}" stop-opacity=".7"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}
 <path id="land" d="${earth.land}"/></defs>
 <g id="map-stage" transform="translate(${mapState.x} ${mapState.y}) scale(${mapState.z})">
 <rect x="-70" y="-80" width="1140" height="570" fill="url(#grid)"/>
 <use href="#land" fill="url(#landfill)" stroke="#356083" stroke-width=".95"/><use href="#land" fill="url(#pixels)" opacity=".88"/>
 <path d="${earth.borders}" stroke="#163552" fill="none" stroke-width="1.6"/>
 ${pins}</g></svg>
 <div class="map-controls">${ib('mapzoom', 'plus', 'Zoom in', 'in') + ib('mapzoom', 'minus', 'Zoom out', 'out') + ib('mapzoom', 'scan', 'Reset map', 'reset')}</div>
 ${!pins ? '<div class="no-location">No single country specified</div>' : ''}
 </div>`;
}
function mapPanel() {
  const noPlace =
    rep.stats.total -
    Object.entries(rep.countries)
      .filter(([k]) => Object.hasOwn(earth.coords, k))
      .reduce((a, [, g]) => a + g.count, 0);
  const legend =
    mapMode === 'volume'
      ? ['1', '2–3', '4–9', '10+']
          .map((s, i) => `<span class="key" style="--tone:${densityColors[i + 1]}"><i></i>${s}</span>`)
          .join('') + ' reports'
      : 'Markers show report counts';
  return panel(
    'map',
    sectionHead(
      'map',
      'Global attack map',
      'globe-2',
      select(
        'map-mode',
        'Map display',
        [
          ['volume', 'Volume'],
          ['count', 'Count'],
        ],
        mapMode,
        '',
        'tiny',
      ),
    ) +
      mapSvg() +
      `<div class="map-legend"><div>${legend}</div><button class="text" ${act('countries')}>${noPlace ? noPlace + ' global' : 'Country list'} ${icon('list', 15)}</button></div>`,
    'map-panel',
  );
}
function niceStep(n) {
  const raw = n / 4;
  if (raw <= 1) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((v) => Math.ceil(v * p)).find((v) => v >= raw);
}
const lineNames = { total: 'All reports', compromised: 'Compromised' },
  lineColors = { total: '#32e1f2', compromised: '#ff637e' };
function trendGraphic(id, cumulative = false) {
  const isLarge = expanded === id || id === 'timeline';
  const W = window.innerWidth < 620 ? 365 : isLarge ? 1000 : 480,
    H = isLarge && W > 600 ? 290 : 236;
  const x0 = 30,
    y0 = 15,
    end = W - 17,
    baseY = H - 32,
    series = rep.series;
  const keys = [...showLines].sort((a, b) => (a === 'total' ? -1 : 1));
  const data = Object.fromEntries(
    keys.map((k) => {
      let acc = 0;
      return [k, series.map((r) => (cumulative ? (acc += r[k]) : r[k]))];
    }),
  );
  const max = Math.max(...Object.values(data).flat(), 1),
    stepY = niceStep(max),
    rowsY = Math.min(4, Math.ceil(max / stepY));
  const upper = Math.max(1, stepY * rowsY),
    n = series.length,
    dx = (end - x0) / Math.max(n - 1, 1);
  const x = (i) => (n === 1 ? (end + x0) / 2 : x0 + i * dx),
    y = (v) => baseY - (v * (baseY - y0)) / upper;
  const stride = Math.max(1, Math.ceil((n - 1) / (W < 400 ? 4 : W < 600 ? 5 : 10)));
  let grid = '',
    labels = '',
    lines = '',
    targets = '';
  for (let i = 0; i <= rowsY; i++) {
    let pos = y(i * stepY);
    grid += `<path d="M${x0} ${pos}H${end + 3}" stroke="#263a50" stroke-dasharray="${i ? '3 4' : 'none'}"/><text x="${x0 - 11}" y="${pos + 4}" text-anchor="end">${i * stepY}</text>`;
  }
  for (const k of keys) {
    const c = lineColors[k],
      p = data[k].map((v, i) => [x(i), y(v)]),
      line = smooth(p);
    lines += `<defs><linearGradient id="${id}-${k}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${c}" stop-opacity=".27"/><stop offset="1" stop-color="${c}" stop-opacity="0.008"/></linearGradient></defs>
  <path d="${line} L${x(n - 1)} ${baseY} H${x(0)}Z" fill="url(#${id}-${k})"/>
  <path d="${line}" fill="none" stroke="${c}" stroke-linejoin="round" stroke-linecap="round" stroke-width="${n > 60 ? 1.7 : 2.45}" vector-effect="non-scaling-stroke"/>
  ${p.map(([a, b], i) => (n <= 32 || i === n - 1 ? `<circle cx="${a}" cy="${b}" r="${n > 18 ? 2.6 : 3.6}" fill="${c}" stroke="#0d1928" stroke-width="1.4"/>` : '')).join('')}`;
  }
  series.forEach((s, i) => {
    const d = seriesDates[i],
      endDate = bucketEnd(i),
      text = `${fmt(d)}${d !== endDate ? ' – ' + fmt(endDate) : ''}\n${keys.map((k) => lineNames[k] + '  ' + data[k][i]).join('   ·   ')}${cumulative ? '\n' + s.total + ' in this interval' : ''}`;
    if (
      i === n - 1 ||
      i === 0 ||
      (i % stride === 0 && n - 1 - i >= stride && x(i) - x(0) > 62 && x(n - 1) - x(i) > 69)
    )
      labels += `<text x="${x(i)}" y="${H - 7}" text-anchor="${n === 1 ? 'middle' : i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}">${dateLabel(d, i)}</text>`;
    targets += `<g class="band" ${hint(text)} ${act('bucket', i)} role="button" tabindex="0" aria-label="${esc(text)}">
  <rect x="${n === 1 ? x0 : Math.max(x0 - 5, x(i) - dx / 2)}" width="${n === 1 ? end - x0 : i === 0 ? dx / 2 + 5 : dx}" y="0" height="${baseY + 7}" fill="transparent"/>
  <line x1="${x(i)}" x2="${x(i)}" y1="5" y2="${baseY}" stroke="#678299" stroke-dasharray="3 4"/>
  ${keys.map((k) => `<circle cx="${x(i)}" cy="${y(data[k][i])}" r="5" stroke-width="2" stroke="#0e1828" fill="${lineColors[k]}"/>`).join('')}</g>`;
  });
  return `<svg class="plot" viewBox="0 0 ${W} ${H}" role="group" aria-label="Reports by ${chartStep}. Select an interval to inspect reports.">${grid + lines + labels + targets}</svg>`;
}
function stepControl() {
  const n = span(),
    choices = [
      ['day', 'Daily'],
      ['week', 'Weekly'],
      ['month', 'Monthly'],
      ['year', 'Yearly'],
    ].filter(
      ([k]) =>
        ({ day: n <= 240, week: n <= 1500 && n >= 7, month: n >= 28, year: n >= 365 })[k] || k === chartStep,
    );
  return select('step', 'Trend interval', choices, chartStep, '', 'tiny');
}
let cumulative = false;
function trendPanel(full = false) {
  const id = full ? 'timeline' : 'trend',
    extra =
      (full
        ? segments(
            'cumulative',
            [
              ['off', 'Interval'],
              ['on', 'Cumulative'],
            ],
            cumulative ? 'on' : 'off',
          )
        : '') + stepControl();
  const legend = `<div class="line-keys">${Object.keys(lineNames)
    .map(
      (k) =>
        `<button class="key" style="--tone:${lineColors[k]}" aria-pressed="${showLines.has(k)}" ${act('line', k)}><i></i>${lineNames[k]}</button>`,
    )
    .join('')}</div>`;
  return panel(
    id,
    sectionHead(
      id,
      full ? (filters.observed_only ? 'Activity timeline' : 'Disclosure timeline') : 'Report trends',
      'chart-no-axes-combined',
      extra,
    ) +
      legend +
      `<div class="plotbox">${trendGraphic(id, full && cumulative)}</div>` +
      `<div class="bottomline">${icon('calendar-days', 15)} ${fmt(filters.from)} – ${fmt(filters.to)}${full ? '' : btn('sub', 'Timeline', '', 'timeline', 'text')}</div>`,
    'trend-panel',
  );
}
function methods() {
  const groups = byCount(rep.methods),
    s = rep.stats;
  let pct = 0;
  const arcs = groups.map(([name, g], i) => {
    const length = (g.count / s.total) * 100,
      offset = pct;
    pct += length;
    return `<circle transform="rotate(-90 90 90)" cx="90" cy="90" r="72" fill="none" stroke="${palette[i % palette.length]}" stroke-width="15" pathLength="100" stroke-dasharray="${Math.max(0.15, length - 0.62)} 100" stroke-dashoffset="${-offset}" ${act('method', name)} ${hint(name + ' · ' + g.count)}/>`;
  });
  return panel(
    'methods',
    sectionHead('methods', 'Attack methods', 'chart-pie') +
      `<div class="donutrow"><svg viewBox="0 0 180 180" class="donut">${arcs}<text text-anchor="middle" x="90" y="92" font-size="32" font-weight="600" fill="white">${s.total}</text><text text-anchor="middle" x="90" y="113" font-size="14" fill="#a8bbd1">Incidents</text></svg><div class="ranking">${groups.map(([name, g], i) => `<button ${act('method', name)} class="key" style="--tone:${palette[i % palette.length]}"><i></i><span>${esc(name)}</span><b>${g.count}</b></button>`).join('')}</div></div>`,
    'method-panel',
  );
}
