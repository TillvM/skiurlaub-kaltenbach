/* Gemeinsam für Startseite und Karte: Feiertage, Öffnungszeiten und der Hinweis zum Einkaufen */
const wTag=d=>new Date(d+'T12:00:00Z').getUTCDay();
const tagPlus=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
// Gesetzliche Feiertage in Österreich mit Namen, die beweglichen hängen am Ostersonntag
const FTAGE={'01-01':'Neujahr','01-06':'Dreikönig','05-01':'Staatsfeiertag','08-15':'Mariä Himmelfahrt','10-26':'Nationalfeiertag','11-01':'Allerheiligen','12-08':'Mariä Empfängnis','12-25':'Christtag','12-26':'Stefanitag'};
function feiertag(d){
 if(FTAGE[d.slice(5)])return FTAGE[d.slice(5)];
 const y=+d.slice(0,4),a=y%19,b=y/100|0,c=y%100,h=(19*a+b-(b>>2)-((b-((b+8)/25|0)+1)/3|0)+15)%30,l=(32+2*(b%4)+2*(c>>2)-h-c%4)%7,m=(a+11*h+22*l)/451|0,q=h+l-7*m+114;
 const o=Date.UTC(y,(q/31|0)-1,q%31+1,12);return{1:'Ostermontag',39:'Christi Himmelfahrt',50:'Pfingstmontag',60:'Fronleichnam'}[Math.round((Date.parse(d+'T12:00:00Z')-o)/864e5)]||'';
}
// Heiligabend und Silvester sind keine Feiertage, aber fast alles schließt früher
const kurzTag=d=>({'12-24':'Heiligabend','12-31':'Silvester'})[d.slice(5)]||'';
// Am 8. Dezember dürfen Geschäfte öffnen, sonst sind sie an Sonn- und Feiertagen zu
const ladenZu=d=>d.slice(5)==='12-08'?'':feiertag(d)||(wTag(d)===0?'Sonntag':'');
const ozWT=['So','Mo','Di','Mi','Do','Fr','Sa'],ozUhr=m=>`${m/60|0}${m%60?':'+String(m%60).padStart(2,'0'):''}`;

/* Zeiten eines Hauses in karte-daten.json: oz [["12345",von,bis],…] mit 0 = Sonntag und Minuten ab Mitternacht, bis fehlt = Schluss unbekannt.
   fe: 'z' feiertags zu, 'a' feiertags wie sonst, '0' feiertags wie sonntags. Ohne fe sind Geschäfte, Ärzte und Apotheken feiertags zu.
   zu [von,bis] = Urlaub, od = bis zu diesem Tag ohne Ruhetag, ku = die Zeiten gelten für die Küche,
   wb [Wochentag,Tag] = dieser Wochentag gilt nur bis zu diesem Tag, danach ist er Ruhetag,
   sb = Sonntagszeiten gelten nur bis zu diesem Tag, kz = Küchenzeiten wie oz, sz = letzter Tag der Saison */
