'use strict';
const el=id=>document.getElementById(id);
const day={},limit=el('limit'),originInput=el('start'),view=el('view');
const tz='Europe/Warsaw';
const today=new Date().toLocaleDateString('sv-SE',{timeZone:tz});
const dates=Array.from({length:8},(_,i)=>new Date(Date.parse(today+'T12:00Z')+86400000*i).toISOString().slice(0,10));
const dayShort=(d,i)=>i===0?'dziś':new Date(d+'T12:00Z').toLocaleDateString('pl-PL',{weekday:'short',timeZone:tz});
const dayLong=d=>new Date(d+'T12:00Z').toLocaleDateString('pl-PL',{weekday:'long',day:'numeric',month:'numeric',timeZone:tz});
const dayName=i=>['Dziś','Jutro','Pojutrze'][i]||dayLong(dates[i]);
const f1=x=>x.toFixed(1).replace('.',',');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
day.value=today;
let places=[],data=null,message='';
const memory=new Map();
const read=k=>{if(memory.has(k))return memory.get(k);try{return localStorage.getItem('gs:'+k)}catch{return null}};
const write=(k,v)=>{memory.set(k,String(v));try{localStorage.setItem('gs:'+k,v)}catch{}};
const ui={view:read('view')||'odp',mode:read('mode')||'Zjazdowe',win:'72',met:'fresh',cell:null,mapDay:1,mapSel:null,mapAll:true};
originInput.value=read('start')||originInput.value;
function metrics(row,date,tour){
 const h=row?.hourly, i=h?.time.indexOf(date+'T09:00');
 if(!(i>=24)||h.time[i+6]!==date+'T15:00') return null;
 const snow=h.snowfall.slice(i-23,i+1), gust=h.wind_gusts_10m.slice(i,i+7);
 const depth=h.snow_depth[i],temp=h.temperature_2m[i],wind=h.wind_speed_10m[i],vis=h.visibility[i];
 if(![...snow,...gust,depth,temp,wind,vis].every(Number.isFinite))return null;
 const fresh=snow.reduce((a,b)=>a+b,0), weights=tour?[30,25,10,7,8,5]:[20,15,15,5,5,15];
 const peak=Math.max(...gust);
 const points=[fresh/20,depth/1.2,1-Math.abs(temp+4)/14,1-wind/60,1-peak/90,vis/10000].map((x,j)=>weights[j]*Math.max(0,Math.min(1,x)));
 const sum=xs=>xs.reduce((a,b)=>a+b,0);
 return {fresh,depth:depth*100,temp,gust:peak,wind,vis,weights,points,score:100*sum(points)/sum(weights)};
}
const LEVELS={low:[1,'niski'],moderate:[2,'umiarkowany'],considerable:[3,'znaczny'],high:[4,'wysoki'],very_high:[5,'bardzo wysoki'],no_snow:[0,'brak śniegu'],no_rating:[0,'brak oceny']};
const PROBLEMS={new_snow:'świeży śnieg',wind_slab:'śnieg przewiany',persistent_weak_layers:'słabe warstwy trwałe',wet_snow:'mokry śnieg',gliding_snow:'śnieg ślizgający się',cornices:'nawisy',favourable_situation:'sytuacja korzystna'};
function avalancheFor(av,region,country,date,now){
 if(!region)return {state:'none'};
 if(region==='manual')return {state:'manual'};
 const c=av?.[country];
 if(!c)return {state:'error',why:'brak danych o komunikatach'};
 const list=c.regions?.[region]||[];
 if(!list.length)return c.error?{state:'error',why:c.error}:{state:'missing'};
 const t=Date.parse(date+'T12:00:00+01:00');
 const hit=list.filter(b=>Date.parse(b.start)<=t&&t<Date.parse(b.end)).sort((a,b)=>Date.parse(b.published)-Date.parse(a.published))[0];
 const last=list.reduce((a,b)=>Date.parse(b.end)>Date.parse(a.end)?b:a);
 if(!hit)return {state:t>Date.parse(last.end)&&date===now?'expired':t>Date.parse(last.end)?'notyet':'missing',b:last};
 const levels=hit.ratings.map(r=>LEVELS[r.level]?.[0]??0);
 return {state:'ok',b:hit,level:Math.max(0,...levels)};
}
function avalancheText(a){
 const when=x=>new Date(x).toLocaleString('pl-PL',{timeZone:tz,day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'});
 switch(a.state){
  case 'ok':return 'Stopień '+a.level+' ('+(Object.values(LEVELS).find(v=>v[0]===a.level)?.[1]||'?')+') • ważny do '+when(a.b.end);
  case 'none':return 'Brak komunikatu lawinowego dla tego rejonu.';
  case 'manual':return 'Komunikat nie jest pobierany automatycznie. Sprawdź u źródła.';
  case 'expired':return 'Komunikat wygasł '+when(a.b.end)+'. Nowego jeszcze nie pobrano.';
  case 'notyet':return 'Komunikat na ten dzień jeszcze nie wydany. Ostatni ważny do '+when(a.b.end)+'.';
  case 'missing':return 'Brak komunikatu dla tego rejonu na ten dzień.';
  default:return 'Błąd pobrania komunikatu ('+a.why+'). Sprawdź u źródła.';
 }
}
function avalancheBox(p){
 const a=avalancheFor(data?.avalanche,p[8],p[1],day.value,today);
 const elev=r=>r.above?' powyżej '+(r.above==='treeline'?'granicy lasu':r.above+' m'):r.below?' poniżej '+(r.below==='treeline'?'granicy lasu':r.below+' m'):'';
 const period=r=>r.period==='earlier'?' (rano)':r.period==='later'?' (po południu)':'';
 const details=a.state==='ok'?'<ul>'+a.b.ratings.map(r=>'<li>'+(LEVELS[r.level]?LEVELS[r.level][0]+' '+LEVELS[r.level][1]:r.level)+elev(r)+period(r)+'</li>').join('')+'</ul>'+
  (a.b.problems.length?'<small>Problemy: '+a.b.problems.map(x=>PROBLEMS[x]||x).join(', ')+'</small><br>':'')+
  '<small>'+(a.b.region||p[8])+' • '+(a.b.provider||'')+' • wydany '+new Date(a.b.published).toLocaleString('pl-PL',{timeZone:tz})+' • pobrano '+new Date(a.b.fetched).toLocaleString('pl-PL',{timeZone:tz})+'</small>':'';
 const link=a.b?.url||p[6];
 return '<div class="box"><h3>Komunikat lawinowy</h3><p class="'+(a.state==='ok'?'':'notice')+'">'+avalancheText(a)+'</p>'+details+
  '<p><a target="_blank" rel="noopener" href="'+link+'">Oficjalny komunikat ↗</a></p><small>Źródło: biuletyny EAWS (avalanche.report). Aplikacja nie ocenia bezpieczeństwa.</small></div>';
}
const PAL=['#EEF1EE','#CFE3F5','#8DBDE8','#2F6DB5','#164F96'];
const MET={fresh:{l:'Świeży śnieg',u:'cm w 24 h do 9:00',k:'fresh',th:[0.5,2,5,10],fmt:x=>x<0.5?'0':x<10?f1(x):String(Math.round(x))},
 depth:{l:'Pokrywa',u:'cm pokrywy (model)',k:'depth',th:[10,20,35,60],fmt:x=>String(Math.round(x))},
 score:{l:'Wynik',u:'punkty na 100',k:'score',th:[35,45,55,65],fmt:x=>String(Math.round(x))}};
const level=(x,th)=>th.filter(t=>x>=t).length;
// Places of one type with forecast metrics for all 8 days, filtered by the travel limit.
function entries(type){
 const tour=type==='Skitury',max=Number(limit.value)>0?Number(limit.value):Infinity;
 return places.map((p,i)=>{
  const key=originInput.value.trim()+'|'+p[0],mins=Number(read(key))||null;
  return {p,i,key,mins,tour,ms:dates.map(d=>metrics(data?.rows[i],d,tour))};
 }).filter(x=>x.p[7]===type&&(!x.mins||x.mins<=max)).map(x=>Object.assign(x,{unknown:max!==Infinity&&!x.mins}));
}
// Best place-and-day pairs for the chosen window. Places with unknown travel time and missing data are left out.
function bestPairs(list,days){
 const out=[];
 for(const e of list)if(!e.unknown)for(const di of days)if(e.ms[di])out.push({e,di,m:e.ms[di]});
 return out.sort((a,b)=>b.m.score-a.m.score);
}
function avChip(e,di){
 const a=avalancheFor(data?.avalanche,e.p[8],e.p[1],dates[di],today);
 if(a.state==='ok'){const c=['#EEF1EE','#CCFF66','#FFE94D','#FF9900','#E52A2A','#1a1a1a'][a.level]||'#fff';return '<span class="chip" style="background:'+c+';border-color:'+c+';color:'+(a.level>=4?'#fff':'#121A21')+'">lawiny '+a.level+'</span>'}
 return '<span class="chip">'+({none:'bez komunikatu',manual:'komunikat u źródła',error:'błąd pobrania'}[a.state]||'brak na ten dzień')+'</span>';
}
const pill=(label,on,attr)=>'<button '+attr+' aria-pressed="'+on+'">'+label+'</button>';
function hiddenNote(list,all){
 const unknown=all.filter(e=>e.unknown),none=all.filter(e=>!e.unknown&&e.ms.slice(0,3).every(m=>!m));
 let s='';
 if(unknown.length)s+='<p class="note">Bez czasu dojazdu, poza rankingiem: '+unknown.map(e=>'<a href="#" data-open="'+e.i+'">'+esc(e.p[0])+'</a>').join(', ')+'. Wpisz czas w szczegółach miejsca.</p>';
 if(none.length)s+='<p class="note">Brak pełnej prognozy: '+none.map(e=>'<a href="#" data-open="'+e.i+'">'+esc(e.p[0])+'</a>').join(', ')+'.</p>';
 return s;
}
function renderOdp(){
 const all=entries(ui.mode),days=ui.win==='72'?[0,1,2]:[Number(ui.win)];
 const pairs=bestPairs(all,days);
 let s='<div class="pills">'+[['72','72 h'],['0','Dziś'],['1','Jutro'],['2','Pojutrze']].map(([k,l])=>pill(l,ui.win===k,'data-win="'+k+'"')).join('')+'</div>';
 if(!pairs.length)return s+'<div class="card"><b>Brak danych do rankingu.</b><p class="note">'+esc(message)+'</p></div>'+hiddenNote(all,all);
 const b=pairs[0],m=b.m,e=b.e;
 const sameDay=all.filter(x=>!x.unknown&&x.ms[b.di]).map(x=>x.ms[b.di].fresh).sort((x,y)=>y-x);
 const why=[sameDay[0]===m.fresh&&m.fresh>0?'Najwięcej świeżego śniegu tego dnia'+(sameDay.length>1?' (następne miejsce: '+f1(sameDay[1])+' cm)':''):'Świeży śnieg '+f1(m.fresh)+' cm, najlepszy bilans wszystkich warunków',
  'Pokrywa '+Math.round(m.depth)+' cm (model, nie pomiar)',
  Math.round(m.temp)+'°C o 9:00, porywy do '+Math.round(m.gust)+' km/h'+(m.gust>=60?', silny wiatr':''),
  m.vis>=10000?'Dobra widoczność rano':m.vis<1000?'Słaba widoczność rano (mgła lub opad)':'Widoczność rano '+f1(m.vis/1000)+' km'];
 s+='<div class="card"><div class="blue" style="font-size:14px;font-weight:600">'+(ui.win==='72'?'Najlepiej w ciągu 72 h':'Najlepiej '+dayName(b.di).toLowerCase())+'</div>'+
  '<div class="hero-name">'+esc(e.p[0])+'</div><div class="small">'+dayName(b.di)+', '+dayLong(dates[b.di])+' · '+e.p[1]+' · '+e.p[4]+' m'+(e.mins?' · '+e.mins+' min':'')+'</div>'+
  '<div class="big"><b>'+f1(m.fresh)+'</b><span>cm świeżego śniegu<br><span class="small">w 24 h do 9:00 (model)</span></span></div>'+
  '<ul class="why">'+why.map(x=>'<li>'+x+'</li>').join('')+'</ul>'+
  '<div class="scorebar"><span>Wynik warunków</span><b>'+Math.round(m.score)+' / 100</b></div>'+
  '<p style="margin:12px 0 0"><button class="btn" data-open="'+e.i+'" data-day="'+b.di+'">Szczegóły i prognoza godzinowa</button></p></div>';
 s+='<div class="kicker">Kiedy w tym miejscu</div><div class="when3">'+[0,1,2].map(di=>{const x=e.ms[di];
  return '<button class="'+(di===b.di?'on':'')+'" data-win="'+di+'"><div class="bar"><i style="height:'+(x?Math.max(4,Math.min(60,x.fresh*4)):0)+'px;opacity:'+(di===b.di?1:.35)+'"></i></div><b>'+(x?f1(x.fresh)+' cm':'brak danych')+'</b><span class="small">'+dayName(di)+(x?' · '+Math.round(x.score)+' pkt':'')+'</span></button>'}).join('')+'</div>';
 const seen=new Set([e.i]),alts=[];
 for(const c of pairs)if(!seen.has(c.e.i)&&alts.length<3){seen.add(c.e.i);alts.push(c)}
 if(alts.length)s+='<div class="kicker">Inne dobre opcje</div>'+alts.map(c=>'<button class="alt" data-open="'+c.e.i+'" data-day="'+c.di+'"><span><b style="font-weight:600">'+esc(c.e.p[0])+'</b><br><span class="small">'+dayName(c.di)+' · '+f1(c.m.fresh)+' cm świeżego · pokrywa '+Math.round(c.m.depth)+' cm</span></span><b>'+Math.round(c.m.score)+' pkt</b></button>').join('');
 day.value=dates[b.di];
 s+=e.tour?avalancheBox(e.p):'<div class="warnbox note">Otwarcie tras: brak potwierdzenia. Pokrywa to śnieg naturalny z modelu. Sprawdź u operatora.</div>';
 return s+hiddenNote(all,all);
}
function blocksFor(i,date){
 const h=data?.rows[i]?.hourly;if(!h)return '';
 const at=h.time.indexOf(date+'T00:00');if(at<0||h.time[at+23]!==date+'T23:00')return '';
 return '<p class="small">Opad śniegu w ciągu dnia (cm na 6 h)</p><div class="blocks">'+['0-6','6-12','12-18','18-24'].map((t,k)=>{
  const xs=h.snowfall.slice(at+k*6,at+k*6+6),ok=xs.every(Number.isFinite),v=ok?xs.reduce((a,b)=>a+b,0):null;
  return '<div><i style="height:'+(ok?Math.max(3,Math.min(40,v*8)):0)+'px"></i>'+t+' · '+(ok?f1(v):'brak')+'</div>'}).join('')+'</div>';
}
function facts(m){
 return '<div class="facts">'+[['Świeży 24 h',f1(m.fresh)+' cm'],['Pokrywa',Math.round(m.depth)+' cm'],['Temp. 9:00',Math.round(m.temp)+'°C'],['Porywy',Math.round(m.gust)+' km/h'],['Widoczność',(m.vis>=10000?Math.round(m.vis/1000):f1(m.vis/1000))+' km'],['Wynik',Math.round(m.score)+' / 100']].map(([l,v])=>'<div>'+l+'<b>'+v+'</b></div>').join('')+'</div>';
}
function renderTydz(){
 const M=MET[ui.met],all=entries(ui.mode);
 const best=e=>Math.max(-1,...e.ms.slice(0,3).map(m=>m?m.score:-1));
 const list=all.slice().sort((a,b)=>best(b)-best(a));
 if(!list.length)return '<p>Brak miejsc w limicie.</p>';
 const sel=ui.cell&&list.some(e=>e.i===ui.cell[0])?ui.cell:[list[0].i,1];
 let s='<div class="pills">'+Object.entries(MET).map(([k,o])=>pill(o.l,ui.met===k,'data-met="'+k+'"')).join('')+'</div>';
 s+='<div class="grid"><div class="hd small" style="text-align:left">'+M.u+'</div>'+dates.map((d,i)=>'<div class="hd'+(i>=3?' pre':'')+'">'+dayShort(d,i)+'<b>'+d.slice(-2)+'</b></div>').join('');
 for(const e of list){
  s+='<div class="nm">'+esc(e.p[0].split(' • ')[0])+'<small>'+e.p[1]+' · '+e.p[4]+' m'+(e.unknown?' · dojazd ?':e.mins?' · '+e.mins+' min':'')+'</small>'+(e.tour?'<span>'+avChip(e,0)+'</span>':'')+'</div>';
  s+=e.ms.map((m,di)=>{
   const on=sel[0]===e.i&&sel[1]===di;
   if(!m)return '<button class="cell na'+(on?' sel':'')+'" data-cell="'+e.i+','+di+'" aria-label="'+esc(e.p[0])+', '+dayLong(dates[di])+': brak danych">brak</button>';
   const x=m[M.k],L=level(x,M.th);
   return '<button class="cell'+(di>=3?' pre-h':'')+(on?' sel':'')+'" data-cell="'+e.i+','+di+'" style="background-color:'+PAL[L]+';color:'+(L>=3?'#fff':'#121A21')+'" aria-label="'+esc(e.p[0])+', '+dayLong(dates[di])+': '+M.fmt(x)+' '+M.u+'">'+M.fmt(x)+'</button>'}).join('');
 }
 s+='</div><div class="legend">'+PAL.map((c,i)=>'<span><i style="background:'+c+'"></i>'+(i===0?'<'+M.th[0]:M.th[i-1]+'+')+'</span>').join('')+'<span><i class="pre-h" style="background-color:#8DBDE8"></i>wstępna</span><span><i class="na"></i>brak danych</span></div>';
 const e=list.find(x=>x.i===sel[0]),di=sel[1],m=e.ms[di];
 day.value=dates[di];
 s+='<div class="card"><div class="blue small" style="font-weight:700">'+(dayName(di)+', '+dayLong(dates[di])).toUpperCase()+(di>=3?' · PROGNOZA WSTĘPNA':'')+'</div><div style="font-size:22px;font-weight:700;letter-spacing:-.5px">'+esc(e.p[0])+'</div>'+
  (m?facts(m):'<p class="note">Brak pełnej prognozy na ten dzień.</p>')+blocksFor(e.i,dates[di])+'<button class="btn" data-open="'+e.i+'" data-day="'+di+'">Szczegóły</button></div>';
 if(e.tour)s+=avalancheBox(e.p);
 return s+'<p class="note">Dotknij komórki, aby zobaczyć szczegóły. Kolor nie ocenia bezpieczeństwa. Pole „brak” to brak danych, nie zero.</p>';
}
// Approximate PL/SK border (lon, lat), drawn only as orientation.
const BORDER=[[18.85,49.52],[19.0,49.4],[19.2,49.41],[19.35,49.5],[19.47,49.6],[19.53,49.575],[19.67,49.42],[19.8,49.37],[19.79,49.27],[19.88,49.2],[20.0,49.2],[20.09,49.18],[20.13,49.25],[20.19,49.32],[20.31,49.4],[20.4,49.41],[20.49,49.42],[20.6,49.39],[20.75,49.42],[20.9,49.3],[21.1,49.37],[21.3,49.44],[21.6,49.43],[21.85,49.38],[22.05,49.21],[22.4,49.1],[22.56,49.08]];
function renderMapa(){
 const types=ui.mapAll?['Zjazdowe','Skitury']:[ui.mode];
 const all=types.flatMap(entries);
 const di=ui.mapDay;day.value=dates[di];
 let s='<div class="pills days">'+dates.map((d,i)=>'<button data-mday="'+i+'" aria-pressed="'+(i===di)+'" class="'+(i>=3?'pre':'')+'" aria-label="'+dayLong(d)+'">'+dayShort(d,i)+'<b>'+d.slice(-2)+'</b></button>').join('')+'</div>';
 s+='<label style="display:flex;gap:8px;align-items:center;font-size:13px;margin:4px 0"><input type="checkbox" id="mapAll" style="width:20px;height:20px" '+(ui.mapAll?'checked':'')+'> Pokaż ośrodki i skitury razem</label>';
 if(!all.length)return s+'<p>Brak miejsc w limicie.</p>';
 const main=all.filter(e=>e.p[3]>=18),west=all.filter(e=>e.p[3]<18);
 const top=all.slice().sort((a,b)=>(b.ms[di]?.fresh??-1)-(a.ms[di]?.fresh??-1))[0];
 const sel=all.find(e=>e.i===ui.mapSel)||top;
 const dot=(e,cls,style)=>{const m=e.ms[di],x=m?m.fresh:null,L=m?level(x,[0.5,2,5,10]):0,d=Math.round(30+(m?Math.min(26,x*2):0));
  return '<button class="pt '+cls+(e===sel?' sel':'')+'" data-msel="'+e.i+'" style="'+style(d)+'" aria-label="'+esc(e.p[0])+': '+(m?f1(x)+' cm świeżego śniegu':'brak danych')+'"><i style="width:'+d+'px;height:'+d+'px;border-radius:'+(e.tour?'9px':'50%')+';background:'+(m?PAL[L]:'#D9DDD8')+';color:'+(L>=3?'#fff':'#121A21')+'">'+(m?(x<10?f1(x):Math.round(x)):'?')+'</i><span>'+esc(e.p[0].split(' • ')[0])+'</span></button>'};
 if(main.length){
  const W=Math.max(300,Math.min(560,view.clientWidth-24)),lons=main.map(e=>e.p[3]),lats=main.map(e=>e.p[2]);
  const k=Math.cos(49.5*Math.PI/180),pad=0.12;
  let x0=Math.min(...lons)-pad,x1=Math.max(...lons)+pad,y0=Math.min(...lats)-pad,y1=Math.max(...lats)+pad;
  if((x1-x0)<0.8){const c=(x0+x1)/2;x0=c-0.4;x1=c+0.4}
  const sc=(W-60)/((x1-x0)*k),H=Math.max(320,Math.min(560,(y1-y0)*sc+60));
  const P=(lon,lat)=>[30+(lon-x0)*k*sc,H/2-((lat-(y0+y1)/2)*sc)];
  const pts=main.map(e=>({e,xy:P(e.p[3],e.p[2])}));
  for(let n=0;n<40;n++)for(const a of pts)for(const b of pts)if(a!==b){const dx=b.xy[0]-a.xy[0],dy=b.xy[1]-a.xy[1],d=Math.hypot(dx,dy)||1;if(d<34){const f=(34-d)/2;a.xy[0]-=dx/d*f;a.xy[1]-=dy/d*f;b.xy[0]+=dx/d*f;b.xy[1]+=dy/d*f}}
  const line=BORDER.map(([lo,la])=>P(lo,la).map(Math.round).join(',')).join(' ');
  const lab=(t,lo,la)=>{const [x,y]=P(lo,la);return x>0&&x<W-60&&y>10&&y<H-20?'<div class="lab" style="left:'+x+'px;top:'+y+'px">'+t+'</div>':''};
  s+='<div id="map" style="height:'+H+'px"><svg width="'+W+'" height="'+H+'" aria-hidden="true"><polyline points="'+line+'" fill="none" stroke="#9AA6AE" stroke-width="1.5" stroke-dasharray="5 4"/></svg>'+
   lab('POLSKA',x0+0.05,y1-0.05)+lab('SŁOWACJA',(x0+x1)/2-0.15,y0+0.06)+
   pts.map(({e,xy})=>{const left=xy[0]>W*0.72;return dot(e,left?'l':'',d=>'top:'+(xy[1]-d/2)+'px;'+(left?'right:'+(W-xy[0]-d/2):'left:'+(xy[0]-d/2))+'px')}).join('')+'</div>';
 }
 if(west.length)s+='<div class="kicker">Karkonosze i Sudety (poza mapą, na zachodzie)</div><div style="display:flex;gap:14px;flex-wrap:wrap">'+west.map(e=>dot(e,'',()=>'position:relative')).join('')+'</div>';
 s+='<div class="legend"><span><i style="border-radius:50%;background:#8DBDE8"></i>ośrodek</span><span><i style="background:#8DBDE8"></i>skitury</span><span>Liczba i kolor: świeży śnieg w cm (24 h do 9:00). Granica i położenie orientacyjne.</span></div>';
 const m=sel.ms[di];
 s+='<div class="card"><div class="blue small" style="font-weight:700">'+(dayName(di)+', '+dayLong(dates[di])).toUpperCase()+(di>=3?' · PROGNOZA WSTĘPNA':'')+'</div><div style="font-size:22px;font-weight:700;letter-spacing:-.5px">'+esc(sel.p[0])+'</div><div class="small">'+(sel.tour?'Skitury':'Ośrodek')+' · '+sel.p[1]+' · '+sel.p[4]+' m</div>'+
  (m?facts(m):'<p class="note">Brak pełnej prognozy na ten dzień.</p>')+'<button class="btn" data-open="'+sel.i+'" data-day="'+di+'">Szczegóły</button></div>';
 s+=sel.tour?avalancheBox(sel.p):'<div class="warnbox note">Otwarcie tras: brak potwierdzenia, sprawdź u operatora.</div>';
 return s+hiddenNote(all,all);
}
function showPlace(i,di){
 const p=places[i],tour=p[7]==='Skitury',dialog=el('detail'),h=data?.rows[i]?.hourly;
 day.value=dates[di];
 const key=originInput.value.trim()+'|'+p[0],mins=Number(read(key))||null,m=metrics(data?.rows[i],day.value,tour);
 const url='https://www.google.com/maps/dir/?api=1&travelmode=driving&origin='+encodeURIComponent(originInput.value)+'&destination='+encodeURIComponent(p[5]);
 const hourly=(h?.time||[]).map((t,j)=>{
  if(t.slice(0,10)!==day.value||t.slice(11,13)<'07'||t.slice(11,13)>'17')return '';
  const value=(k,n,u)=>Number.isFinite(h[k]?.[j])?h[k][j].toFixed(n).replace('.',',')+u:'brak';
  return '<div>'+t.slice(11)+'<b>'+value('temperature_2m',0,'°')+'</b>'+value('snowfall',1,' cm')+'<br>'+value('wind_gusts_10m',0,' km/h')+'</div>';
 }).join('');
 const factors=m?['Opad 24 h · '+f1(m.fresh)+' cm','Pokrywa · '+Math.round(m.depth)+' cm','Temperatura · '+Math.round(m.temp)+'°C','Wiatr · '+Math.round(m.wind)+' km/h','Porywy · '+Math.round(m.gust)+' km/h','Widoczność · '+f1(m.vis/1000)+' km'].map((name,j)=>
 '<div class="line"><span>'+name+'</span><meter min="0" max="'+m.weights[j]+'" value="'+m.points[j]+'"></meter><b>'+f1(m.points[j])+' / '+m.weights[j]+'</b></div>').join(''):'';
 dialog.innerHTML='<div class="hero"><button id="close" aria-label="Zamknij">×</button><small>'+dayName(di)+', '+dayLong(day.value)+' · '+p[4]+' m</small><h2 id="placeName">'+esc(p[0])+'</h2>'+
 (m?'<strong>'+f1(m.fresh)+'</strong> cm świeżego śniegu<br>'+Math.round(m.depth)+' cm pokrywy · '+Math.round(m.temp)+'° o 9:00':'Brak pełnej prognozy')+'<br><small>'+esc(message)+'</small></div>'+
 (tour?avalancheBox(p):'')+'<div class="dbox"><p class="note">'+(tour?'Ranking nie ocenia bezpieczeństwa. Sprawdź aktualny komunikat lawinowy i dostępność trasy.':'Śnieg naturalny z modelu. Sprawdź otwarcie tras u operatora.')+'</p>'+(tour?'':'<a target="_blank" rel="noopener" href="'+p[6]+'">Sprawdź ośrodek ↗</a> · ')+'<a target="_blank" rel="noopener" href="'+url+'">Dojazd ↗</a></div>'+
 (hourly?'<div class="dbox"><h3>Prognoza godzinowa</h3><small>Temperatura · opad śniegu w godzinę · porywy</small><div class="hourly">'+hourly+'</div></div>':'')+
 (m?'<div class="dbox"><h3>Wynik warunków · '+Math.round(m.score)+'/100</h3>'+factors+'<p class="note">Maksimum za 20 cm opadu, 120 cm pokrywy, -4°C i widoczność 10 km. Wiatr i porywy obniżają wynik. Dane z 9:00, porywy maksymalne od 9:00 do 15:00. Wynik nie ocenia bezpieczeństwa ani dostępności tras.</p></div>':'')+
 '<div class="dbox"><h3>'+esc(p[5])+'</h3><label>Czas jazdy (min)<input id="minutes" type="number" min="1" value="'+(mins||'')+'"></label><button class="btn" id="save">Zapisz i wróć</button></div>';
 el('close').onclick=()=>dialog.close();
 el('save').onclick=()=>{const input=el('minutes');if(input.reportValidity()){write(key,input.value);dialog.close();render()}};
 dialog.showModal();dialog.scrollTop=0;
}
function render(){
 document.querySelectorAll('#modes button').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===ui.mode)));
 document.querySelectorAll('nav.tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===ui.view)));
 el('filterTitle').textContent='Dojazd: '+(originInput.value||'ustaw punkt startu')+' · '+(Number(limit.value)>0?limit.value+' min':'bez limitu');
 el('state').textContent=message;
 view.innerHTML=(ui.view==='tydz'?renderTydz:ui.view==='mapa'?renderMapa:renderOdp)()+
  '<footer>Model <a href="https://open-meteo.com/">Open-Meteo (CC BY 4.0)</a>, komunikaty lawinowe EAWS. Czas polski. Punkty i wysokości orientacyjne. Wynik porównuje tylko warunki w obrębie jednej grupy i nie ocenia bezpieczeństwa. Dni od czwartego to prognoza wstępna.</footer>';
 const all=el('mapAll');if(all)all.onchange=()=>{ui.mapAll=all.checked;render()};
}
view.addEventListener('click',ev=>{
 const t=ev.target.closest('[data-win],[data-met],[data-cell],[data-mday],[data-msel],[data-open]');if(!t)return;
 const d=t.dataset;
 if(d.open!==undefined){ev.preventDefault();showPlace(Number(d.open),d.day!==undefined?Number(d.day):ui.view==='mapa'?ui.mapDay:0);return}
 if(d.win!==undefined)ui.win=d.win;
 if(d.met)ui.met=d.met;
 if(d.cell)ui.cell=d.cell.split(',').map(Number);
 if(d.mday)ui.mapDay=Number(d.mday);
 if(d.msel)ui.mapSel=Number(d.msel);
 render();
});
document.querySelectorAll('#modes button').forEach(b=>b.onclick=()=>{ui.mode=b.textContent;write('mode',ui.mode);ui.cell=null;ui.mapSel=null;limit.value=read(ui.mode)??'';render()});
document.querySelectorAll('nav.tabs button').forEach(b=>b.onclick=()=>{ui.view=b.dataset.v;write('view',ui.view);render();scrollTo(0,0)});
originInput.onchange=()=>{write('start',originInput.value);render()};
limit.onchange=()=>{write(ui.mode,limit.value);render()};
el('clear').onclick=()=>{limit.value='';limit.onchange()};
limit.value=read(ui.mode)??'';
addEventListener('resize',()=>{if(ui.view==='mapa')render()});
window.addEventListener('pageshow',()=>{if(new Date().toLocaleDateString('sv-SE',{timeZone:tz})!==today)location.reload()});
async function get(url){
 const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error(r.status);
 return r.json();
}
async function load(){
 places=await get('places.json');
 message='Pobieram prognozę…';render();
 const same=x=>{if(x?.time)x.rows?.forEach(r=>{if(r.hourly&&!r.hourly.time)r.hourly.time=x.time});return x&&JSON.stringify(x.places)===JSON.stringify(places)&&x.rows?.length===places.length&&x.rows.every(r=>r.hourly?.time)};
 const fresh=x=>same(x)&&new Date(x.at).toLocaleDateString('sv-SE',{timeZone:tz})===today;
 let x=await get('data.json').catch(()=>null),stale=null;
 const av=x?.avalanche||null;
 if(!fresh(x)){stale=same(x)?x:null;x=places.length<=50?JSON.parse(read('cache')||'null'):null}
 if(!fresh(x)&&places.length<=50){
  const q=new URLSearchParams({hourly:'snowfall,snow_depth,temperature_2m,wind_speed_10m,wind_gusts_10m,visibility',forecast_days:8,past_days:1,timezone:tz});
  ['latitude','longitude','elevation'].forEach((k,i)=>q.set(k,places.map(p=>p[i+2]).join(',')));
  const attempts=Number(read('requests:'+today));
  if(attempts<3){
   write('requests:'+today,attempts+1);
   const rows=await get('https://api.open-meteo.com/v1/forecast?'+q).catch(()=>null);
   x={at:new Date().toISOString(),places,rows,avalanche:av};
   if(fresh(x))write('cache',JSON.stringify(x));
  }
 }
 if(!fresh(x)){
  if(!stale){message='Brak dzisiejszych danych. Spróbuj później.';render();return}
  x=stale;
 }
 if(av&&!x.avalanche)x.avalanche=av;
 data=x;message=(x===stale?'Dane nieaktualne, z ':'Dane z ')+new Date(x.at).toLocaleString('pl-PL',{timeZone:tz,day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'});render();
}
load().catch(()=>{message='Nie udało się pobrać danych. Sprawdź połączenie i odśwież stronę.';render()});
