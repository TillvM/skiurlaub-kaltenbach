/* Schnee- und Regenradar: Kurzfristvorhersage der GeoSphere Austria (1 km, alle 15 Minuten, rund 3 Stunden voraus).
   Die Startseite fragt nur zwei Punkte ab, die Karte holt das ganze Bild als NetCDF, das ist 20-mal kleiner als Text */
const RQ='https://dataset.api.hub.geosphere.at/v1/',RD='/forecast/nowcast-v1-15min-1km?parameters=rr,pt';
const RPKT='timeseries'+RD+'&lat_lon=47.2515,11.807&lat_lon=47.2868,11.8767&output_format=geojson',RBILD='grid'+RD+'&bbox=46.97,11.35,47.60,12.38&output_format=netcdf';
// Niederschlagsart nach WMO: r Regen, s Schnee, m Schneeregen, g gefrierender Regen, h Graupel und Hagel. 255 heißt trocken
const rArt=(pt,rr)=>!(rr>0)||pt===255?'':({1:'r',2:'r',11:'r',3:'g',12:'g',5:'s',6:'s',4:'m',7:'m',8:'h',9:'h',10:'h'})[pt]||'m';
const RN={r:'Regen',s:'Schnee',m:'Schneeregen',g:'Gefrierender Regen',h:'Graupel'};
// mm je Stunde in Worten, bei Schnee gelten kleinere Mengen
const rStark=(k,v)=>!k?'Trocken':`${v<(k==='r'?2.5:1)?'leichter ':v<(k==='r'?10:5)?'':'starker '}${RN[k]}`.replace(/^./,x=>x.toUpperCase()).replace('er Gefr','er gefr');
const rUhr=ts=>new Intl.DateTimeFormat('de-AT',{timeZone:'Europe/Vienna',hour:'numeric',minute:'2-digit'}).format(ts).replace(/^0/,'');
/* Ein Ort in einem Satz. S: [{t Ende des Viertelstundenwerts, v mm/h, k Art}]. nass: in den nächsten Stunden fällt etwas */
function rSatz(S,jetzt){
 const L=S.filter(x=>x.t>jetzt);if(L.length<2)return null;const V=9e5,ende=L[L.length-1].t,haupt=A=>{const n={};A.forEach(x=>n[x.k]=(n[x.k]||0)+1);return Object.keys(n).sort((a,b)=>n[b]-n[a])[0]};
 const a=L.findIndex(x=>x.k);if(a<0)return{nass:false,s:`Trocken bis mindestens ${rUhr(ende)} Uhr`};
 let b=a;while(b<L.length&&(L[b].k||(L[b+1]&&L[b+1].k)))b++; // eine trockene Viertelstunde zählt nicht als Pause
 const n=RN[haupt(L.slice(a,b).filter(x=>x.k))],bis=b<L.length?` bis etwa ${rUhr(L[b-1].t)} Uhr`:'';
 return{nass:true,s:a===0?bis?n+bis:`${n}, mindestens bis ${rUhr(ende)} Uhr`:`${n} ab etwa ${rUhr(L[a].t-V)} Uhr${bis}`};
}
async function radarPunkte(hole){
 const j=await hole(RQ+RPKT,15000),T=j.timestamps.map(t=>Date.parse(t)),f=q=>{const p=q.properties.parameters;return T.map((t,i)=>({t,v:(p.rr.data[i]||0)*4,k:rArt(p.pt.data[i],p.rr.data[i])}))};
 if(j.features.length<2||T.some(isNaN))throw 0;const[b,t]=j.features.slice().sort((x,y)=>x.geometry.coordinates[0]-y.geometry.coordinates[0]); // Der Berg liegt westlich vom Tal
 return{t:Date.now(),berg:f(b),tal:f(t)};
}

