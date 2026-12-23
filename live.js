'use strict';
// Unverified headlines. Kept apart from the reviewed reports and their Rust engine.
const LIVE_URL = 'https://raw.githubusercontent.com/belugawhale309/SentinelAtlas/live/live.json';
const liveRegions = [
  'United Kingdom',
  'Europe',
  'Asia-Pacific',
  'Africa',
  'Latin America',
  'Middle East',
  'North America',
  'Multiple',
  'Unspecified',
];
let liveData = null,
  liveError = false,
  liveRegion = '';
const liveTime = (s) =>
  new Date(s).toLocaleString('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }) + ' UTC';

function liveHead() {
  return `<div class="page-heading"><div class="title-group"><h1>${titles.live}</h1></div><div class="actions">${btn('live-refresh', 'Refresh', 'rotate-ccw')}</div></div>
 <p class="live-note"><b>Unverified.</b> Collected automatically from public feeds. A headline can be wrong, duplicated or only suspect AI use. These items are not in the map, counts or analytics.</p>`;
}
function liveFeed() {
  if (!liveData)
    return panel(
      'live',
      liveError
        ? empty('Live feed unavailable', 'The reviewed reports still work.', 'live-refresh', 'Try again')
        : '<div class="loading">Loading live headlines…</div>',
    );
  const down = liveData.sources.filter((s) => !s.ok).map((s) => s.name),
    late = Date.now() - new Date(liveData.checked) > 2 * 3600000,
    items = liveData.items.filter((x) => !liveRegion || x.region === liveRegion),
    count = (r) => liveData.items.filter((x) => x.region === r).length;
  return `<div class="facts"><span>Last recorded check <b>${liveTime(liveData.checked)}</b></span><span><b>${liveData.sources.length - down.length}</b> of ${liveData.sources.length} feeds responding</span><span>Last 7 days</span></div>
 ${late || liveError ? `<p class="live-note warn" role="status">${liveError ? 'The latest refresh failed.' : 'Collection is delayed.'} Newer headlines may be missing.</p>` : ''}
 ${down.length ? `<p class="live-note">Not responding: ${esc(down.join(', '))}</p>` : ''}
 <div class="live-regions" role="group" aria-label="Region named in the headline">${[['', `All (${liveData.items.length})`], ...liveRegions.filter(count).map((r) => [r, `${r} (${count(r)})`])]
   .map(([v, n]) => `<button class="chip" ${act('live-region', v)} aria-pressed="${v === liveRegion}">${esc(n)}</button>`)
   .join('')}</div>
 ${panel(
   'live',
   items.length
     ? `<ul class="live-list">${items
         .map(
           (x) =>
             `<li><a target="_blank" rel="noopener noreferrer" href="${esc(x.url)}">${esc(x.title)} ${icon('external-link', 14)}</a><small>${esc(x.source)} · ${esc(x.country === 'Unspecified' ? 'No place in headline' : x.country === 'Multiple' ? 'Several places named' : x.country)} · ${x.source.startsWith('AI hacking') ? fmt(x.published.slice(0, 10)) : liveTime(x.published)}</small></li>`,
         )
         .join('')}</ul>`
     : empty('No headlines for this region', 'Other regions may have recent items.', 'live-region', 'Show all'),
 )}<p class="live-note">Regions come from place names in headlines, so they are incomplete. Includes headlines from Frank Ully’s <a href="https://www.ully.com/en/ai-hacking-incidents/" target="_blank" rel="noopener noreferrer">AI hacking incidents timeline</a> (CC BY 4.0).</p>`;
}
async function loadLive() {
  try {
    const res = await fetch(LIVE_URL, { cache: 'no-cache' });
    if (!res.ok) throw Error('HTTP ' + res.status);
    const data = await res.json();
    if (!Array.isArray(data.items) || !Array.isArray(data.sources) || isNaN(new Date(data.checked)))
      throw Error('Unexpected format');
    data.items = data.items.filter((x) => /^https:\/\//.test(x.url));
    liveData = data;
    liveError = false;
  } catch (e) {
    console.warn('Live feed:', e.message);
    liveError = true;
  }
  if (view === 'live' && !dialog.open) render(false);
}
function startLive() {
  loadLive();
  setInterval(() => document.hidden || loadLive(), 120000);
}
