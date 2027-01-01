# The weather over Odense for today and tomorrow, hour by hour, in Danish time -> sky.json. Open-Meteo.com, CC BY 4.0. If it fails, no file is written and the page shows a plain sky.
# h: cloud cover in percent. w: [weather code, temperature, snow on the ground in metres]
import datetime, json, sys, urllib.request
U = 'https://api.open-meteo.com/v1/forecast?latitude=55.4&longitude=10.36&timezone=Europe%2FCopenhagen&hourly=cloud_cover,weather_code,temperature_2m,snow_depth&forecast_days=2'
def pack(d, now):
    H = d['hourly']; n = lambda x: isinstance(x, (int, float)); h, w = {}, {}
    for t, c, k, a, s in zip(H['time'], H['cloud_cover'], H['weather_code'], H['temperature_2m'], H['snow_depth']):
        if n(c): h[t[:13]] = int(c)
        if n(k) and n(a): w[t[:13]] = [int(k), a, s if n(s) else 0]
    if len(h) < 24: raise ValueError('too few hours')
    return {'t': now.strftime('%Y-%m-%dT%H:%MZ'), 'h': h, 'w': w}
if __name__ == '__main__':
    try: o = pack(json.load(urllib.request.urlopen(urllib.request.Request(U, headers={'User-Agent': 'gartnerbyen-sky/1.0'}), timeout=30)), datetime.datetime.now(datetime.timezone.utc))
    except Exception as e: sys.exit(print('sky left out:', e))
    json.dump(o, open('sky.json', 'w')); print(len(o['h']), 'hours')
