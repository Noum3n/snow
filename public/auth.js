/* Gdzie śnieg? - logowanie tylko dla zaproszonych (wzór: apka siłka, Noum3n/gym-tracker app/web/web.js).
   Gdy config.js ma pusty url, strona działa jak dotąd (bez logowania, data.json obok strony).
   Gdy url jest wpisany: ekran logowania, konto z zaproszenia, panel admina, a prognoza i katalog
   przychodzą z prywatnego magazynu Supabase (tylko dla aktywnych członków).
   app.js czeka na GS.ready i pobiera pliki przez GS.file(nazwa). */
window.GS=(()=>{
const C=window.GS_CFG||{};
if(!C.url||!C.key)return {locked:false,ready:Promise.resolve(),file:null};

const sb=window.supabase.createClient(C.url,C.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'gs-auth'}});
const G={get(k,d){try{const v=localStorage.getItem('gs.'+k);return v?JSON.parse(v):d}catch(e){return d}},
 set(k,v){try{v==null?localStorage.removeItem('gs.'+k):localStorage.setItem('gs.'+k,JSON.stringify(v))}catch(e){}}};
const q=s=>document.querySelector(s);
const e_=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// język: polski domyślnie, angielski do wyboru (gs.lang w telefonie; to samo ustawienie wykorzysta reszta aplikacji)
const EN={"Łączenie…": "Connecting…", "Warunki śniegowe dla skitur i nart w PL, SK i CZ. Dostęp tylko dla zaproszonych.": "Snow conditions for ski touring and skiing in PL, SK and CZ. Invitation only.", "E-mail": "Email", "Hasło": "Password", "Zaloguj się": "Log in", "Nie pamiętam hasła": "Forgot password", "Mam kod zaproszenia": "I have an invite code", "Konto zakładasz z linku z zaproszeniem.": "You create an account from an invitation link.", "Wpisz kod z zaproszenia.": "Enter the code from your invitation.", "Kod zaproszenia": "Invite code", "Dalej": "Next", "Wróć do logowania": "Back to login", "Masz zaproszenie. Załóż konto: wystarczy e-mail i hasło.": "You have an invitation. Create an account: just an email and a password.", "Imię (widzi je tylko admin)": "Name (only the admin sees it)", "Hasło (min. 8 znaków)": "Password (min. 8 characters)", "Załóż konto": "Create account", "Zapamiętaj hasło (np. w menedżerze haseł w telefonie). Gdy je zapomnisz, poproś admina o kod zmiany hasła.": "Save your password (e.g. in your phone\\'s password manager). If you forget it, ask the admin for a reset code.", "Mam już konto: zaloguj się": "I already have an account: log in", "Wpisz inny kod": "Enter another code", "Zmiana hasła kodem od admina.": "Change your password with a code from the admin.", "E-mail konta": "Account email", "Kod od admina": "Code from the admin", "Nowe hasło (min. 8 znaków)": "New password (min. 8 characters)", "Ustaw nowe hasło": "Set new password", "Nie masz kodu? Napisz do osoby, która Cię zaprosiła.": "No code? Message the person who invited you.", "nie ma jeszcze dostępu.": "has no access yet.", "Konto": "Account", "Dołącz": "Join", "Sprawdź ponownie": "Check again", "Wyloguj": "Log out", "Dostęp do tego konta został wstrzymany przez admina.": "The admin has suspended access for this account.", "Brak połączenia z internetem. Sprawdź połączenie.": "No internet connection. Check your connection.", "Spróbuj ponownie": "Try again", "To zaproszenie wygasło. Poproś o nowe.": "This invitation has expired. Ask for a new one.", "To zaproszenie zostało już wykorzystane. Jeśli masz konto, zaloguj się.": "This invitation has already been used. If you have an account, log in.", "To zaproszenie zostało anulowane.": "This invitation was cancelled.", "Nie ma takiego kodu zaproszenia. Sprawdź link albo kod.": "No such invite code. Check the link or code.", "Limit kont jest wyczerpany. Daj znać osobie, która Cię zaprosiła.": "The account limit is reached. Tell the person who invited you.", "Kod nie pasuje do tego adresu e-mail.": "The code does not match this email.", "Kod wygasł (ważny 24 h). Poproś o nowy.": "The code has expired (valid 24 h). Ask for a new one.", "Ten kod został już wykorzystany. Poproś o nowy.": "This code has already been used. Ask for a new one.", "Hasło musi mieć co najmniej 8 znaków.": "The password must have at least 8 characters.", "Brak połączenia z internetem. Spróbuj za chwilę.": "No internet connection. Try again in a moment.", "Nieprawidłowy e-mail lub hasło.": "Wrong email or password.", "Konto z tym adresem już istnieje. Zaloguj się.": "An account with this email already exists. Log in.", "Hasło jest za słabe: użyj co najmniej 8 znaków.": "The password is too weak: use at least 8 characters.", "Nieprawidłowy adres e-mail.": "Invalid email address.", "Za dużo prób. Odczekaj chwilę i spróbuj ponownie.": "Too many attempts. Wait a moment and try again.", "Coś poszło nie tak: ": "Something went wrong: ", "Konto czeka na potwierdzenie e-mail. Daj znać adminowi: w Supabase trzeba wyłączyć potwierdzanie e-mail.": "The account is waiting for email confirmation. Tell the admin: email confirmation must be turned off in Supabase.", "Hasło zmienione. Zaloguj się nowym hasłem.": "Password changed. Log in with the new password.", "Zalogowano jako": "Logged in as", "Panel admina: zaproszenia i konta": "Admin panel: invitations and accounts", "Zapisz imię": "Save name", "Usuń konto: na pewno?": "Delete account: are you sure?", "Nie usuwaj": "Keep it", "Usuń moje konto": "Delete my account", "Aplikacja zapisuje na koncie tylko e-mail, imię i datę ostatniej wizyty. Ustawienia (punkt startowy, limity) są tylko w tym telefonie.": "The app stores only your email, name and last visit on the account. Settings (start point, limits) stay on this phone. If you turn on snowfall alerts, the account also keeps the chosen places, threshold and the phone's notification address (no home address).", "Zapisano.": "Saved.", "Zamknij": "Close", "Język": "Language"};
let lang=G.get('lang','pl')==='en'?'en':'pl';
const t=s=>lang==='en'&&EN[s]||s;
if(lang==='en')document.documentElement.lang='en';
const appUrl=()=>location.origin+location.pathname;
const fmtD=d=>d?new Date(d).toLocaleDateString('pl-PL',{day:'numeric',month:'short',year:'numeric'}):'-';
const fmtDT=d=>d?new Date(d).toLocaleString('pl-PL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'-';

// zaproszenie z linku: ?zaproszenie=KOD, zapamiętane do czasu założenia konta
try{const u=new URL(location.href),c=u.searchParams.get('zaproszenie');
 if(c){G.set('invite',c.trim().toUpperCase());u.searchParams.delete('zaproszenie');history.replaceState(null,'',u.pathname+u.search+u.hash)}}catch(e){}

let me=null,user=null,opened;
const ready=new Promise(r=>opened=r);
const isNet=e=>!navigator.onLine||!!(e&&(e.name==='AuthRetryableFetchError'||/fetch|network|load failed|timeout/i.test(String(e.message||e))));
const INVITE_MSG={expired:t('To zaproszenie wygasło. Poproś o nowe.'),used:t('To zaproszenie zostało już wykorzystane. Jeśli masz konto, zaloguj się.'),
 revoked:t('To zaproszenie zostało anulowane.'),invalid:t('Nie ma takiego kodu zaproszenia. Sprawdź link albo kod.'),
 full:t('Limit kont jest wyczerpany. Daj znać osobie, która Cię zaprosiła.')};
const RESET_MSG={invalid:t('Kod nie pasuje do tego adresu e-mail.'),expired:t('Kod wygasł (ważny 24 h). Poproś o nowy.'),used:t('Ten kod został już wykorzystany. Poproś o nowy.'),
 weak:t('Hasło musi mieć co najmniej 8 znaków.')};
function authMsg(err){const m=String(err&&err.message||err||'');
 if(isNet(err))return t('Brak połączenia z internetem. Spróbuj za chwilę.');
 if(/invalid login credentials/i.test(m))return t('Nieprawidłowy e-mail lub hasło.');
 if(/already registered|already exists/i.test(m))return t('Konto z tym adresem już istnieje. Zaloguj się.');
 if(/password/i.test(m)&&/(least|short|weak|characters)/i.test(m))return t('Hasło jest za słabe: użyj co najmniej 8 znaków.');
 if(/email/i.test(m)&&/invalid/i.test(m))return t('Nieprawidłowy adres e-mail.');
 if(/rate limit|too many/i.test(m))return t('Za dużo prób. Odczekaj chwilę i spróbuj ponownie.');
 return t('Coś poszło nie tak: ')+m;}
async function rpc(fn,args){try{return await sb.rpc(fn,args||{})}catch(e){return {error:e}}}

// ---------------------------------------------------------------- elementy strony
document.body.insertAdjacentHTML('beforeend',`
<div class="sheet gate" id="gate" role="dialog" aria-modal="true" aria-label="Logowanie"><div class="sheetin"><div id="gbody"><h1 class="brand">Gdzie śnieg?</h1><p class="lead">${t('Łączenie…')}</p></div></div></div>
<div class="sheet" id="acct" hidden role="dialog" aria-modal="true" aria-labelledby="actitle"><div class="sheetin">
 <div class="sheethead"><h2 id="actitle">${t('Konto')}</h2><button class="sbtn" data-close="acct" type="button">${t('Zamknij')}</button></div><div id="acbody"></div></div></div>
<div class="sheet" id="admin" hidden role="dialog" aria-modal="true" aria-labelledby="adtitle"><div class="sheetin">
 <div class="sheethead"><h2 id="adtitle">Admin</h2><button class="sbtn" data-close="admin" type="button">${t('Zamknij')}</button></div><div id="adbody"></div></div></div>`);
document.body.classList.add('lock');
const top=q('header .top');
if(top)top.insertAdjacentHTML('beforeend',`<button id="acctBtn" class="acctbtn" type="button" hidden>${t('Konto')}</button>`);
function openSheet(id){q('#'+id).hidden=false;document.body.classList.add('lock');q('#'+id).scrollTop=0}
function closeSheet(id){q('#'+id).hidden=true;if([...document.querySelectorAll('.sheet')].every(x=>x.hidden))document.body.classList.remove('lock')}
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-close]');if(b)closeSheet(b.dataset.close)});
q('#acctBtn')&&(q('#acctBtn').onclick=()=>{renderAcct();openSheet('acct')});

