/* Rechtzeitig zurück und Tagesplaner. Baut auf dem Wegweiser in karte.html auf (solve, place, stat) */
'use strict';
// Betriebszeiten je Lift: hochfuegenski.com und hochzillertal.com, Winter 2026/27. Schluss ist überall 16:00 Uhr
const LZ={23402:495,23408:495,23403:510,23404:510,23409:510,23410:510,23265:450,23306:450,23266:450};
const lzeit=l=>[LZ[l.i]||(l.g==='hf'?540:480),960];
const RES=20,ABEND=990,ANS=5; // Reserve in Minuten, Pisten ab 16:30 gesperrt, übliches Anstehen je Lift
// Skibus ab Hochfügen Hauptkassa nach Fügen, Linie A, Fahrplan 2026/27, gilt so vom 20.12. bis 2.4.
const HFBUS={a:'2026-12-20',b:'2027-04-02',r:['13:30','14:00','14:30','15:00','15:30','16:00','16:30','17:00','18:00'],u:'https://www.hochfuegenski.com/en/where-to-stay/find-book/free-ski-bus-from-the-valley/'};
const gebiet=p=>D.lifte.filter(l=>l.i!=='23404').reduce((a,l)=>{const d=Math.min(near(p,l.c[0]),near(p,l.c[l.c.length-1]));return d<a[0]?[d,l.g]:a},[1e9,'hz'])[1];
const dauer=m=>{m=Math.max(1,Math.round(m));return m<60?m+' min':lhm(m)+' h'};
const auf5=m=>Math.round(m/5)*5;

/* ---------- Wege mit Uhrzeit ---------- */
// Bester Weg. Geht es so nicht, dann über schwerere Pisten, zuletzt über Geschlossenes. l und z sagen, was nötig war
const wegM=new Map();
// Beim Planen zählt „in Vorbereitung“ als offen. Läuft noch gar kein Lift, gilt der Stand vom letzten Skitag
let vorab=false;
function plStat(id,g){
 const k=stat(id,g).k;if(!LIFT)return k;
 if(LIFT.l.some(x=>x.s==='open'&&skiId(x.i)))return k==='p'?'z':k;
 const H=lager.get('tage',{}),d=Object.keys(H).sort().pop();return d&&id in H[d]?H[d][id]?'z':'c':'u';
}
const planend=f=>{vorab=true;try{return f()}finally{vorab=false}};
function route(A,B,L){
 const k=[A.p,B.p,L,vorab,isum()].join('|');if(wegM.has(k))return wegM.get(k);if(wegM.size>4000)wegM.clear();
 let r=null;for(let i=0;i<8&&!r;i++){const l=i%4,z=i>3;if(l<L)continue;const w=solve(A,B,l,z);if(w)r=w.fern?{fern:w.fern}:{...w,l,z}}
 wegM.set(k,r);return r;
}
// Einen Weg abfahren: t Startzeit in Minuten, an Anstehen je Lift, te Tempo. Vor der Öffnung wird am Lift gewartet
function laufen(w,t,an,te,frei){
 const o={lifte:[],spaet:null,frueh:null,km:0,hm:0};let x=t*60;
 for(const e of w.way){
  if(e.k===1||e.k===2){const l=D.lifte[e.p],[a,b]=lzeit(l);x+=(e.w||0)+an*60;
   if(!frei&&x<a*60){o.frueh=o.frueh||l;x=a*60}if(!frei&&!o.spaet&&x>b*60)o.spaet=l;
   o.lifte.push([l,x/60]);x+=D.netz.z[e.p]}
  else if(e.k===0){const s=secs(e)-(e.w||0);x+=(e.w||0)+(e.m?s:s/te);o.km+=e.L;if(e.h)o.hm+=Math.max(0,e.h[0]-e.h[e.h.length-1])}
  else x+=secs(e)}
 o.t=x/60-t;return o;
}
// Bis wann muss man los, damit jeder Lift noch fährt? e = der Lift, an dem es hängt
function spaetestens(w,an,te){
 const d=laufen(w,0,an,te,true);let s=ABEND-d.t,e=null;for(const[l,x]of d.lifte)if(lzeit(l)[1]-x<s){s=lzeit(l)[1]-x;e=l}
 return{ab:Math.floor((s-RES)/5)*5,e,t:d.t};
}
// Eine Piste ganz abfahren: vom höchsten Punkt, von dem es durchgeht, bis ganz unten
const abM=new Map();
function abfahrt(i){
 if(abM.has(i))return abM.get(i);const g=graph(),aus=new Map(),V=new Set();let b=null;
 for(const e of g.E)if(e.k===0&&e.p===i){aus.has(e.a)?aus.get(e.a).push(e):aus.set(e.a,[e]);V.add(e.a);V.add(e.b)}
 for(const s of aus.keys()){const d=new Map([[s,0]]),pre=new Map(),O=new Set([s]);
  while(O.size){let u=null;for(const v of O)if(u===null||d.get(v)<d.get(u))u=v;O.delete(u);for(const e of aus.get(u)||[]){const n=d.get(u)+secs(e)+(e.m?e.L:0);if(n<(d.get(e.b)??1e12)){d.set(e.b,n);pre.set(e.b,e);O.add(e.b)}}}
  for(const v of d.keys()){const hm=g.N[s][2]-g.N[v][2];if(v!==s&&(!b||hm>b.hm))b={s,v,hm,pre}}}
 let r=null;if(b&&b.hm>0){const way=[];for(let v=b.v;v!==b.s;v=b.pre.get(v).a)way.unshift(b.pre.get(v));const N=v=>({n:'',p:g.N[v],h:g.N[v][2]});
  r={way,hm:b.hm,km:way.reduce((a,e)=>a+e.L,0),A:N(b.s),Z:N(b.v),lines:way.map(e=>({k:0,d:D.pisten[i].d,c:e.c}))}}
 abM.set(i,r);return r;
}

