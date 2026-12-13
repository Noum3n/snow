import io, json, tempfile, unittest
from datetime import datetime, timezone
from pathlib import Path
import stations as st

NOW = datetime(2026, 12, 13, 5, 9, tzinfo=timezone.utc)


def opener_for(pages):
    """Fake urlopen: the first key contained in the URL decides the answer; missing -> HTTP 404."""
    def opener(req, timeout):
        for k, v in pages.items():
            if k in req.full_url:
                return io.BytesIO((v if isinstance(v, str) else json.dumps(v)).encode())
        raise OSError('404 ' + req.full_url)
    return opener


class Synop(unittest.TestCase):
    def test_snow_group(self):
        kasprowy = 'AAXX 13061 12650 11/80 23007 11137 21155 37883 48413 53007 60072 73887 82500 333 11090 21137 48055 70118 91014=='
        self.assertEqual(st.synop_snow(kasprowy), (55, None))
        # group 4.... before 333 is pressure, not snow
        self.assertEqual(st.synop_snow('AAXX 13061 12001 45483 83210 10007 40066 333 10022 20004=='), (None, None))
        self.assertEqual(st.synop_snow('AAXX 1 2 333 4/997=='), (0, 'trace'))
        self.assertEqual(st.synop_snow('AAXX 1 2 333 41998 70015=='), (0, 'patchy'))
        self.assertEqual(st.synop_snow('AAXX 1 2 333 4////=='), (None, None))
        self.assertEqual(st.synop_snow('AAXX 1 2 333 10022 555 40012=='), (None, None))

    def test_fetch_pl_falls_back_to_yesterday(self):
        coords = {'12650': ['Kasprowy Wierch', 49.233, 19.983, 1989]}
        y = '12650,2026,12,12,06,00,AAXX 12061 12650 11/80 333 48040=='
        out = st.fetch_pl(NOW, coords, opener_for({'begin=202612130600': '', 'begin=202612120600': y}))
        self.assertEqual(len(out), 1)
        self.assertEqual((out[0]['depth'], out[0]['at'], out[0]['id']), (40, '2026-12-12T06:00Z', 'PL12650'))


class Shmu(unittest.TestCase):
    def test_latest_value_per_station(self):
        folder = '<a href="aws1min%20-%202026-12-13%2006-00-00.json">x</a><a href="aws1min%20-%202026-12-13%2006-05-00.json">y</a>'
        doc = dict(data=[dict(ind_kli=11933, minuta='2026-12-13T06:04:00', sneh_pokr=45.5),
                         dict(ind_kli=11933, minuta='2026-12-13T06:00:00', sneh_pokr=40),
                         dict(ind_kli=11916, minuta='2026-12-13T06:04:00', sneh_pokr=None),
                         dict(ind_kli=99999, minuta='2026-12-13T06:04:00', sneh_pokr=3)])
        coords = {'11933': ['Štrbské Pleso', 49.1, 20.06, 1319], '11916': ['Chopok', 48.9, 19.6, 1995]}
        out = st.fetch_sk(NOW, coords, opener_for({'06-05-00': doc, '/20261213/': folder}))
        self.assertEqual([(s['name'], s['depth']) for s in out], [('Štrbské Pleso', 46)])


class Chmi(unittest.TestCase):
    def doc(self, values):
        return dict(data=dict(data=dict(header='STATION,ELEMENT,VTYPE,DT,VAL,FLAG,QUALITY', values=values)))

    def test_latest_depth_with_new_snow(self):
        v = [['s', 'SCE', '06:00', '2026-12-10T06:00:00Z', 30, '', 0],
             ['s', 'SCE', '06:00', '2026-12-11T06:00:00Z', 39, '', 0],
             ['s', 'SNO', '06:00', '2026-12-11T06:00:00Z', 19, '', 0],
             ['s', 'SCE', '06:00', '2026-12-12T06:00:00Z', '', '', 4]]
        self.assertEqual(st.chmi_values(self.doc(v)), ('2026-12-11T06:00:00Z', 39.0, 19.0, None))

    def test_unmeasurable_is_skipped(self):
        v = [['s', 'SCE', '06:00', '2026-12-10T06:00:00Z', 5, 'N', 0],
             ['s', 'SCE', '06:00', '2026-12-11T06:00:00Z', 0, 'U', 0]]
        self.assertEqual(st.chmi_values(self.doc(v)), ('2026-12-10T06:00:00Z', 5.0, None, 'patchy'))


class Matching(unittest.TestCase):
    def test_prefers_similar_height_and_marks_far(self):
        stations = [dict(lat=49.24, lon=19.98, elev=1989), dict(lat=49.30, lon=19.97, elev=857),
                    dict(lat=49.60, lon=19.90, elev=500)]
        places = [['Kasprowy', 'PL', 49.232, 19.982, 1980], ['Zakopane', 'PL', 49.29, 19.95, 900],
                  ['Far', 'PL', 49.50, 20.30, 600], ['None', 'PL', 52, 21, 100], ['No height', 'PL', 49.3, 19.97, None]]
        n = st.nearest(places, stations)
        self.assertEqual(n[0][0], 0); self.assertEqual(n[1][0], 1)
        self.assertEqual(n[2][3], 1)          # only a station beyond 25 km
        self.assertIsNone(n[3]); self.assertEqual(n[4][0], 1)

    def test_measured_never_raises_and_keeps_only_used_stations(self):
        places = [['Kasprowy', 'PL', 49.232, 19.982, 1980]]
        y = '12650,2026,12,13,06,00,AAXX 13061 12650 333 48055=='
        out = st.measured(places, NOW, opener_for({'ogimet': y}))
        self.assertEqual(out['errors']['PL'], None)
        self.assertTrue(out['errors']['SK'] and out['errors']['CZ'])
        self.assertEqual(len(out['stations']), 1); self.assertEqual(out['near'][0][:1], [0])


class Pairs(unittest.TestCase):
    def test_one_pair_per_station_and_day(self):
        s = [dict(id='PL12650', depth=55, at='2026-12-13T06:00Z', src='x'), dict(id='SK1', depth=4, at='2026-12-13T06:00+01:00', src='y')]
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / 'pairs.json'
            self.assertEqual(st.add_pairs(p, s, [60, None], '2026-12-13'), 1)
            self.assertEqual(st.add_pairs(p, s, [61, 5], '2026-12-13'), 2)
            self.assertEqual(json.loads(p.read_text())[0], ['2026-12-13', 'PL12650', 55, 60, 'x'])

    def test_utc_hour(self):
        self.assertEqual(st.to_utc_hour('2026-12-13T06:04:00+01:00'), '2026-12-13T05:00')
        self.assertEqual(st.to_utc_hour('2026-12-11T06:00:00Z'), '2026-12-11T06:00')


if __name__ == '__main__':
    unittest.main()