// ---------------------------------------------------------------- ekran logowania
let gm={mode:'loading'};
function gate(mode,o={}){gm={mode,...o};openSheet('gate');renderGate();
 const f=q('#gate input');if(f&&!f.value&&!('ontouchstart' in window))f.focus()}
const msgHtml=()=>(gm.err?`<p class="msg err" role="alert">${e_(gm.err)}</p>`:'')+(gm.ok?`<p class="msg ok" role="status">${e_(gm.ok)}</p>`:'');
function renderGate(){
 const m=gm.mode,inv=G.get('invite',null);
 let h=`<div class="langsw"><button type="button" data-lang="pl" aria-pressed="${lang==='pl'}">PL</button><button type="button" data-lang="en" aria-pressed="${lang==='en'}">EN</button></div><h1 class="brand">Gdzie śnieg?</h1>`;
 if(m==='loading')h+=`<p class="lead">${t('Łączenie…')}</p>`;
 else if(m==='login')h+=`<p class="lead">${t('Warunki śniegowe dla skitur i nart w PL, SK i CZ. Dostęp tylko dla zaproszonych.')}</p>${msgHtml()}
  <form class="form" data-g="login"><label>${t('E-mail')}<input name="email" type="email" autocomplete="username" required value="${e_(gm.email||'')}"></label>
  <label>${t('Hasło')}<input name="password" type="password" autocomplete="current-password" required></label>
  <button class="sbtn pri" type="submit">${t('Zaloguj się')}</button></form>
  <div class="links"><button class="linkbtn" data-ga="reset" type="button">${t('Nie pamiętam hasła')}</button>
  <button class="linkbtn" data-ga="code" type="button">${t('Mam kod zaproszenia')}</button></div>
  <p class="note">${t('Konto zakładasz z linku z zaproszeniem.')}</p>`;
 else if(m==='code')h+=`<p class="lead">${t('Wpisz kod z zaproszenia.')}</p>${msgHtml()}
  <form class="form" data-g="code"><label>${t('Kod zaproszenia')}<input name="code" autocomplete="off" autocapitalize="characters" required value="${e_(inv||'')}"></label>
  <button class="sbtn pri" type="submit">${t('Dalej')}</button></form>
  <div class="links"><button class="linkbtn" data-ga="login" type="button">${t('Wróć do logowania')}</button></div>`;
 else if(m==='signup')h+=`<p class="lead">${t('Masz zaproszenie. Załóż konto: wystarczy e-mail i hasło.')}</p>${msgHtml()}
  <form class="form" data-g="signup"><label>${t('Imię (widzi je tylko admin)')}<input name="name" autocomplete="given-name" maxlength="60" value="${e_(gm.name||'')}"></label>
  <label>${t('E-mail')}<input name="email" type="email" autocomplete="username" required value="${e_(gm.email||'')}"></label>
  <label>${t('Hasło (min. 8 znaków)')}<input name="password" type="password" autocomplete="new-password" minlength="8" required></label>
  <button class="sbtn pri" type="submit">${t('Załóż konto')}</button></form>
  <p class="note">${t('Zapamiętaj hasło (np. w menedżerze haseł w telefonie). Gdy je zapomnisz, poproś admina o kod zmiany hasła.')}</p>
  <div class="links"><button class="linkbtn" data-ga="login" type="button">${t('Mam już konto: zaloguj się')}</button></div>`;
 else if(m==='badinvite')h+=`${msgHtml()}<div class="links"><button class="linkbtn" data-ga="code" type="button">${t('Wpisz inny kod')}</button><button class="linkbtn" data-ga="login" type="button">${t('Zaloguj się')}</button></div>`;
 else if(m==='reset')h+=`<p class="lead">${t('Zmiana hasła kodem od admina.')}</p>${msgHtml()}
  <form class="form" data-g="reset"><label>${t('E-mail konta')}<input name="email" type="email" autocomplete="username" required value="${e_(gm.email||'')}"></label>
  <label>${t('Kod od admina')}<input name="code" autocomplete="one-time-code" autocapitalize="characters" required></label>
  <label>${t('Nowe hasło (min. 8 znaków)')}<input name="password" type="password" autocomplete="new-password" minlength="8" required></label>
  <button class="sbtn pri" type="submit">${t('Ustaw nowe hasło')}</button></form>
  <p class="note">${t('Nie masz kodu? Napisz do osoby, która Cię zaprosiła.')}</p>
  <div class="links"><button class="linkbtn" data-ga="login" type="button">${t('Wróć do logowania')}</button></div>`;
 else if(m==='nomember')h+=`<p class="lead">${t('Konto')} <strong>${e_(gm.email||'')}</strong> ${t('nie ma jeszcze dostępu.')}</p>${msgHtml()}
  <form class="form" data-g="redeem"><label>${t('Kod zaproszenia')}<input name="code" autocomplete="off" autocapitalize="characters" required></label>
  <button class="sbtn pri" type="submit">${t('Dołącz')}</button></form>
  <div class="links"><button class="linkbtn" data-ga="retry" type="button">${t('Sprawdź ponownie')}</button><button class="linkbtn" data-ga="logout" type="button">${t('Wyloguj')}</button></div>`;
 else if(m==='blocked')h+=`<p class="msg err">${t('Dostęp do tego konta został wstrzymany przez admina.')}</p><div class="links"><button class="linkbtn" data-ga="logout" type="button">${t('Wyloguj')}</button></div>`;
 else if(m==='offline')h+=`<p class="msg err">${t('Brak połączenia z internetem. Sprawdź połączenie.')}</p><div class="links"><button class="linkbtn" data-ga="retry" type="button">${t('Spróbuj ponownie')}</button></div>`;
 q('#gbody').innerHTML=h;
}
q('#gate').addEventListener('click',async ev=>{const L=ev.target.closest('[data-lang]');if(L){if(L.dataset.lang!==lang){G.set('lang',L.dataset.lang);location.reload()}return}
 const b=ev.target.closest('[data-ga]');if(!b)return;const a=b.dataset.ga;
 const email=(q('#gate input[name=email]')||{}).value||gm.email||'';
 if(a==='login')gate('login',{email});
 else if(a==='reset')gate('reset',{email});
 else if(a==='code')gate('code');
 else if(a==='logout')await logout();
 else if(a==='retry')user?await enter(user):await init();
});
q('#gate').addEventListener('submit',async ev=>{ev.preventDefault();const f=ev.target,k=f.dataset.g,v=Object.fromEntries(new FormData(f));
 const btn=f.querySelector('[type=submit]');if(btn.disabled)return;btn.disabled=true;
 try{
  if(k==='login'){
   const {data,error}=await sb.auth.signInWithPassword({email:v.email.trim(),password:v.password});
   if(error)return gate('login',{email:v.email,err:authMsg(error)});
   await enter(data.user);
  }else if(k==='code'){
   const code=v.code.trim().toUpperCase();G.set('invite',code);await checkInvite(code);
  }else if(k==='signup'){
   if(v.password.length<8)return gate('signup',{...v,err:RESET_MSG.weak});
   const code=G.get('invite',null);if(!code)return gate('code');
   const st=await rpc('check_invite',{p_code:code});
   if(st.error)return gate('signup',{...v,err:authMsg(st.error)});
   if(st.data!=='valid'){G.set('invite',null);return gate('badinvite',{err:INVITE_MSG[st.data]||st.data})}
   G.set('invite_name',v.name.trim());
   const {data,error}=await sb.auth.signUp({email:v.email.trim(),password:v.password,options:{data:{name:v.name.trim()}}});
   if(error)return gate(/already/i.test(error.message)?'login':'signup',{...v,err:authMsg(error)});
   if(!data.session){
    // bez sesji: konto już istniało (puste identities) albo Supabase czeka na potwierdzenie e-mail (ustawienie "Confirm email" włączone)
    const exists=data.user&&Array.isArray(data.user.identities)&&!data.user.identities.length;
    return gate('login',{email:v.email,err:exists?t('Konto z tym adresem już istnieje. Zaloguj się.'):t('Konto czeka na potwierdzenie e-mail. Daj znać adminowi: w Supabase trzeba wyłączyć potwierdzanie e-mail.')});
   }
   await enter(data.user);
  }else if(k==='redeem'){
   if(!user)return gate('login');
   await redeem(v.code.trim().toUpperCase(),G.get('invite_name',''));
  }else if(k==='reset'){
   const {data,error}=await rpc('reset_password_with_code',{p_email:v.email.trim(),p_code:v.code.trim(),p_password:v.password});
   if(error)return gate('reset',{email:v.email,err:authMsg(error)});
   if(data!=='ok')return gate('reset',{email:v.email,err:RESET_MSG[data]||data});
   gate('login',{email:v.email,ok:t('Hasło zmienione. Zaloguj się nowym hasłem.')});
  }
 }finally{btn.disabled=false}
});
async function checkInvite(code){
 const {data,error}=await rpc('check_invite',{p_code:code});
 if(error)return gate('code',{err:authMsg(error)});
 if(data==='valid')return gate('signup');
 G.set('invite',null);gate('badinvite',{err:INVITE_MSG[data]||data});
}
async function redeem(code,name){
 const {data,error}=await rpc('redeem_invite',{p_code:code,p_name:name||''});
 if(error)return gate('nomember',{email:user&&user.email,err:authMsg(error)});
 G.set('invite',null);
 if(data==='ok'||data==='already'){G.set('invite_name',null);return enter(user)}
 gate('nomember',{email:user&&user.email,err:INVITE_MSG[data]||data});
}

