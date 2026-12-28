"""Snow depth on the slopes as the resorts report it on their own pages, once a day.

This is the depth of the groomed slope, artificial snow included. The model in forecast.py knows natural snow only.
Sources and their rules were checked 28.12.2026: only pages whose robots.txt allows it. Left out on purpose:
Czarna Góra, Zieleniec and Tylicz (robots.txt excludes AI tools), Harrachov (its firewall blocks scripts), skionline.pl and skiinfo.pl (terms forbid copying).
A failing page never stops the forecast. The last report is kept for up to KEEP_DAYS days, with its own date.
"""
import json, re, ssl, sys, time
from datetime import datetime
from html import unescape
from pathlib import Path
from statistics import median
from urllib.request import urlopen, Request
from zoneinfo import ZoneInfo

ROOT = Path(__file__).parent
UA = {'User-Agent': 'gdzie-snieg (private)'}
KEEP_DAYS = 3
RETRY_S = 10                     # one more try after this pause
MAX_CM = 500                     # anything above is a parsing mistake, not snow
# www.pkl.pl does not send its intermediate certificate; with this file the chain is verified as usual.
EXTRA_CA = ROOT/'data'/'nazwassl-dv-g2-e29.pem'
NOT_SKI = re.compile(r'(?i)s[aá]nk|saneczk|skialp|freeride|tubing|biegow|bežeck')


def read(url, opener=urlopen, timeout=25):
    ctx = ssl.create_default_context()
    ctx.load_verify_locations(EXTRA_CA)
    for last in (False, True):
        try:
            with opener(Request(url, headers=UA), timeout=timeout, context=ctx) as f:
                return f.read().decode('utf-8', 'replace')
        except Exception:
            if last:
                raise
            time.sleep(RETRY_S)


def text(html):
    return re.sub(r'\s+', ' ', unescape(re.sub(r'<[^>]+>', ' ', html))).strip()


def cells(tr):
    return [text(c) for c in re.findall(r'<td.*?</td>', tr, flags=re.S)]


def report(runs):
    """[(lowest cm, highest cm, open)] per run -> [lowest, highest, typical] or None.
    Open runs count. When none is marked open (at night), every run with snow counts."""
    snow = [r for r in runs if 0 < r[1] <= MAX_CM]
    snow = [r for r in snow if r[2]] or snow
    if not snow:
        return None
    lows = [r[0] for r in snow if r[0] > 0] or [r[1] for r in snow]
    return [min(lows), max(r[1] for r in snow), round(median((r[0] + r[1]) / 2 for r in snow))]


# ---------- one reader per page layout: page -> {place name in places.json: runs} ----------
def bialka(page):
    """Kotelnica, Bania and Kaniówka share one JSON file; the run id says which part it is."""
    out = {}
    for k, v in json.loads(page).items():
        if v.get('object-type') != 'ski-run':
            continue
        name = {'b': 'Bania', 'k': 'Kaniówka'}.get(k[len('ski-run-'):][:1], 'Kotelnica')
        cm = str((v.get('live') or {}).get('ice-sheet') or '')
        if cm.isdigit():
            out.setdefault('Białka Tatrzańska, ' + name, []).append((int(cm), int(cm), v['live'].get('active') == 1))
    return out


def tmr(place):
    """Slope table of the TMR resorts. place(section, number, name) gives the place name or None."""
    def parse(page):
        out, section = {}, ''
        for tr in re.findall(r'<tr.*?</tr>', page, flags=re.S):
            if 'class="title"' in tr:
                section = text(tr)
                continue
            c = cells(tr)
            if len(c) < 7 or not c[6].isdigit() or NOT_SKI.search(c[3]):
                continue
            name = place(section, c[2], c[3])
            if name:
                out.setdefault(name, []).append((int(c[6]), int(c[6]), 'status-1' in tr))
        return out
    return parse


