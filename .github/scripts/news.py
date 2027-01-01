# Headlines -> news.json: title, link, date, and for DR "dk" or "world". Nothing else is kept, and the job keeps no old ones.
# Odense Kommune's feed, and DR's two feeds for use on other pages: the title as it is, the source named on the page, and a link. If DR's feed fails, the local news stands alone.
import datetime, email.utils, json, re, sys, urllib.request, xml.etree.ElementTree as ET
from urllib.parse import urlparse
# neighbours and children read along: no crime, accidents or war
GRIM = re.compile(r'drab|dræb|mord|ulykke|voldt|angreb|angrib|bombe|terror|eksplo|overgreb|misbrug|gidsel|missil|røveri|narko|krig|massak|våben|henrett|kniv|porno|\b(død|dør\b|omkom|lig\b|skud|skyd|vold|anhold|sigte|tiltal|fængs|politi|brand|druk|sex|hash|kokain|soldat|hær|styrt|dom\b|dømt|ofre|offer|begrav|krænk|stukket|såret)', re.I)
def feed(url, host):
    r = urllib.request.Request(url, headers={'User-Agent': 'gartnerbyen-news/1.0', 'Accept': 'application/rss+xml, application/xml, text/xml'})
    raw = urllib.request.urlopen(r, timeout=30).read(3_000_000)
    if b'<!DOCTYPE' in raw[:2000] or b'<!ENTITY' in raw: raise ValueError('unexpected document')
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
        if title and u.scheme == 'https' and u.netloc == host: out.append([title, link, t.astimezone(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%MZ')])
    return sorted(out, key=lambda x: x[2], reverse=True)
out = [[x[0][:140], *x[1:]] for x in feed('https://www.odense.dk/feed', 'www.odense.dk')[:5]]
if not out: sys.exit('no items')
seen = set()
for kind, name in (('dk', 'indland'), ('world', 'udland')):
    try: L = [x for x in feed('https://www.dr.dk/nyheder/service/feeds/'+name, 'www.dr.dk') if '/reels/' not in x[1] and len(x[0]) < 160 and not GRIM.search(x[0]) and x[1] not in seen][:3]
    except Exception as e: print(name, 'left out:', e); continue
    seen.update(x[1] for x in L); out += [x+[kind] for x in L]; print(name, len(L))
json.dump(out, open('news.json', 'w'), ensure_ascii=False, indent=0)
print(len(out), 'items, newest', out[0][2])