// ---------------------------------------------------------------- start
async function init(){
 gate('loading');
 let sess=null,err=null;
 try{const r=await sb.auth.getSession();sess=r.data&&r.data.session;err=r.error}catch(e){err=e}
 if(!sess){
  if(isNet(err))return gate('offline');
  const code=G.get('invite',null);
  return code?checkInvite(code):gate('login');
 }
 await enter(sess.user);
}
async function enter(u){
 user=u;
 let m=null,error=null;
 try{const r=await sb.from('members').select('user_id,display_name,is_admin,blocked').eq('user_id',u.id).maybeSingle();m=r.data;error=r.error}catch(e){error=e}
 if(error)return gate(isNet(error)?'offline':'login',{err:authMsg(error)});
 if(!m){const code=G.get('invite',null);if(code)return redeem(code,G.get('invite_name',''));return gate('nomember',{email:u.email})}
 if(m.blocked)return gate('blocked');
 me={uid:u.id,email:u.email,name:m.display_name,admin:m.is_admin};
 closeSheet('gate');
 const b=q('#acctBtn');if(b){b.hidden=false;b.textContent=me.admin?'Admin':t('Konto')}
 rpc('touch');
 opened();
}
async function logout(){
 try{await sb.auth.signOut({scope:'local'})}catch(e){}
 location.reload();
}
sb.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT'&&me){me=null;location.reload()}});

