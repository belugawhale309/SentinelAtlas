"""Send new headlines to the optional ALERT_WEBHOOK_URL. The address is never printed."""
import json
import os
import sys
import urllib.request

from live import payload

items, url = json.load(open(sys.argv[1])), os.environ.get('ALERT_WEBHOOK_URL', '').strip()
if items and url:
    try:
        if not url.startswith('https://'):
            raise ValueError
        body = json.dumps(payload(items, url, os.environ.get('LIVE_PAGE', ''))).encode()
        headers = {'Content-Type': 'application/json', 'User-Agent': 'SentinelAtlas-live/1.0'}
        urllib.request.urlopen(urllib.request.Request(url, body, headers), timeout=20).close()
        print('Webhook alert sent')
    except Exception as error:  # The GitHub issue is the primary alert, so do not repeat it.
        print(f'::warning::Webhook alert failed ({type(error).__name__})')
