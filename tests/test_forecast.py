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
            with self.assertRaises(ValueError): f.reserve(p,'2026-12-13',f.LIMIT_DAY+1)
    def test_snapshot(self):
        h={k:[0] for k in f.FIELDS.split(',')}
        h['time']=['2026-12-19T09:00']
        def check(): return f.snapshot(['a'],[{'hourly':h}],datetime.now())
        self.assertEqual(check()['rows'][0]['hourly']['snow_depth'],[0])
        h['snow_depth']=[None]
        with self.assertRaises(ValueError): check()
        with self.assertRaises(ValueError): f.snapshot(['a'],[],datetime.now())

class Fetch(unittest.TestCase):
    def test_chunks_and_rounding(self):
        import io, json as j
        from urllib.parse import urlparse, parse_qs
        calls=[]
        def opener(req,timeout):
            q=parse_qs(urlparse(req.full_url).query); calls.append(q)
            n=len(q['latitude'][0].split(','))
            h=dict(time=['t0','t1'],snowfall=[0.123,1],snow_depth=[0.456,None],temperature_2m=[-3.21,0],
                   wind_speed_10m=[12.6,0],wind_gusts_10m=[40.4,0],visibility=[24140.0,100])
            return io.BytesIO(j.dumps([dict(hourly=h)]*n if n>1 else dict(hourly=h)).encode())
        old=f.CHUNK; f.CHUNK=2
        try:
            places=[['a','PL',49,20,800]]*3+[['b','PL',49,20,None]]
            rows=f.fetch(places,opener,pause=0)
        finally: f.CHUNK=old
        self.assertEqual(len(calls),3); self.assertNotIn('elevation',calls[2]); self.assertIn('elevation',calls[0])
        d=f.snapshot(places,rows,datetime.now())
        self.assertEqual(d['time'],['t0','t1']); self.assertNotIn('time',d['rows'][0]['hourly'])
        h=d['rows'][3]['hourly']
        self.assertEqual((h['snowfall'][0],h['snow_depth'][0],h['temperature_2m'][0],h['wind_speed_10m'][0],h['visibility'][0]),(0.1,0.46,-3.2,13,24100))
    def test_broken_rows(self):
        ok={'hourly':dict({k:[1] for k in f.FIELDS.split(',')},time=['t'])}
        bad={'hourly':dict({k:[None] for k in f.FIELDS.split(',')},time=['t'])}
        d=f.snapshot(['x']*11,[ok]*10+[bad],datetime.now())
        self.assertEqual(d['broken'],1); self.assertEqual(d['rows'][10]['hourly']['snow_depth'],[None])
        with self.assertRaises(ValueError): f.snapshot(['x']*5,[ok]*4+[bad],datetime.now())

class Levels(unittest.TestCase):
    P=[['big','PL',49,20,1500,'','','Zjazdowe',None,1,[1000,2000]],['flat','PL',49,20,650,'','','Zjazdowe',None,1,[620,680]],
       ['hidden','PL',49,20,900,'','','Zjazdowe',None,0,[700,1100]],['unknown','PL',49,20,900,'','','Zjazdowe',None,1,None],
       ['tour','PL',49,20,1900,'','','Skitury',None,1]]
    def test_points(self):
        got=f.level_points(self.P)
        self.assertEqual([(i,lo[4],hi[4]) for i,lo,hi in got],[(0,1000,2000)])
    def test_levels(self):
        import io, json as j
        from urllib.parse import urlparse, parse_qs
        times=[f'2026-12-{d:02d}T{h:02d}:00' for d in (24,25,26) for h in range(24)]
        def opener(req,timeout):
            q=parse_qs(urlparse(req.full_url).query); self.assertEqual(q['elevation'],['1000,2000'])
            def loc(s,last=1):
                h={k:[1]*72 for k in f.FIELDS.split(',')}
                h.update(time=times,snowfall=[s]*71+[last]); return dict(hourly=h)
            hi=loc(1.0); hi['hourly']['snowfall'][24+20]=None
            return io.BytesIO(j.dumps([loc(0.5),hi]).encode())
        r=f.levels(f.level_points(self.P),datetime(2026,12,25,5),opener,pause=0)
        self.assertEqual(len(r['days']),8)
        self.assertEqual(r['at']['0'][0][:3],[[12.0,100,1],[12.0,100,1],None])
        self.assertEqual(r['at']['0'][1][:2],[[24,100,1],None])     # a missing hour is no data, not zero
    def run_update(self, limit, broken=False):
        import json as j
        from unittest import mock
        import resorts, stations as st
        with tempfile.TemporaryDirectory() as d:
            d=Path(d); (d/'places.json').write_text(j.dumps(self.P))
            calls=[]
            def fetch(places,*a):
                calls.append(len(places))
                if broken and len(calls)==2: raise OSError('down')
                h={k:[1]*24 for k in f.FIELDS.split(',')}; h['time']=[f'2026-12-25T{x:02d}:00' for x in range(24)]
                return [dict(hourly=dict(h)) for _ in places]
            with mock.patch.multiple(f,PUBLIC=d,ROOT=d,LIMIT_DAY=limit,fetch=fetch,avalanche=lambda now:{}), \
                 mock.patch.object(resorts,'reports',lambda n,p:dict(at={},errors={})), \
                 mock.patch.object(f.time,'sleep'), mock.patch.object(st,'measured',lambda p,n:dict(stations=[],errors={})):
                f.update()
            return calls, j.loads((d/'data.json').read_text()), sum(j.loads((d/'usage.json').read_text()).values())
    def test_extra_never_blocks_forecast(self):
        calls,data,used=self.run_update(7); self.assertEqual((calls,used),([5,2],7)); self.assertIn('levels',data)
        calls,data,used=self.run_update(6); self.assertEqual((calls,used),([5],5)); self.assertNotIn('levels',data)
        calls,data,used=self.run_update(7,True); self.assertEqual(len(data['rows']),5); self.assertNotIn('levels',data)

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