// pliki z prywatnego magazynu: plik.json.gz, rozpakowany w przeglądarce (iOS 16.4+)
async function file(name){
 const {data,error}=await sb.storage.from('data').download(name+'.gz');
 if(error)throw error;
 const s=data.stream().pipeThrough(new DecompressionStream('gzip'));
 return JSON.parse(await new Response(s).text());
}

// ---------------------------------------------------------------- konto
let acc={};
function renderAcct(){
 let h=`${acc.ok?`<p class="msg ok" role="status">${e_(acc.ok)}</p>`:''}${acc.err?`<p class="msg err" role="alert">${e_(acc.err)}</p>`:''}
 <div class="card"><span class="sub">${t('Zalogowano jako')}</span><strong style="overflow-wrap:anywhere">${e_(me.email)}</strong>${me.admin?'<span class="sub">admin</span>':''}</div>
 ${me.admin?`<button class="sbtn pri" data-ac="admin" type="button">${t('Panel admina: zaproszenia i konta')}</button>`:''}
 <form class="form" data-ac="name"><label>${t('Imię (widzi je tylko admin)')}<input name="name" maxlength="60" value="${e_(me.name||'')}"></label><button class="sbtn" type="submit">${t('Zapisz imię')}</button></form>
 <div class="card"><span class="sub">Język / Language</span><div class="langsw" style="justify-content:flex-start"><button type="button" data-lang="pl" aria-pressed="${lang==='pl'}">PL</button><button type="button" data-lang="en" aria-pressed="${lang==='en'}">EN</button></div></div>
 <button class="sbtn" data-ac="logout" type="button">${t('Wyloguj')}</button>
 ${me.admin?'':acc.del?`<button class="sbtn danger" data-ac="delyes" type="button">${t('Usuń konto: na pewno?')}</button><button class="linkbtn" data-ac="delno" type="button">${t('Nie usuwaj')}</button>`:`<button class="linkbtn" data-ac="del" type="button">${t('Usuń moje konto')}</button>`}
 <p class="note">${t('Aplikacja zapisuje na koncie tylko e-mail, imię i datę ostatniej wizyty. Ustawienia (punkt startowy, limity) są tylko w tym telefonie. Gdy włączysz powiadomienia o opadach, konto zapamiętuje też wybrane miejsca, próg i adres powiadomień telefonu (bez adresu domowego).')}</p>`;
 q('#acbody').innerHTML=h;acc={};
}
q('#acbody').addEventListener('click',async ev=>{const L=ev.target.closest('[data-lang]');if(L){if(L.dataset.lang!==lang){G.set('lang',L.dataset.lang);location.reload()}return}
 const b=ev.target.closest('[data-ac]');if(!b||b.tagName==='FORM')return;const a=b.dataset.ac;
 if(a==='admin'){closeSheet('acct');openSheet('admin');return loadAdmin()}
 if(a==='logout')return logout();
 if(a==='del'){acc={del:true};return renderAcct()}
 if(a==='delno')return renderAcct();
 if(a==='delyes'){const {error}=await rpc('delete_my_account');if(error){acc={err:authMsg(error)};return renderAcct()}return logout()}
});
q('#acbody').addEventListener('submit',async ev=>{ev.preventDefault();const v=Object.fromEntries(new FormData(ev.target));
 const {error}=await rpc('set_display_name',{p_name:v.name});
 if(error)acc={err:authMsg(error)};else{me.name=v.name.trim();acc={ok:t('Zapisano.')}}renderAcct()});