/* ---------- Rechtzeitig zurück ---------- */
const imGebiet=()=>me&&near(me.p,[11.83,47.265])<15000&&(!me.alt||me.alt>700)&&near(me.p,TAL)>600;
const betrieb=()=>{const n=viNow();return n.day>='2026-12-04'&&n.day<='2027-04-11'&&n.min>=450&&n.min<ABEND};
function heim(A){const r=route(A,place('tal'),lv);return r&&r.way?{r,...spaetestens(r,ANS,1)}:r}
// Zeile für die Übersicht: erscheint ab Mittag von selbst, wenn der Standort an ist
function rueckZeile(){
 const n=viNow();if(!betrieb()||n.min<720||!imGebiet())return'';const h=heim({n:'',p:me.p,h:me.alt||null});if(!h||!h.r)return'';const d=h.ab-n.min;
 return`<button type="button" class="hin${d<30?' eil':''}" data-o="z:me"><b>${d>0?`Spätestens ${lhm(h.ab)} Uhr zurück`:'Jetzt zurück ins Tal'}</b><small>${d>0?`Noch ${dauer(d)}, dann reicht es`:'Es wird knapp'}${h.e?` für ${esc(h.e.n)}`:''}</small></button>`;
}
function planB(g,n){
 if(g==='hf'){const ok=n.day>=HFBUS.a&&n.day<=HFBUS.b,L=HFBUS.r.filter(t=>busMin(t)>=n.min),v=betrieb()&&L.length?L:HFBUS.r;
  return`<div class="sec"><h3>Wenn es nicht mehr reicht</h3>${ok?`<p>Ab Hochfügen Hauptkassa fährt der Skibus nach Fügen: <b>${v.join(', ')}</b> Uhr. Er hält 150 m vom Bahnhof Fügen, rund 32 min nach der Abfahrt. Von dort fährt die Zillertalbahn Richtung Mayrhofen über Uderns und Ried nach Kaltenbach, abends bis kurz nach 20 Uhr.</p><p>Um 16:00 Uhr fährt an Bussteig 4 auch ein Bus Richtung Uderns und Kaltenbach.</p>`:'<p>Für diesen Tag ist kein Skibus ab Hochfügen hinterlegt.</p>'}<div class="btns">${ext(HFBUS.u,'Skibus ab Hochfügen')}</div></div>`}
 return'<div class="sec"><h3>Wenn es nicht mehr reicht</h3><p>Die letzte Talfahrt der Gondel ist laut Bergbahn um 16:00 Uhr. Die Talabfahrt Piste 1 ist schwarz und ab 16:30 Uhr gesperrt. Sagt am besten gleich an der nächsten Liftstation Bescheid.</p></div>';
}
function vRueck(a){
 const n=viNow(),op=(v,t)=>`<option value="${esc(v)}"${v===a?' selected':''}>${esc(t)}</option>`;if(!a&&me)a='me';
 const wahl=`<label class="hs">Wo seid ihr?<select id="za">${a?'':'<option value="" selected>Bitte wählen</option>'}${op('me','Mein Standort')}${Object.keys(AREA).map(g=>`<optgroup label="Hütten ${AREA[g]}">${D.huetten.map((h,i)=>h.a===g?op('h:'+i,h.n):'').join('')}</optgroup>`).join('')}<optgroup label="Lifte, Talstation">${D.lifte.filter(l=>l.k||a==='l:'+l.i).sort((x,y)=>x.n.localeCompare(y.n,'de')).map(l=>op('l:'+l.i,l.n)).join('')}</optgroup></select></label>`;
 const H=head('Rechtzeitig zurück','Zur Talstation Kaltenbach')+wahl;W=null;wKey='';
 if(!a)return H+'<p>Schalte den Standort ein oder wähle eine Hütte oder einen Lift.</p><div class="btns"><button type="button" class="btn f" data-o="z:me">Mein Standort</button></div>';
 if(a==='me'&&!me)return H+(merr?`<p class="warn">${esc(merr)}</p>`:watch!=null?'<p class="m">Suche Standort …</p>':'<p>Dafür muss der Standort an sein.</p><div class="btns"><button type="button" class="btn f" data-a="ort">Standort einschalten</button></div>');
 const A=place(a);if(!A)return H;if(a==='me'&&me.alt)A.h=me.alt;
 if(a==='me'&&!imGebiet())return H+`<p class="warn">${near(me.p,TAL)<=600?'Du bist schon an der Talstation.':`Du bist gerade nicht im Skigebiet, sondern ${km(near(me.p,TAL))} von der Talstation entfernt.`} Zum Planen kannst du oben einen Ort wählen.</p>`;
 const h=heim(A),g=gebiet(A.p);if(!h||h.fern||!h.r)return H+`<p class="warn">${a==='me'&&h&&h.fern?'Dein Standort liegt an keiner Piste und keinem Lift. Wähle oben den nächsten Lift oder die nächste Hütte.':'Von hier findet die Karte keinen Weg über Lifte und Pisten.'}</p>${planB(g,n)}`;
 W=h.r.W=h.r.W||{...h.r,P:A,Q:place('tal')};const d=h.ab-n.min,b=betrieb(),z=h.r.z,zuS=d<-RES;
 const oben=b&&d<=0?`<p class="warn eil"><b>${zuS?'Das reicht wahrscheinlich nicht mehr.':'Jetzt sofort losfahren.'}</b> ${zuS?`${h.e?esc(h.e.n):'Die Piste'} schließt, bevor ihr dort seid.`:'Die Reserve ist schon angebrochen.'}</p>`:'';
 return H+oben+`<div class="sum"><p><b>Spätestens ${lhm(h.ab)} Uhr los</b></p><p class="m">${b?d>0?`Noch ${dauer(d)}. `:'':'Gerade ist kein Betrieb, gerechnet für einen normalen Skitag. '}Dann seid ihr gegen ${lhm(auf5(h.ab+h.t))} Uhr unten.${h.e?` Entscheidend ist ${esc(h.e.n)}, Betrieb bis ${lhm(lzeit(h.e)[1])} Uhr.`:''}</p></div>
 ${z?`<p class="warn"><b>Der Weg ist gerade nicht frei:</b> ${h.r.zu.map(q=>esc(qname(q))+' '+stat(q.i,q.g).t).join(', ')}.</p>`:''}${!z&&h.r.l>lv?`<p class="warn">Ohne ${h.r.l===2?'rote':'schwarze'} Piste kommt ihr hier nicht zurück.</p>`:''}
 ${zuS&&b?planB(g,n):''}<ol class="rows wg">${h.r.steps.map(step).join('')}</ol>${zuS&&b?'':planB(g,n)}
 <p class="src">Eingerechnet sind ${ANS} Minuten Anstehen je Lift und ${RES} Minuten Reserve. Einzelne Lifte können bei Wind oder wenig Betrieb früher schließen. Zeiten laut Bergbahnen, Winter 2026/27, die Fahrzeiten sind geschätzt. Vor Ort gelten die Schilder.</p>`;
}

