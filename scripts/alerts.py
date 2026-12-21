"""Powiadomienia o opadach śniegu (Web Push), Notion GS-12, 21.12.2026.

Uruchamia codzienne zadanie daily-supabase po pobraniu prognozy:
  python scripts/alerts.py            -> sprawdza prognozę na 72 h i wysyła powiadomienia
  python scripts/alerts.py --test     -> wysyła powiadomienie testowe na wszystkie telefony
  python scripts/alerts.py --dry-run  -> tylko wypisuje, co by wysłało (bez Supabase, członkowie z pliku alerts-demo.json)

Zasady:
- dla każdego miejsca szukamy 48 h z największym opadem w najbliższych 72 h (model Open-Meteo z data.json);
- próg członka (domyślnie 15 cm), a przy dobrym podkładzie (pokrywa od 30 cm) niższy próg (domyślnie 10 cm);
- jedna śnieżyca w jednym miejscu = jedno powiadomienie (alert_log w Supabase);
- jedno powiadomienie na osobę na raz: najwięcej śniegu na górze, reszta w treści;
- wysyłka tylko w dzień (6:30-21:00 czasu polskiego), nigdy w nocy.
Sekrety: SUPABASE_URL, SUPABASE_SECRET_KEY (te same co dla danych). Klucze powiadomień (VAPID) skrypt tworzy
sam przy pierwszym uruchomieniu i trzyma w Supabase (tabela push_keys, tylko klucz tajny).
"""
import datetime as dt, json, os, sys, urllib.error, urllib.request, zoneinfo
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TZ = zoneinfo.ZoneInfo('Europe/Warsaw')
HORIZON, WINDOW = 72, 48
QUIET_START, QUIET_END = (6, 30), (21, 0)
SUBJECT = 'https://noum3n.github.io'
DAYS = {'pl': ['pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.', 'niedz.'], 'en': ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']}


def short(name):
    return name.split(' • ')[0]


def storm(times, snow, depth, now):
    """Największy opad w 48 h w najbliższych 72 h od `now` (napis 'YYYY-MM-DDTHH:00').
    Zwraca dict(cm, start, end, day, depth) albo None, gdy brak danych lub brak opadu."""
    try:
        i0 = next(i for i, t in enumerate(times) if t >= now)
    except StopIteration:
        return None
    hours = snow[i0:i0 + HORIZON]
    if len(hours) < HORIZON or any(v is None for v in hours):
        return None
    best, bs = -1.0, 0
    for s in range(0, HORIZON - WINDOW + 1):
        tot = sum(hours[s:s + WINDOW])
        if tot > best + 1e-9:
            best, bs = tot, s
    snowy = [k for k in range(bs, bs + WINDOW) if hours[k] > 0.05]
    if not snowy or best <= 0:
        return None
    start, end = times[i0 + snowy[0]], times[i0 + snowy[-1]]
    # dzień w aplikacji: ten, którego „24 h do 9:00” zawiera najwięcej tego opadu
    per_day = {}
    for k in snowy:
        t = dt.datetime.fromisoformat(times[i0 + k])
        d = t.date() if t.hour <= 9 else t.date() + dt.timedelta(days=1)
        per_day[d] = per_day.get(d, 0) + hours[k]
    day = max(per_day, key=per_day.get).isoformat()
    dep = depth[i0] if i0 < len(depth) else None
    return dict(cm=round(best, 1), start=start, end=end, day=day, depth=None if dep is None else round(dep * 100))


def threshold(user, depth_cm):
    good = depth_cm is not None and depth_cm >= user.get('base_depth_cm', 30)
    return user.get('base_threshold_cm', 10) if good else user.get('threshold_cm', 15)


def watched(user, places):
    """Nazwy miejsc obserwowanych przez członka: ulubione zawsze, okolica według rodzaju."""
    kinds = user.get('kinds') or 'both'
    kind = {p[0]: p[7] for p in places}
    out = set(n for n in user.get('favourites') or [] if n in kind)
    out |= set(n for n in user.get('area_places') or [] if n in kind and (kinds == 'both' or kind[n] == kinds))
    return out


def iso(t):
    return dt.datetime.fromisoformat(t).replace(tzinfo=TZ).isoformat()


def due(user, storms, places):
    """Śnieżyce powyżej progu w obserwowanych miejscach, bez tych już zgłoszonych."""
    out = []
    for name in watched(user, places):
        s = storms.get(name)
        if not s or s['cm'] < threshold(user, s['depth']):
            continue
        prev = (user.get('storms') or {}).get(name)
        if prev and dt.datetime.fromisoformat(iso(s['start'])) <= dt.datetime.fromisoformat(prev):
            continue
        out.append(dict(s, place=name))
    return sorted(out, key=lambda x: (-x['cm'], x['place']))


def days_text(s, lang):
    a, b = (dt.date.fromisoformat(x[:10]) for x in (s['start'], s['end']))
    w = DAYS[lang]
    if a == b:
        return w[a.weekday()]
    return (w[a.weekday()] + ' i ' + w[b.weekday()]) if lang == 'pl' and (b - a).days == 1 else \
        (('od ' + w[a.weekday()] + ' do ' + w[b.weekday()]) if lang == 'pl' else w[a.weekday()] + ' to ' + w[b.weekday()])


def message(items, lang='pl'):
    top = items[0]
    cm = lambda x: str(round(x['cm'])) + ' cm'
    title = ('Śnieg: ' if lang == 'pl' else 'Snow: ') + short(top['place']) + ' ' + cm(top)
    body = (cm(top) + (' w 48 h (' if lang == 'pl' else ' in 48 h (') + days_text(top, lang) + ').')
    rest = items[1:]
    if rest:
        body += (' Też: ' if lang == 'pl' else ' Also: ') + ', '.join(short(x['place']) + ' ' + cm(x) for x in rest[:3])
        if len(rest) > 3:
            body += (' i jeszcze ' + str(len(rest) - 3)) if lang == 'pl' else (' and ' + str(len(rest) - 3) + ' more')
        body += '.'
    from urllib.parse import quote
    url = './?miejsce=' + quote(top['place']) + '&dzien=' + top['day']
    return dict(title=title, body=body, url=url, tag='snieg-' + top['day'])


def in_window(now):
    return QUIET_START <= (now.hour, now.minute) < QUIET_END


# ---------------------------------------------------------------- Supabase i wysyłka
def rpc(fn, args=None):
    url = os.environ['SUPABASE_URL'].rstrip('/') + '/rest/v1/rpc/' + fn
    key = os.environ['SUPABASE_SECRET_KEY']
    h = {'apikey': key, 'Content-Type': 'application/json'}
    if key.startswith('eyJ'):
        h['Authorization'] = 'Bearer ' + key
    r = urllib.request.Request(url, data=json.dumps(args or {}).encode(), method='POST', headers=h)
    with urllib.request.urlopen(r, timeout=60) as resp:
        body = resp.read()
    return json.loads(body) if body else None


def b64url(b):
    import base64
    return base64.urlsafe_b64encode(b).rstrip(b'=').decode()


def keys():
    """Klucze VAPID z Supabase; przy pierwszym uruchomieniu tworzy parę P-256 i zapisuje ją (raz na zawsze)."""
    k = rpc('alerts_keys')
    if not k:
        from cryptography.hazmat.primitives.asymmetric import ec
        from cryptography.hazmat.primitives import serialization as ser
        new = ec.generate_private_key(ec.SECP256R1())
        pub = new.public_key().public_bytes(ser.Encoding.X962, ser.PublicFormat.UncompressedPoint)
        k = rpc('alerts_keys', {'p_public': b64url(pub), 'p_private': b64url(new.private_numbers().private_value.to_bytes(32, 'big'))})
        print('Utworzono klucze powiadomień.')
    return k


PRIVATE = None


def push(sub, payload):
    """True = przyjęte, False = telefon wyrejestrowany (usunąć), None = inny błąd (spróbujemy jutro)."""
    from pywebpush import webpush, WebPushException
    try:
        webpush(sub, json.dumps(payload, ensure_ascii=False), vapid_private_key=PRIVATE,
                vapid_claims={'sub': SUBJECT}, ttl=12 * 3600, headers={'Urgency': 'normal'}, timeout=30)
        return True
    except WebPushException as e:
        code = getattr(e.response, 'status_code', None)
        print('Błąd wysyłki', code, str(e)[:120])
        return False if code in (404, 410) else None


def send(user, payload):
    ok = False
    for sub in user.get('subscriptions') or []:
        r = push(sub, payload)
        if r is not None:
            rpc('alerts_device', {'p_endpoint': sub['endpoint'], 'p_ok': r})
        ok = ok or bool(r)
    return ok


def all_storms(data, now):
    places, time = data['places'], data['time']
    out = {}
    for p, row in zip(places, data['rows']):
        h = row.get('hourly') or {}
        s = storm(time, h.get('snowfall') or [], h.get('snow_depth') or [], now)
        if s:
            out[p[0]] = s
    return out


def main(argv):
    global PRIVATE
    now = dt.datetime.now(TZ)
    if '--dry-run' not in argv:
        try:
            PRIVATE = keys()['private']
        except urllib.error.HTTPError as e:
            if e.code == 404:
                print('Brak funkcji powiadomień w bazie (migracja 0004 jeszcze nie uruchomiona), pomijam.')
                return
            raise
    if '--test' in argv:
        users = rpc('alerts_pending')
        for u in users:
            pl = u.get('lang') != 'en'
            print('test', send(u, dict(title='Gdzie śnieg?', body='Powiadomienia działają.' if pl else 'Notifications work.', url='./', tag='test')))
        return
    dry = '--dry-run' in argv
    if not dry and not in_window(now):
        print('Poza godzinami wysyłki (6:30-21:00), pomijam.')
        return
    data = json.loads((ROOT / 'public' / 'data.json').read_text())
    if dt.datetime.fromisoformat(data['at']).astimezone(TZ).date() != now.date():
        print('Brak dzisiejszej prognozy, pomijam.')
        return
    storms = all_storms(data, now.strftime('%Y-%m-%dT%H:00'))
    users = json.loads((ROOT / 'alerts-demo.json').read_text()) if dry else rpc('alerts_pending')
    record, sent = [], 0
    for u in users:
        items = due(u, storms, data['places'])
        if not items:
            continue
        msg = message(items, u.get('lang') or 'pl')
        print(('[próba] ' if dry else '') + msg['title'] + ' | ' + msg['body'])
        if dry or not send(u, msg):
            continue
        sent += 1
        record += [dict(user_id=u['user_id'], place=x['place'], storm_start=iso(x['start']), storm_end=iso(x['end']), cm=x['cm']) for x in items]
    if record:
        rpc('alerts_record', {'p': record})
    print('Członków z powiadomieniami:', len(users), '| wysłano:', sent, '| miejsc z opadem w 72 h:', len(storms))


if __name__ == '__main__':
    main(sys.argv[1:])
