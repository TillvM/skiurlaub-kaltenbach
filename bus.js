/* Skibusfahrplan 2026/27 der Bergbahn (PDF), übertragen am 26.12.2026.
   r = Abfahrten ab Talstation, x = nur bei offener Skiroute Aschau */
const BUSPDF='https://www.hochzillertal.com/fileadmin/Buspl%C3%A4ne/Skibusfahrplan26_27.pdf';
const HALF=['14:00','14:30','15:00','15:30','16:00','16:30','17:00','17:30','18:00'];
const BUS=[
 {l:'1',n:'Stumm',a:'2026-12-19',b:'2027-04-04',r:HALF,h:[
  ['Dengg-Zöttlbauer','','8:32','','','','9:50','','11:10'],['Natur Resort Rissbacher','8:00','8:33','','9:20','','9:51','10:20','11:11'],['Bachererbrunnen','8:01','8:34','','9:21','','9:52','10:21','11:12'],['Feuerwehrhaus','8:03','8:36','','9:23','','9:54','10:23','11:14'],['Musikpavillon','8:05','8:38','','9:25','','9:56','10:25','11:16'],['Gasthof Märzenklamm','8:07','','9:00','','9:27','9:58','10:27','11:18'],['Laimböck','8:10','','9:03','','9:30','','',''],['Kashütte, Ortsteil März','8:12','','9:05','','9:32','10:00','10:29','11:20'],['Dr. Glaser','8:14','','9:07','','9:34','10:02','10:31','11:22'],['Talstation','8:19','8:44','9:12','9:31','9:39','10:07','10:36','11:27']]},
 {l:'2',n:'Ried',a:'2026-12-19',b:'2027-04-04',r:HALF,h:[
  ['Hotel Alpina','8:13','8:42','9:18','9:58','10:30','11:30'],['Hotel Platzlhof','8:15','8:45','9:20','10:00','10:32','11:32'],['Hotel Magdalena','8:17','8:47','9:22','10:02','10:34','11:34'],['Hotel Almhof Lackner','8:18','8:48','9:23','10:03','10:35','11:35'],['Mari Pop Hotel','8:19','8:49','9:24','10:04','10:36','11:36'],['Gemeindeamt','8:20','8:50','9:25','10:05','10:37','11:37'],['Zillertalerhof','8:21','8:51','9:26','10:06','10:38','11:38'],['Aparthotel hin & weg','8:22','8:52','9:27','10:07','10:39','11:39'],['Talstation','8:25','8:55','9:30','10:10','10:42','11:42']]},
 {l:'3',n:'Kaltenbach',a:'2026-12-19',b:'2027-04-04',r:HALF,h:[
  ['Hotel Wiesenhof','8:00','8:30','9:05','9:40','10:15','11:50'],['Komerhof','8:00','8:30','9:05','9:40','10:15','11:50'],['Kreuzung Neubauweg','8:01','8:31','9:06','9:41','10:16','11:51'],['Gästehaus Kupfner','8:02','8:32','9:07','9:42','10:17','11:52'],['Campingplatz','8:04','8:34','9:09','9:44','10:19','11:54'],['Talstation','8:06','8:36','9:11','9:47','10:21','11:57']]},
 {l:'4',n:'Aschau',a:'2026-12-19',b:'2027-04-04',r:HALF,x:['13:50','14:20','14:50','15:20','15:50','16:20','16:50','17:20','17:50']},
 {l:'5',n:'Uderns, Fügen, Strass',a:'2026-12-20',b:'2027-04-02',sa:1,r:['13:45','14:45','15:15','15:45','16:15','16:45','17:45']}];
