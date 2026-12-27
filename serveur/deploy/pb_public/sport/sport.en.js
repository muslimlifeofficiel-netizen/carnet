/* Carnet de sport v2 (Sami, 22/11)
   But : noter ce qu'on fait pendant la séance et voir la progression.
   Repris des meilleurs carnets (Hevy, Strong, Alpha Progression, Fitbod, HeavySet) :
   chiffres de la dernière fois pré-remplis, une touche pour valider une série, chrono de récup
   automatique mémorisé par exercice, objectif du jour (double progression), records en direct,
   courbe par exercice, séries par muscle sur la semaine.
   En plus : la séance du jour vient du Coaching Premium déposé dans le Carnet, et tout part dans
   le résumé de l'IA (window.__sportTexteML).
   Données : data/users/<id>
     seance-…      {type:"seance", v:2, date, nom, routine, debut, fin, duree, exos:[{nom,t,rmin,rmax,recup,note,series:[{k,kg,reps,sec,min,km,ok}]}], note, ressenti}
     routine-…     {type:"routine", nom, jours[], source:"coach"|"moi", coachVersion, exos:[{nom,t,series,rmin,rmax,recup,note}]}
     sport-encours {type:"sportencours", live:"<json>"}
     sport-prefs   {type:"sportpref", perso:[…], recup:{…}, coachFait:{version:true}}  */
