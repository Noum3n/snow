// Gdzie śnieg? - service worker tylko dla powiadomień (Web Push). Nic nie zapisuje w pamięci podręcznej,
// więc nie wpływa na odświeżanie aplikacji ani danych.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
 let m={};try{m=e.data?e.data.json():{}}catch{m={body:e.data&&e.data.text()}}
 e.waitUntil(self.registration.showNotification(m.title||'Gdzie śnieg?',{body:m.body||'',tag:m.tag||'snieg',icon:'peak.svg',badge:'peak.svg',data:{url:m.url||'./'}}));
});
self.addEventListener('notificationclick',e=>{
 e.notification.close();
 const url=new URL(e.notification.data?.url||'./',self.registration.scope).href;
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
  for(const c of list){if('navigate' in c)return c.navigate(url).then(w=>(w||c).focus())}
  return self.clients.openWindow(url);
 }));
});
