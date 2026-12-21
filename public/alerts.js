/* Gdzie śnieg? - powiadomienia o opadach śniegu (Web Push), Notion GS-12, 21.12.2026.
   Działa tylko w wersji z logowaniem (auth.js). Klucz publiczny powiadomień przychodzi z bazy (get_alert_settings);
   tworzy go codzienne zadanie przy pierwszym uruchomieniu.
   Ustawienia są na koncie w Supabase (0004_snow_alerts.sql). Adresu domowego nie wysyłamy: telefon liczy
   listę miejsc w okolicy (app.js, GSApp.placesWithin) i zapisuje tylko ich nazwy.
   Wysyła codzienne zadanie (scripts/alerts.py). */
window.GSA=(()=>{
const GS=window.GS;
if(!GS?.locked||!GS.rpc)return null;
const EN_=GS.lang==='en'||(()=>{try{return JSON.parse(localStorage.getItem('gs.lang'))==='en'}catch{return false}})();
const L=(pl,en)=>EN_?en:pl;
const e_=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const q=s=>document.querySelector(s);
const ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const supported='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
let S=null,sub=null,msg={},busy=false;
const AREA_KEY='gs.alertArea';

// ---------------------------------------------------------------- service worker i subskrypcja
const reg=supported?navigator.serviceWorker.register('sw.js').catch(()=>null):Promise.resolve(null);
async function currentSub(){const r=await reg;return r?await r.pushManager.getSubscription().catch(()=>null):null}
const b64=s=>{const p='='.repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(b,c=>c.charCodeAt(0))};
async function enable(){
 const r=await reg;if(!r)throw Error(L('Ten telefon nie obsługuje powiadomień.','This phone does not support notifications.'));
 if(!S?.vapid)throw Error(L('Powiadomienia uruchomią się po najbliższym porannym odświeżeniu danych. Spróbuj później.','Alerts will start after the next morning data refresh. Try later.'));
 const perm=await Notification.requestPermission();
 if(perm!=='granted')throw Error(L('Nie zezwolono na powiadomienia. Zmienisz to w Ustawieniach telefonu: Powiadomienia > Gdzie śnieg.','Notifications not allowed. Change it in the phone Settings: Notifications > Gdzie śnieg.'));
 const s=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(S.vapid)});
 const j=s.toJSON();
 const {error}=await GS.rpc('save_push_subscription',{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth});
 if(error)throw error;
 sub=s;
 r.showNotification('Gdzie śnieg?',{body:L('Powiadomienia włączone na tym telefonie.','Notifications are on for this phone.'),tag:'test'}).catch(()=>{});
}
async function disable(){
 const s=sub||await currentSub();if(!s)return;
 await GS.rpc('delete_push_subscription',{p_endpoint:s.endpoint});
 await s.unsubscribe().catch(()=>{});sub=null;
}

// ---------------------------------------------------------------- ustawienia
async function load(){
 const {data,error}=await GS.rpc('get_alert_settings');
 if(error)throw error;
 S=data;sub=await currentSub();return S;
}
async function save(p){
 const {error}=await GS.rpc('save_alert_settings',{p:Object.assign({lang:EN_?'en':'pl'},p)});
 if(error)throw error;
 Object.assign(S,p);
}
// okolica: lista miejsc w limicie czasu, liczona w telefonie; zapisujemy tylko, gdy się zmieniła
async function syncArea(force){
 if(!S||!window.GSApp?.ready)return;
 const min=S.area_minutes,names=min?GSApp.placesWithin(min,S.kinds):[];
 let h=0;for(const c of names.join('|'))h=(h*31+c.charCodeAt(0))|0;
 const sig=min+'|'+S.kinds+'|'+names.length+'|'+h;
 let old;try{old=localStorage.getItem(AREA_KEY)}catch{}
 if(!force&&old===sig)return;
 await save({area_places:names});S.area_count=names.length;
 try{localStorage.setItem(AREA_KEY,sig)}catch{}
}

// ---------------------------------------------------------------- przycisk w nagłówku i okno ustawień
document.body.insertAdjacentHTML('beforeend',`<div class="sheet" id="alerts" hidden role="dialog" aria-modal="true" aria-labelledby="altitle"><div class="sheetin">
 <div class="sheethead"><h2 id="altitle">${L('Powiadomienia o opadach','Snowfall alerts')}</h2><button class="sbtn" data-close="alerts" type="button">${L('Zamknij','Close')}</button></div><div id="albody"></div></div></div>`);