(function(){
"use strict";
var vue=document.getElementById("vueSport");if(!vue)return;
var $=function(i){return document.getElementById(i)};
var EXO={"Pectoraux":"Chest","Dos":"Back","Épaules":"Shoulders","Avant-bras":"Forearms","Trapèzes":"Traps","Lombaires":"Lower back","Abdos":"Abs","Quadriceps":"Quads","Ischios":"Hamstrings","Fessiers":"Glutes","Mollets":"Calves","Adducteurs":"Adductors","Développé couché":"Bench press","Développé couché haltères":"Dumbbell bench press","Développé incliné":"Incline bench press","Développé incliné haltères":"Incline dumbbell press","Développé décliné":"Decline bench press","Écarté haltères":"Dumbbell fly","Écarté poulie":"Cable fly","Presse pectoraux machine":"Chest press machine","Pompes":"Push-ups","Pull-over":"Pullover","Tractions":"Pull-ups","Tractions supination":"Chin-ups","Tirage vertical":"Lat pulldown","Tirage vertical prise serrée":"Close-grip lat pulldown","Rowing barre":"Barbell row","Rowing haltère":"Dumbbell row","Rowing assis poulie":"Seated cable row","Rowing T-bar":"T-bar row","Rowing machine":"Machine row","Soulevé de terre":"Deadlift","Soulevé de terre roumain":"Romanian deadlift","Développé militaire":"Overhead press","Développé épaules haltères":"Dumbbell shoulder press","Développé Arnold":"Arnold press","Élévations latérales":"Lateral raises","Élévations latérales poulie":"Cable lateral raises","Oiseau":"Rear delt fly","Élévations frontales":"Front raises","Rowing menton":"Upright row","Curl barre":"Barbell curl","Curl haltères":"Dumbbell curl","Curl marteau":"Hammer curl","Curl incliné":"Incline curl","Curl pupitre":"Preacher curl","Curl poulie":"Cable curl","Barre au front":"Skull crushers","Extension triceps poulie":"Triceps pushdown","Extension triceps nuque":"Overhead triceps extension","Développé couché prise serrée":"Close-grip bench press","Dips banc":"Bench dips","Curl poignets":"Wrist curls","Squat goblet":"Goblet squat","Presse à cuisses":"Leg press","Fentes":"Lunges","Squat bulgare":"Bulgarian split squat","Leg curl allongé":"Lying leg curl","Leg curl assis":"Seated leg curl","Abducteurs machine":"Hip abduction machine","Adducteurs machine":"Hip adduction machine","Mollets debout":"Standing calf raises","Mollets assis":"Seated calf raises","Squat poids du corps":"Bodyweight squat","Fentes poids du corps":"Bodyweight lunges","Relevés de jambes":"Leg raises","Crunch poulie":"Cable crunch","Roue abdominale":"Ab wheel","Gainage":"Plank","Gainage latéral":"Side plank","Pompes diamant":"Diamond push-ups","Course":"Running","Marche rapide":"Brisk walking","Vélo":"Cycling","Rameur":"Rowing machine","Corde à sauter":"Jump rope","Elliptique":"Elliptical","Natation":"Swimming","Sac de frappe":"Heavy bag","Pattes d'ours":"Pad work","Lutte":"Wrestling","Mobilité":"Mobility","Étirements":"Stretching","Tous":"All","Récents":"Recent","Repos":"Rest","Séance":"Workout"};function tr(s){return Object.prototype.hasOwnProperty.call(EXO,s)?EXO[s]:s}
function brut(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return"&#"+c.charCodeAt(0)+";"})}
function nomFr(s){var i=INDEX[norm(s)];return i?i.nom:s}
var QUOI={"Estimated 1RM":"1rm estim"+String.fromCharCode(233),"Max load":"char"+"ge max","Max time":"tem"+"ps max","Max distance":"distance max","Max reps":"reps max"};function quoiFr(q){return QUOI[q]||q.toLowerCase()}
function esc(s){return String(s==null?"":tr(s)).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function num(x){if(x==null||x==="")return null;var n=parseFloat(String(x).replace(",",".").replace(/[^\d.\-]/g,""));return isFinite(n)?n:null}
function fx(n){if(n==null)return"";var r=Math.round(n*100)/100;return String(r)}
var CANON=null;function norm(s){if(!CANON){CANON={};for(var k in EXO)CANON[norm0(EXO[k])]=norm0(k)}var n=norm0(s);return CANON[n]||n}
function norm0(s){return String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g," ").trim()}
function pad(n){return(n<10?"0":"")+n}
function cleJ(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
function auj(){return cleJ(new Date())}
var JOURS=["Dimanche","Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi"],JC=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"],JL=["Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi","Dimanche"];
var MOIS=["Jan","Feb","Tue","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function dateC(c){var p=c.split("-");return(+p[2])+" "+MOIS[+p[1]-1]}
function dateL(c){var d=new Date(c+"T12:00:00");return ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][d.getDay()]+" "+dateC(c)}
function duree(s){if(!s&&s!==0)return"—";s=Math.round(s);if(s<60)return s+" s";var h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?h+" h "+pad(m):m+" min"}
function chrono(s){s=Math.max(0,Math.round(s));var h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return(h?h+":"+pad(m):m)+":"+pad(x)}
function clone(o){return JSON.parse(JSON.stringify(o))}

// ───── bibliothèque : [nom, type, muscle principal, secondaires, polyarticulaire] ─────
// types : muscu (kg × reps) · pdc (poids du corps, lest optionnel) · temps (secondes) · cardio (min + km) · combat (rounds en min)
var MUSCLES=["Pectoraux","Dos","Épaules","Biceps","Triceps","Avant-bras","Trapèzes","Lombaires","Abdos","Quadriceps","Ischios","Fessiers","Mollets","Adducteurs"];
var LIB=[
["Développé couché","muscu","Pectoraux","Triceps,Épaules",1],["Développé couché haltères","muscu","Pectoraux","Triceps,Épaules",1],
["Développé incliné","muscu","Pectoraux","Épaules,Triceps",1],["Développé incliné haltères","muscu","Pectoraux","Épaules,Triceps",1],
["Développé décliné","muscu","Pectoraux","Triceps",1],["Écarté haltères","muscu","Pectoraux","",0],["Écarté poulie","muscu","Pectoraux","",0],
["Pec deck","muscu","Pectoraux","",0],["Presse pectoraux machine","muscu","Pectoraux","Triceps",1],["Pompes","pdc","Pectoraux","Triceps,Épaules",1],
["Dips","pdc","Pectoraux","Triceps,Épaules",1],["Pull-over","muscu","Dos","Pectoraux",0],
["Tractions","pdc","Dos","Biceps",1],["Tractions supination","pdc","Dos","Biceps",1],["Tirage vertical","muscu","Dos","Biceps",1],
["Tirage vertical prise serrée","muscu","Dos","Biceps",1],["Rowing barre","muscu","Dos","Biceps,Lombaires",1],["Rowing haltère","muscu","Dos","Biceps",1],
["Rowing assis poulie","muscu","Dos","Biceps",1],["Rowing T-bar","muscu","Dos","Biceps",1],["Rowing machine","muscu","Dos","Biceps",1],
["Soulevé de terre","muscu","Dos","Ischios,Fessiers,Lombaires,Trapèzes",1],["Soulevé de terre roumain","muscu","Ischios","Fessiers,Lombaires",1],
["Face pull","muscu","Épaules","Trapèzes",0],["Shrug","muscu","Trapèzes","",0],["Hyperextensions","pdc","Lombaires","Fessiers,Ischios",0],
["Développé militaire","muscu","Épaules","Triceps",1],["Développé épaules haltères","muscu","Épaules","Triceps",1],["Développé Arnold","muscu","Épaules","Triceps",1],
["Élévations latérales","muscu","Épaules","",0],["Élévations latérales poulie","muscu","Épaules","",0],["Oiseau","muscu","Épaules","Dos",0],
["Élévations frontales","muscu","Épaules","",0],["Rowing menton","muscu","Épaules","Trapèzes",1],
["Curl barre","muscu","Biceps","Avant-bras",0],["Curl haltères","muscu","Biceps","Avant-bras",0],["Curl marteau","muscu","Biceps","Avant-bras",0],
["Curl incliné","muscu","Biceps","",0],["Curl pupitre","muscu","Biceps","",0],["Curl poulie","muscu","Biceps","",0],
["Barre au front","muscu","Triceps","",0],["Extension triceps poulie","muscu","Triceps","",0],["Extension triceps nuque","muscu","Triceps","",0],
["Kickback","muscu","Triceps","",0],["Développé couché prise serrée","muscu","Triceps","Pectoraux",1],["Dips banc","pdc","Triceps","",0],
["Curl poignets","muscu","Avant-bras","",0],["Farmer walk","temps","Avant-bras","Trapèzes,Abdos",1],
["Squat","muscu","Quadriceps","Fessiers,Adducteurs",1],["Front squat","muscu","Quadriceps","Fessiers",1],["Squat goblet","muscu","Quadriceps","Fessiers",1],
["Presse à cuisses","muscu","Quadriceps","Fessiers",1],["Hack squat","muscu","Quadriceps","Fessiers",1],["Fentes","muscu","Quadriceps","Fessiers",1],
["Squat bulgare","muscu","Quadriceps","Fessiers",1],["Leg extension","muscu","Quadriceps","",0],["Leg curl allongé","muscu","Ischios","",0],
["Leg curl assis","muscu","Ischios","",0],["Hip thrust","muscu","Fessiers","Ischios",1],["Abducteurs machine","muscu","Fessiers","",0],
["Adducteurs machine","muscu","Adducteurs","",0],["Mollets debout","muscu","Mollets","",0],["Mollets assis","muscu","Mollets","",0],
["Squat poids du corps","pdc","Quadriceps","Fessiers",1],["Fentes poids du corps","pdc","Quadriceps","Fessiers",1],["Pistol squat","pdc","Quadriceps","Fessiers",1],
["Crunch","pdc","Abdos","",0],["Relevés de jambes","pdc","Abdos","",0],["Crunch poulie","muscu","Abdos","",0],["Roue abdominale","pdc","Abdos","",0],
["Gainage","temps","Abdos","Lombaires",0],["Gainage latéral","temps","Abdos","",0],["Hollow hold","temps","Abdos","",0],
["Burpees","pdc","Quadriceps","Pectoraux,Abdos",1],["Muscle-up","pdc","Dos","Pectoraux,Triceps",1],["Pompes diamant","pdc","Triceps","Pectoraux",1],
["Pike push-up","pdc","Épaules","Triceps",1],["Handstand","temps","Épaules","Abdos",1],["L-sit","temps","Abdos","Triceps",0],
["Kettlebell swing","muscu","Fessiers","Ischios,Lombaires",1],["Clean","muscu","Fessiers","Quadriceps,Trapèzes,Dos",1],["Thruster","muscu","Quadriceps","Épaules",1],
["Course","cardio","","",0],["Marche rapide","cardio","","",0],["Vélo","cardio","Quadriceps","",0],["Rameur","cardio","Dos","Quadriceps",0],
["Corde à sauter","cardio","Mollets","",0],["Elliptique","cardio","","",0],["Natation","cardio","Dos","Épaules",0],["HIIT","cardio","","",0],
["Sac de frappe","combat","","",0],["Shadow boxing","combat","","",0],["Sparring","combat","","",0],["Pattes d'ours","combat","","",0],
["Lutte","combat","","",0],["Grappling","combat","","",0],["Technique","combat","","",0],["Mobilité","temps","","",0],["Étirements","temps","","",0]
];
var TYPES={muscu:"Weights (kg × reps)",pdc:"Bodyweight",temps:"Time",cardio:"Cardio",combat:"Combat (rounds)"};
var INDEX={};LIB.forEach(function(e){INDEX[norm(e[0])]={nom:e[0],t:e[1],m:e[2],s:e[3]?e[3].split(","):[],poly:!!e[4]}});
function infoExo(nom){var k=norm(nom);if(INDEX[k])return INDEX[k];var p=(S.prefs.perso||[]).filter(function(x){return norm(x.nom)===k})[0];
  if(p)return{nom:p.nom,t:p.t,m:p.m||"",s:[],poly:false,perso:true};return null}
function typeDe(nom){var i=infoExo(nom);return i?i.t:"muscu"}

// ───── état ─────
var db=null,uid=null,sample=null,col=null;
var S={seances:[],routines:[],coachings:[],prefs:{perso:[],recup:{},coachFait:{}},live:null,vue:"accueil",exo:null,detail:null,rout:null,
  fin:null,charge:false,erreur:"",coachEtat:"",repos:null,graphe:"kg"};
function idNouv(p){return p+"-"+auj()+"-"+Date.now().toString(36)}

// ───── calculs ─────
function e1rm(kg,reps){if(!kg||!reps||reps<1||reps>15)return null;return reps===1?kg:kg*(1+reps/30)}
function travail(series){return(series||[]).filter(function(s){return s.ok&&s.k!=="e"})}
function versV2(d,id){
  if(d.exos)return Object.assign({},d,{id:id});
  var ex=[];
  (d.muscu||[]).forEach(function(l){if(!l||!l.ex)return;var n=Math.max(1,Math.min(12,parseInt(num(l.series))||1)),r=num(l.reps),kg=num(l.charge!=null?l.charge:l.kg),se=[];
    for(var i=0;i<n;i++)se.push({k:"n",kg:kg,reps:r,ok:true});ex.push({nom:l.ex,t:typeDe(l.ex)==="pdc"?"pdc":"muscu",series:se})});
  (d.autres||[]).forEach(function(l){if(!l||!l.ex)return;var t=typeDe(l.ex);if(t==="muscu"||t==="pdc")t="cardio";
    var txt=Object.keys(l).filter(function(k){return k!=="ex"&&l[k]}).map(function(k){return l[k]}).join(" · ");
    ex.push({nom:l.ex,t:t,series:[{k:"n",ok:true,txt:txt,min:num(l.tps||l.temps)}]})});
  return{type:"seance",v:1,id:id,date:d.date,nom:"Workout",exos:ex,note:d.note||"",duree:null}
}
function seancesTri(){return S.seances.slice().sort(function(a,b){return(a.date+(a.debut||"")).localeCompare(b.date+(b.debut||""))})}
// historique d'un exercice : [{date, id, series, seance}]
function histo(nom,saufId){var k=norm(nom),out=[];
  seancesTri().forEach(function(se){if(se.id===saufId)return;(se.exos||[]).forEach(function(e){if(norm(e.nom)===k&&travail(e.series).length)out.push({date:se.date,id:se.id,series:e.series,exo:e,seance:se})})});
  return out}
function meilleurs(h,t){ // records sur un historique
  var r={e1rm:null,kg:null,reps:null,sec:null,vol:null,km:null,min:null,smin:null,tot:null,tours:null,tenu:null};
  h.forEach(function(x){var vol=0;travail(x.series).forEach(function(s){
    var e=e1rm(s.kg,s.reps);if(e&&(!r.e1rm||e>r.e1rm.v))r.e1rm={v:e,kg:s.kg,reps:s.reps,date:x.date};
    if(s.kg&&(!r.kg||s.kg>r.kg.v||(s.kg===r.kg.v&&(s.reps||0)>(r.kg.reps||0))))r.kg={v:s.kg,reps:s.reps,date:x.date};
    if(s.reps&&(!r.reps||s.reps>r.reps.v))r.reps={v:s.reps,kg:s.kg,date:x.date};
    if(s.sec&&(!r.sec||s.sec>r.sec.v))r.sec={v:s.sec,date:x.date};
    if(s.km&&(!r.km||s.km>r.km.v))r.km={v:s.km,date:x.date};
    if(s.min&&(!r.min||s.min>r.min.v))r.min={v:s.min,date:x.date};
    if(s.sec&&!s.cap&&(!r.smin||s.sec<r.smin.v))r.smin={v:s.sec,date:x.date};
    ["tot","tours","tenu"].forEach(function(k){if(s[k]&&(!r[k]||s[k]>r[k].v))r[k]={v:s[k],date:x.date}});
    if(s.kg&&s.reps)vol+=s.kg*s.reps});
    if(vol&&(!r.vol||vol>r.vol.v))r.vol={v:vol,date:x.date}});
  return r}
// évolution d'un exercice, séance après séance, sur la mesure qui parle : charge, reps, temps, distance, durée
function mesure(t,km){return t==="fct"?{k:"sec",u:"t",lab:"temps",max:-1}:t==="amrap"?{k:"tot",u:"reps",lab:"total reps",max:1}:t==="amrapt"?{k:"tours",u:"tours",lab:"rounds",max:1}:t==="exos"?{k:"tenu",u:"exos",lab:"exercises held",max:1}:t==="rounds"?{k:"tenu",u:"rounds",lab:"rounds held",max:1}:t==="tenu"?{k:"tenu",u:"held",lab:"held",max:1}:t==="muscu"?{k:"kg",u:"kg",lab:"max load",max:1}:t==="pdc"?{k:"reps",u:"reps",lab:"best set",max:1}:t==="temps"?{k:"sec",u:"s",lab:"best time",max:1}:km?{k:"km",u:"km",lab:"distance",max:0}:{k:"min",u:"min",lab:"duration",max:0}}
function valeur(w,m){var v=null;w.forEach(function(s){var x=s[m.k];if(x==null||s.cap)return;if(m.max){if(v==null||(m.max<0?x<v:x>v))v=x}else v=(v||0)+x});return v}
function evol(nom){var h=histo(nom);if(!h.length)return null;var t=h[h.length-1].exo.t||typeDe(nom);
  var m=mesure(t,t==="cardio"&&h.some(function(x){return travail(x.series).some(function(s){return s.km})}));
  var pts=h.map(function(x){return{d:x.date,v:valeur(travail(x.series),m)}}).filter(function(p){return p.v!=null});if(!pts.length)return null;
  var a=pts[0],z=pts[pts.length-1];
  return{t:t,u:m.u,lab:m.lab,m:m,pts:pts,debut:a,fin:z,delta:Math.round((z.v-a.v)*100)/100}}
function txtU(v,u){return u==="t"?chrono(v):u==="tours"?fx(v)+" rounds":u==="tenues"?fx(v)+" held":u==="exos"?fx(v)+" exo"+(v>1?"s":""):u==="rounds"?fx(v)+" round"+(v>1?"s":""):u==="s"?fx(v)+" s":u==="reps"?fx(v)+" reps":fx(v)+" "+u}
function deltaTxt(ev){if(!ev||ev.pts.length<2)return"";var d=ev.delta;if(Math.abs(d)<1e-9)return'<span>stable</span>';
  return'<span class="'+((ev.u==="t"?d<0:d>0)?"up":"down")+'">'+(d>0?"▲ +":"▼ ")+txtU(Math.abs(d),ev.u)+'</span>'}
function spark(pts){if(pts.length<2)return"";var W=90,H=28,vs=pts.map(function(p){return p.v}),mn=Math.min.apply(null,vs),mx=Math.max.apply(null,vs);if(mx===mn){mx+=1;mn-=1}
  var d=pts.map(function(p,i){return(i?"L":"M")+(2+i/(pts.length-1)*(W-4)).toFixed(1)+" "+(3+(1-(p.v-mn)/(mx-mn))*(H-6)).toFixed(1)}).join(" ");
  return'<svg class="spSpark" viewBox="0 0 '+W+' '+H+'" aria-hidden="true"><path d="'+d+'"/></svg>'}
function fourchette(e){if(e.rmin&&e.rmax)return[e.rmin,e.rmax];var i=infoExo(e.nom);return i&&i.poly?[6,10]:[8,12]}
function pas(kg){return kg>=40?2.5:kg>=10?2:1}
// objectif du jour (double progression), calculé sur la dernière fois
function cible(e,saufId){
  var h=histo(e.nom,saufId);if(!h.length)return null;
  var der=h[h.length-1],w=travail(der.series),t=e.t||typeDe(e.nom),sets=[],txt="";
  if(!w.length)return null;
  var base=w.filter(function(s){return s.k!=="d"&&s.k!=="r"});if(!base.length)base=w;
  if(e.pyr&&MUSC(t)){sets=w.map(function(s,j){return{kg:s.kg,reps:Array.isArray(e.pyr)&&s.k!=="d"&&s.k!=="r"&&e.pyr[j]||s.reps}});txt="Do at least the same again"}
  else if(t==="muscu"){var f=fourchette(e),tous=base.every(function(s){return(s.reps||0)>=f[1]});
    if(tous&&w[0].kg){sets=w.map(function(s){return{kg:Math.round((s.kg+pas(s.kg))*4)/4,reps:f[0]}});txt="Top of the range reached: <b>+"+fx(pas(w[0].kg))+" kg</b>, restart at "+f[0]+" reps"}
    else{sets=w.map(function(s){return{kg:s.kg,reps:Math.min((s.reps||0)+1,f[1])}});txt=f[0]===f[1]?"Same load, aim for <b>"+f[0]+" reps</b> per set":"Same load, <b>+1 rep</b> per set (range "+f[0]+"-"+f[1]+")"}}
  else if(t==="pdc"){sets=w.map(function(s){return{kg:s.kg,reps:(s.reps||0)+1}});txt="<b>+1 rep</b> per set"}
  else if(t==="temps"){sets=w.map(function(s){return{sec:(s.sec||0)+5}});txt="<b>+5 s</b> per set"}
  else{sets=w.map(function(s){return{min:s.min,km:s.km}});txt="Do at least the same again"}
  w.forEach(function(s,j){if(s.k==="d"||s.k==="r"){sets[j]={kg:s.kg,reps:s.reps,sec:s.sec,k:s.k}}}); // dégressive et rest-pause : on reprend les chiffres, sans rien ajouter
  return{txt:txt,sets:sets,der:der}}
function txtSerie(s,t){t=t||"muscu";
  if(s.txt&&!s.kg&&!s.reps&&!s.sec&&!s.km)return s.txt;
  if(t==="fct")return s.cap?"time cap reached"+(s.reps?" · "+s.reps+" reps":""):s.sec!=null?chrono(s.sec):"—";
  if(t==="amrap"||t==="amrapt")return(s.tours||0)+(s.tours>1?" rounds":" round")+(s.reps?" + "+s.reps+" reps":"")+(s.tot?" ("+s.tot+" reps)":"");
  if(t==="exos")return(s.tenu||0)+(s.sur?"/"+s.sur:"")+((s.sur||s.tenu)>1?" exercises held":" exercise held");
  if(t==="rounds")return(s.tenu||0)+(s.sur?"/"+s.sur:"")+" round"+((s.sur||s.tenu)>1?"s":"");
  if(t==="tenu")return(s.tenu||0)+(s.sur?"/"+s.sur:"")+(s.tenu>1?" held":" held")+(s.tps&&s.tps.length?" ("+s.tps.map(chrono).join(", ")+")":"");
  if(s.co&&s.km)return Math.round(s.km*1000)+" m · MAS (Maximal Aerobic Speed) "+fx(Math.round(s.km*100)/10)+" km/h";
  if(t==="muscu")return(s.kg!=null?fx(s.kg):"—")+"×"+(s.reps!=null?s.reps:"—");
  if(t==="pdc")return(s.reps!=null?s.reps:"—")+(s.kg?" +"+fx(s.kg)+" kg":"");
  if(t==="temps")return(s.sec!=null?s.sec+" s":"—");
  if(t==="cardio")return(s.min!=null?fx(s.min)+" min":"")+(s.km?" · "+fx(s.km)+" km":"")+(s.al&&allure(s)?" · "+allure(s):"")||"—";
  return(s.min!=null?fx(s.min)+" min":"—")}
function resumeSeries(series,t){var g=[];series.forEach(function(s){var x=(s.k==="e"?"W ":s.k==="d"?"D ":s.k==="r"?"R ":"")+txtSerie(s,t)+(t==="pdc"&&s.reps!=null&&!s.kg?" reps":"");
    if(g.length&&g[g.length-1].x===x)g[g.length-1].n++;else g.push({x:x,n:1})});return g.map(function(y){return y.n>1?y.x+" (×"+y.n+")":y.x}).join(" · ")}
function volumeSeance(se){var v=0;(se.exos||[]).forEach(function(e){travail(e.series).forEach(function(s){if(s.kg&&s.reps)v+=s.kg*s.reps})});return v}
function totReps(se){var n=0;(se.exos||[]).forEach(function(e){travail(e.series).forEach(function(s){n+=s.reps||0})});return n||"—"}
// dégressive et rest-pause = la suite de la série d'avant : notées sur leur ligne, jamais comptées en plus (Sami, 27/12 : « pourquoi tu ajouterais une série ? »)
function comptees(l){return l.filter(function(s){return s.k!=="d"&&s.k!=="r"})}
function nbSeries(se){var n=0;(se.exos||[]).forEach(function(e){n+=comptees(travail(e.series)).length});return n}
function txtNb(se){var n=(se.exos||[]).some(function(e){return!e.f})?nbSeries(se):0;return n?" · "+n+(n>1?" sets":" set"):""}
function lundi(d){d=new Date(d);d.setHours(12,0,0,0);var j=(d.getDay()+6)%7;d.setDate(d.getDate()-j);return d}
function seriesMuscles(liste){var m={};liste.forEach(function(se){(se.exos||[]).forEach(function(e){var i=infoExo(e.nom);if(!i||!i.m)return;var n=comptees(travail(e.series)).length;if(!n)return;
  m[i.m]=(m[i.m]||0)+n;i.s.forEach(function(x){m[x]=(m[x]||0)+n/2})})});return m}
// records battus par une séance (comparée à tout ce qui précède)
function recordsDe(se){var out=[];(se.exos||[]).forEach(function(e){var t=e.t||typeDe(e.nom);
  var avant=histo(e.nom,se.id).filter(function(x){return x.date<se.date||(x.date===se.date&&(x.seance.debut||"")<(se.debut||""))});
  if(!avant.length)return;var a=meilleurs(avant),n=meilleurs([{date:se.date,series:e.series}]);
  if(t==="muscu"){if(n.e1rm&&a.e1rm&&n.e1rm.v>a.e1rm.v+0.01)out.push({nom:e.nom,quoi:"Estimated 1RM",val:fx(Math.round(n.e1rm.v*10)/10)+" kg",det:fx(n.e1rm.kg)+"×"+n.e1rm.reps});
    else if(n.kg&&a.kg&&n.kg.v>a.kg.v)out.push({nom:e.nom,quoi:"Max load",val:fx(n.kg.v)+" kg",det:fx(n.kg.v)+"×"+n.kg.reps});
    if(n.vol&&a.vol&&n.vol.v>a.vol.v*1.0001)out.push({nom:e.nom,quoi:"Volume",val:Math.round(n.vol.v)+" kg",det:""})}
  else if(t==="pdc"){if(n.reps&&a.reps&&n.reps.v>a.reps.v)out.push({nom:e.nom,quoi:"Max reps",val:n.reps.v+" reps",det:""})}
  else if(t==="temps"){if(n.sec&&a.sec&&n.sec.v>a.sec.v)out.push({nom:e.nom,quoi:"Max time",val:n.sec.v+" s",det:""})}
  else if(t==="fct"){if(n.smin&&a.smin&&n.smin.v<a.smin.v)out.push({nom:e.nom,quoi:"Best time",val:chrono(n.smin.v),det:""})}
  else if(t==="amrap"){if(n.tot&&a.tot&&n.tot.v>a.tot.v)out.push({nom:e.nom,quoi:"Total reps",val:n.tot.v+" reps",det:""})}
  else if(t==="amrapt"){if(n.tours&&a.tours&&n.tours.v>a.tours.v)out.push({nom:e.nom,quoi:"Rounds",val:n.tours.v+" rounds",det:""})}
  else if(t==="exos"){if(n.tenu&&a.tenu&&n.tenu.v>a.tenu.v)out.push({nom:e.nom,quoi:"Exercises held",val:n.tenu.v+" exos",det:""})}
  else if(t==="rounds"){if(n.tenu&&a.tenu&&n.tenu.v>a.tenu.v)out.push({nom:e.nom,quoi:"Rounds held",val:n.tenu.v+" rounds",det:""})}
  else if(t==="tenu"){if(n.tenu&&a.tenu&&n.tenu.v>a.tenu.v)out.push({nom:e.nom,quoi:"Held",val:n.tenu.v+" held",det:""})}
  else if(t==="cardio"){if(n.km&&a.km&&n.km.v>a.km.v)out.push({nom:e.nom,quoi:"Max distance",val:fx(n.km.v)+" km",det:""})}
});return out}

// ───── capacités et chargement ─────
var capP=null;
function capacites(){if(!capP)capP=(window.claude&&window.claude.use)?Promise.all([claude.use("db"),claude.use("user"),claude.use("sample")]).then(function(r){
  db=r[0];sample=r[2];var u=r[1];if(db&&u)return u.id().then(function(id){uid=id;col=function(){return db.collection("data/users/"+uid)}})}).catch(function(){}):Promise.resolve();return capP}
function charger(){
  return capacites().then(function(){if(!col)throw new Error("hors");return col().get()}).then(function(snap){
    var docs=(snap&&snap.docs)?snap.docs:(Array.isArray(snap)?snap:[]);S.seances=[];S.routines=[];S.coachings=[];var brouillon=null;
    docs.forEach(function(d){var x=d.data?d.data():d,id=d.id||(d.ref&&d.ref.id);if(!x)return;try{x=clone(x)}catch(e){return}
      if(x.type==="seance"&&x.date)S.seances.push(versV2(x,id));
      else if(x.type==="routine"&&!x.supprime)S.routines.push(Object.assign({},x,{id:id}));
      else if(x.type==="coaching")S.coachings.push(x);
      else if(x.type==="sportpref"){S.prefs=Object.assign({perso:[],recup:{},coachFait:{}},x);S.prefs.perso=S.prefs.perso||[];S.prefs.recup=S.prefs.recup||{};S.prefs.coachFait=S.prefs.coachFait||{}}
      else if(x.type==="sportencours"&&x.live){try{brouillon=JSON.parse(x.live)}catch(e){}}});
    if(!S.live){var loc=lireLocal();S.live=loc||brouillon||null}
    S.charge=true;S.erreur="";
  }).catch(function(e){S.charge=true;S.erreur=(e&&e.message==="hors")?"Carnet offline: reconnect to the internet to save your workouts.":"Couldn't read. Reload the page."})}
function sauver(id,doc){if(!col)return Promise.reject(new Error("offline"));return col().doc(id).set(doc)}
function effacer(id){if(!col)return Promise.reject(new Error("offline"));return col().doc(id).delete()}
function sauverPrefs(){var d=Object.assign({},S.prefs,{type:"sportpref",maj:new Date().toISOString()});delete d.id;return sauver("sport-prefs",d).catch(function(){})}
// brouillon de la séance en cours : téléphone + carnet (reprise sur un autre appareil)
function cleLocal(){return"spLive-"+(uid||"x")}
function lireLocal(){try{var t=localStorage.getItem(cleLocal());return t?JSON.parse(t):null}catch(e){return null}}
var tBrouillon=null;
function garder(){if(!S.live)return;try{localStorage.setItem(cleLocal(),JSON.stringify(S.live))}catch(e){}
  clearTimeout(tBrouillon);tBrouillon=setTimeout(function(){if(S.live&&col)sauver("sport-encours",{type:"sportencours",live:JSON.stringify(S.live),maj:new Date().toISOString()}).catch(function(){})},2500)}
function oublierBrouillon(){try{localStorage.removeItem(cleLocal())}catch(e){}clearTimeout(tBrouillon);if(col)effacer("sport-encours").catch(function(){})}

// ───── coaching : séances du coach transformées en séances types (une fois par version) ─────
function coachings(){var w=window.__coachingsML;return w&&w.length?w:S.coachings} // liste tenue à jour par coaching.js : un coaching déposé à l'instant est vu tout de suite (26/12)
function coachEnCours(){var v=function(x){var p=String(x.version||"0.0").split(".");return(+p[0]||0)*1000+(+p[1]||0)};
  return coachings().filter(function(c){return c&&c.infos}).sort(function(a,b){return v(b)-v(a)})[0]||null}
function parseJSON(t){var a=t.indexOf("{"),b=t.lastIndexOf("}");if(a<0||b<a)throw new Error("unreadable response");return JSON.parse(t.slice(a,b+1))}
var coachEnVol=false,IMPORT_V="v3";
// Règles de Sami (22/11) : les séances sont celles du planning ; « / » sépare plusieurs séances dans la même journée
// (« Mobilité / RushFit / MMA » = 3 séances). Le contenu de chaque séance est sur sa propre page du coaching.
// Le découpage du planning est fait par le code (sans IA, donc sans erreur) ; l'IA ne fait que lire la page de chaque séance,
// puis une seconde lecture vérifie le résultat contre le texte du PDF.
function planningDe(co){var sp=(co.infos&&co.infos.sport)||{},pl=sp.planning&&sp.planning.length?sp.planning:((co.resume&&co.resume.sport&&co.resume.sport.planning)||[]);
  var seances=[],jours={};
  pl.forEach(function(p){if(!p||!p.jour)return;var j=JL.filter(function(x){return norm(x)===norm(p.jour)||norm(p.jour).indexOf(norm(x))===0})[0];if(!j)return;
    var noms=String(p.contenu||"").split("/").map(function(x){return x.replace(/\s+/g," ").replace(/^[\s\-–•:]+|[\s\-–•:.]+$/g,"").trim()}).filter(function(x){return x&&!/^(repos|off|rien|libre|aucun|—|-)$/i.test(x)});
    jours[j]=[];noms.forEach(function(n,k){var e=seances.filter(function(x){return norm(x.nom)===norm(n)})[0];
      if(!e){e={nom:n,jours:[],ordre:seances.length};seances.push(e)}
      if(e.jours.indexOf(j)<0)e.jours.push(j);jours[j].push(e.nom)})});
  return{seances:seances,jours:jours}}
function lireJSON(rep){return parseJSON(typeof rep==="string"?rep:(rep&&rep.text)||"")}
// Sami (22/11) : jamais l'échauffement articulaire ni l'échauffement cardio-vasculaire
var ECHAUF_EXCLU=/(echauffement|warm ?up|mise en route).*(articul|cardio|vasculaire)|(articul|cardio ?vasculaire).*(echauffement|warm ?up)|^(echauffement )?(articulaire|cardio vasculaire)$/;
function repsTxt(e){return Array.isArray(e.pyr)?e.pyr.join("-"):e.rmin==null?"":e.rmax!=null&&e.rmax!==e.rmin?fx(e.rmin)+"-"+fx(e.rmax):fx(e.rmin)}
function lireReps(v,e){var py=String(v||"").split(/\D+/).filter(Boolean).map(Number);if(py.length>2){e.pyr=py.slice(0,12);e.rmin=Math.min.apply(null,e.pyr);e.rmax=Math.max.apply(null,e.pyr);if(!Array.isArray(e.series))e.series=e.pyr.length;else e.series.forEach(function(s,j){if(!s.ok&&s.k!=="e"&&e.pyr[j])s.reps=e.pyr[j]});return}if(Array.isArray(e.pyr))e.pyr=true;var m=String(v||"").match(/(\d+(?:[.,]\d+)?)\s*(?:-|à|a|–|\/)\s*(\d+(?:[.,]\d+)?)/);
  if(m){var a=num(m[1]),b=num(m[2]);e.rmin=Math.min(a,b);e.rmax=Math.max(a,b)}else{var n=num(v);e.rmin=n;e.rmax=n}}
function noteUtile(n){n=String(n||"").trim();if(!n)return"";var k=norm(n).replace(/\b(une?|de|des|la|le|les|en|par|et|x|max|maximum|series?|reps?|repetitions?|fois|tours?|rounds?|secondes?|sec|s|minutes?|min|kg|chacune?|chaque|exercices?|serie)\b/g,"").replace(/[0-9\s]/g,"");return k.length<3?"":n}
function propreExo(e){if(!e||!e.nom)return null;if(e.f&&FORMATS[e.f])return Object.assign(baseF(e.f,e.p,e.mvts),{note:e.note||""});if(ECHAUF_EXCLU.test(norm(e.nom))||ECHAUF_EXCLU.test(norm(e.note||"")))return null;var t=TYPES[e.type]?e.type:TYPES[e.t]?e.t:typeDe(e.nom);
  var n=function(x,max){x=num(x);return x!=null&&x>0&&x<=max?x:null};
  return Object.assign(drapeaux(e),{nom:String(e.nom).trim().slice(0,70),t:t,series:n(e.series,200),rmin:n(e.rmin,1000),rmax:n(e.rmax,1000)||n(e.rmin,1000),duree:n(e.duree,36000),recup:n(e.recup,1800),note:noteUtile(e.note).slice(0,240)})}
// Seulement les pages des séances (Sami, 08/12 : « ça devrait être juste 1 min ») : le PDF entier (bilans, recettes, menu…)
// faisait lire dix fois trop de texte à l'IA du Carnet. Une page est gardée si elle porte le nom d'une séance du planning,
// des séries (« 3x12 »), un mot d'entraînement, ou si elle suit une telle page. Rien de trouvé : tout le PDF, comme avant.
function pagesSport(t,noms){var parts=String(t).split(/(=== PAGE \d+ ===)/),P=[];for(var i=1;i<parts.length;i+=2)P.push({h:parts[i],c:parts[i+1]||""});if(!P.length)return t;
  var mots=(noms||[]).map(function(n){return norm(n)}).filter(function(n){return n.length>=3});
  var sport=/\d+\s*[x×]\s*\d+|\b(series?|repetitions?|reps|rounds?|tours?|chipper|metcon|amrap|emom|tabata|circuit|for time|musculation|recup|repos entre)\b/;
  var garde=P.map(function(p){var c=norm(p.c);return mots.some(function(m){return c.indexOf(m)>=0})||sport.test(c)});
  var out=P.filter(function(p,i){return garde[i]||(i>0&&garde[i-1]&&p.c.trim().length>0)});
  var txt=out.map(function(p){return p.h+"\n"+p.c.trim()}).join("\n");
  return txt.replace(/=== PAGE \d+ ===/g,"").trim().length>150?txt:t}
// Séances lues par le code dans la fiche du coaching (Sami, 08/12/2026 : « optimiser au maximum avec du code pour remplacer l'IA,
// et mettre l'IA que en plus » ; « relire le coaching, il peut relire le résumé déjà présent dans l'app »).
// La lecture du PDF par le code (coaching/lecture.js) a déjà gardé chaque page de séance : un titre et ses lignes.
// Ici, chaque ligne devient un exercice. Si une séance du planning n'est pas retrouvée, on rend null et l'IA prend le relais.
function secondesDe(n,u){u=String(u||"").toLowerCase();return /^(m|mn|min)/.test(u)||u==="'"?n*60:n}
// ───── méthodes de musculation (Sami, 27/12) : textes validés par lui, ne pas les reformuler sans lui ─────
// Sur l'exercice : sup (enchaîne avec le suivant : superset à 2, triset à 3), pyr (true ou la liste des reps, ex. [12,10,8,6]), fin ("d" ou "r" : dernière série en plus).
// Sur la série : k = n normale, e échauffement, d dégressive, r rest-pause.
var METHODES={
norm:{n:"Normal set",d:"You do your reps with the same load, then you rest. Your score: your kilos and your reps."},
echauf:{n:"Warm-up",d:"A light set to prepare the movement. It doesn't count towards your records."},
degr:{n:"Drop set",d:"You finish your reps, lower the load and keep going without rest. Your score: your kilos and your reps."},
superset:{n:"Superset",d:"Two exercises back to back, with no rest in between. You rest after the second one."},
triset:{n:"Tri-set",d:"Three exercises back to back, with no rest in between. You rest after the third one."},
pyra:{n:"Pyramid",d:"The load goes up each set and the reps go down."},
rp:{n:"Rest-pause",s:"very short rest",d:"You go close to failure, catch your breath for 15 seconds, then do a few more reps with the same load."}};
var MUSC=function(t){return t==="muscu"||t==="pdc"};
function drapeaux(e){var o={};if(e.sup)o.sup=true;if(e.pyr)o.pyr=Array.isArray(e.pyr)?e.pyr.slice(0,12):true;if(e.fin==="d"||e.fin==="r")o.fin=e.fin;return o}
// séries d'un exercice fait → réglage d'une séance type
function gabarit(e,toutes){var w=(e.series||[]).filter(function(s){return s.k!=="e"&&(toutes||s.ok)}),der=w[w.length-1],fin=der&&(der.k==="d"||der.k==="r")?der.k:null,n=w.filter(function(s){return s.k!=="d"&&s.k!=="r"}).length;
  return Object.assign(drapeaux({sup:e.sup,pyr:e.pyr,fin:fin}),{series:(fin?n:w.length)||e.series.length||1})}
function groupe(i){var X=S.live.exos,a=i,b=i;if(X[i].f)return[i,i];while(a>0&&X[a-1].sup&&!X[a-1].f)a--;while(X[b].sup&&X[b+1]&&!X[b+1].f)b++;return[a,b]}
function methodesDe(e,i){var g=groupe(i),k=[],a=function(x){return e.series.some(function(s){return s.k===x})};
  if(g[1]>g[0])k.push(g[1]-g[0]>1?"triset":"superset");
  if(MUSC(e.t)){if(e.pyr)k.push("pyra");if(a("d"))k.push("degr");if(a("r"))k.push("rp");if(!k.length)k.push("norm");if(a("e"))k.push("echauf")}
  return k}
// « Superset : », « Curl 3 x 12 + Triceps 3 x 12 », « (superset) » : chaque ligne qui s'enchaîne avec la suivante reçoit la marque {sup}
var R_SUP=/\(?\s*\b(super|bi|tri)[\s-]?sets?\b\s*\)?/i;
function marqueSup(L){var out=[],att=0,suite=0,rec="",pose=function(l,plus){out.push(l+(plus?" {sup}":""))};
  (L||[]).forEach(function(l0){var l=String(l0||"").replace(/\s*\|\s*/g," ").replace(/\s+/g," ").trim(),m=R_SUP.exec(l);
    if(m){var n=/tri/i.test(m[1])?3:2,x=l.replace(m[0]," ").replace(/\s+/g," ").replace(/^[\s:.\-–•·*]+|[\s:.\-–]+$/g,""),pp=x.split(/\s*\+\s*|\s+\/\s+/).filter(function(y){return y.trim()});
      var rp=/(?:r[ée]cup\S*|repos)\s*:?\s*\d+\s*(?:min|mn|sec|s|')?(?:\s*\d{1,2}(?!\d))?/i.exec(x),vide=x.replace(rp?rp[0]:"","").replace(/^(?:bloc|partie|n°|num[ée]ro)\s*/i,"").replace(/[\d\s:.,\-–()°]/g,"");
      if(!vide){att=n;rec=rp?" "+rp[0]:"";suite=0;return}
      if(pp.length>1){pp.forEach(function(y,j){pose(y,j<pp.length-1)});att=suite=0;return}
      if(suite>0)suite--;else suite=n-1;pose(x,suite>0);return}
    if(att&&/\d/.test(l)){att--;pose(l+(att?"":/repos|r[ée]cup/i.test(l)?"":rec),att>0);return}
    out.push(l0)});
  if(out.length&&/\{sup\}$/.test(out[out.length-1]))out[out.length-1]=out[out.length-1].replace(/ \{sup\}$/,"");
  return out}
function ligneExo(l){var t=String(l||""),o={},m,liste=null;
  if(/\{sup\}/.test(t)){o.sup=true;t=t.replace(/\{sup\}/g," ")}
  if(m=/\(?\s*[+,]?\s*(?:derni[èe]re\s+s[ée]rie\s+)?(?:en\s+)?(?:d[ée]gressi(?:f|ve)s?|drop[\s-]?sets?)\s*(?:(?:sur|[àa])\s+la\s+(?:derni[èe]re(?:\s+s[ée]rie)?|fin))?\s*\)?/i.exec(t)){o.fin="d";t=t.replace(m[0]," ")}
  else if(m=/\(?\s*[+,]?\s*(?:derni[èe]re\s+s[ée]rie\s+)?(?:en\s+)?rest[\s-]?pause\s*(?:(?:sur|[àa])\s+la\s+(?:derni[èe]re(?:\s+s[ée]rie)?|fin))?\s*\)?/i.exec(t)){o.fin="r";t=t.replace(m[0]," ")}
  if(m=/\(?\s*(?:en\s+)?\bpyramid(?:e|al|ale)\b\s*\)?/i.exec(t)){o.pyr=true;t=t.replace(m[0]," ")}
  if(m=/(?:\d+\s*(?:x|×|s[ée]ries?(?:\s+de)?)\s*)?(\d+(?:\s*[-\/,–]\s*\d+){2,})(?:\s*(?:reps?|r[ée]p[ée]titions?)(?![a-zà-ÿ]))?/i.exec(t)){liste=m[1].split(/\D+/).map(Number);
    var desc=liste.every(function(x,i){return x>0&&(!i||x<liste[i-1])});if(o.pyr||desc&&liste[liste.length-1]>=4){o.pyr=liste.slice(0,12);t=t.replace(m[0]," "+liste.length+" x "+Math.min.apply(null,liste)+" reps ")}else liste=null}
  var ns=/^(\D*?)(\d+)\s*s[ée]ries?(\D*)$/i.exec(t),e=ns?{series:+ns[2],rmin:null,rmax:null,duree:null,recup:null,nom:(ns[1]+" "+ns[3]).replace(/\s+/g," ").trim()}:ligneExo0(t); // « Squat 4 séries » : le s n'est pas des secondes
  if(!e)return null;if(e.nom)e.nom=e.nom.replace(/\(\s*\)/g,"").replace(/[\s+:,\-–]+$/,"").trim();
  if(liste){e.rmin=Math.min.apply(null,liste);e.rmax=Math.max.apply(null,liste)}return Object.assign(e,o)}
function ligneExo0(l){
  var t=String(l||"").replace(/\s*\|\s*/g," ").replace(/\s+/g," ").trim();if(!/\d/.test(t))return null;
  var e={series:null,rmin:null,rmax:null,duree:null,recup:null},m;
  var R=/(?:r[ée]cup(?:[ée]ration)?|repos)\s*:?\s*(\d+(?:[.,]\d+)?)\s*(min|mn|sec|s|'|")?/i;
  if(m=t.match(R)){e.recup=Math.round(secondesDe(num(m[1]),m[2]||"s"));t=t.replace(m[0]," ")}
  // séries × répétitions ou séries × durée : « 4 x 8 », « 4x8-10 », « 3 x 45 sec », « 5 × 1 min »
  if(m=t.match(/(\d+)\s*[x×]\s*(\d+)(?:\s*(?:-|à|a)\s*(\d+))?\s*(min|mn|sec|secondes?|s\b|'|"|reps?|r[ée]p[ée]titions?|rep)?/i)){
    e.series=+m[1];var u=(m[4]||"").toLowerCase();
    if(/^(min|mn|sec|s|'|")/.test(u)&&!/^r/.test(u))e.duree=Math.round(secondesDe(+m[2],u));else{e.rmin=+m[2];e.rmax=m[3]?+m[3]:+m[2]}
    t=t.replace(m[0]," ")}
  else if(m=t.match(/(\d+)\s*(?:s[ée]ries?|tours?|rounds?)\s*(?:de\s*)?(\d+)\s*(min|mn|sec|secondes?|s\b|'|"|reps?|r[ée]p[ée]titions?)?/i)){
    e.series=+m[1];var u2=(m[3]||"").toLowerCase();
    if(/^(min|mn|sec|s|'|")/.test(u2))e.duree=Math.round(secondesDe(+m[2],u2));else{e.rmin=+m[2];e.rmax=+m[2]}
    t=t.replace(m[0]," ")}
  else if(m=t.match(/(\d+(?:[.,]\d+)?)\s*(min|mn|sec|secondes?|s\b|'|")/i)){e.series=1;e.duree=Math.round(secondesDe(num(m[1]),m[2]));t=t.replace(m[0]," ")}
  else if(m=t.match(/(\d+)\s*(reps?|r[ée]p[ée]titions?|fois)\b/i)||t.match(/(?:^|\s)(\d{1,3})\s*$/)||t.match(/^(\d{1,3})(?=\s+\D)/)){e.series=1;e.rmin=e.rmax=+m[1];t=t.replace(m[0]," ")}
  else return null;
  var nom=t.replace(/[:;\-–—,.]+\s*$/,"").replace(/^\s*[\-–—•·*\d.)]+\s*/,"").replace(/\s+/g," ").trim();
  e.nom=nom.length<2?"":nom;return e}
// Page de séance écrite librement (26/12, page MMA du coaching de Sami) : circuit « 100 squat / 100 pompes », durée entre parenthèses, liste de noms.
// Sans circuit ni liste de noms, rend [] et la lecture d'avant s'applique.
function exosPage(lignes){var L=(lignes||[]).map(function(l){return String(l||"").replace(/\s*\|\s*/g," ").replace(/\s+/g," ").trim()}).filter(Boolean),K=[],saute=false;
  for(var i=0;i<L.length;i++){var k=norm(L[i]);
    if(/^nota bene/.test(k))break;
    if(ECHAUF_EXCLU.test(k)){saute=true;continue}
    if(/^(seance|bloc|partie|circuit|retour au calme|etirements?|programme)\b/.test(k)||/^(debutant|intermediaire|avance|confirme)$/.test(k)){saute=false;continue}
    if(saute)continue;
    if(!/\//.test(L[i])&&/\b(tu|ta|ton|tes|on|est|fait|faire|vas|les)\b/.test(k)&&k.split(" ").length>4)continue; // phrase du coach
    K.push(L[i])}
  var out=[],i2=0,particulier=false;
  while(i2<K.length){var l=K[i2];
    if((l.match(/\//g)||[]).length>1){var t=l;while(K[i2+1]&&/\//.test(K[i2+1]))t+=" "+K[++i2];i2++;
      var att="",der=null,c=[];t.split("/").forEach(function(x){x=x.trim();if(!x)return;if(/^\d+$/.test(x)){att=x;return}
        if(att){x=att+" "+x;att=""}var m=x.match(/^(\d+)\s+(.*)$/);
        if(m){der={nom:m[2],type:"pdc",series:1,rmin:+m[1],rmax:+m[1]};c.push(der)}else if(der)der.nom+=" "+x});
      if(c.length>1){out=out.concat(c);particulier=true}continue}
    if(/\d/.test(l)){var e=ligneExo(l);if(e&&e.nom){e.nom=e.nom.replace(/\(\s*\)/g,"").trim();if(e.duree&&!infoExo(e.nom))e.type="temps";out.push(e)}i2++;continue}
    var r=[];while(K[i2]&&!/\d/.test(K[i2])&&!/\//.test(K[i2])&&norm(K[i2]).split(" ").length<6)r.push(K[i2++]);
    if(!r.length){i2++;continue}
    if(r.length>2){particulier=true;r.forEach(function(n){out.push({nom:n,type:infoExo(n)?infoExo(n).t:/technique|mma|sparring|shadow|lutte|grappling/i.test(n)?"combat":"temps",series:1})})}
    else if(!/^\d/.test(K[i2]||""))continue;else return []}
  return particulier?out.map(function(e){e.nom=e.nom.charAt(0).toUpperCase()+e.nom.slice(1).toLowerCase();return e}):[]}
function seancesParCode(co,plan){
  var S0=co&&co.infos&&co.infos.sport&&co.infos.sport.seances;if(!S0||!S0.length)return null;S0=S0.filter(Boolean).map(function(x){return{nom:x.nom,exercices:marqueSup(x.exercices)}});
  var res=[];
  for(var i=0;i<plan.seances.length;i++){var n=norm(plan.seances[i].nom),seul=litTitre(plan.seances[i].nom);
    var pp=S0.filter(function(x){return x&&norm(x.nom)===n}),p=pp[0]||S0.filter(function(x){var k=norm(x&&x.nom||"");return k&&(k.indexOf(n)>=0||n.indexOf(k)>=0)})[0];
    if(!p){if(seul&&seul.e){res.push({nom:plan.seances[i].nom,exercices:[seul.e]});continue}return null} // « Footing 45 min » écrit directement dans le planning
    var fm=[];(pp.length?pp:[p]).forEach(function(x){fm=fm.concat(exosFormats((x.exercices||[]).map(function(l){return String(l||"").replace(/\s*\|\s*/g," ").replace(/\s+/g," ").trim()}).filter(Boolean),plan.seances[i].nom))});
    if(fm.length){res.push({nom:plan.seances[i].nom,exercices:fm});continue}
    var libre=[];(pp.length?pp:[p]).forEach(function(x){libre=libre.concat(exosPage(x.exercices))}); // plusieurs pages pour la même séance : à la suite
    if(libre.length>2){res.push({nom:plan.seances[i].nom,exercices:libre});continue}
    var ex=[],att=null;
    (p.exercices||[]).forEach(function(l){var e=ligneExo(l);
      if(e){if(!e.nom&&att)e.nom=att;if(e.nom)ex.push(e);att=null}
      else if(!/\d/.test(l))att=String(l).replace(/\s*\|\s*/g," ").trim()}); // une ligne de nom seule, suivie de ses chiffres
    if(ex.length<2)return null;
    res.push({nom:plan.seances[i].nom,exercices:ex})}
  return res}
// « Footing 45 min » dans le planning : la séance s'appelle Footing, la durée est déjà à l'intérieur (Sami, 27/12)
function nomSeance(n){var q=litTitre(n);return q&&q.e&&(FORMATS[q.e.f].g==="endu"||q.e.f==="mobi")&&q.e.f!=="loisir"?FORMATS[q.e.f].n:n}
function importCoach(forcer){
  var co=coachEnCours();if(!co||coachEnVol)return;var ver=String(co.version||"1.0"),cle=ver+"|"+IMPORT_V;
  if(!forcer&&(S.prefs.coachFait||{})[cle])return;
  var plan=planningDe(co);if(!plan.seances.length)return;
  var parCode=null;try{parCode=seancesParCode(co,plan)}catch(_){parCode=null}
  if(!parCode&&!sample){S.coachEtat="The AI isn't available right now: check your connection and try again.";rendre();return}
  coachEnVol=true;S.coachEtat="lecture";rendre();var rate=null;
  var noms=plan.seances.map(function(x){return x.nom}),texte="";
  var lireTexte=parCode?null:(co.pdf&&co.pdf.id&&window.__texteCoachingML)?window.__texteCoachingML(co.pdf.id).catch(function(){return""}):Promise.resolve("");
  (parCode?Promise.resolve(""):lireTexte).then(function(t){if(parCode)return {seances:parCode};texte=t&&t.replace(/=== PAGE \d+ ===/g,"").trim().length>300?pagesSport(t,noms):"";
    var source=texte?"TEXTE DU PDF (page par page ; \" | \" sépare les colonnes d'un tableau) :\n"+texte:"INFOS DU COACHING (le PDF n'a pas de texte lisible) :\n"+JSON.stringify(co.infos||{});
    var forme='{"seances":[{"nom":"<nom exact de la liste>","page":3,"exercices":[{"nom":"Squat","type":"muscu","series":4,"rmin":8,"rmax":10,"recup":90},{"nom":"Gainage","type":"temps","series":3,"duree":45}]}]}';
    var regles="Règles :\n- Chaque séance de la liste a sa propre page (ou son propre bloc) dans le coaching, dont le titre porte son nom ou un nom très proche (accents, majuscules, pluriel, abréviation). Lis le contenu de CETTE page seulement.\n"+
      "- Reprends tout ce que la page demande, dans l'ordre, exercice par exercice, sans rien inventer et sans rien oublier (circuits, séries de 100, rounds, retour au calme compris).\n"+
      "- EXCLUS toujours l'échauffement articulaire et l'échauffement cardio-vasculaire (ni comme exercice, ni dans les consignes) : l'élève ne les note jamais.\n"+
      "- type : \"muscu\" (charge × répétitions), \"pdc\" (répétitions au poids du corps), \"temps\" (tenue ou durée en secondes : gainage, mobilité, étirement), \"cardio\" (course, corde, vélo…), \"combat\" (rounds, technique, sac, shadow, sparring).\n"+
      "- series = nombre de séries ; rmin/rmax = répétitions (une seule valeur: rmin = rmax ; “100 pompes” = rmin 100) ; duree = secondes par série (temps, rounds, cardio) ; recup = repos en secondes. null si ce n'est pas écrit.\n"+
      "- note = une consigne du coach pour cet exercice qui apporte une info en plus (technique, tempo, charge, placement), avec ses mots, courte. null si elle ne fait que redire les séries, répétitions ou durées (ex. “Série de 100”: null). consigne = la consigne générale de la séance, ou null.\n"+
      "- Si aucune page ne correspond à une séance : trouve = false, exercices = [] (n'invente pas son contenu).\n"+
      "- Réponse courte, pour aller vite (08/12/2026): n'écris PAS les clés qui valent null (une clé absente vaut null), ni “trouve” quand il vaut true, et écris le JSON sur une seule ligne, sans espaces ni retours à la ligne.\n"+
      "- Réponds pour CHAQUE nom de la liste, avec le nom recopié à l'identique. UNIQUEMENT un objet JSON valide, sans texte autour, de la forme :\n"+forme;
    var p1="Coaching Premium d'un élève de Muslim Life (coach : Ibn Jawad). Voici la liste des séances de son planning :\n"+JSON.stringify(noms)+"\n\n"+regles+"\n\n"+source;
    // type « seances » nommé (08/12) : la seconde lecture n'était reconnue par aucun type, d'où « Cette demande d'IA n'existe pas dans l'app »
    // une seule lecture (Sami, 08/12 : « prend 10 ans ») : la seconde lecture de vérification relisait tout le PDF une deuxième fois
    return sample(p1,{modelTier:"default",carnetType:"seances"}).then(function(r){return lireJSON(r)})})
  .catch(function(e){if(!S.routines.some(function(r){return r.source==="coach"&&r.coachVersion!==ver}))throw e;rate=e;return{seances:[]}}) // lecture ratée d'un nouveau coaching : ses séances remplacent quand même celles de l'ancien (26/12)
  .then(function(out){
    var res=out.seances||[];
    var routs=plan.seances.map(function(ps,i){var m=res.filter(function(x){return x&&norm(x.nom)===norm(ps.nom)})[0]||res.filter(function(x){return x&&x.nom&&(norm(x.nom).indexOf(norm(ps.nom))>=0||norm(ps.nom).indexOf(norm(x.nom))>=0)})[0];
      var ex=m&&m.trouve!==false?(m.exercices||[]).map(propreExo).filter(Boolean):[];
      return{type:"routine",nom:nomSeance(ps.nom).slice(0,60),jours:ps.jours,source:"coach",coachVersion:ver,ordre:i,consigne:m&&m.consigne?String(m.consigne).slice(0,300):"",page:m&&m.page||null,
        aCompleter:!ex.length,exos:ex.map(function(e){return e.f?e:Object.assign(drapeaux(e),{nom:e.nom,t:e.t,series:e.series||(e.t==="muscu"||e.t==="pdc"?3:1),rmin:e.rmin,rmax:e.rmax,duree:e.duree,recup:e.recup,note:e.note})}),maj:new Date().toISOString()}});
    var vieilles=S.routines.filter(function(r){return r.source==="coach"});
    // « Relire mon coaching » : les jours changés par l'élève restent ; un nouveau coaching apporte les siens
    routs.forEach(function(r){var v=vieilles.filter(function(x){return x.joursPerso&&x.coachVersion===ver&&norm(x.nom)===norm(r.nom)})[0];if(v){r.jours=v.jours||[];r.joursPerso=true}});
    return Promise.all(vieilles.map(function(r){return effacer(r.id).catch(function(){})})).then(function(){
      S.routines=S.routines.filter(function(r){return r.source!=="coach"});
      return Promise.all(routs.map(function(r,i){var id="routine-coach-"+ver.replace(/\W/g,"")+"-"+i;return sauver(id,r).then(function(){r.id=id;S.routines.push(r)})}))})})
  .then(function(){if(rate)throw rate;S.prefs.coachFait=S.prefs.coachFait||{};S.prefs.coachFait[cle]=true;sauverPrefs();
    var manq=S.routines.filter(function(r){return r.source==="coach"&&r.aCompleter}).map(function(r){return r.nom});
    S.coachEtat=""})
  .catch(function(e){S.coachEtat="I couldn't read the workouts in your coaching ("+(e&&e.message||"erreur")+")."})
  .then(function(){coachEnVol=false;rendre()})}

// ───── formats d'entraînement (Sami, 26/12) : CrossTraining et endurance, chacun avec son chrono, son score et son descriptif ─────
// Liste et descriptifs validés par Sami (claude/carnet_types_entrainement.md) : ne pas en ajouter ni les reformuler sans lui.
// Un exercice de ce genre porte f (format), p (réglages), mvts (mouvements) et une seule série : le score.
// t du score : fct (temps, le plus court gagne) · amrap (reps totales) · amrapt (tours) · tenu (minutes ou répétitions tenues) · pdc (reps) · muscu (kg) · cardio (min + km)
var FORMATS={
fortime:{n:"For Time",s:"against the clock",d:"You have a set amount of work. Finish it as fast as you can. Your score: your time.",g:"cross",p:["limite"]},
rft:{n:"RFT",s:"Rounds For Time, against the clock",d:"The same round, repeated several times, as fast as you can. Your score: your total time.",g:"cross",p:["tours","limite"]},
chipper:{n:"Chipper",s:"one long list",d:"Lots of reps, only once. Finish one exercise before moving to the next. Your score: your time.",g:"cross",p:["limite"]},
amrap:{n:"AMRAP",s:"As Many Rounds/Reps As Possible",d:"The time is set. Do as much as you can before it ends. Your score: your rounds and reps.",g:"cross",p:["duree"]},
ladder:{n:"Ladder",s:"reps go up or down",d:"The reps go up or down each round. Your score: your time, or your reps if the duration is set.",g:"cross",p:["duree"]},
emom:{n:"EMOM",s:"Every Minute On the Minute",d:"At the start of each minute, do your reps. The time left is your rest. Your score: the minutes you held.",g:"cross",p:["duree","chaque"]},
deathby:{n:"Death by",s:"until you fail",d:"1 rep the first minute, 2 the second, 3 the third… You stop when you can't finish within the minute. Your score: the last minute you completed.",g:"cross",p:[]},
tabata:{n:"Tabata",s:"20 s all out, 10 s rest",d:"8 times in a row, 4 minutes in total. Your score: your reps.",g:"cross",p:["tours","effort","repos"]},
circuit:{n:"Circuit training",s:"work and rest",d:"You go from one exercise to the next with set work and rest times. Your score: your reps.",g:"cross",p:["tours","effort","repos"]},
rm1:{n:"1RM",s:"One Rep Max, your heaviest single rep",d:"The heaviest load you can lift once, with clean form. Warm up well and have someone spot you. Your score: the kilos.",g:"cross",p:[]},
rounds:{n:"Rounds",s:"",d:"You go round after round, with a rest between each one. Your score: the rounds you held.",g:"combat",p:["tours","round","repos"]},
mobi:{n:"Mobility",s:"",d:"You move from one position to the next, without forcing and while breathing. Your score: your mobility time.",d2:"You move from one position to the next, without forcing and while breathing. Your score: the exercises you held.",g:"mobi",p:["duree","change"]},
footing:{n:"Easy run",s:"",d:"Run at a pace where you can still talk. Your score: your distance and your pace.",g:"endu",p:["duree","km"]},
marche:{n:"Walk",s:"",d:"Walk briskly, without stopping. Your score: your distance and your time.",g:"endu",p:["duree","km"]},
velo:{n:"Bike",s:"",d:"Ride at a steady pace. Your score: your distance and your time.",g:"endu",p:["duree","km"]},
natation:{n:"Swimming",s:"",d:"Swim at your own pace. Your score: your distance and your time.",g:"endu",p:["duree","km"]},
frac:{n:"Intervals",s:"",d:"You alternate fast and easy, several times. Your score: the repetitions you held.",g:"endu",p:["tours","effort","metres","repos"]},
cooper:{n:"Half Cooper",s:"6-minute test",d:"Run as far as you can in 6 minutes. Your score: your distance.",g:"endu",p:[]},
loisir:{n:"Leisure sport",s:"",d:"The sport you enjoy, at your own pace. Your score: your time.",g:"endu",p:["duree"]}};
var REGL={change:["Change every (s)","optional"],round:["Round length (min)",""],limite:["Time cap (min)","optional"],duree:["Duration (min)",""],chaque:["Every (min)","1"],tours:["Repetitions",""],effort:["Work (s)",""],repos:["Rest (s)",""],metres:["Or distance (m)","e.g. 400"],km:["Distance (km)","optional"]};
function nomFmt(f){var F=FORMATS[f];return F.n+(F.s?" ("+F.s+")":"")}
function sTxt(s){return s>=60&&s%60===0?s/60+" min":s>60?chrono(s):s+" s"}
function titreF(e){var p=e.p||{},f=e.f,n=FORMATS[f].n,m=p.duree?" "+fx(p.duree)+" min":"";
  if(f==="mobi")return n;
  if(f==="rounds")return n+(p.round?" "+(p.tours||1)+" x "+fx(p.round)+" min":p.tours?" x "+p.tours:"");
  if(f==="rft")return(p.tours?p.tours+" ":"")+n;
  if(f==="emom")return(p.chaque>1?"E"+fx(p.chaque)+"MOM":n)+m;
  if(f==="amrap"||f==="ladder")return n+m;
  if(f==="tabata"||f==="circuit")return n+(p.effort?" "+(p.tours||1)+" x "+p.effort+"/"+(p.repos||0):p.tours?" "+p.tours+" x":"");
  if(f==="frac")return(p.alt?"Run / walk":n)+(p.metres?" "+(p.tours||1)+" x "+fx(p.metres)+" m":p.effort?" "+(p.tours||1)+" x "+(p.effort<60&&(p.repos||0)<60?p.effort+"/"+(p.repos||0):sTxt(p.effort)+(p.repos?" / "+sTxt(p.repos):"")):"");
  return n}
function nomExoF(e){var F=FORMATS[e.f],m=(e.f==="mobi"?(e.t||typeF(e))==="exos"?e.mvts.map(function(x){return mobiLigne(x).nom}):[]:e.mvts||[]).join(", ");
  if(e.f==="loisir")return(m?m.charAt(0).toUpperCase()+m.slice(1):F.n).slice(0,70);
  if(e.f==="rm1")return("1RM"+(m?" "+m:"")).slice(0,70);
  return(titreF(e)+(F.g!=="endu"&&m?(e.f==="deathby"?" ":": ")+m:"")).slice(0,70)}
function repsTour(e){var n=0,ok=(e.mvts||[]).length>0;(e.mvts||[]).forEach(function(m){var x=/^(\d+)\s+(?!min|sec|s\b|m\b|km|x\b)/i.exec(m);if(x)n+=+x[1];else ok=false});return ok?n:0}
function typeF(e){var f=e.f,p=e.p||{};
  return f==="fortime"||f==="rft"||f==="chipper"?"fct":f==="ladder"?(p.duree?"pdc":"fct"):f==="amrap"?(repsTour(e)?"amrap":"amrapt"):f==="emom"||f==="deathby"?"tenu":f==="tabata"||f==="circuit"?"pdc":f==="mobi"?(!p.duree&&(e.mvts||[]).some(function(m){return mobiLigne(m).d})?"exos":"cardio"):f==="rounds"?"rounds":f==="rm1"?"muscu":f==="frac"&&(p.metres||p.effort)?"tenu":"cardio"}
function baseF(f,p,mvts){var e={f:f,p:p||{},mvts:mvts||[]};if(f==="tabata"){e.p.tours=e.p.tours||8;e.p.effort=e.p.effort||20;if(e.p.repos==null)e.p.repos=10}
  e.t=typeF(e);e.nom=nomExoF(e);e.series=1;return e}
function nouvelF(b){var e=baseF(b.f,clone(b.p||{}),(b.mvts||[]).slice());e.note=b.note||"";e.recup=null;e.series=[{k:"n",ok:false}];return e}
// Mobilité (Sami, 27/12) : un temps sur « Mobilité » = un chrono global ; un temps sur chaque exo = l'app les enchaîne, avec 5 s pour se placer.
var PLACE=5,R_MOBI=/(.+?)\s*[:(]?\s*(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?)\s*(minutes?|min|mn|secondes?|secs?|s|'|")(?![a-zà-ÿ])\s*((?:par|de\s+chaque|chaque)\s+(?:chaque\s+)?c[ôo]t[ée]s?|per\s+side|\/\s*c[ôo]t[ée]s?)?\)?/gi;
function mobiLigne(t){R_MOBI.lastIndex=0;var m=R_MOBI.exec(String(t||""));if(!m)return{nom:String(t||"").trim(),d:0,n:1};return{nom:m[1].trim(),n:Math.min(20,+m[2]||1),d:Math.min(3600,Math.round(num(m[3])*(/^(m|')/i.test(m[4])?60:1))),cote:!!m[5]}}
function mvtsMobi(l){var out=[],fin=0,m,net=function(x){return x.replace(/^[\s,;+:.\-–•·*)]+|[\s,;+:(\-–]+$/g,"").replace(/^(?:puis|et|ensuite)\s+/i,"").trim()};R_MOBI.lastIndex=0;
  while(m=R_MOBI.exec(l)){fin=R_MOBI.lastIndex;var n=net(m[1]);if(!n)continue;n=n.charAt(0).toUpperCase()+n.slice(1);
    out.push(n.slice(0,40)+" "+(+m[2]>1?m[2]+" x ":"")+m[3]+(/^(m|')/i.test(m[4])?" min":" s")+(m[5]?" per side":""))}
  var reste=net(String(l).slice(fin));if(reste)reste.split(/\s+\/\s+|\s*[+;]\s*|,\s+/).forEach(function(x){x=net(x);if(x)out.push((x.charAt(0).toUpperCase()+x.slice(1)).slice(0,60))});return out}
function litMobi(brut){var x=brut.replace(/^(?:s[ée]ance\s+(?:de\s+)?)?mobilit[ée]s?\s*/i,""),p={},m,der=false;
  if(m=/^\(?(?:de\s+|en\s+|[àa]\s+la\s+)?(fin|d[ée]but)(?:\s+de\s+(?:la\s+)?s[ée]ance)?\)?\s*/i.exec(x)){der=/^f/i.test(m[1]);x=x.slice(m[0].length)}
  if(m=/^[\s:,(\-–]*(?:pendant\s+|de\s+)?(\d+)\s*(?:h\s*(\d{1,2})?|(minutes?|min|mn|'))(?![a-zà-ÿ])\)?/i.exec(x)){p.duree=m[3]?+m[1]:+m[1]*60+(+m[2]||0);x=x.slice(m[0].length)}
  if(m=/[\s,(\-–]*(?:on\s+)?chang\S*(?:\s+(?:d'exo|de\s+position|de\s+mouvement))?\s+(?:toutes\s+les|tous\s+les|chaque)\s*(\d+)?\s*(minutes?|min|mn|secondes?|secs?|s|')(?![a-zà-ÿ])\)?/i.exec(x)){p.change=(+m[1]||1)*(/^(m|')/i.test(m[2])?60:1);x=x.replace(m[0]," ")}
  return{p:p,der:der,mvts:mvtsMobi(x)}}
// lecture d'une ligne du coaching : « Bloc 1 : EMOM 5 min », « Fractionné 10 x 30/30 », « Footing 45 min »
function sansAcc(s){return String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[’]/g,"'").replace(/×/g,"x")}
var U_="(h|min|mn|sec|secondes?|s|'|\")";
function enSec(n,u){u=String(u||"");return Math.round(num(n)*(u==="h"?3600:/^(m|')/.test(u)?60:1))}
function reglages(f,k){if(f==="mobi"){var lm=litMobi("mobilite "+k);return{p:lm.p,reste:lm.mvts.join(" ")}}var p={},m,reste=k,ote=function(x){reste=reste.replace(x," ")};
  if(m=/limite\s*(?:de\s*|:\s*)?(\d+)\s*(?:min|mn|')?/.exec(reste)||/time ?cap\s*:?\s*(\d+)\s*(?:min|mn|')?/.exec(reste)){p.limite=+m[1];ote(m[0])}
  if(m=/(?:repos|recup\w*)\s*:?\s*(?:de\s*)?(\d+)\s*(min|mn|sec|secondes?|s\b|')?\s*(\d{1,2}(?!\d))?/.exec(reste)){p.repos=enSec(m[1],m[2])+(m[3]&&/^(m|')/.test(m[2]||"")?+m[3]:0);ote(m[0])}
  if(f==="rounds"){if(m=new RegExp("(\\d+)\\s*(?:x|rounds?(?:\\s*(?:de|x))?)\\s*(\\d+(?:[.,]\\d+)?)\\s*"+U_+"?").exec(reste)){p.tours=+m[1];p.round=/^(s|")/.test(m[3]||"")?num(m[2])/60:num(m[2]);ote(m[0])}
    else if(m=/(\d+)\s*(?:rounds?|x)?/.exec(reste)){p.tours=+m[1];ote(m[0])}
    reste=reste.replace(/\brounds?\b/g," ");return{p:p,reste:reste}}
  if(f==="tabata"||f==="circuit"||f==="frac"){
    if(m=new RegExp("(?:(\\d+)\\s*(?:x|fois|tours?|rounds?|series?)\\s*(?:de\\s*)?)?(\\d+)\\s*"+U_+"?\\s*(?:d'effort\\s*|vite\\s*|course\\s*)?/\\s*(\\d+)\\s*"+U_+"?(?:\\s*(?:x|pendant)\\s*(\\d+))?").exec(reste)){
      var t=m[1]||m[6];if(t)p.tours=+t;p.effort=enSec(m[2],m[3]||m[5]);p.repos=enSec(m[4],m[5]||m[3]);ote(m[0])}
    else if(f==="frac"&&(m=/(\d+)\s*(?:x|fois)\s*(\d+(?:[.,]\d+)?)\s*(km|m|metres?)(?![a-z])/.exec(reste))){p.tours=+m[1];p.metres=num(m[2])*(m[3]==="km"?1000:1);ote(m[0])}
    else if(m=new RegExp("(\\d+)\\s*(?:x|fois)\\s*(\\d+)\\s*"+U_).exec(reste)){p.tours=+m[1];p.effort=enSec(m[2],m[3]);if(p.repos==null)p.repos=0;ote(m[0])}
    if(!p.tours&&(m=/(\d+)\s*(?:tours?|rounds?|fois|series?|x)(?![a-z])/.exec(reste))){p.tours=+m[1];ote(m[0])}
    if(f==="frac"&&/marche/.test(k)){p.alt=1;reste=reste.replace(/alternance|alterne[rz]?|course|marche|\bet\b|\/|-/g," ")}
    if(p.effort||p.metres||f!=="frac")return{p:p,reste:reste}}
  if(f==="rft"&&(m=/(\d+)\s*(?:x|tours?|rounds?)?/.exec(reste))){p.tours=+m[1];ote(m[0])}
  if(FORMATS[f].p.indexOf("duree")>=0||f==="frac"){
    if(m=/(\d+)\s*h\s*(\d{1,2})?(?![a-z])/.exec(reste)){p.duree=+m[1]*60+(+m[2]||0);ote(m[0])}
    else if(m=/(\d+(?:[.,]\d+)?)\s*(min(?:utes?)?|mn|')/.exec(reste)){p.duree=num(m[1]);ote(m[0])}}
  if(FORMATS[f].p.indexOf("km")>=0&&(m=/(\d+(?:[.,]\d+)?)\s*(km|m)(?![a-z])/.exec(reste))){p.km=num(m[1])/(m[2]==="m"?1000:1);ote(m[0])}
  return{p:p,reste:reste}}
var MOTS_F=[["deathby",/death ?by/],["emom",/\be(\d*)mom\b/],["amrap",/\bamrap\b/],["tabata",/\btabata\b/],["chipper",/\bchipper\b/],["rft",/\brft\b|(?:rounds?|tours?) (?:for time|contre la montre)/],["ladder",/\bladder\b|\bechelle\b/],["rm1",/\b1 ?rm\b|one rep max/],["fortime",/\bfor time\b|contre la montre/],["rounds",/^rounds?\b|^(?=\d+\s*rounds?\s*(?:de|x)?\s*\d+\s*(?:min|mn|'))|^(?=(?:shadow|sac\b|pattes? d'ours|paos?\b|sparring|lutte|grappling|jjb|clinch|boxe|mma|randori|technique).*\d+\s*(?:x|rounds?(?:\s*de)?)\s*\d+\s*(?:min|mn|'))/],["circuit",/circuit training|\bcircuit(?=.*\d+\s*(?:s|sec)?\s*\/\s*\d)/]];
var MOTS_E=[["cooper",/^(?:test )?demi ?-?cooper/],["frac",/^(?:fractionne|fartlek|alternance (?:de )?(?:course|marche))/],["loisir",/^sport loisir/],["footing",/^(?:footing|sortie longue|course progressive|course a pied|cotes\b|seuil\b)/]];
var MOTS_M=[["marche",/^marche(?= *$| *[:\d(]| rapide)/],["velo",/^velo(?= *$| *[:\d(])/],["natation",/^natation/],["footing",/^course(?= *$| *[:\d(])/]];
// dans : on est à l'intérieur d'un bloc CrossTraining, où « Vélo 500 m » est un mouvement et pas une séance
function litTitre(l,dans){var brut=String(l||"").replace(/^[\s\-–•·*]+/,""),pre=/^(?:bloc|partie)\s*\d*\s*[:.)\-–]?\s*/i,aBloc=pre.test(brut);brut=brut.replace(pre,"");
  brut=brut.replace(/^(?:cross ?-?training|crossfit|wod|metcon|finisher|endurance|cardio)\s*[:\-–]\s*/i,"");
  var k=sansAcc(brut),f=null,m=null;
  if(/^(?:seance (?:de )?)?mobilites?\b(?! articulaire)/.test(k)){var mo=litMobi(brut),em=baseF("mobi",mo.p,mo.mvts);if(mo.der)em.der=1;return{e:em,aBloc:aBloc}}
  MOTS_F.some(function(x){m=x[1].exec(k);if(m&&m.index<=14){f=x[0];return true}});
  if(!f)MOTS_E.concat(!dans||aBloc?MOTS_M:[]).some(function(x){m=x[1].exec(k);if(m){f=x[0];return true}});
  if(!f)return aBloc?{bloc:brut}:null;
  var k2=k.slice(0,m.index)+" "+k.slice(m.index+m[0].length);
  if(f==="rft"&&!/\brft\b/.test(m[0]))k2=k.replace(/for time|contre la montre/,"");
  k2=k2.replace(/\((?!\s*\d)[^)]*\)/g," "); // sens entre parenthèses
  var r=reglages(f,k2),mv=[];if(f==="emom"&&m[1])r.p.chaque=+m[1]||1;
  var reste=r.reste.replace(/\s+/g," ").replace(/^[\s:,.;\-–()]+|[\s:,.;\-–()]+$/g,"").replace(/^(?:de |du |des |d'|en |au |a )/,"").trim();
  if(f!=="footing"&&reste.length>1)mv=mvtsDe(rendAcc(reste,brut));
  if(f==="frac")mv=[];
  return{e:baseF(f,r.p,mv),aBloc:aBloc}}
function rendAcc(x,brut){var i=sansAcc(brut).indexOf(x);return i>=0&&sansAcc(brut).length===brut.length?brut.substr(i,x.length):x}
function mvtsDe(l){var att="",out=[];String(l).replace(/\{sup\}/g,"").split(/\s*(?:\/|\+|;)\s*|,\s+/).forEach(function(x){x=x.trim();if(!x)return;if(/^\d+$/.test(x)){att=x+" ";return}out.push((att+x).slice(0,60));att=""});return out}
// page de séance qui contient au moins un format : tout est repris dans l'ordre, bloc par bloc
function exosFormats(L,nomSeance,page){var out=[],cur=null,saute=false,vu=false,slash="",tete=0,att="";
  var vide=function(){if(slash&&cur){cur.mvts=cur.mvts.concat(mvtsDe(slash));}slash=""};
  var t0=nomSeance?litTitre(nomSeance):null;
  if(t0&&t0.e&&!Object.keys(t0.e.p).length&&L[0]&&!litTitre(L[0])){var r0=reglages(t0.e.f,sansAcc(L[0]));if(Object.keys(r0.p).length&&r0.reste.replace(/[\s:,.()\-–]/g,"").length<2)return exosFormats([nomSeance].concat(L),null,true)} // séance « Fractionné », page « 10 x 30/30 »
  for(var i=0;i<L.length;i++){var l=L[i],k=norm(l);if(/^nota bene/.test(k))break;
    if(ECHAUF_EXCLU.test(k)){vide();cur=null;saute=true;continue}
    var q=litTitre(l,cur&&FORMATS[cur.f].g!=="endu");
    if(q&&saute&&q.e&&FORMATS[q.e.f].g==="endu"&&!q.aBloc)continue; // échauffement cardio : jamais noté
    if(q){vide();saute=false;if(q.e){cur=q.e;vu=true;tete=i;out.push(cur);continue}
      cur=null;var b=ligneExo(q.bloc);if(b&&b.nom)out.push(b);continue}
    if(saute)continue;
    if(/^(seance|retour au calme|etirements?|programme)\b/.test(k)||/^(debutant|intermediaire|avance|confirme)$/.test(k)){vide();cur=null;continue}
    if(cur&&cur.f==="mobi"&&!(page&&!tete)&&!(t0&&t0.e&&t0.e.f==="mobi")&&!mvtsMobi(l).some(function(x){return mobiLigne(x).d})){var lx=ligneExo(l);if(lx&&lx.nom&&lx.rmin){cur=null;att=""}} // « Squat 4 x 8 » après la mobilité : retour à la musculation
    if(cur){if(!/\//.test(l)&&/\b(tu|ta|ton|tes|on|est|fait|faire|vas)\b/.test(k)&&k.split(" ").length>4)continue; // phrase du coach
      var vP=!Object.keys(cur.p).filter(function(x){return x!=="alt"}).length||cur.f==="tabata"&&!cur.mvts.length;
      if(vP&&/\d/.test(l)){var r=reglages(cur.f,sansAcc(l));if(Object.keys(r.p).length&&r.reste.replace(/[\s:,.()\-–]/g,"").length<2){Object.assign(cur.p,r.p);continue}}
      if(cur.f==="mobi"){cur.mvts=cur.mvts.concat(mvtsMobi(l));continue}
      if(/\//.test(l)||/\/\s*\d+\s*$/.test(slash)){slash+=" "+l;continue}vide();if(FORMATS[cur.f].g!=="endu"||cur.f==="loisir")cur.mvts=cur.mvts.concat(mvtsDe(l));else cur.note=((cur.note?cur.note+" ":"")+l).slice(0,240);continue}
    var e=ligneExo(l);if(e){if(!e.nom&&att)e.nom=att;if(e.nom)out.push(e);att=""}else if(!/\d/.test(l))att=l} // nom seul, chiffres à la ligne d'après
  vide();out=out.filter(function(x){return!x.der}).concat(out.filter(function(x){return x.der})); // « de fin de séance » : en dernier
  if(!vu&&t0&&t0.e){var b0=exosFormats([nomSeance].concat(L),null,true);return b0.length===1?b0:[]} // séance « Footing » dont la page ne redit pas le mot
  return vu?out.map(function(e){return e.f?Object.assign(baseF(e.f,e.p,e.mvts.slice(0,20)),{note:e.note||""}):e}):[]}
// ───── le chrono de chaque format ─────
// e.run = {t0, cumul, on, laps} : tout se calcule depuis l'heure de départ, donc juste après un écran verrouillé, une page rechargée ou une autre app
function ecoule(e){var r=e.run;return r?r.cumul+(r.on?(Date.now()-r.t0)/1000:0):0}
function segsF(e){var p=e.p||{},s=[],i,j,n;
  if(e.f==="emom"){var c=p.chaque||1;n=p.duree?Math.max(1,Math.floor(p.duree/c)):60;for(i=1;i<=n;i++)s.push({d:c*60,w:1,l:(c>1?"Round ":"Minute ")+i+(p.duree?" of "+n:"")});return s}
  if(e.f==="deathby"){for(i=1;i<=60;i++)s.push({d:60,w:1,l:"Minute "+i+": "+i+" rep"+(i>1?"s":"")});return s}
  if(e.f==="mobi"){
    if(p.duree){if(!p.change)return null;var N=(e.mvts||[]).map(function(m){return mobiLigne(m).nom}),tot=Math.round(p.duree*60);n=Math.ceil(tot/p.change);
      for(i=0;i<n;i++)s.push({d:Math.min(p.change,tot-i*p.change),w:1,l:N.length?N[i%N.length]+(i<n-1&&N.length>1?" · next "+N[(i+1)%N.length]:""):"Position "+(i+1)+" of "+n});return s}
    var M=(e.mvts||[]).map(mobiLigne).filter(function(m){return m.d});if(!M.length)return null;
    M.forEach(function(m){for(i=1;i<=m.n;i++)(m.cote?[", left side",", right side"]:[""]).forEach(function(c,z,T){s.push({d:m.d,w:1,q:m.nom+c,l:m.nom+c+(m.n>1?" · "+i+" of "+m.n:""),z:i===m.n&&z===T.length-1})})});
    return s.reduce(function(o,g,x){if(x)o.push({d:PLACE,w:0,l:"Next: "+g.q});o.push(g);return o},[])}
  if(e.f==="rounds"&&p.round){n=p.tours||1;for(i=1;i<=n;i++){s.push({d:Math.round(p.round*60),w:1,l:"Round "+i+" of "+n});if(p.repos&&i<n)s.push({d:p.repos,w:0,l:"Rest · "+i+" of "+n})}return s}
  if(!p.effort||["tabata","circuit","frac"].indexOf(e.f)<0)return null;
  var st=e.f==="circuit"&&e.mvts.length?e.mvts:[""],W=e.f==="frac"?(p.alt?["Run","Walk"]:["Fast","Easy"]):["Work","Rest"];n=(p.tours||1)*st.length;
  for(i=0;i<(p.tours||1);i++)for(j=0;j<st.length;j++){var c2=i*st.length+j+1;s.push({d:p.effort,w:1,l:(st[j]||W[0])+" · "+c2+" of "+n});if(p.repos&&(c2<n||e.f==="tabata"))s.push({d:p.repos,w:0,l:W[1]+(st[j]&&c2<n?" · next "+st[(j+1)%st.length]:" · "+c2+" of "+n)})}
  return s}
function dureeF(e){var p=e.p||{};return e.f==="mobi"?(p.duree||0)*60:e.f==="cooper"?360:(e.f==="amrap"||e.f==="ladder")&&p.duree?p.duree*60:0}
function phaseF(e){var x=ecoule(e),p=e.p||{},s=segsF(e);
  if(s){for(var i=0,a=0;i<s.length;i++){if(x<a+s[i].d)return{t:chrono(Math.ceil(a+s[i].d-x)),l:s[i].l,w:s[i].w,i:i,pc:(x-a)/s[i].d};a+=s[i].d}return{t:"0:00",l:"Done",w:1,i:s.length,fini:true,pc:1}}
  if(e.f==="frac"&&p.metres){var L=e.run.laps||[],n=L.length,z=n?L[n-1].b:0,dep=n?z+(p.repos||0):0;
    if(n>=(p.tours||1))return{t:chrono(x),l:"Done",i:99,w:1,fini:true,pc:1};
    if(x<dep)return{t:chrono(Math.ceil(dep-x)),l:"Rest · "+n+" of "+p.tours,w:0,i:n*2-1,pc:(x-z)/p.repos};
    return{t:chrono(x-dep),l:fx(p.metres)+" m · "+(n+1)+" of "+p.tours,w:1,i:n*2,dep:dep,pc:0}}
  var D=dureeF(e);if(D)return{t:chrono(Math.ceil(D-x)),l:"Time left",w:1,i:x>=D?1:0,fini:x>=D,pc:x/D};
  if(p.limite)return{t:chrono(x),l:"Time cap: "+fx(p.limite)+" min",w:1,i:x>=p.limite*60?1:0,fini:x>=p.limite*60,cap:true,pc:x/(p.limite*60)};
  return{t:chrono(x),l:p.duree?"Planned: "+fx(p.duree)+" min":"",w:1,i:p.duree&&x>=p.duree*60?1:0,pc:p.duree?x/(p.duree*60):0}}
function runF(){var L=S.live;if(!L)return-1;for(var i=0;i<L.exos.length;i++)if(L.exos[i].run&&L.exos[i].run.on)return i;return-1}
// App Android : chaque changement est programmé sur le téléphone, il sonne donc écran éteint (l'app installée doit avoir cette version)
function planNatif(e){var N=window.CarnetNatif;if(!N||!N.chronoPlan)return;
  try{if(!e||!e.run||!e.run.on){N.chronoStop();return}
    var x=ecoule(e),now=Date.now(),P=[],s=segsF(e),p=e.p||{},add=function(a,t){if(a>x+0.5&&P.length<200)P.push({t:Math.round(now+(a-x)*1000),titre:t,texte:e.nom})};
    if(s){var a=0;s.forEach(function(g,i){a+=g.d;add(a,s[i+1]?s[i+1].l:"Done")})}
    else if(e.f==="frac"&&p.metres){var h=phaseF(e);if(!h.w)add((e.run.laps[e.run.laps.length-1].b)+p.repos,"Go again · "+(e.run.laps.length+1)+" of "+p.tours)}
    else{var D=dureeF(e)||(p.limite||p.duree||0)*60;if(D)add(D,"Temps écoulé")}
    if(P.length)N.chronoPlan(JSON.stringify(P));else N.chronoStop()}catch(x2){}}
var bipF=null;
function lancerF(i){var e=S.live.exos[i],r=runF();if(r>=0&&r!==i){dire("A timer is already running: "+S.live.exos[r].nom);return}
  if(e.f==="amrap"&&!e.p.duree||e.f==="rounds"&&!e.p.round){feuilleF(e,function(b){remplaceF(i,b)});return}
  S.repos=null;S.chr=null;if(!e.run)e.run={cumul:0,laps:[]};e.run.t0=Date.now();e.run.on=true;e.res=false;bipF={e:e.nom,i:phaseF(e).i};eveil(true);planNatif(e);garder();rendre()}
function pauseF(i){var e=S.live.exos[i];if(!e.run)return;if(e.run.on){e.run.cumul=ecoule(e);e.run.on=false}else{e.run.t0=Date.now();e.run.on=true}planNatif(e);garder();rendre()}
function finirF(i,cap){var e=S.live.exos[i],s=e.series[0]||(e.series[0]={k:"n"}),x=Math.round(ecoule(e)),p=e.p||{},sg=segsF(e);
  ["sec","reps","cap","tenu","sur","min","tps"].forEach(function(k){delete s[k]});
  if(e.t==="fct"){if(cap)s.cap=1;else s.sec=x}
  else if(e.t==="amrap"||e.t==="amrapt"){s.tours=(e.run.laps||[]).length}
  else if(e.t==="exos"){var ax=0;s.tenu=0;s.sur=0;(sg||[]).forEach(function(g){ax+=g.d;if(g.z){s.sur++;if(x>=ax-0.5)s.tenu++}})}
  else if(e.t==="tenu"||e.t==="rounds"){if(!sg&&!p.metres){}else if(p.metres){s.tenu=(e.run.laps||[]).length;s.sur=p.tours||null;s.tps=(e.run.laps||[]).map(function(l){return Math.round(l.b-l.a)})}
    else{var n=0,a=0,tot=0;sg.forEach(function(g){a+=g.d;if(g.w){tot++;if(x>=a-0.5)n++}});s.tenu=n;if(e.f!=="deathby"&&(e.f!=="emom"||p.duree))s.sur=tot}}
  else if(e.t==="cardio")s.min=e.f==="cooper"?6:Math.max(0.1,Math.round(x/6)/10);
  e.run=null;e.res=true;planNatif(null);garder();rendre()}
function tourF(i){var e=S.live.exos[i];if(!e.run||!e.run.on)return;var x=ecoule(e),h=phaseF(e);
  if(e.p.metres&&e.f==="frac"){if(!h.w)return;e.run.laps.push({a:h.dep,b:x});bipF={e:e.nom,i:phaseF(e).i};planNatif(e);if(navigator.vibrate)try{navigator.vibrate(30)}catch(y){}
    if(e.run.laps.length>=(e.p.tours||1)){sonF(2);finirF(i);return}}
  else{e.run.laps.push({a:0,b:x});if(navigator.vibrate)try{navigator.vibrate(30)}catch(y){}
    if(e.f==="rft"&&e.p.tours&&e.run.laps.length>=e.p.tours){sonF(2);finirF(i);return}}
  garder();rendre()}
function sonF(w){son(w===2?[660,660,990]:w?[990,1320]:[520],w===2?0.16:0.14);if(navigator.vibrate)try{navigator.vibrate(w===2?[200,100,200]:w?[250]:[90])}catch(x){}}
function ticF(){var i=runF();if(i<0)return;var e=S.live.exos[i],h=phaseF(e),cache=document.hidden&&window.CarnetNatif&&window.CarnetNatif.chronoPlan;
  if(!bipF||bipF.e!==e.nom)bipF={e:e.nom,i:h.i};
  if(h.i!==bipF.i){bipF.i=h.i;if(!cache)sonF(h.fini?2:h.w)}
  if(h.fini){finirF(i,h.cap);return}
  if(S.vue!=="live"||!visible())return;var z=$("spF"+i);if(!z)return;
  z.querySelector(".t").textContent=h.t;z.querySelector(".l").textContent=h.l;z.classList.toggle("lent",!h.w);z.style.setProperty("--p",Math.min(100,Math.max(0,h.pc*100))+"%");
  var bt=z.parentNode.querySelector("[data-tour]");if(bt)bt.disabled=!h.w}
setInterval(ticF,200);
// ───── la carte pendant la séance ─────
var CH={tours:"Rounds",reps:"Reps",sec:"Time",tenu:"Held",kg:"Kilos",min:"Minutes",km:"Km",m:"Meters"};
function champsF(e){return e.t==="fct"?(e.series[0]&&e.series[0].cap?["reps"]:["mm","ss"]):e.t==="amrap"||e.t==="amrapt"?["tours","reps"]:e.t==="tenu"||e.t==="rounds"||e.t==="exos"?["tenu"]:e.t==="pdc"?["reps"]:e.t==="muscu"?["kg"]:e.f==="cooper"?["m"]:e.f==="loisir"||e.f==="mobi"?["min"]:["km","min"]}
function valF(s,c){return c==="mm"?(s.sec!=null?Math.floor(s.sec/60):null):c==="ss"?(s.sec!=null?s.sec%60:null):c==="m"?(s.km!=null?Math.round(s.km*1000):null):s[c]}
function poseF(e,c,v){var s=e.series[0];if(c==="mm"||c==="ss"){var a=s.sec||0;s.sec=c==="mm"?(v||0)*60+a%60:Math.floor(a/60)*60+Math.min(59,v||0)}else if(c==="m"){s.km=v?v/1000:null;s.min=6}else if(v==null)delete s[c];else s[c]=v}
function allure(s){if(!s.km||!s.min)return"";var a=Math.round(s.min*60/s.km);return chrono(a)+" /km"}
function complete(e){var s=e.series[0];if(e.t==="amrap")s.tot=(s.tours||0)*repsTour(e)+(s.reps||0);if(e.t==="muscu")s.reps=1;if(e.f==="footing")s.al=1;if(e.f==="cooper")s.co=1}
function infoResF(e){var s=clone(e.series[0]),x={t:e.t,f:e.f,mvts:e.mvts,series:[s]};complete(x);
  return e.t==="amrap"&&(s.tours||s.reps)?txtSerie(s,"amrap"):e.f==="footing"&&allure(s)?"Pace: "+allure(s):e.f==="cooper"&&s.km?"MAS (Maximal Aerobic Speed): "+fx(Math.round(s.km*100)/10)+" km/h":e.t==="tenu"&&s.tps&&s.tps.length?"Your times: "+s.tps.map(chrono).join(" · "):""}
function vFormat(e,i,plein){var F=FORMATS[e.f],s=e.series[0]||(e.series[0]={k:"n",ok:false}),direct=S.live.mode==="direct",h=histo(e.nom,S.live.id),der=h.length?h[h.length-1]:null;
  if(!plein&&s.ok&&S.deplie!==i)return'<div class="spExo fini"><div class="spExoT"><div class="g"><span class="nm">✓ '+esc(e.nom)+'</span><div class="mu">'+esc(txtSerie(s,e.t)+(e.t==="pdc"?" reps":""))+'</div></div><button type="button" class="spBtn2 mini" data-a="deplier" data-ex="'+i+'">Edit</button></div></div>';
  var o='<div class="spExo spFmt'+(plein?" focus":"")+'" data-ex="'+i+'"><div class="spExoT"><div class="g"><button type="button" class="nm spFn" data-a="fDesc" data-ex="'+i+'" aria-expanded="'+(S.fdesc===i)+'">'+esc(e.f==="loisir"||e.f==="rm1"?e.nom:titreF(e))+'<i>?</i></button>'+(F.s?'<div class="mu">('+esc(F.s)+')</div>':'')+'</div>'+
    '<button type="button" class="spIco" data-a="opts" data-ex="'+i+'" aria-label="Settings">⋯</button></div>';
  if(S.fdesc===i)o+='<div class="spCible spFd">'+esc(e.t==="exos"?F.d2:F.d)+'</div>';
  o+='<div class="spOpts'+(S.optsOuv===i?" on":"")+'"><div class="spRang" style="width:100%;margin:0"><button type="button" class="spBtn2 mini" data-a="fRegl" data-ex="'+i+'">Set up</button><button type="button" class="spBtn2 mini" data-a="monter" data-ex="'+i+'">↑ Move up</button><button type="button" class="spBtn2 mini" data-a="descendre" data-ex="'+i+'">↓ Move down</button><button type="button" class="spBtn2 mini ko" data-a="retirerExo" data-ex="'+i+'">Remove</button></div></div>';
  if(F.g!=="endu"&&e.f!=="rm1"&&e.mvts.length)o+='<ul class="spMv">'+e.mvts.map(function(m){return'<li>'+esc(m)+'</li>'}).join("")+'</ul>';
  if(e.f==="mobi"&&e.p.duree&&!e.run)o+='<p class="spSous spFs">'+fx(e.p.duree)+' min'+(e.p.change?' · change every '+sTxt(e.p.change):'')+'</p>';
  if(e.p.km)o+='<p class="spSous spFs">Planned: '+fx(e.p.km)+' km</p>';
  if(e.note)o+='<p class="spSous spFs">'+esc(e.note)+'</p>';
  if(der)o+='<div class="spCible"><span class="der" style="margin:0">Last time ('+dateC(der.date)+') : '+esc(resumeSeries(travail(der.series),e.t))+'</span></div>';
  if(e.run){var ph=phaseF(e),n=(e.run.laps||[]).length;
    o+='<div class="spFc'+(ph.w?"":" lent")+(e.run.on?"":" pause")+'" id="spF'+i+'" style="--p:'+Math.min(100,ph.pc*100)+'%"><b class="t">'+ph.t+'</b><span class="l">'+esc(ph.l)+'</span><i></i></div>';
    if(e.f==="frac"&&e.p.metres)o+='<button type="button" class="spBtn spFt" data-tour="1" data-a="fTour" data-ex="'+i+'"'+(ph.w&&e.run.on?"":" disabled")+'>Repetition done</button>';
    else if(e.f==="amrap"||e.f==="rft")o+='<button type="button" class="spBtn spFt" data-a="fTour" data-ex="'+i+'"'+(e.run.on?"":" disabled")+'>+1 round<small>'+n+(e.f==="rft"&&e.p.tours?" of "+e.p.tours:"")+'</small></button>';
    o+='<div class="spRang"><button type="button" class="spBtn2" data-a="fPause" data-ex="'+i+'">'+(e.run.on?"Pause":"Resume")+'</button><button type="button" class="spBtn2 fort" data-a="fFin" data-ex="'+i+'">'+(e.t==="fct"||F.g==="endu"&&e.t==="cardio"?"I'm done":"Stop")+'</button></div></div>';return o}
  if(e.res||s.ok||!direct||e.f==="rm1"){var cs=champsF(e);
    o+='<div class="spFr">'+cs.map(function(c){var v=valF(s,c);return'<label><span>'+(c==="mm"?"Min":c==="ss"?"Sec":c==="tenu"?(e.f==="mobi"?"Exercises held":e.f==="rounds"?"Rounds held":e.f==="emom"||e.f==="deathby"?"Minutes held":"Repetitions held"):CH[c])+'</span><input class="spIn" inputmode="decimal" data-fs="'+c+'" data-ex="'+i+'" value="'+(v!=null?fx(v):"")+'" placeholder="0"'+(s.ok?" disabled":"")+'></label>'}).join("")+((e.t==="tenu"||e.t==="rounds"||e.t==="exos")&&s.sur?'<em>of '+s.sur+'</em>':'')+'</div>';
    if(s.cap&&!s.ok)o+='<p class="spSous spFs">Time\'s up: enter the reps you did.</p>';
    o+='<p class="spFi" id="spFi'+i+'">'+esc(infoResF(e))+'</p>';
    if(!s.ok&&direct&&["footing","marche","velo","natation"].indexOf(e.f)>=0&&window.CarnetNatif&&window.CarnetNatif.chronoPlan&&window.__montreML)o+='<button type="button" class="spBtn2" style="width:100%;margin-bottom:8px" data-a="fMontre" data-ex="'+i+'">Get the distance from my watch</button>';
    o+=s.ok?'<button type="button" class="spBtn2" style="width:100%" data-a="fRouvre" data-ex="'+i+'">Edit</button>':'<button type="button" class="spBtn" data-a="fOk" data-ex="'+i+'">Confirm</button>';
    if(!s.ok&&direct&&e.f!=="rm1")o+='<button type="button" class="spLien spFl" data-a="fRefaire" data-ex="'+i+'">Restart the timer</button>';
    return o+'</div>'}
  return o+'<button type="button" class="spGo2 spFgo" data-a="fGo" data-ex="'+i+'"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>Start the timer</button><button type="button" class="spLien spFl" data-a="fSans" data-ex="'+i+'">Enter my score without the timer</button></div>'}
function validerF(i){var e=S.live.exos[i],s=e.series[0],vide=champsF(e).every(function(c){return!valF(s,c)});
  if((e.t==="tenu"||e.t==="rounds"||e.t==="exos")&&s.tenu!=null)vide=false;if(vide){dire("Enter your score");return}
  if((e.t==="amrap"||e.t==="amrapt")&&s.tours==null)s.tours=0;
  complete(e);s.ok=true;e.res=false;S.deplie=null;if(navigator.vibrate)try{navigator.vibrate(30)}catch(x){}
  var r=recordsDe(seanceDuLive()).filter(function(x){return x.nom===e.nom})[0];
  if(!S.liste&&S.focus===i){var nx=S.live.exos.findIndex(function(x,k){return k!==i&&(!x.series.length||x.series.some(function(y){return!y.ok}))});
    if(nx>=0){S.focus=nx;dire("Next: "+S.live.exos[nx].nom);setTimeout(function(){window.scrollTo(0,0)},50)}else dire("All done: tap Finish")}
  if(r){dire("Record · "+r.nom+" · "+r.val);son([880,1175,1568],0.09)}
  garder();rendre()}
// distance de la montre : la séance de Health Connect la plus proche de celle qu'on vient de faire
function montreF(i){var e=S.live.exos[i];dire("Looking for your workout on your watch…");
  window.__montreML.connecte(1).then(function(d){var l=(d.seances||[]).filter(function(x){return x.km>0}).sort(function(a,b){return b.fin-a.fin})[0];
    if(!l||!S.live||S.live.exos[i]!==e){dire("No workout with a distance today in Health Connect");return}
    e.series[0].km=l.km;e.series[0].min=Math.round((l.fin-l.debut)/6000)/10;garder();rendre();dire("Watch: "+fx(l.km)+" km")}).catch(function(x){dire(x&&x.message||"Watch unavailable")})}
function remplaceF(i,b){var n=nouvelF(b);n.note=S.live.exos[i].note||"";S.live.exos[i]=n;S.optsOuv=null;planNatif(null);garder();rendre()}
// ───── réglages d'un format (ajout, modification, séance type) ─────
function feuilleF(b,cb){var F=FORMATS[b.f],p=b.p||{},d=document.createElement("div");d.className="spPick";d.id="spFeu";
  var lab=b.f==="rm1"?"Exercise":b.f==="loisir"?"Which sport?":b.f==="mobi"?"Exercises (one per line)":b.f==="rounds"?"What? (one per line)":"Movements (one per line)";
  d.innerHTML='<div class="spPickIn" role="dialog"><div class="spPickH"><b class="spFeuT">'+esc(F.n)+'</b><button type="button" class="spBtn2" data-fe="x">Close</button></div>'+(F.s?'<p class="spSous spFs">('+esc(F.s)+')</p>':'')+'<p class="spFeuD">'+esc(F.d)+'</p>'+
    (F.p.length?'<div class="spFeuP">'+F.p.map(function(k){var r=REGL[k];return'<label><span>'+(k==="tours"&&b.f!=="frac"?(b.f==="rounds"?"Rounds":"Rounds"):r[0])+'</span><input inputmode="decimal" data-fp="'+k+'" value="'+(p[k]!=null?fx(p[k]):"")+'" placeholder="'+r[1]+'"></label>'}).join("")+'</div>':'')+
    (F.g!=="endu"||b.f==="loisir"?'<label class="spFeuM"><span>'+lab+'</span>'+(b.f==="rm1"||b.f==="loisir"?'<input data-fm="1" value="'+esc((b.mvts||[]).join(", "))+'" placeholder="'+(b.f==="rm1"?"Squat":"Tennis")+'">':'<textarea data-fm="1" rows="4" placeholder="'+(b.f==="mobi"?"Pigeon 2 x 45 s per side":b.f==="rounds"?"Heavy bag":"12 calories bike")+'">'+esc((b.mvts||[]).join("\n"))+'</textarea>')+'</label>':'')+
    '<button type="button" class="spBtn" data-fe="ok">Save</button></div>';
  document.body.appendChild(d);
  d.addEventListener("click",function(ev){if(ev.target===d){d.remove();return}var x=ev.target.closest("[data-fe]");if(!x)return;if(x.dataset.fe==="x"){d.remove();return}
    var q={};if(p.alt)q.alt=1;[].forEach.call(d.querySelectorAll("[data-fp]"),function(n){var v=num(n.value);if(v!=null&&v>=0&&(v>0||n.dataset.fp==="repos"))q[n.dataset.fp]=v});
    ["tours","effort","repos","change"].forEach(function(k){if(q[k]!=null)q[k]=Math.min(k==="tours"?100:3600,Math.round(q[k]))});if(q.duree)q.duree=Math.min(600,q.duree);
    if(b.f==="rounds"&&(!q.tours||!q.round)){dire(q.tours?"Enter the duration":"Enter the number of rounds");return}
    if(b.f==="amrap"&&!q.duree){dire("Enter the duration");return}
    if(q.metres)delete q.effort;if((q.effort||q.metres)&&!q.tours){dire("Enter the number of repetitions");return}
    var m=d.querySelector("[data-fm]"),mv=m?m.value.split(/\n/).map(function(t){return t.trim().slice(0,60)}).filter(Boolean).slice(0,20):b.mvts||[];if(b.f==="mobi")mv=mv.reduce(function(o,t){return o.concat(mvtsMobi(t))},[]);
    if(b.f==="rm1"&&!mv.length){dire("Enter the exercise");return}
    d.remove();cb(baseF(b.f,q,mv))})}

// ───── montage de la page ─────
[].slice.call(vue.children).forEach(function(el){if(!el.classList.contains("barrehaut"))el.setAttribute("data-spvieux","1"),el.hidden=true});
var app=document.createElement("div");app.id="spApp";vue.appendChild(app);
var toast=document.createElement("div");toast.className="spToast";document.body.appendChild(toast);
var barre=document.createElement("div");barre.className="spRepos";barre.hidden=true;document.body.appendChild(barre);
var tToast=null;function dire(t){toast.textContent=t;toast.classList.add("on");clearTimeout(tToast);tToast=setTimeout(function(){toast.classList.remove("on")},2800)}
function visible(){return !vue.hidden}

function rendre(){if(!visible())return;var y=window.scrollY;
  if(!S.charge){app.innerHTML='<div class="spCarte"><div class="spAtt"><span class="spRoue"></span>Opening the log…</div></div>';return}
  if(S.vue==="live"&&S.live)app.innerHTML=vLive();
  else if(S.vue==="fin"&&S.live)app.innerHTML=vFin();
  else if(S.vue==="exo"&&S.exo)app.innerHTML=vExo();
  else if(S.vue==="detail"&&S.detail)app.innerHTML=vDetail();
  else if(S.vue==="rout"&&S.rout)app.innerHTML=vRout();
  else if(S.vue==="fait"&&S.fait)app.innerHTML=vFait();
  else if(S.vue==="jours")app.innerHTML=vJours();
  else if(S.vue==="lexique")app.innerHTML=vLexique();
  else{S.vue="accueil";app.innerHTML=vAccueil()}
  var bh=vue.querySelector(".barrehaut");if(bh){bh.style.display=(S.vue==="live"||S.vue==="fin")?"none":"";
    // Sami (22/11) : dans une sous-page du carnet de sport, le bouton du haut revient à la page d'avant
    var rb=bh.querySelector(".retour");if(rb){if(rb.dataset.spOrig==null)rb.dataset.spOrig=rb.innerHTML;rb.innerHTML=S.vue==="accueil"?rb.dataset.spOrig:"← Back"}}
  window.scrollTo(0,y);majRepos();if(typeof chrRendre==="function")chrRendre()}
function aller(v){S.vue=v;rendre();window.scrollTo(0,0)}

// ───── accueil ─────
function vAccueil(){var h="";
  if(S.erreur)h+='<div class="spCarte"><p class="spVide">'+esc(S.erreur)+'</p></div>';
  // Sami (22/11) : une seule carte « Mes séances » ; celles du jour en haut, puis les autres
  var jn=JOURS[new Date().getDay()],rs=routinesTri(),fr=S.seances.filter(function(x){return x.date===auj()}).map(function(x){return x.routine});
  var rj=rs.filter(function(x){return(x.jours||[]).indexOf(jn)>=0}).sort(function(a,b){return(a.ordre||0)-(b.ordre||0)}),ra=rs.filter(function(x){return rj.indexOf(x)<0});
  var ligne=function(r){var ok=fr.indexOf(r.id)>=0,jour=rj.indexOf(r)>=0,d=derniereDe(r.id),info=r.exos.length?r.exos.length+" exercise"+(r.exos.length>1?"s":""):"exercises of your choice";
    if((r.jours||[]).length&&rj.indexOf(r)<0)info+=" · "+r.jours.map(function(j){return j.slice(0,3).toLowerCase()}).join(", ");
    if(d&&!ok)info+=" · last: "+dateC(d.date);
    return'<div class="spJx'+(ok?" ok":"")+'"><span class="g"><b>'+(ok?"✓ ":"")+esc(r.nom)+'</b><small>'+esc(info)+'</small></span>'+
      '<button type="button" class="spBtn2 mini" data-a="routine" data-r="'+esc(r.id)+'">View</button><button type="button" class="'+(ok||!jour?"spBtn2":"spBtn")+' mini" data-a="demarrer" data-r="'+esc(r.id)+'">'+(ok?"Repeat":"Start")+'</button>'+(ok?'':'<button type="button" class="spFaitB" data-a="fait" data-r="'+esc(r.id)+'" aria-label="Log a workout I already did"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg></button>')+
      '<button type="button" class="spX" data-a="rsupL" data-r="'+esc(r.id)+'" aria-label="Delete this workout">✕</button></div>'};
  h+=vHaut(rj,fr);
  // Sami (27/12) : « Relire » en petit à côté du titre ; Chrono et Lexique ensemble en bas, ce sont deux outils en plus
  h+='<div class="spCarte"><div class="spTitL"><h2 class="spT p">All my workouts</h2>'+(coachEnCours()&&S.coachEtat!=="lecture"?'<button type="button" class="spRelire" data-a="coach" aria-label="Re-read my coaching">↻ Re-read</button>':'')+'</div>';
  if(S.coachEtat==="lecture")h+='<div class="spAtt" style="margin-bottom:10px"><span class="spRoue"></span>I\'m reading the workouts in your coaching…</div>';
  else if(S.coachEtat)h+='<p class="spSous">'+esc(S.coachEtat)+' <button type="button" class="spLien" data-a="coach">Try again</button></p>';
  // 03/12 : la séance du jour est en grand en haut ; ici, toutes les séances types à la suite
  if(rs.length)h+='<div class="spListe">'+rj.concat(ra).map(ligne).join("")+'</div>';
  if(!rs.length&&S.coachEtat!=="lecture")h+='<p class="spVide">'+(coachEnCours()?"No workout templates yet.":"Upload your coaching in “My coaching” and its workouts show up here, ready to go.")+'</p>';
  h+='<div class="spRang"><button type="button" class="spBtn2" data-a="fait">+ Add a free workout</button></div>'+
    '<div class="spRang"><button type="button" class="spBtn2" data-a="nouvRout">+ New workout template</button></div>'+
    '<div class="spRang spOutils"><button type="button" class="spBtn2" data-a="chronoLibre">⏱ Timer</button><button type="button" class="spBtn2" data-a="lexique">Glossary</button></div></div>';
  h+=vExos();h+=vSemaine();
  // records
  var recs=[];seancesTri().slice(-30).forEach(function(se){recordsDe(se).forEach(function(r){if(r.quoi==="Volume")return;r.date=se.date;recs.push(r)})});recs=recs.reverse().slice(0,6);
  if(recs.length)h+='<div class="spCarte"><h2 class="spT p">Latest records</h2><div class="spListe">'+recs.map(function(r){
    return'<button type="button" class="spItem" data-a="exo" data-n="'+brut(r.nom)+'"><span class="g"><b>'+esc(r.nom)+'</b><small>'+esc(r.quoi)+' · '+dateC(r.date)+(r.det?" · "+esc(r.det):"")+'</small></span><span class="d"><b>'+esc(r.val)+'</b></span></button>'}).join("")+'</div></div>';
  h+=vHistorique();
  return h}
// Haut de l'accueil (03/12, modèle openGym) : la semaine, la séance du jour en grand, quatre chiffres
function vHaut(rj,fr){var l0=lundi(new Date()),h='',faites=0,prevues=0,a=auj();
  var jours=[];for(var i=0;i<7;i++){var d=new Date(l0);d.setDate(l0.getDate()+i);var c=cleJ(d),n=S.seances.filter(function(x){return x.date===c}).length,pv=S.routines.some(function(r){return(r.jours||[]).indexOf(JL[i])>=0});
    if(n)faites++;if(pv)prevues++;jours.push({c:c,j:JC[i],d:d.getDate(),n:n,pv:pv})}
  h+='<div class="spCarte spSem"><div class="spSemH"><b>This week</b><span>'+faites+' workout'+(faites>1?"s":"")+(prevues?' · '+prevues+' day'+(prevues>1?"s":"")+' planned':'')+'</span></div><div class="spSemJ">'+
    jours.map(function(x){return'<div class="'+(x.c===a?"auj ":"")+(x.n?"fait ":"")+(x.pv&&!x.n?"prevu":"")+'"><small>'+x.j+'</small><b>'+x.d+'</b><i></i></div>'}).join("")+'</div>'+(S.routines.length?'<button type="button" class="spBtn2 spJchg" data-a="jours">Change my days</button>':'')+'</div>';
  if(S.live){var el=S.live.debut?(Date.now()-new Date(S.live.debut))/1000:0,tot=0,ok=0;S.live.exos.forEach(function(e){comptees(e.series).forEach(function(x){tot++;if(x.ok)ok++})});
    h+='<div class="spCarte spJourC live"><span class="lb"><span class="spPouls"></span> Workout in progress</span><b class="nm">'+esc(S.live.nom||"Workout")+'</b><span class="sb">'+(S.live.mode==="passe"?"workout of "+dateC(S.live.date)+" to finish":"for "+duree(el))+' · '+ok+'/'+tot+' sets</span>'+
      '<button type="button" class="spGo2" data-a="reprendre">Resume</button></div>'}
  else{var aFaire=rj.filter(function(r){return fr.indexOf(r.id)<0});
    if(aFaire.length){var r=aFaire[0],ex=r.exos||[];
      h+='<div class="spCarte spJourC"><span class="lb">Today</span><b class="nm">'+esc(r.nom)+'</b><span class="sb">'+(ex.length?ex.length+" exercise"+(ex.length>1?"s":""):"exercises of your choice")+(r.source==="coach"?" · from your coaching":"")+'</span>'+
        (ex.length?'<div class="spJx2">'+ex.slice(0,4).map(function(e){return'<span>'+esc(e.nom)+'</span>'}).join("")+(ex.length>4?'<span>+'+(ex.length-4)+'</span>':'')+'</div>':'')+
        '<button type="button" class="spGo2" data-a="demarrer" data-r="'+esc(r.id)+'"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>Start</button>'+
        (aFaire.length>1?'<p class="sb2">Also today: '+aFaire.slice(1).map(function(x){return esc(x.nom)}).join(", ")+'</p>':'')+'</div>'}
    else if(rj.length)h+='<div class="spCarte spJourC ok"><span class="lb">Today</span><b class="nm">Today\'s workout is done</b><span class="sb">'+rj.map(function(x){return esc(x.nom)}).join(", ")+'</span><button type="button" class="spGo2 b2" data-a="libre">Free workout</button></div>';
    else h+='<div class="spCarte spJourC repos"><span class="lb">Today</span><b class="nm">Rest day</b><span class="sb">Nothing planned in your schedule.</span><button type="button" class="spGo2 b2" data-a="libre">Free workout</button></div>'}
  var m=a.slice(0,7),dm=S.seances.filter(function(x){return x.date.slice(0,7)===m}),kg=0,pr=0;dm.forEach(function(x){kg+=volumeSeance(x);pr+=recordsDe(x).filter(function(r){return r.quoi!=="Volume"}).length});
  var sem=0,d0=new Date(l0);for(var k=0;k<520;k++){var a0=cleJ(d0),d1=new Date(d0);d1.setDate(d0.getDate()+6);var b0=cleJ(d1),has=S.seances.some(function(x){return x.date>=a0&&x.date<=b0});
    if(has)sem++;else if(k>0)break;d0.setDate(d0.getDate()-7)}
  h+='<div class="spTuiles"><div><b>'+dm.length+'</b><span>workout'+(dm.length>1?"s":"")+' this month</span></div><div><b>'+sem+'</b><span>week'+(sem>1?"s":"")+' in a row</span></div>'+
    '<div><b>'+(kg>=1000?fx(Math.round(kg/100)/10)+" t":Math.round(kg)+" kg")+'</b><span>lifted this month</span></div><div><b>'+pr+'</b><span>record'+(pr>1?"s":"")+' this month</span></div></div>';
  return h+vDefis()}
// Défis du mois (03/12) : l'élève écrit lui-même son défi, puis le coche quand il est réussi
// (Sami : « c'est l'élève qui décide », « mets juste un truc, pas besoin de séparer en tonnage, série… l'élève écrit »)
var MOISL=["January","February","March","April","May","June","July","August","September","October","November","December"];
function defisBrut(){var m=auj().slice(0,7);S.prefs.defis=S.prefs.defis||{};return S.prefs.defis[m]||(S.prefs.defis[m]=[])}
function defisMois(){var m=auj().slice(0,7);S.prefs.defis=S.prefs.defis||{};var L=S.prefs.defis[m]||(S.prefs.defis[m]=[]);return L.filter(function(d){return d&&d.txt})}
function vDefis(){var L=defisMois(),mo=MOISL[new Date().getMonth()],ok=L.filter(function(d){return d.ok}).length;
  var h='<div class="spCarte spDefis"><div class="spSemH"><b>My challenges for '+mo+'</b><span>'+(L.length?ok+" / "+L.length+" completed":"")+'</span></div>';
  L.forEach(function(d,i){h+='<div class="spDefi2'+(d.ok?" ok":"")+'"><button type="button" class="c" data-a="defiCoche" data-i="'+i+'" aria-label="'+(d.ok?"Not completed yet":"Completed")+'">'+(d.ok?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>':'')+'</button>'+
    '<span class="t">'+esc(d.txt)+'</span><button type="button" class="spDx" data-a="defiRetirer" data-i="'+i+'" aria-label="Remove this challenge">×</button></div>'});
  // Sami (03/12) : un bouton « Ajouter », puis l'élève écrit ce qu'il veut
  h+=S.defiOuvert?'<div class="spDefN"><input type="text" maxlength="80" data-defi="1" placeholder="Write your challenge"><button type="button" data-a="defiOk" aria-label="Save this challenge">OK</button></div>':
    '<button type="button" class="spAjDefi" data-a="defiAjout">+ Add a challenge</button>';
  return h+'</div>'}
function routinesTri(){return S.routines.slice().sort(function(a,b){if((a.source==="coach")!==(b.source==="coach"))return a.source==="coach"?-1:1;return(a.ordre||0)-(b.ordre||0)||String(a.nom).localeCompare(b.nom)})}
function derniereDe(rid){var l=seancesTri().filter(function(s){return s.routine===rid});return l[l.length-1]||null}
function vSemaine(){var l0=lundi(new Date()),cles=[],sem=[];for(var i=0;i<7;i++){var d=new Date(l0);d.setDate(l0.getDate()+i);cles.push(cleJ(d))}
  sem=S.seances.filter(function(s){return s.date>=cles[0]&&s.date<=cles[6]});
  var vol=0,dur=0;sem.forEach(function(s){vol+=volumeSeance(s);dur+=s.duree||0});
  var h='<div class="spCarte"><h2 class="spT p">This week</h2><div class="spJours">'+cles.map(function(c,i){var n=sem.filter(function(s){return s.date===c}).length;
    return'<div><span>'+JC[i]+'</span><i class="'+(n?"on":"")+(c===auj()?" auj":"")+'"></i></div>'}).join("")+'</div>';
  h+='<div class="spKpi"><div><b>'+sem.length+'</b><span>Workout'+(sem.length>1?"s":"")+'</span></div><div><b>'+(dur?duree(dur).replace(" min","′"):"—")+'</b><span>Duration</span></div><div><b>'+(vol>=1000?fx(Math.round(vol/100)/10)+" t":Math.round(vol)+" kg")+'</b><span>Lifted</span></div></div>';
  var m=seriesMuscles(sem),ks=Object.keys(m).sort(function(a,b){return m[b]-m[a]});
  if(ks.length){h+='<div class="lbl" style="margin-bottom:8px">Sets per muscle</div>'+ks.map(function(k){var v=m[k],p=Math.min(100,v/24*100);
    return'<div class="spMus"><span class="n">'+esc(k)+'</span><span class="spPiste"><span class="z" style="left:'+(10/24*100)+'%;width:'+(10/24*100)+'%"></span><i style="width:'+p+'%"></i></span><span class="v">'+fx(Math.round(v*2)/2)+'</span></div>'}).join("")+
    '<p class="spLeg">Green zone: 10 to 20 hard sets per muscle per week, the most cited range for building muscle. An exercise counts 1 for the main muscle, ½ for secondary muscles. A guideline, not a rule: your coaching comes first.</p>'}
  else h+='<p class="spVide">No completed sets this week.</p>';
  return h+'</div>'}
// ✕ sur une progression (Sami, 26/12) : elle disparaît d'ici et de Performances ; les séances restent
function cachee(k){return!!(S.prefs.caches&&S.prefs.caches[k])}
function cacher(k){S.prefs.caches=S.prefs.caches||{};S.prefs.caches[k]=1;sauverPrefs()}
function croixP(k){return'<button type="button" class="spDx" data-a="cacheP" data-k="'+esc(k)+'" aria-label="Remove">✕</button>'}
window.__sportCacherML=function(nom){cacher(norm(nom));rendre()};
function vDurees(){var g={};seancesTri().forEach(function(se){if(!se.chrono||!se.duree)return;var k=se.routine||norm(se.nom);(g[k]=g[k]||{nom:se.nom,pts:[]}).pts.push({d:se.date,v:se.duree})});
  return Object.keys(g).filter(function(k){return!cachee("d:"+k)}).map(function(k){var x=g[k],a=x.pts[0],z=x.pts[x.pts.length-1],dd=z.v-a.v;
    return'<div class="spHl"><div class="spItem spProg" style="cursor:default"><span class="g"><b>'+esc(x.nom)+'</b><small>duration · '+(x.pts.length>1?chrono(a.v)+" → "+chrono(z.v)+" since "+dateC(a.d):"1st time on "+dateC(a.d))+'</small></span>'+spark(x.pts)+'<span class="d"><b>'+chrono(z.v)+'</b>'+(x.pts.length>1&&dd?'<small>'+(dd>0?"+":"−")+chrono(Math.abs(dd))+'</small>':'')+'</span></div>'+croixP("d:"+k)+'</div>'})}
function vExos(){var map={};seancesTri().forEach(function(se){(se.exos||[]).forEach(function(e){if(!travail(e.series).length)return;map[norm(e.nom)]={nom:e.nom,date:se.date}})});
  var ls=Object.keys(map).map(function(k){var x=map[k];x.ev=evol(x.nom);return x}).filter(function(x){return x.ev&&!cachee(norm(x.nom))}).sort(function(a,b){return b.date.localeCompare(a.date)});
  var dur=vDurees();if(!ls.length&&!dur.length)return"";
  var monte=ls.filter(function(x){return x.ev.pts.length>1&&(x.ev.u==="t"?x.ev.delta<0:x.ev.delta>0)}).length,suivis=ls.filter(function(x){return x.ev.pts.length>1}).length;
  return'<div class="spCarte"><h2 class="spT p">My progress</h2><p class="spSous">'+(suivis?monte+" exercise"+(monte>1?"s":"")+" of "+suivis+" improving since your first workout. ":"")+'Tap an exercise for its curve and records.</p><div class="spListe">'+dur.concat(ls.slice(0,40).map(function(x){var ev=x.ev;
    var de=ev.pts.length>1?txtU(ev.debut.v,ev.u)+" → "+txtU(ev.fin.v,ev.u)+" since "+dateC(ev.debut.d):"1st workout on "+dateC(ev.debut.d);
    return'<div class="spHl"><button type="button" class="spItem spProg" data-a="exo" data-n="'+brut(x.nom)+'"><span class="g"><b>'+esc(x.nom)+'</b><small>'+esc(ev.lab)+' · '+esc(de)+'</small></span>'+spark(ev.pts)+'<span class="d"><b>'+esc(txtU(ev.fin.v,ev.u))+'</b><small>'+deltaTxt(ev)+'</small></span></button>'+croixP(norm(x.nom))+'</div>'})).slice(0,S.progTout?99:3).join("")+'</div>'+
    (dur.length+ls.length>3?'<button type="button" class="spTout" data-a="progTout" aria-expanded="'+!!S.progTout+'">'+(S.progTout?"Show less ↑":"See all →")+'</button>':'')+'</div>'}
// ───── lexique (Sami, 27/12) : version complète, textes dans lexique.js ; pendant la séance, la version courte reste ─────
function vLexique(){var L=window.__lexiqueML||{},bloc=function(t,o,ks,pre){return'<h3 class="spLexT">'+esc(t)+'</h3>'+ks.map(function(k){var m=o[k],c=pre+k,x=L[c],on=S.lex===c;
    var p=function(lab,txt,cl){return txt?'<div class="p '+(cl||"")+'"><b>'+esc(lab)+'</b><p>'+esc(txt)+'</p></div>':""};
    return'<div class="spLex'+(on?" on":"")+'"><button type="button" data-a="lex" data-k="'+c+'" aria-expanded="'+on+'"><span><b>'+esc(m.n)+'</b>'+(x?'<small>'+esc(x.r)+'</small>':'')+'</span><i>'+(on?"−":"+")+'</i></button>'+
      (on?(x?'<div class="spLexD">'+p("What is it?",x.q)+'<div class="p"><b>How to do it</b><ol>'+x.c.map(function(l){return'<li>'+esc(l)+'</li>'}).join("")+'</ol></div>'+p("Example",x.e,"ex")+p("Your score",x.s)+p("Good to know",x.b)+p("Careful",x.a,"att")+'</div>':'<div class="spCible spFd">'+esc(m.d)+'</div>'):'')+'</div>'}).join("")};
  var g=function(x){return Object.keys(FORMATS).filter(function(k){return FORMATS[k].g===x})};
  return'<div class="spCarte"><h2 class="spT p">Glossary</h2><p class="spSous">Tap a name to learn all about it.</p>'+
    bloc("Strength training",METHODES,Object.keys(METHODES),"m-")+bloc("CrossTraining",FORMATS,g("cross"),"f-")+bloc("Endurance",FORMATS,g("endu"),"f-")+bloc("Combat",FORMATS,g("combat"),"f-")+bloc("Mobility",FORMATS,g("mobi"),"f-")+'</div>'}
// Historique rangé par coaching (Sami, 22/11 : « chaque mois c'est un coaching », « par coaching, 1.0, 2.0 »).
// Une séance appartient au dernier coaching déposé avant elle (date de dépôt) ; avant le premier : « Avant le coaching ».
function vkey(x){var p=String(x.version||"0.0").split(".");return(+p[0]||0)*1000+(+p[1]||0)}
function periodes(){var cos=S.coachings.filter(function(c){return c&&c.version}).map(function(c){return{version:String(c.version),debut:String(c.maj||c.date||"").slice(0,10)}})
    .filter(function(c){return c.debut}).sort(function(a,b){return a.debut.localeCompare(b.debut)||vkey(a)-vkey(b)});
  var ls=seancesTri(),out=[];
  var av=ls.filter(function(x){return!cos.length||x.date<cos[0].debut});if(av.length)out.push({cle:"avant",titre:"Before the coaching",debut:av[0].date,seances:av});
  cos.forEach(function(c,i){var fin=cos[i+1]?cos[i+1].debut:"9999";var l=ls.filter(function(x){return x.date>=c.debut&&x.date<fin});
    out.push({cle:"v"+c.version,titre:"Coaching "+c.version,debut:c.debut,fin:cos[i+1]?cos[i+1].debut:null,seances:l})});
  return out}
function meilleurPeriode(l,nom){var m=null,t=null;l.forEach(function(se){(se.exos||[]).forEach(function(e){if(norm(e.nom)!==norm(nom))return;t=t||e.t||typeDe(e.nom);
  var me=mesure(t,false),v=valeur(travail(e.series),me);if(v!=null&&(m==null||(me.max<0?v<m:v>m)))m=v})});return m==null?null:{v:m,u:mesure(t,false).u}}
// ───── « T'as fait quoi ? » (Sami, 27/12) : valider une séance faite sans l'avoir notée ─────
function ouvreFait(r){S.fait={rid:r?r.id:null,quoi:r?r.nom:"",min:"",km:"",date:auj()};aller("fait")}
function routFait(){var f=S.fait,k=norm(f.quoi);return k&&(S.routines.filter(function(x){return x.id===f.rid&&norm(x.nom)===k})[0]||S.routines.filter(function(x){return norm(x.nom)===k})[0])||null}
function exoFait(){var f=S.fait,r=routFait(),q=null;if(r){var c=(r.exos||[]).filter(function(e){return e.f&&e.t==="cardio"});return r.exos.length===1&&c.length?baseF(c[0].f,clone(c[0].p||{}),(c[0].mvts||[]).slice()):null}
  var fx0=Object.keys(FORMATS).filter(function(x){return(FORMATS[x].g==="endu"||x==="mobi")&&x!=="frac"&&x!=="loisir"&&norm(FORMATS[x].n)===norm(f.quoi)})[0];if(fx0)return baseF(fx0,{},[]); // nom touché dans la liste, dans les deux langues
  q=litTitre(f.quoi);if(q&&q.e)return q.e.t==="cardio"?q.e:null;
  return/^(muscu|musculation|mma|cross|crosstraining|crossfit|rushfit|mobilite|haut du corps|bas du corps|full ?body|jambes)/.test(norm(f.quoi))?null:baseF("loisir",{},[f.quoi.trim()])}
function kmFait(){if(!S.fait.quoi.trim())return false;var e=exoFait();return!!(e&&FORMATS[e.f].g==="endu"&&e.f!=="loisir")}
function vFait(){var f=S.fait,r=routFait(),vus={},noms=[],aj=function(n){var k=norm(n);if(k&&!vus[k]){vus[k]=1;noms.push(n)}};
  routinesTri().forEach(function(x){aj(x.nom)});seancesTri().slice().reverse().forEach(function(se){(se.exos||[]).forEach(function(e){if(e.f==="loisir")aj(e.nom)})});["footing","marche","velo","natation","mobi"].forEach(function(x){aj(FORMATS[x].n)});
  return'<div class="spCarte spFaitC"><h2 class="spT">Describe your workout</h2><input class="spFaitI" type="text" data-w="quoi" value="'+esc(f.quoi)+'" placeholder="Tennis" maxlength="60" aria-label="Describe your workout">'+
    '<div class="spFaitS">'+noms.slice(0,12).map(function(n){return'<button type="button" class="'+(norm(n)===norm(f.quoi)?"on":"")+'" data-a="faitNom" data-n="'+brut(n)+'">'+esc(n)+'</button>'}).join("")+'</div>'+
    '<div class="spFr"><label><span>How long? (min)</span><input class="spIn" inputmode="numeric" data-w="min" value="'+esc(f.min)+'" placeholder="0"></label><label id="spFaitK"'+(kmFait()?"":" hidden")+'><span>Distance (km)</span><input class="spIn" inputmode="decimal" data-w="km" value="'+esc(f.km)+'" placeholder="0"></label></div>'+
    '<label class="spFaitD"><span>When?</span><input type="date" data-w="date" value="'+esc(f.date)+'" max="'+auj()+'"></label>'+
    '<button type="button" class="spBtn" data-a="faitOk">Log the workout</button>'+
    '<button type="button" class="spLien spFl" id="spFaitX" data-a="faitDetail"'+(r&&r.exos.length?"":" hidden")+'>Enter my exercises too</button><div class="spEtat" id="spEtat"></div></div>'}
function majFait(){var k=$("spFaitK"),x=$("spFaitX"),r=routFait();if(k)k.hidden=!kmFait();if(x)x.hidden=!(r&&r.exos.length);[].forEach.call(app.querySelectorAll(".spFaitS button"),function(b){b.classList.toggle("on",norm(b.dataset.n)===norm(S.fait.quoi))})}
function validerFait(){if(enreg)return;var f=S.fait,quoi=f.quoi.trim(),mn=num(f.min),km=kmFait()?num(f.km):null;
  if(!quoi){dire("Enter what you did");return}if(!(mn>0)&&!(km>0)){dire("Enter how long");return}
  if(!col){$("spEtat").textContent="Carnet offline: nothing could be saved.";return}
  mn=mn>0?Math.min(1440,mn):null;var r=routFait(),e=exoFait(),d=/^\d{4}-\d\d-\d\d$/.test(f.date)&&f.date<=auj()?f.date:auj(),id="seance-"+d+"-"+Date.now().toString(36),ex=[];
  if(e){var s={k:"n",ok:true};if(mn)s.min=mn;if(km>0)s.km=km;e.series=[s];complete(e);ex=[{f:e.f,p:e.p,mvts:e.mvts,nom:e.nom,t:e.t,series:e.series,note:""}]}
  var se={type:"seance",v:2,date:d,nom:(r?r.nom:quoi.charAt(0).toUpperCase()+quoi.slice(1)).slice(0,60),routine:r?r.id:null,exos:ex,duree:mn?Math.round(mn*60):null,note:"",ressenti:null,maj:new Date().toISOString()};
  enreg=true;$("spEtat").textContent="Saving…";
  sauver(id,clone(se)).then(function(){enreg=false;se.id=id;S.seances.push(se);S.fait=null;majJournees();dire("Workout logged");aller("accueil")}).catch(function(){enreg=false;var z=$("spEtat");if(z)z.textContent="It wasn't saved. Try again."})}
function vHistorique(){var ps=periodes().reverse();
  var h='<div class="spCarte"><h2 class="spT p">History</h2>';
  if(!ps.some(function(p){return p.seances.length}))return h+'<p class="spVide">Your workouts will show up here, sorted by coaching.</p></div>';
  h+='<p class="spSous">One log per coaching. Tap a coaching to see all its workouts and the difference with the previous one.</p><div class="spListe">';
  ps.forEach(function(p,i){var ouv=S.perOuv===p.cle||(S.perOuv==null&&i===0),vol=0,nbPr=0;p.seances.forEach(function(se){vol+=volumeSeance(se);nbPr+=recordsDe(se).length});
    h+='<button type="button" class="spItem spPer'+(ouv?" on":"")+'" data-a="periode" data-k="'+esc(p.cle)+'"><span class="g"><b>'+esc(p.titre)+(nbPr?'<span class="spTag pr">'+nbPr+' record'+(nbPr>1?"s":"")+'</span>':'')+'</b><small>'+(p.cle==="avant"?"until "+dateC(ps[i-1]?ps[i-1].debut:p.debut):"from "+dateC(p.debut)+(p.fin?" to "+dateC(p.fin):" to today"))+' · '+p.seances.length+' workout'+(p.seances.length>1?"s":"")+(vol?" · "+(vol>=1000?fx(Math.round(vol/100)/10)+" t":Math.round(vol)+" kg"):"")+'</small></span><span class="fl">'+(ouv?"▾":"›")+'</span></button>';
    if(!ouv)return;
    h+='<div class="spPerC">';
    var prec=ps[i+1];
    if(prec&&prec.seances.length&&p.seances.length){var noms={};p.seances.forEach(function(se){(se.exos||[]).forEach(function(e){if(travail(e.series).length)noms[norm(e.nom)]=e.nom})});
      var lignes=Object.keys(noms).map(function(k){var a=meilleurPeriode(prec.seances,noms[k]),b=meilleurPeriode(p.seances,noms[k]);if(!a||!b)return"";var d=Math.round((b.v-a.v)*100)/100;
        return'<div><span>'+esc(noms[k])+'</span><span>'+esc(txtU(a.v,a.u))+' → <b>'+esc(txtU(b.v,b.u))+'</b> '+(d?'<em class="'+((b.u==="t"?d<0:d>0)?"up":"down")+'">'+(d>0?"+":"−")+esc(txtU(Math.abs(d),b.u))+'</em>':'<em>=</em>')+'</span></div>'}).join("");
      if(lignes)h+='<div class="lbl">Best performances: '+esc(prec.titre)+' → '+esc(p.titre)+'</div><div class="spCmp">'+lignes+'</div>';
      h+='<div class="spKpi"><div><b>'+p.seances.length+'</b><span>Workouts</span></div><div><b>'+fx(Math.round(p.seances.length/Math.max(1,semaines(p))*10)/10)+'</b><span>Per week</span></div><div><b>'+(prec.seances.length?(p.seances.length>=prec.seances.length?"+":"")+(p.seances.length-prec.seances.length):"—")+'</b><span>vs '+esc(prec.titre.replace("Coaching ",""))+'</span></div></div>'}
    h+=p.seances.length?p.seances.slice().reverse().map(function(se){var v=volumeSeance(se),pr=recordsDe(se).length;
      return'<div class="spHl"><button type="button" class="spItem" data-a="detail" data-id="'+esc(se.id)+'"><span class="g"><b>'+esc(se.nom||"Workout")+(pr?'<span class="spTag pr">'+pr+' record'+(pr>1?"s":"")+'</span>':'')+'</b><small>'+dateL(se.date)+(se.duree?" · "+duree(se.duree):"")+txtNb(se)+(v?" · "+Math.round(v)+" kg":"")+'</small></span><span class="fl">›</span></button>'+
        '<button type="button" class="spIco spSup" data-a="supprL" data-id="'+esc(se.id)+'" aria-label="Delete this workout">✕</button></div>'}).join(""):'<p class="spVide">No workouts logged during this coaching.</p>';
    h+='</div>'});
  return h+'</div></div>'}
function semaines(p){var a=new Date(p.debut+"T12:00:00"),b=p.fin?new Date(p.fin+"T12:00:00"):new Date();return Math.max(1,(b-a)/(7*864e5))}

// ───── séance en direct ─────
function nouvelExo(nom,base){if(base&&base.f&&FORMATS[base.f])return nouvelF(base);var t=(base&&base.t)||typeDe(nom),e={nom:nom,t:t,rmin:base&&base.rmin||null,rmax:base&&base.rmax||null,
    recup:(base&&base.recup)||S.prefs.recup[norm(nom)]||(t==="muscu"?((infoExo(nom)||{}).poly?150:90):t==="pdc"?90:t==="combat"?60:60),note:base&&base.note||"",series:[]};if(base){if(base.sup)e.sup=true;if(base.pyr)e.pyr=clone(base.pyr)}
  var c=cible(e,S.live&&S.live.id),n=(base&&base.series)||(c?c.sets.length:(t==="muscu"||t==="pdc"||t==="temps")?3:1);
  for(var i=0;i<n;i++){var cs=c&&c.sets[Math.min(i,c.sets.length-1)];
    if(cs&&cs.k&&base&&base.series)cs=c.sets.filter(function(x){return!x.k}).pop()||null; // la dégressive de la dernière fois n'est pas une série normale
    var s={k:"n",ok:false};if(cs)Object.keys(cs).forEach(function(k){if(cs[k]!=null)s[k]=cs[k]});
    else if(t==="muscu"||t==="pdc"){if(e.rmin)s.reps=e.rmin}
    else if(base&&base.duree){if(t==="temps")s.sec=base.duree;else s.min=Math.round(base.duree/6)/10}
    if(Array.isArray(e.pyr)&&s.k==="n"&&e.pyr[i])s.reps=e.pyr[i];
    e.series.push(s)}
  if(base&&base.fin&&MUSC(t)){var df=c&&c.sets.filter(function(x){return x.k===base.fin})[0],z={k:base.fin,ok:false};if(df)["kg","reps"].forEach(function(k){if(df[k]!=null)z[k]=df[k]});e.series.push(z)}
  return e}
function demarrer(r,mode){var d=new Date();
  S.live={id:null,mode:mode||"direct",date:auj(),nom:r?r.nom:(mode==="passe"?"Workout":"Free workout"),routine:r?r.id:null,debut:mode==="passe"?null:d.toISOString(),exos:[],note:"",ressenti:null,prs:{}};
  if(r)r.exos.forEach(function(x){S.live.exos.push(nouvelExo(x.nom,x))});
  if(r&&r.consigne)S.live.consigne=r.consigne;
  S.live.ref=r?JSON.stringify(r.exos.map(function(e){return norm(e.nom)})):null;
  S.focus=null;S.liste=false;planNatif(null);garder();eveil(true);aller("live")}
function focusDe(L){if(S.focus==null||S.focus>=L.exos.length){var k=L.exos.findIndex(function(e){return!e.series.length||e.series.some(function(x){return!x.ok})});S.focus=k<0?0:k}return S.focus}
function vLive(){var L=S.live,tot=0,ok=0;L.exos.forEach(function(e){comptees(e.series).forEach(function(x){tot++;if(x.ok)ok++})});var f=focusDe(L);
  var h='<div class="spLvH"><button type="button" class="spLvX" data-a="quitterLive" aria-label="Back to the log\'s home"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg></button>'+
    '<div class="g"><input class="nom" data-f="nom" value="'+esc(L.nom)+'" aria-label="Workout name"><span class="sb">'+(L.mode==="direct"?'<span id="spChrono">'+chrono(L.debut?(Date.now()-new Date(L.debut))/1000:0)+'</span> · ':'')+ok+'/'+tot+' sets</span></div>'+
    '<button type="button" class="spFinir" data-a="terminer">'+(L.mode==="edit"?"Save":"Finish")+'</button></div>'+
    '<div class="spLvP"><i style="width:'+(tot?Math.round(ok/tot*100):0)+'%"></i></div>';
  if(L.exos.length)h+='<div class="spPage">'+L.exos.map(function(e,i){var fini=e.series.length&&e.series.every(function(x){return x.ok});
    return'<button type="button" class="'+(i===f&&!S.liste?"cur ":"")+(fini?"fini":"")+'" data-a="focus" data-ex="'+i+'" aria-label="'+esc(e.nom)+'">'+(fini?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>':i+1)+'</button>'}).join("")+
    '<button type="button" class="plus" data-a="ajout" aria-label="Add an exercise">+</button><button type="button" class="liste'+(S.liste?" on":"")+'" data-a="modeListe" aria-label="See all exercises"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg></button></div>';
  h+='<div class="spTete spTete2"><div class="g"><div class="ch">';
  if(L.mode!=="direct")h+='<input type="date" data-f="date" value="'+esc(L.date)+'" max="'+auj()+'">'+(L.mode==="passe"?'<label>Duration <input class="spIn" style="width:62px;display:inline-block;padding:3px" inputmode="numeric" data-f="dureeMin" value="'+esc(L.dureeMin||"")+'" placeholder="min"></label>':'');
  h+=L.dureeChrono?'<span class="spDurOk">⏱ '+chrono(L.dureeChrono)+'</span><button type="button" class="spBtn2 mini spChronoBtn" data-a="chronoLibre">Repeat</button>':'<button type="button" class="spBtn2 mini spChronoBtn" data-a="chronoLibre" aria-label="Timer">⏱ Timer</button>';
  h+='</div></div></div>';
  if(L.consigne)h+='<div class="spCible" style="margin-top:4px">'+esc(L.consigne)+'</div>';
  if(S.liste)L.exos.forEach(function(e,i){h+=vExoLive(e,i)});
  else if(L.exos.length){h+=vExoLive(L.exos[f],f,true);
    h+='<div class="spNav"><button type="button" class="spBtn2" data-a="prec"'+(f?'':' disabled')+'>‹ Previous</button>'+(f<L.exos.length-1?'<button type="button" class="spBtn" data-a="suiv">Next ›</button>':'<button type="button" class="spBtn" data-a="terminer">Finish ›</button>')+'</div>'}
  if(!L.exos.length)h+='<p class="spVide" style="text-align:center;padding:18px 0 8px">No exercises yet.</p>';
  h+='<div class="spAjout"><button type="button" class="'+(L.exos.length?"spBtn2":"spBtn")+'" style="width:100%" data-a="ajout">+ Add an exercise</button></div>';
  h+='<div class="spRang" style="margin-bottom:80px"><button type="button" class="spBtn2 ko" data-a="annuler">'+(L.mode==="edit"?"Discard changes":"Abandon the workout")+'</button></div>';
  return h}
function L_tempo(t){return t==="temps"||t==="combat"||t==="cardio"}
function colsDe(t,e){t=TYPES[t]?t:"muscu";return t==="muscu"?["kg","reps"]:t==="pdc"?(e&&(e.lest||e.series.some(function(s){return s.kg}))?["reps","kg"]:["reps"]):t==="temps"?["sec"]:t==="cardio"?["min","km"]:["min"]}
var LIBC={kg:"kg",reps:"Reps",sec:"Sec",min:"Min",km:"Km"};
function vMeth(e,i){var ks=methodesDe(e,i),g=groupe(i),av=[];if(!ks.length)return"";for(var q=g[0];q<=g[1];q++)if(q!==i)av.push(S.live.exos[q].nom);
  return'<div class="spMt">'+ks.map(function(k){return'<button type="button" class="'+(k==="norm"?"":"fort")+'" data-a="mDesc" data-k="'+k+'" data-ex="'+i+'" aria-expanded="'+(S.mdesc===i+k)+'">'+esc(METHODES[k].n)+(k==="superset"||k==="triset"?' <em>+ '+esc(av.join(" + "))+'</em>':'')+'<i>?</i></button>'}).join("")+'</div>'+
    ks.filter(function(k){return S.mdesc===i+k}).map(function(k){var m=METHODES[k];return'<div class="spCible spFd">'+(m.s?'('+esc(m.s)+') ':'')+esc(m.d)+'</div>'}).join("")}
function vExoLive(e,i,plein){if(e.f&&FORMATS[e.f])return vFormat(e,i,plein);if(!TYPES[e.t])e.t="muscu";
  if(!plein&&e.series.length&&e.series.every(function(x){return x.ok})&&S.deplie!==i)return'<div class="spExo fini"><div class="spExoT"><div class="g"><span class="nm">✓ '+esc(e.nom)+'</span><div class="mu">'+esc(resumeSeries(e.series,e.t))+'</div></div><button type="button" class="spBtn2 mini" data-a="deplier" data-ex="'+i+'">Edit</button></div></div>';
  var t=e.t,cs=colsDe(t,e),c=cible(e,S.live.id),h=histo(e.nom,S.live.id),der=h.length?h[h.length-1]:null,inf=infoExo(e.nom);
  var rec=h.length?meilleurs(h):null,best=!rec?"":t==="muscu"&&rec.kg?fx(rec.kg.v)+" kg":t==="pdc"&&rec.reps?rec.reps.v+" reps":t==="temps"&&rec.sec?rec.sec.v+" s":t==="cardio"&&rec.km?fx(rec.km.v)+" km":"";
  var nS=e.series.filter(function(x){return x.k!=="e"&&x.k!=="d"&&x.k!=="r"}).length||e.series.length,pl=(t==="muscu"||t==="pdc")&&e.rmin!=null?nS+" × "+repsTxt(e):nS+" set"+(nS>1?"s":"");
  var o='<div class="spExo'+(plein?" focus":"")+'" data-ex="'+i+'"><div class="spExoT"><div class="g"><span class="nm" data-a="exo" data-n="'+brut(e.nom)+'">'+esc(e.nom)+'</span>'+
    '<div class="spTags">'+(inf&&inf.m?'<span>'+esc(inf.m)+'</span>':'')+'<span>'+esc(TYPES[t].split(" (")[0])+'</span>'+(best?'<span class="rec">Record: '+esc(best)+'</span>':'')+'</div>'+vMeth(e,i)+
    '<div class="mu">Plan: '+esc(pl)+' · rest '+chrono(e.recup||0)+'</div></div>'+
    '<button type="button" class="spIco" data-a="opts" data-ex="'+i+'" aria-label="Settings">⋯</button></div>';
  var ev=evol(e.nom);
  if(c)o+='<div class="spCible">'+c.txt+'<span class="der">Last time ('+dateC(der.date)+') : '+esc(resumeSeries(travail(der.series),t))+'</span>'+(ev&&ev.pts.length>1?'<span class="der">Since '+dateC(ev.debut.d)+' ('+esc(ev.lab)+') : '+esc(txtU(ev.debut.v,ev.u))+' → '+esc(txtU(ev.fin.v,ev.u))+' '+deltaTxt(ev)+'</span>':'')+'</div>';
  if(noteUtile(e.note))o+='<p class="spSous" style="margin:0 0 8px">'+esc(e.note)+'</p>';
  var f=fourchette(e);
  o+='<div class="spOpts'+(S.optsOuv===i?" on":"")+'">'+
    (t==="muscu"||t==="pdc"?'<label>Target reps <input class="spReps" data-o="reps" data-ex="'+i+'" value="'+esc(e.rmin!=null?repsTxt(e):t==="muscu"?f[0]+"-"+f[1]:"")+'" placeholder="10 or 8-12"></label>':'')+
    '<label>Rest <select data-o="recup" data-ex="'+i+'">'+[0,30,45,60,75,90,120,150,180,240,300].map(function(s){return'<option value="'+s+'"'+(s===e.recup?" selected":"")+'>'+(s?chrono(s):"none")+'</option>'}).join("")+'</select></label>'+
    (t==="pdc"?'<label><input type="checkbox" data-o="lest" data-ex="'+i+'"'+(cs.length>1?" checked":"")+' style="width:18px;height:18px"> With added weight</label>':'')+
    '<label>Type <select data-o="t" data-ex="'+i+'">'+Object.keys(TYPES).map(function(k){return'<option value="'+k+'"'+(k===t?" selected":"")+'>'+TYPES[k]+'</option>'}).join("")+'</select></label>'+
    // type de chaque série (Sami, 26/12 : le numéro se touchait par erreur, É et D n'étaient expliqués nulle part)
    e.series.map(function(s,j){return'<label class="spTypeS">'+(s.k==="d"||s.k==="r"?"Continued":"Set "+(comptees(e.series.slice(0,j)).length+1))+' <select data-o="k" data-ex="'+i+'" data-se="'+j+'">'+[["n","Normal"],["e","Warm-up"],["d","Drop set"],["r","Rest-pause (very short rest)"]].map(function(x){return'<option value="'+x[0]+'"'+(x[0]===(s.k||"n")?" selected":"")+'>'+x[1]+'</option>'}).join("")+'</select></label>'}).join("")+
    (i<S.live.exos.length-1?'<label style="width:100%"><input type="checkbox" data-o="sup" data-ex="'+i+'"'+(e.sup?" checked":"")+' style="width:18px;height:18px"> Superset with the next exercise</label>':'')+
    (MUSC(t)?'<label style="width:100%"><input type="checkbox" data-o="pyr" data-ex="'+i+'"'+(e.pyr?" checked":"")+' style="width:18px;height:18px"> Pyramid (target reps: 12-10-8-6)</label>':'')+
    '<label style="width:100%">Name <input type="text" style="flex:1;width:auto" data-o="nom" data-ex="'+i+'" value="'+esc(e.nom)+'"></label>'+
    '<textarea data-o="note" data-ex="'+i+'" placeholder="Note on this exercise (settings, how it felt…)">'+esc(e.note||"")+'</textarea>'+
    '<div class="spRang" style="width:100%;margin:0"><button type="button" class="spBtn2 mini" data-a="monter" data-ex="'+i+'">↑ Move up</button><button type="button" class="spBtn2 mini" data-a="descendre" data-ex="'+i+'">↓ Move down</button><button type="button" class="spBtn2 mini" data-a="remplacer" data-ex="'+i+'">Replace</button><button type="button" class="spBtn2 mini ko" data-a="retirerExo" data-ex="'+i+'">Remove</button></div></div>';
  var g=(cs.length===2?"c4":"c3")+(L_tempo(t)&&S.live.mode==="direct"?" tp":"");
  g+=" pas"+cs.length;
  o+='<div class="spGrid '+g+' spH"><span>Set</span>'+cs.map(function(k){return'<span>'+(t==="pdc"&&k==="kg"?"+kg":LIBC[k])+'</span>'}).join("")+'<span></span></div>';
  var w=der?der.series.filter(function(s){return s.ok}):[],nN=0;
  e.series.forEach(function(s,j){var lab=s.k==="e"?"W":s.k==="d"?"D":s.k==="r"?"R":String(++nN),p=w[j];
    o+='<div class="spGrid '+g+' spSet'+(s.ok?" ok":"")+'"><span class="spNum '+(s.k||"n")+'">'+lab+'</span>'+
      cs.map(function(k){var mk=function(d,tx){return'<button type="button" class="spPb" data-a="pas" data-d="'+d+'" data-ex="'+i+'" data-se="'+j+'" data-k="'+k+'" aria-label="'+(d>0?"More":"Less")+'"'+(s.ok?" disabled":"")+'>'+tx+'</button>'};
        return'<span class="spPas">'+mk(-1,"−")+'<input class="spIn" inputmode="decimal" data-ex="'+i+'" data-se="'+j+'" data-k="'+k+'" value="'+(s[k]!=null?fx(s[k]):"")+'" placeholder="'+(p&&p[k]!=null?fx(p[k]):k==="kg"&&t==="pdc"?"0":"—")+'">'+mk(1,"+")+'</span>'}).join("")+
      '<span class="spAct">'+(L_tempo(t)&&S.live.mode==="direct"?'<button type="button" class="spGo" data-a="chronoSerie" data-ex="'+i+'" data-se="'+j+'" aria-label="Time this set"'+(s.ok?' style="visibility:hidden"':'')+'>▶</button>':'')+
      '<button type="button" class="spOk" data-a="ok" data-ex="'+i+'" data-se="'+j+'" aria-label="Complete the set"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg></button></span></div>'});
  var reste=e.series.filter(function(s){return!s.ok}).length;
  o+='<div class="spExoB">'+'<button type="button" class="spBtn2 mini" data-a="plusSerie" data-ex="'+i+'">+ Set</button>'+(e.series.length>1?'<button type="button" class="spBtn2 mini" data-a="moinsSerie" data-ex="'+i+'">− Set</button>':'')+'</div></div>';
  return o}
// ───── chrono intégré (Sami, 22/11) ─────
// S.chr = {debut, cumul, marche, ex, se}  · ex/se renseignés quand le chrono mesure une série
var cbar=document.createElement("div");cbar.className="spRepos spChr";cbar.hidden=true;document.body.appendChild(cbar);
function chrSec(){var c=S.chr;if(!c)return 0;return c.cumul+(c.marche?(Date.now()-c.debut)/1000:0)}
function chrRendre(){var c=S.chr;if(!c||!visible()||(c.ex!=null&&S.vue!=="live")){cbar.hidden=true;return}cbar.hidden=false;cbar.style.bottom=barre.hidden?"":"calc(84px + env(safe-area-inset-bottom,0px))";
  var e=c.ex!=null&&S.live?S.live.exos[c.ex]:null,lab=e?tr(e.nom)+" · set "+(c.se+1):"Timer";
  if(!cbar.querySelector(".t"))cbar.innerHTML='<span class="t"></span><span class="l"></span><span class="bb"></span>';
  cbar.querySelector(".t").textContent=chrono(chrSec());cbar.querySelector(".l").textContent=lab;
  var k=(c.marche?"1":"0")+(e?"s":"l");if(cbar.dataset.k!==k){cbar.dataset.k=k;
    cbar.querySelector(".bb").innerHTML=e?'<button type="button" data-c="stop">Stop</button><button type="button" data-c="x">✕</button>':
      '<button type="button" data-c="'+(c.marche?"pause":"go")+'">'+(c.marche?"Pause":"Resume")+'</button><button type="button" data-c="zero" aria-label="Reset">↺</button><button type="button" class="ok" data-c="valider">Confirm</button><button type="button" data-c="x" aria-label="Close">✕</button>'}}
function chrLancer(ex,se){S.repos=null;barre.hidden=true;S.chr={debut:Date.now(),cumul:0,marche:true,ex:ex,se:se};cbar.dataset.k="";chrRendre()}
cbar.addEventListener("click",function(ev){var b=ev.target.closest("[data-c]");if(!b||!S.chr)return;var c=S.chr,a=b.dataset.c;
  if(a==="x"){S.chr=null;chrRendre();return}
  if(a==="pause"){c.cumul=chrSec();c.marche=false}else if(a==="go"){c.debut=Date.now();c.marche=true}else if(a==="zero"){c.cumul=0;c.debut=Date.now()}
  else if(a==="valider"){var sv=Math.round(chrSec());if(sv<1){dire("Start the timer first");return}S.chr=null;chrRendre();
    choisirPour(sv);return}
  else if(a==="stop"){var sec=Math.round(chrSec()),e=S.live&&S.live.exos[c.ex],s=e&&e.series[c.se];S.chr=null;chrRendre();
    if(s){if(e.t==="temps")s.sec=sec;else s.min=Math.round(sec/6)/10;if(!s.ok)valider(c.ex,c.se);else{garder();rendre()}}return}
  cbar.dataset.k="";chrRendre()});
// Valider le chrono (Sami, 22/11 : « valider devrait donner un truc en plus, genre ajouter un exercice »)
function serieTemps(t,sec){return t==="temps"?{k:"n",sec:sec,ok:true}:{k:"n",min:Math.round(sec/6)/10,ok:true}}
// Sami (22/11) : simple et clair. Un seul champ « C'était quoi ? », pré-rempli avec le nom de la séance ;
// on peut écrire ce qu'on veut (Repos, Gainage, Mobilité du matin…). Une ligne dit ce qui va se passer.
function destinationChrono(nom){var k=norm(nom),L=S.vue==="live"&&S.live?S.live:null;if(!k)return null;
  if(L){if(k===norm(L.nom||"Workout"))return{q:"duree",txt:"Duration of the workout “"+tr(L.nom)+"”"};
    var i=-1;L.exos.forEach(function(e,j){if(norm(e.nom)===k)i=j});if(i>=0)return{q:"serie",i:i,txt:"A set of “"+tr(L.exos[i].nom)+"”"};
    var inf=infoExo(nom);return{q:"exo",txt:"New timed exercise in the workout"+(inf?"":" (new name)")}}
  var r=S.routines.filter(function(x){return norm(x.nom)===k})[0];if(r)return{q:"seance",r:r,txt:"Workout “"+tr(r.nom)+"” done in "};
  var inf2=infoExo(nom);if(inf2&&L_tempo(inf2.t))return{q:"exoSeul",txt:"Exercise kept in your progress"};
  return{q:"temps",txt:"Time kept in your progress under this name"}}
function choisirPour(sec){var L=S.vue==="live"&&S.live?S.live:null,jn=JOURS[new Date().getDay()];
  var pre=L?(L.nom||"Workout"):"";
  if(!L){var fr=S.seances.filter(function(x){return x.date===auj()}).map(function(x){return x.routine});var r0=routinesTri().filter(function(x){return(x.jours||[]).indexOf(jn)>=0&&fr.indexOf(x.id)<0})[0];if(r0)pre=r0.nom}
  // suggestions : la séance, ses exercices au temps, les séances du jour, Repos, les noms déjà chronométrés
  var sug=[];var add=function(n){if(n&&!sug.some(function(x){return norm(x)===norm(n)}))sug.push(n)};
  if(L){add(L.nom||"Workout");L.exos.forEach(function(e){if(L_tempo(e.t))add(e.nom)})}
  routinesTri().filter(function(x){return(x.jours||[]).indexOf(jn)>=0}).forEach(function(r){add(r.nom)});
  add("Repos");seancesTri().reverse().forEach(function(se){if(se.chrono)add(se.nom)});
  var d=document.createElement("div");d.className="spPick";d.id="spPour";
  d.innerHTML='<div class="spPickIn"><div class="spPickH"><b class="spPourT">'+chrono(sec)+'</b><button type="button" class="spBtn2" data-pr="x">Cancel</button></div>'+
    '<input type="text" class="spPourIn" data-prn="1" value="'+esc(pre)+'" placeholder="E.g. Mobility, Rest, Plank…">'+
    '<div class="spChips" style="margin-top:8px">'+sug.slice(0,12).map(function(n){return'<button type="button" class="spChip" data-sug="'+brut(n)+'">'+esc(n)+'</button>'}).join("")+'</div>'+
    '<p class="spPourDest" id="spPourDest"></p><button type="button" class="spBtn" data-pr="ok">Save</button></div>';
  document.body.appendChild(d);var inp=d.querySelector("[data-prn]");
  var maj=function(){var dd=destinationChrono(inp.value);$("spPourDest").textContent=dd?"→ "+dd.txt+(dd.q==="seance"?chrono(sec):""):"Write a name";
    [].forEach.call(d.querySelectorAll("[data-sug]"),function(c){c.classList.toggle("on",norm(c.dataset.sug)===norm(inp.value))})};
  maj();inp.addEventListener("input",maj);
  var garderSeance=function(nom,routine,exos,estSeance){var fin=new Date(),se={type:"seance",v:2,date:auj(),nom:nom.slice(0,60),routine:routine,debut:new Date(fin-sec*1000).toISOString(),fin:fin.toISOString(),duree:sec,chrono:!!estSeance,exos:exos,note:"",maj:fin.toISOString()};
    var id="seance-"+se.date+"-"+Date.now().toString(36);
    sauver(id,se).then(function(){se.id=id;S.seances.push(se);majJournees();dire(nom+": "+chrono(sec)+" saved");rendre()}).catch(function(){dire("Couldn't save. Try again.")})};
  d.addEventListener("click",function(ev){if(ev.target===d){d.remove();return}
    var c=ev.target.closest("[data-sug]");if(c){inp.value=tr(c.dataset.sug);maj();return}
    var b=ev.target.closest("[data-pr]");if(!b)return;if(b.dataset.pr==="x"){d.remove();return}
    var nom=String(inp.value||"").trim(),dd=destinationChrono(nom);if(!dd){dire("Write a name");inp.focus();return}d.remove();
    if(dd.q==="duree"){L.dureeChrono=sec;garder();rendre();dire("Workout duration: "+chrono(sec));return}
    if(dd.q==="serie"){var e=L.exos[dd.i],vide=e.series.filter(function(s){return!s.ok})[0],ns=serieTemps(L_tempo(e.t)?e.t:"temps",sec);if(!L_tempo(e.t))e.t="temps";
      if(vide)Object.assign(vide,ns);else e.series.push(ns);garder();rendre();dire(tr(e.nom)+": "+chrono(sec)+" logged");return}
    if(dd.q==="exo"){var inf=infoExo(nom),t=inf&&L_tempo(inf.t)?inf.t:"temps",ne=nouvelExo(inf?inf.nom:nom,{t:t,series:1});ne.t=t;ne.series=[serieTemps(t,sec)];L.exos.push(ne);garder();rendre();dire(tr(ne.nom)+": "+chrono(sec)+" logged");return}
    if(dd.q==="seance"){garderSeance(dd.r.nom,dd.r.id,[],true);return}
    if(dd.q==="exoSeul"){var i2=infoExo(nom);garderSeance(i2.nom,null,[{nom:i2.nom,t:i2.t,series:[serieTemps(i2.t,sec)]}],false);return}
    garderSeance(nom,null,[],true)});
  setTimeout(function(){try{inp.focus();inp.select()}catch(x){}},80)}
// valider une série : chrono de récup + record en direct
function valider(i,j){var e=S.live.exos[i],s=e.series[j];if(!e||!s)return;
  if(!s.ok){var cs=colsDe(e.t,e);var vide=cs.every(function(k){return s[k]==null});
    if(vide){var c=cible(e,S.live.id),p=c&&c.sets[Math.min(j,c.sets.length-1)];if(p)Object.keys(p).forEach(function(k){if(k!=="k"&&p[k]!=null)s[k]=p[k]});}
    if(cs.every(function(k){return s[k]==null})){dire("Log at least one number");return}
    s.ok=true;if(navigator.vibrate)try{navigator.vibrate(30)}catch(x){}
    // la série suivante reprend ces chiffres, case par case (26/12 : les reps du plan déjà remplies empêchaient de reprendre le poids)
    var n=e.series[j+1];if(n&&!n.ok)cs.forEach(function(k){if(n[k]==null&&!(n.k==="d"&&k==="kg")&&!(n.k==="r"&&k==="reps"))n[k]=s[k]}); // dégressive : la charge change ; rest-pause : les reps changent
    verifRecord(e,s);
    var direct=S.live.mode==="direct",X=S.live.exos,g=groupe(i),afaire=function(x){return x.series.some(function(y){return!y.ok})};
    if(n&&!n.ok&&(n.k==="d"||n.k==="r")){if(direct){if(n.k==="r")lancerRepos(15,e.nom);else{S.repos=null;majRepos();natifRepos()}}}
    else if(g[1]>g[0]&&s.k!=="e"){var su=-1,q;for(q=i+1;q<=g[1]&&su<0;q++)if(afaire(X[q]))su=q;
      var tour=su<0;if(tour)for(q=g[0];q<=g[1]&&su<0;q++)if(afaire(X[q]))su=q;
      if(direct){var rc=X[g[1]].recup||e.recup;if(!tour){S.repos=null;majRepos();natifRepos()}else if(rc)lancerRepos(rc,su>=0?X[su].nom:e.nom)}
      if(su>=0&&su!==i){if(!tour)dire("Go straight to: "+X[su].nom);if(!S.liste&&S.focus===i){S.focus=su;setTimeout(function(){window.scrollTo(0,0)},50)}}}
    else if(direct&&e.recup)lancerRepos(e.recup,e.nom)}
  else s.ok=false;
  if(e.series.every(function(x){return x.ok})&&S.deplie===i)S.deplie=null;
  if(!S.liste&&S.focus===i&&e.series.every(function(x){return x.ok})){var nx=S.live.exos.findIndex(function(x,k){return k!==i&&(!x.series.length||x.series.some(function(y){return!y.ok}))});
    if(nx>=0){S.focus=nx;dire("Next exercise: "+tr(S.live.exos[nx].nom));setTimeout(function(){window.scrollTo(0,0)},50)}else dire("All exercises are done: tap Finish")}
  garder();rendre()}
function verifRecord(e,s){if(s.k==="e")return;var h=histo(e.nom,S.live.id);if(!h.length)return;var a=meilleurs(h),t=e.t,cle=norm(e.nom),msg=null;
  S.live.prs=S.live.prs||{};
  if(t==="muscu"){var x=e1rm(s.kg,s.reps);if(x&&a.e1rm&&x>a.e1rm.v+0.01&&!(S.live.prs[cle]&&S.live.prs[cle]>=x)){S.live.prs[cle]=x;msg="Record · "+tr(e.nom)+" · estimated 1RM "+fx(Math.round(x*10)/10)+" kg"}
    else if(s.kg&&a.kg&&s.kg>a.kg.v&&!(S.live.prs[cle+"kg"]>=s.kg)){S.live.prs[cle+"kg"]=s.kg;msg="Record · "+tr(e.nom)+" · "+fx(s.kg)+" kg"}}
  else if(t==="pdc"&&s.reps&&a.reps&&s.reps>a.reps.v&&!(S.live.prs[cle]>=s.reps)){S.live.prs[cle]=s.reps;msg="Record · "+tr(e.nom)+" · "+s.reps+" reps"}
  else if(t==="temps"&&s.sec&&a.sec&&s.sec>a.sec.v&&!(S.live.prs[cle]>=s.sec)){S.live.prs[cle]=s.sec;msg="Record · "+tr(e.nom)+" · "+s.sec+" s"}
  if(msg){dire(msg);son([880,1175,1568],0.09)}}
// chrono de récupération
function lancerRepos(sec,nom){if(S.chr&&S.chr.ex!=null)return;S.repos={fin:Date.now()+sec*1000,total:sec,nom:nom,sonne:false};natifRepos();majRepos()}
// App Android (26/12) : la fin de la récup est programmée sur le téléphone ; écran éteint ou app en arrière-plan, il prévient (notification, son, vibration).
// Appelée aussi deux fois par seconde : dès que la récup change ou s'arrête, l'alarme suit.
var finNatif=0;function natifRepos(){var N=window.CarnetNatif,r=S.repos,f=r?r.fin:0,av=finNatif;if(f===av)return;finNatif=f;if(!N||!N.recup)return;
  try{if(f)N.recup(String(Math.round(f)),r.nom);else if(av>Date.now())N.recupStop()}catch(x){}} // récup finie : on n'annule pas une alarme en train de partir
// sonne aussi quand l'élève est ailleurs dans l'app ; si le téléphone a déjà prévenu, la page ne sonne pas une deuxième fois
function sonneRepos(){var r=S.repos,reste=r?(r.fin-Date.now())/1000:1;if(reste>0||r.sonne)return;r.sonne=true;var N=window.CarnetNatif;
  if(N&&N.recup&&(document.hidden||reste<-2))return;son([660,660,990],0.16);if(navigator.vibrate)try{navigator.vibrate([200,100,200])}catch(x){}}
function majRepos(){var r=S.repos;if(!r||S.vue!=="live"||!visible()){barre.hidden=true;return}
  var reste=(r.fin-Date.now())/1000;barre.hidden=false;
  if(reste<=0){sonneRepos();barre.classList.add("fini");
    if(reste<-6){S.repos=null;barre.hidden=true;barre.classList.remove("fini");return}}
  if(!barre.firstChild||!barre.querySelector(".t"))barre.innerHTML='<span class="t"></span><span class="l"></span><button type="button" data-r="-15">−15</button><button type="button" data-r="15">+15</button><button type="button" data-r="x">Skip</button>';
  barre.querySelector(".t").textContent=reste>0?chrono(reste):"Go";
  barre.querySelector(".l").textContent=reste>0?"Rest · "+tr(r.nom):"Next set";
  barre.style.setProperty("--p",Math.max(0,Math.min(100,(1-reste/r.total)*100))+"%")}
barre.addEventListener("click",function(e){var b=e.target.closest("[data-r]");if(!b||!S.repos)return;var v=b.dataset.r;
  if(v==="x"){S.repos=null;natifRepos();barre.hidden=true;barre.classList.remove("fini");return}
  S.repos.fin+=(+v)*1000;S.repos.total=Math.max(S.repos.total+(+v),1);S.repos.sonne=false;barre.classList.remove("fini");natifRepos();majRepos()});
setInterval(function(){sonneRepos();natifRepos();if(S.chr&&visible())chrRendre();if(S.vue==="live"&&S.live&&visible()){var c=$("spChrono");if(c&&S.live.debut)c.textContent=chrono((Date.now()-new Date(S.live.debut))/1000);majRepos();chrRendre()}},500);
var actx=null;function son(fr,dur){try{actx=actx||new(window.AudioContext||window.webkitAudioContext)();var t=actx.currentTime;
  fr.forEach(function(f,i){var o=actx.createOscillator(),g=actx.createGain();o.frequency.value=f;o.type="sine";g.gain.setValueAtTime(0.0001,t+i*(dur+0.05));
    g.gain.exponentialRampToValueAtTime(0.25,t+i*(dur+0.05)+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t+i*(dur+0.05)+dur);o.connect(g);g.connect(actx.destination);o.start(t+i*(dur+0.05));o.stop(t+i*(dur+0.05)+dur+0.02)})}catch(e){}}
var verrou=null;function eveil(on){try{if(on&&navigator.wakeLock&&!verrou)navigator.wakeLock.request("screen").then(function(v){verrou=v;v.addEventListener("release",function(){verrou=null})}).catch(function(){});
  else if(!on&&verrou){verrou.release();verrou=null}}catch(e){}}
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible"&&S.vue==="live"&&S.live&&S.live.mode==="direct")eveil(true)});

// ───── fin de séance ─────
function seanceDuLive(){var L=S.live,fin=new Date();
  var se={type:"seance",v:2,date:L.date,nom:(L.nom||"Workout").trim().slice(0,60),routine:L.routine||null,
    exos:L.exos.map(function(e){return Object.assign(e.f?{f:e.f,p:e.p||{},mvts:e.mvts||[]}:drapeaux({sup:e.sup,pyr:e.pyr}),{nom:e.nom,t:e.t,rmin:e.rmin||null,rmax:e.rmax||null,recup:e.recup||null,note:e.note||"",series:e.series.filter(function(s){return s.ok}).map(function(s){var o={k:s.k||"n",ok:true};["kg","reps","sec","min","km","tours","tot","tenu","sur","cap","tps","al","co"].forEach(function(k){if(s[k]!=null)o[k]=s[k]});if(s.txt)o.txt=s.txt;return o})})}).filter(function(e){return e.series.length}),
    note:L.note||"",ressenti:L.ressenti||null,maj:fin.toISOString()};
  if(L.mode==="direct"){se.debut=L.debut;se.fin=fin.toISOString();se.duree=Math.round((fin-new Date(L.debut))/1000)}
  else if(L.mode==="edit"){se.debut=L.debutOrig||null;se.fin=L.finOrig||null;se.duree=L.dureeOrig||null;if(L.dureeMin)se.duree=Math.round(num(L.dureeMin)*60)}
  else if(L.dureeMin)se.duree=Math.round(num(L.dureeMin)*60);
  if(L.dureeChrono){se.duree=L.dureeChrono;se.chrono=true}
  se.id=L.id||("seance-"+se.date+"-"+Date.now().toString(36));return se}
function vFin(){var L=S.live,se=seanceDuLive(),prs=recordsDe(se),v=volumeSeance(se),prec=null;
  if(se.routine){var l=seancesTri().filter(function(s){return s.routine===se.routine&&s.id!==se.id});prec=l[l.length-1]}
  var h='<div class="spCarte spFin"><h2 class="spT">Workout finished</h2><p class="spSous">'+esc(se.nom)+' · '+dateL(se.date)+'</p><div class="gros'+(v?"":" c3")+'">'+
    '<div><b>'+(se.duree?duree(se.duree):"—")+'</b><span>Duration</span></div><div><b>'+nbSeries(se)+'</b><span>Sets</span></div>'+
    (v?'<div><b>'+Math.round(v)+' kg</b><span>Lifted</span></div>':'')+'<div><b>'+prs.length+'</b><span>Record'+(prs.length>1?"s":"")+'</span></div></div>';
  if(prec){var vp=volumeSeance(prec);if(vp&&v){var d=Math.round((v-vp)/vp*100);h+='<p class="spSous">Compared with last time ('+dateC(prec.date)+') : <b class="'+(d>=0?"up":"down")+'">'+(d>=0?"+":"")+d+'%</b> of volume.</p>'}}
  if(prs.length)h+='<div class="spPrL">'+prs.map(function(r){return'<div><span>'+esc(r.nom)+' · '+esc(r.quoi)+'</span><b>'+esc(r.val)+'</b></div>'}).join("")+'</div>';
  var cmp=comparer(se);if(cmp)h+='<div class="lbl">Compared with last time</div><div class="spCmp">'+cmp+'</div>';
  var nv=0;L.exos.forEach(function(e){e.series.forEach(function(x){if(!x.ok)nv++})});
  if(nv&&se.exos.length)h+='<p class="spSous">'+nv+' set'+(nv>1?"s":"")+' not completed:'+(nv>1?' they':' it')+' won\'t be kept'+'. <button type="button" class="spLien" data-a="retourLive">Go back and complete them</button></p>';
  if(!se.exos.length&&!L.dureeChrono)h+='<p class="spVide">Nothing logged, and that\'s fine: your workout still counts.</p>';
  h+='<div class="lbl">How the workout felt</div><div class="spRess">'+["Very easy","Easy","Fair","Hard","Very hard"].map(function(t,i){return'<button type="button" data-a="ress" data-v="'+(i+1)+'" class="'+(L.ressenti===i+1?"on":"")+'">'+t+'</button>'}).join("")+'</div>';
  h+='<textarea data-f="note" placeholder="A note on the workout (shape, pain, context)…">'+esc(L.note||"")+'</textarea>';
  if(!L.routine&&se.exos.length)h+='<label class="spCoche"><input type="checkbox" data-f="garderType"'+(L.garderType?" checked":"")+'> Also save as a workout template</label>';
  else if(L.routine&&L.ref&&L.ref!==JSON.stringify(L.exos.map(function(e){return norm(e.nom)})))h+='<label class="spCoche"><input type="checkbox" data-f="majType"'+(L.majType?" checked":"")+'> Keep these exercise changes in the template</label>';
  h+='<button type="button" class="spBtn" data-a="enregistrer">Save the workout</button><div class="spRang"><button type="button" class="spBtn2" data-a="retourLive">Back to the workout</button></div><div class="spEtat" id="spEtat"></div></div>';
  return h}
function comparer(se,ref){return(se.exos||[]).map(function(e){var t=e.t||typeDe(e.nom),p=null;
    if(ref){p=(ref.exos||[]).filter(function(x){return norm(x.nom)===norm(e.nom)})[0];if(p&&!travail(p.series).length)p=null}
    else{var h=histo(e.nom,se.id).filter(function(x){return x.date<se.date||(x.date===se.date&&(x.seance.debut||"")<(se.debut||""))});p=h.length?h[h.length-1].exo:null}
    if(!p)return ref?'<div><span>'+esc(e.nom)+'</span><span><em>new</em></span></div>':"";
    var m=mesure(t,t==="cardio"&&(travail(e.series).concat(travail(p.series))).some(function(s){return s.km})),a=valeur(travail(p.series),m),b=valeur(travail(e.series),m);
    if(a==null||b==null)return"";var d=Math.round((b-a)*100)/100;
    return'<div><span>'+esc(e.nom)+'</span><span>'+esc(txtU(a,m.u))+' → <b>'+esc(txtU(b,m.u))+'</b> '+(d?'<em class="'+((m.u==="t"?d<0:d>0)?"up":"down")+'">'+(d>0?"+":"−")+esc(txtU(Math.abs(d),m.u))+'</em>':'<em>=</em>')+'</span></div>'}).join("")}
// jours où une séance est enregistrée : sport + nutrition le même jour = +100 points (index.html)
function majJournees(){try{if(window.__journeeML)window.__journeeML.sport(S.seances.map(function(s){return s.date}))}catch(e){}}
var enreg=false;
function enregistrer(){if(enreg)return;var L=S.live,se=seanceDuLive();
  if(!col){$("spEtat").textContent="Carnet offline: nothing could be saved.";return}
  enreg=true;$("spEtat").textContent="Saving…";var id=se.id,doc=Object.assign({},se);delete doc.id;
  var suite=[];
  if(L.garderType&&!L.routine){var r={type:"routine",nom:se.nom,jours:[],source:"moi",ordre:S.routines.length,exos:se.exos.map(function(e){return e.f?baseF(e.f,e.p,e.mvts):Object.assign({nom:e.nom,t:e.t,rmin:e.rmin,rmax:e.rmax,recup:e.recup,note:e.note||""},gabarit(e))}),maj:se.maj};
    var rid="routine-"+Date.now().toString(36);doc.routine=rid;se.routine=rid;suite.push(sauver(rid,r).then(function(){r.id=rid;S.routines.push(r)}))}
  if(L.majType&&L.routine){var ro=S.routines.filter(function(x){return x.id===L.routine})[0];if(ro){ro.exos=L.exos.map(function(e){var a=ro.exos.filter(function(x){return norm(x.nom)===norm(e.nom)})[0];return a||(e.f?baseF(e.f,e.p,e.mvts):null)||Object.assign({nom:e.nom,t:e.t,rmin:e.rmin,rmax:e.rmax,recup:e.recup,note:e.note||""},gabarit(e,true))});
    var rd=Object.assign({},ro);delete rd.id;rd.maj=se.maj;suite.push(sauver(ro.id,rd))}}
  // récup mémorisée par exercice
  L.exos.forEach(function(e){if(e.recup)S.prefs.recup[norm(e.nom)]=e.recup});suite.push(sauverPrefs());
  sauver(id,doc).then(function(){return Promise.all(suite)}).then(function(){
    S.seances=S.seances.filter(function(x){return x.id!==id});S.seances.push(se);
    S.live=null;S.repos=null;planNatif(null);oublierBrouillon();eveil(false);enreg=false;majJournees();dire("Workout saved");S.detail=id;aller("detail")
  }).catch(function(){enreg=false;$("spEtat").textContent="It wasn't saved. Try again: your workout is kept on this phone."})}

// ───── fiche exercice ─────
function vExo(){var nom=S.exo,h=histo(nom),t=(h.length&&h[h.length-1].exo.t)||typeDe(nom),r=meilleurs(h),inf=infoExo(nom);
  var o='<div class="spCarte"><h2 class="spT">'+esc(nom)+'</h2><p class="spSous">'+esc([inf&&tr(inf.m),inf&&inf.s.length?"also "+inf.s.map(tr).join(", "):"",TYPES[t]].filter(Boolean).join(" · "))+'</p>';
  if(!h.length)return o+'<p class="spVide">No completed sets on this exercise yet.</p><button type="button" class="spBtn2" data-a="'+(S.retourExo||"accueil")+'">'+(S.retourExo==="liveRet"?"← Back to the workout":"← Back")+'</button></div>';
  var st=[];
  if(t==="muscu"){if(r.e1rm)st.push(["Estimated 1RM",fx(Math.round(r.e1rm.v*10)/10)+" kg",fx(r.e1rm.kg)+"×"+r.e1rm.reps+" · "+dateC(r.e1rm.date)]);
    if(r.kg)st.push(["Max load",fx(r.kg.v)+" kg",r.kg.reps+" reps · "+dateC(r.kg.date)]);if(r.vol)st.push(["Volume record",Math.round(r.vol.v)+" kg","in one workout · "+dateC(r.vol.date)])}
  else if(t==="pdc"){if(r.reps)st.push(["Max reps",r.reps.v,"in one set · "+dateC(r.reps.date)]);if(r.kg)st.push(["Max added weight","+"+fx(r.kg.v)+" kg",dateC(r.kg.date)])}
  else if(t==="fct"){if(r.smin)st.push(["Best time",chrono(r.smin.v),dateC(r.smin.date)])}
  else if(t==="amrap"){if(r.tot)st.push(["Total reps",r.tot.v,dateC(r.tot.date)])}
  else if(t==="amrapt"){if(r.tours)st.push(["Rounds",r.tours.v,dateC(r.tours.date)])}
  else if(t==="exos"){if(r.tenu)st.push(["Exercises held",r.tenu.v,dateC(r.tenu.date)])}
  else if(t==="rounds"){if(r.tenu)st.push(["Rounds held",r.tenu.v,dateC(r.tenu.date)])}
  else if(t==="tenu"){if(r.tenu)st.push(["Held",r.tenu.v,dateC(r.tenu.date)])}
  else if(t==="temps"){if(r.sec)st.push(["Max time",r.sec.v+" s",dateC(r.sec.date)])}
  else{if(r.km)st.push(["Max distance",fx(r.km.v)+" km",dateC(r.km.date)]);if(r.min)st.push(["Max duration",fx(r.min.v)+" min",dateC(r.min.date)])}
  st.push(["Workouts",h.length,"since "+dateC(h[0].date)]);
  o+='<div class="spStats">'+st.map(function(x){return'<div><span>'+x[0]+'</span><b>'+esc(x[1])+'</b><small>'+esc(x[2])+'</small></div>'}).join("")+'</div>';
  var ch=t==="muscu"?[["kg","Max load"],["e1rm","Estimated 1RM"],["vol","Volume"]]:t==="pdc"?[["reps","Max reps"],["tot","Total reps"]]:t==="temps"?[["sec","Max time"]]:t==="fct"?[["smin","Time"]]:t==="amrap"?[["tot","Total reps"]]:t==="amrapt"?[["tours","Rounds"]]:t==="exos"?[["tenu","Exercises held"]]:t==="rounds"?[["tenu","Rounds held"]]:t==="tenu"?[["tenu","Held"]]:[["km","Distance"],["min","Duration"]];
  if(!ch.some(function(c){return c[0]===S.graphe}))S.graphe=ch[0][0];
  o+='<div class="spSel">'+ch.map(function(c){return'<button type="button" class="spChip'+(c[0]===S.graphe?" on":"")+'" data-a="graphe" data-g="'+c[0]+'">'+c[1]+'</button>'}).join("")+'</div>';
  var pts=h.map(function(x){var w=travail(x.series),v=null;
    if(S.graphe==="e1rm")w.forEach(function(s){var e=e1rm(s.kg,s.reps);if(e&&(v==null||e>v))v=e});
    else if(S.graphe==="kg")w.forEach(function(s){if(s.kg&&(v==null||s.kg>v))v=s.kg});
    else if(S.graphe==="vol"){v=0;w.forEach(function(s){if(s.kg&&s.reps)v+=s.kg*s.reps})}
    else if(S.graphe==="smin")w.forEach(function(s){if(s.sec&&!s.cap&&(v==null||s.sec<v))v=s.sec});
    else if(S.graphe==="tot"&&t==="pdc"){v=0;w.forEach(function(s){v+=s.reps||0})}
    else w.forEach(function(s){if(s[S.graphe]!=null&&(v==null||s[S.graphe]>v))v=s[S.graphe]});
    return{d:x.date,v:v}}).filter(function(p){return p.v!=null&&p.v>0});
  o+=courbe(pts,S.graphe==="smin");
  o+='<div class="lbl" style="margin:12px 0 2px">History</div>'+h.slice().reverse().slice(0,30).map(function(x){var b=meilleurs([x]).e1rm;
    return'<div class="spHist"><b>'+dateL(x.date)+' · '+esc(x.seance.nom||"Workout")+'</b><div class="s">'+travail(x.series).map(function(s){var tx=esc(txtSerie(s,t));return b&&e1rm(s.kg,s.reps)===b.v&&t==="muscu"?"<em>"+tx+"</em>":tx}).join(" · ")+(x.exo.note?'<br><span style="color:var(--muted)">'+esc(x.exo.note)+'</span>':'')+'</div></div>'}).join("");
  return o+'<div class="spRang"><button type="button" class="spBtn2" data-a="'+(S.retourExo||"accueil")+'">'+(S.retourExo==="liveRet"?"← Back to the workout":"← Back")+'</button></div></div>'}
function courbe(pts,inv){if(pts.length<2)return'<p class="spVide">'+(pts.length?"The curve appears from two workouts on.":"No data for this chart.")+'</p>';
  var W=600,H=200,g=34,d=12,vs=pts.map(function(p){return p.v}),mn=Math.min.apply(null,vs),mx=Math.max.apply(null,vs);if(mx===mn){mx+=1;mn-=1}
  var pad=(mx-mn)*0.12;mn-=pad;mx+=pad;var t0=new Date(pts[0].d).getTime(),t1=new Date(pts[pts.length-1].d).getTime();if(t1===t0)t1=t0+1;
  var X=function(p){return g+(new Date(p.d).getTime()-t0)/(t1-t0)*(W-g-d)},Y=function(v){return d+(1-(v-mn)/(mx-mn))*(H-d-22)};
  var best=-Infinity,li=pts.map(function(p,i){return(i?"L":"M")+X(p).toFixed(1)+" "+Y(p.v).toFixed(1)}).join(" ");
  var ar=li+" L"+X(pts[pts.length-1]).toFixed(1)+" "+(H-22)+" L"+X(pts[0]).toFixed(1)+" "+(H-22)+" Z";
  var s='<svg class="spCourbe" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Progress curve">';
  [mn+pad,(mn+mx)/2,mx-pad].forEach(function(v){s+='<line class="ax" x1="'+g+'" x2="'+(W-d)+'" y1="'+Y(v).toFixed(1)+'" y2="'+Y(v).toFixed(1)+'" stroke-dasharray="3 4"/><text x="'+(g-5)+'" y="'+(Y(v)+3).toFixed(1)+'" text-anchor="end">'+(inv?chrono(v):fx(Math.round(v*10)/10))+'</text>'});
  s+='<path class="ar" d="'+ar+'"/><path class="li" d="'+li+'"/>';
  pts.forEach(function(p){var pr=inv?best===-Infinity||p.v<best:p.v>best;if(pr)best=p.v;s+='<circle class="pt'+(pr?" pr":"")+'" cx="'+X(p).toFixed(1)+'" cy="'+Y(p.v).toFixed(1)+'" r="'+(pts.length>30?2.5:4)+'"/>'});
  s+='<text x="'+g+'" y="'+(H-6)+'">'+dateC(pts[0].d)+'</text><text x="'+(W-d)+'" y="'+(H-6)+'" text-anchor="end">'+dateC(pts[pts.length-1].d)+'</text></svg>';
  return s+'<p class="spLeg">Solid dots: a new record that day.</p>'}

// ───── détail d'une séance passée ─────
function vDetail(){var se=S.seances.filter(function(x){return x.id===S.detail})[0];if(!se){S.vue="accueil";return vAccueil()}
  var prs=recordsDe(se),v=volumeSeance(se);
  var o='<div class="spCarte"><h2 class="spT">'+esc(se.nom||"Workout")+'</h2><p class="spSous">'+dateL(se.date)+(se.duree?" · "+duree(se.duree):"")+txtNb(se)+(v?" · "+Math.round(v)+" kg lifted":"")+(se.ressenti?" · "+["Very easy","Easy","Fair","Hard","Very hard"][se.ressenti-1].toLowerCase():"")+'</p>';
  if(prs.length)o+='<div class="spPrL">'+prs.map(function(r){return'<div><span>'+esc(r.nom)+' · '+esc(r.quoi)+'</span><b>'+esc(r.val)+'</b></div>'}).join("")+'</div>';
  var mesNoms=(se.exos||[]).map(function(e){return norm(e.nom)});
  var anc=seancesTri().filter(function(x){return x.id!==se.id&&(x.date<se.date||(x.date===se.date&&(x.debut||"")<(se.debut||"")))&&(x.exos||[]).some(function(e){return mesNoms.indexOf(norm(e.nom))>=0&&travail(e.series).length})}).reverse();
  var memes=anc.filter(function(x){return(se.routine&&x.routine===se.routine)||norm(x.nom)===norm(se.nom)}),autres=anc.filter(function(x){return memes.indexOf(x)<0});
  if(anc.length){var ref=S.cmpRef&&S.cmpRef.pour===se.id?anc.filter(function(x){return x.id===S.cmpRef.id})[0]:null;
    var opt=function(x){return'<option value="'+esc(x.id)+'"'+(ref&&ref.id===x.id?" selected":"")+'>'+esc(dateC(x.date)+" · "+(x.nom||"Workout"))+'</option>'};
    o+='<div class="lbl">Compare with</div><select class="spCmpSel" data-cmp="1"><option value="">the time before (per exercise)</option>'+(memes.length?'<optgroup label="Même séance">'+memes.map(opt).join("")+'</optgroup>':'')+(autres.length?'<optgroup label="Autres séances">'+autres.slice(0,60).map(opt).join("")+'</optgroup>':'')+'</select>';
    var cmp=comparer(se,ref);if(cmp)o+='<div class="spCmp">'+cmp+'</div>';
    if(ref){var manq=(ref.exos||[]).filter(function(x){return!(se.exos||[]).some(function(y){return norm(y.nom)===norm(x.nom)})});if(manq.length)o+='<p class="spSous">On '+dateC(ref.date)+' you also had: '+esc(manq.map(function(x){return tr(x.nom)}).join(", "))+'.</p>'}}
  o+=(se.exos||[]).map(function(e){var t=e.t||typeDe(e.nom);return'<div class="spHist"><b><button type="button" class="spLien" data-a="exo" data-n="'+brut(e.nom)+'">'+esc(e.nom)+'</button></b><div class="s">'+esc(resumeSeries(e.series,t))+(e.note?'<br><span style="color:var(--muted)">'+esc(e.note)+'</span>':'')+'</div></div>'}).join("");
  if(se.note)o+='<div class="spHist"><b>Note</b><div class="s">'+esc(se.note)+'</div></div>';
  o+='<div class="spRang"><button type="button" class="spBtn2" data-a="accueil">← Back</button><button type="button" class="spBtn2" data-a="refaire">Repeat this workout</button><button type="button" class="spBtn2" data-a="modifier">Edit</button><button type="button" class="spBtn2 ko" data-a="suppr">'+(S.confSuppr?"Confirm deletion":"Delete")+'</button></div><div class="spEtat" id="spEtat"></div></div>';
  return o}

// ───── mes jours de sport (Sami, 23/12) : toutes les séances sur un écran, un appui par jour ─────
function vJours(){return'<div class="spCarte spRout"><h2 class="spT">My training days</h2><p class="spSous">Tap a day to add or remove it. It saves by itself.</p>'+
  routinesTri().map(function(r){return'<div class="lbl" style="margin-top:14px">'+esc(r.nom)+'</div><div class="spJsel">'+
    JL.map(function(j,i){var on=(r.jours||[]).indexOf(j)>=0;return'<button type="button" data-a="jourDe" data-r="'+esc(r.id)+'" data-j="'+j+'" aria-pressed="'+on+'" class="'+(on?"on":"")+'">'+JC[i]+'</button>'}).join("")+'</div>'}).join("")+
  '<div class="spEtat" id="spEtat"></div></div>'}
var tJours={};
function changeJour(id,j){var r=S.routines.filter(function(x){return x.id===id})[0];if(!r)return;
  var js=(r.jours||[]).slice(),k=js.indexOf(j);if(k>=0)js.splice(k,1);else js.push(j);
  r.jours=JL.filter(function(x){return js.indexOf(x)>=0});r.joursPerso=true;r.maj=new Date().toISOString();rendre();
  clearTimeout(tJours[id]);tJours[id]=setTimeout(function(){var d=Object.assign({},r);delete d.id;
    sauver(id,d).catch(function(){var e=$("spEtat");if(e)e.textContent="It wasn't saved. Try again.";else dire("It wasn't saved. Try again.")})},400)}

// ───── séance type ─────
function vRout(){var r=S.rout;
  var o='<div class="spCarte spRout"><h2 class="spT">'+(r.id?"Workout template":"New workout template")+'</h2>'+(r.source==="coach"?'<p class="spSous">Taken from your coaching '+esc(r.coachVersion||"")+(r.page?", page "+esc(r.page):"")+'.'+(r.consigne?" "+esc(r.consigne):"")+' Your changes stay until the next coaching you upload.</p>':'')+
    '<input type="text" data-rf="nom" value="'+esc(r.nom||"")+'" placeholder="Name (e.g. Upper body A)"><div class="lbl" style="margin-top:12px">Planned days</div><div class="spJsel">'+
    JL.map(function(j,i){return'<button type="button" data-a="rjour" data-j="'+j+'" class="'+((r.jours||[]).indexOf(j)>=0?"on":"")+'">'+JC[i]+'</button>'}).join("")+'</div>';
  o+='<div class="lbl">Exercises</div>'+(r.exos.length?"":'<p class="spVide">No exercises.</p>')+r.exos.map(function(e,i){if(e.f&&FORMATS[e.f])return'<div class="spRx"><b class="spRxNom">'+esc(e.nom)+'</b><span class="act"><button type="button" class="spIco" data-a="rmonter" data-i="'+i+'" aria-label="Move up">↑</button><button type="button" class="spIco" data-a="rretirer" data-i="'+i+'" aria-label="Remove">✕</button></span><button type="button" class="spBtn2 mini" data-a="rFmt" data-i="'+i+'">Set up</button></div>';
    var t=TYPES[e.t]?e.t:typeDe(e.nom);e.t=t;
    var reps=t==="muscu"||t==="pdc",dur=t==="temps"||t==="cardio"||t==="combat";
    return'<div class="spRx"><input type="text" class="spRxNom" data-ri="'+i+'" data-rt="nom" value="'+esc(e.nom)+'" aria-label="Exercise name"><span class="act"><button type="button" class="spIco" data-a="rmonter" data-i="'+i+'" aria-label="Move up">↑</button><button type="button" class="spIco" data-a="rretirer" data-i="'+i+'" aria-label="Remove">✕</button></span>'+
      '<span class="p"><select data-ri="'+i+'" data-rt="t">'+Object.keys(TYPES).map(function(k){return'<option value="'+k+'"'+(k===t?" selected":"")+'>'+TYPES[k]+'</option>'}).join("")+'</select></span>'+
      '<span class="p"><input inputmode="numeric" data-ri="'+i+'" data-rk="series" value="'+(e.series!=null?fx(e.series):"")+'"> sets'+
        (reps?' · <input class="spReps" data-ri="'+i+'" data-rt="reps" value="'+esc(repsTxt(e))+'" placeholder="10 or 8-12"> reps':'')+
        (dur?' · <input inputmode="numeric" data-ri="'+i+'" data-rk="duree" value="'+(e.duree!=null?fx(e.duree):"")+'"> s per set':'')+
        ' · rest <input inputmode="numeric" data-ri="'+i+'" data-rk="recup" value="'+(e.recup!=null?fx(e.recup):"")+'"> s</span>'+
      (reps||i<r.exos.length-1?'<span class="p spRm">'+[["sup","Superset with the next one",i<r.exos.length-1,e.sup],["pyr","Pyramid",reps,e.pyr],["d","Drop set at the end",reps,e.fin==="d"],["r","Rest-pause at the end",reps,e.fin==="r"]].filter(function(x){return x[2]}).map(function(x){return'<label><input type="checkbox" data-ri="'+i+'" data-rc="'+x[0]+'"'+(x[3]?" checked":"")+'> '+x[1]+'</label>'}).join("")+'</span>':'')+
      '<textarea class="spRxNote" data-ri="'+i+'" data-rt="note" placeholder="Instruction (optional)">'+esc(noteUtile(e.note))+'</textarea></div>'}).join("");
  o+='<div class="spRang"><button type="button" class="spBtn2" data-a="rajout">+ Add an exercise</button></div>';
  o+='<div class="spRang"><button type="button" class="spBtn" data-a="rsauver">Save</button></div><div class="spRang">'+(r.id?'<button type="button" class="spBtn2" data-a="routDemarrer">Start</button>':'')+'<button type="button" class="spBtn2" data-a="accueil">← Back</button>'+(r.id?'<button type="button" class="spBtn2 ko" data-a="rsuppr">'+(S.confSuppr?"Confirm":"Delete")+'</button>':'')+'</div><div class="spEtat" id="spEtat"></div></div>';
  return o}

// ───── sélecteur d'exercice ─────
var pick=null;
function ouvrirPick(cb,cbF){pick={q:"",m:"To"+"us",cbF:cbF||function(b){S.live.exos.push(nouvelF(b));if(!S.liste)S.focus=S.live.exos.length-1;garder();rendre()},cb:cb||function(nom){var inf=infoExo(nom);S.live.exos.push(nouvelExo(nom,inf?{t:inf.t}:null));garder();rendre();
  setTimeout(function(){var l=app.querySelectorAll(".spExo");if(l.length)l[l.length-1].scrollIntoView({behavior:"smooth",block:"start"})},60)},nouv:false};
  var d=document.createElement("div");d.className="spPick";d.id="spPick";document.body.appendChild(d);rendPick();setTimeout(function(){var i=d.querySelector("input");if(i)i.focus()},80)}
function fermerPick(){var d=$("spPick");if(d)d.remove();pick=null}
function rendPick(){var d=$("spPick");if(!d||!pick)return;var q=norm0(pick.q),cherche=function(n){return norm0(tr(n))+" | "+norm0(n)};
  var recents=[];seancesTri().reverse().forEach(function(se){(se.exos||[]).forEach(function(e){if(recents.indexOf(e.nom)<0)recents.push(e.nom)})});
  var tous=LIB.map(function(e){return e[0]}).concat((S.prefs.perso||[]).map(function(p){return p.nom}));
  recents.forEach(function(n){if(tous.indexOf(n)<0)tous.push(n)});
  var ls=tous.filter(function(n){var i=infoExo(n)||{};if(pick.m==="Récents")return recents.indexOf(n)>=0;if(pick.m==="Cardio")return i.t==="cardio";if(pick.m==="Combat")return i.t==="combat";
    if(pick.m!=="Tous"&&i.m!==pick.m&&(i.s||[]).indexOf(pick.m)<0)return false;return!q||cherche(n).indexOf(q)>=0||q.split(" ").every(function(w){return cherche(n).indexOf(w)>=0})});
  if(pick.m==="Récents")ls.sort(function(a,b){return recents.indexOf(a)-recents.indexOf(b)});
  var exact=tous.some(function(n){return norm(n)===norm(pick.q)});
  var chips=["Tous","Récents","CrossTraining","Endurance","Mobilité"].concat(MUSCLES).concat(["Cardio","Combat"]);
  var grp=pick.m==="CrossTraining"?"cross":pick.m==="Endurance"?"endu":pick.m==="Combat"?"combat":/^Mobil/.test(pick.m)?"mobi":"",fs=Object.keys(FORMATS).filter(function(f){return grp?FORMATS[f].g===grp&&(!q||norm(nomFmt(f)).indexOf(q)>=0):!grp&&q&&norm(nomFmt(f)).indexOf(q)>=0});if(grp&&grp!=="combat")ls=[];
  var foc=document.activeElement&&document.activeElement.dataset&&document.activeElement.dataset.pq;
  d.innerHTML='<div class="spPickIn" role="dialog" aria-label="Choose an exercise"><div class="spPickH"><input type="search" data-pq="1" value="'+esc(pick.q)+'" placeholder="Search (e.g. squat, curl…)"><button type="button" class="spBtn2" data-p="x">Close</button></div>'+
    '<div class="spChips">'+chips.map(function(c){return'<button type="button" class="spChip'+(c===pick.m?" on":"")+'" data-p="m" data-m="'+brut(c)+'">'+esc(c)+'</button>'}).join("")+'</div>'+
    (pick.nouv?'<div class="spNouv"><b>Create “'+esc(pick.q)+'”</b><select data-pn="t">'+Object.keys(TYPES).map(function(k){return'<option value="'+k+'">'+TYPES[k]+'</option>'}).join("")+'</select><select data-pn="m"><option value="">Main muscle (optional)</option>'+MUSCLES.map(function(m){return'<option value="'+brut(m)+'">'+tr(m)+'</option>'}).join("")+'</select><button type="button" class="spBtn" data-p="creer">Create and add</button></div>':'')+
    '<div class="spPickL">'+(q&&!exact&&!pick.nouv?'<button type="button" class="spItem" data-p="nouv"><span class="g"><b>+ Create “'+esc(pick.q)+'”</b><small>Your own exercise</small></span></button>':'')+
    fs.map(function(f){return'<button type="button" class="spItem spFi2" data-p="fm" data-f="'+f+'"><span class="g"><b>'+esc(FORMATS[f].n)+(FORMATS[f].s?' <em>('+esc(FORMATS[f].s)+')</em>':'')+'</b><small>'+esc(FORMATS[f].d)+'</small></span></button>'}).join("")+
    ls.slice(0,80).map(function(n){var i=infoExo(n)||{},h=histo(n),l=h.length?h[h.length-1]:null;
      return'<button type="button" class="spItem" data-p="ch" data-n="'+brut(n)+'"><span class="g"><b>'+esc(n)+'</b><small>'+esc([tr(i.m),TYPES[i.t||"muscu"].split(" (")[0],l?"last: "+dateC(l.date):""].filter(Boolean).join(" · "))+'</small></span></button>'}).join("")+
    (ls.length||fs.length?"":'<p class="spVide">Nothing found. Type the name to create it.</p>')+'</div></div>';
  if(foc){var i=d.querySelector("[data-pq]");if(i){i.focus();var v=i.value;i.setSelectionRange(v.length,v.length)}}}
document.addEventListener("input",function(e){if(!pick||!e.target.dataset||!e.target.dataset.pq)return;pick.q=e.target.value;pick.nouv=false;rendPick()});
document.addEventListener("click",function(e){var d=$("spPick");if(!d||!pick)return;if(e.target===d){fermerPick();return}var b=e.target.closest("[data-p]");if(!b||!d.contains(b))return;var a=b.dataset.p;
  if(a==="x")fermerPick();
  else if(a==="m"){pick.m=b.dataset.m;rendPick()}
  else if(a==="nouv"){pick.nouv=true;rendPick()}
  else if(a==="fm"){var cf=pick.cbF,ff=b.dataset.f;fermerPick();feuilleF(baseF(ff),cf)}
  else if(a==="ch"){var cb=pick.cb,n=b.dataset.n;fermerPick();cb(n)}
  else if(a==="creer"){var nom=nomFr(pick.q.trim().slice(0,60));if(!nom)return;var t=d.querySelector("[data-pn=t]").value,m=d.querySelector("[data-pn=m]").value;
    S.prefs.perso=(S.prefs.perso||[]).filter(function(p){return norm(p.nom)!==norm(nom)});S.prefs.perso.push({nom:nom,t:t,m:m});sauverPrefs();var cb2=pick.cb;fermerPick();cb2(nom)}});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&pick)fermerPick()});

// confirmation sans fenêtre (les fenêtres de confirmation sont bloquées dans claude.ai) : second toucher dans les 4 s
var aConf=null;function ouiConf(cle,msg){var t=Date.now();if(aConf&&aConf.cle===cle&&t-aConf.t<4000){aConf=null;return true}aConf={cle:cle,t:t};dire(msg);return false}
// ───── saisie ─────
app.addEventListener("input",function(e){var el=e.target,d=el.dataset;
  if(S.vue==="live"&&S.live){
    if(d.fs){var ef=S.live.exos[+d.ex];poseF(ef,d.fs,num(el.value));garder();var zi=$("spFi"+d.ex);if(zi)zi.textContent=infoResF(ef);return}
    if(d.k!=null&&d.ex!=null){var s=S.live.exos[+d.ex].series[+d.se];s[d.k]=num(el.value);garder();return}
    if(d.o){var ex=S.live.exos[+d.ex];if(d.o==="lest"||d.o==="sup"||d.o==="pyr")return;if(d.o==="reps"){lireReps(el.value,ex);garder();clearTimeout(el._t);el._t=setTimeout(rendre,900);return}if(d.o==="note")ex.note=el.value;else if(d.o==="nom"){ex.nom=nomFr(el.value);garder();return}else if(d.o==="t"){ex.t=el.value;garder();rendre();return}else ex[d.o]=num(el.value);garder();
      if(d.o==="recup"||d.o==="rmin"||d.o==="rmax"){clearTimeout(el._t);el._t=setTimeout(rendre,700)}return}
    if(d.f==="nom")S.live.nom=el.value;else if(d.f==="date"){S.live.date=el.value&&el.value<=auj()?el.value:auj()}else if(d.f==="dureeMin")S.live.dureeMin=el.value;garder();return}
  if(S.vue==="fait"&&S.fait&&d.w){S.fait[d.w]=el.value;if(d.w==="quoi"){S.fait.rid=null;majFait()}return}
  if(S.vue==="fin"&&S.live){if(d.f==="note")S.live.note=el.value;else if(d.f==="garderType")S.live.garderType=el.checked;else if(d.f==="majType")S.live.majType=el.checked;garder();return}
  if(S.vue==="rout"&&S.rout){if(d.rf==="nom")S.rout.nom=el.value;else if(d.ri!=null){var re=S.rout.exos[+d.ri];if(d.rc){var on=el.checked;if(d.rc==="d"||d.rc==="r"){if(on)re.fin=d.rc;else delete re.fin}else if(on)re[d.rc]=true;else delete re[d.rc];rendre()}else if(d.rk)re[d.rk]=num(el.value);else if(d.rt==="nom")re.nom=nomFr(el.value);else if(d.rt==="reps")lireReps(el.value,re);else if(d.rt==="note")re.note=el.value;else if(d.rt==="t"){re.t=el.value;rendre()}}}});
app.addEventListener("change",function(e){var d=e.target.dataset;if(d.o==="k"&&S.live){S.live.exos[+d.ex].series[+d.se].k=e.target.value;garder();rendre();return}if((d.o==="sup"||d.o==="pyr")&&S.live){var mx=S.live.exos[+d.ex];if(e.target.checked)mx[d.o]=true;else delete mx[d.o];garder();rendre();return}if(d.o==="lest"&&S.live){var lx=S.live.exos[+d.ex];lx.lest=e.target.checked;if(!lx.lest)lx.series.forEach(function(x){delete x.kg});garder();rendre();return}if(d.cmp){S.cmpRef=e.target.value?{pour:S.detail,id:e.target.value}:null;rendre();return}if(S.vue==="live"&&d.o==="recup"){rendre()}if(S.vue==="fin"&&(d.f==="garderType"||d.f==="majType")){S.live[d.f]=e.target.checked;garder()}});
app.addEventListener("keydown",function(e){if(e.key==="Enter"&&e.target.dataset&&e.target.dataset.defi){e.preventDefault();var bt=app.querySelector('[data-a="defiOk"]');if(bt)bt.click()}});
app.addEventListener("focusin",function(e){if(e.target.classList.contains("spIn"))try{e.target.select()}catch(x){}});
app.addEventListener("click",function(){try{if(!actx)actx=new(window.AudioContext||window.webkitAudioContext)();if(actx.state==="suspended")actx.resume()}catch(x){}},true);
app.addEventListener("click",function(e){var b=e.target.closest("[data-a]");if(!b||!app.contains(b))return;var a=b.dataset.a,i=b.dataset.ex!=null?+b.dataset.ex:null,j=b.dataset.se!=null?+b.dataset.se:null;
  if(a!=="suppr"&&a!=="rsuppr")S.confSuppr=false;
  switch(a){
  case"accueil":S.exo=null;aller("accueil");break;
  case"reprendre":eveil(true);aller(S.live&&S.live.fini?"fin":"live");break;
  case"demarrer":case"routine":var r=S.routines.filter(function(x){return x.id===b.dataset.r})[0];if(!r)return;
    if(a==="routine"){S.rout=clone(r);S.rout.id=r.id;aller("rout")}else{if(S.live&&!ouiConf("rempl"+a,"A workout is in progress: tap again to replace it"))return;demarrer(r)}break;
  case"libre":if(S.live&&!ouiConf("rempl"+a,"A workout is in progress: tap again to replace it"))return;demarrer(null);break;
  case"fait":ouvreFait(S.routines.filter(function(x){return x.id===b.dataset.r})[0]);break;
  case"faitNom":S.fait.quoi=b.dataset.n;S.fait.rid=null;rendre();break;
  case"faitOk":validerFait();break;
  case"faitDetail":var rf=routFait(),fa=S.fait;if(!rf)return;if(S.live&&!ouiConf("rempl"+a,"A workout is in progress: tap again to replace it"))return;demarrer(rf,"passe");S.live.date=fa.date;S.live.dureeMin=fa.min;garder();rendre();break;
  case"coach":importCoach(true);break;
  case"lexique":S.lex=null;aller("lexique");break;
  case"lex":S.lex=S.lex===b.dataset.k?null:b.dataset.k;rendre();break;
  case"progTout":S.progTout=!S.progTout;rendre();break;
  case"jours":aller("jours");break;
  case"jourDe":changeJour(b.dataset.r,b.dataset.j);break;
  case"nouvRout":S.rout={nom:"",jours:[],source:"moi",exos:[]};aller("rout");break;
  case"cacheP":if(ouiConf("cp"+b.dataset.k,"Tap ✕ again to remove"))cacher(b.dataset.k),rendre();break;
  case"exo":S.retourExo=S.vue==="detail"?"detailRet":S.vue==="live"?"liveRet":"accueil";S.exo=b.dataset.n;aller("exo");break;
  case"detailRet":aller("detail");break;
  case"liveRet":aller("live");break;
  case"graphe":S.graphe=b.dataset.g;rendre();break;
  case"detail":S.detail=b.dataset.id;aller("detail");break;
  case"periode":var kk=b.dataset.k,ps0=periodes();var prem=ps0.length?ps0[ps0.length-1].cle:null;S.perOuv=(S.perOuv===kk||(S.perOuv==null&&kk===prem))?"aucun":kk;rendre();break;
  case"ajout":ouvrirPick();break;
  case"opts":S.optsOuv=S.optsOuv===i?null:i;rendre();break;
  case"ok":valider(i,j);break;
  case"mDesc":var km=i+b.dataset.k;S.mdesc=S.mdesc===km?null:km;rendre();break;
  case"fDesc":S.fdesc=S.fdesc===i?null:i;rendre();break;
  case"fGo":lancerF(i);break;case"fPause":pauseF(i);break;case"fTour":tourF(i);break;case"fFin":finirF(i);break;case"fOk":validerF(i);break;
  case"fSans":S.live.exos[i].res=true;garder();rendre();break;
  case"fRefaire":S.live.exos[i].run=null;S.live.exos[i].series=[{k:"n",ok:false}];lancerF(i);break;
  case"fRouvre":S.live.exos[i].series[0].ok=false;S.live.exos[i].res=true;garder();rendre();break;
  case"fMontre":montreF(i);break;
  case"fRegl":feuilleF(S.live.exos[i],function(b){remplaceF(i,b)});break;
  case"rFmt":var qf=+b.dataset.i;feuilleF(S.rout.exos[qf],function(x){x.note=S.rout.exos[qf].note||"";S.rout.exos[qf]=x;rendre()});break;
  case"pas":var pe=S.live.exos[i],ps=pe.series[j],pk=b.dataset.k,pd=+b.dataset.d;if(!ps||ps.ok)return;
    var pv=ps[pk];if(pv==null){var pc=cible(pe,S.live.id),pp=pc&&pc.sets[Math.min(j,pc.sets.length-1)],pr0=j>0?pe.series[j-1][pk]:null;pv=pp&&pp[pk]!=null?pp[pk]:pr0!=null?pr0:0;if(pv)pd=0}
    var st=pk==="kg"?(pv>=20?2.5:1):pk==="sec"?5:pk==="km"?0.5:1;ps[pk]=Math.max(0,Math.round((pv+pd*st)*100)/100);garder();
    var inp=app.querySelector('.spIn[data-ex="'+i+'"][data-se="'+j+'"][data-k="'+pk+'"]');if(inp)inp.value=fx(ps[pk]);break;
  case"focus":S.focus=i;S.liste=false;S.deplie=null;rendre();window.scrollTo(0,0);break;
  case"prec":if(S.focus>0){S.focus--;rendre();window.scrollTo(0,0)}break;
  case"suiv":if(S.focus<S.live.exos.length-1){S.focus++;rendre();window.scrollTo(0,0)}break;
  case"modeListe":S.liste=!S.liste;rendre();break;
  case"defiAjout":S.defiOuvert=true;rendre();setTimeout(function(){var i=app.querySelector("[data-defi]");if(i)i.focus()},50);break;
  case"defiOk":var din=app.querySelector("[data-defi]"),dt=din?String(din.value).trim().slice(0,80):"";if(!dt){S.defiOuvert=false;rendre();return}defisBrut().push({txt:dt,ok:false});S.defiOuvert=false;sauverPrefs();rendre();dire("Challenge added");break;
  case"defiCoche":var dc=defisMois()[+b.dataset.i];if(!dc)return;dc.ok=!dc.ok;sauverPrefs();rendre();if(dc.ok){dire("Challenge completed.");son([880,1175,1568],0.09)}break;
  case"defiRetirer":var dl=defisMois()[+b.dataset.i];if(!dl)return;if(!ouiConf("defi"+b.dataset.i,"Tap × again to remove this challenge"))return;var db0=defisBrut();db0.splice(db0.indexOf(dl),1);sauverPrefs();rendre();break;
  case"copie":var ex=S.live.exos[i],h=histo(ex.nom,S.live.id),p=h.length?h[h.length-1].series.filter(function(x){return x.ok})[j]:null;if(p){colsDe(ex.t,ex).forEach(function(k){if(p[k]!=null)ex.series[j][k]=p[k]});garder();rendre()}break;
  case"chronoLibre":if(S.chr&&S.chr.ex==null){S.chr=null;chrRendre()}else chrLancer(null,null);break;
  case"chronoSerie":chrLancer(i,j);break;
  case"deplier":S.deplie=i;rendre();break;
  case"toutOk":var tx=S.live.exos[i],c0=cible(tx,S.live.id),cs0=colsDe(tx.t,tx),nb=0;tx.series.forEach(function(x,k){if(x.ok)return;
      if(cs0.every(function(q){return x[q]==null})){var pr=k>0?tx.series[k-1]:null,cc=c0&&c0.sets[Math.min(k,c0.sets.length-1)],src=cc||pr;if(src)cs0.forEach(function(q){if(src[q]!=null)x[q]=src[q]})}
      if(cs0.some(function(q){return x[q]!=null})){x.ok=true;nb++;verifRecord(tx,x)}});
    if(S.deplie===i)S.deplie=null;if(!nb)dire("Log at least one number");else if(S.live.mode==="direct"&&tx.recup)lancerRepos(tx.recup,tx.nom);garder();rendre();break;
  case"plusSerie":var ex2=S.live.exos[i],der=ex2.series[ex2.series.length-1]||{},n={k:"n",ok:false};colsDe(ex2.t,ex2).forEach(function(k){if(der[k]!=null)n[k]=der[k]});ex2.series.push(n);garder();rendre();break;
  case"moinsSerie":S.live.exos[i].series.pop();garder();rendre();break;
  case"monter":if(i>0){var x=S.live.exos.splice(i,1)[0];S.live.exos.splice(i-1,0,x);S.optsOuv=i-1;garder();rendre()}break;
  case"descendre":if(i<S.live.exos.length-1){var y=S.live.exos.splice(i,1)[0];S.live.exos.splice(i+1,0,y);S.optsOuv=i+1;garder();rendre()}break;
  case"retirerExo":if(S.live.exos[i].run)planNatif(null);if(S.live.exos[i].series.some(function(s){return s.ok})&&!ouiConf("ret"+i,"Tap again to remove "+tr(S.live.exos[i].nom)))return;S.live.exos.splice(i,1);S.optsOuv=null;garder();rendre();break;
  case"remplacer":ouvrirPick(function(nom){var inf=infoExo(nom);S.live.exos[i]=nouvelExo(nom,inf?{t:inf.t}:null);S.optsOuv=null;garder();rendre()},function(b){remplaceF(i,b)});break;
  case"quitterLive":S.repos=null;aller("accueil");dire("Your workout is still running: “Resume” to get back to it");break;
  case"terminer":if(runF()>=0){dire("A timer is still running: stop it first");return}S.live.fini=true;garder();aller("fin");break;
  case"retourLive":S.live.fini=false;garder();aller("live");break;
  case"annuler":if(S.live.exos.some(function(e){return e.series.some(function(x){return x.ok})})&&!ouiConf("annuler",S.live.mode==="edit"?"Tap again to discard the changes":"Tap again to abandon: the sets you logged will be lost"))return;var m=S.live.mode,idd=S.live.id;S.live=null;S.repos=null;planNatif(null);oublierBrouillon();eveil(false);if(m==="edit"){S.detail=idd;aller("detail")}else aller("accueil");break;
  case"ress":S.live.ressenti=+b.dataset.v;garder();rendre();break;
  case"enregistrer":enregistrer();break;
  case"refaire":case"modifier":var se=S.seances.filter(function(x){return x.id===S.detail})[0];if(!se)return;if(S.live&&!ouiConf("rempl"+a,"A workout is in progress: tap again to replace it"))return;
    if(a==="modifier"){S.live={id:se.id,mode:"edit",date:se.date,nom:se.nom||"Workout",routine:se.routine||null,debutOrig:se.debut||null,finOrig:se.fin||null,dureeOrig:se.duree||null,dureeMin:se.duree?Math.round(se.duree/60):"",
      exos:clone(se.exos||[]).map(function(e){e.t=e.t||typeDe(e.nom);e.series.forEach(function(s){s.ok=true;s.k=s.k||"n"});return e}),note:se.note||"",ressenti:se.ressenti||null,prs:{}};garder();aller("live")}
    else{var r2=se.routine&&S.routines.filter(function(x){return x.id===se.routine})[0];demarrer(r2||{id:null,nom:se.nom,exos:(se.exos||[]).map(function(e){return e.f?e:Object.assign({nom:e.nom,t:e.t,rmin:e.rmin,rmax:e.rmax,recup:e.recup},gabarit(e,true))})});if(!r2)S.live.routine=null}break;
  case"suppr":if(!S.confSuppr){S.confSuppr=true;rendre();return}S.confSuppr=false;var sid=S.detail;effacer(sid).then(function(){S.seances=S.seances.filter(function(x){return x.id!==sid});majJournees();dire("Workout deleted");aller("accueil")}).catch(function(){$("spEtat").textContent="Couldn't delete. Try again."});break;
  case"supprL":var lid=b.dataset.id;if(!ouiConf("sup"+lid,"Tap ✕ again to delete this workout"))return;
    effacer(lid).then(function(){S.seances=S.seances.filter(function(x){return x.id!==lid});majJournees();dire("Workout deleted");rendre()}).catch(function(){dire("Couldn't delete. Try again.")});break;
  case"rjour":var jj=b.dataset.j,js=S.rout.jours||(S.rout.jours=[]),k=js.indexOf(jj);if(k>=0)js.splice(k,1);else js.push(jj);S.rout.joursPerso=true;rendre();break;
  case"rmonter":var q=+b.dataset.i;if(q>0){var z=S.rout.exos.splice(q,1)[0];S.rout.exos.splice(q-1,0,z);rendre()}break;
  case"rretirer":S.rout.exos.splice(+b.dataset.i,1);rendre();break;
  case"rajout":ouvrirPick(function(nom){var inf=infoExo(nom),t=inf?inf.t:"muscu",f=fourchette({nom:nom});S.rout.exos.push({nom:nom,t:t,series:t==="cardio"||t==="combat"?1:3,rmin:t==="muscu"?f[0]:null,rmax:t==="muscu"?f[1]:null,recup:S.prefs.recup[norm(nom)]||null,note:""});rendre()},function(b){S.rout.exos.push(b);rendre()});break;
  case"rsauver":var R=S.rout;if(!String(R.nom||"").trim()){$("spEtat").textContent="Give the workout a name.";return}R.exos=R.exos.filter(function(e){e.nom=String(e.nom||"").trim();return e.nom});if(!R.exos.length){$("spEtat").textContent="Add at least one exercise.";return}
    var rid=R.id||("routine-"+Date.now().toString(36)),doc={type:"routine",nom:R.nom.trim().slice(0,60),jours:R.jours||[],joursPerso:!!R.joursPerso,source:R.source||"moi",coachVersion:R.coachVersion||null,ordre:R.ordre!=null?R.ordre:S.routines.length,exos:R.exos,maj:new Date().toISOString()};
    $("spEtat").textContent="Saving…";sauver(rid,doc).then(function(){doc.id=rid;S.routines=S.routines.filter(function(x){return x.id!==rid});S.routines.push(doc);dire("Template saved");aller("accueil")}).catch(function(){$("spEtat").textContent="It wasn't saved."});break;
  case"routDemarrer":var r3=S.routines.filter(function(x){return x.id===S.rout.id})[0];if(r3){if(S.live&&!ouiConf("rempl"+a,"A workout is in progress: tap again to replace it"))return;demarrer(r3)}break;
  // petite croix sur chaque séance de « Toutes mes séances » (Sami, 08/12) ; deux touches pour confirmer
  case"rsupL":var rid=b.dataset.r,rn=(S.routines.filter(function(x){return x.id===rid})[0]||{}).nom||"this workout";if(!ouiConf("rsup"+rid,"Tap ✕ again to delete "+rn))return;
    effacer(rid).then(function(){S.routines=S.routines.filter(function(x){return x.id!==rid});majJournees();dire("Workout deleted");rendre()}).catch(function(){dire("Couldn't delete")});break;
  case"rsuppr":if(!S.confSuppr){S.confSuppr=true;rendre();return}S.confSuppr=false;var did=S.rout.id;effacer(did).then(function(){S.routines=S.routines.filter(function(x){return x.id!==did});dire("Template deleted");aller("accueil")}).catch(function(){$("spEtat").textContent="Couldn't delete."});break;
  }});

// ───── pour le résumé de l'IA ─────
window.__sportTexteML=function(){if(!S.charge)return"";var L=[],ls=seancesTri(),lim=new Date();lim.setDate(lim.getDate()-59);var lc=cleJ(lim);
  L.push("CARNET DE SPORT (séances notées par l'élève ; 1RM estimé = formule d'Epley, estimation)");
  if(!ls.length){L.push("Aucune séance notée.");return L.join("\n")}
  var l0=lundi(new Date()),ls7=ls.filter(function(s){return s.date>=cleJ(l0)});
  L.push("Séances au total : "+ls.length+" · cette semaine : "+ls7.length+".");
  var m=seriesMuscles(ls7);if(Object.keys(m).length)L.push("Séries validées par muscle cette semaine : "+Object.keys(m).map(function(k){return k+" "+fx(Math.round(m[k]*2)/2)}).join(", ")+".");
  ls.filter(function(s){return s.date>=lc}).forEach(function(se){var pr=recordsDe(se);
    L.push("- "+se.date+" · "+(se.nom||"Séance")+(se.duree?" · "+duree(se.duree):"")+(se.ressenti?" · ressenti : "+["très facile","facile","correct","dur","très dur"][se.ressenti-1]:"")+" : "+
      (se.exos||[]).map(function(e){return e.nom+" "+travail(e.series).map(function(s){return txtSerie(s,e.t||typeDe(e.nom))}).join(", ")}).join(" ; ")+(pr.length?" · RECORDS : "+pr.map(function(r){return r.nom+" "+r.quoi+" "+r.val}).join(", "):"")+(se.note?" · note : "+se.note:""))});
  return L.join("\n")};

// Page Parcours (Sami, 25/12) : première séance → meilleure séance de chaque exercice, force ou endurance ; seulement ce qui a progressé
window.__sportPerfML=function(){if(!S.charge)return null;var noms={};
  seancesTri().forEach(function(se){(se.exos||[]).forEach(function(e){if(travail(e.series).length)noms[norm(e.nom)]=e.nom})});
  return Object.keys(noms).filter(function(k){return!cachee(k)&&!/^(mobilite|etirements?|technique)$/.test(k)}).map(function(k){var ev=evol(noms[k]);if(!ev||ev.pts.length<2)return null;
    if(ev.u==="t")return null; // temps à battre : la barre de Performances se lit « plus haut = mieux »
    var z=Math.max.apply(null,ev.pts.map(function(p){return p.v})),a=ev.debut.v;if(!(a>0)||z<=a)return null;
    var lit=function(v){return ev.u==="s"&&v>=60?chrono(v):txtU(Math.round(v*100)/100,ev.u)};
    return{nom:tr(noms[k]),g:ev.t==="muscu"||(ev.t==="pdc"&&!/^(tabata|circuit training|ladder)/.test(k))?"force":"endurance",a:a,z:z,debut:lit(a),top:lit(z),gain:lit(z-a),pts:ev.pts.slice(0,ev.pts.findIndex(function(p){return p.v===z})+1).map(function(p){return p.v})}}).filter(Boolean).sort(function(x,y){return y.z/y.a-x.z/x.a})};

// Pour la fiche récap envoyée au coach (envoi/envoi.js, 24/11) : séances des 7 derniers jours
window.__sportSemaineML=function(){if(!S.charge)return null;var lim=new Date();lim.setDate(lim.getDate()-6);var lc=cleJ(lim);
  return seancesTri().filter(function(se){return se.date>=lc}).map(function(se){return {date:se.date,nom:se.nom||"Workout",duree:se.duree?duree(se.duree):"",
    exos:(se.exos||[]).map(function(e){var t=e.t||typeDe(e.nom);return {nom:e.nom,series:travail(e.series).map(function(x){return txtSerie(x,t)})}}).filter(function(e){return e.series.length}),
    records:recordsDe(se).filter(function(r){return r.quoi!=="Volume"}).map(function(r){return r.nom+": "+quoiFr(r.quoi)+" "+r.val+(r.det?" ("+r.det+")":"")})}})};
// Fiche récap, version courte (Sami, 24/11 : « la semaine en bref, le détail reste dans l'app ») : totaux, une ligne par séance, records, exercices en baisse
window.__sportBrefML=function(){if(!S.charge)return null;var lim=new Date();lim.setDate(lim.getDate()-6);var lc=cleJ(lim);
  var ls=seancesTri().filter(function(se){return se.date>=lc});
  var tot={nb:ls.length,sec:0,ton:0},recs=[],baisse=[],vus={};
  var seances=ls.map(function(se){var nbEx=0;if(se.duree)tot.sec+=se.duree;
    (se.exos||[]).forEach(function(e){var tr=travail(e.series);if(!tr.length)return;nbEx++;tr.forEach(function(s){if(s.kg&&s.reps)tot.ton+=s.kg*s.reps});
      var t=e.t||typeDe(e.nom),k=norm(e.nom);if(t!=="muscu"||vus[k])return;vus[k]=1;
      var sem=histo(e.nom).filter(function(x){return x.date>=lc}),avant=histo(e.nom).filter(function(x){return x.date<lc});if(!avant.length)return;
      var mS=meilleurs(sem),mA=meilleurs([avant[avant.length-1]]);
      if(mS.e1rm&&mA.e1rm&&mS.e1rm.v<mA.e1rm.v*0.975)baisse.push(e.nom+": "+fx(mA.e1rm.kg)+"×"+mA.e1rm.reps+" → "+fx(mS.e1rm.kg)+"×"+mS.e1rm.reps)});
    recordsDe(se).filter(function(r){return r.quoi!=="Volume"}).forEach(function(r){recs.push(r.nom+": "+quoiFr(r.quoi)+" "+r.val+(r.det?" ("+r.det+")":""))});
    return {date:se.date,nom:se.nom||"Workout",duree:se.duree?duree(se.duree):"",nbExos:nbEx}});
  var m=seriesMuscles(ls),mus=Object.keys(m).sort(function(a,b){return m[b]-m[a]}).map(function(k){return k+" "+fx(Math.round(m[k]*2)/2)});
  return {seances:seances,total:{nb:tot.nb,duree:tot.sec?duree(tot.sec):"",tonnage:Math.round(tot.ton)},muscles:mus,records:recs,baisse:baisse}};
function retourSport(){if(S.vue==="exo"){var r=S.retourExo||"accueil";S.exo=null;aller(r==="detailRet"?"detail":r==="liveRet"?"live":"accueil")}
  else if(S.vue==="detail"&&S.retourDetail==="periode"){aller("accueil")}
  else{S.confSuppr=false;aller("accueil")}}
document.addEventListener("click",function(e){if(!visible()||S.vue==="accueil")return;var b=e.target.closest(".retour");if(!b||!vue.contains(b))return;
  e.preventDefault();e.stopPropagation();retourSport()},true);
// ───── entrée dans la page ─────
var dejaVu=false;
// Sami (27/12) : plus d'écran de chargement. Les séances sont lues en silence dès que l'app est ouverte (avant, la première entrée les relisait) ;
// à la première entrée, la page s'affiche tout de suite et se remet à jour derrière si la lecture date.
var prep=null,prepA=0;
function preparer(){if(!prep)prep=charger().then(function(){prepA=Date.now();if(S.erreur)prep=null});return prep}
function entree(){if(!visible())return;if(dejaVu){rendre();if(S.charge)importCoach(false);return}
  dejaVu=true;if(S.charge&&S.erreur)S.charge=false;rendre();
  if(!S.charge){preparer().then(function(){rendre();importCoach(false)});return}
  importCoach(false);if(Date.now()-prepA>60000)charger().then(function(){if(S.vue==="accueil")rendre()})}
window.addEventListener("ml:coaching",function(){(S.charge?Promise.resolve():charger()).then(function(){importCoach(true)})}); // nouveau PDF déposé : ses séances remplacent les anciennes
new MutationObserver(function(){if(visible())entree();else{S.vue=S.vue==="live"||S.vue==="fin"?S.vue:"accueil";var rb=vue.querySelector(".barrehaut .retour");if(rb&&rb.dataset.spOrig!=null)rb.innerHTML=rb.dataset.spOrig;barre.hidden=true;cbar.hidden=true;fermerPick()}}).observe(vue,{attributes:true,attributeFilter:["hidden"]});
capacites().then(function(){if(!dejaVu)preparer().then(function(){if(visible())rendre()})});
if(visible())entree();
})();
