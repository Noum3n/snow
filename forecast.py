"""Generate a daily snapshot. Leave the last good file untouched on failure."""
import json, time
from datetime import datetime
from pathlib import Path
from urllib.request import urlopen, Request
from urllib.error import HTTPError
from datetime import timedelta
from urllib.parse import urlencode
from zoneinfo import ZoneInfo
from math import isfinite

ROOT = Path(__file__).parent
PUBLIC = ROOT / 'public'
FIELDS = 'snowfall,snow_depth,temperature_2m,wind_speed_10m,wind_gusts_10m,visibility'
API = 'https://api.open-meteo.com/v1/forecast?'
EAWS = 'https://static.avalanche.report/eaws_bulletins/{d}/{d}-{c}.json'
COUNTRIES = ('PL', 'SK', 'CZ')

def save(path, data):
    tmp = path.with_suffix('.tmp')
    tmp.write_text(json.dumps(data, ensure_ascii=False))
    tmp.replace(path)

LIMIT_DAY, LIMIT_MONTH = 1500, 300000   # Open-Meteo free tier: 10 000 calls a day
CHUNK = 100
DIGITS = dict(snowfall=1, snow_depth=2, temperature_2m=1, wind_speed_10m=0, wind_gusts_10m=0, visibility=-2)

def reserve(path, day, count):
    usage = json.loads(path.read_text()) if path.exists() else {}
    used = usage.get(day, 0)
    total = sum(v for k,v in usage.items() if k.startswith(day[:7]))
    if used or count > LIMIT_DAY or total+count > LIMIT_MONTH:
        raise ValueError('Daily batch already attempted or limit reached')
    usage[day] = count
    save(path, usage)
    print('Locations today/month:',count,total+count)

def num(v, d):
    if not (isinstance(v,(float,int)) and isfinite(v)): return None
    v = round(v, d)
    return int(v) if d <= 0 else v

def snapshot(places, rows, now):
    """Shared time axis, rounded values. Up to 10% broken locations become empty rows."""
    if len(places) != len(rows):
        raise ValueError('Missing locations')
    time = rows[0]['hourly']['time'] if rows else []
    out, bad = [], 0
    for row in rows:
        h = row.get('hourly') or {}
        ok = (h.get('time') == time and time and all(len(h.get(k) or []) == len(time) for k in FIELDS.split(','))
              and any(num(v, 2) is not None for v in h['snow_depth']))
        if not ok:
            bad += 1
            out.append(dict(hourly={k: [None]*len(time) for k in FIELDS.split(',')}))
            continue
        out.append(dict(hourly={k: [num(v, DIGITS[k]) for v in h[k]] for k in FIELDS.split(',')}))
    if not time or bad > len(rows) * 0.1:
        raise ValueError(f'Missing data for {bad} of {len(rows)} locations')
    return dict(at=now.isoformat(), time=time, places=places, rows=out, broken=bad)

def fetch(places, opener=urlopen, pause=20):
    """Open-Meteo in chunks; places without elevation use the model's own terrain height."""
    rows = [None] * len(places)
    groups = [[i for i,p in enumerate(places) if p[4] is not None], [i for i,p in enumerate(places) if p[4] is None]]
    first = True
    for g, idx in enumerate(groups):
        for k in range(0, len(idx), CHUNK):
            part = idx[k:k+CHUNK]
            if not first: time.sleep(pause)
            first = False
            args = dict(latitude=','.join(str(places[i][2]) for i in part),
                        longitude=','.join(str(places[i][3]) for i in part),
                        hourly=FIELDS, timezone='Europe/Warsaw', forecast_days=8, past_days=1)
            if g == 0: args['elevation'] = ','.join(str(places[i][4]) for i in part)
            with opener(Request(API+urlencode(args), headers={'User-Agent': 'gdzie-snieg (private)'}), timeout=60) as f:
                res = json.load(f)
            res = res if isinstance(res, list) else [res]
            for i, r in zip(part, res): rows[i] = r
    return rows

def bulletins(doc, fetched):
    """Reduce an EAWS (CAAML v6 JSON) file to what the app shows, per region."""
    out = {}
    for b in doc.get('bulletins', []):
        provider = (b.get('source') or {}).get('provider') or {}
        entry = dict(
            id=b.get('bulletinID'),
            published=b.get('publicationTime'),
            start=(b.get('validTime') or {}).get('startTime'),
            end=(b.get('validTime') or {}).get('endTime'),
            provider=provider.get('name'),
            url=provider.get('website'),
            ratings=[dict(level=r.get('mainValue'),
                          period=r.get('validTimePeriod'),
                          above=(r.get('elevation') or {}).get('lowerBound'),
                          below=(r.get('elevation') or {}).get('upperBound'))
                     for r in b.get('dangerRatings', [])],
            problems=sorted({p.get('problemType') for p in b.get('avalancheProblems', []) if p.get('problemType')}),
            fetched=fetched)
        for r in b.get('regions', []):
            out.setdefault(r['regionID'], []).append(dict(entry, region=r.get('name')))
    return out

def avalanche(now, opener=urlopen):
    """Today's and tomorrow's bulletins for PL/SK/CZ. A failure never stops the forecast."""
    result = {}
    for c in COUNTRIES:
        regions, errors = {}, []
        for d in (now.date(), now.date() + timedelta(days=1)):
            url = EAWS.format(d=d.isoformat(), c=c)
            try:
                req = Request(url, headers={'User-Agent': 'gdzie-snieg (private)'})
                with opener(req, timeout=20) as f:
                    for k, v in bulletins(json.load(f), now.isoformat()).items():
                        known = {x['id'] for x in regions.get(k, [])}
                        regions.setdefault(k, []).extend(x for x in v if x['id'] not in known)
            except HTTPError as e:
                if e.code != 404:
                    errors.append(f'{d}: HTTP {e.code}')
            except Exception as e:
                errors.append(f'{d}: {type(e).__name__}')
        result[c] = dict(regions=regions, error='; '.join(errors) or None, at=now.isoformat())
    return result

def update():
    import stations as st
    places = json.loads((PUBLIC/'places.json').read_text())
    now = datetime.now(ZoneInfo('Europe/Warsaw'))
    meas = st.measured(places, now)          # never raises; errors are kept per country
    reserve(ROOT/'usage.json',now.date().isoformat(),len(places)+len(meas['stations']))
    data = snapshot(places, fetch(places), now)
    data['avalanche'] = avalanche(now)
    try:
        time.sleep(60)                        # Open-Meteo allows about 600 locations a minute
        model = st.model_at_stations(meas['stations'])
        for s, m in zip(meas['stations'], model): s['model'] = m
        print('Pairs kept:', st.add_pairs(ROOT/'pairs.json', meas['stations'], model, now.date().isoformat()))
    except Exception as e:
        meas['errors']['model'] = type(e).__name__
    data['measured'] = meas
    save(PUBLIC/'data.json',data)
    print('Saved', len(places), 'places,', data['broken'], 'without data;', len(meas['stations']), 'stations', meas['errors'])

if __name__ == '__main__':
    update()