// ---------------------------------------------------------------- admin
let ad={},AD=null;
const ST_PL={pending:'oczekuje',used:'wykorzystane',expired:'wygasło',revoked:'anulowane'};
const inviteText=(code,exp)=>`Cześć! Zapraszam Cię do aplikacji „Gdzie śnieg?” (warunki na skitury i narty w PL, SK i CZ). Otwórz link na telefonie i załóż konto (e-mail + hasło):\n${appUrl()}?zaproszenie=${code}\n\nZaproszenie jest jednorazowe, ważne do ${fmtD(exp)}. Potem dodaj aplikację do ekranu głównego (iPhone: Safari > Udostępnij > Do ekranu początkowego; Android: menu > Dodaj do ekranu głównego).`;
const resetText=code=>`Kod do zmiany hasła w aplikacji „Gdzie śnieg?”: ${code}\nWażny 24 godziny. W aplikacji: Nie pamiętam hasła > wpisz e-mail, kod i nowe hasło.\n${appUrl()}`;
async function share(text,box){
 try{if(navigator.share){await navigator.share({text});return}}catch(e){if(e&&e.name==='AbortError')return}
 try{await navigator.clipboard.writeText(text);if(box)box.textContent='Skopiowano. Wklej w SMS lub komunikatorze.'}
 catch(e){if(box)box.textContent='Zaznacz tekst powyżej i skopiuj.'}
}
async function loadAdmin(){
 q('#adbody').innerHTML='<p class="note">Wczytywanie…</p>';
 const {data,error}=await rpc('admin_overview');
 if(error){q('#adbody').innerHTML=`<p class="msg err">${e_(authMsg(error))}</p>`;return}
 AD=data;renderAdmin();
}
function renderAdmin(){
 const A=AD,s=A.settings,mine=me.uid,nameOf=m=>m.admin_label||m.display_name||m.email;
 let h=`${ad.ok?`<p class="msg ok" role="status">${e_(ad.ok)}</p>`:''}${ad.err?`<p class="msg err" role="alert">${e_(ad.err)}</p>`:''}
 <div class="card"><span class="sub">Konta</span><strong>${A.member_count} z ${s.max_members}</strong></div>
 <h3 class="sec">Zaproś</h3>
 <form class="form" data-ad="invite"><label>Dla kogo? (notatka widoczna tylko dla Ciebie)<input name="note" maxlength="100" placeholder="np. dla Kasi" autocomplete="off"></label><button class="sbtn pri" type="submit">Utwórz zaproszenie</button></form>`;
 if(ad.invite){const i=ad.invite;h+=`<div class="card"><span class="sub">Nowe zaproszenie${i.note?': '+e_(i.note):''}</span><span class="codebox">${e_(i.code)}</span>
  <textarea readonly rows="7">${e_(inviteText(i.code,i.expires_at))}</textarea>
  <div class="row"><button class="sbtn pri" data-ad="share" type="button">Wyślij zaproszenie</button><span class="sub" data-box></span></div></div>`}
 if(ad.reset){const r=ad.reset;h+=`<div class="card"><span class="sub">Kod zmiany hasła dla: ${e_(r.who)}</span><span class="codebox">${e_(r.code)}</span>
  <textarea readonly rows="4">${e_(resetText(r.code))}</textarea>
  <div class="row"><button class="sbtn pri" data-ad="sharereset" type="button">Wyślij kod</button><span class="sub" data-box></span></div></div>`}
 h+='<h3 class="sec">Konta</h3>'+A.members.map(m=>`<div class="card" data-u="${m.user_id}">
  <div class="row" style="justify-content:space-between"><strong style="overflow-wrap:anywhere">${e_(nameOf(m))}</strong>${m.is_admin?'<span class="st used">admin</span>':''}${m.blocked?'<span class="st revoked">zablokowane</span>':''}</div>
  <span class="sub">${e_(m.email)}${m.display_name&&m.admin_label?' • imię: '+e_(m.display_name):''}</span>
  ${m.invite_note?`<span class="sub">Z zaproszenia: ${e_(m.invite_note)}</span>`:''}
  <span class="sub">Od ${fmtD(m.created_at)} • ostatnio ${fmtDT(m.last_seen_at)}</span>
  ${ad.label===m.user_id?`<form class="row" data-ad="label"><input name="label" maxlength="60" value="${e_(m.admin_label||'')}" placeholder="np. Tomek z pracy" style="flex:1 1 140px"><button class="sbtn pri" type="submit">Zapisz</button><button class="sbtn" data-ad="cancel" type="button">Anuluj</button></form>`
   :`<div class="row"><button class="sbtn" data-ad="labelopen" type="button">Etykieta</button><button class="sbtn" data-ad="reset" type="button">Kod zmiany hasła</button>
   ${m.user_id!==mine?(ad.block===m.user_id?`<button class="sbtn danger" data-ad="blockyes" type="button">${m.blocked?'Odblokuj':'Zablokuj'}: na pewno?</button><button class="sbtn" data-ad="cancel" type="button">Anuluj</button>`
    :`<button class="sbtn" data-ad="block" type="button">${m.blocked?'Odblokuj':'Zablokuj'}</button>`):''}</div>`}
 </div>`).join('');
 h+='<h3 class="sec">Zaproszenia</h3>'+(A.invites.length?A.invites.map(i=>`<div class="card" data-code="${e_(i.code)}">
  <div class="row" style="justify-content:space-between"><strong>${e_(i.note||'(bez notatki)')}</strong><span class="st ${i.status}">${ST_PL[i.status]||i.status}</span></div>
  <span class="sub mono">${e_(i.code)}</span>
  <span class="sub">Utworzone ${fmtD(i.created_at)}${i.status==='pending'?' • ważne do '+fmtD(i.expires_at):''}${i.used_by_email?` • konto: ${e_(i.used_by_email)} (${fmtD(i.used_at)})`:''}</span>
  ${i.status==='pending'?`<div class="row"><button class="sbtn" data-ad="resend" type="button">Wyślij ponownie</button>${ad.revoke===i.code?`<button class="sbtn danger" data-ad="revokeyes" type="button">Anuluj zaproszenie: na pewno?</button><button class="sbtn" data-ad="cancel" type="button">Nie</button>`:'<button class="sbtn" data-ad="revoke" type="button">Anuluj</button>'}<span class="sub" data-box></span></div>`:''}
 </div>`).join(''):'<p class="note">Brak zaproszeń.</p>');
 h+=`<h3 class="sec">Ustawienia</h3>
 <form class="form" data-ad="limits"><label>Limit kont<input name="max" type="number" min="1" max="1000" value="${s.max_members}" inputmode="numeric"></label>
 <label>Ważność zaproszenia (dni)<input name="days" type="number" min="1" max="60" value="${s.invite_days}" inputmode="numeric"></label><button class="sbtn" type="submit">Zapisz ustawienia</button></form>
 <p class="note">Zablokowana osoba od razu traci dostęp do danych (najpóźniej po godzinie także na innych urządzeniach).</p>`;
 q('#adbody').innerHTML=h;
}
async function adCall(fn,args,ok){const {data,error}=await rpc(fn,args);
 if(error){ad={err:authMsg(error)};renderAdmin();q('#admin').scrollTop=0;return null}
 ad=ok?{ok}:{};await loadAdmin();return data??true}
