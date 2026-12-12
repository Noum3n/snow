const b=(id,start,end,levels,published=start)=>({id,start,end,published,provider:'X',url:'u',problems:[],ratings:levels.map(level=>({level}))});
const av={SK:{error:null,regions:{'SK-05':[b('a','2026-12-11T23:00:00+00:00','2026-12-12T23:00:00+00:00',['moderate','considerable'])]}},
 PL:{error:'2026-12-12: URLError',regions:{}},CZ:{error:null,regions:{}}};
const f=(region,country,date,now='2026-12-12')=>avalancheFor(av,region,country,date,now);
let a=f('SK-05','SK','2026-12-12');
if(a.state!=='ok'||a.level!==3)throw Error('max level');
if(f(null,'PL','2026-12-12').state!=='none')throw Error('no coverage');
if(f('manual','PL','2026-12-12').state!=='manual')throw Error('manual');
if(f('PL-02','PL','2026-12-12').state!=='error')throw Error('fetch error');
if(f('CZ-04','CZ','2026-12-12').state!=='missing')throw Error('missing');
if(f('SK-05','SK','2026-12-13').state!=='notyet')throw Error('not yet');
if(f('SK-05','SK','2026-12-13','2026-12-13').state!=='expired')throw Error('expired');
if(avalancheFor(undefined,'SK-05','SK','2026-12-12','2026-12-12').state!=='error')throw Error('no data');
av.SK.regions['SK-05'].push(b('n','2026-12-12T16:00:00+00:00','2026-12-13T23:00:00+00:00',['low'],'2026-12-12T16:00:00+00:00'));
if(f('SK-05','SK','2026-12-13').level!==1)throw Error('next day');
if(!avalancheText(f('SK-05','SK','2026-12-12')).startsWith('Stopień 3'))throw Error('text');
