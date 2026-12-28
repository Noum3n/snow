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

LIMIT_DAY, LIMIT_MONTH = 2000, 300000   # Open-Meteo free tier: 10 000 calls a day; a full day is about 1500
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

LEVEL_MIN = 100   # resorts lower than this (m from bottom to top) get no separate bottom and top forecast

def level_points(places):
    """Bottom and top of every ranked resort with known heights: [place index, bottom row, top row]."""
    out = []
    for i, p in enumerate(places):
        lo, hi = (p[10] if len(p) > 10 and p[10] else (None, None))
        if p[9] and lo is not None and hi - lo >= LEVEL_MIN:
            out.append((i, [*p[:4], lo], [*p[:4], hi]))
    return out

def level_days(row, days):
    """[fresh snow cm, snow depth cm, temperature] at 9:00 per day, counted like metrics() in app.js; None = no data."""
    h, out = row.get('hourly') or {}, []
    times = h.get('time') or []
    for d in days:
        i = times.index(d + 'T09:00') if d + 'T09:00' in times else -1
        snow = [num(v, 1) for v in (h.get('snowfall') or [])[i-23:i+1]] if i >= 23 else []
        depth, temp = (num(h[k][i], n) if i >= 23 else None for k, n in (('snow_depth', 2), ('temperature_2m', 1)))
        ok = len(snow) == 24 and None not in snow and depth is not None and temp is not None
        out.append([round(sum(snow), 1), round(depth * 100), temp] if ok else None)
    return out

def levels(points, now, opener=urlopen, pause=20):
    """Bottom and top forecast, same coordinates as the resort but its lowest and highest elevation."""
    rows = fetch([q for _, lo, hi in points for q in (lo, hi)], opener, pause)
    days = [(now.date() + timedelta(days=k)).isoformat() for k in range(8)]
    return dict(days=days, at={str(i): [level_days(rows[2*k], days), level_days(rows[2*k+1], days)]
                               for k, (i, _, _) in enumerate(points)})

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
    import resorts, stations as st
    places = json.loads((PUBLIC/'places.json').read_text())
    now = datetime.now(ZoneInfo('Europe/Warsaw'))
    meas = st.measured(places, now)          # never raises; errors are kept per country
    points = level_points(places)
    count = len(places) + len(meas['stations'])
    if count + 2*len(points) > LIMIT_DAY:    # bottom and top are an extra: they never block the main forecast
        print('Bottom and top skipped, daily limit:', count + 2*len(points))
        points = []
    reserve(ROOT/'usage.json',now.date().isoformat(),count+2*len(points))
    data = snapshot(places, fetch(places), now)
    try:
        if points:
            time.sleep(20)
            data['levels'] = levels(points, now)
    except Exception as e:
        print('Bottom and top failed:', type(e).__name__)
    data['avalanche'] = avalanche(now)
    data['resorts'] = resorts.reports(now, ROOT/'resorts.json')   # never raises; errors are kept per page
    print('Resort reports:', len(data['resorts']['at']), data['resorts']['errors'])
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
