"""Measured snow depth from weather stations, next to the model forecast.

Sources (checked 13.12.2026):
  PL  IMGW SYNOP reports via OGIMET (the IMGW API has no snow depth), group 4E'sss of section 333 at 06 UTC.
  SK  SHMU open data (CC BY 4.0), automatic stations, snow depth every minute (sneh_pokr).
  CZ  CHMI open data, daily climate data at 06 UTC: SCE depth, SNO new snow (1-2 days late).
Coordinates: data/stations.json for PL and SK, CHMI metadata for CZ.
A failure in one country never stops the forecast; it is shown as an error for that country.
"""
import json, math, re, time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen, Request

ROOT = Path(__file__).parent
UA = {'User-Agent': 'gdzie-snieg (private)'}
OGIMET = 'https://www.ogimet.com/cgi-bin/getsynop?block=12&begin={t}&end={t}'
SHMU = 'https://opendata.shmu.sk/meteorology/climate/now/data/'
CHMI_META = 'https://opendata.chmi.cz/meteorology/climate/now/metadata/meta1-{d}.json'
CHMI_DAILY = 'https://opendata.chmi.cz/meteorology/climate/recent/data/daily/dly-{wsi}-{m}.json'
NEAR_KM, NEAR_DH, FAR_KM = 25, 400, 40   # beyond NEAR_KM or NEAR_DH the app asks to compare with care
CZ_MAX = 400                              # at most this many CHMI station files a day


def read(url, opener=urlopen, timeout=40):
    with opener(Request(url, headers=UA), timeout=timeout) as f:
        return f.read().decode('utf-8', 'replace')


def km(a_lat, a_lon, b_lat, b_lon):
    p = math.pi / 180
    h = (math.sin((b_lat - a_lat) * p / 2) ** 2 +
         math.cos(a_lat * p) * math.cos(b_lat * p) * math.sin((b_lon - a_lon) * p / 2) ** 2)
    return 12742 * math.asin(math.sqrt(h))


# ---------- PL: SYNOP via OGIMET ----------
def synop_snow(report):
    """Snow depth in cm from one SYNOP report (group 4E'sss in section 333).
    Returns (cm, flag): 997 -> 0 'less than 0.5 cm', 998 -> 0 'patchy', 999 or missing -> None."""
    groups = report.replace('=', ' ').split()
    if '333' not in groups:
        return None, None
    sec = groups[groups.index('333') + 1:]
    if '555' in sec:
        sec = sec[:sec.index('555')]
    for g in sec:
        if len(g) == 5 and g[0] == '4':
            s = g[2:]
            if not s.isdigit():
                return None, None
            s = int(s)
            if s == 997: return 0, 'trace'
            if s == 998: return 0, 'patchy'
            if s == 999: return None, None
            return s, None
    return None, None


def fetch_pl(now, coords, opener=urlopen):
    """Today's 06 UTC reports; yesterday's when today's are not published yet."""
    out = {}
    for back in (0, 1):
        d = (now.astimezone(timezone.utc) - timedelta(days=back)).strftime('%Y%m%d') + '0600'
        for line in read(OGIMET.format(t=d), opener).splitlines():
            parts = line.split(',', 6)
            if len(parts) < 7 or parts[0] not in coords or parts[0] in out:
                continue
            cm, flag = synop_snow(parts[6])
            if cm is None:
                continue
            name, lat, lon, elev = coords[parts[0]]
            t = f'{parts[1]}-{parts[2]}-{parts[3]}T{parts[4]}:{parts[5]}Z'
            out[parts[0]] = dict(id='PL' + parts[0], c='PL', name=name, lat=lat, lon=lon, elev=elev,
                                 depth=cm, new=None, at=t, flag=flag, src='IMGW (SYNOP, OGIMET)')
        if out:
            break
    return list(out.values())


