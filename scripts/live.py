"""Collect unverified headlines about AI-enabled attacks. Standard library only.

This feed never changes dist/incidents.json. It finds leads for human review.
"""
import argparse
import datetime as dt
import hashlib
import html
import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

DAYS, LIMIT, MAX_BYTES = 7, 300, 8 * 1024 * 1024
UTC = dt.timezone.utc
FEEDS = {
    'AI hacking incidents (Frank Ully)': 'https://www.ully.com/en/ai-hacking-incidents/feed.xml',
    'The Record': 'https://therecord.media/feed',
    'The Hacker News': 'https://feeds.feedburner.com/TheHackersNews',
    'Help Net Security': 'https://www.helpnetsecurity.com/feed/',
    'Security Affairs': 'https://securityaffairs.com/feed',
    'The Register': 'https://www.theregister.com/security/headlines.atom',
    'Securelist': 'https://securelist.com/feed/',
    'DataBreaches.net': 'https://www.databreaches.net/feed/',
    'NCSC UK': 'https://www.ncsc.gov.uk/api/1/services/v1/all-rss-feed.xml',
    'CERT-FR': 'https://www.cert.ssi.gouv.fr/feed/',
    'JPCERT/CC': 'https://blogs.jpcert.or.jp/en/atom.xml',
    'TechCentral': 'https://techcentral.co.za/feed/',
    'CIO Africa': 'https://cioafrica.co/feed/',
    'CiberLATAM': 'https://ciberlatam.com/rss.xml',
}
TRACKER = 'AI hacking incidents (Frank Ully)'
# Upper-case abbreviations stay case-sensitive so words such as "maintenance" never match.
AI = re.compile(
    r"\b(?:AI|A\.I\.|IA|LLMs?|ARTEX|Artex)\b|(?i:artificial intelligence|inteligencia artificial"
    r"|inteligência artificial|intelligence artificielle|deepfakes?|agentic|cyberstrikeai|chatgpt"
    r"|language model|voice clon|AI-(?:powered|driven|enabled|assisted|generated))")
ATTACK = re.compile(
    r"(?i)\b(?:cyber-?\s?attacks?|attack(?:s|ed|ers?)?|breach(?:es|ed)?|hack(?:s|ed|ers?|ing)?|stole|stolen"
    r"|steals?|ransomware|malware|extort\w*|intrusions?|phishing|scams?|fraud|compromis\w+|exploit\w*"
    r"|break into|ciberataques?|hackeo|hackers?|brecha|robo de datos|vazamento|invas[aã]o|cyberattaques?"
    r"|piratage|fuite de données)\b")
NOISE = re.compile(r"(?i)\b(?:how to|defending against|webinar|podcast|guide|best practices|sponsored|review:|opinion|survey|week in review|newsletter)\b")
REGIONS = {
    'United Kingdom': 'United Kingdom=UK|U\\.K\\.|British|Britain|England|Scotland|Wales',
    'Europe': 'France=French|Français\\w*;Germany=German|Deutschland;Spain=Spanish|España;Italy=Italian;Netherlands=Dutch;'
              'Belgium=Belgian|European Commission;Switzerland=Swiss;Austria=Austrian;Poland=Polish;Portugal=Portuguese;Ukraine=Ukrainian;'
              'Sweden=Swedish;Norway=Norwegian;Denmark=Danish;Finland=Finnish;Ireland=Irish;Czech Republic=Czech|Czechia;'
              'Greece=Greek|Rhodes;Croatia=Croatian;Slovakia=Slovak;Slovenia=;Serbia=Serbian;Bulgaria=Bulgarian;Romania=Romanian;Hungary=Hungarian;Estonia=Estonian;Latvia=Latvian;Lithuania=Lithuanian;Moldova=;Russia=Russian',
    'Asia-Pacific': 'Japan=Japanese;South Korea=South Korean|Korean;Taiwan=Taiwanese;China=Chinese;India=Indian;Singapore=;Malaysia=Malaysian;'
                    'Indonesia=Indonesian;Thailand=Thai;Vietnam=Vietnamese;Philippines=Philippine|Filipino;Hong Kong=;Bangladesh=;'
                    'Pakistan=Pakistani;Sri Lanka=;Nepal=;Australia=Australian;New Zealand=;Kazakhstan=;Uzbekistan=',
    'Africa': 'South Africa=South African;Kenya=Kenyan;Nigeria=Nigerian;Ghana=Ghanaian;Egypt=Egyptian;Ethiopia=Ethiopian;Morocco=Moroccan;'
              'Tanzania=;Uganda=;Rwanda=;Senegal=;Tunisia=;Algeria=;Zimbabwe=;Zambia=',
    'Latin America': 'Mexico=México|Mexican;Brazil=Brasil|Brazilian;Argentina=Argentine;Colombia=Colombian;Chile=Chilean;Peru=Perú;'
                     'Ecuador=;Uruguay=;Paraguay=;Bolivia=;Venezuela=;Guatemala=;Costa Rica=;Panama=Panamá;Dominican Republic=;Belize=;Cuba=;Nicaragua=;El Salvador=;Honduras=',
    'Middle East': 'Israel=Israeli;United Arab Emirates=UAE|Emirati;Saudi Arabia=Saudi;Turkey=Turkish|Türkiye;Qatar=;Kuwait=;Jordan=;Iran=Iranian',
    'North America': 'United States=US|U\\.S\\.|USA|American;Canada=Canadian',
}
PLACES = [(name, region, re.compile(r'(?<!\w)(?:' + '|'.join(filter(None, [re.escape(name), more])) + r')(?!\w)'))
          for region, text in REGIONS.items() for name, more in (p.split('=') for p in text.split(';'))]


