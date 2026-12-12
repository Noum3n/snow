"""Download source catalogs (run in GitHub Actions; at most once a day).

Writes data/catalog/:
  resorts_osd.json  ski areas in PL/SK/CZ from OpenSkiData (ODbL), trimmed
  skitour_osm.json  ski-touring routes (piste:type=skitour) from OpenStreetMap via Overpass (ODbL)
  report.md         counts, statuses, gaps and likely duplicates for review
"""
import json, math, re, sys, time, unicodedata
from collections import Counter
from pathlib import Path
from urllib.request import urlopen, Request
from urllib.parse import urlencode

OUT = Path(__file__).resolve().parent.parent / 'data' / 'catalog'
COUNTRIES = {'PL', 'SK', 'CZ'}
BBOX = (47.7, 12.0, 55.0, 24.2)  # south, west, north, east around PL/SK/CZ
UA = {'User-Agent': 'gdzie-snieg catalog (private, once a day)'}
OSD = 'https://tiles.openskimap.org/geojson/ski_areas.geojson'
OVERPASS = 'https://overpass-api.de/api/interpreter'

def coords(g):
    if not g: return []
    t, c = g['type'], g.get('coordinates')
    if t == 'Point': return [c]
    if t in ('LineString', 'MultiPoint'): return c
    if t in ('Polygon', 'MultiLineString'): return [p for r in c for p in r]
    if t == 'MultiPolygon': return [p for poly in c for r in poly for p in r]
    if t == 'GeometryCollection': return [p for x in g['geometries'] for p in coords(x)]
    return []

def center(g):
    pts = coords(g)
    if not pts: return None
    return round(sum(p[1] for p in pts) / len(pts), 5), round(sum(p[0] for p in pts) / len(pts), 5)

def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (*a, *b))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))

