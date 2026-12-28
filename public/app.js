'use strict';
// Język: polski domyślnie, angielski z ustawienia gs.lang (ekran logowania lub Konto). Teksty: T('polski') > EN.
const LANG=(()=>{try{return JSON.parse(localStorage.getItem('gs.lang'))==='en'?'en':'pl'}catch{return 'pl'}})();
const LOC=LANG==='en'?'en-GB':'pl-PL';
const EN={"dziś": "today", "Dziś": "Today", "Jutro": "Tomorrow", "Pojutrze": "Day after", "niski": "low", "umiarkowany": "moderate", "znaczny": "considerable", "wysoki": "high", "bardzo wysoki": "very high", "brak śniegu": "no snow", "brak oceny": "no rating", "świeży śnieg": "new snow", "śnieg przewiany": "wind slab", "słabe warstwy trwałe": "persistent weak layers", "mokry śnieg": "wet snow", "śnieg ślizgający się": "gliding snow", "nawisy": "cornices", "sytuacja korzystna": "favourable situation", "brak danych o komunikatach": "no bulletin data", "Stopień ": "Level ", ") • ważny do ": ") • valid until ", "Brak komunikatu lawinowego dla tego rejonu.": "No avalanche bulletin for this area.", "Komunikat nie jest pobierany automatycznie. Sprawdź u źródła.": "The bulletin is not fetched automatically. Check the source.", "Komunikat wygasł ": "The bulletin expired ", ". Nowego jeszcze nie pobrano.": ". A new one has not been fetched yet.", "Komunikat na ten dzień jeszcze nie wydany. Ostatni ważny do ": "No bulletin issued for this day yet. The last one is valid until ", "Brak komunikatu dla tego rejonu na ten dzień.": "No bulletin for this area on this day.", "Błąd pobrania komunikatu (": "Error fetching the bulletin (", "). Sprawdź u źródła.": "). Check the source.", " powyżej ": " above ", " poniżej ": " below ", "granicy lasu": "the treeline", " (rano)": " (morning)", " (po południu)": " (afternoon)", "<small>Problemy: ": "<small>Problems: ", " • wydany ": " • issued ", " • pobrano ": " • fetched ", "<div class=\"box\"><h3>Komunikat lawinowy</h3><p class=\"": "<div class=\"box\"><h3>Avalanche bulletin</h3><p class=\"", "\">Oficjalny komunikat ↗</a></p><small>Źródło: biuletyny EAWS (avalanche.report). Aplikacja nie ocenia bezpieczeństwa.</small></div>": "\">Official bulletin ↗</a></p><small>Source: EAWS bulletins (avalanche.report). The app does not assess safety.</small></div>", "Świeży śnieg": "New snow", "cm w 24 h do 9:00": "cm in 24 h to 9:00", "Pokrywa": "Snow depth", "cm pokrywy (model)": "cm snow depth (model)", "Wynik": "Score", "punkty na 100": "points out of 100", "\">lawiny ": "\">avalanche ", "bez komunikatu": "no bulletin", "komunikat u źródła": "bulletin at source", "błąd pobrania": "fetch error", "brak na ten dzień": "none for this day", " innych": " more", " i ": " and ", "Nie rozpoznano punktu startu. Wpisz miejscowość albo współrzędne (np. 50.06, 19.94). ": "Start point not recognised. Enter a town or coordinates (e.g. 50.06, 19.94). ", "Bez czasu dojazdu, poza rankingiem (": "No drive time, left out of the ranking (", ". Wpisz czas w szczegółach miejsca.</p>": ". Enter the time in the place details.</p>", "<p class=\"note\">Brak pełnej prognozy (": "<p class=\"note\">No full forecast (", "<div class=\"card\"><b>Brak danych do rankingu.</b><p class=\"note\">": "<div class=\"card\"><b>No data for the ranking.</b><p class=\"note\">", "Najwięcej świeżego śniegu tego dnia": "Most new snow that day", " (następne miejsce: ": " (next place: ", "Świeży śnieg ": "New snow ", " cm, najlepszy bilans wszystkich warunków": " cm, best balance of all conditions", "Pokrywa ": "Snow depth ", " cm (model, nie pomiar)": " cm (model, not measured)", "°C o 9:00, porywy do ": "°C at 9:00, gusts up to ", ", silny wiatr": ", strong wind", "Dobra widoczność rano": "Good visibility in the morning", "Słaba widoczność rano (mgła lub opad)": "Poor visibility in the morning (fog or snowfall)", "Widoczność rano ": "Morning visibility ", "Najlepiej w ciągu 72 h": "Best in the next 72 h", "Najlepiej ": "Best ", "</b><span>cm świeżego śniegu<br><span class=\"small\">w 24 h do 9:00 (model)</span></span></div>": "</b><span>cm of new snow<br><span class=\"small\">in 24 h to 9:00 (model)</span></span></div>", "<div class=\"scorebar\"><span>Wynik warunków</span><b>": "<div class=\"scorebar\"><span>Conditions score</span><b>", "\">Szczegóły i prognoza godzinowa</button></p></div>": "\">Details and hourly forecast</button></p></div>", "<div class=\"kicker\">Kiedy w tym miejscu</div><div class=\"when3\">": "<div class=\"kicker\">When at this place</div><div class=\"when3\">", "brak danych": "no data", " pkt": " pts", "<div class=\"kicker\">Inne dobre opcje</div>": "<div class=\"kicker\">Other good options</div>", " cm świeżego · pokrywa ": " cm new · depth ", " pkt</b></button>": " pts</b></button>", "<div class=\"warnbox note\">Otwarcie tras: brak potwierdzenia. Pokrywa to śnieg naturalny z modelu. Sprawdź u operatora.</div>": "<div class=\"warnbox note\">Open runs: not confirmed. Snow depth is natural snow from the model. Check with the operator.</div>", "<p class=\"small\">Opad śniegu w ciągu dnia (cm na 6 h)</p><div class=\"blocks\">": "<p class=\"small\">Snowfall during the day (cm per 6 h)</p><div class=\"blocks\">", "brak": "none", "Świeży 24 h": "New 24 h", "Temp. 9:00": "Temp. 9:00", "Porywy": "Gusts", "Widoczność": "Visibility", "<p>Brak miejsc w limicie.</p>": "<p>No places within the limit.</p>", ": szczegóły\"><span>": ": details\"><span>", " · dojazd ?": " · drive ?", ": brak danych\">brak</button>": ": no data\">none</button>", "<p><button class=\"btn\" data-more=\"1\">Pokaż kolejne 30 (z ": "<p><button class=\"btn\" data-more=\"1\">Show 30 more (of ", "<span><i class=\"pre-h\" style=\"background-color:#8DBDE8\"></i>wstępna</span><span><i class=\"na\"></i>brak danych</span></div>": "<span><i class=\"pre-h\" style=\"background-color:#8DBDE8\"></i>preliminary</span><span><i class=\"na\"></i>no data</span></div>", "> Pokaż ośrodki i skitury razem</label>": "> Show resorts and ski touring together</label>", "<span><i style=\"background:#8DBDE8\"></i>skitury</span><span>Świeży śnieg w 24 h do 9:00. Dotknij punktu, aby zobaczyć szczegóły.</span></div>": "<span><i style=\"background:#8DBDE8\"></i>ski touring</span><span>New snow in 24 h to 9:00. Tap a point to see details.</span></div>", " · PROGNOZA WSTĘPNA": " · PRELIMINARY FORECAST", "Ośrodek": "Resort", "<p class=\"note\">Brak pełnej prognozy na ten dzień.</p>": "<p class=\"note\">No full forecast for this day.</p>", "\">Szczegóły</button></div>": "\">Details</button></div>", "<div class=\"warnbox note\">Otwarcie tras: brak potwierdzenia, sprawdź u operatora.</div>": "<div class=\"warnbox note\">Open runs: not confirmed, check with the operator.</div>", "<p class=\"note\" style=\"padding:12px\">Mapa niedostępna bez internetu.</p>": "<p class=\"note\" style=\"padding:12px\">Map unavailable offline.</p>", "Opad 24 h · ": "Snowfall 24 h · ", "Pokrywa · ": "Snow depth · ", "Temperatura · ": "Temperature · ", "Wiatr · ": "Wind · ", "Porywy · ": "Gusts · ", "Widoczność · ": "Visibility · ", "Zamknij": "Close", " · dojazd ": " · drive ", "</strong> cm świeżego śniegu<br>": "</strong> cm of new snow<br>", " cm pokrywy · ": " cm depth · ", "° o 9:00": "° at 9:00", "Brak pełnej prognozy": "No full forecast", "Ranking nie ocenia bezpieczeństwa. Sprawdź aktualny komunikat lawinowy i dostępność trasy.": "The ranking does not assess safety. Check the current avalanche bulletin and route access.", "Śnieg naturalny z modelu. Sprawdź otwarcie tras u operatora.": "Natural snow from the model. Check open runs with the operator.", "\">Sprawdź ośrodek ↗</a> · ": "\">Check the resort ↗</a> · ", "\">Dojazd ↗</a></div>": "\">Directions ↗</a></div>", "<div class=\"dbox\"><h3>Prognoza godzinowa</h3><small>Temperatura · opad śniegu w godzinę · porywy</small><div class=\"hourly\">": "<div class=\"dbox\"><h3>Hourly forecast</h3><small>Temperature · snowfall per hour · gusts</small><div class=\"hourly\">", "<div class=\"dbox\"><h3>Wynik warunków · ": "<div class=\"dbox\"><h3>Conditions score · ", "<p class=\"note\">Szacunek z odległości: ok. ": "<p class=\"note\">Estimate from distance: approx. ", " min. Wpisz własny czas, jeśli znasz dokładniejszy.</p>": " min. Enter your own time if you know a better one.</p>", "<label>Czas jazdy (min)<input id=\"minutes\" type=\"number\" min=\"1\" value=\"": "<label>Drive time (min)<input id=\"minutes\" type=\"number\" min=\"1\" value=\"", " placeholder=\"ok. ": " placeholder=\"approx. ", "></label><button class=\"btn\" id=\"save\">Zapisz i wróć</button></div>": "></label><button class=\"btn\" id=\"save\">Save and go back</button></div>", "<div class=\"dbox\"><h3>Kiedy w tym miejscu</h3><div class=\"days8\">": "<div class=\"dbox\"><h3>When at this place</h3><div class=\"days8\">", "</div><small>Świeży śnieg w cm (24 h do 9:00) i wynik warunków. Dni od czwartego to prognoza wstępna.</small></div>": "</div><small>New snow in cm (24 h to 9:00) and conditions score. Day four onwards is a preliminary forecast.</small></div>", "Dojazd: ": "Drive from: ", " (nie rozpoznano)": " (not recognised)", "bez limitu": "no limit", "<footer>Model <a href=\"https://open-meteo.com/\">Open-Meteo (CC BY 4.0)</a>, komunikaty lawinowe EAWS, pomiary IMGW (przez OGIMET), SHMÚ (CC BY 4.0) i ČHMÚ. Czas polski. Punkty i wysokości orientacyjne. Wynik porównuje tylko warunki w obrębie jednej grupy i nie ocenia bezpieczeństwa. Dni od czwartego to prognoza wstępna.</footer>": "<footer>Model <a href=\"https://open-meteo.com/\">Open-Meteo (CC BY 4.0)</a>, EAWS avalanche bulletins, measurements from IMGW (via OGIMET), SHMÚ (CC BY 4.0) and ČHMÚ. Polish time. Points and elevations are approximate. The score only compares conditions within one group and does not assess safety. Day four onwards is a preliminary forecast.</footer>", " · tylko w katalogu": " · catalogue only", "<p class=\"note\">Brak w katalogu.</p>": "<p class=\"note\">Not in the catalogue.</p>", "Pobieram prognozę…": "Loading forecast…", "Brak dzisiejszych danych. Spróbuj później.": "No data for today yet. Try later.", "Dane nieaktualne, z ": "Data outdated, from ", "Dane z ": "Data from ", "Nie udało się pobrać danych. Sprawdź połączenie i odśwież stronę.": "Could not load the data. Check your connection and reload.", "ok. ": "approx. ", "<p class=\"note\">Maksimum za 20 cm opadu, 120 cm pokrywy, brak porywów, widoczność 10 km i -4°C. Limity mnożą cały wynik: mało śniegu (skitury poniżej 30 cm ×0,6, poniżej 15 cm ×0,2; zjazdowe od ×0,2 przy 0 cm do ×1 przy 20 cm), porywy powyżej 60 km/h ×0,6, powyżej 80 km/h ×0,2, zjazdowe powyżej +3°C ×0,7. Pokrywa: raport ośrodka, a gdy go nie ma, śnieg naturalny z modelu. Dane z 9:00, porywy maksymalne od 9:00 do 15:00. Wynik nie ocenia bezpieczeństwa ani dostępności tras.</p></div>": "<p class=\"note\">Maximum for 20 cm snowfall, 120 cm depth, no gusts, 10 km visibility and -4°C. Limits multiply the whole score: little snow (touring below 30 cm ×0.6, below 15 cm ×0.2; resorts from ×0.2 at 0 cm to ×1 at 20 cm), gusts above 60 km/h ×0.6, above 80 km/h ×0.2, resorts above +3°C ×0.7. Depth: resort report, or natural snow from the model when there is none. Data at 9:00, maximum gusts 9:00 to 15:00. The score does not assess safety or route access.</p></div>", "mało śniegu": "little snow", "porywy": "gusts", "odwilż": "thaw", "Limity · ": "Limits · ", "Mało naturalnego śniegu, sprawdź u operatora.": "Little natural snow, check with the operator.", " · mało naturalnego śniegu": " · little natural snow", "<p class=\"note\">Kolejność według wybranego dnia (▼). Dotknij innego dnia, aby zmienić. Dotknij nazwy lub komórki, aby zobaczyć szczegóły miejsca na ten dzień. Kolor nie ocenia bezpieczeństwa. Pole „brak” to brak danych, nie zero.</p>": "<p class=\"note\">Order by the chosen day (▼). Tap another day to change it. Tap a name or cell to see the place details for that day. Colour does not assess safety. \"none\" means no data, not zero.</p>", "Sortuj według dnia ": "Sort by day "};
const T=s=>LANG==='en'&&EN[s]||s;
Object.assign(EN,{"<div class=\"dbox\"><h3>Informacje i kamery</h3>": "<div class=\"dbox\"><h3>Info and webcams</h3>", "Strona ośrodka": "Resort website", "Mapa ośrodka (OpenSkiMap)": "Resort map (OpenSkiMap)", "Szukaj strony ośrodka": "Search for the resort website", "Najbliższy ośrodek: ": "Nearest resort: ", "Szukaj kamer na żywo": "Search for live webcams"});
Object.assign(EN,{" km stąd":" km away"," m wyżej":" m higher"," m niżej":" m lower","nieciągła pokrywa": "patchy snow cover", "ślad śniegu": "trace of snow", "wpływ sztucznego śnieżenia": "affected by snowmaking", "<div class=\"dbox\"><h3>Pomiar śniegu</h3>": "<div class=\"dbox\"><h3>Measured snow</h3>", "Brak stacji z pomiarem w promieniu 40 km.": "No station with a measurement within 40 km.", " Nie udało się pobrać: ": " Could not fetch: ", "pokrywy": "snow depth", "świeży ": "new ", "Stacja ": "Station ", "Model w tym miejscu: ": "Model at this place: ", "model na stacji: ": "model at the station: ", "Stacja daleko albo na innej wysokości. Porównuj ostrożnie.": "The station is far away or at a different height. Compare with care.", "Pomiar sprzed ": "Measured ", " dni.": " days ago.", "Pomiar ": "Measured ", ". Pomiar dotyczy punktu stacji, nie całej trasy ani stoku.": ". The measurement is for the station's spot, not the whole route or slope."});
Object.assign(EN,{"Wyjazd z": "Start from", "Limit (min)": "Limit (min)", "Bez limitu": "No limit", "Czas jazdy szacowany z odległości (ok.). Dokładny czas wpiszesz w szczegółach miejsca.": "Drive time estimated from distance (approx.). Enter the exact time in the place details.", "Odpowiedź": "Answer", "Tydzień": "Week", "Mapa": "Map", "Szukaj w katalogu: ośrodek lub rejon": "Search the catalogue: resort or area", "Szukaj w katalogu": "Search the catalogue"});
Object.assign(EN,{"Na dole": "Bottom", "W połowie": "Middle", "Na górze": "Top", "Dół i góra": "Bottom and top", "dół ": "bottom ", "góra ": "top ", "Świeży śnieg na dole i na górze": "New snow at the bottom and top", "Wynik i ranking liczone są dla połowy wysokości.": "The score and ranking use the middle elevation.", "Dla każdej wysokości model bierze najlepiej pasujący punkt w okolicy. Dlatego pokrywa bywa taka sama, a świeżego śniegu czasem wychodzi więcej na dole niż na górze.": "For each elevation the model uses the best matching point nearby. So snow depth is sometimes the same, and new snow is sometimes higher at the bottom than at the top.", "(w połowie wysokości)": "(middle elevation)"});
Object.assign(EN,{"na trasach ": "on slopes ", "pokrywa ": "depth ", "śnieg naturalny ": "natural snow ", "Śnieg na trasach": "Snow on the slopes", "Nie mamy raportu tego ośrodka. Pokrywa w aplikacji to tylko śnieg naturalny z modelu, na naśnieżanych trasach może być go dużo więcej. Sprawdź u operatora.": "We have no report from this resort. The depth in the app is natural snow from the model only; slopes with snowmaking may have much more. Check with the operator.", "typowo ": "typically ", "Śnieg naturalny według modelu: ": "Natural snow in the model: ", "Dzisiejszego raportu nie udało się pobrać, to ostatni znany.": "Today's report could not be fetched, this is the last known one.", "Raport ośrodka, razem ze sztucznym śniegiem. Do wyniku liczy się wartość typowa, taka sama na wszystkie dni.": "Resort report, artificial snow included. The score uses the typical value, the same for all days.", "Źródło: ": "Source: ", ", odczyt ": ", read ", "Naturalny": "Natural", "cm pokrywy (raport ośrodka albo model)": "cm depth (resort report or model)", "Na trasach ": "On slopes ", " cm (raport ośrodka)": " cm (resort report)", "Śnieg naturalny ": "Natural snow ", " cm (model, bez sztucznego śniegu)": " cm (model, no artificial snow)", " cm świeżego · ": " cm new · ", "Pokrywa na trasach pochodzi z raportu ośrodka. Otwarcie tras sprawdź u operatora.": "Slope depth comes from the resort report. Check with the operator which slopes are open.", "Otwarcie tras: brak potwierdzenia. Pokrywa to śnieg naturalny z modelu. Sprawdź u operatora.": "Slope opening not confirmed. The depth is natural snow from the model. Check with the operator.", "Na trasach": "On slopes", "Na trasach · ": "On slopes · ", " cm na trasach · ": " cm on slopes · ", " cm śniegu naturalnego · ": " cm natural snow · ", "Sprawdź otwarcie tras u operatora.": "Check with the operator which slopes are open.", "Mało śniegu na trasach, sprawdź u operatora.": "Little snow on the slopes, check with the operator."});
// stałe teksty strony (index.html)
if(LANG==='en'){document.documentElement.lang='en';
 document.querySelectorAll('[data-t]').forEach(e=>e.textContent=T(e.textContent));
 document.querySelectorAll('#modes button').forEach(b=>b.textContent=b.dataset.mode==='Skitury'?'Ski touring':'Resorts');
 const lim=document.getElementById('limit');if(lim.placeholder==='Dowolny')lim.placeholder='Any';
 const qq=document.getElementById('q');qq.placeholder=T(qq.placeholder);qq.setAttribute('aria-label',T(qq.getAttribute('aria-label')));
 document.getElementById('state').textContent=T('Pobieram prognozę…');}
