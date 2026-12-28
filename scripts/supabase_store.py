"""Prywatny magazyn danych w Supabase (Storage, bucket "data") dla wersji z logowaniem.

Codzienne zadanie (.github/workflows/daily.yml w tym repo) wgrywa tu prognozę i katalog
zamiast publikować je na publicznej stronie. Czytać mogą tylko zalogowani członkowie (reguła w
supabase/migrations/0001_init.sql). Zapis kluczem tajnym z sekretów GitHub:
SUPABASE_URL (np. https://abc.supabase.co) i SUPABASE_SECRET_KEY (sb_secret_... albo stary service_role).

  python scripts/supabase_store.py fresh            -> wypisuje run=true|false (czy dziś trzeba pobrać dane)
  python scripts/supabase_store.py get usage.json   -> pobiera licznik zużycia (brak pliku to nie błąd)
  python scripts/supabase_store.py getgz data.json -> pobiera data.json.gz i rozpakowuje do public/data.json
  python scripts/supabase_store.py put              -> wgrywa data.json.gz, places.json.gz, usage.json, pairs.json, resorts.json, status.json
"""
import datetime, gzip, json, os, sys, urllib.error, urllib.request, zoneinfo
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUCKET = 'data'


def _req(method, name, body=None, ctype=None):
    url = os.environ['SUPABASE_URL'].rstrip('/') + f'/storage/v1/object/{BUCKET}/{name}'
    key = os.environ['SUPABASE_SECRET_KEY']
    h = {'apikey': key}
    if key.startswith('eyJ'):          # stary klucz service_role (JWT) idzie też jako Bearer
        h['Authorization'] = 'Bearer ' + key
    if body is not None:
        h.update({'Content-Type': ctype, 'x-upsert': 'true', 'Cache-Control': 'max-age=60'})
    r = urllib.request.Request(url, data=body, method=method, headers=h)
    with urllib.request.urlopen(r, timeout=60) as resp:
        return resp.read()


def get(name, dest):
    try:
        Path(dest).write_bytes(_req('GET', name))
        return True
    except urllib.error.HTTPError as e:
        if e.code in (400, 404):
            return False
        raise


def put_all():
    pub = ROOT / 'public'
    data = json.loads((pub / 'data.json').read_text())
    for n in ('data.json', 'places.json'):
        _req('POST', n + '.gz', gzip.compress((pub / n).read_bytes(), 9, mtime=0), 'application/gzip')
    for n in ('usage.json', 'pairs.json', 'resorts.json'):
        if (ROOT / n).exists():
            _req('POST', n, (ROOT / n).read_bytes(), 'application/json')
    status = {'at': data.get('at'), 'uploaded': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')}
    _req('POST', 'status.json', json.dumps(status).encode(), 'application/json')
    print('Wgrano:', status)


def fresh():
    tz = zoneinfo.ZoneInfo('Europe/Warsaw')
    now = datetime.datetime.now(tz)
    if now.hour < 4:
        # GitHub sometimes starts scheduled runs many hours late. A run in the night would use up the
        # day's only download (usage.json) before the morning model and station measurements exist.
        print('run=false')
        return
    try:
        st = json.loads(_req('GET', 'status.json'))
        at = datetime.datetime.fromisoformat(st['at'])
        # Data from tonight's late run (before 04:00) is not this morning's data.
        ok = at.astimezone(tz) >= now.replace(hour=4, minute=0, second=0, microsecond=0)
    except Exception:
        ok = False
    print('run=' + ('false' if ok else 'true'))


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'put':
        put_all()
    elif cmd == 'get':
        print('pobrano' if get(sys.argv[2], ROOT / sys.argv[2]) else 'brak pliku', sys.argv[2])
    elif cmd == 'getgz':
        n = sys.argv[2]
        (ROOT / 'public' / n).write_bytes(gzip.decompress(_req('GET', n + '.gz')))
        print('pobrano', n)
    elif cmd == 'fresh':
        fresh()
    else:
        sys.exit(__doc__)
