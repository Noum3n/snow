import io, json, tempfile, unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest import mock
import resorts as r

NOW = datetime(2026, 12, 28, 5, tzinfo=timezone(timedelta(hours=1)))


def row(status, number, name, cm):
    return (f'<tr id="item_1"><td class="stav {status}"><img></td><td></td><td class="cislo"><span>{number}</span></td>'
            f'<td>{name}</td><td></td><td><img></td><td class="number">{cm}</td><td>1000</td></tr>')


class Readers(unittest.TestCase):
    def test_report(self):
        self.assertEqual(r.report([(67, 67, True), (152, 152, True), (96, 96, True), (10, 10, False)]), [67, 152, 96])
        self.assertEqual(r.report([(40, 40, False), (0, 0, False), (60, 60, False)]), [40, 60, 50])   # night: all closed
        self.assertEqual(r.report([(0, 20, True)]), [20, 20, 10])
        self.assertIsNone(r.report([(0, 0, False)]))          # closed without snow is no report, not 0 cm
        self.assertIsNone(r.report([(0, 5000, True)]))
        self.assertIsNone(r.report([]))

    def test_bialka(self):
        def run(cm, active): return {'object-type': 'ski-run', 'live': {'active': active, 'ice-sheet': cm}}
        got = r.bialka(json.dumps({'ski-run-6a': run('152', 1), 'ski-run-b1': run('80', 1), 'ski-run-k5': run('60', 0),
                                   'ski-run-9': run(None, 1), 'lift-1': {'object-type': 'lift'}}))
        self.assertEqual(got, {'Białka Tatrzańska, Kotelnica': [(152, 152, True)], 'Białka Tatrzańska, Bania': [(80, 80, True)],
                               'Białka Tatrzańska, Kaniówka': [(60, 60, False)]})

    def test_tmr(self):
        page = row('status-1', '3', 'Szczyrkowska II', 45) + row('status-2', '5', 'Bieńkula', 0) + row('status-1', '23', 'FIS COS', 40)
        self.assertEqual(r.tmr(r.szczyrk)(page), {'Szczyrk Mountain Resort': [(45, 45, True), (0, 0, False)], 'COS Szczyrk': [(40, 40, True)]})
        page = '<tr class="title"><td></td><td colspan="9">Tatranská Lomnica</td></tr>' + row('status-1', '1', 'Štart', 60) + \
               '<tr class="title"><td colspan="9">Starý Smokovec</td></tr>' + row('status-1', '13', 'Sánkarská dráha', 5) + row('status-1', '14', 'Lúka', 40)
        self.assertEqual(r.tmr(r.tatry)(page), {'Vysoké Tatry - Tatranská Lomnica': [(60, 60, True)], 'Starý Smokovec': [(40, 40, True)]})
        self.assertEqual([r.spindl('', n, '') for n in ('6c', '13', '20')],
                         ['Svatý Petr - Pláň', 'Skiareál Špindlerův Mlýn - Medvědín', None])

    def test_pkl(self):
        page = ('<tr><td>Czynna</td><td>Trasa 1</td><td>30-60cm</td><td></td></tr><tr><td>Nieczynna</td><td>Trasa 2</td><td>0-0cm</td><td></td></tr>'
                '<tr><td>Czynna</td><td>Trasa 3</td><td>-</td><td></td></tr>')
        self.assertEqual(r.pkl('X')(page), {'X': [(30, 60, True), (0, 0, False)]})

    def test_one(self):
        self.assertEqual(r.one('X', r'Snow height\s*')('<b>Snow height</b> <strong>60 &#8211; 120 cm</strong>'), {'X': [(60, 120, True)]})
        self.assertEqual(r.one('X', '', r'\s*Hĺbka snehu')('<i>5 cm</i> nový <div>60 cm</div><div>Hĺbka snehu</div>'), {'X': [(60, 60, True)]})
        self.assertEqual(r.one('X', 'Snow height')('nothing'), {'X': []})

    def test_polish_pages(self):
        page = ('<tr><td>I. Czerwona</td><td>40 - 50 cm</td><td><i class="ico-tak"></i></td></tr>'
                '<tr><td>III.</td><td>10 -15 cm</td><td><i class="ico-nie"></i></td></tr><tr><td>II.</td><td>-</td><td></td></tr>')
        self.assertEqual(r.jaworki(page), {'Arena narciarska Jaworki Homole': [(40, 50, True), (10, 15, False)]})
        self.assertEqual(r.swiniorka('trasa 950m (warunki / śnieg): <b>dobre / 30 cm</b> trasa 550m (warunki / śnieg): - / -'),
                         {'Stacja Narciarska Świniorka': [(30, 30, True)]})
        kiczera = next(s[3] for s in r.SOURCES if s[2] == 'kiczeraski.pl')
        self.assertEqual(kiczera('Pokrywa 10-50 cm Opady brak Wyciągi nieczynne'), {'Kiczera Ski': []})
        self.assertEqual(kiczera('Pokrywa 10-50 cm Opady brak Wyciągi czynne'), {'Kiczera Ski': [(10, 50, True)]})

    def test_names_are_in_the_catalog(self):
        names = [p[0] for p in json.loads((Path(r.__file__).parent/'public'/'places.json').read_text()) if p[7] == 'Zjazdowe' and p[9]]
        fixed = ['Białka Tatrzańska, Kotelnica', 'Białka Tatrzańska, Bania', 'Białka Tatrzańska, Kaniówka', 'Szczyrk Mountain Resort', 'COS Szczyrk',
                 'Jasna Low Tatras', 'Vysoké Tatry - Tatranská Lomnica', 'Štrbské Pleso', 'Starý Smokovec', 'Skiareál Špindlerův Mlýn - Medvědín',
                 'Svatý Petr - Pláň']
        for _, _, _, parse in r.SOURCES[5:]:
            fixed += parse('')
        self.assertEqual(len(fixed), 25)
        for n in fixed:
            self.assertEqual(names.count(n), 1, n)