// przycisk języka w nagłówku: pokazuje drugi język, zapamiętuje wybór w telefonie i przeładowuje stronę
(()=>{const top=document.querySelector('header .top');if(!top)return;
 top.insertAdjacentHTML('beforeend','<button id="langBtn" class="acctbtn" type="button" aria-label="'+(LANG==='en'?'Polski':'English')+'">'+(LANG==='en'?'PL':'EN')+'</button>');
 document.getElementById('langBtn').onclick=()=>{try{localStorage.setItem('gs.lang',JSON.stringify(LANG==='en'?'pl':'en'))}catch{}location.reload()};})();
const kind=t=>t?(LANG==='en'?'Ski touring':'Skitury'):T('Ośrodek');
const el=id=>document.getElementById(id);
const day={},limit=el('limit'),originInput=el('start'),view=el('view');
const tz='Europe/Warsaw';
const today=new Date().toLocaleDateString('sv-SE',{timeZone:tz});
const dates=Array.from({length:8},(_,i)=>new Date(Date.parse(today+'T12:00Z')+86400000*i).toISOString().slice(0,10));
const dayShort=(d,i)=>i===0?T('dziś'):new Date(d+'T12:00Z').toLocaleDateString(LOC,{weekday:'short',timeZone:tz});
const dayLong=d=>new Date(d+'T12:00Z').toLocaleDateString(LOC,{weekday:'long',day:'numeric',month:'numeric',timeZone:tz});
const dayName=i=>[T('Dziś'),T('Jutro'),T('Pojutrze')][i]||dayLong(dates[i]);
const f1=x=>LANG==='en'?x.toFixed(1):x.toFixed(1).replace('.',',');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
day.value=today;
let places=[],data=null,message='',origin=null,locating=0;
// Default start from the project charter; the user's own start stays in localStorage.
const HOME={name:'Węgrzce Wielkie',lat:50.015,lon:20.111};
const memory=new Map();
const read=k=>{if(memory.has(k))return memory.get(k);try{return localStorage.getItem('gs:'+k)}catch{return null}};
const write=(k,v)=>{memory.set(k,String(v));try{localStorage.setItem('gs:'+k,v)}catch{}};
const ui={view:read('view')||'odp',mode:read('mode')||'Zjazdowe',win:'72',met:'fresh',sortDay:0,cell:null,mapDay:1,mapSel:null,mapAll:true,rows:30,mapView:null};
originInput.value=read('start')||originInput.value;
// Resorts below this model snow depth (cm) get a limit and the note to check with the operator.
// The limit grows linearly from ×0.2 at 0 cm to ×1 at LOW_SNOW (decided 19.12.2026, Notion GS-08).
const LOW_SNOW=20, RESORT_MIN=0.2;
// rep: pokrywa na trasach z raportu ośrodka [najmniej, najwięcej, typowo] (resorts.py). Zastępuje model, który zna tylko śnieg naturalny.
function metrics(row,date,tour,rep){
 const h=row?.hourly, i=h?.time.indexOf(date+'T09:00');
 if(!(i>=24)||h.time[i+6]!==date+'T15:00') return null;
 const snow=h.snowfall.slice(i-23,i+1), gust=h.wind_gusts_10m.slice(i,i+7);
 const depth=h.snow_depth[i],temp=h.temperature_2m[i],wind=h.wind_speed_10m[i],vis=h.visibility[i];
 if(![...snow,...gust,depth,temp,wind,vis].every(Number.isFinite))return null;
 const fresh=snow.reduce((a,b)=>a+b,0), peak=Math.max(...gust), natural=depth*100, cm=!tour&&rep?rep[2]:natural;
 // Ranking rules decided 18.12.2026 (Notion GS-08). Order: fresh 24 h, snow depth, gusts, visibility, temperature at 9:00.
 const weights=tour?[40,30,10,10,10]:[15,20,20,20,25];
 const points=[fresh/20,cm/120,1-peak/90,vis/10000,1-Math.abs(temp+4)/14].map((x,j)=>weights[j]*Math.max(0,Math.min(1,x)));
 const sum=xs=>xs.reduce((a,b)=>a+b,0);
 // Limits multiply the whole score; several limits multiply each other.
 const caps=[];
 if(tour&&cm<15)caps.push(['snow',0.2]);else if(tour&&cm<30)caps.push(['snow',0.6]);else if(!tour&&cm<LOW_SNOW)caps.push(['snow',Math.round((RESORT_MIN+(1-RESORT_MIN)*Math.max(0,cm)/LOW_SNOW)*100)/100]);
 if(peak>80)caps.push(['gust',0.2]);else if(peak>60)caps.push(['gust',0.6]);
 if(!tour&&temp>3)caps.push(['warm',0.7]);
 const factor=caps.reduce((a,c)=>a*c[1],1);
 return {fresh,depth:cm,natural,rep:!tour&&rep?rep:null,temp,gust:peak,wind,vis,weights,points,caps,factor,lowSnow:!tour&&cm<LOW_SNOW,score:factor*100*sum(points)/sum(weights)};
}
// Raport ośrodka dla miejsca albo null. Dotyczy tylko nart zjazdowych.
const reportFor=(resorts,p)=>p[7]==='Zjazdowe'&&resorts?.at?.[p[0]]||null;
const range=c=>c[0]===c[1]?String(c[0]):c[0]+'-'+c[1];
// Dół i góra ośrodka (data.levels z forecast.py): [świeży śnieg cm, pokrywa cm, temperatura] o 9:00 danego dnia; null = brak danych.
function levelsFor(levels,p,i,date){
 const at=levels?.at?.[i],k=levels?.days?.indexOf(date)??-1;
 if(!at||!p[10]||k<0||!at[0][k]||!at[1][k])return null;
 const row=(x,elev)=>({elev,fresh:x[0],depth:x[1],temp:x[2]});
 return {low:row(at[0][k],p[10][0]),high:row(at[1][k],p[10][1])};
}
const LEVELS={low:[1,T('niski')],moderate:[2,T('umiarkowany')],considerable:[3,T('znaczny')],high:[4,T('wysoki')],very_high:[5,T('bardzo wysoki')],no_snow:[0,T('brak śniegu')],no_rating:[0,T('brak oceny')]};
const PROBLEMS={new_snow:T('świeży śnieg'),wind_slab:T('śnieg przewiany'),persistent_weak_layers:T('słabe warstwy trwałe'),wet_snow:T('mokry śnieg'),gliding_snow:T('śnieg ślizgający się'),cornices:T('nawisy'),favourable_situation:T('sytuacja korzystna')};
function avalancheFor(av,region,country,date,now){
 if(!region)return {state:'none'};
 if(region==='manual')return {state:'manual'};
 const c=av?.[country];
 if(!c)return {state:'error',why:T('brak danych o komunikatach')};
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
 const when=x=>new Date(x).toLocaleString(LOC,{timeZone:tz,day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'});
 switch(a.state){
  case 'ok':return T('Stopień ')+a.level+' ('+(Object.values(LEVELS).find(v=>v[0]===a.level)?.[1]||'?')+T(') • ważny do ')+when(a.b.end);
  case 'none':return T('Brak komunikatu lawinowego dla tego rejonu.');
  case 'manual':return T('Komunikat nie jest pobierany automatycznie. Sprawdź u źródła.');
  case 'expired':return T('Komunikat wygasł ')+when(a.b.end)+T('. Nowego jeszcze nie pobrano.');
  case 'notyet':return T('Komunikat na ten dzień jeszcze nie wydany. Ostatni ważny do ')+when(a.b.end)+'.';
  case 'missing':return T('Brak komunikatu dla tego rejonu na ten dzień.');
  default:return T('Błąd pobrania komunikatu (')+a.why+T('). Sprawdź u źródła.');
 }
}
// Pomiar ze stacji przy miejscu i: wartość, stacja, odległość, wiek pomiaru i model w tym punkcie o 7:00 dnia pomiaru (albo dziś).
function measuredFor(meas,i,row,now){
 if(!meas)return {state:'old'};
 const n=meas.near?.[i];
 if(!n)return {state:'none',errors:meas.errors||{}};
 const s=meas.stations[n[0]];if(!s)return {state:'none',errors:meas.errors||{}};
 const day=new Date(s.at).toLocaleDateString('sv-SE',{timeZone:tz});
 const age=Math.round((Date.parse(now.slice(0,10)+'T12:00Z')-Date.parse(day+'T12:00Z'))/86400000);
 const h=row?.hourly,model=d=>{const j=h?.time?.indexOf(d+'T07:00');return j>=0&&Number.isFinite(h.snow_depth[j])?Math.round(h.snow_depth[j]*100):null};
 let here=model(day),hereDay=day;if(here===null){here=model(now.slice(0,10));hereDay=now.slice(0,10)}
 return {state:'ok',s,km:n[1],dh:n[2],far:!!n[3],age,day,here,hereDay};
}
// Linki do informacji o miejscu, takie same dla każdego miejsca: strona ośrodka (albo mapa OpenSkiMap i wyszukiwanie strony),
// dla skitur najbliższy ośrodek ze stroną do 15 km; zawsze wyszukiwanie kamer.
function placeLinks(list,i){
 const p=list[i],out=[],real=u=>u&&!/openskimap\.org/.test(u),q=s=>'https://www.google.com/search?q='+encodeURIComponent(s);
 const name=p[0].split(' • ')[0];
 if(p[7]!=='Skitury'){
  if(real(p[6]))out.push({k:'site',url:p[6]});
  else{if(p[6])out.push({k:'map',url:p[6]});out.push({k:'search',url:q(name+' ski '+(p[1]==='PL'?'stok':'ski areál'))});}
 }else{
  let best=null;const r=Math.PI/180;
  list.forEach((x,j)=>{if(x[7]==='Skitury'||!real(x[6]))return;
   const d=12742*Math.asin(Math.sqrt(Math.sin((x[2]-p[2])*r/2)**2+Math.cos(p[2]*r)*Math.cos(x[2]*r)*Math.sin((x[3]-p[3])*r/2)**2));
   if(d<=15&&(!best||d<best.d))best={d,j};});
  if(best)out.push({k:'near',url:list[best.j][6],name:list[best.j][0],km:best.d});
 }
 out.push({k:'cams',url:q(name+' '+(p[1]==='PL'?'kamera na żywo':p[1]==='SK'?'webkamera':'webkamera'))});
 return out;
}
function avalancheBox(p){
 const a=avalancheFor(data?.avalanche,p[8],p[1],day.value,today);
 const elev=r=>r.above?T(' powyżej ')+(r.above==='treeline'?T('granicy lasu'):r.above+' m'):r.below?T(' poniżej ')+(r.below==='treeline'?T('granicy lasu'):r.below+' m'):'';
 const period=r=>r.period==='earlier'?T(' (rano)'):r.period==='later'?T(' (po południu)'):'';
 const details=a.state==='ok'?'<ul>'+a.b.ratings.map(r=>'<li>'+(LEVELS[r.level]?LEVELS[r.level][0]+' '+LEVELS[r.level][1]:r.level)+elev(r)+period(r)+'</li>').join('')+'</ul>'+
  (a.b.problems.length?T('<small>Problemy: ')+a.b.problems.map(x=>PROBLEMS[x]||x).join(', ')+'</small><br>':'')+
  '<small>'+(a.b.region||p[8])+' • '+(a.b.provider||'')+T(' • wydany ')+new Date(a.b.published).toLocaleString(LOC,{timeZone:tz})+T(' • pobrano ')+new Date(a.b.fetched).toLocaleString(LOC,{timeZone:tz})+'</small>':'';
 const link=a.b?.url||p[6];
 return T('<div class="box"><h3>Komunikat lawinowy</h3><p class="')+(a.state==='ok'?'':'notice')+'">'+avalancheText(a)+'</p>'+details+
  '<p><a target="_blank" rel="noopener" href="'+link+T('">Oficjalny komunikat ↗</a></p><small>Źródło: biuletyny EAWS (avalanche.report). Aplikacja nie ocenia bezpieczeństwa.</small></div>');
}
function linksBox(i){
 const L=placeLinks(places,i),a=(u,t)=>'<a target="_blank" rel="noopener" href="'+esc(u)+'">'+t+' ↗</a>';
 return T('<div class="dbox"><h3>Informacje i kamery</h3>')+L.map(l=>'<p>'+(
  l.k==='site'?a(l.url,T('Strona ośrodka')):l.k==='map'?a(l.url,T('Mapa ośrodka (OpenSkiMap)')):l.k==='search'?a(l.url,T('Szukaj strony ośrodka')):
  l.k==='near'?a(l.url,T('Najbliższy ośrodek: ')+esc(l.name))+' <small>('+f1(l.km)+' km)</small>':a(l.url,T('Szukaj kamer na żywo')))+'</p>').join('')+'</div>';
}
const FLAGS={patchy:T('nieciągła pokrywa'),trace:T('ślad śniegu'),artificial:T('wpływ sztucznego śnieżenia')};
function measuredBox(i){
 const r=measuredFor(data?.measured,i,data?.rows[i],today);
 if(r.state==='old')return '';
 const head=T('<div class="dbox"><h3>Pomiar śniegu</h3>');
 if(r.state==='none'){const err=Object.entries(r.errors).filter(([,e])=>e).map(([c])=>c);
  return head+'<p class="note">'+T('Brak stacji z pomiarem w promieniu 40 km.')+(err.length?T(' Nie udało się pobrać: ')+err.join(', ')+'.':'')+'</p></div>';}
 const s=r.s,num=x=>Math.round(x)+' cm';
 const when=new Date(s.at).toLocaleString(LOC,{timeZone:tz,day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'});
 const dd=x=>new Date(x+'T12:00Z').toLocaleDateString(LOC,{day:'numeric',month:'numeric',timeZone:tz});
 return head+'<p><b style="font-size:22px">'+num(s.depth)+'</b> '+T('pokrywy')+(s.new!=null?' · '+T('świeży ')+num(s.new):'')+(s.flag&&FLAGS[s.flag]?' · '+FLAGS[s.flag]:'')+'<br>'+
  T('Stacja ')+esc(s.name)+' ('+s.c+', '+s.elev+' m) · '+f1(r.km)+T(' km stąd')+(r.dh?', '+Math.abs(r.dh)+(r.dh>0?T(' m wyżej'):T(' m niżej')):'')+'</p>'+
  '<p>'+T('Model w tym miejscu: ')+(r.here!=null?num(r.here)+' ('+dd(r.hereDay)+' 7:00)':T('brak'))+(s.model!=null?' · '+T('model na stacji: ')+num(s.model):'')+'</p>'+
  (r.far?'<p class="note">'+T('Stacja daleko albo na innej wysokości. Porównuj ostrożnie.')+'</p>':'')+
  (r.age>=2?'<p class="note">'+T('Pomiar sprzed ')+r.age+T(' dni.')+'</p>':'')+
  '<small>'+T('Pomiar ')+when+' · '+esc(s.src)+T('. Pomiar dotyczy punktu stacji, nie całej trasy ani stoku.')+'</small></div>';
}
const mAt=(i,date,tour)=>metrics(data?.rows[i],date,tour,reportFor(data?.resorts,places[i])?.cm);
// Pokrywa w jednym zdaniu: raport ośrodka albo model, zawsze z nazwą rodzaju danych.
const depthText=(m,tour)=>m.rep?T('na trasach ')+range(m.rep)+' cm':(tour?T('pokrywa '):T('śnieg naturalny '))+Math.round(m.depth)+' cm';
function reportBox(i,m){
 const p=places[i],r=reportFor(data?.resorts,p);
 const head='<div class="dbox"><h3>'+T('Śnieg na trasach')+'</h3>';
 if(p[7]!=='Zjazdowe')return '';
 if(!r)return head+'<p class="note">'+T('Nie mamy raportu tego ośrodka. Pokrywa w aplikacji to tylko śnieg naturalny z modelu, na naśnieżanych trasach może być go dużo więcej. Sprawdź u operatora.')+'</p></div>';
 const at=new Date(r.at),dd=x=>x.toLocaleDateString('sv-SE',{timeZone:tz}),old=Math.round((Date.parse(today)-Date.parse(dd(at)))/864e5);
 return head+'<p><b style="font-size:22px">'+range(r.cm)+' cm</b>'+(r.cm[0]!==r.cm[1]?' · '+T('typowo ')+r.cm[2]+' cm':'')+'</p>'+
  (m?'<p>'+T('Śnieg naturalny według modelu: ')+Math.round(m.natural)+' cm</p>':'')+
  (old>=1?'<p class="note">'+T('Dzisiejszego raportu nie udało się pobrać, to ostatni znany.')+'</p>':'')+
  '<small>'+T('Raport ośrodka, razem ze sztucznym śniegiem. Do wyniku liczy się wartość typowa, taka sama na wszystkie dni.')+' '+T('Źródło: ')+'<a target="_blank" rel="noopener" href="'+esc(r.url)+'">'+esc(r.src)+'</a>'+T(', odczyt ')+at.toLocaleString(LOC,{timeZone:tz,day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'})+'.</small></div>';
}
const levelsAt=(i,di)=>levelsFor(data?.levels,places[i],i,dates[di]);
const heights=p=>p[10]&&p[10][1]>p[10][0]?p[10][0]+'-'+p[10][1]+' m':p[4]+' m';
// Jeden wiersz: świeży śnieg na dole i na górze ośrodka.
function levelLine(i,di){
 const l=levelsAt(i,di);if(!l)return '';
 return '<div class="lvls" aria-label="'+T('Świeży śnieg na dole i na górze')+'">'+[[T('Na dole'),l.low],[T('Na górze'),l.high]].map(([n,x])=>'<div><span>'+n+' · '+x.elev+' m</span><b>'+f1(x.fresh)+' cm</b></div>').join('')+'</div>';
}
function levelBox(i,di,m){
 const l=levelsAt(i,di);if(!l)return '';
 const row=(n,elev,x)=>'<tr><th>'+n+'<small>'+elev+' m</small></th><td><b>'+f1(x.fresh)+' cm</b></td><td>'+Math.round(x.depth)+' cm</td><td>'+Math.round(x.temp)+'°C</td></tr>';
 return '<div class="dbox"><h3>'+T('Dół i góra')+'</h3><table class="lvt"><tr><td></td><td>'+T('Świeży 24 h')+'</td><td>'+T('Naturalny')+'</td><td>'+T('Temp. 9:00')+'</td></tr>'+
  row(T('Na górze'),l.high.elev,l.high)+(m?row(T('W połowie'),places[i][4],{...m,depth:m.natural}):'')+row(T('Na dole'),l.low.elev,l.low)+'</table><small>'+T('Wynik i ranking liczone są dla połowy wysokości.')+' '+T('Dla każdej wysokości model bierze najlepiej pasujący punkt w okolicy. Dlatego pokrywa bywa taka sama, a świeżego śniegu czasem wychodzi więcej na dole niż na górze.')+'</small></div>';
}
const PAL=['#EEF1EE','#CFE3F5','#8DBDE8','#2F6DB5','#164F96'];
const MET={fresh:{l:T('Świeży śnieg'),u:T('cm w 24 h do 9:00'),k:'fresh',th:[0.5,2,5,10],fmt:x=>x<0.5?'0':x<10?f1(x):String(Math.round(x))},
 depth:{l:T('Pokrywa'),u:T('cm pokrywy (raport ośrodka albo model)'),k:'depth',th:[10,20,35,60],fmt:x=>String(Math.round(x))},
 score:{l:T('Wynik'),u:T('punkty na 100'),k:'score',th:[35,45,55,65],fmt:x=>String(Math.round(x))}};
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
const minsText=e=>(e.est?T('ok. '):'')+e.mins+' min';
// Places of one type with forecast metrics for all 8 days, filtered by the travel limit.
function entries(type){
 const tour=type==='Skitury',max=Number(limit.value)>0?Number(limit.value):Infinity;
 return places.map((p,i)=>Object.assign({p,i,tour,ms:dates.map(d=>mAt(i,d,tour))},travel(p))).filter(x=>x.p[7]===type&&x.p[9]!==0&&(!x.mins||x.mins<=max)).map(x=>Object.assign(x,{unknown:max!==Infinity&&!x.mins}));
}
// Best place-and-day pairs for the chosen window. Places with unknown travel time and missing data are left out.
function bestPairs(list,days){
 const out=[];
 for(const e of list)if(!e.unknown)for(const di of days)if(e.ms[di])out.push({e,di,m:e.ms[di]});
 return out.sort((a,b)=>b.m.score-a.m.score);
}
function avChip(e,di){
 const a=avalancheFor(data?.avalanche,e.p[8],e.p[1],dates[di],today);
 if(a.state==='ok'){const c=['#EEF1EE','#CCFF66','#FFE94D','#FF9900','#E52A2A','#1a1a1a'][a.level]||'#fff';return '<span class="chip" style="background:'+c+';border-color:'+c+';color:'+(a.level>=4?'#fff':'#121A21')+T('">lawiny ')+a.level+'</span>'}
 return '<span class="chip">'+({none:T('bez komunikatu'),manual:T('komunikat u źródła'),error:T('błąd pobrania')}[a.state]||T('brak na ten dzień'))+'</span>';
}
const pill=(label,on,attr)=>'<button '+attr+' aria-pressed="'+on+'">'+label+'</button>';
function hiddenNote(list,all){
 const unknown=all.filter(e=>e.unknown),none=all.filter(e=>!e.unknown&&e.ms.slice(0,3).every(m=>!m));
 const names=xs=>xs.slice(0,8).map(e=>'<a href="#" data-open="'+e.i+'">'+esc(e.p[0])+'</a>').join(', ')+(xs.length>8?T(' i ')+(xs.length-8)+T(' innych'):'');
 let s='';
 if(unknown.length)s+='<p class="note">'+(origin?'':T('Nie rozpoznano punktu startu. Wpisz miejscowość albo współrzędne (np. 50.06, 19.94). '))+T('Bez czasu dojazdu, poza rankingiem (')+unknown.length+'): '+names(unknown)+T('. Wpisz czas w szczegółach miejsca.</p>');
 if(none.length)s+=T('<p class="note">Brak pełnej prognozy (')+none.length+'): '+names(none)+'.</p>';
 return s;
}
function renderOdp(){
 const all=entries(ui.mode),days=ui.win==='72'?[0,1,2]:[Number(ui.win)];
 const pairs=bestPairs(all,days);
 let s='<div class="pills">'+[['72','72 h'],['0',T('Dziś')],['1',T('Jutro')],['2',T('Pojutrze')]].map(([k,l])=>pill(l,ui.win===k,'data-win="'+k+'"')).join('')+'</div>';
 if(!pairs.length)return s+T('<div class="card"><b>Brak danych do rankingu.</b><p class="note">')+esc(message)+'</p></div>'+hiddenNote(all,all);
 const b=pairs[0],m=b.m,e=b.e;
 const sameDay=all.filter(x=>!x.unknown&&x.ms[b.di]).map(x=>x.ms[b.di].fresh).sort((x,y)=>y-x);
 const why=[sameDay[0]===m.fresh&&m.fresh>0?T('Najwięcej świeżego śniegu tego dnia')+(sameDay.length>1?T(' (następne miejsce: ')+f1(sameDay[1])+' cm)':''):T('Świeży śnieg ')+f1(m.fresh)+T(' cm, najlepszy bilans wszystkich warunków'),
  m.rep?T('Na trasach ')+range(m.rep)+T(' cm (raport ośrodka)'):e.tour?T('Pokrywa ')+Math.round(m.depth)+T(' cm (model, nie pomiar)'):T('Śnieg naturalny ')+Math.round(m.depth)+T(' cm (model, bez sztucznego śniegu)'),
  Math.round(m.temp)+T('°C o 9:00, porywy do ')+Math.round(m.gust)+' km/h'+(m.gust>=60?T(', silny wiatr'):''),
  m.vis>=10000?T('Dobra widoczność rano'):m.vis<1000?T('Słaba widoczność rano (mgła lub opad)'):T('Widoczność rano ')+f1(m.vis/1000)+' km'];
 s+='<div class="card"><div class="blue" style="font-size:14px;font-weight:600">'+(ui.win==='72'?T('Najlepiej w ciągu 72 h'):T('Najlepiej ')+dayName(b.di).toLowerCase())+'</div>'+
  '<div class="hero-name">'+esc(e.p[0])+'</div><div class="small">'+dayName(b.di)+', '+dayLong(dates[b.di])+' · '+e.p[1]+' · '+heights(e.p)+(e.mins?' · '+minsText(e):'')+'</div>'+
  '<div class="big"><b>'+f1(m.fresh)+T('</b><span>cm świeżego śniegu<br><span class="small">w 24 h do 9:00 (model)</span></span></div>')+levelLine(e.i,b.di)+
  '<ul class="why">'+why.map(x=>'<li>'+x+'</li>').join('')+'</ul>'+
  T('<div class="scorebar"><span>Wynik warunków</span><b>')+Math.round(m.score)+' / 100</b></div>'+lowSnowNote(m)+
  '<p style="margin:12px 0 0"><button class="btn" data-open="'+e.i+'" data-day="'+b.di+T('">Szczegóły i prognoza godzinowa</button></p></div>');
 s+=T('<div class="kicker">Kiedy w tym miejscu</div><div class="when3">')+[0,1,2].map(di=>{const x=e.ms[di];
  return '<button class="'+(di===b.di?'on':'')+'" data-win="'+di+'"><div class="bar"><i style="height:'+(x?Math.max(4,Math.min(60,x.fresh*4)):0)+'px;opacity:'+(di===b.di?1:.35)+'"></i></div><b>'+(x?f1(x.fresh)+' cm':T('brak danych'))+'</b><span class="small">'+dayName(di)+(x?' · '+Math.round(x.score)+T(' pkt'):'')+'</span></button>'}).join('')+'</div>';
 const seen=new Set([e.i]),alts=[];
 for(const c of pairs)if(!seen.has(c.e.i)&&alts.length<3){seen.add(c.e.i);alts.push(c)}
 if(alts.length)s+=T('<div class="kicker">Inne dobre opcje</div>')+alts.map(c=>'<button class="alt" data-open="'+c.e.i+'" data-day="'+c.di+'"><span><b style="font-weight:600">'+esc(c.e.p[0])+'</b><br><span class="small">'+dayName(c.di)+' · '+f1(c.m.fresh)+T(' cm świeżego · ')+depthText(c.m,c.e.tour)+(c.m.lowSnow&&!c.m.rep?T(' · mało naturalnego śniegu'):'')+'</span></span><b>'+Math.round(c.m.score)+T(' pkt</b></button>')).join('');
 day.value=dates[b.di];
 s+=e.tour?avalancheBox(e.p):'<div class="warnbox note">'+(m.rep?T('Pokrywa na trasach pochodzi z raportu ośrodka. Otwarcie tras sprawdź u operatora.'):T('Otwarcie tras: brak potwierdzenia. Pokrywa to śnieg naturalny z modelu. Sprawdź u operatora.'))+'</div>';
 return s+hiddenNote(all,all);
}
function blocksFor(i,date){
 const h=data?.rows[i]?.hourly;if(!h)return '';
 const at=h.time.indexOf(date+'T00:00');if(at<0||h.time[at+23]!==date+'T23:00')return '';
 return T('<p class="small">Opad śniegu w ciągu dnia (cm na 6 h)</p><div class="blocks">')+['0-6','6-12','12-18','18-24'].map((t,k)=>{
  const xs=h.snowfall.slice(at+k*6,at+k*6+6),ok=xs.every(Number.isFinite),v=ok?xs.reduce((a,b)=>a+b,0):null;
  return '<div><i style="height:'+(ok?Math.max(3,Math.min(40,v*8)):0)+'px"></i>'+t+' · '+(ok?f1(v):T('brak'))+'</div>'}).join('')+'</div>';
}
// Limits that lowered the score, shown under the factor bars.
function capsText(m){
 if(!m.caps.length)return '';
 const name={snow:T('mało śniegu'),gust:T('porywy'),warm:T('odwilż')};
 return '<div class="line"><span>'+T('Limity · ')+m.caps.map(c=>name[c[0]]+' ×'+(LANG==='en'?String(c[1]):String(c[1]).replace('.',','))).join(', ')+'</span><b>×'+(LANG==='en'?m.factor.toFixed(2):m.factor.toFixed(2).replace('.',','))+'</b></div>';
}
const lowSnowNote=m=>m&&m.lowSnow?'<div class="warnbox note">'+(m.rep?T('Mało śniegu na trasach, sprawdź u operatora.'):T('Mało naturalnego śniegu, sprawdź u operatora.'))+'</div>':'';
function facts(m){
 return '<div class="facts">'+[[T('Świeży 24 h'),f1(m.fresh)+' cm'],[m.rep?T('Na trasach'):T('Pokrywa'),(m.rep?range(m.rep):Math.round(m.depth))+' cm'],[T('Temp. 9:00'),Math.round(m.temp)+'°C'],[T('Porywy'),Math.round(m.gust)+' km/h'],[T('Widoczność'),(m.vis>=10000?Math.round(m.vis/1000):f1(m.vis/1000))+' km'],[T('Wynik'),Math.round(m.score)+' / 100']].map(([l,v])=>'<div>'+l+'<b>'+v+'</b></div>').join('')+'</div>';
}
function renderTydz(){
 const M=MET[ui.met],all=entries(ui.mode);
 // Rows sorted by the chosen measure on the chosen day (tap a day header); no data goes last.
 const sd=ui.sortDay,val=e=>e.ms[sd]?e.ms[sd][M.k]:-Infinity;
 const sorted=all.slice().sort((a,b)=>val(b)-val(a)),list=sorted.slice(0,ui.rows);
 if(!list.length)return T('<p>Brak miejsc w limicie.</p>');
 const sel=ui.cell||[-1,-1];
 let s='<div class="pills">'+Object.entries(MET).map(([k,o])=>pill(o.l,ui.met===k,'data-met="'+k+'"')).join('')+'</div>';
 s+='<div class="grid"><div class="hd small" style="text-align:left">'+M.u+'</div>'+dates.map((d,i)=>'<button class="hd'+(i>=3?' pre':'')+(i===sd?' on':'')+'" data-sday="'+i+'" aria-pressed="'+(i===sd)+'" aria-label="'+T('Sortuj według dnia ')+dayLong(d)+'">'+dayShort(d,i)+'<b>'+d.slice(-2)+'</b>'+(i===sd?'▼':'')+'</button>').join('');
 for(const e of list){
  const bd=[0,1,2].reduce((a,b)=>(e.ms[b]?.score??-1)>(e.ms[a]?.score??-1)?b:a,0);
  s+='<button class="nm" data-open="'+e.i+'" data-day="'+bd+'" aria-label="'+esc(e.p[0])+T(': szczegóły"><span>')+esc(e.p[0].split(' • ')[0])+' <span class="go">›</span></span><small>'+e.p[1]+' · '+heights(e.p)+(e.unknown?T(' · dojazd ?'):e.mins?' · '+minsText(e):'')+'</small>'+(e.tour?'<span>'+avChip(e,0)+'</span>':reportFor(data?.resorts,e.p)?'<span><span class="chip">'+T('na trasach ')+range(reportFor(data?.resorts,e.p).cm)+' cm</span></span>':'')+'</button>';
  s+=e.ms.map((m,di)=>{
   const on=sel[0]===e.i&&sel[1]===di;
   if(!m)return '<button class="cell na'+(on?' sel':'')+'" data-cell="'+e.i+','+di+'" aria-label="'+esc(e.p[0])+', '+dayLong(dates[di])+T(': brak danych">brak</button>');
   const x=m[M.k],L=level(x,M.th);
   return '<button class="cell'+(di>=3?' pre-h':'')+(on?' sel':'')+'" data-cell="'+e.i+','+di+'" style="background-color:'+PAL[L]+';color:'+(L>=3?'#fff':'#121A21')+'" aria-label="'+esc(e.p[0])+', '+dayLong(dates[di])+': '+M.fmt(x)+' '+M.u+'">'+M.fmt(x)+'</button>'}).join('');
 }
 s+='</div>'+(sorted.length>list.length?T('<p><button class="btn" data-more="1">Pokaż kolejne 30 (z ')+sorted.length+')</button></p>':'')+'<div class="legend">'+PAL.map((c,i)=>'<span><i style="background:'+c+'"></i>'+(i===0?'<'+M.th[0]:M.th[i-1]+'+')+'</span>').join('')+T('<span><i class="pre-h" style="background-color:#8DBDE8"></i>wstępna</span><span><i class="na"></i>brak danych</span></div>');
 return s+T('<p class="note">Kolejność według wybranego dnia (▼). Dotknij innego dnia, aby zmienić. Dotknij nazwy lub komórki, aby zobaczyć szczegóły miejsca na ten dzień. Kolor nie ocenia bezpieczeństwa. Pole „brak” to brak danych, nie zero.</p>');
}
let lmap=null;
function renderMapa(){
 const types=ui.mapAll?['Zjazdowe','Skitury']:[ui.mode];
 const all=types.flatMap(entries);
 const di=ui.mapDay;day.value=dates[di];
 let s='<div class="pills days">'+dates.map((d,i)=>'<button data-mday="'+i+'" aria-pressed="'+(i===di)+'" class="'+(i>=3?'pre':'')+'" aria-label="'+dayLong(d)+'">'+dayShort(d,i)+'<b>'+d.slice(-2)+'</b></button>').join('')+'</div>';
 s+='<label style="display:flex;gap:8px;align-items:center;font-size:13px;margin:4px 0"><input type="checkbox" id="mapAll" style="width:20px;height:20px" '+(ui.mapAll?'checked':'')+T('> Pokaż ośrodki i skitury razem</label>');
 if(!all.length)return s+T('<p>Brak miejsc w limicie.</p>');
 const top=all.slice().sort((a,b)=>(b.ms[di]?.fresh??-1)-(a.ms[di]?.fresh??-1))[0];
 const sel=all.find(e=>e.i===ui.mapSel)||top;
 s+='<div id="map" style="height:min(62vh,520px)"></div>';
 s+='<div class="legend">'+PAL.map((c,i)=>'<span><i style="border-radius:50%;background:'+c+'"></i>'+(i===0?'<0,5':[0.5,2,5,10][i-1]+'+')+' cm</span>').join('')+T('<span><i style="background:#8DBDE8"></i>skitury</span><span>Świeży śnieg w 24 h do 9:00. Dotknij punktu, aby zobaczyć szczegóły.</span></div>');
 const m=sel.ms[di];
 s+='<div class="card"><div class="blue small" style="font-weight:700">'+(dayName(di)+', '+dayLong(dates[di])).toUpperCase()+(di>=3?T(' · PROGNOZA WSTĘPNA'):'')+'</div><div style="font-size:22px;font-weight:700;letter-spacing:-.5px">'+esc(sel.p[0])+'</div><div class="small">'+kind(sel.tour)+' · '+sel.p[1]+' · '+heights(sel.p)+'</div>'+
  (m?facts(m)+levelLine(sel.i,di)+lowSnowNote(m):T('<p class="note">Brak pełnej prognozy na ten dzień.</p>'))+'<button class="btn" data-open="'+sel.i+'" data-day="'+di+T('">Szczegóły</button></div>');
 s+=sel.tour?avalancheBox(sel.p):T('<div class="warnbox note">Otwarcie tras: brak potwierdzenia, sprawdź u operatora.</div>');
 setTimeout(()=>drawMap(all,di,sel));
 return s+hiddenNote(all,all);
}
function drawMap(all,di,sel){
 const box=el('map');if(!box)return;
 if(!window.L){box.innerHTML=T('<p class="note" style="padding:12px">Mapa niedostępna bez internetu.</p>');return}
 if(lmap){ui.mapView=[lmap.getCenter(),lmap.getZoom()];lmap.remove()}
 lmap=L.map(box,{zoomSnap:0.5,attributionControl:true});
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:15,attribution:'© OpenStreetMap'}).addTo(lmap);
 const pts=[];
 for(const e of all){
  const m=e.ms[di],x=m?m.fresh:null,L0=m?level(x,[0.5,2,5,10]):0,r=m?4+Math.min(6,x/2):4,ll=[e.p[2],e.p[3]];pts.push(ll);
  const mk=e.tour?L.marker(ll,{icon:L.divIcon({className:'tourpin',html:'<i style="background:'+(m?PAL[L0]:'#D9DDD8')+'"></i>',iconSize:[18,18]})}):
   L.circleMarker(ll,{radius:r,color:e===sel?'#E8590C':'#fff',weight:e===sel?3:1,fillColor:m?PAL[L0]:'#D9DDD8',fillOpacity:.95});
  mk.bindTooltip(esc(e.p[0])+' · '+(m?f1(x)+' cm':T('brak danych')));
  mk.on('click',()=>{ui.mapSel=e.i;render();showPlace(e.i,di)});
  mk.addTo(lmap);
 }
 if(ui.mapView)lmap.setView(ui.mapView[0],ui.mapView[1]);else lmap.fitBounds(pts,{padding:[20,20]});
}
function showPlace(i,di,keep){
 const p=places[i],tour=p[7]==='Skitury',dialog=el('detail'),h=data?.rows[i]?.hourly;
 day.value=dates[di];dialog.dataset.i=i;
 const t=travel(p),key=t.key,mins=t.own,m=mAt(i,day.value,tour);
 const url='https://www.google.com/maps/dir/?api=1&travelmode=driving&origin='+encodeURIComponent(originInput.value.trim()||HOME.name)+'&destination='+encodeURIComponent(p[5]);
 const hourly=(h?.time||[]).map((t,j)=>{
  if(t.slice(0,10)!==day.value||t.slice(11,13)<'07'||t.slice(11,13)>'17')return '';
  const value=(k,n,u)=>Number.isFinite(h[k]?.[j])?(LANG==='en'?h[k][j].toFixed(n):h[k][j].toFixed(n).replace('.',','))+u:T('brak');
  return '<div>'+t.slice(11)+'<b>'+value('temperature_2m',0,'°')+'</b>'+value('snowfall',1,' cm')+'<br>'+value('wind_gusts_10m',0,' km/h')+'</div>';
 }).join('');
 const factors=m?[T('Opad 24 h · ')+f1(m.fresh)+' cm',(m.rep?T('Na trasach · '):T('Pokrywa · '))+Math.round(m.depth)+' cm',T('Porywy · ')+Math.round(m.gust)+' km/h',T('Widoczność · ')+f1(m.vis/1000)+' km',T('Temperatura · ')+Math.round(m.temp)+'°C'].map((name,j)=>
 '<div class="line"><span>'+name+'</span><meter min="0" max="'+m.weights[j]+'" value="'+m.points[j]+'"></meter><b>'+f1(m.points[j])+' / '+m.weights[j]+'</b></div>').join('')+capsText(m):'';
 dialog.innerHTML='<div class="hero"><button id="close" aria-label="Zamknij">×</button><small>'+kind(tour)+' · '+p[1]+' · '+heights(p)+(t.mins?T(' · dojazd ')+minsText(t):'')+'</small><h2 id="placeName">'+esc(p[0])+'</h2><div class="blue small" style="font-weight:700">'+(dayName(di)+', '+dayLong(day.value)).toUpperCase()+(di>=3?T(' · PROGNOZA WSTĘPNA'):'')+'</div>'+
 (m?'<strong>'+f1(m.fresh)+T('</strong> cm świeżego śniegu<br>')+(m.rep?range(m.rep)+T(' cm na trasach · '):Math.round(m.depth)+(tour?T(' cm pokrywy · '):T(' cm śniegu naturalnego · ')))+Math.round(m.temp)+T('° o 9:00')+(levelsAt(i,di)?' '+T('(w połowie wysokości)'):''):T('Brak pełnej prognozy'))+'<br><small>'+esc(message)+'</small></div>'+lowSnowNote(m)+(window.GSA?GSA.placeButton(p[0]):'')+reportBox(i,m)+levelBox(i,di,m)+week8(i,di,tour)+blocksBox(i)+
 measuredBox(i)+(tour?avalancheBox(p):'')+'<div class="dbox"><p class="note">'+(tour?T('Ranking nie ocenia bezpieczeństwa. Sprawdź aktualny komunikat lawinowy i dostępność trasy.'):T('Sprawdź otwarcie tras u operatora.'))+'</p>'+'<a target="_blank" rel="noopener" href="'+url+T('">Dojazd ↗</a></div>')+linksBox(i)+
 (hourly?T('<div class="dbox"><h3>Prognoza godzinowa</h3><small>Temperatura · opad śniegu w godzinę · porywy</small><div class="hourly">')+hourly+'</div></div>':'')+
 (m?T('<div class="dbox"><h3>Wynik warunków · ')+Math.round(m.score)+'/100</h3>'+factors+T('<p class="note">Maksimum za 20 cm opadu, 120 cm pokrywy, brak porywów, widoczność 10 km i -4°C. Limity mnożą cały wynik: mało śniegu (skitury poniżej 30 cm ×0,6, poniżej 15 cm ×0,2; zjazdowe od ×0,2 przy 0 cm do ×1 przy 20 cm), porywy powyżej 60 km/h ×0,6, powyżej 80 km/h ×0,2, zjazdowe powyżej +3°C ×0,7. Pokrywa: raport ośrodka, a gdy go nie ma, śnieg naturalny z modelu. Dane z 9:00, porywy maksymalne od 9:00 do 15:00. Wynik nie ocenia bezpieczeństwa ani dostępności tras.</p></div>'):'')+
 '<div class="dbox"><h3>'+esc(p[5])+'</h3>'+(t.guess?T('<p class="note">Szacunek z odległości: ok. ')+t.guess+T(' min. Wpisz własny czas, jeśli znasz dokładniejszy.</p>'):'')+T('<label>Czas jazdy (min)<input id="minutes" type="number" min="1" value="')+(mins||'')+'"'+(t.guess?T(' placeholder="ok. ')+t.guess+'"':'')+T('></label><button class="btn" id="save">Zapisz i wróć</button></div>');
 el('close').onclick=()=>dialog.close();
 el('save').onclick=()=>{const input=el('minutes');if(input.reportValidity()){write(key,input.value);dialog.close();render()}};
 if(!dialog.open)dialog.showModal();if(!keep)dialog.scrollTop=0;
}
// 8-day strip inside the place details: fresh snow and score per day, tap to switch day.
function week8(i,di,tour){
 const ms=dates.map(d=>mAt(i,d,tour));
 return T('<div class="dbox"><h3>Kiedy w tym miejscu</h3><div class="days8">')+dates.map((d,k)=>{const x=ms[k];
  return '<button data-dday="'+k+'" aria-pressed="'+(k===di)+'" class="'+(k>=3?'pre':'')+'" aria-label="'+dayLong(d)+(x?': '+f1(x.fresh)+' cm, '+Math.round(x.score)+T(' pkt'):': brak danych')+'">'+dayShort(d,k)+'<b>'+d.slice(-2)+'</b><span class="bar"><i style="height:'+(x?Math.max(3,Math.min(40,x.fresh*3)):0)+'px"></i></span>'+(x?f1(x.fresh):T('brak'))+'<small>'+(x?Math.round(x.score)+T(' pkt'):'')+'</small></button>'}).join('')+
  T('</div><small>Świeży śnieg w cm (24 h do 9:00) i wynik warunków. Dni od czwartego to prognoza wstępna.</small></div>');
}
function blocksBox(i){const b=blocksFor(i,day.value);return b?'<div class="dbox">'+b+'</div>':''}
el('detail').addEventListener('click',ev=>{const t=ev.target.closest('[data-dday]');if(t)showPlace(Number(el('detail').dataset.i),Number(t.dataset.dday),true)});
function render(){
 document.querySelectorAll('#modes button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===ui.mode)));
 document.querySelectorAll('nav.tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===ui.view)));
 el('filterTitle').textContent=T('Dojazd: ')+(originInput.value.trim()||HOME.name)+(origin||locating?'':T(' (nie rozpoznano)'))+' · '+(Number(limit.value)>0?limit.value+' min':T('bez limitu'));
 el('state').textContent=message;
 view.innerHTML=(ui.view==='tydz'?renderTydz:ui.view==='mapa'?renderMapa:renderOdp)()+
  T('<footer>Model <a href="https://open-meteo.com/">Open-Meteo (CC BY 4.0)</a>, komunikaty lawinowe EAWS, pomiary IMGW (przez OGIMET), SHMÚ (CC BY 4.0) i ČHMÚ. Czas polski. Punkty i wysokości orientacyjne. Wynik porównuje tylko warunki w obrębie jednej grupy i nie ocenia bezpieczeństwa. Dni od czwartego to prognoza wstępna.</footer>');
 const all=el('mapAll');if(all)all.onchange=()=>{ui.mapAll=all.checked;render()};
}
const q=el('q'),hits=el('hits');
q.oninput=()=>{
 const n=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ł/g,'l'),t=n(q.value.trim());
 if(t.length<2){hits.innerHTML='';return}
 const found=places.map((p,i)=>({p,i})).filter(x=>n(x.p[0]).includes(t)).slice(0,12);
 hits.innerHTML=found.length?found.map(x=>'<button class="alt" data-open="'+x.i+'"><span><b style="font-weight:600">'+esc(x.p[0])+'</b><br><span class="small">'+kind(x.p[7]==='Skitury')+' · '+x.p[1]+' · '+heights(x.p)+(x.p[9]===0?T(' · tylko w katalogu'):'')+'</span></span><b>›</b></button>').join(''):T('<p class="note">Brak w katalogu.</p>');
};
hits.addEventListener('click',ev=>{const t=ev.target.closest('[data-open]');if(t)showPlace(Number(t.dataset.open),0)});
view.addEventListener('click',ev=>{
 const t=ev.target.closest('[data-sday],[data-win],[data-met],[data-cell],[data-mday],[data-msel],[data-open],[data-more]');if(!t)return;
 const d=t.dataset;
 if(d.open!==undefined){ev.preventDefault();showPlace(Number(d.open),d.day!==undefined?Number(d.day):ui.view==='mapa'?ui.mapDay:0);return}
 if(d.more)ui.rows+=30;
 if(d.win!==undefined)ui.win=d.win;
 if(d.met)ui.met=d.met;
 if(d.sday!==undefined)ui.sortDay=Number(d.sday);
 if(d.cell){ui.cell=d.cell.split(',').map(Number);render();showPlace(ui.cell[0],ui.cell[1]);return}
 if(d.mday)ui.mapDay=Number(d.mday);
 if(d.msel)ui.mapSel=Number(d.msel);
 render();
});
document.querySelectorAll('#modes button').forEach(b=>b.onclick=()=>{ui.mode=b.dataset.mode;write('mode',ui.mode);ui.cell=null;ui.mapSel=null;limit.value=read(ui.mode)??'';render()});
document.querySelectorAll('nav.tabs button').forEach(b=>b.onclick=()=>{ui.view=b.dataset.v;write('view',ui.view);render();scrollTo(0,0)});
originInput.onchange=()=>{write('start',originInput.value);locate().then(()=>{render();window.GSA?.dataReady()})};
limit.onchange=()=>{write(ui.mode,limit.value);render()};
el('clear').onclick=()=>{limit.value='';limit.onchange()};
limit.value=read(ui.mode)??'';
window.addEventListener('pageshow',()=>{if(new Date().toLocaleDateString('sv-SE',{timeZone:tz})!==today)location.reload()});
// Nowa wersja: ikonka na ekranie trzyma starą stronę w pamięci. Przy starcie i powrocie do aplikacji pobieramy stronę
// z pominięciem pamięci (cache:'reload' odświeża też pamięć przeglądarki) i porównujemy numer wersji app.js?v=.
const VER=(document.querySelector('script[src*="app.js?v="]')?.getAttribute('src').split('v=')[1])||'';
let verAt=0;
function checkVersion(){
 if(!VER||Date.now()-verAt<60000)return;verAt=Date.now();
 fetch(location.pathname,{cache:'reload'}).then(r=>r.ok?r.text():'').then(h=>{const m=h.match(/app\.js\?v=([\w.-]+)/);if(m&&m[1]!==VER)location.reload()}).catch(()=>{});
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')checkVersion()});
setTimeout(checkVersion,3000);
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
 message=T('Pobieram prognozę…');render();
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
  if(!stale){message=T('Brak dzisiejszych danych. Spróbuj później.');render();return}
  x=stale;
 }
 if(av&&!x.avalanche)x.avalanche=av;
 data=x;window.GSApp.ready=true;message=(x===stale?T('Dane nieaktualne, z '):T('Dane z '))+new Date(x.at).toLocaleString(LOC,{timeZone:tz,day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'});render();
}
// Powiadomienia (alerts.js): lista miejsc w okolicy liczona w telefonie, bez wysyłania adresu startu.
window.GSApp={ready:false,placesWithin(min,kinds){if(!origin)return [];return places.filter(p=>p[9]!==0&&(kinds==='both'||!kinds||p[7]===kinds)).filter(p=>{const t=travel(p);return t.mins&&t.mins<=min}).map(p=>p[0])}};
// Link z powiadomienia: ?miejsce=<nazwa>&dzien=<RRRR-MM-DD> otwiera szczegóły tego miejsca.
function openFromLink(){
 const u=new URL(location.href),name=u.searchParams.get('miejsce');if(!name)return;
 u.searchParams.delete('miejsce');const d=u.searchParams.get('dzien');u.searchParams.delete('dzien');history.replaceState(null,'',u.pathname+u.search+u.hash);
 const i=places.findIndex(p=>p[0]===name);if(i>=0)showPlace(i,Math.max(0,dates.indexOf(d)));
}
(window.GS?GS.ready:Promise.resolve()).then(load).then(()=>{openFromLink();window.GSA?.dataReady()}).catch(()=>{message=T('Nie udało się pobrać danych. Sprawdź połączenie i odśwież stronę.');render()});
(function(){const t=document.querySelector('header .top');if(!t||!window.ResizeObserver)return;const f=()=>document.documentElement.style.setProperty('--toph',t.offsetHeight+'px');new ResizeObserver(f).observe(t);f()})();