/* ---------- Ab hier nur für die Karte ---------- */
let RA=null,rl=0,rErr=false,RI=null,rSpiel=0,raM=null,raK='';
const RF={r:[26,143,76],s:[43,107,224],m:[201,64,155],g:[201,64,155],h:[201,64,155]};
const ROT=[['Berg',[11.807,47.2515]],['Hochfügen',[11.7768,47.2722]],['Kaltenbach',[11.8767,47.2868]]];
const leser=()=>window.hdf5?Promise.resolve():new Promise((ok,nein)=>{const s=document.createElement('script');s.src='lib/jsfive.min.js';s.onload=ok;s.onerror=()=>{s.remove();nein()};document.head.append(s)});
function radarLesen(b){
 const f=new hdf5.File(b,'radar.nc'),w=k=>f.get(k).value,lat=w('lat'),lon=w('lon'),[h,br]=f.get('lat').shape,rr=w('rr'),pt=w('pt');
 const m=/^minutes since (\d{4}-\d\d-\d\d) (\d\d:\d\d)/.exec(f.get('time').attrs.units);if(!m||rr.length!==pt.length||rr.length%(h*br))throw 0;
 const t0=Date.parse(`${m[1]}T${m[2]}:00Z`),T=Array.from(w('time'),x=>t0+Number(x)*6e4),e=(j,i)=>[lon[j*br+i],lat[j*br+i]];
 // Ecken um eine halbe Zelle nach außen, Reihenfolge wie MapLibre sie will: links oben, rechts oben, rechts unten, links unten
 const A=e(0,0),B=e(0,br-1),C=e(h-1,0),G=e(h-1,br-1),u=.5/(br-1),v=.5/(h-1),p=(x,y)=>[0,1].map(k=>(A[k]*(1-x)+B[k]*x)*(1-y)+(C[k]*(1-x)+G[k]*x)*y);
 const ort=ROT.map(([,q])=>{let n=0,d=1e9;for(let i=0;i<lat.length;i++){const a=(lon[i]-q[0])*.68,c=lat[i]-q[1],s=a*a+c*c;if(s<d){d=s;n=i}}return n});
 const R={t:Date.now(),T,w:br,h,rr,pt,eck:[p(-u,1+v),p(1+u,1+v),p(1+u,-v),p(-u,-v)],bild:{}};
 R.ort=ort.map(n=>T.map((t,i)=>{const x=i*h*br+n,r=rr[x]/100;return{t,v:Math.max(0,r)*4,k:rArt(pt[x],r)}}));return R;
}
async function loadRadar(){
 if(rl)return;rl=1;rErr=false;
 try{const c=new AbortController(),t=setTimeout(()=>c.abort(),25000);try{const[r]=await Promise.all([fetch(RQ+RBILD,{signal:c.signal}),leser()]);if(!r.ok)throw 0;RA=radarLesen(await r.arrayBuffer())}finally{clearTimeout(t)}raK=''}catch{rErr=true}
 rl=0;if(sel==='ra:')draw(true);
}
const raL=()=>RA?RA.T.map((t,i)=>i).filter(i=>RA.T[i]>Date.now()):[];
// Ein Zeitschritt als Bild: Menge weich zwischen den Zellen, Art von der nächsten nassen Zelle
function radarBild(i){
 if(RA.bild[i])return RA.bild[i];
 const K=5,{w,h,rr,pt}=RA,o=i*w*h,c=document.createElement('canvas'),W=c.width=w*K,Hh=c.height=h*K,x=c.getContext('2d'),I=x.createImageData(W,Hh),p=I.data;
 const v=(a,b)=>{const n=o+b*w+a;return pt[n]===255||!(rr[n]>0)?0:rr[n]*.04};
 for(let y=0,q=0;y<Hh;y++){const gy=Math.min(h-1,Math.max(0,h-1-((y+.5)/K-.5))),b=Math.min(h-2,Math.floor(gy)),fy=gy-b;
  for(let z=0;z<W;z++,q+=4){const gx=Math.min(w-1,Math.max(0,(z+.5)/K-.5)),a=Math.min(w-2,Math.floor(gx)),fx=gx-a;
   let s=0,g=0,n=-1;for(const[da,db,ge]of[[0,0,(1-fx)*(1-fy)],[1,0,fx*(1-fy)],[0,1,(1-fx)*fy],[1,1,fx*fy]]){const m=v(a+da,b+db);s+=m*ge;if(m&&ge>g){g=ge;n=o+(b+db)*w+a+da}}
   if(n<0||s<.05)continue;const k=rArt(pt[n],rr[n]),F=RF[k]||RF.m,l=Math.min(1,Math.log2(1+s)/3),rand=Math.min(1,Math.min(z,y,W-1-z,Hh-1-y)/20);
   for(let e=0;e<3;e++)p[q+e]=F[e]*(1-.55*l);p[q+3]=255*rand*Math.min(1,s/.25)*(.38+.47*l);
  }}
 x.putImageData(I,0,0);return RA.bild[i]=c.toDataURL();
}
/* Kartenmodus: weiter hinaus als sonst, von oben, ohne die übrigen Symbole. Beim Schließen wieder zurück */
function radarModus(){
 if(!map||!map.getLayer('ra'))return;const an=sel==='ra:';
 if(an&&!raM){raM={center:map.getCenter(),zoom:map.getZoom(),pitch:map.getPitch(),bearing:map.getBearing()};map.stop();map.setMaxBounds([[11.05,46.85],[12.65,47.72]]);map.setMinZoom(7.5);document.body.classList.add('radar');vis()}
 if(!an&&raM){const c=raM;raM=null;radarStop();map.stop();go(c,true);map.setMinZoom(10);map.setMaxBounds([[11.5,47.08],[12.12,47.48]]);document.body.classList.remove('radar');vis()}
 const L=raL(),k=an&&L.length?RA.t+'/'+raI():'';if(k===raK)return;raK=k;
 if(k)map.getSource('ra').updateImage({url:radarBild(raI()),coordinates:RA.eck});map.setLayoutProperty('ra','visibility',k?'visible':'none');
}
const raI=()=>{const L=raL();return L.includes(RI)?RI:L[0]};
const radarFit=()=>({...fit([[11.6,47.06],[12.14,47.5]],0),bearing:0});
function radarStop(){clearInterval(rSpiel);rSpiel=0}
function radarZu(i){RI=i;const b=$('raw');if(!b)return;b.innerHTML=raWerte();$('rat').textContent=rUhr(RA.T[i])+' Uhr';const s=$('ras');s.value=i;s.setAttribute('aria-valuetext',rUhr(RA.T[i])+' Uhr');last=vRadar();radarModus()}
function radarSpiel(){
 if(rSpiel){radarStop();return draw(true)}
 rSpiel=setInterval(()=>{const L=raL();if(sel!=='ra:'||document.hidden||!L.length){radarStop();return}const n=L.indexOf(raI())+1;radarZu(L[n%L.length])},750);draw(true);
}
const RAB=['var(--rr)','var(--rs)','var(--rm)'],raF=k=>k==='r'?RAB[0]:k==='s'?RAB[1]:RAB[2];
function raWerte(){
 const L=raL(),i=raI();
 return ROT.map(([n],o)=>{const S=RA.ort[o],x=S[i],z=rSatz(S,Date.now());
  return`<li><div><b>${n}</b><span>${rStark(x.k,x.v)}</span></div><div class="rab" aria-hidden="true">${L.map(a=>`<i${a===i?' class="n"':''}>${S[a].k?`<u style="height:${Math.round(25+75*Math.min(1,Math.log2(1+S[a].v)/3))}%;background:${raF(S[a].k)}"></u>`:''}</i>`).join('')}</div><small>${z?z.s:''}</small></li>`}).join('');
}
function vRadar(){
 if(!rl&&!rErr&&(!RA||Date.now()-RA.t>8*6e4))setTimeout(loadRadar);
 const L=raL(),K=head('Schnee- und Regenradar',L.length?'Die nächsten Stunden, alle 15 Minuten':'');
 if(!L.length)return K+(rErr?'<p class="warn">Die Radardaten sind gerade nicht abrufbar.</p><div class="btns"><button type="button" class="btn" data-a="radarneu">Nochmal versuchen</button></div>':'<p class="m">Lade Radar …</p>');
 const i=raI(),u=rUhr(RA.T[i])+' Uhr';
 return K+`<div class="sun ra"><p><button type="button" class="rap" data-a="radarspiel" aria-label="${rSpiel?'Anhalten':'Abspielen'}"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${rSpiel?'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z':'M8 5l11 7-11 7z'}"/></svg></button><b id="rat">${u}</b></p>
 <input type="range" id="ras" min="${L[0]}" max="${L[L.length-1]}" step="1" value="${i}" aria-label="Uhrzeit" aria-valuetext="${u}"><div class="sunr"><span>${rUhr(RA.T[L[0]])}</span><span>${rUhr(RA.T[L[L.length-1]])}</span></div></div>
 <div class="ral"><span><i style="background:${RAB[0]}"></i>Regen</span><span><i style="background:${RAB[1]}"></i>Schnee</span><span><i style="background:${RAB[2]}"></i>Schneeregen, Graupel, Eis</span></div>
 <ul class="rao" id="raw">${raWerte()}</ul>
 <p class="src">Kurzfristvorhersage der <a href="https://data.hub.geosphere.at/dataset/nowcast-v1-15min-1km" target="_blank" rel="noopener">GeoSphere Austria</a> (CC BY 4.0), auf 1 km genau. Sie rechnet das aktuelle Wetter weiter und wird mit jeder Stunde unsicherer. Je dunkler die Farbe, desto stärker. Einzelne Schauer können am Berg trotzdem anders ausfallen.</p>`;
}