class Reports(unittest.TestCase):
    def test_failure_keeps_last_report(self):
        sources = [('https://a/', 'https://a/', 'a', r.one('A', 'Snow ')), ('https://b/', 'https://b/', 'b', r.one('B', 'Snow '))]
        def opener(req, timeout, context):
            if req.full_url == 'https://b/':
                raise OSError('down')
            return io.BytesIO(b'Snow 50 cm')
        old = {'B': dict(cm=[70, 70, 70], at=(NOW - timedelta(days=3)).isoformat()), 'C': dict(cm=[9, 9, 9], at=(NOW - timedelta(days=4)).isoformat())}
        with tempfile.TemporaryDirectory() as d, mock.patch.object(r.time, 'sleep'):
            path = Path(d)/'resorts.json'
            path.write_text(json.dumps(old))
            got = r.reports(NOW, path, opener, sources)
            self.assertEqual(json.loads(path.read_text()), got['at'])
        self.assertEqual((got['at']['A']['cm'], got['at']['A']['url']), ([50, 50, 50], 'https://a/'))
        self.assertEqual(got['at']['B'], old['B'])            # keeps its own date
        self.assertNotIn('C', got['at'])
        self.assertEqual(got['errors'], {'https://b/': 'OSError'})

    def test_update_keeps_the_forecast(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d)/'data.json'
            p.write_text('{"at": "rano", "rows": [1], "resorts": {"at": {}}}')
            r.update(NOW, p, None, lambda now, path: dict(at={'A': 1}, errors={}))
            self.assertEqual(json.loads(p.read_text()), {'at': 'rano', 'rows': [1], 'resorts': {'at': {'A': 1}, 'errors': {}}})

    def test_one_retry(self):
        calls = []
        def opener(req, timeout, context):
            calls.append(1)
            if len(calls) == 1:
                raise OSError('busy')
            return io.BytesIO(b'ok')
        with mock.patch.object(r.time, 'sleep'):
            self.assertEqual(r.read('https://a/', opener), 'ok')


if __name__ == '__main__':
    unittest.main()