def szczyrk(section, number, name):
    return 'COS Szczyrk' if name.endswith('COS') else 'Szczyrk Mountain Resort'


def spindl(section, number, name):
    n = int(re.match(r'\d*', number).group() or 0)
    return 'Skiareál Špindlerův Mlýn - Medvědín' if 13 <= n <= 19 else None if n == 20 else 'Svatý Petr - Pláň'


def tatry(section, number, name):
    return {'Tatranská Lomnica': 'Vysoké Tatry - Tatranská Lomnica'}.get(section, section)


def pkl(name):
    def parse(page):
        runs = []
        for tr in re.findall(r'<tr.*?</tr>', page, flags=re.S):
            c = cells(tr)
            m = re.fullmatch(r'(\d+)\s*-\s*(\d+)\s*cm', c[2]) if len(c) > 3 else None
            if m and not NOT_SKI.search(c[1]):
                runs.append((int(m[1]), int(m[2]), c[0] == 'Czynna'))
        return {name: runs}
    return parse


def jaworki(page):
    runs = []
    for tr in re.findall(r'<tr.*?</tr>', page, flags=re.S):
        c, raw = cells(tr), re.findall(r'<td.*?</td>', tr, flags=re.S)
        m = re.fullmatch(r'(\d+)(?:\s*-\s*(\d+))?\s*cm', c[1]) if len(c) > 2 else None
        if m:
            runs.append((int(m[1]), int(m[2] or m[1]), 'ico-tak' in raw[2]))
    return {'Arena narciarska Jaworki Homole': runs}


def swiniorka(page):
    # "trasa 950m (warunki / śnieg): dobre / 30 cm"; a closed run has no number
    return {'Stacja Narciarska Świniorka': [(int(x), int(x), True) for x in re.findall(r'/\s*(\d+)\s*cm', text(page))]}


def one(name, before='', after=''):
    """One number or range for the whole resort, found by the words around it."""
    pattern = re.compile(before + r'(\d+)(?:\s*[-–]\s*(\d+))?\s*cm' + after)

    def parse(page):
        m = pattern.search(text(page))
        return {name: [(int(m[1]), int(m[2] or m[1]), True)] if m else []}
    return parse