def stamp(value):
    return value.astimezone(UTC).strftime('%Y-%m-%dT%H:%M:%SZ')


def clean(value, size):
    text = html.unescape(re.sub(r'<[^>]*>', ' ', html.unescape(value or '')))
    text = re.sub(r'<[^>]*>', ' ', text)
    return re.sub(r'[\s\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+', ' ', text).strip()[:size]


def link(value):
    parts = urlsplit((value or '').strip())
    if parts.scheme != 'https' or not parts.hostname or parts.username or len(value) > 1000:
        return ''
    query = [(k, v) for k, v in parse_qsl(parts.query) if not k.lower().startswith('utm_')]
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))


def when(value, now):
    try:
        found = parsedate_to_datetime(value)
    except (TypeError, ValueError):
        try:
            found = dt.datetime.fromisoformat((value or '').replace('Z', '+00:00'))
        except ValueError:
            return None
    return min(found if found.tzinfo else found.replace(tzinfo=UTC), now)


def parse(raw, source, now):
    if b'<!ENTITY' in raw.replace(b'\0', b''):
        raise ValueError('Feed declares XML entities')
    out = []
    for node in ET.fromstring(raw).iter():
        if node.tag.rsplit('}', 1)[-1] not in ('item', 'entry'):
            continue
        field = {}
        for child in node:
            key = child.tag.rsplit('}', 1)[-1]
            if key == 'link' and child.get('rel', 'alternate') != 'alternate':
                continue
            field.setdefault(key, child.text or child.get('href') or '')
        title, body = clean(field.get('title'), 240), clean(field.get('description') or field.get('summary'), 1500)
        url = link(field.get('link'))
        date = when(field.get('pubDate') or field.get('published') or field.get('date') or field.get('updated'), now)
        if not (title and url and date) or now - date > dt.timedelta(days=DAYS):
            continue
        tracked, text = source == TRACKER, title + ' ' + body
        if not tracked and not (AI.search(text) and ATTACK.search(title)):
            continue
        places = [p for p in PLACES if p[2].search(title)]
        regions = {p[1] for p in places}
        out.append({
            'id': hashlib.sha256(re.sub(r'\W+', '', title.casefold()).encode()).hexdigest()[:16],
            'title': title, 'url': url, 'source': source, 'published': stamp(date), 'seen': stamp(now),
            'country': places[0][0] if len(places) == 1 else 'Multiple' if places else 'Unspecified',
            'region': regions.pop() if len(regions) == 1 else 'Multiple' if regions else 'Unspecified',
            'priority': bool(tracked or (AI.search(title) and ATTACK.search(title) and not NOISE.search(title))),
        })
    return out


def merge(previous, found, now):
    """Return retained items and the ones not present in the previous run."""
    known = {x['id']: x for x in previous}
    urls = {x['url'] for x in previous}
    for item in found:
        if item['id'] not in known and item['url'] not in urls:
            known[item['id']] = item
            urls.add(item['url'])
    oldest, before = stamp(now - dt.timedelta(days=DAYS)), {x['id'] for x in previous}
    items = sorted((x for x in known.values() if x['published'] >= oldest),
                   key=lambda x: (x['published'], x['seen'], x['id']), reverse=True)[:LIMIT]
    return items, [x for x in items if x['id'] not in before]