const top=q('header .top');
if(top)top.insertAdjacentHTML('beforeend',`<button id="alertBtn" class="acctbtn" type="button" aria-label="${L('Powiadomienia o opadach','Snowfall alerts')}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg></button>`);
q('#alertBtn')?.addEventListener('click',open);
async function open(){
 GS.openSheet('alerts');q('#albody').innerHTML=`<p class="note">${L('Wczytuję…','Loading…')}</p>`;
 try{await load();await syncArea(false)}catch(e){msg={err:String(e.message||e)}}
 render();
}
const opt=(v,cur,label)=>`<option value="${v}"${String(v)===String(cur)?' selected':''}>${label}</option>`;
function render(){
 const b=q('#albody');if(!b)return;
 if(!S){b.innerHTML=`<p class="msg err">${e_(msg.err||'?')}</p>`;return}
 let device;
 if(!supported&&ios&&!standalone)device=`<p class="note">${L('Na iPhonie powiadomienia działają tylko z ikony na ekranie początkowym (iOS 16.4 lub nowszy). W Safari: <b>Udostępnij</b> > <b>Do ekranu początkowego</b>, potem otwórz aplikację z ikony i wróć tutaj.','On iPhone, notifications only work from the Home Screen icon (iOS 16.4 or later). In Safari: <b>Share</b> > <b>Add to Home Screen</b>, then open the app from the icon and come back here.')}</p>`;
 else if(!supported)device=`<p class="note">${L('Ta przeglądarka nie obsługuje powiadomień.','This browser does not support notifications.')}</p>`;
 else if(Notification.permission==='denied')device=`<p class="note">${L('Powiadomienia są zablokowane dla tej aplikacji. iPhone: <b>Ustawienia</b> > <b>Powiadomienia</b> > <b>Gdzie śnieg</b> > <b>Zezwalaj na powiadomienia</b>.','Notifications are blocked for this app. iPhone: <b>Settings</b> > <b>Notifications</b> > <b>Gdzie śnieg</b> > <b>Allow Notifications</b>.')}</p>`;
 else if(sub)device=`<p>✓ ${L('Ten telefon dostaje powiadomienia.','This phone receives alerts.')}</p><button class="linkbtn" data-al="off" type="button">${L('Wyłącz na tym telefonie','Turn off on this phone')}</button>`;
 else device=`<button class="sbtn pri" data-al="on" type="button">${L('Włącz powiadomienia na tym telefonie','Turn on alerts for this phone')}</button>`;
 const th=[5,10,15,20,25,30,40];
 const fav=S.favourites||[];
 b.innerHTML=`${msg.ok?`<p class="msg ok" role="status">${e_(msg.ok)}</p>`:''}${msg.err?`<p class="msg err" role="alert">${e_(msg.err)}</p>`:''}
 <div class="card" style="gap:8px">${device.replace(/<p class="note">/,'<p class="note" style="margin:0">').replace(/^<p>/,'<p style="margin:0">')}${S.devices>(sub?1:0)?`<span class="sub">${L('Telefonów na koncie: ','Phones on the account: ')}${S.devices}</span>`:''}</div>
 <form class="form" data-al="save">
 <div class="card"><span class="sec" style="margin:0">${L('Kiedy powiadomić','When to alert')}</span>
  <label>${L('Opad w 48 h co najmniej','Snowfall in 48 h at least')}<select name="threshold_cm">${th.map(v=>opt(v,S.threshold_cm,v+' cm')).join('')}</select></label>
  <label>${L('Przy dobrym podkładzie wystarczy','With a good base this is enough')}<select name="base_threshold_cm">${th.map(v=>opt(v,S.base_threshold_cm,v+' cm')).join('')}</select></label>
  <label>${L('Dobry podkład to pokrywa od','A good base means snow depth from')}<select name="base_depth_cm">${[20,30,40,50,60,80,100].map(v=>opt(v,S.base_depth_cm,v+' cm')).join('')}</select></label>
  <span class="sub">${L('Dla orientacji (archiwum pogody, zimy 2019-2026): 10 cm w 48 h zdarza się w jednym miejscu ok. 3 do 9 razy w zimie, 15 cm ok. 1,5 do 4 razy, 20 cm ok. 1 do 2 razy. Przy wielu miejscach powiadomienia przychodzą częściej.','For reference (weather archive, winters 2019-2026): 10 cm in 48 h happens at one place about 3 to 9 times a winter, 15 cm about 1.5 to 4 times, 20 cm about 1 to 2 times. With many places alerts come more often.')}</span></div>
 <div class="card"><span class="sec" style="margin:0">${L('Okolica','Area')}</span>
  <label>${L('Wszystkie miejsca do tylu minut jazdy','All places within this drive time')}<select name="area_minutes">${opt('',S.area_minutes??'',L('wyłączone','off'))}${[60,90,120,180,240,300,420].map(v=>opt(v,S.area_minutes??'',(v/60)+' h')).join('')}</select></label>
  <label>${L('Rodzaj','Type')}<select name="kinds">${opt('both',S.kinds,L('ośrodki i skitury','resorts and ski touring'))}${opt('Zjazdowe',S.kinds,L('tylko ośrodki','resorts only'))}${opt('Skitury',S.kinds,L('tylko skitury','ski touring only'))}</select></label>
  <span class="sub">${S.area_minutes?L('Teraz w okolicy: ','In the area now: ')+S.area_count+L(' miejsc. ',' places. '):''}${L('Czas liczony od punktu „Wyjazd z” w aplikacji (szacunek). Adres nie trafia na konto, tylko lista miejsc.','Time from the “Start from” point in the app (estimate). The address is not stored, only the list of places.')}</span></div>
 <div class="card"><span class="sec" style="margin:0">${L('Ulubione miejsca','Favourite places')}</span>
  ${fav.length?fav.map(n=>`<div class="row"><span style="flex:1">${e_(n)}</span><button class="linkbtn" data-al="unfav" data-name="${e_(n)}" type="button">${L('Usuń','Remove')}</button></div>`).join(''):`<span class="sub">${L('Brak. Dodasz je w szczegółach miejsca przyciskiem „Powiadamiaj o opadach”.','None. Add them in the place details with “Alert me about snowfall”.')}</span>`}</div>
 <label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="enabled" style="width:auto"${S.enabled?' checked':''}>${L('Powiadomienia włączone','Alerts on')}</label>
 <button class="sbtn pri" type="submit">${L('Zapisz','Save')}</button></form>
 <p class="note">${L('Powiadomienia przychodzą raz na śnieżycę, rano (od 6:30), nigdy w nocy. To prognoza modelu Open-Meteo dla punktu miejsca, nie pomiar. Nie oceniają bezpieczeństwa ani otwarcia tras.','Alerts come once per snowfall, in the morning (from 6:30), never at night. They are an Open-Meteo model forecast for the place point, not a measurement. They do not assess safety or open runs.')}</p>`;
 msg={};
}
async function act(fn,okText){
 if(busy)return;busy=true;
 try{await fn();msg=okText?{ok:okText}:{}}catch(e){msg={err:String(e?.message||e)}}
 busy=false;render();
}
document.addEventListener('click',ev=>{
 const t=ev.target.closest('#albody [data-al]');if(!t||t.tagName==='FORM')return;
 const a=t.dataset.al;
 if(a==='on')act(async()=>{await enable();S.devices=(S.devices||0)+1;if(!S.saved){await save({});S.saved=true}},L('Gotowe. Powinno pojawić się powiadomienie próbne.','Done. A test notification should appear.'));
 if(a==='off')act(async()=>{await disable();S.devices=Math.max(0,(S.devices||1)-1)},L('Wyłączono na tym telefonie.','Turned off on this phone.'));
 if(a==='unfav')act(()=>save({favourites:(S.favourites||[]).filter(n=>n!==t.dataset.name)}),'');
});
document.addEventListener('submit',ev=>{
 const f=ev.target.closest('#albody form[data-al="save"]');if(!f)return;ev.preventDefault();
 const v=Object.fromEntries(new FormData(f));
 act(async()=>{
  await save({threshold_cm:+v.threshold_cm,base_threshold_cm:+v.base_threshold_cm,base_depth_cm:+v.base_depth_cm,kinds:v.kinds,area_minutes:v.area_minutes?+v.area_minutes:null,enabled:!!v.enabled});
  await syncArea(true);
 },L('Zapisano.','Saved.'));
});