// Linie 4 vom Ende der Skiroute Aschau zur Talstation, nur bei offener Skiroute (laut Bergbahn voraussichtlich 26.12. bis 7.3.):
// [Abfahrt, Ankunft] in Minuten, ab 11:30 Uhr jede Viertelstunde bis 18:15 Uhr
const SKIR=[[498,506],[531,540],[569,578],[590,599],[600,610],[615,625],[626,635],[630,640],[645,655],[660,670],[675,685],[686,695],...Array.from({length:28},(_,i)=>690+15*i).map(t=>[t,t+(t<840?10:t%30?15:20)])];
const skirBus=m=>SKIR.find(x=>x[0]>=m)||null;
/* Zillertalbahn und Linienbus 8330, Fahrplan der Zillertaler Verkehrsbetriebe vom 13.12.2026 bis 11.12.2027,
   übertragen am 26.12.2026. Ohne Dampfzug. Die Haltestelle Ried ist ein Bedarfshalt.
   f = nur Freitag und Samstag, wenn Werktag */
const halbe=(a,b,m)=>{const o=[];for(let h=a;h<=b;h++)for(const x of m)o.push(h+':'+x);return o};
const ZUG={a:'2026-12-13',b:'2027-12-11',
 hin:['6:50','7:14','8:12','8:31',...halbe(9,19,['01','31']),'20:27'],
 zur:['6:08','6:32','6:57','7:55','8:41',...halbe(9,18,['11','41']),'19:34','20:11'],
 spaet:[{t:'19:53'},{t:'23:08',f:1}]};
const busMin=t=>{const[a,b]=t.split(':');return+a*60+ +b};
const busTag=d=>new Date(d+'T12:00:00Z').getUTCDay();
const busPlus=d=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+1);return x.toISOString().slice(0,10)};
// Warum eine Linie an einem Tag nicht fährt, sonst leer
const busNicht=(b,d)=>d<b.a||d>b.b?'nicht nach diesem Fahrplan':b.sa&&busTag(d)===6?'samstags nicht':'';
// Selbst gewählte Haltestelle, zum Beispiel "2|Gemeindeamt": steht nur auf diesem Gerät
function busHalt(s){const[l,n]=String(s||'').split('|'),b=BUS.find(b=>b.l===l&&b.h);if(!b)return null;const h=b.h.slice(0,-1).find(z=>z[0]===n);return h?{b,n,z:h}:null}
// Fahrten von der Haltestelle zur Talstation: Abfahrt t, Ankunft an
const busHin=H=>H.z.slice(1).map((t,i)=>({t,an:H.b.h[H.b.h.length-1][i+1]})).filter(x=>x.t);
const busAb=(t,min)=>{const d=busMin(t)-min;return d<60?d?`in ${d} min`:'jetzt':''};
// Nächste Fahrt aus einer Liste: h Uhrzeit, t Zusatz, w spätere Fahrten, m erste Fahrt morgen
function busNaechste(L,b,n){
 const z=busNicht(b,n.day),m=busNicht(b,busPlus(n.day))?'':L[0];if(z)return{t:'heute '+z,w:[],m};
 const a=L.filter(t=>busMin(t)>=n.min);return a.length?{h:a[0],t:busAb(a[0],n.min),w:a.slice(1),m}:{t:'heute keiner mehr',w:[],m};
}
// Ried hat auch eine Bahn- und Linienbus-Haltestelle: nächste Fahrt dorthin, wenn kein Skibus mehr fährt
const zugZur=n=>{const L=[...ZUG.zur.map(t=>({t})),...ZUG.spaet.filter(x=>!x.f).map(x=>({t:x.t,bus:1}))].sort((a,b)=>busMin(a.t)-busMin(b.t));return n.day<ZUG.a||n.day>ZUG.b?[]:L.filter(x=>busMin(x.t)>=n.min)};
// Auswahlliste der Haltestellen aller Linien mit Morgenfahrplan
const busWahl=c=>{const q=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;');return'<option value="">Bitte wählen</option>'+BUS.filter(b=>b.h).map(b=>`<optgroup label="Linie ${b.l}, ${b.n}">${b.h.slice(0,-1).map(z=>`<option value="${b.l}|${q(z[0])}"${c===b.l+'|'+z[0]?' selected':''}>${q(z[0])}</option>`).join('')}</optgroup>`).join('')};
