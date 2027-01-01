# Electricity by the hour (Energi Data Service, Energinet) -> live.json.
# It has its own time "t". If the source fails, the last prices are kept with its old time, and the page hides it when it is too old.
import datetime, json, math, sys, urllib.parse, urllib.request
OLD = 'https://raw.githubusercontent.com/hoblitdk/gartnerbyen/news/live.json'
def get(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'gartnerbyen-live/1.0', 'Accept': 'application/json'}), timeout=40) as r: return json.loads(r.read(8_000_000))
def num(v): return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)
def power(d):
    # quarters -> the mean of each hour, øre per kWh without VAT, by UTC hour. An hour with fewer than 4 quarters is left out
    q = {}
    for r in d['records']:
        v = r.get('DayAheadPriceDKK')
        if r.get('PriceArea') == 'DK1' and num(v) and -20000 < v < 50000: q.setdefault(r['TimeUTC'][:13], {})[r['TimeUTC'][14:16]] = v/10
    h = {k: round(sum(v.values())/4, 1) for k, v in sorted(q.items()) if len(v) == 4}
    if len(h) < 12: raise ValueError('too few hours')
    return h
def main():
    now = datetime.datetime.now(datetime.timezone.utc); t = now.strftime('%Y-%m-%dT%H:%MZ')
    try: o = get(OLD)
    except Exception: o = {}
    if not isinstance(o, dict): o = {}
    a = (now-datetime.timedelta(hours=26)).strftime('%Y-%m-%dT%H:00'); z = (now+datetime.timedelta(hours=50)).strftime('%Y-%m-%dT%H:00')
    EL = 'https://api.energidataservice.dk/dataset/DayAheadPrices?'+urllib.parse.urlencode({'start': a, 'end': z, 'timezone': 'UTC', 'filter': '{"PriceArea":["DK1"]}', 'limit': 400, 'columns': 'TimeUTC,PriceArea,DayAheadPriceDKK'})
    good = 0
    for k, u, f in (('el', EL, power),):
        try:
            v = f(get(u))
            if not v: raise ValueError('nothing found')
            o[k] = {'t': t, 'v': v}; good += 1; print(k, len(v))
        except Exception as e: print(k, 'kept from before:', type(e).__name__, e)
    o = {k: o[k] for k in ('el',) if k in o}
    if o: json.dump(o, open('live.json', 'w'), ensure_ascii=False, separators=(',', ':'))
if __name__ == '__main__': main()
