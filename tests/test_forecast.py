import unittest, tempfile
from pathlib import Path
from datetime import datetime
import forecast as f

class Tests(unittest.TestCase):
    def test_limit(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'usage.json'
            f.reserve(p,'2026-12-12',8)
            with self.assertRaises(ValueError): f.reserve(p,'2026-12-12',8)
            with self.assertRaises(ValueError): f.reserve(p,'2026-12-13',601)
    def test_snapshot(self):
        h={k:[0] for k in f.FIELDS.split(',')}
        h['time']=['2026-12-19T09:00']
        def check(): return f.snapshot(['a'],[{'hourly':h}],datetime.now())
        self.assertEqual(check()['rows'][0]['hourly']['snow_depth'],[0])
        h['snow_depth']=[None]
        with self.assertRaises(ValueError): check()
        with self.assertRaises(ValueError): f.snapshot(['a'],[],datetime.now())

class Avalanche(unittest.TestCase):
    doc={'bulletins':[{'bulletinID':'b1','publicationTime':'2026-12-11T16:00:00+00:00',
        'validTime':{'startTime':'2026-12-11T23:00:00+00:00','endTime':'2026-12-12T23:00:00+00:00'},
        'regions':[{'regionID':'SK-05','name':'Nízke Tatry - západ'},{'regionID':'SK-06','name':'Veľká Fatra'}],
        'dangerRatings':[{'mainValue':'moderate','validTimePeriod':'all_day','elevation':{'upperBound':'treeline'}}],
        'avalancheProblems':[{'problemType':'wind_slab'}],
        'source':{'provider':{'name':'SLP+HZS','website':'https://avalanches.sk/'}}}]}
    def test_parse(self):
        r=f.bulletins(self.doc,'now')
        self.assertEqual(set(r),{'SK-05','SK-06'})
        b=r['SK-05'][0]
        self.assertEqual((b['ratings'][0]['level'],b['ratings'][0]['below'],b['url'],b['problems']),('moderate','treeline','https://avalanches.sk/',['wind_slab']))
    def test_fetch_errors_do_not_stop(self):
        import io, json as j
        from urllib.error import HTTPError
        def opener(req,timeout):
            if '-SK' in req.full_url and '12-12' in req.full_url: return io.BytesIO(j.dumps(self.doc).encode())
            if '-PL' in req.full_url: raise OSError('down')
            raise HTTPError(req.full_url,404,'nf',None,None)
        r=f.avalanche(datetime(2026,12,12,18),opener)
        self.assertIsNone(r['SK']['error']); self.assertIn('SK-05',r['SK']['regions'])
        self.assertIsNone(r['CZ']['error']); self.assertEqual(r['CZ']['regions'],{})
        self.assertIn('OSError',r['PL']['error'])
