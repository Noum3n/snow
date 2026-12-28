// Resort report replaces the model depth in the score; the model value stays visible; touring never uses it.
const t=[],n=72;for(let j=0;j<n;j++)t.push('2026-12-'+(27+Math.floor(j/24))+'T'+String(j%24).padStart(2,'0')+':00');
const row={hourly:{time:t,snowfall:Array(n).fill(0),snow_depth:Array(n).fill(0.01),temperature_2m:Array(n).fill(-4),wind_speed_10m:Array(n).fill(5),wind_gusts_10m:Array(n).fill(10),visibility:Array(n).fill(10000)}};
const d='2026-12-28',a=metrics(row,d,false),b=metrics(row,d,false,[67,152,96]),c=metrics(row,d,true,[67,152,96]);
if(a.depth!==1||a.rep!==null||!a.lowSnow||a.factor!==0.24)throw Error('model only');
if(b.depth!==96||b.natural!==1||b.lowSnow||b.factor!==1||b.rep[1]!==152||Math.round(b.points[1])!==16)throw Error('report');
if(b.score<=a.score*3)throw Error('score');
if(c.rep!==null||c.depth!==1||c.caps[0][1]!==0.2)throw Error('touring');
if(metrics(row,d,false,[5,10,10]).factor!==0.6)throw Error('thin report is limited too');
const rs={at:{Kotelnica:{cm:[67,152,96]}}},p=(name,type)=>[name,'PL',49,20,800,'','',type];
if(reportFor(rs,p('Kotelnica','Zjazdowe')).cm[2]!==96||reportFor(rs,p('Kotelnica','Skitury'))||reportFor(rs,p('Inny','Zjazdowe'))||reportFor(undefined,p('Kotelnica','Zjazdowe')))throw Error('reportFor');
if(range([60,60,60])!=='60'||range([67,152,96])!=='67-152')throw Error('range');
