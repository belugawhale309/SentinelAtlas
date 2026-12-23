"""Offline tests for the unverified live feed. Feed text here is fictional test input."""
import datetime as dt
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import live  # noqa: E402

NOW = dt.datetime(2026, 12, 23, 12, tzinfo=dt.timezone.utc)


def rss(*items):
    body = ''.join(
        f'<item><title>{t}</title><link>{u}</link><description>{d}</description>'
        f'<pubDate>{p}</pubDate></item>' for t, u, d, p in items)
    return f'<rss><channel>{body}</channel></rss>'.encode()


RECENT = 'Wed, 23 Dec 2026 10:00:00 GMT'


class LiveFeed(unittest.TestCase):
    def one(self, title, desc='', url='https://example.com/a', when=RECENT):
        found = live.parse(rss((title, url, desc, when)), 'Test', NOW)
        return found[0] if found else None

    def test_needs_both_ai_and_attack_terms(self):
        self.assertTrue(self.one('Hackers used AI agents to breach a bank'))
        self.assertIsNone(self.one('Ransomware hits hospital'))
        self.assertIsNone(self.one('New AI model released'))
        self.assertIsNone(self.one('Hackers said nothing', 'Paid maintenance detail'))

    def test_multilingual_and_region(self):
        x = self.one('Ciberataque con inteligencia artificial afecta a banco en México')
        self.assertEqual((x['country'], x['region']), ('Mexico', 'Latin America'))
        x = self.one('AI-powered cyberattack hits UK council')
        self.assertEqual((x['country'], x['region']), ('United Kingdom', 'United Kingdom'))
        self.assertEqual(self.one('AI hackers breach firms')['region'], 'Unspecified')
        self.assertEqual(self.one('AI attack hits firms in Kenya and Japan')['country'], 'Multiple')

    def test_priority_requires_both_terms_in_the_headline(self):
        self.assertTrue(self.one('AI agents breach a telecom provider')['priority'])
        self.assertFalse(self.one('Telecom provider breach confirmed', 'AI tools were used')['priority'])
        self.assertFalse(self.one('How to stop AI attacks: a webinar on breaches')['priority'])

    def test_rejects_unsafe_links_old_items_and_entities(self):
        self.assertIsNone(self.one('AI breach', url='javascript:alert(1)'))
        self.assertIsNone(self.one('AI breach', when='Tue, 01 Dec 2026 10:00:00 GMT'))
        with self.assertRaises(ValueError):
            live.parse(b'<!DOCTYPE x [<!ENTITY a "b">]><rss/>', 'Test', NOW)

    def test_merge_dedupes_and_reports_only_new(self):
        a = live.parse(rss(('AI agents breach bank', 'https://a.example/1?utm_source=x', '', RECENT)), 'A', NOW)
        b = live.parse(rss(('AI agents breach bank!', 'https://b.example/2', '', RECENT)), 'B', NOW)
        items, fresh = live.merge([], a + b, NOW)
        self.assertEqual((len(items), len(fresh)), (1, 1))
        items, fresh = live.merge(items, a + b, NOW + dt.timedelta(minutes=5))
        self.assertEqual((len(items), len(fresh)), (1, 0))
        items, _ = live.merge(items, [], NOW + dt.timedelta(days=live.DAYS + 1))
        self.assertEqual(items, [])

    def test_body_places_are_not_presented_as_the_location(self):
        self.assertEqual(self.one('AI hackers breach firms', 'Researchers in Russia')['country'], 'Unspecified')

    def test_webhook_payloads(self):
        x = self.one('AI breach &lt;!channel&gt; @everyone')
        x['title'] = 'AI breach <!channel> @everyone'
        self.assertNotIn('<!channel>', live.payload([x], 'https://hooks.slack.com/x', '')['text'])
        sent = live.payload([x] * 40, 'https://discord.com/api/webhooks/x', '')
        self.assertEqual(sent['allowed_mentions'], {'parse': []})
        self.assertLess(len(sent['content']), 2000)

    def test_sample_alert_is_labelled(self):
        for text in (live.markdown([live.sample(NOW)]), live.payload([live.sample(NOW)], 'https://hooks.slack.com/x', '')['text']):
            self.assertIn('TEST ONLY', text)

    def test_alert_neutralises_markup_and_mentions(self):
        x = self.one('AI breach ](https://evil.example) @someone &lt;img src=x&gt;')
        text = live.markdown([x])
        self.assertNotIn('](https://evil', text)
        self.assertNotIn('@someone', text)
        self.assertNotIn('<img', text)
        self.assertIn('Unverified', text)


if __name__ == '__main__':
    unittest.main()
