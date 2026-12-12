'use strict';
const el=id=>document.getElementById(id);
const day={},limit=el('limit'),originInput=el('start'),list=el('list');
const tz='Europe/Warsaw';
const today=new Date().toLocaleDateString('sv-SE',{timeZone:tz});
const dates=Array.from({length:8},(_,i)=>new Date(Date.parse(today+'T12:00Z')+86400000*i).toISOString().slice(0,10));
for(const d of dates){
 const date=new Date(d+'T12:00Z'),button=document.createElement('button');
 button.setAttribute('aria-label',date.toLocaleDateString('pl-PL',{weekday:'long',day:'numeric',month:'long',timeZone:tz}));
 button.innerHTML=(d===today?'Dziś':date.toLocaleDateString('pl-PL',{weekday:'short',timeZone:tz}))+'<b>'+d.slice(-2)+'</b>';
 button.onclick=()=>{day.value=d;render()};
 el('days').append(button);
}
day.value=today;
let mode='Razem',places=[],data=null,message='';
const tabs=[...document.querySelectorAll('nav button')];
const memory=new Map();
const read=k=>{if(memory.has(k))return memory.get(k);try{return localStorage.getItem('gs:'+k)}catch{return null}};
const write=(k,v)=>{memory.set(k,String(v));try{localStorage.setItem('gs:'+k,v)}catch{}};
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
function showPlace({p,key,mins,m,i},tour){
 const dialog=el('detail'), h=data?.rows[i]?.hourly;
 const url='https://www.google.com/maps/dir/?api=1&travelmode=driving&origin='+encodeURIComponent(originInput.value)+'&destination='+encodeURIComponent(p[5]);
 const time=new Date(day.value+'T12:00Z').toLocaleDateString('pl-PL',{weekday:'long',day:'numeric',month:'long',timeZone:tz});
 const hourly=(h?.time||[]).map((t,j)=>{
  if(t.slice(0,10)!==day.value||t.slice(11,13)<'07'||t.slice(11,13)>'17')return '';
  const value=(k,n,u)=>Number.isFinite(h[k]?.[j])?h[k][j].toFixed(n)+u:'brak';
  return '<div>'+t.slice(11)+'<b>'+value('temperature_2m',0,'°')+'</b>'+value('snowfall',1,' cm')+'<br>'+value('wind_gusts_10m',0,' km/h')+'</div>';
 }).join('');
 const factors=m?['Opad 24 h · '+m.fresh.toFixed(1)+' cm','Pokrywa · '+Math.round(m.depth)+' cm','Temperatura · '+Math.round(m.temp)+'°C','Wiatr · '+Math.round(m.wind)+' km/h','Porywy · '+Math.round(m.gust)+' km/h','Widoczność · '+(m.vis/1000).toFixed(1)+' km'].map((name,j)=>
 '<div class="line"><span>'+name+'</span><meter min="0" max="'+m.weights[j]+'" value="'+m.points[j]+'"></meter><b>'+m.points[j].toFixed(1)+' / '+m.weights[j]+'</b></div>').join(''):'';
 dialog.innerHTML='<div class="hero"><button id="close" aria-label="Zamknij">×</button><small>'+time+' • '+p[4]+' m</small><h2 id="placeName">'+p[0]+'</h2>'+
 (m?'<strong>'+Math.round(m.temp)+'°</strong> o 9:00<br>'+Math.round(m.depth)+' cm pokrywy • '+m.fresh.toFixed(1)+' cm opadu w 24 h':'Brak pełnej prognozy')+'<br><small>'+message+'</small></div>'+
 (tour?avalancheBox(p):'')+'<div class="box"><p class="notice">'+warning(tour)+'</p><div class="flex">'+(tour?'':'<a target="_blank" rel="noopener" href="'+p[6]+'">Sprawdź ośrodek ↗</a>')+'<a target="_blank" rel="noopener" href="'+url+'">Dojazd ↗</a></div></div>'+
 (hourly?'<div class="box"><h3>Prognoza godzinowa</h3><small>Temperatura • opad śniegu w godzinę • porywy</small><div class="hourly">'+hourly+'</div></div>':'')+
 (m?'<div class="box"><h3>Warunki śniegowe • '+Math.round(m.score)+'/100</h3>'+factors+'<p>Wynik to suma punktów przeliczona na 100. Maksimum za 20 cm opadu, 120 cm pokrywy, -4°C i widoczność 10 km. Wiatr i porywy obniżają wynik. Dane z 9:00, porywy maksymalne od 9:00 do 15:00.</p><small>Dojazd służy do filtrowania. Wynik nie ocenia bezpieczeństwa ani dostępności tras.</small></div>':'')+
 '<div class="box"><h3>'+p[5]+'</h3><label>Czas jazdy (min)<input id="minutes" type="number" min="1" value="'+(mins||'')+'"></label><button class="score" id="save">Zapisz i wróć</button></div>';
 el('close').onclick=()=>dialog.close();
 el('save').onclick=()=>{const input=el('minutes');if(input.reportValidity()){write(key,input.value);dialog.close();render()}};
 dialog.showModal();dialog.scrollTop=0;
}
function warning(tour){
 return tour?'Ranking nie ocenia bezpieczeństwa. Sprawdź aktualny komunikat lawinowy i dostępność trasy.':'Śnieg naturalny z modelu. Sprawdź otwarcie tras u operatora.';
}
function render(){
 tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===mode)));
 Array.from(el('days').children).forEach((b,j)=>b.setAttribute('aria-pressed',String(day.value===dates[j])));
 el('filterTitle').textContent=(originInput.value||'Ustaw punkt startu')+' • '+(Number(limit.value)>0?limit.value+' min':'Bez limitu');
 el('state').textContent=(dates.indexOf(day.value)>3?'Wstępna • ':'')+message;
 list.replaceChildren();
 const max=Number(limit.value)>0?Number(limit.value):Infinity;
 for(const type of ['Zjazdowe','Skitury']){
  if(mode!=='Razem'&&mode!==type)continue;
  const tour=type==='Skitury';
  const rows=places.map((p,i)=>{
   const key=originInput.value.trim()+'|'+p[0],mins=Number(read(key))||null;
   return {p,i,key,mins,m:metrics(data?.rows[i],day.value,tour)};
  }).filter(x=>x.p[7]===type&&(!x.mins||x.mins<=max)).sort((a,b)=>(b.m?.score??-1)-(a.m?.score??-1));
  list.insertAdjacentHTML('beforeend','<h2>'+type+'</h2><p class="notice">'+warning(tour)+'</p>');
  if(!rows.length)list.insertAdjacentHTML('beforeend','<p>Brak miejsc w limicie.</p>');
  for(const unknown of [false,true]){
   const group=rows.filter(x=>(max!==Infinity&&!x.mins)===unknown);
   if(unknown&&group.length)list.insertAdjacentHTML('beforeend','<h4>Nieznany dojazd • poza rankingiem</h4>');
   for(const entry of group){
    const {p,mins,m}=entry;
    const card=document.createElement('button');
    card.className='row';
    card.setAttribute('aria-haspopup','dialog');
    const values=m?[m.fresh.toFixed(1)+' cm',Math.round(m.depth)+' cm',Math.round(m.temp)+'°C',Math.round(m.gust)+' km/h']:[];
    card.innerHTML='<div class="flex"><span class="name">'+p[0]+'</span><span class="score">'+(m&&!unknown?Math.round(m.score)+'/100 ':'')+'›</span></div>'+
    '<small>'+p[1]+' • '+p[4]+' m'+(mins?' • '+mins+' min':'')+'</small>'+
    (tour?'<small class="aval">Lawiny: '+(a=>a.state==='ok'?a.level+' / 5':a.state==='none'?'brak komunikatu':a.state==='manual'?'sprawdź u źródła':a.state==='error'?'błąd pobrania':'brak na ten dzień')(avalancheFor(data?.avalanche,p[8],p[1],day.value,today))+'</small>':'')+
    (m?'<div class="grid">'+['Opad 24 h','Pokrywa','Temp.','Porywy'].map((l,j)=>'<span>'+l+'<b class="'+(j===3&&m.gust>=60?'warn':'')+'">'+values[j]+'</b></span>').join('')+'</div>':'<small> • Brak pełnej prognozy</small>');
    card.onclick=()=>showPlace(entry,tour);
    list.append(card);
   }
  }
 }
}
tabs.forEach(b=>b.onclick=()=>{mode=b.textContent;limit.value=read(mode)??(mode==='Skitury'?'120':'');render()});
originInput.onchange=()=>{write('start',originInput.value);render()};
limit.onchange=()=>{write(mode,limit.value);render()};
el('clear').onclick=()=>{limit.value='';limit.onchange()};
limit.value=read(mode)??'';
window.addEventListener('pageshow',()=>{if(new Date().toLocaleDateString('sv-SE',{timeZone:tz})!==today)location.reload()});
async function get(url){
 const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error(r.status);
 return r.json();
}
async function load(){
 places=await get('places.json');
 message='Pobieram prognozę…';render();
 const valid=x=>x&&JSON.stringify(x.places)===JSON.stringify(places)&&x.rows?.length===places.length&&x.rows.every(r=>r.hourly?.time)&&new Date(x.at).toLocaleDateString('sv-SE',{timeZone:tz})===today;
 let x=await get('data.json').catch(()=>null);
 const av=x?.avalanche||null;
 if(!valid(x))x=JSON.parse(read('cache')||'null');
 if(!valid(x)){
  const q=new URLSearchParams({hourly:'snowfall,snow_depth,temperature_2m,wind_speed_10m,wind_gusts_10m,visibility',forecast_days:8,past_days:1,timezone:tz});
  ['latitude','longitude','elevation'].forEach((k,i)=>q.set(k,places.map(p=>p[i+2]).join(',')));
  const attempts=Number(read('requests:'+today));
  if(attempts>=3){message='Wyczerpano 3 próby na dziś. Brak rankingu.';render();return}
  write('requests:'+today,attempts+1);
  const rows=await get('https://api.open-meteo.com/v1/forecast?'+q);
  x={at:new Date().toISOString(),places,rows,avalanche:av};
  if(!valid(x))throw Error('format');
  write('cache',JSON.stringify(x));
 }
 if(av&&!x.avalanche)x.avalanche=av;
 data=x;message='Model Open-Meteo • pobrano '+new Date(x.at).toLocaleString('pl-PL',{timeZone:tz});render();
}
load().catch(()=>{message='Nie udało się pobrać danych. Brak rankingu. Sprawdź połączenie i odśwież stronę.';render()});
