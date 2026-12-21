import sys, unittest
from datetime import datetime, timedelta
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'scripts'))
import alerts as a

T0 = datetime(2026, 12, 21, 0, 0)
TIMES = [(T0 + timedelta(hours=k)).strftime('%Y-%m-%dT%H:00') for k in range(24 * 8)]
PLACES = [['Chopok • Niżne Tatry', 'SK', 48.9, 19.6, 2000, '', '', 'Zjazdowe', 'SK-05', 1],
          ['Pilsko', 'PL', 49.5, 19.3, 1500, '', '', 'Skitury', None, 1],
          ['Szczyrk', 'PL', 49.7, 19.0, 1250, '', '', 'Zjazdowe', None, 1]]


def series(cm_at):
    s = [0.0] * len(TIMES)
    for t, v in cm_at.items():
        s[TIMES.index(t)] = v
    return s


class Storm(unittest.TestCase):
    def test_best_48h_in_72h(self):
        snow = series({'2026-12-22T%02d:00' % h: 1.0 for h in range(10, 22)})   # 12 cm we wtorek
        snow[TIMES.index('2026-12-26T12:00')] = 50                                   # poza 72 h
        s = a.storm(TIMES, snow, [0.4] * len(TIMES), '2026-12-21T07:00')
        self.assertEqual(s['cm'], 12)
        self.assertEqual((s['start'], s['end']), ('2026-12-22T10:00', '2026-12-22T21:00'))
        self.assertEqual(s['day'], '2026-12-23')          # 24 h do 9:00 w środę
        self.assertEqual(s['depth'], 40)

    def test_no_snow_or_missing_data(self):
        self.assertIsNone(a.storm(TIMES, [0.0] * len(TIMES), [0] * len(TIMES), '2026-12-21T07:00'))
        snow = series({'2026-12-22T10:00': 5})
        snow[TIMES.index('2026-12-23T03:00')] = None
        self.assertIsNone(a.storm(TIMES, snow, [0] * len(TIMES), '2026-12-21T07:00'))   # brak to nie zero
        self.assertIsNone(a.storm(TIMES, snow, [0] * len(TIMES), '2026-12-27T07:00'))   # za mało godzin


class Rules(unittest.TestCase):
    user = dict(user_id='u', threshold_cm=15, base_threshold_cm=10, base_depth_cm=30, kinds='both',
                favourites=['Szczyrk'], area_places=['Chopok • Niżne Tatry', 'Pilsko', 'Nieznane'], storms={})

    def test_threshold_lower_with_good_base(self):
        st2 = {'Chopok • Niżne Tatry': dict(start='2026-12-22T10:00', end='2026-12-23T08:00', day='2026-12-23', cm=12, depth=45),
               'Pilsko': dict(start='2026-12-22T10:00', end='2026-12-23T08:00', day='2026-12-23', cm=12, depth=10),
               'Szczyrk': dict(start='2026-12-22T10:00', end='2026-12-23T08:00', day='2026-12-23', cm=16, depth=0)}
        got = a.due(self.user, st2, PLACES)
        self.assertEqual([x['place'] for x in got], ['Szczyrk', 'Chopok • Niżne Tatry'])   # Pilsko: 12 < 15 bez podkładu

    def test_kinds_filter_area_not_favourites(self):
        u = dict(self.user, kinds='Skitury')
        self.assertEqual(a.watched(u, PLACES), {'Szczyrk', 'Pilsko'})

    def test_one_alert_per_storm(self):
        s = {'Szczyrk': dict(start='2026-12-22T10:00', end='2026-12-23T08:00', day='2026-12-23', cm=20, depth=0)}
        u = dict(self.user, storms={'Szczyrk': '2026-12-23T06:00:00+01:00'})
        self.assertEqual(a.due(u, s, PLACES), [])                     # ta sama śnieżyca, prognoza się przesunęła
        u = dict(self.user, storms={'Szczyrk': '2026-12-20T06:00:00+01:00'})
        self.assertEqual(len(a.due(u, s, PLACES)), 1)                 # nowa śnieżyca

    def test_message(self):
        items = [dict(place=n, cm=c, start='2026-12-22T10:00', end='2026-12-23T08:00', day='2026-12-23')
                 for n, c in [('Chopok • Niżne Tatry', 35.4), ('Pilsko', 20), ('A', 18), ('B', 17), ('C', 16)]]
        m = a.message(items)
        self.assertEqual(m['title'], 'Śnieg: Chopok 35 cm')
        self.assertEqual(m['body'], '35 cm w 48 h (wt. i śr.). Też: Pilsko 20 cm, A 18 cm, B 17 cm i jeszcze 1.')
        self.assertIn('miejsce=Chopok%20%E2%80%A2%20Ni%C5%BCne%20Tatry&dzien=2026-12-23', m['url'])
        self.assertNotIn('–', m['body'] + m['title'])
        self.assertEqual(a.message(items[:1], 'en')['body'], '35 cm in 48 h (Tue to Wed).')

    def test_quiet_hours(self):
        self.assertFalse(a.in_window(datetime(2026, 12, 21, 5, 9)))
        self.assertTrue(a.in_window(datetime(2026, 12, 21, 6, 39)))
        self.assertFalse(a.in_window(datetime(2026, 12, 21, 21, 5)))


if __name__ == '__main__':
    unittest.main()
