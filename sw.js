// Offline-Speicher fuer die Seiten selbst. Wetterdaten speichert die Seite separat im Browser.
const V='ski-v24',FEST='ski-karte-fest-v1',LIB='ski-lib-5.24.2',TILES='ski-karte-v1',MAXT=700;
const SHELL=['./','index.html','karte.html','bus.js','stand.js','offen.js','sonne.js','radar.js','plan.js','uhr.js','karte-daten.json','gelaende.json','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png','favicon.png'];
// Kartenbibliothek (rund 300 KB) nur einmal laden, sie ueberlebt Updates der Seite
const lib=()=>caches.open(LIB).then(async c=>{for(const f of['lib/maplibre-gl.js','lib/maplibre-gl.css'])if(!await c.match(f))await c.add(f)}).catch(()=>{});
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(lib).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!==TILES&&k!==LIB&&k!==FEST).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
const put=(n,r,res)=>{if(res.ok){const c=res.clone();return caches.open(n).then(x=>x.put(r,c)).catch(()=>{})}};
const first=(e,n,after)=>e.respondWith(caches.match(e.request).then(m=>m||fetch(e.request).then(res=>{const p=put(n,e.request,res);if(p)e.waitUntil(after?p.then(after):p);return res})));
// Kartenbilder: hoechstens MAXT Stueck behalten, die aeltesten fliegen raus
let n=0;const trim=()=>{if(++n%50)return;return caches.open(TILES).then(c=>c.keys().then(k=>Promise.all(k.slice(0,Math.max(0,k.length-MAXT)).map(q=>c.delete(q)))))};
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET')return;
 const u=new URL(r.url);
 // Vorab-Laden der Karte speichert selbst (FEST): hier nicht noch einmal ablegen
 if(r.cache==='reload'&&u.origin!==location.origin)return e.respondWith(caches.match(r).then(m=>m||fetch(r)));
 if(u.origin===location.origin){
  // Kartenbibliothek aendert sich nicht: Speicher zuerst
  if(u.pathname.includes('/lib/'))return first(e,LIB);
  // Netz zuerst (damit Updates sofort ankommen), bei schwachem Netz nach 1,5 s der Speicher
  const net=fetch(r).then(res=>{const p=put(V,r,res);try{if(p)e.waitUntil(p)}catch{}return res});
  const mem=()=>caches.match(r,{ignoreSearch:true});
  const wait=new Promise(res=>setTimeout(res,1500)).then(mem).then(m=>m||net);
  e.respondWith(Promise.race([net,wait]).catch(()=>mem().then(m=>m||(r.mode==='navigate'?caches.match('index.html'):Response.error()))));
 }else if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com')first(e,V);
 else if(u.hostname==='mapsneu.wien.gv.at'||(u.hostname==='s3.amazonaws.com'&&u.pathname.startsWith('/elevation-tiles-prod/')))first(e,TILES,trim);
});
