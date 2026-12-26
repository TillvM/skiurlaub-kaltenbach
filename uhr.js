/* Zeit stoppen: Aus Start und Stopp lernt der Tagesplaner das eigene Tempo, das Anstehen und die Fahrzeit der Lifte.
   Es zählen nur Uhrzeiten, deshalb darf das Handy dazwischen gesperrt sein. Alles bleibt auf diesem Gerät */
'use strict';
let uM=null,uRes=null,uResT=0,uWeg=false; // uM gemerkte Auswertung, uRes gerade gespeicherte Messung, uResT wann
const uMess=()=>store.get('mess',[]);
const uZeit=s=>{s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s/60)%60;return(h?h+':'+pad(m):m)+':'+pad(s%60)};
const uDau=s=>uZeit(s)+(s>=3600?' h':' min');
const uUm=t=>viParts.format(new Date(t)).slice(11,16);
const uName=m=>m.k==='p'?plName({k:'p',id:m.id}):byId[m.id].n;
// Normale Fahrzeit einer Piste in Sekunden: [gleitend, flach geschoben]
const uNorm=id=>{let a=0,b=0;for(const e of abfahrt(pidx(id)).way)e.m?b+=secs(e):a+=secs(e);return[a,b]};
const uGut=m=>m.k==='p'?!!(byId[m.id]&&byId[m.id].r&&abfahrt(pidx(m.id))):!!(byId[m.id]&&byId[m.id].v);
// Eigene Werte: te Tempo in Prozent von normal, an Minuten Anstehen je Lift, z Fahrzeit je Lift in Sekunden. 0 = nichts gemessen
function mein(){
 if(uM)return uM;const L=uMess().filter(uGut),P=L.filter(m=>m.k==='p'),F=L.filter(m=>m.k==='l'),o={te:0,an:0,z:{},np:P.length,nl:F.length};
 if(P.length){let a=0,s=0;for(const m of P){const[x,y]=uNorm(m.id);a+=x;s+=Math.max(x/4,m.s-y)}o.te=Math.max(40,Math.min(250,Math.round(a/s*100)))}
 if(F.length){o.an=Math.max(1,Math.min(20,Math.round(F.reduce((a,m)=>a+m.q,0)/F.length/60)));for(const m of F){const G=F.filter(x=>x.id===m.id);o.z[m.id]=G.reduce((a,x)=>a+x.r,0)/G.length}}
 return uM=o;
}
const liftS=p=>mein().z[D.lifte[p].i]||D.netz.z[p];
const uKmh=te=>Math.round(4.5*te/100*3.6);
// Nach jeder Änderung: alles neu rechnen. Gespeicherte Pläne bekommen die Werte, außer jemand hat bewusst etwas anderes gewählt
function uNeu(L){
 const v=mein();store.set('mess',L.slice(-60));uM=null;wegM.clear();PC={k:''};wKey='';const n=mein(),S=store.get('plaene',{});
 for(const d in S){const P=d>=heute()&&plLes(S[d]);if(!P)continue;
  if(P.te>=10||(!v.te&&n.te))P.te=n.te||1;if(P.am||(!v.an&&n.an)){P.an=n.an||ANS;P.am=!!n.an}
  S[d]=plCode(P);store.set('plaene',S);plInfo(P)}
}
// Stimmt da etwas nicht? Dann erst nachfragen
function uPruef(m){
 if(m.k==='p'){const[a,b]=uNorm(m.id),v=abfahrt(pidx(m.id)).km/m.s*3.6;
  return m.s<15||v>65?`Das wären im Schnitt ${num(Math.min(999,v))} km/h. Vielleicht zu früh gestoppt?`:m.s>(a+b)*4?`Gerechnet waren etwa ${uZeit(a+b)} min. Vielleicht zu spät gestoppt oder mit langer Pause?`:''}
 const n=D.netz.z[pidl(m.id)];return m.r<n*.5||m.r>n*2.5?`Für die Fahrt waren etwa ${uZeit(n)} min gerechnet. Vielleicht zu früh oder zu spät gedrückt?`:m.q>3600?'Über eine Stunde Anstehen, stimmt das?':'';
}
const pidl=id=>D.lifte.findIndex(l=>l.i===id);
const uLauf=()=>{const U=store.get('uhr',null);return U&&uGut(U)?U:null};
// Hinweis auf allen anderen Seiten der Karte, solange die Uhr läuft
const uhrZeile=()=>{const U=uLauf();return U?`<button type="button" class="hin" data-o="u:"><b>${U.e?'Messung prüfen':'Stoppuhr läuft'}: ${esc(uName(U))}</b><small>Seit ${uUm(U.t0)} Uhr, antippen zum ${U.e?'Ansehen':'Stoppen'}</small></button>`:''};
function uTick(){const e=$('uz');if(e)e.textContent=uZeit((Date.now()-e.dataset.t)/1000)}
setInterval(uTick,1000);
const uErg=m=>m.k==='p'?`${uDau(m.s)}, im Schnitt ${num(abfahrt(pidx(m.id)).km/m.s*3.6)} km/h`:`${uDau(m.q)} angestanden, ${uDau(m.r)} gefahren`;
function vUhr(id){
 const U=uLauf(),knopf=(u,t,f)=>`<button type="button" class="btn${f?' f dick':''}" data-u="${u}">${t}</button>`;
 if(U&&U.e){const m=uMach(U);return head('Zeit stoppen',esc(uName(U)))+`<div class="sum"><p><b>${uDau(m.k==='p'?m.s:m.q+m.r)}</b></p><p class="m">${uErg(m)}</p></div><p class="warn">${uPruef(m)}</p><div class="btns">${knopf('nein','Verwerfen')}${knopf('ja','Trotzdem übernehmen')}</div>`}
 if(U){setTimeout(uTick);const p=U.k==='p',r=p&&abfahrt(pidx(U.id)),l=!p&&byId[U.id];
  return head('Zeit stoppen',esc(uName(U)))+`<div><p class="uhr" id="uz" data-t="${U.t1||U.t0}" role="timer"></p><p class="m">${p?`Los um ${uUm(U.t0)} Uhr`:U.t1?`Eingestiegen um ${uUm(U.t1)} Uhr`:`Angestellt um ${uUm(U.t0)} Uhr`}</p></div>
  ${p?knopf('stopp','Unten, stopp',1):U.t1?knopf('stopp','Oben, stopp',1):knopf('drin','Eingestiegen',1)}
  <p>${p?`Stopp am Ende der Piste auf ${num(r.Z.h)} m.`:U.t1?`Stopp an der Bergstation auf ${num(l.m)} m.`:'Tippe, sobald ihr im Lift sitzt.'} Du kannst das Handy sperren und einstecken, gezählt wird nur die Uhrzeit.</p><div class="btns">${knopf('weg','Abbrechen')}</div>`}
 const M=mein(),L=uMess().filter(uGut),n=viNow(),PT=plLes(store.get('plaene',{})[n.day]),R=!id&&uRes&&Date.now()-uResT<6e5&&L.find(m=>m.d===uRes)||null;
 let a=/^[pl]\d+$/.test(id)&&uGut({k:id[0],id:id.slice(1)})?id:'';
 // Vorschläge: was neben mir liegt und was im Plan als Nächstes kommt
 const V=new Set();if(me){const N=bei(me.p,200);N.p.forEach(q=>V.add('p'+q.x.i));N.l.forEach(q=>V.add('l'+q.x.i))}
 if(PT&&n.min<ABEND){const x=plRechne(PT).rows.find(r=>!r.err&&r.e>n.min&&r.x.k==='p');if(x)V.add('p'+x.x.id)}
 const G=Object.keys(AREA),op=(v,t)=>`<option value="${v}"${v===a?' selected':''}>${esc(t)}</option>`,X=a&&{k:a[0],id:a.slice(1)},run=X&&X.k==='p'&&abfahrt(pidx(X.id));
 const erg=R?`<div class="sum"><p><b>${esc(uName(R))}</b></p><p>${uErg(R)}</p><p class="m">${R.k==='p'?`Mit normalem Tempo wären es ${uZeit(uNorm(R.id).reduce((x,y)=>x+y))} min.`:`Hinterlegt waren ${uZeit(D.netz.z[pidl(R.id)])} min Fahrt.`} Der Tagesplan rechnet jetzt mit euren Werten.</p></div>
  <div class="btns">${PT&&PT.it.length&&n.min<ABEND?knopf('hier','Plan ab hier neu rechnen'):''}<button type="button" class="btn" data-u="del:${R.d}">Messung verwerfen</button></div>`:'';
 return head('Zeit stoppen','Damit der Tagesplan mit eurem Tempo rechnet')+erg+
 `<div class="sec">${R?'<h3>Nächste Messung</h3>':''}${V.size?`<div class="fil">${[...V].filter(v=>uGut({k:v[0],id:v.slice(1)})).map(v=>`<button type="button" data-u="wahl:${v}" aria-pressed="${v===a}">${esc(v[0]==='p'?'Piste '+byId[v.slice(1)].r:byId[v.slice(1)].n)}</button>`).join('')}</div>`:''}
 <label class="hs">Was stoppt ihr?<select id="ua"><option value=""${a?'':' selected'}>Piste oder Lift wählen</option>${G.map(g=>`<optgroup label="Pisten ${AREA[g]}">${D.pisten.map((r,i)=>r.i&&r.g===g&&abfahrt(i)?op('p'+r.i,`${r.r} ${r.n||''}`):'').join('')}</optgroup>`).join('')}${G.map(g=>`<optgroup label="Lifte ${AREA[g]}">${D.lifte.filter(l=>l.g===g&&l.v).sort((x,y)=>x.n.localeCompare(y.n,'de')).map(l=>op('l'+l.i,l.n)).join('')}</optgroup>`).join('')}</select></label>
 ${run?`<p>Start ganz oben auf ${num(run.A.h)} m, Stopp ganz unten auf ${num(run.Z.h)} m, ${num(run.km/1000,1)} km. Kurze Stopps gehören dazu, eine Einkehr nicht.</p>`:X?'<p>Tippe auf Start, wenn ihr euch anstellt, dann beim Einsteigen und oben noch einmal.</p>':''}
 ${X?knopf('start:'+a,X.k==='p'?'Start, wir fahren los':'Start, wir stellen uns an',1):''}</div>
 ${L.length?`<div class="sec"><h3>Eure Werte</h3><div class="fact two">${M.te?`<div><b>${uKmh(M.te)} km/h</b><small>auf roten Pisten, aus ${M.np} ${M.np>1?'Abfahrten':'Abfahrt'}</small></div>`:''}${M.an?`<div><b>${M.an} min</b><small>Anstehen je Lift, aus ${M.nl} ${M.nl>1?'Fahrten':'Fahrt'}</small></div>`:''}</div>${L.length<3?'<p class="m">Mit drei oder mehr Messungen werden die Werte verlässlicher.</p>':''}
 <ul class="rows">${[...L].reverse().map(m=>row((m.k==='p'?'p:':'l:')+m.id,esc(uName(m)),`${dayName(viParts.format(new Date(m.d)).slice(0,10)).replace(/^./,x=>x.toUpperCase())}, ${uUm(m.d)} Uhr · ${uErg(m)}`,`<button type="button" class="btn" data-u="del:${m.d}" aria-label="Messung ${esc(uName(m))} löschen">Löschen</button>`)).join('')}</ul><div class="btns">${knopf('alle',uWeg?'Wirklich alle löschen?':'Alle löschen')}</div></div>`:''}
 <p class="src">Die Messungen bleiben auf diesem Handy. In einem geteilten Plan stehen nur euer Tempo und das Anstehen als Zahl.</p>`;
}
const uMach=U=>U.k==='p'?{k:'p',id:U.id,d:U.t0,s:(U.e-U.t0)/1000}:{k:'l',id:U.id,d:U.t0,q:(U.t1-U.t0)/1000,r:(U.e-U.t1)/1000};
function uhrTipp(c){
 const[w,a]=c.split(':'),U=uLauf(),zeig=(s,o)=>{open('u:'+(s||''),true,true);if(!o)$('body').scrollTop=0},sicher=()=>{const m=uMach(U);store.set('uhr',null);uNeu([...uMess(),m]);uRes=m.d;uResT=Date.now();zeig()};
 if(w!=='alle')uWeg=false;
 if(w==='wahl')return zeig(a);
 if(w==='start'){uRes=null;store.set('uhr',{k:a[0],id:a.slice(1),t0:Date.now()});return zeig()}
 if(w==='drin'&&U){U.t1=Date.now();store.set('uhr',U);return zeig()}
 if(w==='stopp'&&U){U.e=Date.now();if(!uPruef(uMach(U)))return sicher();store.set('uhr',U);return zeig()}
 if(w==='ja'&&U)return sicher();
 if(w==='nein'||w==='weg'){store.set('uhr',null);return zeig(U?U.k+U.id:'')}
 if(w==='del'){uNeu(uMess().filter(m=>m.d!==+a));if(uRes===+a)uRes=null;return zeig('',1)}
 if(w==='alle'){if(!uWeg){uWeg=true;const B=$('body'),y=B.scrollTop;draw(true);B.scrollTop=y;return}uWeg=false;uRes=null;uNeu([]);return zeig()}
 if(w==='hier'){const m=uMess().find(x=>x.d===uRes);if(m)plVonHier(m)}
}