// ---------------------------------------------------------------- przycisk w szczegółach miejsca (app.js)
function placeButton(name){
 const on=(S?.favourites||[]).includes(name);
 return `<div class="dbox"><button class="sbtn${on?' pri':''}" data-alfav="${e_(name)}" type="button" aria-pressed="${on}">${on?'🔔 '+L('Powiadamiam o opadach tutaj','Alerting about snowfall here'):L('Powiadamiaj o opadach tutaj','Alert me about snowfall here')}</button>${on||sub?'':`<p class="note" style="margin:6px 0 0">${L('Telefon włączysz w ustawieniach powiadomień (dzwonek u góry).','Turn on the phone in alert settings (bell at the top).')}</p>`}</div>`;
}
document.addEventListener('click',async ev=>{
 const t=ev.target.closest('[data-alfav]');if(!t||busy)return;
 const name=t.dataset.alfav;busy=true;
 try{
  if(!S)await load();
  const fav=S.favourites||[],on=fav.includes(name);
  await save({favourites:on?fav.filter(n=>n!==name):[...fav,name]});
  t.closest('.dbox').outerHTML=placeButton(name);
 }catch(e){t.insertAdjacentHTML('afterend','<p class="msg err">'+e_(e?.message||e)+'</p>')}
 busy=false;
});

// po wczytaniu danych w app.js: ustawienia w tle i odświeżenie listy okolicy (np. po zmianie punktu startu)
async function dataReady(){try{if(!S)await load();await syncArea(false)}catch{}}
return {placeButton,dataReady,open};
})();