/* ---------- Tagesplaner ---------- */
// Ein Plan steckt komplett in seiner Adresse: Tag, Start, Pisten bis, Anstehen, Tempo, dann die Stationen.
// p Piste mal n, h Hütte mit n Minuten, f freie Zeit. Beispiel: 20261228-0830-2-5-1-p23415x2-h0x60
const TE=[.75,1,1.35],TEN=['Gemütlich','Normal','Flott'],ANW={2:'Kaum',5:'Normal',10:'Viel los'},PMAX=20;
let plDay='',plAuf=null,plEin=false,plWeg=false,PC={k:''};
const pidx=id=>D.pisten.findIndex(r=>r.i===id);
const plGr=(k,n)=>k==='p'?Math.max(1,Math.min(9,n)):Math.max(5,Math.min(240,n));
function plLes(c){
 const m=/^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)-([123])-(\d{1,2})-([012])((?:-[phf]\d*x\d{1,3})*)$/.exec(c||'');if(!m)return null;
 const day=`${m[1]}-${m[2]}-${m[3]}`,u=new Date(day+'T12:00:00Z');if(isNaN(u)||u.toISOString().slice(0,10)!==day)return null;
 const it=[];for(const q of m[9].matchAll(/-([phf])(\d*)x(\d+)/g)){const[,k,id,n]=q;if(it.length>=PMAX)break;if(k==='p'?!(byId[id]&&byId[id].r&&abfahrt(pidx(id))):k==='h'&&!D.huetten[id])continue;it.push({k,id:k==='f'?'':id,n:plGr(k,+n)})}
 return{day,t:Math.max(450,Math.min(840,+m[4]*60+ +m[5])),l:+m[6],an:ANW[+m[7]]?+m[7]:5,te:+m[8],it};
}
const plCode=P=>`${P.day.replace(/-/g,'')}-${pad(Math.floor(P.t/60))}${pad(P.t%60)}-${P.l}-${P.an}-${P.te}${P.it.map(x=>`-${x.k}${x.id}x${x.n}`).join('')}`;
const plLeer=day=>({day,t:510,l:Math.max(1,Math.min(3,lv)),an:ANS,te:1,it:[]});
const plAb=()=>{const n=viNow();return n.min<960?n.day:busPlus(n.day)};
function plTag(){const a=plAb(),r=store.get('trip',{}),h=Object.keys(store.get('plaene',{})).filter(d=>d>=a).sort()[0];return plDay&&plDay>=a?plDay:h||(r.arr&&r.arr>a?r.arr:a)}
function plTage(d){const a=plAb(),r=store.get('trip',{}),S=new Set([d,...Object.keys(store.get('plaene',{})).filter(x=>x>=a)]);let x=r.arr&&r.arr>a?r.arr:a;for(let i=0;i<(r.dep&&r.dep>=x?14:8)&&!(r.dep&&r.dep>=a&&x>r.dep);i++){S.add(x);x=busPlus(x)}return[...S].sort()}
const plVon=id=>id?plLes(id):plLes(store.get('plaene',{})[plTag()])||plLeer(plTag());
// Den ganzen Tag durchrechnen
const plRechne=P=>planend(()=>plRechnen(P)),vorschlag=(a,d)=>planend(()=>vorschlagen(a,d));
function plRechnen(P){
 const k=plCode(P)+isum();if(PC.k===k)return PC.v;
 const te=TE[P.te],o={rows:[],lines:[],nr:[],km:0,hm:0,lifte:0,pause:0,pisten:0,spaet:null,ende:P.t};let cur=place('tal'),t=P.t;
 const geh=w=>{const d=laufen(w,t,P.an,te);t+=d.t;o.km+=d.km;o.hm+=d.hm;o.lifte+=d.lifte.length;if(d.spaet&&!o.spaet)o.spaet=d.spaet;return d};
 P.it.forEach((x,i)=>{const row={i,x,t,e:t};o.rows.push(row);if(x.k==='f'){t+=x.n;row.e=t;return}
  const run=x.k==='p'?abfahrt(pidx(x.id)):null,h=D.huetten[x.id],B=run?run.A:{n:h.n,p:h.p,h:h.h},r=route(cur,B,P.l);
  if(!r||!r.way){row.err=1;return}
  row.r=r;row.d=geh(r);row.t=t;o.lines.push(...r.lines);o.nr.push(pt(run?run.A.p:h.p,{img:`q|${lhm(auf5(t))}`,o:o.nr.length}));
  if(!run){t+=x.n;o.pause+=x.n;cur=B}
  else{o.lines.push(...run.lines);for(let j=0;j<x.n;j++){if(j){const b=route(run.Z,run.A,P.l);if(!b||!b.way){row.eins=1;break}geh(b);if(j===1){row.b=b;o.lines.push(...b.lines)}}geh(run);o.pisten++}cur=run.Z}
  row.e=t});
 if(P.it.length){const r=route(cur,place('tal'),P.l);if(r&&r.way){const s=spaetestens(r,P.an,te);o.heim={r,t,ab:s.ab,e:s.e};o.lines.push(...r.lines);o.heim.d=geh(r);o.ende=t}else o.heim={err:1,t}}
 PC={k,v:o};return o;
}
// Einen Tag vorschlagen: immer die Piste nehmen, die gerade am meisten Abfahrt pro Minute bringt, mittags zur nächsten Hütte
const ARTEN={blau:['Gemütlich','Blaue Pisten und Zeit für Pausen'],rot:['Sportlich','Rote Pisten, viele Höhenmeter'],hf:['Ausflug nach Hochfügen','Über den Shuttle hin und zurück']};
function vorschlagen(art,day){
 const S={blau:{l:1,te:0,t:540,q:{leicht:1},n:2,p:30},rot:{l:2,te:1,t:510,q:{mittel:1,leicht:.4},n:2,p:20},hf:{l:2,te:1,t:510,q:{mittel:1,leicht:.7},n:1,p:0}}[art],an=ANS,te=TE[S.te],T=place('tal'),P={day,t:S.t,l:S.l,an,te:S.te,it:[]};
 const K=D.pisten.map((r,i)=>({r,i})).filter(({r})=>r.i&&S.q[r.d]&&!zuK(plStat(r.i,r.g))).map(k=>({...k,run:abfahrt(k.i)})).filter(k=>k.run&&k.run.hm>=110&&k.run.km>=450&&k.run.Z.h>1300),oft={},f=(A,B)=>{const r=route(A,B,S.l);return r&&r.way&&!r.z&&r.l<=S.l?r:null};
 let cur=T,t=S.t,mittag=0,kaffee=!S.p;const war=new Set();
 // Reicht es von Z um x Uhr noch gemütlich zurück?
 const geht=(Z,x)=>{const r=f(Z,T);return r&&x<=spaetestens(r,an,te).ab-10&&x+laufen(r,x,an,te).t<=945};
 const huette=(g,n)=>{const L=D.huetten.map((h,i)=>({h,i})).filter(({h,i})=>h.a===g&&h.h>1450&&!war.has(i)).map(x=>{const B={n:x.h.n,p:x.h.p,h:x.h.h},r=f(cur,B);if(!r)return null;const d=laufen(r,t,an,te).t,z=t+d,so=SG&&sonnenzeit('h:'+x.i,[x.h.p]).some(v=>v[0]<=z&&v[1]>=z+n*.7);return geht(B,z+n)?{...x,B,d,w:d-(so?12:0)+Math.random()*8}:null}).filter(Boolean).sort((a,b)=>a.w-b.w)[0];
  if(L){P.it.push({k:'h',id:String(L.i),n});war.add(L.i);t+=L.d+n;cur=L.B}return L};
 for(let s=0;s<16;s++){
  const g=art==='hf'&&t<800?'hf':'hz';
  if(!mittag&&t>=695){mittag=1;huette(g,60);continue}
  if(mittag&&!kaffee&&t>=835){kaffee=true;huette(g,S.p);continue}
  const b=K.filter(k=>k.r.g===g).map(k=>{const r=f(cur,k.run.A);if(!r)return null;const a=laufen(r,t,an,te).t,c=laufen(k.run,t+a,an,te).t,w=S.n>1&&f(k.run.Z,k.run.A);let n=w?S.n:1,d=a+c+(n>1?laufen(w,t+a+c,an,te).t+c:0);if(n>1&&d-a>50){n=1;d=a+c}
   return geht(k.run.Z,t+d)?{k,n,d,w:k.run.hm*n*S.q[k.r.d]/d*.35**(oft[k.r.r+k.r.g]||0)*(.65+Math.random()*.7)}:null}).filter(Boolean).sort((x,y)=>y.w-x.w)[0];
  if(!b)break;const v=P.it[P.it.length-1];if(v&&v.k==='p'&&v.id===b.k.r.i)v.n+=b.n;else P.it.push({k:'p',id:b.k.r.i,n:b.n});oft[b.k.r.r+b.k.r.g]=(oft[b.k.r.r+b.k.r.g]||0)+1;t+=b.d;cur=b.k.run.Z;
 }
 return P;
}
const plName=x=>x.k==='h'?D.huetten[x.id].n:x.k==='f'?'Frei fahren':'Piste '+byId[x.id].r+(byId[x.id].n?' '+byId[x.id].n:'');
const plInfo=P=>{const o=plRechne(P),S=store.get('planinfo',{});for(const d in S)if(d<heute())delete S[d];if(P.it.length)S[P.day]=`${lhm(P.t)}–${lhm(auf5(o.ende))} Uhr`;else delete S[P.day];store.set('planinfo',S)};
function plSpeichern(P){const S=store.get('plaene',{});for(const d in S)if(d<heute())delete S[d];if(P.it.length)S[P.day]=plCode(P);else delete S[P.day];store.set('plaene',S);plInfo(P)}
function plSet(P,zoom){
 plDay=P.day;plWeg=false;plSpeichern(P);sel='d:'+plCode(P);history.replaceState(null,'',hash());const b=$('body'),y=b.scrollTop;draw(true);b.scrollTop=y;if(zoom&&P.it.length)focus(sel);
}
// Kurzer Name für einen Weg: Lifte und nummerierte Pisten, ohne Kleinkram
const plUeber=r=>r.steps.filter(s=>s.k===1||s.k===2||(s.k===0&&D.pisten[s.p].i)).map(s=>s.k===0?'Piste '+D.pisten[s.p].r:D.lifte[s.p].n).filter((x,i,a)=>x!==a[i-1]).map(esc).join(', ');
function plWetter(day){const w=store.get('wtag',null),x=w&&Date.now()-w.t<1728e5&&w.d[day];return x?`<p class="m">Am Berg: ${esc(x[0])}, ${num(x[1])} bis ${num(x[2])}°${x[3]>=1?`, ${num(x[3])} cm Neuschnee`:''}${x[4]>=50?`, Böen bis ${num(x[4])} km/h`:''}</p>`:''}
function plZeile(P,o,r){
 const x=r.x,a=plAuf===r.i,n=viNow(),jetzt=P.day===n.day&&n.min>=r.t&&n.min<r.e,p=x.k==='p'?byId[x.id]:null,s=p&&stat(p.i,p.g),run=p&&abfahrt(pidx(x.id));
 const so=x.k==='h'&&SG?sonnenzeit('h:'+x.id,[D.huetten[x.id].p]).find(v=>v[1]>r.t+10&&v[0]<r.e-10):null;
 const uk=[p?`${num(run.km*x.n/1000,1)} km, ${num(run.hm*x.n)} Höhenmeter`:x.k==='h'?`Pause${so?`, Sonne ${so[0]>r.t?`ab ${lhm(so[0])}`:`bis ${lhm(so[1])}`}`:''}`:'dort, wo ihr gerade seid'].join('');
 const w=[r.err?'Kein Weg hierher gefunden':'',r.eins?'Von unten kommt ihr nicht direkt wieder hinauf, deshalb nur einmal gerechnet':'',p&&plStat(p.i,p.g)==='c'?s.k==='c'?`Stand jetzt ${s.t}`:'Zuletzt geschlossen':'',r.r&&r.r.z&&r.r.zu.length?`Auf dem Weg nicht offen: ${r.r.zu.map(q=>esc(qname(q))).join(', ')}`:'',r.r&&!r.r.z&&r.r.l>P.l?`Hierher nur über ${r.r.l===2?'rote':'schwarze'} Pisten`:'',r.d&&r.d.frueh?`${esc(r.d.frueh.n)} öffnet erst um ${lhm(lzeit(r.d.frueh)[0])} Uhr`:'',r.d&&r.d.spaet?`${esc(r.d.spaet.n)} ist dann schon zu`:''].filter(Boolean);
 const st=(d,t,l,off)=>`<button type="button" data-pl="${d}" aria-label="${l}"${off?' disabled':''}>${t}</button>`;
 return(r.d&&r.d.t>=2?`<li class="weg"><time></time><small>${dauer(r.d.t)} Weg${plUeber(r.r)?': '+plUeber(r.r):''}</small></li>`:'')+
 `<li class="${jetzt?'jetzt':''}${a?' offen':''}"><time>${lhm(auf5(r.t))}</time><div class="was"><button type="button" class="it" data-pl="auf:${r.i}" aria-expanded="${a}"><b>${p?`<i class="no ${p.d}">${esc(p.r)}</i> ${esc(p.n||'Piste')}`:esc(plName(x))}${p&&x.n>1?` <span class="mal">${x.n}×</span>`:''}</b><small>${dauer(r.e-r.t)} · ${uk}</small>${w.map(t=>`<small class="ach">${t}</small>`).join('')}</button>
 ${a?`<div class="ed"><span class="zahl">${st(`n:${r.i}:-1`,'−','Weniger',x.n<=(p?1:15))}<b>${p?x.n+'×':x.n+' min'}</b>${st(`n:${r.i}:1`,'+','Mehr',x.n>=(p?9:240))}</span>${st('hoch:'+r.i,'Früher','Früher einplanen',!r.i)}${st('runter:'+r.i,'Später','Später einplanen',r.i===P.it.length-1)}${x.k==='f'?'':st('karte:'+r.i,'Details','Details und Karte')}${st('raus:'+r.i,'Entfernen','Entfernen')}</div>`:''}</div></li>`;
}
function plWahl(P){
 const z=r=>zuK(plStat(r.i,r.g))?' (gerade zu)':'',G=Object.keys(AREA);
 return`<label class="hs">${plAuf==null?'Am Ende dazu':'Nach der offenen Station dazu'}<select id="pla"><option value="" selected>Piste, Pause oder freie Zeit wählen</option>${G.map(g=>`<optgroup label="Pause in ${AREA[g]}">${D.huetten.map((h,i)=>h.a===g?`<option value="h.${i}">${esc(h.n)}</option>`:'').join('')}</optgroup>`).join('')}${G.map(g=>[['leicht','Blaue'],['mittel','Rote'],['schwer','Schwarze']].map(([d,t])=>`<optgroup label="${t} Pisten ${AREA[g]}">${D.pisten.map((r,i)=>r.i&&r.g===g&&r.d===d&&abfahrt(i)?`<option value="p.${r.i}">${esc(r.r+' '+(r.n||''))}${z(r)}</option>`:'').join('')}</optgroup>`).join('')).join('')}<optgroup label="Freie Zeit"><option value="f.30">30 Minuten frei fahren</option><option value="f.60">1 Stunde frei fahren</option><option value="f.90">1½ Stunden frei fahren</option></optgroup></select></label>`;
}
function vPlan(id){
 const P=plVon(id);W=null;wKey='';if(!P)return head('Tagesplan','')+'<p class="warn">Dieser Link enthält keinen gültigen Plan.</p><div class="btns"><button type="button" class="btn" data-o="d:">Eigenen Plan öffnen</button></div>';
 const S=store.get('plaene',{}),c=plCode(P),eig=S[P.day],alt=P.day<heute(),fremd=!!eig&&eig!==c&&P.it.length>0;plDay=P.day;
 if(!eig&&P.it.length&&!alt)plSpeichern(P); // Plan aus einem Link gleich behalten, wenn der Tag noch frei ist
 if(!SG&&sgl!==2&&P.it.some(x=>x.k==='h'))sonneLaden(); // für „Sonne bis“ bei den Pausen
 const tage=`<div class="fil" id="pltage">${plTage(P.day).map(d=>`<button type="button" data-pl="tag:${d}" aria-pressed="${d===P.day}">${dayName(d).replace(/^./,x=>x.toUpperCase())}${S[d]?' •':''}</button>`).join('')}</div>`;
 if(!P.it.length)return head('Tagesplan',dayName(P.day).replace(/^./,x=>x.toUpperCase()))+tage+plWetter(P.day)+`<p>Lass dir einen Tag vorschlagen und ändere ihn, wie du magst. Die Zeiten rechnet die Karte mit, samt Wegen, Pausen und Rückweg.</p>
 <ul class="rows">${Object.keys(ARTEN).map(k=>`<li><button type="button" class="it" data-pl="vor:${k}"><b>${ARTEN[k][0]}</b><small>${ARTEN[k][1]}</small></button></li>`).join('')}</ul><div class="sec"><h3>Oder selbst zusammenstellen</h3>${plWahl(P)}<p class="m">Du kannst auch auf der Karte eine Piste oder Hütte antippen und dort „In den Tagesplan“ wählen.</p><div class="btns"><button type="button" class="btn" data-pl="ein">Geteilten Plan einfügen</button></div></div>`;
 const o=plRechne(P),H=o.heim,r=H.r,TA=place('tal');W=o.W=o.W||{steps:[],lines:o.lines,P:TA,Q:TA,nr:o.nr};
 const spat=H.err?'':H.t>H.ab+RES||H.d.spaet?`Das wird zu spät: ${H.e?esc(H.e.n)+' schließt um '+lhm(lzeit(H.e)[1])+' Uhr':'Die Pisten sind ab 16:30 Uhr gesperrt'}. Nimm eine Station heraus oder starte früher.`:H.t>H.ab?`Knapp geplant. Besser um ${lhm(H.ab)} Uhr auf den Rückweg machen.`:'';
 const wahl=(k,v,L)=>`<div class="fil">${L.map(([w,t])=>`<button type="button" data-pl="${k}:${w}" aria-pressed="${w===v}">${t}</button>`).join('')}</div>`;
 return head('Tagesplan',`${dayName(P.day).replace(/^./,x=>x.toUpperCase())}, ${lhm(P.t)} bis etwa ${lhm(auf5(o.ende))} Uhr`)+(alt?'<p class="warn">Dieser Plan war für einen vergangenen Tag. Unten kannst du ihn auf einen anderen Tag legen.</p>':fremd?`<div class="warn"><b>Geteilter Plan.</b> Für diesen Tag hast du schon einen eigenen.<div class="btns" style="margin-top:10px"><button type="button" class="btn f" data-pl="nimm">Diesen übernehmen</button><button type="button" class="btn" data-pl="mein">Meinen zeigen</button></div></div>`:'')+tage+plWetter(P.day)+
 `<div class="fact two"><div><b>${o.pisten}</b><small>Abfahrten</small></div><div><b>${num(o.km/1000,1)} km</b><small>auf der Piste</small></div><div><b>${num(Math.round(o.hm/50)*50)} m</b><small>bergab</small></div><div><b>${o.lifte}</b><small>Liftfahrten</small></div></div>
 ${spat?`<p class="warn${/^Das/.test(spat)?' eil':''}">${spat}</p>`:''}
 <ol class="pl"><li><time>${lhm(P.t)}</time><div class="was"><label class="it start"><b>Talstation Kaltenbach</b><small>Start ändern</small><input type="time" id="plt" value="${pad(Math.floor(P.t/60))}:${pad(P.t%60)}" min="07:30" max="14:00"></label></div></li>
 ${o.rows.map(x=>plZeile(P,o,x)).join('')}
 ${H.err?'<li><time></time><div class="was"><small class="ach">Von hier findet die Karte keinen Rückweg.</small></div></li>':`<li class="weg"><time></time><small>${dauer(H.d.t)} Rückweg: ${plUeber(r)}</small></li>${r.z?`<li class="weg"><time></time><small class="ach">Gerade nicht frei: ${r.zu.map(q=>esc(qname(q))).join(', ')}</small></li>`:''}<li><time>${lhm(auf5(o.ende))}</time><div class="was"><div class="it"><b>Zurück im Tal</b><small>Rückweg spätestens um ${lhm(H.ab)} Uhr antreten</small></div></div></li>`}</ol>
 ${plWahl(P)}
 <div class="btns"><button type="button" class="btn f" data-pl="teilen">Plan teilen</button><button type="button" class="btn" data-pl="neu">Neuer Vorschlag</button><button type="button" class="btn" data-pl="loeschen">${plWeg?'Wirklich löschen?':'Löschen'}</button></div>
 <details id="plein"${plEin?' open':''}><summary>Tempo, Andrang und Tag</summary><p class="m">Pisten auf den Wegen dazwischen</p>${wahl('l',P.l,[[1,LV[1]],[2,LV[2]],[3,LV[3]]])}<p class="m">Fahrtempo</p>${wahl('te',P.te,TEN.map((t,i)=>[i,t]))}<p class="m">Anstehen je Lift, mit Einsteigen</p>${wahl('an',P.an,Object.keys(ANW).map(k=>[+k,`${ANW[k]}, ${k} min`]))}
 <label class="hs" style="margin-top:12px">Auf anderen Tag legen<select id="pls">${plTage(P.day).map(d=>`<option value="${d}"${d===P.day?' selected':''}>${dayName(d)}${S[d]&&d!==P.day?' (ersetzt den Plan dort)':''}</option>`).join('')}</select></label></details>
 <p class="src">Alle Zeiten sind geschätzt, je nach Andrang und Können kann es deutlich abweichen. ${isum()?LIFT.l.some(x=>x.s==='open'&&skiId(x.i))?`Gerechnet mit dem Liftstatus von ${stand()}. `:'Heute läuft noch kein Lift, deshalb zählt der letzte bekannte Skitag. ':''}Ob an eurem Tag alles offen ist, seht ihr erst am Morgen. Der Plan liegt nur auf diesem Handy und im Link, den du teilst.</p>`;
}
// Zeile für die Übersicht: heutiger Plan mit der nächsten Station
function plJetzt(){
 const n=viNow(),P=plLes(store.get('plaene',{})[n.day]);if(!P||!P.it.length||n.min>=ABEND)return'';const o=plRechne(P),x=o.rows.find(r=>!r.err&&r.e>n.min);
 return`<button type="button" class="hin" data-pl="heute"><b>${x?`${x.t>n.min?lhm(auf5(x.t))+' Uhr: ':'Jetzt: '}${esc(plName(x.x))}`:'Zurück ins Tal'}</b><small>Tagesplan für heute</small></button>`;
}
async function plTeilen(P){
 const o=plRechne(P),u=location.origin+location.pathname+'#berg/'+encodeURIComponent('d:'+plCode(P)),y=new Date(P.day+'T12:00:00Z');
 const t=[`Unser Skitag am ${WDN[y.getUTCDay()]} ${y.getUTCDate()}.${y.getUTCMonth()+1}.`,`${lhm(P.t)} Talstation Kaltenbach`,...o.rows.map(r=>`${lhm(auf5(r.t))} ${plName(r.x)}${r.x.k==='p'?r.x.n>1?`, ${r.x.n}×`:'':`, ${dauer(r.x.n)}`}`),`${lhm(auf5(o.ende))} zurück im Tal`,'','Auf der Karte ansehen und ändern:'].join('\n');
 if(navigator.share){try{await navigator.share({title:'Skitag',text:t,url:u});return}catch(e){if(e.name==='AbortError')return}}
 try{await navigator.clipboard.writeText(t+'\n'+u);toast('Plan kopiert')}catch{prompt('Link zum Kopieren:',u)}
}
let plArt='rot';
function plDazu(P,w){
 if(P.it.length>=PMAX){toast(`Mehr als ${PMAX} Stationen gehen nicht`);return false}const[k,v]=w.split('.'),x=k==='f'?{k,id:'',n:+v}:{k,id:v,n:k==='h'?45:1};
 if(plAuf!=null&&P.it[plAuf]){P.it.splice(++plAuf,0,x)}else P.it.push(x);return true;
}
function plTipp(c){
 const[w,a,b]=c.split(':');if(w==='heute'){plDay=heute();plAuf=null;return open('d:')}
 if(w==='dazu'){const P=plVon('');plAuf=null;if(plDazu(P,a)){plSpeichern(P);open('d:'+plCode(P));toast(`Im Plan für ${dayName(P.day)}`)}return}
 if(w==='ein'){const q=/d(?::|%3A)(\d{8}-[\w-]+)/i.exec(prompt('Geteilten Link hier einfügen:')||''),P=q&&plLes(q[1]);if(q&&P)open('d:'+plCode(P));else if(q)toast('In diesem Link steckt kein gültiger Plan');return}
 if(w==='tag'){plDay=a;plAuf=null;plWeg=false;sel='d:'+plCode(plVon(''));history.replaceState(null,'',hash());draw(true);$('body').scrollTop=0;if(W)focus(sel);return}
 const P=plVon(split(sel)[1]),i=+a,x=P&&P.it[i];if(!P)return;
 if(w==='auf'){plAuf=plAuf===i?null:i;const B=$('body'),y=B.scrollTop;draw(true);B.scrollTop=y;return}
 if(w==='karte')return open((x.k==='h'?'h:':'p:')+x.id);
 if(w==='teilen')return plTeilen(P);
 if(w==='mein'){plAuf=null;return open('d:'+store.get('plaene',{})[P.day],false,true)}
 if(w==='nimm'){plSet(P);return toast('Übernommen, du kannst ihn jetzt ändern')}
 if(w==='loeschen'){if(!plWeg){plWeg=true;const B=$('body'),y=B.scrollTop;draw(true);B.scrollTop=y;return}P.it=[];plAuf=null;plSet(P);$('body').scrollTop=0;return}
 if(w==='vor'||w==='neu'){if(w==='vor')plArt=a;plAuf=null;const N=vorschlag(plArt,P.day);if(!N.it.length)return toast('Gerade ist zu wenig offen für einen Vorschlag');plSet(N,true);$('body').scrollTop=0;return}
 if(w==='n')x.n=plGr(x.k,x.k==='p'?x.n+ +b:Math.max(15,x.n+15*b));
 if(w==='raus'){P.it.splice(i,1);plAuf=null}
 if(w==='hoch'&&i>0){P.it.splice(i-1,0,P.it.splice(i,1)[0]);plAuf=i-1}
 if(w==='runter'&&i<P.it.length-1){P.it.splice(i+1,0,P.it.splice(i,1)[0]);plAuf=i+1}
 if(w==='l'||w==='an'||w==='te')P[w]=i;
 plSet(P);
}
// Auswahlfelder. true, wenn das Feld zum Planer oder zum Rückweg gehört
function plWechsel(e){
 if(e.id==='za'){if(e.value==='me'&&watch==null)orten();open('z:'+e.value,false,true);return true}
 if(!/^pl[ats]$/.test(e.id))return false;const P=plVon(split(sel)[1]);if(!P)return true;
 if(e.id==='pla'&&e.value&&plDazu(P,e.value))plSet(P,true);
 // Das Uhrzeitfeld bleibt offen, neu gezeichnet wird erst beim Verlassen
 if(e.id==='plt'&&e.value){P.t=Math.max(450,Math.min(840,busMin(e.value)));plSpeichern(P);sel='d:'+plCode(P);history.replaceState(null,'',hash())}
 if(e.id==='pls'&&e.value!==P.day){const S=store.get('plaene',{});delete S[P.day];store.set('plaene',S);const I=store.get('planinfo',{});delete I[P.day];store.set('planinfo',I);P.day=e.value;plSet(P);toast(`Liegt jetzt auf ${dayName(P.day)}`)}
 return true;
}
