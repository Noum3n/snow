"""Build public/places.json: every operating ski resort in PL/SK/CZ (OpenSkiData) + curated touring areas.

Usage: python scripts/build_places.py [--no-network]
Inputs:  data/catalog/resorts_osd.json (from catalog.py), data/tours.json (curated, hand-edited)
Row: [name, country, lat, lon, elevation m, driving destination, url, 'Zjazdowe'|'Skitury', avalanche region, shown, [bottom m, top m] or null]
Touring rows have no last field. The elevation of a resort is the middle between its bottom and top.
shown: 1 = in rankings and map (named, 2+ lifts; all touring areas), 0 = catalog search only
"""
import json, math, re, sys, unicodedata
from pathlib import Path
from urllib.request import urlopen, Request
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parent.parent
STOP = {'ski','skiareal','areal','stok','stacja','narciarska','osrodek','narciarski','centrum','resort','station',
        'lyziarske','stredisko','lyzarsky','lyzarske','park','skicentrum','wyciag','wyciagi','vlek','vleky'}
# Hand-picked display names (OpenSkiData id -> name), where the OSM name lacks the place people search for.
RENAME = {
    '0f8835a2f4fdcb5d19a63c665a77e9e99f8aa42a': 'Białka Tatrzańska, Kotelnica',  # OSM: Ośrodek Narciarski Kotelnica Białczańska
    '8b6382d950dbe292a61fb14da0df2ee89f0fc958': 'Białka Tatrzańska, Kaniówka',
    'fa15c1df1603abe1cd5d058c8b6b64de459c8fcf': 'Białka Tatrzańska, Bania',
}

def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (*a, *b))
    h = math.sin((la2-la1)/2)**2 + math.cos(la1)*math.cos(la2)*math.sin((lo2-lo1)/2)**2
    return 12742 * math.asin(math.sqrt(h))

def norm(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower().split(',')[0]
    return ' '.join(w for w in re.sub(r'[^a-z0-9 ]', ' ', s).split() if w not in STOP)

def downhill(r):
    return r['status'] in ('operating', None) and ('downhill' in r['activities'] or (not r['activities'] and r['lift_count']))

def merge(rs):
    """Same name within 3 km, or an unnamed area within 400 m of a kept one, is one resort."""
    size = lambda r: (bool(r['name']), r['lift_count'] + sum(r['run_km'].values()), bool(r['websites']), r['max_elev'] is not None)
    kept = []
    for r in sorted(rs, key=size, reverse=True):
        n = norm(r['name'])
        hit = next((k for k in kept if (n and n == norm(k['name']) and km(k['center'], r['center']) < 3)
                    or (not r['name'] and km(k['center'], r['center']) < 0.4)), None)
        if hit:
            for f in ('websites', 'min_elev', 'max_elev', 'locality', 'region'):
                if not hit.get(f) and r.get(f): hit[f] = r[f]
            continue
        kept.append(dict(r))
    return kept

def name(r):
    if r['id'] in RENAME: return RENAME[r['id']]
    n = (r['name'] or '').split(', ')[0].strip()
    return n or ('Wyciąg, ' + r['locality'] if r.get('locality') else 'Wyciąg bez nazwy, ' + (r.get('region') or r['country']))

def elevation(r):
    lo, hi = r.get('min_elev'), r.get('max_elev')
    if lo is not None and hi is not None: return round((lo + hi) / 2)
    return round(hi if hi is not None else lo) if (hi or lo) is not None else None

def bottom_top(r):
    lo, hi = r.get('min_elev'), r.get('max_elev')
    return [round(lo), round(hi)] if lo is not None and hi is not None else None

def fill_elevations(rows):
    """Missing heights from Open-Meteo's elevation API (Copernicus DEM 90 m), 100 points a call."""
    idx = [i for i, p in enumerate(rows) if p[4] is None]
    for k in range(0, len(idx), 100):
        part = idx[k:k+100]
        q = urlencode(dict(latitude=','.join(str(rows[i][2]) for i in part), longitude=','.join(str(rows[i][3]) for i in part)))
        with urlopen(Request('https://api.open-meteo.com/v1/elevation?' + q, headers={'User-Agent': 'gdzie-snieg (private)'}), timeout=60) as f:
            for i, e in zip(part, json.load(f)['elevation']): rows[i][4] = round(e)

def build(resorts, tours):
    out = []
    for r in merge([r for r in resorts if downhill(r)]):
        lat, lon = r['center']
        url = (r['websites'] or [None])[0] or 'https://openskimap.org/?obj=' + r['id']
        out.append([name(r), r['country'], lat, lon, elevation(r), f'{lat},{lon}', url, 'Zjazdowe', None, int(bool(r['name']) and r['lift_count'] >= 2), bottom_top(r)])
    named = [p for p in out if not p[0].startswith('Wyciąg')]
    for p in out:  # unnamed lifts take the nearest named resort's name, if close
        if p[0].startswith('Wyciąg') and named:
            near = min(named, key=lambda q: km(q[2:4], p[2:4]))
            if km(near[2:4], p[2:4]) < 6: p[0] = 'Wyciąg koło: ' + near[0]
    count = {}
    for p in out:
        count[p[0]] = count.get(p[0], 0) + 1
    seen = {}
    for p in out:  # names must be unique: the app keys travel times by name
        if count[p[0]] > 1:
            seen[p[0]] = seen.get(p[0], 0) + 1
            p[0] = f'{p[0]} ({seen[p[0]]})'
    out.sort(key=lambda p: (p[1], p[0]))
    return out + [t + [1] if len(t) == 9 else t for t in tours]

if __name__ == '__main__':
    resorts = json.loads((ROOT/'data/catalog/resorts_osd.json').read_text())
    tours = json.loads((ROOT/'data/tours.json').read_text())
    rows = build(resorts, tours)
    if '--no-network' not in sys.argv: fill_elevations(rows)
    (ROOT/'public/places.json').write_text('[\n' + ',\n'.join(json.dumps(p, ensure_ascii=False, separators=(',', ':')) for p in rows) + '\n]\n')
    print(len(rows), 'places:', sum(p[7] == 'Zjazdowe' for p in rows), 'resorts,', sum(p[7] == 'Skitury' for p in rows), 'touring;', sum(p[9] for p in rows if p[7] == 'Zjazdowe'), 'resorts shown;',
          sum(p[4] is None for p in rows), 'without elevation')