def norm(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower()
    return re.sub(r'\b(ski|skiarea|ski areal|skiareal|areal|stok|stacja narciarska|centrum|resort|lyziarske stredisko|park)\b|[^a-z0-9 ]', ' ', s).split()

def in_bbox(c):
    return c and BBOX[0] <= c[0] <= BBOX[2] and BBOX[1] <= c[1] <= BBOX[3]

def download_osd():
    """Full properties of ski areas inside BBOX, saved so re-processing needs no new download."""
    with urlopen(Request(OSD, headers=UA), timeout=600) as f:
        doc = json.load(f)
    keep = []
    for ft in doc['features']:
        c = center(ft.get('geometry'))
        if in_bbox(c):
            keep.append(dict(ft.get('properties') or {}, _center=c))
    (OUT / 'osd_bbox.json').write_text(json.dumps(keep, ensure_ascii=False))
    return keep

def resorts(raw):
    out = []
    for p in raw:
        places = p.get('places') or []
        cs = [x.get('iso3166_1Alpha2') for x in places]
        country = next((c for c in cs if c in COUNTRIES), None)
        if not country:
            continue
        en = ((places[cs.index(country)].get('localized') or {}).get('en') or {})
        st = p.get('statistics') or {}
        runs, lifts = st.get('runs') or {}, st.get('lifts') or {}
        out.append(dict(
            id=p.get('id'), name=p.get('name'), country=country, also=[c for c in cs if c != country] or None,
            center=p['_center'], region=en.get('region'), locality=en.get('locality'),
            status=p.get('status'), type=p.get('type'), activities=p.get('activities') or [],
            websites=p.get('websites') or [], wikidata=p.get('wikidataID'),
            min_elev=st.get('minElevation'), max_elev=st.get('maxElevation'),
            run_km={k: round(sum(d.get('lengthInKm', 0) for d in (v.get('byDifficulty') or {}).values()), 2)
                    for k, v in (runs.get('byActivity') or {}).items()},
            lift_count=sum(v.get('count', 0) for v in (lifts.get('byType') or {}).values()),
            sources=[s.get('type') for s in p.get('sources') or []]))
    return out

def skitour():
    b = '(%s,%s,51.2,%s)' % (BBOX[0], BBOX[1], BBOX[3])
    q = f'''[out:json][timeout:240];
(way["piste:type"="skitour"]{b};relation["piste:type"="skitour"]{b};
 relation["route"="ski"]{b};node["piste:type"="skitour"]{b};);
out center tags;'''
    last = None
    for url in (OVERPASS, 'https://overpass.private.coffee/api/interpreter', OVERPASS):
        try:
            with urlopen(Request(url, data=urlencode({'data': q}).encode(), headers=UA), timeout=300) as f:
                els = json.load(f)['elements']
            break
        except Exception as e:
            last = e; print('Overpass', url, e, file=sys.stderr); time.sleep(30)
    else:
        raise last
    out = []
    for e in els:
        t = e.get('tags', {})
        c = e.get('center') or ({'lat': e['lat'], 'lon': e['lon']} if 'lat' in e else None)
        out.append(dict(osm=f"{e['type']}/{e['id']}", name=t.get('name') or t.get('piste:name'),
                        center=c and (round(c['lat'], 5), round(c['lon'], 5)),
                        piste=t.get('piste:type'), route=t.get('route'), difficulty=t.get('piste:difficulty'),
                        ref=t.get('ref'), network=t.get('network')))
    return out

def duplicates(rs):
    pairs = []
    for i, a in enumerate(rs):
        for b in rs[i + 1:]:
            if not (a['center'] and b['center']): continue
            d = km(a['center'], b['center'])
            same = set(norm(a['name'])) & set(norm(b['name']))
            if d < 1.5 or (same and d < 8):
                pairs.append((round(d, 2), a['name'], a['id'], b['name'], b['id']))
    return sorted(pairs, key=lambda x: (x[0], str(x[1]), str(x[3])))

def report(rs, sample, tours):
    L = ['# Katalog: raport importu', '']
    L.append(f'OpenSkiData: {len(rs)} obiektów w PL/SK/CZ.')
    for c in sorted(COUNTRIES):
        sub = [r for r in rs if r['country'] == c]
        if not sub: continue
        L.append(f'- {c}: {len(sub)}; status {dict(Counter(r["status"] for r in sub))}; '
                 f'aktywności {dict(Counter(a for r in sub for a in (r["activities"] or [])))}')
    down = [r for r in rs if 'downhill' in r['activities'] or (not r['activities'] and r['lift_count'])]
    L += ['', f'Zjazdowe (downhill albo wyciągi bez aktywności): {len(down)}; operating: {sum(r["status"]=="operating" for r in down)}',
          f'- bez nazwy: {sum(not r["name"] for r in down)}',
          f'- bez wysokości: {sum(not r["max_elev"] for r in down)}',
          f'- bez strony www: {sum(not r["websites"] for r in down)}',
          f'- bez tras zjazdowych w statystykach: {sum(not r["run_km"].get("downhill") for r in down)}',
          f'- źródła: {dict(Counter(s for r in down for s in r["sources"]))}']
    d = duplicates(down)
    L += ['', f'Możliwe duplikaty (<1,5 km albo wspólne słowo w nazwie i <8 km): {len(d)}']
    L += [f'- {x[0]} km: {x[1]} ({x[2]}) / {x[3]} ({x[4]})' for x in d[:200]]
    L += ['', f'OSM skitury: {len(tours)} obiektów; z nazwą: {sum(bool(t["name"]) for t in tours)}',
          f'- typy: {dict(Counter((t["piste"], t["route"]) for t in tours))}',
          '', 'Przykładowe właściwości OpenSkiData (pierwszy obiekt):', '```', json.dumps(sample, ensure_ascii=False)[:3000], '```']
    return '\n'.join(L) + '\n'

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    if '--tours-only' in sys.argv:
        try:
            tours = skitour()
        except Exception as e:  # a public server being down is not our failure: no red run, no e-mail
            print('Overpass unavailable, nothing changed:', e, file=sys.stderr); sys.exit()
        (OUT / 'skitour_osm.json').write_text(json.dumps(tours, ensure_ascii=False, indent=0))
        print(len(tours), 'touring objects'); sys.exit()
    raw = json.loads((OUT / 'osd_bbox.json').read_text()) if '--reuse' in sys.argv else download_osd()
    sample = next((p for p in raw if p.get('places')), None)
    rs = resorts(raw)
    rs.sort(key=lambda r: (r['country'] or '', r['name'] or ''))
    (OUT / 'resorts_osd.json').write_text(json.dumps(rs, ensure_ascii=False, indent=0))
    try:
        tours = skitour()
    except Exception as e:
        print('Overpass failed:', e, file=sys.stderr); tours = []
    (OUT / 'skitour_osm.json').write_text(json.dumps(tours, ensure_ascii=False, indent=0))
    try:
        (OUT / 'report.md').write_text(report(rs, sample, tours))
    except Exception as e:
        (OUT / 'report.md').write_text(f'Report failed: {e!r}\n'); raise
    print((OUT / 'report.md').read_text()[:4000])