# ---------- SK: SHMU automatic stations ----------
def fetch_sk(now, coords, opener=urlopen):
    """Latest file of today's folder (times in SEC = UTC+1); yesterday's folder if today's is empty."""
    sec = now.astimezone(timezone(timedelta(hours=1)))
    for back in (0, 1):
        folder = SHMU + (sec - timedelta(days=back)).strftime('%Y%m%d') + '/'
        try:
            files = sorted(set(re.findall(r'href="(aws1min[^"]+\.json)"', read(folder, opener))))
        except Exception:
            files = []
        if files:
            break
    if not files:
        raise ValueError('no SHMU files')
    doc = json.loads(read(folder + files[-1], opener))
    last = {}
    for r in doc.get('data', []):
        if r.get('sneh_pokr') is None:
            continue
        k = str(r.get('ind_kli'))
        if k not in last or r['minuta'] > last[k]['minuta']:
            last[k] = r
    out = []
    for k, r in last.items():
        if k not in coords:
            continue
        name, lat, lon, elev = coords[k]
        v = r['sneh_pokr']
        out.append(dict(id='SK' + k, c='SK', name=name, lat=lat, lon=lon, elev=elev,
                        depth=max(0, round(v)), new=None, at=r['minuta'] + '+01:00', flag=None, src='SHMÚ'))
    return out


# ---------- CZ: CHMI daily climate data ----------
def chmi_values(doc):
    """Latest SCE (depth) per day with SNO (new snow) of the same day."""
    vals = doc['data']['data']['values']
    head = doc['data']['data']['header'].split(',')
    i = {k: head.index(k) for k in ('ELEMENT', 'DT', 'VAL', 'FLAG')}
    days = {}
    for v in vals:
        if v[i['ELEMENT']] in ('SCE', 'SNO') and v[i['VAL']] not in ('', None):
            days.setdefault(v[i['DT']], {})[v[i['ELEMENT']]] = (v[i['VAL']], v[i['FLAG']])
    for dt in sorted(days, reverse=True):
        if 'SCE' in days[dt]:
            (val, flag), new = days[dt]['SCE'], days[dt].get('SNO', (None, ''))[0]
            flag = {'N': 'patchy', 'P': 'trace', 'A': 'artificial', 'U': None}.get(flag or '', None)
            if val is None or (days[dt]['SCE'][1] == 'U'):
                continue
            return dt, float(val), (float(new) if new not in (None, '') else None), flag
    return None


def fetch_cz(now, places, opener=urlopen, pause=0.2):
    d = now.astimezone(timezone.utc)
    meta = None
    for back in (0, 1):
        try:
            meta = json.loads(read(CHMI_META.format(d=(d - timedelta(days=back)).strftime('%Y%m%d')), opener))
            break
        except Exception:
            continue
    if not meta:
        raise ValueError('no CHMI metadata')
    head = meta['data']['data']['header'].split(',')
    rows = [dict(zip(head, r)) for r in meta['data']['data']['values']]
    pts = [(p[2], p[3]) for p in places]
    picked = {}
    for r in rows:
        try:
            lat, lon = float(r['GEOGR2']), float(r['GEOGR1'])
        except (TypeError, ValueError):
            continue
        if not (48.4 < lat < 51.2 and 12 < lon < 19) or r['WSI'] in picked or float(r['ELEVATION'] or 0) < 350:
            continue
        if any(abs(lat - a) < 0.4 and abs(lon - b) < 0.6 and km(lat, lon, a, b) <= FAR_KM for a, b in pts):
            picked[r['WSI']] = r
    months = [d.strftime('%Y%m')] + ([(d - timedelta(days=d.day)).strftime('%Y%m')] if d.day <= 3 else [])
    out = []
    for wsi, r in list(picked.items())[:CZ_MAX]:
        best = None
        for m in months:
            try:
                best = chmi_values(json.loads(read(CHMI_DAILY.format(wsi=wsi, m=m), opener)))
            except Exception:
                best = None
            if pause: time.sleep(pause)
            if best:
                break
        if not best:
            continue
        dt, depth, new, flag = best
        out.append(dict(id='CZ' + wsi.split('-')[-1], c='CZ', name=r['FULL_NAME'], lat=float(r['GEOGR2']),
                        lon=float(r['GEOGR1']), elev=round(float(r['ELEVATION'])), depth=round(depth),
                        new=None if new is None else round(new), at=dt, flag=flag, src='ČHMÚ'))
    return out


