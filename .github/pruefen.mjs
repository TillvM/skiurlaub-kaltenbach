// Prüft jeden Morgen, ob die fremden Datenquellen der Seite noch antworten und noch so aussehen wie erwartet.
// Endet mit Fehler, wenn etwas Wichtiges ausgefallen ist, dann verschickt GitHub eine Mail. Einzelne Kameras sind nur ein Hinweis.
// Von Hand: node .github/pruefen.mjs
import{readFile,appendFile}from'node:fs/promises';
const WARTEN=+(process.env.WARTEN??20)*1000,ENDE='2027-04-12',SEITE='https://tillvm.github.io/skiurlaub-kaltenbach/';
if(new Date().toISOString().slice(0,10)>=ENDE&&!process.env.IMMER){console.log('Saison vorbei, nichts zu prüfen.');process.exit()}
const lies=n=>readFile(new URL('../'+n,import.meta.url),'utf8'),[index,karte,sw,stand,radar,daten]=await Promise.all(['index.html','karte.html','sw.js','stand.js','radar.js','karte-daten.json'].map(lies)),D=JSON.parse(daten);
const std=t=>(Date.now()-new Date(t))/36e5,muss=(x,t)=>{if(!x)throw new Error(t)};
const alt=(t,max,was)=>{const h=std(t);muss(h<max,Number.isFinite(h)?`${was} ist ${Math.round(h)} Stunden alt`:`${was} hat keine Zeitangabe`);return`${was} ${h<1.5?'aktuell':Math.round(h)+' Stunden alt'}`};
async function hole(u,cors=true){
 const r=await fetch(u,{headers:{origin:new URL(SEITE).origin,'user-agent':'Mozilla/5.0 (compatible; Quellenpruefung/1.0)'},signal:AbortSignal.timeout(25000)});
 if(r.status===429)throw Object.assign(new Error('Abfragelimit'),{limit:true});
 muss(r.ok,`antwortet mit Fehler ${r.status}`);if(cors)muss(['*',new URL(SEITE).origin].includes(r.headers.get('access-control-allow-origin')),'erlaubt den Abruf von der Seite aus nicht mehr');return r;
}
const json=async u=>{const t=await(await hole(u)).text();try{return JSON.parse(t)}catch{throw new Error('liefert keine lesbaren Daten mehr')}};
const bild=async(u,cors)=>{const r=await hole(u,cors),b=await r.arrayBuffer();muss(/^image\//.test(r.headers.get('content-type')||''),'liefert kein Bild mehr');muss(b.byteLength>3000,'liefert ein leeres Bild');return r};
const aus=(s,re)=>[...new Set([...s.matchAll(re)].map(m=>m[1]))],eins=(s,re)=>{const m=re.exec(s);if(!m)throw new Error('Adresse im Quelltext nicht gefunden, Prüfung anpassen');return m[1]};
const OM='latitude=47.2515&longitude=11.807&elevation=2300&timezone=Europe%2FVienna';

// [Name, wichtig, Prüfung]. Adressen kommen möglichst aus dem Quelltext der Seite, damit beides zusammenpasst
const P=[
 ['Seite selbst',1,async()=>{const L=eins(sw,/SHELL=\[([^\]]+)\]/).match(/'[^']+'/g).map(x=>x.slice(1,-1)).concat('lib/maplibre-gl.js','lib/maplibre-gl.css','lib/jsfive.min.js');await Promise.all(L.map(async f=>{try{await(await hole(new URL(f,SEITE),false)).arrayBuffer()}catch(e){throw new Error(`${f}: ${e.message}`)}}));return`${L.length} Dateien erreichbar`}],
 ['Lifte und Pisten',1,async()=>{const j=await json(eins(index,/LIFTURL='([^']+)'/)),A=[...(j.lifts||[]),...(j.slopes||[])].map(x=>x.popup).filter(q=>q&&q.id&&q.title),da=new Set(A.map(q=>String(q.id))),soll=[...D.lifte,...D.pisten].filter(x=>x.i).map(x=>x.i),fehlt=soll.filter(i=>!da.has(i));
  muss(A.length,'liefert keine Lifte mehr');muss(fehlt.length<=soll.length*.15,`${fehlt.length} von ${soll.length} Liften und Pisten fehlen, vermutlich neue Nummern`);muss(A.some(q=>['open','closed','in_preparation'].includes(q.status)),'nutzt neue Bezeichnungen für offen und zu');return`${soll.length-fehlt.length} von ${soll.length} gefunden, ${alt(viZeit(j.lastUpdate),36,'Stand')}`}],
 ['Wetter (Open-Meteo)',1,async()=>{const j=await json(`https://api.open-meteo.com/v1/forecast?${OM}&daily=temperature_2m_max,snowfall_sum&current=temperature_2m,cloud_cover&forecast_days=16`);muss(j.daily&&j.daily.temperature_2m_max.filter(x=>x!=null).length>=10&&j.current,'liefert keine vollständige Vorhersage');return`${j.daily.time.length} Tage`}],
 ['Wetter-Spannweite (Open-Meteo)',0,async()=>{const j=await json(`https://ensemble-api.open-meteo.com/v1/ensemble?${OM}&models=ecmwf_ifs025_ensemble&daily=snowfall_sum&forecast_days=15`);muss(j.daily&&Object.keys(j.daily).length>20,'liefert keine Einzelläufe mehr');return`${Object.keys(j.daily).length-1} Läufe`}],
 ['Ersatzwetter (MET Norway)',0,async()=>{const j=await json('https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=47.2515&lon=11.8070&altitude=2300');muss(j.properties?.timeseries?.length>40,'liefert keine Vorhersage');return`${j.properties.timeseries.length} Zeitpunkte`}],
 ['Messstationen am Berg',1,async()=>{const j=await json('https://static.avalanche.report/weather_stations/stations.geojson'),N=eins(karte,/const STAT=\[([^\]]+)\]/).match(/'[^']+'/g).map(x=>x.slice(1,-1)),F=N.filter(n=>(j.features||[]).some(f=>f.properties.name===n&&std(f.properties.date)<24));muss(F.length>=N.length/2,`nur ${F.length} von ${N.length} Stationen mit aktuellen Werten`);return`${F.length} von ${N.length} Stationen aktuell`}],
 ['Messwerte im Tal (GeoSphere)',0,async()=>{const j=await json(eins(index,/'(https:\/\/dataset\.api\.hub\.geosphere\.at[^']+)'/));muss(j.features?.length,'liefert keine Werte');return alt(j.timestamps?.[0],6,'Messung')}],
 ['Lawinenbericht',1,async()=>{const j=await json(eins(index,/'(https:\/\/avalanche\.report\/bulletins[^']+)'/)),id=eins(index,/AV_REG=\[\{id:'([^']+)'/),b=(j.bulletins||[]).find(x=>x.regions.some(q=>q.regionID===id));muss(b,`enthält die Region ${id} nicht mehr`);muss(std(b.validTime.endTime)<30,'ist abgelaufen');return'gültig'}],
 ['Amtliche Wetterwarnungen',1,async()=>{const j=await json(eins(stand,/'(https:\/\/warnungen\.zamg\.at[^']+)'/));muss(j.properties?.location&&Array.isArray(j.properties.warnings),'hat ein neues Format');return`${j.properties.warnings.length} Warnungen`}],
 ['Schnee- und Regenradar (GeoSphere)',0,async()=>{const Q=eins(radar,/RQ='([^']+)'/),N=eins(radar,/RD='([^']+)'/),j=await json(Q+'timeseries'+N+eins(radar,/RPKT='timeseries'\+RD\+'([^']+)'/)),p=j.features?.[0]?.properties?.parameters;muss(j.features?.length===2&&p?.rr?.data?.length>=8&&p?.pt?.data?.length>=8,'hat ein neues Format');
  const b=new Uint8Array(await(await hole(Q+'grid'+N+eins(radar,/RBILD='grid'\+RD\+'([^']+)'/))).arrayBuffer());muss(b.length>5000&&b[1]===72&&b[2]===68&&b[3]===70,'liefert kein lesbares Kartenbild');return alt(j.reference_time,2,'Stand')}],
 ['Kartenbild (basemap.at)',1,async()=>{await bild('https://mapsneu.wien.gv.at/basemap/bmapoberflaeche/grau/google3857/12/1436/2182.jpeg');return'in Ordnung'}],
 ['Gelände für 3D',1,async()=>{await bild('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/2182/1436.png');return'in Ordnung'}]];
const viZeit=s=>{const d=new Date(s+'Z'),v=new Date(d.toLocaleString('sv-SE',{timeZone:'Europe/Vienna'}).replace(' ','T')+'Z');return new Date(d-(v-d))}; // Wiener Ortszeit ohne Zonenangabe
const K=[...new Set([...aus(index,/\bhz\('([^']+)'/g),...aus(karte,/hzc\('([^']+)'/g)])].map(x=>[x,'https://webcamshochzillertal.schultz.at/webcam/'+x+'/current/720.jpg']).concat(aus(index,/\bfw\('([^']+)'/g).map(x=>[x,'https://www.foto-webcam.eu/webcam/'+x+'/current/720.jpg']),[['Panomax Hochfügen','https://live-image.panomax.com/cams/4137/recent_reduced.jpg']]);
for(const[n,u]of K)P.push(['Webcam '+n,0,async()=>alt((await bild(u,false)).headers.get('last-modified'),26,'Bild')]);

// Drei Versuche, damit ein kurzer Aussetzer keine Mail auslöst
const E=await Promise.all(P.map(async([n,w,f])=>{let e;for(let i=0;i<3;i++){if(i)await new Promise(r=>setTimeout(r,WARTEN));try{return{n,w,ok:1,t:await f()}}catch(x){e=x;if(x.limit)return{n,w,ok:1,t:'antwortet, Abfragelimit dieses Rechners erreicht'}}}
 return{n,w,ok:0,t:e.name==='TimeoutError'?'antwortet nicht':e.message.replace('fetch failed','nicht erreichbar')}}));
// Viele tote Kameras auf einmal: dann stimmt etwas mit dem Anbieter nicht
const kam=E.filter(e=>e.n.startsWith('Webcam ')&&!e.ok).length;if(kam>=4)E.push({n:'Webcams insgesamt',w:1,ok:0,t:`${kam} von ${K.length} ohne aktuelles Bild`});
const schlimm=E.filter(e=>!e.ok&&e.w),Z=e=>e.ok?'✅':e.w?'❌':'⚠️';
for(const e of E)console.log(Z(e),e.n+':',e.t);
for(const e of E.filter(e=>!e.ok))console.log(`::${e.w?'error':'warning'} title=${e.n}::${e.t}`);
if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,`## ${schlimm.length?`Ausgefallen: ${schlimm.map(e=>e.n).join(', ')}`:'Alle wichtigen Quellen antworten'}\n\n| | Quelle | Ergebnis |\n|---|---|---|\n${[...E].sort((a,b)=>a.ok-b.ok||b.w-a.w).map(e=>`| ${Z(e)} | ${e.n} | ${e.t} |`).join('\n')}\n`);
console.log(schlimm.length?`\n${schlimm.length} wichtige Quelle(n) ausgefallen.`:'\nAlle wichtigen Quellen antworten.');process.exitCode=schlimm.length?1:0;
