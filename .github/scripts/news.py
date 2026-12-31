# Headlines from Odense Kommune's own feed -> data/news.json: title, link, date. Nothing else is kept.
import datetime, email.utils, json, sys, urllib.request, xml.etree.ElementTree as ET
from urllib.parse import urlparse
r = urllib.request.Request('https://www.odense.dk/feed', headers={'User-Agent': 'gartnerbyen-news/1.0', 'Accept': 'application/rss+xml, application/xml, text/xml'})
raw = urllib.request.urlopen(r, timeout=30).read(3_000_000)
if b'<!DOCTYPE' in raw[:2000] or b'<!ENTITY' in raw: sys.exit('unexpected document')
out = []
for e in ET.fromstring(raw).iter():
    if e.tag.split('}')[-1] not in ('item', 'entry'): continue
    g = {c.tag.split('}')[-1]: c for c in e}
    title = ' '.join((g['title'].text or '').split()) if 'title' in g else ''
    link = (g['link'].text or g['link'].get('href') or '').strip() if 'link' in g else ''
    d = next((g[k].text for k in ('pubDate', 'published', 'updated', 'date') if k in g and g[k].text), '')
    try: t = email.utils.parsedate_to_datetime(d)
    except Exception:
        try: t = datetime.datetime.fromisoformat(d.replace('Z', '+00:00'))
        except Exception: continue
    if t.tzinfo is None: t = t.replace(tzinfo=datetime.timezone.utc)
    u = urlparse(link)
    if title and u.scheme == 'https' and u.netloc == 'www.odense.dk': out.append([title[:140], link, t.astimezone(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%MZ')])
out.sort(key=lambda x: x[2], reverse=True)
if not out: sys.exit('no items')
json.dump(out[:5], open('data/news.json', 'w'), ensure_ascii=False, indent=0)
print(len(out), 'items, newest', out[0][2])