# (address read, address shown in the app, source name, reader)
TMR = 'https://laravel.{}/api/{}/snehove-zjazdovky?lang={}'
SOURCES = [
    ('https://bialkatatrzanska.pl/json/ski-conditions.json', 'https://bialkatatrzanska.pl/warunki-narciarskie/', 'bialkatatrzanska.pl', bialka),
    (TMR.format('szczyrkowski.pl', 'szczyrkowski', 'pl'), 'https://www.szczyrkowski.pl/resort/mapa-trasy-i-koleje', 'szczyrkowski.pl', tmr(szczyrk)),
    (TMR.format('jasna.sk', 'jasna', 'sk'), 'https://www.jasna.sk/stredisko/info-o-stredisku/lanovky-a-zjazdovky', 'jasna.sk', tmr(lambda *a: 'Jasna Low Tatras')),
    (TMR.format('vt.sk', 'vt', 'sk'), 'https://www.vt.sk/stredisko/info-o-stredisku/lanovky-a-zjazdovky', 'vt.sk', tmr(tatry)),
    (TMR.format('skiareal.cz', 'spindleruv-mlyn', 'cs'), 'https://www.skiareal.cz/resort/zima/sjezdovky-lanovky', 'skiareal.cz', tmr(spindl)),
    *((u, u, 'pkl.pl', pkl(n)) for u, n in (
        ('https://www.pkl.pl/jaworzyna-krynicka/trasy-narciarskie.html', 'Jaworzyna Krynicka'),
        ('https://www.pkl.pl/palenica/trasy-narciarskie.html', 'Palenica'))),
    ('https://arenanarciarska.pl/pogoda-i-warunki-narciarskie',) * 2 + ('arenanarciarska.pl', jaworki),
    ('https://skidolina.pl/',) * 2 + ('skidolina.pl', swiniorka),
    *((u, u, s, one(*a)) for u, s, *a in (
        ('https://www.zwardonski.pl/', 'zwardonski.pl', 'Zwardoń Ski', r'Pokrywa śniegu\s*'),
        ('https://www.czarnygron.pl/', 'czarnygron.pl', 'Stacja Narciarska Czarny Groń', r'Pokrywa śniegu[\s.]*'),
        ('https://lawortaski.pl/', 'lawortaski.pl', 'Laworta', r'Pokrywa śnieżna\s*'),
        ('https://ustrzyki-narty.pl/', 'ustrzyki-narty.pl', 'Gromadzyń', r'Pokrywa:\s*'),
        # closed until further notice (28.12.2026): the depth counts again when the lifts run
        ('https://www.kiczeraski.pl/', 'kiczeraski.pl', 'Kiczera Ski', r'Pokrywa\s*', r'(?!.{0,80}Wyciągi nieczynne)'),
        ('https://www.wierchomla.com.pl/stacja-narciarska-zima/wyciagi-i-trasy', 'wierchomla.com.pl', 'Dwie Doliny Muszyna-Wierchomla', '', r'\s*Pokrywa śnieżna'),
        ('https://www.dolnimorava.cz/en/ski-slopes-and-chairlifts', 'dolnimorava.cz', 'Dolní Morava sport & relax resort', r'Snow height\s*'),
        ('https://rokytnice.nhr.cz/svahy', 'rokytnice.nhr.cz', 'Skiareál Horní Domky - Lysá Hora', r'výška sněhu\s*(?:-->\s*)?'),
        ('https://bachledka.sk/', 'bachledka.sk', 'Bachledova dolina', '', r'\s*Hĺbka snehu'),
        ('https://www.parksnow.sk/sk/zima/aktualna-prevadzka/', 'parksnow.sk', 'Park snow Donovaly', r'Kamera\s*'))),
]


def fresh_enough(r, now):
    try:
        return (now.date() - datetime.fromisoformat(r['at']).date()).days <= KEEP_DAYS
    except Exception:
        return False


def reports(now, path=None, opener=urlopen, sources=SOURCES):
    """{'at': {place name: {cm: [lowest, highest, typical], at, src, url}}, 'errors': {source: why}}. Never raises.
    path keeps the last good reports between days."""
    out, errors = {}, {}
    try:
        old = json.loads(Path(path).read_text())
        out = {k: v for k, v in old.items() if fresh_enough(v, now)}
    except Exception:
        pass                      # no file yet
    for url, link, src, parse in sources:
        try:
            found = {k: report(v) for k, v in parse(read(url, opener)).items()}
            found = {k: v for k, v in found.items() if v}
            if not found:
                errors[link] = 'no depth on the page'
            for k, v in found.items():
                out[k] = dict(cm=v, at=now.isoformat(timespec='minutes'), src=src, url=link)
        except Exception as e:
            errors[link] = type(e).__name__
    try:
        if path:
            Path(path).write_text(json.dumps(out, ensure_ascii=False))
    except Exception as e:
        errors['file'] = type(e).__name__
    return dict(at=out, errors=errors)


def update(now, data_path, path, get=reports):
    """Put new reports into an existing data.json; the forecast and its date stay as they are."""
    data = json.loads(Path(data_path).read_text())
    data['resorts'] = get(now, path)
    Path(data_path).write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
    return data['resorts']


if __name__ == '__main__':
    now = datetime.now(ZoneInfo('Europe/Warsaw'))
    if '--update' in sys.argv:
        r = update(now, ROOT/'public'/'data.json', ROOT/'resorts.json')
    else:
        r = reports(now)
    for k, v in sorted(r['at'].items()):
        print(k, v['cm'], v['src'])
    print(r['errors'])
