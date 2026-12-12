"""Check touring-area coordinates against Open-Meteo geocoding (GeoNames). Writes data/catalog/tours_check.md.
A point more than 1.5 km or 120 m of height away from the best match is listed for review; nothing is changed."""
import json, math
from pathlib import Path
from urllib.request import urlopen, Request
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parent.parent

def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (*a, *b))
    h = math.sin((la2-la1)/2)**2 + math.cos(la1)*math.cos(la2)*math.sin((lo2-lo1)/2)**2
    return 12742 * math.asin(math.sqrt(h))

def look(name, country):
    q = urlencode(dict(name=name, count=20, language='pl', format='json'))
    with urlopen(Request('https://geocoding-api.open-meteo.com/v1/search?' + q, headers={'User-Agent': 'gdzie-snieg (private)'}), timeout=30) as f:
        return [r for r in json.load(f).get('results', []) if r.get('country_code') in ('PL', 'SK', 'CZ')]

def check(tours, lookup=look):
    lines = ['# Skitury: kontrola współrzędnych', '', '| Miejsce | Odległość do wyniku | Wysokość nasza / wynik | Wynik |', '|---|---|---|---|']
    flagged = 0
    for p in tours:
        name = p[0].split(' • ')[0]
        try:
            res = lookup(name, p[1])
        except Exception as e:
            lines.append(f'| {p[0]} | błąd: {type(e).__name__} | | |'); flagged += 1; continue
        if not res:
            lines.append(f'| {p[0]} | brak wyniku | {p[4]} / ? | |'); flagged += 1; continue
        best = min(res, key=lambda r: km((p[2], p[3]), (r['latitude'], r['longitude'])))
        d = km((p[2], p[3]), (best['latitude'], best['longitude']))
        dz = abs((best.get('elevation') or p[4]) - p[4])
        mark = ' **sprawdzić**' if d > 1.5 or dz > 120 else ''
        flagged += bool(mark)
        lines.append(f"| {p[0]}{mark} | {d:.1f} km | {p[4]} / {best.get('elevation')} | {best['name']} ({best.get('feature_code')}) {best['latitude']:.4f},{best['longitude']:.4f} |")
    lines += ['', f'Do sprawdzenia: {flagged} z {len(tours)}.']
    return '\n'.join(lines) + '\n'

if __name__ == '__main__':
    tours = json.loads((ROOT/'data/tours.json').read_text())
    out = ROOT/'data/catalog/tours_check.md'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(check(tours))
    print(out.read_text())
