'use strict';
// Renders the small Markdown subset used by defence-guide.md. All text is escaped first.
let guideText = '',
  guideError = false;
const guideInline = (s) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
function renderGuide(text) {
  const lines = text.split('\n'),
    out = [],
    cells = (l) => l.slice(1, -1).split(' | ').map((c) => guideInline(c.trim()));
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    let m;
    if (!line.trim()) i++;
    else if (line.startsWith('```')) {
      const code = [];
      for (i++; i < lines.length && !lines[i].startsWith('```'); i++) code.push(lines[i]);
      i++;
      out.push(`<pre tabindex="0">${esc(code.join('\n'))}</pre>`);
    } else if ((m = /^(#{1,3}) (.+)/.exec(line))) {
      // The tab supplies the page title.
      if (m[1].length > 1) out.push(`<h${m[1].length}>${guideInline(m[2])}</h${m[1].length}>`);
      i++;
    } else if (line.startsWith('|')) {
      const head = cells(line),
        body = [];
      for (i += 2; i < lines.length && lines[i].startsWith('|'); i++) body.push(cells(lines[i]));
      out.push(
        `<div class="table-wrap" tabindex="0"><table><thead><tr>${head.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`,
      );
    } else if ((m = /^(-|\d+\.) /.exec(line))) {
      const tag = m[1] === '-' ? 'ul' : 'ol',
        mark = tag === 'ul' ? /^- / : /^\d+\. /,
        items = [];
      for (; i < lines.length && mark.test(lines[i]); i++) items.push(guideInline(lines[i].replace(mark, '')));
      out.push(`<${tag}>${items.map((x) => `<li>${x}</li>`).join('')}</${tag}>`);
    } else {
      out.push(`<p>${guideInline(line)}</p>`);
      i++;
    }
  }
  return out.join('\n');
}
const defendHead = () =>
  `<div class="page-heading"><div class="title-group"><h1>${titles.defend}</h1></div><div class="actions"><a class="btn outline" href="defence-guide.md" download>${icon('download', 16)} Download</a></div></div>`;
function defend() {
  if (guideText) return panel('defend', `<article class="guide">${renderGuide(guideText)}</article>`);
  if (!guideError) loadGuide();
  return panel(
    'defend',
    guideError
      ? empty('Guide unavailable', 'Check your connection and try again.', 'guide-retry', 'Try again')
      : '<div class="loading" role="status">Loading the guide…</div>',
  );
}
async function loadGuide() {
  try {
    const res = await fetch('defence-guide.md');
    if (!res.ok) throw Error('HTTP ' + res.status);
    guideText = await res.text();
  } catch (e) {
    console.warn('Guide:', e.message);
    guideError = true;
  }
  if (view === 'defend') render(false);
}
