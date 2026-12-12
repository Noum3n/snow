"""Generate a daily snapshot. Leave the last good file untouched on failure."""
import json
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

def reserve(path, day, count):
    usage = json.loads(path.read_text()) if path.exists() else {}
    used = usage.get(day, 0)
    total = sum(v for k,v in usage.items() if k.startswith(day[:7]))
    if used or count > 600 or total+count > 300000:
        raise ValueError('Daily batch already attempted or limit reached')
    usage[day] = count
    save(path, usage)
    print('Locations today/month:',count,total+count)

def snapshot(places, rows, now):
    if len(places) != len(rows):
        raise ValueError('Missing locations')
    for row in rows:
        h = row['hourly']
        if not h['time'] or any(len(h[k])!=len(h['time']) for k in FIELDS.split(',')):
            raise ValueError('Missing hours')
        if not any(isinstance(v,(float,int)) and isfinite(v) for v in h['snow_depth']):
            raise ValueError('Missing snow depth')
    return dict(at=now.isoformat(), places=places, rows=rows)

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
    places = json.loads((PUBLIC/'places.json').read_text())
    now = datetime.now(ZoneInfo('Europe/Warsaw'))
    args = {k:','.join(str(p[i]) for p in places) for i,k in enumerate(['latitude','longitude','elevation'],2)}
    args.update(hourly=FIELDS,timezone='Europe/Warsaw',forecast_days=8,past_days=1)
    reserve(ROOT/'usage.json',now.date().isoformat(),len(places))
    with urlopen(API+urlencode(args),timeout=30) as f:
        data = snapshot(places,json.load(f),now)
    data['avalanche'] = avalanche(now)
    save(PUBLIC/'data.json',data)

if __name__ == '__main__':
    update()