def markdown(items, limit=25):
    def safe(text):
        text = html.escape(text, quote=False).replace('@', '@\u200b').replace('#', '#\u200b')
        return re.sub(r'([\\`*_\[\]()|~])', r'\\\1', text)

    lines = ['**Unverified headlines.** Open each source before acting.', '']
    for x in items[:limit]:
        url = x['url'].replace('(', '%28').replace(')', '%29').replace('<', '%3C').replace('>', '%3E')
        lines.append(f"- [{safe(x['title'])}](<{url}>) ({safe(x['source'])}, {x['country']}, {x['published'][:10]})")
    if len(items) > limit:
        lines.append(f'- and {len(items) - limit} more in the Live tab')
    return '\n'.join(lines) + '\n'


def payload(items, url, page):
    """Build a Slack, Discord or generic JSON message without active mentions."""
    lines = [f'{len(items)} new unverified AI attack headline(s). Open each source before acting. {page}']
    lines += [f"• {x['title']} ({x['source']}, {x['country']}) {x['url']}" for x in items[:10]]
    host = urlsplit(url).hostname or ''
    if host in ('discord.com', 'discordapp.com'):
        text = ''
        for line in lines:
            if len(text) + len(line) < 1900:
                text += line + '\n'
        return {'content': text, 'allowed_mentions': {'parse': []}}
    text = '\n'.join(lines)
    return {'text': text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')}


def sample(now):
    """A clearly labelled item that checks alert delivery without reading any feed."""
    return {'title': 'TEST ONLY. No attack has been reported and no action is needed.',
            'url': 'https://belugawhale309.github.io/SentinelAtlas/', 'source': 'Sentinel Atlas alert test',
            'published': stamp(now), 'country': 'Unspecified'}


def save_alert(path, items):
    path.write_text(markdown(items) if items else '')
    path.with_suffix('.json').write_text(json.dumps(items))


def collect(now):
    def read(pair):
        name, url = pair
        try:
            request = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (compatible; SentinelAtlas-live/1.0)'})
            with urllib.request.urlopen(request, timeout=20) as response:
                raw = response.read(MAX_BYTES + 1)
            if len(raw) > MAX_BYTES:
                raise ValueError('Feed is too large')
            return name, parse(raw, name, now), ''
        except Exception as error:  # One broken publisher must not stop the others.
            return name, [], f'{type(error).__name__}: {error}'[:160]

    with ThreadPoolExecutor(len(FEEDS)) as pool:
        return list(pool.map(read, FEEDS.items()))


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--previous', type=Path)
    args.add_argument('--output', type=Path)
    args.add_argument('--test', action='store_true', help='write a test alert and stop')
    args.add_argument('--alert', type=Path, required=True)
    parser, args = args, args.parse_args()
    now = dt.datetime.now(UTC).replace(microsecond=0)
    if args.test:
        save_alert(args.alert, [sample(now)])
        return
    if not args.output:
        parser.error('--output is required')
    results = collect(now)
    for name, items, error in results:
        print(f'{name}: {error or str(len(items)) + " matching"}')
    if all(error for _, _, error in results):
        raise SystemExit('Every feed failed. Keeping the previous data.')
    seeded = bool(args.previous and args.previous.is_file() and args.previous.stat().st_size)
    old = json.loads(args.previous.read_text()) if seeded else {'items': []}
    items, fresh = merge(old['items'], [x for _, found, _ in results for x in found], now)
    # The first run covers one day, so a new install does not alert on a week of history.
    day = stamp(now - dt.timedelta(days=1))[:10]
    urgent = [x for x in fresh if x['priority'] and (seeded or x['published'][:10] >= day)]
    save_alert(args.alert, urgent)
    sources = [{'name': name, 'ok': not error} for name, _, error in results]
    # Save on a change, or every 30 minutes so readers can tell that checks still run.
    due = old.get('checked', '') <= stamp(now - dt.timedelta(minutes=29))
    if due or items != old['items'] or sources != old.get('sources'):
        data = {'checked': stamp(now), 'items': items, 'sources': sources}
        args.output.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n')
    print(f'{len(items)} retained, {len(fresh)} new, {len(urgent)} for alert')


if __name__ == '__main__':
    main()