q('#adbody').addEventListener('click',async ev=>{const b=ev.target.closest('button[data-ad]');if(!b||b.type==='submit')return;const a=b.dataset.ad;
 const card=b.closest('[data-u]'),uid=card&&card.dataset.u,ic=b.closest('[data-code]'),code=ic&&ic.dataset.code,box=(b.closest('.row')||b.parentNode).querySelector('[data-box]');
 const m=uid&&AD.members.find(x=>x.user_id===uid);
 if(a==='share'){const i=ad.invite;return share(inviteText(i.code,i.expires_at),box)}
 if(a==='sharereset')return share(resetText(ad.reset.code),box);
 if(a==='resend'){const i=AD.invites.find(x=>x.code===code);return share(inviteText(i.code,i.expires_at),box)}
 if(a==='cancel'){ad={};return renderAdmin()}
 if(a==='labelopen'){ad={label:uid};renderAdmin();const i=q(`[data-u="${uid}"] input[name=label]`);i&&i.focus();return}
 if(a==='block'){ad={block:uid};return renderAdmin()}
 if(a==='blockyes')return adCall('admin_set_blocked',{p_user:uid,p_blocked:!m.blocked},m.blocked?'Konto odblokowane.':'Konto zablokowane.');
 if(a==='reset'){b.disabled=true;const {data,error}=await rpc('admin_create_password_reset',{p_user:uid});b.disabled=false;
  ad=error?{err:authMsg(error)}:{reset:{code:data,who:nameOf(m)}};renderAdmin();q('#admin').scrollTop=0;return}
 if(a==='revoke'){ad={revoke:code};return renderAdmin()}
 if(a==='revokeyes')return adCall('revoke_invite',{p_code:code},'Zaproszenie anulowane.');
});
const nameOf=m=>m.admin_label||m.display_name||m.email;
q('#adbody').addEventListener('submit',async ev=>{ev.preventDefault();const f=ev.target,k=f.dataset.ad,v=Object.fromEntries(new FormData(f));
 const btn=f.querySelector('[type=submit]');if(btn)btn.disabled=true;
 try{
  if(k==='invite'){const {data,error}=await rpc('create_invite',{p_note:v.note.trim()});
   if(error){ad={err:authMsg(error)};renderAdmin();return}
   ad={};await loadAdmin();const i=AD.invites.find(x=>x.code===data);ad={invite:i||{code:data,note:v.note,expires_at:null}};renderAdmin();q('#admin').scrollTop=0}
  else if(k==='label'){const uid=f.closest('[data-u]').dataset.u;await adCall('admin_set_label',{p_user:uid,p_label:v.label})}
  else if(k==='limits')await adCall('admin_set_limits',{p_max_members:+v.max,p_invite_days:+v.days},'Zapisano ustawienia.');
 }finally{if(btn&&btn.isConnected)btn.disabled=false}
});

init().catch(e=>gate('login',{err:authMsg(e)}));
// powiadomienia (alerts.js): wywołania bazy i okna
return {locked:true,ready,file,rpc,openSheet,closeSheet,lang};
})();
