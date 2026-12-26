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