const feZ=t=>(t.fe||('lmt'.includes(t.k)?'z':'a'))==='z';
function ozTag(t,d){
 if(!t.oz)return null;if(t.sz&&d>t.sz)return[];if(t.zu&&d>=t.zu[0]&&d<=t.zu[1])return[];
 let w=String(wTag(d));if(feiertag(d)){if(feZ(t))return[];if(t.fe==='0')w='0'}
 if(t.sb&&d>t.sb&&w==='0')return[];
 if(t.wb&&d>t.wb[1]&&w===t.wb[0])return[];
 return t.oz.filter(q=>q[0].includes(w)||(t.od&&d<=t.od)).map(q=>[q[1],q[2]]).sort((a,b)=>a[0]-b[0]);
}
function offenStat(t,n){
 const z=ozTag(t,n.day);if(!z)return null;
 const a=z.find(q=>n.min>=q[0]&&(q[1]==null||n.min<q[1]));if(a)return{k:'auf',ab:a[0],bis:a[1]};
 const s=z.find(q=>q[0]>n.min);if(s)return{k:'bald',ab:s[0]};
 const r={k:'zu',g:t.sz&&n.day>t.sz?'Saison':t.zu&&n.day>=t.zu[0]&&n.day<=t.zu[1]?'Urlaub':z.length?'aus':feiertag(n.day)&&feZ(t)?feiertag(n.day):'Ruhetag'};
 for(let i=1;i<9;i++){const d=tagPlus(n.day,i),y=ozTag(t,d);if(y&&y.length)return{...r,i,d,ab:y[0][0]}}
 return r;
}
// Küche, wenn sie eigene Zeiten hat: [Text, bald Schluss]
function kueche(t,n){
 const L=t.kz&&ozTag({...t,oz:t.kz},n.day);if(!L)return null;
 const a=L.find(q=>n.min>=q[0]&&n.min<q[1]),s=L.find(q=>q[0]>n.min);
 return a?a[1]-n.min<=45?[`Küche nur noch bis ${ozUhr(a[1])} Uhr`,1]:[`Küche bis ${ozUhr(a[1])} Uhr`,0]:s?[`Küche ab ${ozUhr(s[0])} Uhr`,0]:['Küche schon zu',0];
}
// Kurzer Text dazu: [Art, Text], Art j offen, w schließt bald, u öffnet noch oder unsicher, n zu
function offenText(t,n){
 const s=offenStat(t,n);if(!s)return null;const kurz=kurzTag(n.day);
 if(kurz&&(feZ(t)||t.k==='l')&&s.k!=='zu')return n.min<720&&s.k==='auf'&&t.k!=='m'?['j',`Offen, an ${kurz} kürzer`]:['u',`An ${kurz} andere Zeiten${t.t?', lieber anrufen':''}`];
 if(s.k==='auf'&&s.ab===0&&s.bis===1440)return['j','Rund um die Uhr offen'];
 if(s.k==='zu'&&s.g==='Saison')return['n','Saison zu Ende'];
 const ku=s.k==='auf'&&kueche(t,n);if(ku)return[s.bis-n.min<=45||ku[1]?'w':'j',`${s.bis-n.min<=45?'Nur noch':'Offen'} bis ${ozUhr(s.bis)} Uhr, ${ku[0]}`];
 if(s.k==='auf')return s.bis==null?['j',`Offen seit ${ozUhr(s.ab)} Uhr`]:s.bis-n.min<=45?['w',`${t.ku?'Küche nur':'Nur'} noch bis ${ozUhr(s.bis)} Uhr`]:['j',`${t.ku?'Küche':'Offen'} bis ${ozUhr(s.bis)} Uhr`];
 if(s.k==='bald')return['u',`${t.ku?'Küche ab':'Öffnet um'} ${ozUhr(s.ab)} Uhr`];
 const w=s.d&&s.i<8?`${s.i===1?'morgen':'wieder '+ozWT[wTag(s.d)]} ab ${ozUhr(s.ab)} Uhr`:'';
 return['n',`${s.g==='aus'?'Für heute zu':s.g==='Ruhetag'?(t.k==='l'||t.k==='m'?'Heute zu':'Heute Ruhetag'):s.g==='Urlaub'?`${t.k==='m'?'Geschlossen':'Urlaub'} bis ${+t.zu[1].slice(8)}.${+t.zu[1].slice(5,7)}.`:`Heute zu (${s.g})`}${w&&s.g!=='Urlaub'?`, ${w}`:''}`];
}
// Hinweis zum Einkaufen: am Tag vor Sonn- und Feiertagen und an diesen Tagen selbst. Gibt {b,s} oder null zurück
function einkauf(n){
 const h=ladenZu(n.day),m=ladenZu(tagPlus(n.day,1)),alle='fast alle Geschäfte zu',kurz=kurzTag(n.day);
 if(h)return m?{b:`Heute und morgen haben ${alle}`,s:`Heute ist ${h}, morgen ${m}.`}:n.min>=1080?null:{b:`Heute haben ${alle}`,s:`Heute ist ${h}. ${kurzTag(tagPlus(n.day,1))?`Morgen ist ${kurzTag(tagPlus(n.day,1))}, da schließen sie früher.`:'Morgen ist wieder normal offen.'}`};
 if(!m)return null;
 const ueb=ladenZu(tagPlus(n.day,2)),b=`Morgen${ueb?' und übermorgen':''} haben ${alle}`,g=`Morgen ist ${m}${ueb?`, übermorgen ${ueb}`:''}.`,z=kurz?900:wTag(n.day)===6?1080:1170;
 return{b,s:`${g} ${n.min>=z?'Für heute schließen die meisten schon.':kurz?`Auch heute an ${kurz} schließen sie früher, am besten bis Mittag einkaufen.`:`Heute noch einkaufen, die Supermärkte schließen ${wTag(n.day)===6?'um 18 Uhr':'zwischen 19 und 19:30 Uhr'}.`}`};
}
