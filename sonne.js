/* Gemeinsam für Startseite und Karte: Sonnenstand und Schatten der Berge, gerechnet mit gelaende.json */
// Sonnenstand nach den NOAA-Näherungsformeln (auf rund 0,02° genau), mit Lichtbrechung
function sonnenstand(ms,la=47.27,lo=11.83){
 const r=Math.PI/180,T=(ms/864e5+2440587.5-2451545)/36525,L=(280.46646+T*(36000.76983+T*.0003032))%360,M=(357.52911+T*(35999.05029-.0001537*T))*r,e=.016708634-T*.000042037;
 const C=Math.sin(M)*(1.914602-T*.004817)+Math.sin(2*M)*.019993+Math.sin(3*M)*.000289,O=(125.04-1934.136*T)*r,lam=(L+C-.00569-.00478*Math.sin(O))*r,eps=(23.439291-T*.0130042+.00256*Math.cos(O))*r;
 const dek=Math.asin(Math.sin(eps)*Math.sin(lam)),y=Math.tan(eps/2)**2,l=L*r,zg=4/r*(y*Math.sin(2*l)-2*e*Math.sin(M)+4*e*y*Math.sin(M)*Math.cos(2*l)-.5*y*y*Math.sin(4*l)-1.25*e*e*Math.sin(2*M));
 const H=(((ms/6e4)%1440+zg+4*lo)/4-180)*r,b=la*r,h=Math.asin(Math.sin(b)*Math.sin(dek)+Math.cos(b)*Math.cos(dek)*Math.cos(H));
 const az=Math.atan2(Math.sin(H),Math.cos(H)*Math.sin(b)-Math.tan(dek)*Math.cos(b))+Math.PI,g=h/r;
 return{h:g+(g>-1?1.02/Math.tan((g+10.3/(g+5.11))*r)/60:0),az:az/r%360};
}
// Höhenraster auspacken: Abweichung von der Ebene durch die drei Nachbarn, ein Zeichen je Punkt
function auspacken(q){
 const{nx,ny,d}=q,a=new Float32Array(nx*ny),R=new Int32Array(nx*ny);
 for(let y=0,i=0;y<ny;y++)for(let x=0;x<nx;x++,i++){let c=d.charCodeAt(i);if(c>92)c--;
  R[i]=i?(x&&y?R[i-1]+R[i-nx]-R[i-nx-1]:x?R[i-1]:R[i-nx])+c-80:q.h;a[i]=R[i]*q.q}
 return{...q,d:null,a};
}
const hoehe=(q,x,y)=>{const i=Math.floor(x),j=Math.floor(y);if(i<0||j<0||i>=q.nx-1||j>=q.ny-1)return-1;const f=x-i,g=y-j,k=j*q.nx+i,a=q.a;return(a[k]*(1-f)+a[k+1]*f)*(1-g)+(a[k+q.nx]*(1-f)+a[k+q.nx+1]*f)*g};
// Alle Schritte eines Sonnenstrahls: Versatz im feinen und groben Raster, Höhe des Strahls über dem Start
function strahl(G,s){
 const r=Math.PI/180,sx=Math.sin(s.az*r)/75540,sy=-Math.cos(s.az*r)/111200,t=Math.tan(s.h*r),o=[];
 for(let d=45;d<60000;d+=d<900?40:d*.045){const z=d*t+d*d*.87/12742000;if(z>3050)break;o.push(d*sx/G.f.dx,d*sy/G.f.dy,d*sx/G.g.dx,d*sy/G.g.dy,z)}
 return new Float64Array(o);
}
function frei(G,S,lo,la,h){
 const f=G.f,g=G.g,x=(lo-f.x)/f.dx,y=(f.y-la)/f.dy,X=(lo-g.x)/g.dx,Y=(g.y-la)/g.dy;if(h==null)h=hoehe(f,x,y);if(h<0)return null;h+=4;
 for(let k=0;k<S.length;k+=5){const z=h+S[k+4];if(z>3580)return true;let b=hoehe(f,x+S[k],y+S[k+1]);if(b<0)b=hoehe(g,X+S[k+2],Y+S[k+3]);if(b>z)return false}
 return true;
}
// Mitternacht eines Tages in Österreich als Zeitpunkt, auch bei Sommerzeit
const wienF=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Vienna',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
const tagMs=d=>{const g=Date.parse(d+'T00:00:00Z'),s=wienF.format(new Date(g));return 2*g-Date.parse(s.slice(0,10)+'T'+s.slice(11,16)+':00Z')};
// Bis wann hat ein Ort ab Mittag durchgehend Sonne? Minuten ab Mitternacht, 0 = mittags im Schatten. Lücken bis 10 Minuten zählen nicht
function sonneBis(G,p,day){
 const b=tagMs(day);let bis=0;
 for(let m=720;m<=1200;m+=10){const s=sonnenstand(b+m*6e4);if(s.h>.3&&frei(G,strahl(G,s),p[0],p[1]))bis=m;else if(!bis||m-bis>10)break}
 return bis;
}
