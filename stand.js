/* Gemeinsam für Startseite und Karte: Was hat sich seit dem letzten Skitag geändert?
   Jede Seite merkt sich den letzten Liftstand des Tages, nur auf diesem Gerät */
const lager={get(k,d){try{return JSON.parse(localStorage.getItem('ski_'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('ski_'+k,JSON.stringify(v))}catch{}}};
const skiId=i=>(i=+i,i<=23390||(i>=23402&&i<=23452)||i===24624||i===25020);
function standMerken(L){
 if(!L||!L.u)return;const H=lager.get('tage',{}),o={};
 for(const x of L.l.concat(L.p))if(skiId(x.i)&&(x.s==='open'||/^closed/.test(x.s)))o[x.i]=x.s==='open'?1:0;
 if(!Object.values(o).includes(1))return; // früh morgens ist noch alles zu, das ist kein Tagesstand
 const d0=L.u.slice(0,10);if(H[d0]&&L.u.slice(11,16)>='16:00')return; // nach Betriebsschluss zählt der Stand vom Tag
 H[d0]=o;for(const d of Object.keys(H).sort().slice(0,-4))delete H[d];lager.set('tage',H);
}
function standNeu(L){
 if(!L||!L.u)return null;const d=L.u.slice(0,10),H=lager.get('tage',{}),v=Object.keys(H).filter(x=>x<d).sort().pop();if(!v)return null;
 const A=L.l.concat(L.p).filter(x=>x.i in H[v]);if(!A.some(x=>x.s==='open'))return null;
 return{v,d,auf:A.filter(x=>x.s==='open'&&!H[v][x.i]),zu:A.filter(x=>/^closed/.test(x.s)&&H[v][x.i])};
}
// Kurzer Hinweis, zum Beispiel: Neu seit gestern: offen Wimbachexpress, zu Piste 7
function standText(L,name){
 const n=standNeu(L);if(!n)return'';const g=new Date(n.d+'T12:00:00Z');g.setUTCDate(g.getUTCDate()-1);const v=new Date(n.v+'T12:00:00Z');
 const w=n.v===g.toISOString().slice(0,10)?(n.d===viTag()?'gestern':'dem Vortag'):`${['So','Mo','Di','Mi','Do','Fr','Sa'][v.getUTCDay()]} ${v.getUTCDate()}.${v.getUTCMonth()+1}.`;
 const l=a=>a.slice(0,8).map(x=>name(x)).join(', ')+(a.length>8?` und ${a.length-8} weitere`:'');
 if(!n.auf.length&&!n.zu.length)return`<p class="neu m">Seit ${w} ist alles gleich geblieben.</p>`;
 return`<p class="neu"><b>Neu seit ${w}:</b> ${[n.auf.length?`offen ${l(n.auf)}`:'',n.zu.length?`zu ${l(n.zu)}`:''].filter(Boolean).join('; ')}.</p>`;
}
const viTag=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Vienna'}).format(new Date());

/* Amtliche Warnungen der GeoSphere Austria für die Gemeinde. Sie gelten für besiedelte Lagen, nicht fürs Hochgebirge */
const WT={1:'Sturm',2:'Regen',3:'Schnee',4:'Glatteis',5:'Gewitter',6:'Hitze',7:'Kälte'},WS={1:'Gelb',2:'Orange',3:'Rot'};
// hole ist die Abruffunktion der Seite, auf der Startseite ist sie von hier aus nicht sichtbar
async function warnHolen(hole){
 const j=await hole('https://warnungen.zamg.at/wsapp/api/getWarningsForCoords?lon=11.8759&lat=47.2928&lang=de',12000),q=j&&j.properties;if(!q||!q.location)throw 0;
 const z=(w,k,l)=>{const e=w.rawinfo&&+w.rawinfo[k];if(e)return e*1000;const m=/^(\d+)\.(\d+)\.(\d+) (\d+):(\d+)/.exec(w[l]||'');return m?+new Date(m[3],m[2]-1,m[1],m[4],m[5]):NaN};
 const W={t:Date.now(),o:q.location.properties&&q.location.properties.name||'Kaltenbach',w:(q.warnings||[]).map(x=>x.properties||x).map(w=>({a:+w.warntypid,s:+w.warnstufeid,von:z(w,'start','begin'),bis:z(w,'end','end'),x:[w.text,w.auswirkungen,w.empfehlungen].filter(Boolean)}))};
 lager.set('warn',W);return W;
}
const wtag=ts=>{const t=new Date(ts),n=new Date(),d=Math.round((new Date(t.getFullYear(),t.getMonth(),t.getDate())-new Date(n.getFullYear(),n.getMonth(),n.getDate()))/864e5);return d===0?'heute':d===1?'morgen':`${t.getDate()}.${t.getMonth()+1}.`};
const wzeit=w=>{const u=ts=>{const t=new Date(ts);return t.getHours()+(t.getMinutes()?':'+String(t.getMinutes()).padStart(2,'0'):'')},b=wtag(w.bis);if(w.von<=Date.now())return`bis ${b} ${u(w.bis)} Uhr`;const a=wtag(w.von);return a===b?`${a} ${u(w.von)} bis ${u(w.bis)} Uhr`:`${a} ${u(w.von)} Uhr bis ${b} ${u(w.bis)} Uhr`};
/* Sturmwarnung an einem Tag zwischen zwei Uhrzeiten (Minuten), sonst null. Mehrere Warnungen zählen zusammen.
   s höchste Stufe, a und b Beginn und Ende an diesem Tag. Warnungen, die älter als 12 Stunden abgerufen sind, zählen nicht */
function sturmAn(W,day,von,bis){
 if(!W||von>=bis||Date.now()-W.t>12*36e5)return null;
 const f=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Vienna',dateStyle:'short',timeStyle:'short'}),m=ts=>{const v=f.format(ts),d=v.slice(0,10);return d<day?0:d>day?1440:+v.slice(11,13)*60+ +v.slice(14,16)};
 const L=W.w.filter(w=>w.a===1&&WS[w.s]&&w.von<w.bis).map(w=>({s:w.s,a:m(w.von),b:m(w.bis)})).filter(x=>x.a<bis&&x.b>von);
 return L.length?{s:Math.max(...L.map(x=>x.s)),a:Math.min(...L.map(x=>x.a)),b:Math.max(...L.map(x=>x.b))}:null;
}
// Die Zeit dazu in Worten, bezogen auf einen Skitag von a bis b
const sturmZeit=(x,a,b)=>{const u=m=>`${m/60|0}${m%60?':'+String(m%60).padStart(2,'0'):''}`;return x.a<=a?x.b>=b?'den ganzen Skitag':`bis ${u(x.b)} Uhr`:x.b>=b?`ab ${u(x.a)} Uhr`:`${u(x.a)} bis ${u(x.b)} Uhr`};
