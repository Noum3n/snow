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
let places=[],data=null,message='',origin=null,locating=0;
// Default start from the project charter; the user's own start stays in localStorage.
const HOME={name:'Węgrzce Wielkie',lat:50.015,lon:20.111};
const memory=new Map();
const read=k=>{if(memory.has(k))return memory.get(k);try{return localStorage.getItem('gs:'+k)}catch{return null}};
const write=(k,v)=>{memory.set(k,String(v));try{localStorage.setItem('gs:'+k,v)}catch{}};
const ui={view:read('view')||'odp',mode:read('mode')||'Zjazdowe',win:'72',met:'fresh',cell:null,mapDay:1,mapSel:null,mapAll:true,rows:30,mapView:null};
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
// Rough drive time: straight line x 1.3 for roads, 55-80 km/h rising with distance, plus 15 min to the parking.
function driveMinutes(a,b){
 const r=Math.PI/180,s=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;
 const road=1.3*12742*Math.asin(Math.sqrt(s));
 return Math.round(15+road*60/(55+25*Math.min(road,300)/300));
}
// Drive time for a place: the user's own value wins, otherwise the estimate from the start point.
function travel(p){
 const key=originInput.value.trim()+'|'+p[0],own=Number(read(key))||null;
 const guess=origin&&Number.isFinite(p[2])&&Number.isFinite(p[3])?driveMinutes(origin,{lat:p[2],lon:p[3]}):null;
 return {key,own,guess,mins:own||guess,est:!own&&!!guess};
}
const minsText=e=>(e.est?'ok. ':'')+e.mins+' min';
// Places of one type with forecast metrics for all 8 days, filtered by the travel limit.
function entries(type){
 const tour=type==='Skitury',max=Number(limit.value)>0?Number(limit.value):Infinity;
 return places.map((p,i)=>Object.assign({p,i,tour,ms:dates.map(d=>metrics(data?.rows[i],d,tour))},travel(p))).filter(x=>x.p[7]===type&&x.p[9]!==0&&(!x.mins||x.mins<=max)).map(x=>Object.assign(x,{unknown:max!==Infinity&&!x.mins}));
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
 const names=xs=>xs.slice(0,8).map(e=>'<a href="#" data-open="'+e.i+'">'+esc(e.p[0])+'</a>').join(', ')+(xs.length>8?' i '+(xs.length-8)+' innych':'');
 let s='';
 if(unknown.length)s+='<p class="note">'+(origin?'':'Nie rozpoznano punktu startu. Wpisz miejscowość albo współrzędne (np. 50.06, 19.94). ')+'Bez czasu dojazdu, poza rankingiem ('+unknown.length+'): '+names(unknown)+'. Wpisz czas w szczegółach miejsca.</p>';
 if(none.length)s+='<p class="note">Brak pełnej prognozy ('+none.length+'): '+names(none)+'.</p>';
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
  '<div class="hero-name">'+esc(e.p[0])+'</div><div class="small">'+dayName(b.di)+', '+dayLong(dates[b.di])+' · '+e.p[1]+' · '+e.p[4]+' m'+(e.mins?' · '+minsText(e):'')+'</div>'+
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
 const sorted=all.slice().sort((a,b)=>best(b)-best(a)),list=sorted.slice(0,ui.rows);
 if(!list.length)return '<p>Brak miejsc w limicie.</p>';
 const sel=ui.cell||[-1,-1];
 let s='<div class="pills">'+Object.entries(MET).map(([k,o])=>pill(o.l,ui.met===k,'data-met="'+k+'"')).join('')+'</div>';
 s+='<div class="grid"><div class="hd small" style="text-align:left">'+M.u+'</div>'+dates.map((d,i)=>'<div class="hd'+(i>=3?' pre':'')+'">'+dayShort(d,i)+'<b>'+d.slice(-2)+'</b></div>').join('');
 for(const e of list){
  const bd=[0,1,2].reduce((a,b)=>(e.ms[b]?.score??-1)>(e.ms[a]?.score??-1)?b:a,0);
  s+='<button class="nm" data-open="'+e.i+'" data-day="'+bd+'" aria-label="'+esc(e.p[0])+': szczegóły"><span>'+esc(e.p[0].split(' • ')[0])+' <span class="go">›</span></span><small>'+e.p[1]+' · '+e.p[4]+' m'+(e.unknown?' · dojazd ?':e.mins?' · '+minsText(e):'')+'</small>'+(e.tour?'<span>'+avChip(e,0)+'</span>':'')+'</button>';
  s+=e.ms.map((m,di)=>{
   const on=sel[0]===e.i&&sel[1]===di;
   if(!m)return '<button class="cell na'+(on?' sel':'')+'" data-cell="'+e.i+','+di+'" aria-label="'+esc(e.p[0])+', '+dayLong(dates[di])+': brak danych">brak</button>';
   const x=m[M.k],L=level(x,M.th);
   return '<button class="cell'+(di>=3?' pre-h':'')+(on?' sel':'')+'" data-cell="'+e.i+','+di+'" style="background-color:'+PAL[L]+';color:'+(L>=3?'#fff':'#121A21')+'" aria-label="'+esc(e.p[0])+', '+dayLong(dates[di])+': '+M.fmt(x)+' '+M.u+'">'+M.fmt(x)+'</button>'}).join('');
 }
 s+='</div>'+(sorted.length>list.length?'<p><button class="btn" data-more="1">Pokaż kolejne 30 (z '+sorted.length+')</button></p>':'')+'<div class="legend">'+PAL.map((c,i)=>'<span><i style="background:'+c+'"></i>'+(i===0?'<'+M.th[0]:M.th[i-1]+'+')+'</span>').join('')+'<span><i class="pre-h" style="background-color:#8DBDE8"></i>wstępna</span><span><i class="na"></i>brak danych</span></div>';
 return s+'<p class="note">Dotknij nazwy lub komórki, aby zobaczyć szczegóły miejsca na ten dzień. Kolor nie ocenia bezpieczeństwa. Pole „brak” to brak danych, nie zero.</p>';
}
let lmap=null;
function renderMapa(){
 const types=ui.mapAll?['Zjazdowe','Skitury']:[ui.mode];
 const all=types.flatMap(entries);
 const di=ui.mapDay;day.value=dates[di];
 let s='<div class="pills days">'+dates.map((d,i)=>'<button data-mday="'+i+'" aria-pressed="'+(i===di)+'" class="'+(i>=3?'pre':'')+'" aria-label="'+dayLong(d)+'">'+dayShort(d,i)+'<b>'+d.slice(-2)+'</b></button>').join('')+'</div>';
 s+='<label style="display:flex;gap:8px;align-items:center;font-size:13px;margin:4px 0"><input type="checkbox" id="mapAll" style="width:20px;height:20px" '+(ui.mapAll?'checked':'')+'> Pokaż ośrodki i skitury razem</label>';
 if(!all.length)return s+'<p>Brak miejsc w limicie.</p>';
 const top=all.slice().sort((a,b)=>(b.ms[di]?.fresh??-1)-(a.ms[di]?.fresh??-1))[0];
 const sel=all.find(e=>e.i===ui.mapSel)||top;
 s+='<div id="map" style="height:min(62vh,520px)"></div>';
 s+='<div class="legend">'+PAL.map((c,i)=>'<span><i style="border-radius:50%;background:'+c+'"></i>'+(i===0?'<0,5':[0.5,2,5,10][i-1]+'+')+' cm</span>').join('')+'<span><i style="background:#8DBDE8"></i>skitury</span><span>Świeży śnieg w 24 h do 9:00. Dotknij punktu, aby zobaczyć szczegóły.</span></div>';
 const m=sel.ms[di];
 s+='<div class="card"><div class="blue small" style="font-weight:700">'+(dayName(di)+', '+dayLong(dates[di])).toUpperCase()+(di>=3?' · PROGNOZA WSTĘPNA':'')+'</div><div style="font-size:22px;font-weight:700;letter-spacing:-.5px">'+esc(sel.p[0])+'</div><div class="small">'+(sel.tour?'Skitury':'Ośrodek')+' · '+sel.p[1]+' · '+sel.p[4]+' m</div>'+
  (m?facts(m):'<p class="note">Brak pełnej prognozy na ten dzień.</p>')+'<button class="btn" data-open="'+sel.i+'" data-day="'+di+'">Szczegóły</button></div>';
 s+=sel.tour?avalancheBox(sel.p):'<div class="warnbox note">Otwarcie tras: brak potwierdzenia, sprawdź u operatora.</div>';
 setTimeout(()=>drawMap(all,di,sel));
 return s+hiddenNote(all,all);
}
function drawMap(all,di,sel){
 const box=el('map');if(!box)return;
 if(!window.L){box.innerHTML='<p class="note" style="padding:12px">Mapa niedostępna bez internetu.</p>';return}
 if(lmap){ui.mapView=[lmap.getCenter(),lmap.getZoom()];lmap.remove()}
 lmap=L.map(box,{zoomSnap:0.5,attributionControl:true});
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:15,attribution:'© OpenStreetMap'}).addTo(lmap);
 const pts=[];
 for(const e of all){
  const m=e.ms[di],x=m?m.fresh:null,L0=m?level(x,[0.5,2,5,10]):0,r=m?4+Math.min(6,x/2):4,ll=[e.p[2],e.p[3]];pts.push(ll);
  const mk=e.tour?L.marker(ll,{icon:L.divIcon({className:'tourpin',html:'<i style="background:'+(m?PAL[L0]:'#D9DDD8')+'"></i>',iconSize:[18,18]})}):
   L.circleMarker(ll,{radius:r,color:e===sel?'#E8590C':'#fff',weight:e===sel?3:1,fillColor:m?PAL[L0]:'#D9DDD8',fillOpacity:.95});
  mk.bindTooltip(esc(e.p[0])+' · '+(m?f1(x)+' cm':'brak danych'));
  mk.on('click',()=>{ui.mapSel=e.i;render();showPlace(e.i,di)});
  mk.addTo(lmap);
 }
 if(ui.mapView)lmap.setView(ui.mapView[0],ui.mapView[1]);else lmap.fitBounds(pts,{padding:[20,20]});
}
function showPlace(i,di,keep){
 const p=places[i],tour=p[7]==='Skitury',dialog=el('detail'),h=data?.rows[i]?.hourly;
 day.value=dates[di];dialog.dataset.i=i;
 const t=travel(p),key=t.key,mins=t.own,m=metrics(data?.rows[i],day.value,tour);
 const url='https://www.google.com/maps/dir/?api=1&travelmode=driving&origin='+encodeURIComponent(originInput.value.trim()||HOME.name)+'&destination='+encodeURIComponent(p[5]);
 const hourly=(h?.time||[]).map((t,j)=>{
  if(t.slice(0,10)!==day.value||t.slice(11,13)<'07'||t.slice(11,13)>'17')return '';
  const value=(k,n,u)=>Number.isFinite(h[k]?.[j])?h[k][j].toFixed(n).replace('.',',')+u:'brak';
  return '<div>'+t.slice(11)+'<b>'+value('temperature_2m',0,'°')+'</b>'+value('snowfall',1,' cm')+'<br>'+value('wind_gusts_10m',0,' km/h')+'</div>';
 }).join('');
 const factors=m?['Opad 24 h · '+f1(m.fresh)+' cm','Pokrywa · '+Math.round(m.depth)+' cm','Temperatura · '+Math.round(m.temp)+'°C','Wiatr · '+Math.round(m.wind)+' km/h','Porywy · '+Math.round(m.gust)+' km/h','Widoczność · '+f1(m.vis/1000)+' km'].map((name,j)=>
 '<div class="line"><span>'+name+'</span><meter min="0" max="'+m.weights[j]+'" value="'+m.points[j]+'"></meter><b>'+f1(m.points[j])+' / '+m.weights[j]+'</b></div>').join(''):'';
 dialog.innerHTML='<div class="hero"><button id="close" aria-label="Zamknij">×</button><small>'+(tour?'Skitury':'Ośrodek')+' · '+p[1]+' · '+p[4]+' m'+(t.mins?' · dojazd '+minsText(t):'')+'</small><h2 id="placeName">'+esc(p[0])+'</h2><div class="blue small" style="font-weight:700">'+(dayName(di)+', '+dayLong(day.value)).toUpperCase()+(di>=3?' · PROGNOZA WSTĘPNA':'')+'</div>'+
 (m?'<strong>'+f1(m.fresh)+'</strong> cm świeżego śniegu<br>'+Math.round(m.depth)+' cm pokrywy · '+Math.round(m.temp)+'° o 9:00':'Brak pełnej prognozy')+'<br><small>'+esc(message)+'</small></div>'+week8(i,di,tour)+blocksBox(i)+
 (tour?avalancheBox(p):'')+'<div class="dbox"><p class="note">'+(tour?'Ranking nie ocenia bezpieczeństwa. Sprawdź aktualny komunikat lawinowy i dostępność trasy.':'Śnieg naturalny z modelu. Sprawdź otwarcie tras u operatora.')+'</p>'+(tour?'':'<a target="_blank" rel="noopener" href="'+p[6]+'">Sprawdź ośrodek ↗</a> · ')+'<a target="_blank" rel="noopener" href="'+url+'">Dojazd ↗</a></div>'+
 (hourly?'<div class="dbox"><h3>Prognoza godzinowa</h3><small>Temperatura · opad śniegu w godzinę · porywy</small><div class="hourly">'+hourly+'</div></div>':'')+
 (m?'<div class="dbox"><h3>Wynik warunków · '+Math.round(m.score)+'/100</h3>'+factors+'<p class="note">Maksimum za 20 cm opadu, 120 cm pokrywy, -4°C i widoczność 10 km. Wiatr i porywy obniżają wynik. Dane z 9:00, porywy maksymalne od 9:00 do 15:00. Wynik nie ocenia bezpieczeństwa ani dostępności tras.</p></div>':'')+
 '<div class="dbox"><h3>'+esc(p[5])+'</h3>'+(t.guess?'<p class="note">Szacunek z odległości: ok. '+t.guess+' min. Wpisz własny czas, jeśli znasz dokładniejszy.</p>':'')+'<label>Czas jazdy (min)<input id="minutes" type="number" min="1" value="'+(mins||'')+'"'+(t.guess?' placeholder="ok. '+t.guess+'"':'')+'></label><button class="btn" id="save">Zapisz i wróć</button></div>';
 el('close').onclick=()=>dialog.close();
 el('save').onclick=()=>{const input=el('minutes');if(input.reportValidity()){write(key,input.value);dialog.close();render()}};
 if(!dialog.open)dialog.showModal();if(!keep)dialog.scrollTop=0;
}
// 8-day strip inside the place details: fresh snow and score per day, tap to switch day.
function week8(i,di,tour){
 const ms=dates.map(d=>metrics(data?.rows[i],d,tour));
 return '<div class="dbox"><h3>Kiedy w tym miejscu</h3><div class="days8">'+dates.map((d,k)=>{const x=ms[k];
  return '<button data-dday="'+k+'" aria-pressed="'+(k===di)+'" class="'+(k>=3?'pre':'')+'" aria-label="'+dayLong(d)+(x?': '+f1(x.fresh)+' cm, '+Math.round(x.score)+' pkt':': brak danych')+'">'+dayShort(d,k)+'<b>'+d.slice(-2)+'</b><span class="bar"><i style="height:'+(x?Math.max(3,Math.min(40,x.fresh*3)):0)+'px"></i></span>'+(x?f1(x.fresh):'brak')+'<small>'+(x?Math.round(x.score)+' pkt':'')+'</small></button>'}).join('')+
  '</div><small>Świeży śnieg w cm (24 h do 9:00) i wynik warunków. Dni od czwartego to prognoza wstępna.</small></div>';
}
function blocksBox(i){const b=blocksFor(i,day.value);return b?'<div class="dbox">'+b+'</div>':''}
el('detail').addEventListener('click',ev=>{const t=ev.target.closest('[data-dday]');if(t)showPlace(Number(el('detail').dataset.i),Number(t.dataset.dday),true)});
function render(){
 document.querySelectorAll('#modes button').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===ui.mode)));
 document.querySelectorAll('nav.tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===ui.view)));
 el('filterTitle').textContent='Dojazd: '+(originInput.value.trim()||HOME.name)+(origin||locating?'':' (nie rozpoznano)')+' · '+(Number(limit.value)>0?limit.value+' min':'bez limitu');
 el('state').textContent=message;
 view.innerHTML=(ui.view==='tydz'?renderTydz:ui.view==='mapa'?renderMapa:renderOdp)()+
  '<footer>Model <a href="https://open-meteo.com/">Open-Meteo (CC BY 4.0)</a>, komunikaty lawinowe EAWS. Czas polski. Punkty i wysokości orientacyjne. Wynik porównuje tylko warunki w obrębie jednej grupy i nie ocenia bezpieczeństwa. Dni od czwartego to prognoza wstępna.</footer>';
 const all=el('mapAll');if(all)all.onchange=()=>{ui.mapAll=all.checked;render()};
}
const q=el('q'),hits=el('hits');
q.oninput=()=>{
 const n=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ł/g,'l'),t=n(q.value.trim());
 if(t.length<2){hits.innerHTML='';return}
 const found=places.map((p,i)=>({p,i})).filter(x=>n(x.p[0]).includes(t)).slice(0,12);
 hits.innerHTML=found.length?found.map(x=>'<button class="alt" data-open="'+x.i+'"><span><b style="font-weight:600">'+esc(x.p[0])+'</b><br><span class="small">'+(x.p[7]==='Skitury'?'Skitury':'Ośrodek')+' · '+x.p[1]+' · '+x.p[4]+' m'+(x.p[9]===0?' · tylko w katalogu':'')+'</span></span><b>›</b></button>').join(''):'<p class="note">Brak w katalogu.</p>';
};
hits.addEventListener('click',ev=>{const t=ev.target.closest('[data-open]');if(t)showPlace(Number(t.dataset.open),0)});
view.addEventListener('click',ev=>{
 const t=ev.target.closest('[data-win],[data-met],[data-cell],[data-mday],[data-msel],[data-open],[data-more]');if(!t)return;
 const d=t.dataset;
 if(d.open!==undefined){ev.preventDefault();showPlace(Number(d.open),d.day!==undefined?Number(d.day):ui.view==='mapa'?ui.mapDay:0);return}
 if(d.more)ui.rows+=30;
 if(d.win!==undefined)ui.win=d.win;
 if(d.met)ui.met=d.met;
 if(d.cell){ui.cell=d.cell.split(',').map(Number);render();showPlace(ui.cell[0],ui.cell[1]);return}
 if(d.mday)ui.mapDay=Number(d.mday);
 if(d.msel)ui.mapSel=Number(d.msel);
 render();
});
document.querySelectorAll('#modes button').forEach(b=>b.onclick=()=>{ui.mode=b.textContent;write('mode',ui.mode);ui.cell=null;ui.mapSel=null;limit.value=read(ui.mode)??'';render()});
document.querySelectorAll('nav.tabs button').forEach(b=>b.onclick=()=>{ui.view=b.dataset.v;write('view',ui.view);render();scrollTo(0,0)});
originInput.onchange=()=>{write('start',originInput.value);locate().then(render)};
limit.onchange=()=>{write(ui.mode,limit.value);render()};
el('clear').onclick=()=>{limit.value='';limit.onchange()};
limit.value=read(ui.mode)??'';
window.addEventListener('pageshow',()=>{if(new Date().toLocaleDateString('sv-SE',{timeZone:tz})!==today)location.reload()});
async function get(url){
 // wersja z logowaniem: prognoza i katalog z prywatnego magazynu Supabase (auth.js)
 if(window.GS?.locked&&(url==='places.json'||url==='data.json'))return GS.file(url);
 const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error(r.status);
 return r.json();
}
// Start point: empty means the default, "lat, lon" is used as is, a place name goes to Open-Meteo geocoding (cached).
async function locate(){
 const t=originInput.value.trim()||HOME.name,run=++locating;
 const ll=t.match(/^(-?\d+(?:[.]\d+)?)\s*,\s*(-?\d+(?:[.]\d+)?)$/);
 let o=t===HOME.name?HOME:ll?{lat:Number(ll[1]),lon:Number(ll[2])}:JSON.parse(read('geo:'+t)||'null');
 if(!o){
  origin=null;render();
  const x=await get('https://geocoding-api.open-meteo.com/v1/search?count=1&language=pl&name='+encodeURIComponent(t)).catch(()=>null);
  const g=x?.results?.[0];
  if(g){o={lat:g.latitude,lon:g.longitude};write('geo:'+t,JSON.stringify(o))}
 }
 if(run===locating){origin=o||null;locating=0}
}
async function load(){
 places=await get('places.json');
 await locate();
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
(window.GS?GS.ready:Promise.resolve()).then(load).catch(()=>{message='Nie udało się pobrać danych. Sprawdź połączenie i odśwież stronę.';render()});
