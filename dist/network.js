'use strict';
const graphState = { x: 0, y: 0, z: 1 },
  graphKinds = new Set(['Country', 'Sector', 'Method']);
const kindStyle = {
  Organisation: ['#36e0ed', 'building-2'],
  Actor: ['#ff657f', 'user-round'],
  Provider: ['#9e8aff', 'boxes'],
  Platform: ['#ffb055', 'layers-3'],
  Country: ['#5be3af', 'globe-2'],
  Sector: ['#649dff', 'landmark'],
  Method: ['#f286df', 'scan-line'],
};
let graphModel = null;
function model() {
  const nodes = new Map(),
    edges = [];
  const add = (id, name, kind) => {
    if (!nodes.has(id)) nodes.set(id, { id, name, kind, edges: [], ids: new Set() });
    return nodes.get(id);
  };
  const orgKey = (name) => 'entity:' + name;
  for (let i of rep.hits) add(orgKey(rows[i].org), rows[i].org, 'Organisation').ids.add(i);
  for (const e of rep.edges) {
    const a = nodes.get(orgKey(e.from)),
      attribute = ['Country', 'Sector', 'Method'].includes(e.kind);
    if (attribute && !graphKinds.has(e.kind)) continue;
    const b = add(attribute ? e.kind + ':' + e.to : orgKey(e.to), e.to, e.kind);
    if (a.id === b.id) continue;
    const edge = { ...e, a, b };
    edges.push(edge);
    for (const item of [a, b]) {
      item.edges.push(edge);
      item.ids.add(e.index);
    }
  }
  const list = [...nodes.values()].sort(
    (a, b) => b.ids.size - a.ids.size || b.edges.length - a.edges.length || a.name.localeCompare(b.name),
  );
  const normalized = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const key = normalized(filters.q);
  const primary = list.filter((n) => n.id.startsWith('entity:'));
  const focus =
    nodes.get(focusOrg) ||
    (key && list.find((n) => normalized(n.name) === key)) ||
    (key && primary.find((n) => normalized(n.name).includes(key))) ||
    primary.find((n) => n.kind === 'Organisation') ||
    list[0];
  focusOrg = focus.id;
  const around = new Map();
  for (const edge of focus.edges) {
    const other = edge.a === focus ? edge.b : edge.a;
    if (!around.has(other.id)) around.set(other.id, { ...other, links: [] });
    around.get(other.id).links.push(edge);
  }
  const linked = [...around.values()].sort(
    (a, b) => b.links.length - a.links.length || a.kind.localeCompare(b.kind),
  );
  return { list, focus, linked, edges, nodes };
}
const smallNet = () => window.innerWidth < 660;
const graphPoint = (node, i, n) => {
  if (smallNet()) {
    const slots = [
      [326, 52],
      [594, 52],
      [324, 432],
      [596, 432],
      [319, 159],
      [601, 159],
      [319, 332],
      [601, 332],
    ];
    return slots[i];
  }
  const wide = n > 8,
    den = wide ? Math.ceil(n / 2) : n;
  if (n <= 1) return [790, 245];
  const t = ((i + 0.5) * Math.PI * 2) / n - Math.PI * 0.5;
  if (!wide) return [460 + 317 * Math.cos(t), 250 + 177 * Math.sin(t)];
  const a = i < den ? i : i - den,
    d = i < den ? den : n - den;
  return [i < den ? 735 : 185, 48 + (a * 406) / Math.max(d - 1, 1)];
};
const shorten = (s, max) => (s.length > max ? s.slice(0, max - 1) + '…' : s);
function graphNode(item, pt, central = false) {
  const [color, sym] = kindStyle[item.kind],
    r = central ? 39 : 23;
  const label = item.name,
    short = shorten(label, smallNet() ? (central ? 22 : 16) : central ? 33 : 23),
    width = Math.max(48, short.length * 8.1 + 14);
  return `<g class="node ${central ? 'hub' : ''}" transform="translate(${pt[0]} ${pt[1]})" style="color:${color}" role="button" tabindex="0" aria-label="${esc(item.kind + ' ' + item.name)}" ${hint(item.name + ' · ' + item.kind + '\n' + item.ids.size + ' associated reports')} ${act(central ? 'node-reports' : 'node', item.id)}>
 <circle r="${r + 8}" fill="currentColor" fill-opacity=".08" stroke="currentColor" stroke-opacity=".18"/>
 <circle r="${r}" stroke="currentColor" stroke-width="${central ? 2.5 : 1.6}" fill="#101e31"/>
 <circle r="${r - 1}" fill="currentColor" fill-opacity=".09"/>
 <use href="assets/icons.svg#${sym}" x="${central ? -15 : -10}" y="${central ? -15 : -10}" width="${central ? 30 : 20}" height="${central ? 30 : 20}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/>
 <rect x="${-width / 2}" y="${r + 6}" width="${width}" height="22" rx="5" fill="#0a1321" fill-opacity=".94"/>
 <text x="0" y="${r + 22}" font-weight="${central ? 700 : 550}" text-anchor="middle" fill="#eff7ff" font-size="14">${esc(short)}</text></g>`;
}
function graphDraw() {
  const { focus, linked } = graphModel;
  const nn = linked.length,
    center = [460, 250],
    radius = Math.min(smallNet() ? 8 : 14, nn);
  const shown = linked.slice(0, radius),
    points = shown.map((item, i) => graphPoint(item, i, radius));
  return `<svg class="network" viewBox="${smallNet() ? '245 0 430 520' : '0 0 920 520'}" role="group" aria-label="Interactive neighbourhood of ${esc(focus.name)}">
 <g id="net-stage" transform="translate(0 0) scale(1)">
 <g class="orbits" fill="none" stroke="#2b465c" opacity=".45" stroke-dasharray="3 7"><ellipse cx="460" cy="250" rx="210" ry="114"/><ellipse cx="460" cy="250" rx="317" ry="177"/></g>
 ${shown
   .map((item, i) => {
     const pt = points[i],
       link = item.links[0],
       title = item.links.map((e) => e.from + ' · ' + e.link + ' · ' + e.to).join('\n'),
       kind = link.kind;
     const text =
       link.kind === 'Country'
         ? 'reported in'
         : link.kind === 'Method'
           ? 'method'
           : link.kind === 'Sector'
             ? 'sector'
             : item.links.length > 1
               ? item.links.length + ' links'
               : shorten(link.link, 22);
     const x = 460 + (pt[0] - 460) * 0.54,
       y = 250 + (pt[1] - 250) * 0.54;
     return `<g class="edge" ${act('record', link.index)} ${hint(title)}>
   <line x1="460" y1="250" x2="${pt[0]}" y2="${pt[1]}" stroke="${kindStyle[kind][0]}" stroke-opacity=".63" stroke-width="1.6" stroke-dasharray="${['Country', 'Sector', 'Method'].includes(kind) ? '5 4' : 'none'}"/>
   ${nn <= 8 && !smallNet() ? `<text text-anchor="middle" x="${x}" y="${y}" font-size="12" fill="#b4c5d9" stroke="#0b1421" stroke-width="5" paint-order="stroke">${esc(text)}</text>` : ''}</g>`;
   })
   .join('')}
 ${shown.map((n, i) => graphNode(n, points[i])).join('') + graphNode(focus, center, true)}</g>
 </svg>`;
}
function knowledge() {
  if (!rep.hits.length) return panel('network', empty());
  graphModel = model();
  const { focus, linked, list } = graphModel;
  const choices = list.map((n) => [n.id, n.name + ' · ' + n.kind]).sort((a, b) => a[1].localeCompare(b[1]));
  const extra =
    btn('sub', 'Supply chain', 'workflow', 'supply') +
    ib(
      'expand',
      expanded ? 'minimize-2' : 'maximize-2',
      expanded ? 'Collapse graph' : 'Expand graph',
      'network',
    );
  const toggles = ['Country', 'Sector', 'Method']
    .map(
      (k) =>
        `<button class="chip" ${act('kind', k)} aria-pressed="${graphKinds.has(k)}">${icon(graphKinds.has(k) ? 'check-square' : 'square', 15)}${k}</button>`,
    )
    .join('');
  graphState.x = 0;
  graphState.y = 0;
  graphState.z = 1;
  return panel(
    'network',
    sectionHead('network', 'Knowledge graph', 'network', extra, false) +
      `<div class="graph-controls">${select('node', 'Focus entity', choices, focus.id, 'scan-search')}<div>${toggles}</div></div>
 <div class="net-grid"><div class="net-view">${graphDraw()}
 <div class="map-controls">${ib('netzoom', 'plus', 'Zoom in', 'in') + ib('netzoom', 'minus', 'Zoom out', 'out') + ib('netzoom', 'scan', 'Reset view', 'reset')}</div></div>
 <aside class="relations"><small>${esc(focus.kind)}</small><h3>${esc(focus.name)}</h3>
 <button class="text" ${act('node-reports', focus.id)}>${focus.ids.size} associated report${focus.ids.size === 1 ? '' : 's'} ${icon('list', 15)}</button>
 ${focus.id.startsWith('entity:') && filters.q && filters.q !== focus.name ? btn('pivot', 'Search this entity', 'search', focus.name, 'text') : ''}<div class="rel-list">${focus.edges
   .map((e) => {
     const other = e.a === focus ? e.b : e.a;
     return `<div class="rel"><button ${act('node', other.id)}><b style="color:${kindStyle[other.kind][0]}">${esc(other.name)}</b><span>${esc(e.link)}</span></button><button class="rel-date" ${act('record', e.index)}>${fmt(dateOf(rows[e.index]))} ${icon('file-text', 14)}</button></div>`;
   })
   .join('')}</div></aside></div>
 <div class="map-legend graph-legend">${Object.entries(kindStyle)
   .filter(([k]) => list.some((n) => n.kind === k))
   .map(([k, [c]]) => `<span class="key" style="--tone:${c}"><i></i>${k}</span>`)
   .join('')}</div>
 <p class="explain">Select a node to explore its connections or a date to see the source. Drag to move, pinch or use the controls to zoom. ${linked.length > (smallNet() ? 8 : 14) ? 'Showing ' + (smallNet() ? 8 : 14) + ' of ' + linked.length + ' connections. All are listed alongside the graph.' : ''} Shared entities do not imply shared compromise.</p>`,
  );
}
function changeZoom(net, cmd, x, y) {
  const s = net ? graphState : mapState,
    stage = $(net ? '#net-stage' : '#map-stage');
  if (!stage) return;
  const W = net ? 920 : 1000,
    H = net ? 520 : 410,
    old = s.z;
  const z =
    cmd === 'reset'
      ? 1
      : Math.max(
          net ? 0.55 : 1,
          Math.min(5, old * (typeof cmd === 'number' ? cmd : cmd === 'in' ? 1.33 : 1 / 1.33)),
        );
  s.x = cmd === 'reset' ? 0 : (x ?? W / 2) - (((x ?? W / 2) - s.x) * z) / old;
  s.y = cmd === 'reset' ? 0 : (y ?? H / 2) - (((y ?? H / 2) - s.y) * z) / old;
  s.z = z;
  updateStage(s, net, stage);
}
function updateStage(s, net, stage) {
  const W = net ? 920 : 1000,
    H = net ? 520 : 410,
    slack = net ? 0.5 : 0;
  s.x = Math.max(Math.min(0, 1 - s.z) * W - W * slack, Math.min(W * slack, s.x));
  s.y = Math.max(Math.min(0, 1 - s.z) * H - H * slack, Math.min(H * slack, s.y));
  stage.setAttribute('transform', `translate(${s.x} ${s.y}) scale(${s.z})`);
}
let blockClick = false;
function bindGestures() {
  for (const svg of $$('.world,.network')) {
    const net = svg.classList.contains('network'),
      s = net ? graphState : mapState,
      stage = svg.querySelector(net ? '#net-stage' : '#map-stage');
    const point = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const touch = new Map();
    let origin = null,
      dragNode = null,
      nodeBase,
      drag = false;
    function distance() {
      let [a, b] = [...touch.values()];
      return Math.hypot(a.x - b.x, a.y - b.y) || 1;
    }
    svg.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      blockClick = false;
      let p = point(e);
      touch.set(e.pointerId, p);
      origin = p;
      drag = false;
      dragNode = net ? e.target.closest('.node') : null;
      if (dragNode) {
        let m = dragNode.transform.baseVal.getItem(0).matrix;
        nodeBase = [m.e, m.f];
      }
    });
    svg.addEventListener('pointermove', (e) => {
      if (!touch.has(e.pointerId)) return;
      const p = point(e),
        prior = touch.get(e.pointerId),
        multi = touch.size > 1,
        last = multi ? distance() : 0;
      touch.set(e.pointerId, p);
      if (multi) {
        drag = true;
        changeZoom(net, distance() / last, p.x, p.y);
        return;
      }
      if (!drag && Math.hypot(p.x - origin.x, p.y - origin.y) < 5) return;
      drag = true;
      hideTip();
      svg.setPointerCapture(e.pointerId);
      if (dragNode) {
        let x = nodeBase[0] + (p.x - origin.x) / s.z,
          y = nodeBase[1] + (p.y - origin.y) / s.z;
        dragNode.setAttribute('transform', `translate(${x} ${y})`);
        const hub = dragNode.classList.contains('hub'),
          i = [...svg.querySelectorAll('.node')].indexOf(dragNode);
        [...svg.querySelectorAll('.edge')].forEach((edge, k) => {
          if (hub || i === k) {
            const line = edge.querySelector('line'),
              text = edge.querySelector('text');
            line.setAttribute(hub ? 'x1' : 'x2', x);
            line.setAttribute(hub ? 'y1' : 'y2', y);
            if (text) {
              text.setAttribute('x', (+line.getAttribute('x1') + +line.getAttribute('x2')) / 2);
              text.setAttribute('y', (+line.getAttribute('y1') + +line.getAttribute('y2')) / 2);
            }
          }
        });
      } else {
        s.x += p.x - prior.x;
        s.y += p.y - prior.y;
        updateStage(s, net, stage);
      }
    });
    function release(e) {
      if (!touch.has(e.pointerId)) return;
      touch.delete(e.pointerId);
      if (drag) {
        blockClick = true;
        setTimeout(() => (blockClick = false), 200);
      }
      dragNode = null;
    }
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((event) =>
      svg.addEventListener(event, release),
    );
    svg.addEventListener('pointerleave', (e) => {
      if (!svg.hasPointerCapture(e.pointerId)) release(e);
    });
    svg.addEventListener(
      'wheel',
      (e) => {
        if (!net && !e.ctrlKey && !expanded) return;
        e.preventDefault();
        const p = point(e);
        changeZoom(net, e.deltaY < 0 ? 'in' : 'out', p.x, p.y);
      },
      { passive: false },
    );
  }
}