# ---------- matching and pairs ----------
def nearest(places, stations):
    """Per place: [station index, km, height difference m, caution 0/1] or None.
    The best station within FAR_KM wins, where 100 m of height difference counts like 1 km of distance.
    Caution (1) when it is further than NEAR_KM or more than NEAR_DH higher or lower."""
    out = []
    for p in places:
        best = None
        for j, s in enumerate(stations):
            if abs(s['lat'] - p[2]) > 0.4 or abs(s['lon'] - p[3]) > 0.6:
                continue
            k = km(p[2], p[3], s['lat'], s['lon'])
            if k > FAR_KM:
                continue
            dh = None if p[4] is None or s['elev'] is None else round(s['elev'] - p[4])
            score = k + (abs(dh) / 100 if dh is not None else 0)
            if best is None or score < best[0]:
                caution = int(k > NEAR_KM or (dh is not None and abs(dh) > NEAR_DH))
                best = (score, [j, round(k, 1), dh, caution])
        out.append(best[1] if best else None)
    return out


def model_at_stations(stations, opener=urlopen):
    """Open-Meteo snow depth (cm) at each station's own position and height, at its measurement hour."""
    out = [None] * len(stations)
    for k in range(0, len(stations), 100):
        part = stations[k:k + 100]
        args = dict(latitude=','.join(str(s['lat']) for s in part), longitude=','.join(str(s['lon']) for s in part),
                    elevation=','.join(str(s['elev']) for s in part), hourly='snow_depth', timezone='GMT',
                    past_days=3, forecast_days=1)
        res = json.loads(read('https://api.open-meteo.com/v1/forecast?' + urlencode(args), opener, 60))
        res = res if isinstance(res, list) else [res]
        for j, (s, r) in enumerate(zip(part, res)):
            h = r.get('hourly') or {}
            t = to_utc_hour(s['at'])
            if t in (h.get('time') or []):
                v = h['snow_depth'][h['time'].index(t)]
                out[k + j] = None if v is None else round(v * 100)
    return out


def to_utc_hour(at):
    t = datetime.fromisoformat(at.replace('Z', '+00:00'))
    if t.tzinfo is None:
        t = t.replace(tzinfo=timezone.utc)
    t = t.astimezone(timezone.utc)
    return t.replace(minute=0, second=0, microsecond=0).strftime('%Y-%m-%dT%H:%M')


def add_pairs(path, stations, model, day):
    """Keep one pair per station and measurement day: [day, station, measured, model, source]."""
    old = json.loads(path.read_text()) if path.exists() else []
    seen = {(r[0], r[1]) for r in old}
    for s, m in zip(stations, model):
        k = (s['at'][:10], s['id'])
        if k not in seen and m is not None:
            old.append([k[0], s['id'], s['depth'], m, s['src']])
            seen.add(k)
    path.write_text(json.dumps(old, ensure_ascii=False))
    return len(old)


def measured(places, now, opener=urlopen):
    coords = json.loads((ROOT / 'data' / 'stations.json').read_text())
    stations, errors = [], {}
    for c, job in (('PL', lambda: fetch_pl(now, coords['PL'], opener)),
                   ('SK', lambda: fetch_sk(now, coords['SK'], opener)),
                   ('CZ', lambda: fetch_cz(now, places, opener))):
        try:
            got = job()
            stations += got
            errors[c] = None if got else 'no data'
        except Exception as e:
            errors[c] = type(e).__name__
    near = nearest(places, stations)
    # keep only stations used by some place, so data.json stays small
    used = sorted({n[0] for n in near if n})
    index = {j: i for i, j in enumerate(used)}
    near = [None if n is None else [index[n[0]]] + n[1:] for n in near]
    stations = [stations[j] for j in used]
    return dict(at=now.isoformat(), stations=stations, near=near, errors=errors)
