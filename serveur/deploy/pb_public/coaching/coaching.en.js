/* Mon coaching (Carnet de Suivi v0.25) — l'élève dépose le PDF de son Coaching Premium,
   le lit dans l'app, et l'IA en sort toutes ses infos (doc type:"coaching", un par version : 1.0, 1.1, 2.0…). */
(function(){
  var CDN=location.origin+"/coaching/pdf/"; // lecteur PDF rangé dans l'app (26/12)
  var LIMITE=19.5*1048576;
  var MOIS=["January","February","March","April","May","June","July","August","September","October","November","December"];
  var $=function(id){return document.getElementById(id)};
  var esc=function(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
  var fmtS=function(ms){return (ms/1000).toFixed(1)+" s"};
  var nomMois=function(m){var p=m.split("-");return MOIS[+p[1]-1]+" "+p[0]};
  // version du coaching : lue dans le nom du fichier (1.0, 2.0, 1.1…) ; sinon la suivante (le premier est 1.0)
  var vNum=function(v){var p=String(v).split(".");return (+p[0]||0)*1000+(+p[1]||0)};
  var titre=function(d){return d.version?"Coaching "+d.version:(d.mois?"Coaching from "+nomMois(d.mois):"Coaching")};
  function versionDe(nom){var m=String(nom).match(/(?<!\d)(\d{1,2})[.,_-](\d{1,2})(?!\d)/);if(m)return (+m[1])+"."+(+m[2]);
    var vs=docs.map(function(d){return d.version}).filter(Boolean).sort(function(a,b){return vNum(b)-vNum(a)});
    if(!vs.length)return "1.0";var p=vs[0].split(".");return p[0]+"."+((+p[1]||0)+1)}
  var db=null,assets=null,sample=null,uid=null,docs=[],fichier=null,pdfLib=null,jspdfP=null;

  // ───── vue ─────
  var wrap=document.querySelector(".wrap");if(!wrap)return;
  var vue=document.createElement("div");vue.id="vueCoaching";vue.className="cZone";vue.hidden=true;
  vue.innerHTML=
   '<div class="barrehaut"><button type="button" class="retour" id="cRetour">← Dashboard</button><span class="titre">Coaching plans</span></div>'+
   '<div class="cTuiles" id="cListe"><p class="cNom" style="margin:0">No coaching uploaded yet.</p></div>'+
   '<div id="cResume"></div>';
  var pied=wrap.querySelector(".pied");if(pied)wrap.insertBefore(vue,pied);else wrap.appendChild(vue);

  var modal=document.createElement("div");modal.id="cModal";modal.className="cZone";modal.setAttribute("role","dialog");modal.setAttribute("aria-label","My coaching");
  modal.innerHTML=
   '<div class="cPanel carte">'+
     '<button type="button" class="cX" id="cX" aria-label="Close">×</button>'+
     '<div id="cDepot"><h2>My coaching</h2>'+
       '<label class="drop" id="cDrop" for="cFichier"><b>Drop your PDF here</b><span>or tap to choose it</span><input type="file" id="cFichier" accept="application/pdf" hidden></label>'+
       '<div class="cRow"><button type="button" class="cBtn go" id="cGo" disabled>Start</button></div>'+
       '<div class="cNom" id="cNom"></div></div>'+
     '<div class="cAtt" id="cAtt"><div class="cRoue" aria-hidden="true"></div><div class="cPhrase" id="cPhrase">…</div><div class="cSous" id="cSous"></div><div class="cProg" id="cProg" hidden><div class="cBarre"><i id="cBarreIn"></i></div><div class="cEst" id="cEst"></div></div></div>'+
     '<div id="cRes" hidden class="cOk"><svg class="cCoche" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M16 27l7 7 13-15"/></svg><h2 id="cResT">It\'s saved</h2><p class="cNom" id="cOkTxt"></p></div>'+
   '</div>';
  document.body.appendChild(modal);

  var lis=document.createElement("div");lis.id="cLiseuse";lis.setAttribute("role","dialog");
  lis.innerHTML='<header><b id="cLisT">Coaching</b><button type="button" id="cFermer">Close</button></header><div id="cPages"></div>';
  document.body.appendChild(lis);

  // ligne « Mes coachings » dans le menu du bas
  var menu=document.querySelector("#vueAccueil .menu");
  if(menu)menu.insertAdjacentHTML("afterbegin",'<button type="button" class="ligne" id="ligneCoachings"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5M9 8h7M9 12h5"/></svg></span><span class="tx"><span class="t">Coaching plans</span><span class="s" id="sCoachings">—</span></span><span class="fl">›</span></button>');



  var enCours=false;
  // Lecture du coaching arrêtée si l'élève quitte l'app (Sami, 01/12) : à l'ouverture, les lectures laissées en route sont annulées ;
  // en quittant pendant une lecture, elle est annulée aussi.
  function annulerLectures(){try{var S=JSON.parse(localStorage.getItem("carnet_session")||"null");if(!S||!S.token)return;
    fetch("/api/carnet/ia/annuler",{method:"POST",headers:{Authorization:S.token},keepalive:true}).catch(function(){})}catch(e){}}
  if(window.CARNET_SERVEUR_ACTIF)annulerLectures();
  window.addEventListener("pagehide",function(){if(enCours)annulerLectures()});
  function ouvrirModal(){
    $("cDepot").hidden=false;$("cRes").hidden=true;$("cAtt").style.display="none";
    modal.classList.add("on");document.documentElement.classList.add("cBloque");
  }
  function fermerModal(){if(enCours)return;modal.classList.remove("on");document.documentElement.classList.remove("cBloque")}
  function ouvrirPage(){
    fermerModal();
    Array.prototype.forEach.call(wrap.children,function(el){if(el.id&&el.id.indexOf("vue")===0)el.hidden=(el!==vue)});
    vue.hidden=false;$("cResume").innerHTML="";window.scrollTo(0,0);
    charger().then(function(){if(docs.length)choisirDoc(0)});
  }
  function fermerPage(){vue.hidden=true;var a=$("vueAccueil");if(a)a.hidden=false}
  var btn=$("btnCoaching");if(btn)btn.addEventListener("click",ouvrirModal);
  var lg=$("ligneCoachings");if(lg)lg.addEventListener("click",ouvrirPage);
  $("cRetour").addEventListener("click",fermerPage);
  $("cX").addEventListener("click",fermerModal);
  modal.addEventListener("click",function(e){if(e.target===modal)fermerModal()});
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&modal.classList.contains("on"))fermerModal()});

  // ───── pdf.js (worker dans un blob, sinon dans la page) ─────
  function charge(src){return new Promise(function(ok,ko){var s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=function(){ko(new Error("loading failed"))};document.head.appendChild(s)})}
  function pdfPret(){
    if(!pdfLib)pdfLib=(window.pdfjsLib?Promise.resolve():charge(CDN+"pdf.min.js")).then(function(){
      pdfjsLib.GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob(['importScripts("'+CDN+'pdf.worker.min.js")'],{type:"text/javascript"}));
      return pdfjsLib.getDocument({data:new Uint8Array([37,80,68,70])}).promise.then(function(){},function(e){
        if(/worker/i.test(String(e&&e.message)))return charge(CDN+"pdf.worker.min.js");
      });
    });
    return pdfLib;
  }
  // 21/12/2026 : sur le serveur, les fichiers ne sont plus à « /_blob/ » (l'adresse rendait la page du Carnet : « Invalid PDF structure »).
  async function lireFichier(id){
    var a=await claude.use("assets"),r=await fetch(a&&a.urlFichier?await a.urlFichier(id,true):"/_blob/"+id);
    if(!r.ok)throw new Error("file not found");return r}
  // PDF du coaching gardé dans le téléphone (Sami, 26/12 : « ça devrait être installé dans l'app ») ; effacé à la déconnexion (runtime.js)
  function boite(){return window.caches?caches.open("coachings-ml").catch(function(){return null}):Promise.resolve(null)}
  function gardePdf(id,b){return boite().then(function(c){return c&&id&&uid?c.put("/_blob/"+id,new Response(b,{headers:{"content-type":"application/pdf"}})):null}).catch(function(){})}
  var pdfEnVol={};
  function octetsPdf(id){return boite().then(function(c){return c&&c.match("/_blob/"+id)}).catch(function(){return null}).then(function(r){
    if(r)return r.arrayBuffer();if(pdfEnVol[id])return pdfEnVol[id].then(function(b){return b.arrayBuffer()});
    pdfEnVol[id]=lireFichier(id).then(function(x){return x.blob()}).then(function(b){return gardePdf(id,b).then(function(){delete pdfEnVol[id];return b})},function(e){delete pdfEnVol[id];throw e});
    return pdfEnVol[id].then(function(b){return b.arrayBuffer()})})}
  // après l'ouverture : le dernier coaching est téléchargé d'avance, ceux qui n'existent plus sont retirés
  function rangePdf(){if(!uid)return;var ids=docs.map(function(d){return d.pdf&&d.pdf.id}).filter(Boolean);
    boite().then(function(c){if(!c)return;return c.keys().then(function(ks){ks.forEach(function(k){if(ids.indexOf(new URL(k.url).pathname.slice(7))<0)c.delete(k)});if(ids[0])return octetsPdf(ids[0])})}).catch(function(){})}
  function ouvrePdf(data){return pdfPret().then(function(){return pdfjsLib.getDocument({data:data}).promise})}

  // texte page par page, lignes reconstruites d'après la position ; " | " sépare les colonnes
  async function lireTexte(pdf,onPage){
    var out="";
    for(var i=1;i<=pdf.numPages;i++){
      var c=await (await pdf.getPage(i)).getTextContent();
      var its=c.items.filter(function(t){return t.str.trim()}).map(function(t){return {s:t.str,x:t.transform[4],y:t.transform[5],w:t.width,h:Math.abs(t.transform[3])||10}});
      its.sort(function(a,b){return b.y-a.y||a.x-b.x});
      var rows=[];
      its.forEach(function(it){var r=rows.find(function(r){return Math.abs(r.y-it.y)<Math.max(3,it.h*.45)});if(r)r.it.push(it);else rows.push({y:it.y,it:[it]})});
      rows.sort(function(a,b){return b.y-a.y});
      var txt=rows.map(function(r){r.it.sort(function(a,b){return a.x-b.x});var l="",fin=null;
        r.it.forEach(function(it){if(fin!==null){var g=it.x-fin;l+=g>it.h*0.8?" | ":(g>1&&!/ $/.test(l)?" ":"")}l+=it.s;fin=it.x+it.w});
        return l.replace(/\s+/g," ").trim()}).join("\n");
      out+="\n=== PAGE "+i+" ===\n"+txt;onPage(i,pdf.numPages);
    }
    return out;
  }

  // texte envoyé à l'IA : sans les pages qui ne parlent pas de l'élève (Sami, 01/12)
  // page presque vide (couverture, séparation) : sautée ; recette : son titre et ses calories seulement
  var PAGE_DEBUT=8; // les pages 1 à 7 (intro) ne servent pas à l'IA (Sami, 01/12)
  function texteUtile(texte){
    return texte.split("\n=== PAGE ").map(function(bloc,i){
      if(!i)return bloc;var nl=bloc.indexOf("\n"),tete=bloc.slice(0,nl),corps=bloc.slice(nl+1);
      if(parseInt(tete,10)<PAGE_DEBUT)return null;
      if(corps.replace(/\s|\|/g,"").length<120)return null;
      if(/ingr[ée]dients?/i.test(corps)&&/pr[ée]paration|instructions|[ée]tapes/i.test(corps)){
        var l=corps.split("\n");corps=l.slice(0,2).concat(l.slice(2).filter(function(x){return /kcal|calorie|portion|personne/i.test(x)})).join("\n")}
      return "\n=== PAGE "+tete+"\n"+corps}).filter(function(x){return x!==null}).join("")}

  // texte brut d'un coaching déjà déposé, pour le carnet de sport (Sami, 22/11)
  window.__texteCoachingML=async function(pdfId){var pdf=await ouvrePdf(new Uint8Array(await octetsPdf(pdfId)));return lireTexte(pdf,function(){})};

  // allège un PDF de plus de 20 Mo (limite du stockage) : chaque page devient une image JPEG
  async function alleger(pdf){
    if(!jspdfP)jspdfP=charge("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");
    await jspdfP;
    var reglages=[[1.6,.72],[1.2,.6],[1,.5]];
    for(var k=0;k<reglages.length;k++){
      var ech=reglages[k][0],q=reglages[k][1],out=null;
      for(var n=1;n<=pdf.numPages;n++){
        var p=await pdf.getPage(n),v=p.getViewport({scale:ech}),cv=document.createElement("canvas");
        cv.width=v.width;cv.height=v.height;var cx=cv.getContext("2d");cx.fillStyle="#fff";cx.fillRect(0,0,cv.width,cv.height);
        await p.render({canvasContext:cx,viewport:v}).promise;
        var w=v.width/ech,h=v.height/ech,o=w>h?"l":"p";
        if(!out)out=new jspdf.jsPDF({unit:"pt",format:[w,h],orientation:o,compress:true});else out.addPage([w,h],o);
        out.addImage(cv.toDataURL("image/jpeg",q),"JPEG",0,0,w,h);allege=Math.max(allege||0,n/pdf.numPages);
        
      }
      var b=out.output("blob");if(b.size<=LIMITE)return new File([b],fichier.name,{type:"application/pdf"});
    }
    throw new Error("PDF too large to be stored");
  }

  var REGLES_RESUME='Tutoie l\'élève. Phrases courtes, directes, sobres, une idée par phrase, pas d\'emoji, pas de tiret cadratin, pas de tournure « ce n\'est pas X, c\'est Y ». Reste pudique : un sujet intime se nomme sobrement, sans détail. Rien qui ne soit dans le PDF. '+
   'Bloc "ou_tu_en_es" : la phase en cours (nom et numéro tels que le coach les écrit) et ce qu\'elle vise en une phrase ; le poids de départ, le métabolisme de base et le body fat, tels qu\'écrits ; l\'objectif de poids du moment ; "a_retenir" : la chose la plus importante de ce coaching, en une phrase. '+
   'Blocs "sante", "sport", "nutrition" : "resume" = 2 à 4 phrases qui disent l\'essentiel et ce que l\'élève doit faire. Sport : "planning" = un jour par ligne, du lundi au dimanche, avec le contenu (ou Repos). Nutrition : "calories" et "menu" = un repas par ligne avec son contenu.';
  var FORME_RESUME='"resume":{"ou_tu_en_es":{"phase":null,"phrase":null,"poids":null,"metabolisme_base":null,"body_fat":null,"objectif_poids":null,"a_retenir":null},"sante":{"resume":null},"sport":{"resume":null,"planning":[{"jour":"","contenu":""}]},"nutrition":{"resume":null,"calories":null,"menu":[{"repas":"","contenu":""}]}}';
  // Lecture en deux temps (02/12, Sami : « optimisons la lecture du PDF ») : l'élève n'attend que le résumé ;
  // le détail complet (infos) est écrit juste après par le serveur, dans la même fiche, même si l'élève a fermé l'app.
  // Le texte du PDF vient en premier : la seconde lecture réutilise ce que l'IA a déjà lu.
  var INTRO='Tu lis le PDF du Coaching Premium d\'un élève de Muslim Life (coach : Ibn Jawad). Le texte ci-dessus a été extrait page par page en respectant la mise en page : chaque ligne du PDF est une ligne, et " | " sépare les colonnes d\'un tableau (à gauche le libellé, à droite son contenu). Un libellé coupé sur la ligne suivante appartient à la même case.\n'+
   'Sans rien inventer. Tranche toi-même chaque lecture de tableau : aucune question, aucune réserve.\n';
  var OQ='"objectifs_quotidiens" : seulement si le coach écrit un objectif chiffré de pas par jour, d\'heures de sommeil par nuit ou de minutes d\'activité par jour ; des nombres ; sinon null.\n';
  var CONSIGNE_RESUME=INTRO+'Fais un résumé pour l\'élève, en 4 blocs. '+REGLES_RESUME+'\n'+OQ+
   'Réponds UNIQUEMENT par un objet JSON valide, sans texte autour, avec cette forme :\n{'+FORME_RESUME+',"objectifs_quotidiens":{"pas":null,"sommeil_heures":null,"minutes_actives":null}}';
  var CONSIGNE_INFOS=INTRO+'"infos" : TOUTES les infos sur l\'élève, complètes, sans rien résumer, avec les mots du coach (orthographe évidente corrigée). null si absent.\n'+OQ+
   'Réponds UNIQUEMENT par un objet JSON valide, sans texte autour, avec cette forme :\n'+
   '{"infos":{"eleve":{"nom":null,"phase_ou_date":null},"chiffres":{"poids_depart":null,"poids_actuel":null,"poids_final_suggere":null,"depense_journaliere":null,"metabolisme_base":null,"body_fat":null,"posture":null,"morphologie":null,"diaphragme":null,"autres":[]},'+
   '"sante":{"problemes":[],"a_savoir":null,"habitudes":[{"theme":"","consigne":null,"etapes":[]}]},"objectifs":[],"objectifs_quotidiens":{"pas":null,"sommeil_heures":null,"minutes_actives":null},"emploi_du_temps":[{"moment":"","activite":""}],'+
   '"sport":{"planning":[{"jour":"","contenu":""}],"consignes":[],"seances":[{"nom":"","exercices":[]}]},'+
   '"nutrition":{"calories":null,"menu":[{"repas":"","contenu":""}],"jeune":null,"regles":[],"recettes":[{"nom":"","calories":null,"portions":null}]},"nota_bene":[]}}';
  // phrases du résumé seulement : le reste (chiffres, planning, menu) est déjà lu par le code
  var CONSIGNE_PHRASES='Tu lis le coaching d\'un élève de Muslim Life (coach : Ibn Jawad), déjà trié par rubriques ci-dessus (les lettres espacées du PDF ont été recollées : remets les espaces). '+
   'Écris le résumé pour l\'élève. '+REGLES_RESUME.split(' Bloc "ou_tu_en_es"')[0]+' '+
   '"phrase" : ce que vise la phase en cours, en une phrase. "a_retenir" : la chose la plus importante de ce coaching, en une phrase. '+
   '"sante", "sport", "nutrition" : 2 à 4 phrases chacun, l\'essentiel et ce que l\'élève doit faire.\n'+
   'Réponds UNIQUEMENT par un objet JSON valide, sans texte autour : {"phrase":null,"a_retenir":null,"sante":null,"sport":null,"nutrition":null}\nLANGUE : écris toutes les valeurs en anglais simple et naturel, même si le coaching est en français.';
  // Phrases du résumé écrites par le code (Sami, 08/12/2026 : « phrases préparées, l'IA les rend plus fluides ») :
  // la fiche est prête tout de suite ; l'IA réécrit ces phrases ensuite, sur le serveur, sans que l'élève attende.
  function lisible(t){t=String(t||"").trim();var m=t.split(/\s+/);return t&&m.length>=4&&t.length/m.length<14?t:""} // texte aux lettres collées : écarté
  function phrasesDe(t,n){t=lisible(t);if(!t)return null;var p=t.match(/[^.!?]+[.!?]+/g)||[t];return p.slice(0,n).join(" ").replace(/\s+/g," ").trim()||null}
  function phrasesCode(lu){
    var ob=lu.objectif||{},sp=lu.sport||{},nu=lu.nutrition||{},sa=(lu.sante&&lu.sante.textes)||[];
    var phrase=phrasesDe(ob.texte,1)||(ob.phase?"Current phase: "+String(ob.phase).toLowerCase()+"."+(ob.poids?" Target weight: "+ob.poids+".":""):null);
    var plan=(sp.planning||[]).filter(function(x){return x&&x.jour&&x.contenu}).map(function(x){return x.jour.toLowerCase()+": "+x.contenu});
    var sport=plan.length?"Your schedule: "+plan.join(" ; ")+".":phrasesDe(((sp.textes||[])[0]||{}).texte,2);
    var nut=[nu.calories?String(nu.calories).replace(/\s+/g," ").trim().replace(/\.?$/,"."):"",nu.menu&&nu.menu.length?"Your menu comes down to "+nu.menu.length+" meals, follow it as is.":"",phrasesDe(nu.jeune&&(nu.jeune.texte||nu.jeune),1)||""].filter(Boolean).join(" ")||null;
    return{phrase:phrase,a_retenir:phrasesDe(lu.a_savoir,1),sante:sa.length?phrasesDe(sa.map(function(x){return x.texte}).join(" "),3):null,sport:sport,nutrition:nut}}
  function resumeDe(lu,ph){var c=lu.chiffres||{},ob=lu.objectif||{};ph=ph||{};
    return{ou_tu_en_es:{phase:ob.phase||null,phrase:ph.phrase||null,poids:c.poids_depart||null,metabolisme_base:c.metabolisme_base||null,depense_journaliere:c.depense_journaliere||null,body_fat:c.body_fat||null,
      objectif_poids:ob.poids||c.poids_final_suggere||null,a_retenir:ph.a_retenir||null},
      sante:{resume:ph.sante||null},sport:{resume:ph.sport||null,planning:(lu.sport||{}).planning||[]},nutrition:{resume:ph.nutrition||null,calories:(lu.nutrition||{}).calories||null,menu:(lu.nutrition||{}).menu||[]}}}
  function hache(t){var h=5381;for(var i=0;i<t.length;i++)h=((h<<5)+h+t.charCodeAt(i))|0;return (h>>>0).toString(36)+"-"+t.length}
  function parseJSON(t){var a=t.indexOf("{"),b=t.lastIndexOf("}");if(a<0||b<a)throw new Error("unreadable AI response");return JSON.parse(t.slice(a,b+1))}

  // ───── attente : roue tricolore + phrases ─────
  var PHRASES=[
    "Polishing the dumbbells…","Decoding the coach's gibberish…","Counting grains of rice…",
    "Raising the protein level…","Tidying up the kettlebells…","Warming up: 10,000 push-ups…",
    "Negotiating with the carbs…","Restyling the pages…","Coffee break…",
    "Hydrating the servers…","Negotiating a daily cheat meal…","Kicking sugar out…",
    "Adding 999 kg to the squat…","Timing the rest periods…","Sharpening the kitchen knives…",
    "Looking for motivation…","Tightening the lifting belt…","Nap break…",
    "Upsizing the vegetable portion…","Putting the weights back in place…",
    "Starting the shadow boxing…","Starting to spar with the coach…","Sanding down the Wood rank…",
    "Cleaning the rank badges…","Catching up on sleep…","Pumping up the biceps…",
    "Waking up the metabolism…","Cooking the high-protein tajine…","Preparing the week's meal prep…",
    "Inspecting the photos…"
  ];
  var tic=null,ordre=[],k=0;
  function melange(){ordre=PHRASES.map(function(_,i){return i});for(var i=ordre.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=ordre[i];ordre[i]=ordre[j];ordre[j]=t}
    if(/^Pause/.test(PHRASES[ordre[0]])){for(var q=1;q<ordre.length;q++)if(!/^Pause/.test(PHRASES[ordre[q]])){var w=ordre[0];ordre[0]=ordre[q];ordre[q]=w;break}}
    k=0}
  function phrase(){var el=$("cPhrase");if(k>=ordre.length)melange();el.classList.remove("in");void el.offsetWidth;el.textContent=PHRASES[ordre[k++]];el.classList.add("in")}
  function attente(on){
    clearInterval(tic);$("cAtt").style.display=on?"block":"none";if(!on)finProgression(false);
    if(on){barre=0;allege=null;suiviEnvoi=null;$("cProg").hidden=false;avance(0);$("cDepot").hidden=true;$("cRes").hidden=true;$("cSous").textContent="";melange();phrase();tic=setInterval(phrase,2600)}
  }
  function sous(t){$("cSous").textContent=t||""}
  // barre et temps estimé (Sami, 02/12) : estimation d'après la longueur du texte lu par l'IA ; la barre ralentit vers la fin si l'IA dépasse
  // Sami (02/12, redit le 26/12) : on ne dit jamais ce que l'app fait ni combien de temps ; la barre avance, et « Presque fini… » à la fin
  var progT=null,barre=0;
  function avance(p){barre=Math.max(barre,p);$("cBarreIn").style.width=barre.toFixed(1)+"%";$("cEst").textContent=barre>=93?"Almost done…":barre>=50?"Hang on, we're halfway…":"Your coaching is infusing into the app…"} // 3 phases, textes de Sami (26/12)
  // Avancée réelle, de 0 à 97 : alléger le PDF s'il est lourd (jusqu'à 25), puis l'envoyer. « Presque fini… » n'arrive donc qu'à la toute fin (26/12).
  var allege=null; // part des pages allégées, null si le PDF part tel quel
  function reel(){var s=suiviEnvoi,d=allege!=null?25:5;if(!assets)return 97;if(!s)return allege!=null?25*allege:2;
    return s.fini?97:d+(97-d)*(s.total?s.fait/s.total:0)}
  function duree(s){s=Math.max(0,Math.round(s));return s<60?s+" s":Math.floor(s/60)+" min"+(s%60?" "+String(s%60).padStart(2,"0"):"")}
  // Estimation à partir des vraies lectures précédentes de l'élève (08/12/2026) : temps de l'IA par caractère
  // et temps d'envoi par Mo, mesurés et gardés dans chaque fiche. Sans mesure : l'ancienne formule.
  function estimation(car,parCode,defaut){
    var ia=null,env=null;
    docs.forEach(function(x){var q=x&&x.mesures;if(!q)return;
      if(ia==null&&q.ia_ms>0&&q.caracteres_ia>0&&!!q.lu_par_code===!!parCode&&!q.resume_repris)ia=q.ia_ms/q.caracteres_ia;
      if(env==null&&q.envoi_ms>0&&q.taille_mo>0)env=q.envoi_ms/q.taille_mo});
    var tIA=ia!=null?ia*car/1000:defaut,mo=fichier?fichier.size/1048576:0,tEnv=env!=null?env*mo/1000:0;
    var s=suiviEnvoi;if(s&&!s.fini&&s.fait>0){var e=(performance.now()-s.t0)/1000;tEnv=e+(s.total-s.fait)/(s.fait/e)} // vitesse réelle de cet envoi, déjà en cours
    return Math.max(15,Math.round(Math.max(tIA,tEnv)+3))}
  // Après la lecture, si le PDF part encore : la barre suit l'envoi réel, et le temps restant se calcule sur la vitesse mesurée (08/12/2026).
  var suiviEnvoi=null;
  function suivreEnvoi(){
    $("cProg").hidden=false;function maj(){avance(reel())}
    maj();progT=setInterval(maj,500)}
  function progression(est){
    clearInterval(progT);var t0=performance.now();$("cProg").hidden=false;barre=0;avance(0);
    function maj(){var e=(performance.now()-t0)/1000,p=e<est?.92*e/est:.92+.07*(1-Math.exp(-(e-est)/Math.max(est,20)));
      avance(Math.min(p*100,reel()))} // il faut les deux : la lecture et l'envoi
    maj();progT=setInterval(maj,500)}
  function finProgression(ok){clearInterval(progT);progT=null;if(ok){$("cBarreIn").style.width="100%";$("cEst").textContent="Done"}else $("cProg").hidden=true}

  // ───── dépôt ─────
  function choisir(f){if(!f)return;
    if(f.type!=="application/pdf"&&!/\.pdf$/i.test(f.name)){$("cNom").innerHTML='<span class="cErr">This isn\'t a PDF.</span>';return}
    fichier=f;$("cNom").textContent="Coaching "+versionDe(f.name)+" · "+f.name;$("cGo").disabled=false}
  $("cFichier").addEventListener("change",function(e){choisir(e.target.files[0])});
  var dz=$("cDrop");
  ["dragenter","dragover"].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.add("on")})});
  ["dragleave","drop"].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.remove("on")})});
  dz.addEventListener("drop",function(e){choisir(e.dataTransfer.files[0])});

  $("cGo").addEventListener("click",async function(){
    if(!fichier)return;$("cGo").disabled=true;enCours=true;$("cX").hidden=true;attente(true);
    choisi=-1;var t0=performance.now(),m={taille_mo:+(fichier.size/1048576).toFixed(2)},t=t0,pdfId=null;
    try{
      await capacites();
      var pdf=await ouvrePdf(new Uint8Array(await fichier.arrayBuffer()));
      var texte=await lireTexte(pdf,function(){});
      m.pages=pdf.numPages;m.caracteres=texte.length;m.lecture_ms=Math.round(performance.now()-t);
      if(!sample)throw new Error("The AI isn't available right now: check your connection and try again.");
      t=performance.now();
      var utile=texteUtile(texte);m.caracteres_ia=utile.length;var base="TEXTE DU PDF :\n"+utile+"\n\n";
      // lecture par le code (Sami, 02/12) : tout ce qui a un format fixe, sans IA ; l'IA n'écrit que les phrases du résumé
      var LC=window.__lectureCoachingML,lu=null;try{lu=LC&&LC.lire(texte)}catch(e){m.lecture_code_erreur=String(e)}
      // le PDF part sur le serveur pendant que l'IA lit
      var envoi=assets?(async function(){try{var blob=fichier;
          if(fichier.size>LIMITE){allege=0;blob=await alleger(pdf);m.allege_mo=+(blob.size/1048576).toFixed(2)}
          var te=performance.now();suiviEnvoi={t0:te,fait:0,total:blob.size,fini:false};var r=await assets.upload(blob,{onProgress:function(f,t){suiviEnvoi.fait=f;suiviEnvoi.total=t}});pdfId=r.id;await gardePdf(r.id,blob);m.envoi_ms=Math.round(performance.now()-te);suiviEnvoi.fini=true;
        }catch(e){m.pdf_erreur=e.message||String(e)}})():Promise.resolve();
      var resume,infos,detailParIA=!lu;
      if(lu){
        var court=LC.pourResume(lu),empreinte=hache(court);m.lu_par_code=true;m.caracteres_ia=court.length;
        // rien de neuf pour le résumé depuis le coaching précédent (seuls les bilans ou les recettes ont changé) : on garde son résumé
        var avant=docs.filter(function(x){return x&&x.empreinte===empreinte&&x.resume})[0];
        var ph;
        if(avant){ph=null;m.resume_repris=avant.version||true}
        else{progression(3);ph=phrasesCode(lu);m.phrases_code=true}
        m.ia_ms=Math.round(performance.now()-t);
        resume=avant?avant.resume:resumeDe(lu,ph);
        infos=lu;
      }else{
        m.estime_s=estimation(utile.length,false,Math.round(150+utile.length/40));progression(m.estime_s);
        var rep=await sample(base+CONSIGNE_RESUME,{modelTier:"default",maxTokens:1500});
        m.ia_ms=Math.round(performance.now()-t);m.tronque=!!rep.truncated;
        var out=parseJSON(rep.text);resume=out.resume||null;infos={objectifs_quotidiens:out.objectifs_quotidiens||null};
      }
      clearInterval(progT);progT=null;suivreEnvoi();await envoi;clearInterval(progT);progT=null;avance(99);
      var version=versionDe(fichier.name),doc={type:"coaching",version:version,empreinte:lu?hache(LC.pourResume(lu)):null,pdf:{id:pdfId,nom:fichier.name,taille:fichier.size,pages:pdf.numPages},infos:infos,resume:resume,mesures:m,maj:new Date().toISOString()};
      m.total_ms=Math.round(performance.now()-t0);
      if(db&&uid){await db.collection("data/users/"+uid).doc(idDoc(doc)).set(doc)}
      else throw new Error("Carnet not connected: the report wasn't saved.");
      finProgression(true);
      // PDF hors modèle : le détail complet est écrit ensuite par le serveur dans cette fiche (l'élève n'attend pas)
      if(lu&&ph&&m.phrases_code&&sample)try{sample("TEXTE DU PDF (déjà trié) :\n"+LC.pourResume(lu)+"\n\nBROUILLON écrit par l'app (justes, à rendre plus fluides et plus complets, sans rien inventer) :\n"+JSON.stringify(ph)+"\n\n"+CONSIGNE_PHRASES,{carnetType:"phrases",nuit:true,json:true,maxTokens:700,doc:"data/users/"+uid+"/"+idDoc(doc)}).catch(function(){})}catch(_){}
      if(detailParIA)try{sample(base+CONSIGNE_INFOS,{carnetType:"infos",nuit:true,json:true,maxTokens:3000,doc:"data/users/"+uid+"/"+idDoc(doc)}).catch(function(){})}catch(_){}
      attente(false);$("cOkTxt").textContent="Your report is in the “Coaching plans” tab.";$("cRes").hidden=false;fichier=null;setTimeout(function(){if(!$("cRes").hidden)fermerModal()},2800);$("cGo").disabled=true;$("cNom").textContent="";suiviEnvoi=null;charger().then(function(){window.dispatchEvent(new CustomEvent("ml:coaching"))}); // le carnet de sport relit ses séances
    }catch(e){attente(false);$("cDepot").hidden=false;$("cNom").innerHTML='<span class="cErr">Something got stuck: '+esc(e.message||e.code||e)+"</span>"}
    finally{enCours=false;$("cX").hidden=false;$("cGo").disabled=false}
  });

  // ───── résumé en 4 blocs ─────
  function T(rows,a,b){rows=Array.isArray(rows)?rows.filter(function(r){return r&&(r[a]||r[b])}):[];return rows.length?'<table class="cTab">'+rows.map(function(r){return "<tr><th>"+esc(({lundi:"Monday",mardi:"Tuesday",mercredi:"Wednesday",jeudi:"Thursday",vendredi:"Friday",samedi:"Saturday",dimanche:"Sunday"})[String(r[a]||"").trim().toLowerCase()]||r[a])+"</th><td>"+esc(r[b])+"</td></tr>"}).join("")+"</table>":""}
  function P(t){return t?"<p>"+esc(t)+"</p>":""}
  function nd(v){return v==null||v===""?"N/A":v}
  // Kcal = dépense énergétique journalière (DEJ) du coaching, à la place du MB (Sami, 09/12) : le nombre seul, ex. « 2 200 »
  function kcalDe(c){var m=String(c||"").replace(/(\d)[\s\u202f\u00a0.](?=\d{3}\b)/g,"$1").match(/\d{3,5}/);return m?(+m[0]).toLocaleString("en-GB"):null}
  function rendResume(d){
    var r=d.resume,o=r.ou_tu_en_es||{},sa=r.sante||{},sp=r.sport||{},nu=r.nutrition||{};
    var lien=d.pdf&&d.pdf.id?'<button type="button" class="cBtn go cLien" id="cOuvrirPdf">Open the coaching '+esc(d.version||"")+'</button>':'<p class="cNom">PDF not stored in the Carnet.</p>';
    return '<div class="cBloc0 carte"><div class="cEt">Where you stand</div>'+
        (o.phase?'<div class="cPhase">'+esc(o.phase)+'</div>':"")+P(o.phrase)+
        '<div class="cChiffres"><span><b>'+esc(nd(o.poids))+'</b>Starting weight</span><span><b>'+esc(nd(kcalDe(o.depense_journaliere||(d.infos&&d.infos.chiffres&&d.infos.chiffres.depense_journaliere))))+'</b>Kcal</span><span><b>'+esc(nd(o.body_fat))+'</b>Body fat</span></div>'+
        (o.a_retenir?'<p class="cRetenir">'+esc(o.a_retenir)+"</p>":"")+'</div>'+
      '<div class="cObjectif carte"><span>Current target weight</span><b>'+esc(nd(o.objectif_poids))+'</b></div>'+
      '<div class="cBloc1 s carte"><div class="cEt">Health</div>'+P(sa.resume)+'</div>'+
      '<div class="cBloc1 p carte"><div class="cEt">Sport</div>'+P(sp.resume)+(T(sp.planning,"jour","contenu")?'<div class="cSousT">Schedule</div>'+T(sp.planning,"jour","contenu"):"")+'</div>'+
      '<div class="cBloc1 n carte"><div class="cEt">Nutrition</div>'+P(nu.resume)+((nu.calories||T(nu.menu,"repas","contenu"))?'<div class="cSousT">Menu'+(nu.calories?" · "+esc(nu.calories):"")+'</div>'+T(nu.menu,"repas","contenu"):"")+'</div>'+
      lien;
  }
  var choisi=-1;
  async function choisirDoc(k){
    choisi=k;var d=docs[k];if(!d)return;
    vue.querySelectorAll(".cTuile").forEach(function(t){t.classList.toggle("on",+t.dataset.k===k)});
    if(!d.resume){
      $("cResume").innerHTML='<div class="carte cAtt" style="display:block"><div class="cRoue"></div><div class="cPhrase">Preparing the summary…</div></div>';
      try{
        await capacites();
        if(d.infos&&d.infos.chiffres){d.resume=resumeDe(d.infos,phrasesCode(d.infos)); // tout est déjà dans la fiche : par le code (Sami, 08/12)
          if(db&&uid)await db.collection("data/users/"+uid).doc(idDoc(d)).set(d)}
        else{if(!sample)throw new Error("The AI isn't available here.");
        var rep=await sample('Voici toutes les infos du Coaching Premium d\'un élève de Muslim Life (coach : Ibn Jawad), en JSON. Fais un résumé pour l\'élève en 4 blocs. '+REGLES_RESUME+'\nRéponds UNIQUEMENT par un objet JSON valide, sans texte autour, de la forme {'+FORME_RESUME+'}\n\nINFOS :\n'+JSON.stringify(d.infos||{}),{modelTier:"default"});
        d.resume=(parseJSON(rep.text).resume)||null;
        if(d.resume&&db&&uid)await db.collection("data/users/"+uid).doc(idDoc(d)).set(d);}
      }catch(e){$("cResume").innerHTML='<p class="cErr">Summary failed: '+esc(e.message||e.code||e)+"</p>";return}
      if(choisi!==k)return;
    }
    $("cResume").innerHTML=d.resume?rendResume(d):'<p class="cErr">Empty summary.</p>';
    var b=$("cOuvrirPdf");if(b)b.addEventListener("click",function(){lire(d)});
    // supprimer un coaching (Sami, 21/11) : deux touches, la première arme le bouton
    $("cResume").insertAdjacentHTML("beforeend",'<div style="text-align:center;margin:18px 0 4px"><button type="button" class="cBtn" id="cSuppr" style="color:var(--ko);border-color:var(--ko);background:transparent">Delete this coaching</button><p class="cNom" id="cSupprEtat" style="margin-top:6px"></p></div>');
    var sb=$("cSuppr"),arme=null;
    sb.addEventListener("click",async function(){
      if(!arme){sb.textContent="Delete the coaching "+(d.version||"")+" ? Tap again";sb.style.background="var(--ko)";sb.style.color="#fff";
        arme=setTimeout(function(){arme=null;sb.textContent="Delete this coaching";sb.style.background="transparent";sb.style.color="var(--ko)"},4000);return}
      clearTimeout(arme);sb.disabled=true;$("cSupprEtat").textContent="Deleting…";
      try{
        await capacites();if(!db||!uid)throw new Error("Carnet not connected");
        await db.collection("data/users/"+uid).doc(idDoc(d)).delete();
        if(assets&&d.pdf&&d.pdf.id){try{await assets.delete(d.pdf.id)}catch(_){}}
        choisi=-1;$("cResume").innerHTML="";await charger();if(docs.length)choisirDoc(0);
      }catch(e){sb.disabled=false;$("cSupprEtat").innerHTML='<span class="cErr">Couldn\'t delete: '+esc(e.message||e)+"</span>"}
    });
  }
  function idDoc(d){return d.version?"coaching-v"+d.version.replace(".","-"):"coaching-"+d.mois}

  // ───── carrés ─────
  var rangeT=null;
  function charger(){
    if(!db||!uid)return Promise.resolve();
    return db.collection("data/users/"+uid).where("type","==","coaching").get().then(function(snap){
      var arr=(snap&&snap.docs)?snap.docs:(Array.isArray(snap)?snap:[]);
      docs=arr.map(function(x){return x.data?x.data():x}).filter(function(d){return d&&(d.version||d.mois)}).sort(function(a,b){return (b.version?vNum(b.version):-1)-(a.version?vNum(a.version):-1)||String(b.mois||"").localeCompare(String(a.mois||""))});
      $("cListe").innerHTML=docs.length?docs.map(function(d,k){var dt=d.maj?new Date(d.maj):null;
        return '<button type="button" class="cTuile'+(k===choisi?" on":"")+'" data-k="'+k+'"><small>Coaching</small><b>'+esc(d.version||"—")+'</b></button>'}).join(""):'<p class="cNom" style="margin:0">No coaching uploaded yet.</p>';
      window.__coachingsML=docs;majBouton();clearTimeout(rangeT);rangeT=setTimeout(rangePdf,4000);
    }).catch(function(e){$("cListe").innerHTML='<p class="cErr">Couldn\'t read: '+esc(e.message)+"</p>"});
  }
  function majBouton(){var t=docs.length?titre(docs[0]):"To upload";var s=$("sCoaching");if(s){s.textContent=t;s.classList.toggle("etq",!!docs.length);s.classList.toggle("fait",!!docs.length)}var s2=$("sCoachings");if(s2)s2.textContent=docs.length?docs.length+" coaching"+(docs.length>1?"s":"")+" · latest: "+t.replace("Coaching ",""):"None yet"}
  $("cListe").addEventListener("click",function(e){var b=e.target.closest(".cTuile");if(b)choisirDoc(+b.dataset.k)});

  // ───── liseuse ─────
  var lecture=0,vueP=null;
  async function lire(d){
    $("cLisT").textContent=titre(d);$("cPages").innerHTML='<p style="color:#fff">Loading…</p>';lis.style.display="flex";
    try{
      var moi=++lecture,pdf=await ouvrePdf(new Uint8Array(await octetsPdf(d.pdf.id)));if(moi!==lecture)return;
      var w=Math.min(900,innerWidth-20),p1=(await pdf.getPage(1)).getViewport({scale:1}),pages=$("cPages");if(moi!==lecture)return;pages.innerHTML="";
      // 26/12 : seules les pages proches de l'écran sont dessinées (avant : les 48 d'un coup, lourd sur téléphone)
      async function dessine(cv){if(cv.pris)return;cv.pris=true;
        try{var p=await pdf.getPage(+cv.dataset.n),v0=p.getViewport({scale:1}),v=p.getViewport({scale:w/v0.width*Math.min(devicePixelRatio||1,2.5)});
          if(!cv.pris||moi!==lecture)return;cv.width=v.width;cv.height=v.height;cv.style.aspectRatio=v0.width+"/"+v0.height;
          await p.render({canvasContext:cv.getContext("2d"),viewport:v}).promise}catch(e){cv.pris=false}}
      if(vueP)vueP.disconnect();
      vueP=new IntersectionObserver(function(l){l.forEach(function(x){var cv=x.target;if(x.isIntersecting)dessine(cv);else if(cv.pris){cv.pris=false;cv.width=cv.height=1}})},{root:pages,rootMargin:"150% 0px"});
      for(var n=1;n<=pdf.numPages;n++){var cv=document.createElement("canvas");cv.width=cv.height=1;cv.dataset.n=n;cv.style.width=w+"px";cv.style.aspectRatio=p1.width+"/"+p1.height;pages.appendChild(cv);vueP.observe(cv)}
    }catch(e){$("cPages").innerHTML='<p class="cErr">Couldn\'t read: '+esc(e.message)+"</p>"}
  }
  $("cFermer").addEventListener("click",function(){lis.style.display="none";lecture++;if(vueP)vueP.disconnect();$("cPages").innerHTML=""});

  // ───── capacités ─────
  var capP=null;
  function capacites(){
    if(!capP)capP=(window.claude&&window.claude.use)?Promise.all([claude.use("db"),claude.use("user"),claude.use("assets"),claude.use("sample")]).then(function(r){
      db=r[0];assets=r[2];sample=r[3];var user=r[1];
      if(db&&user)return user.id().then(function(id){uid=id});
    }).catch(function(){}):Promise.resolve();
    return capP;
  }
  capacites().then(charger);

  // ───── inscription en haut de la couverture : avatar (galerie) + prénom ou pseudo ─────
  (function(){
    var qui=$("qui");if(!qui)return;
    // Recadrage de l'avatar (Sami, 21/11) : glisser pour déplacer, pincer / molette / curseur pour zoomer
    function recadrer(file){return new Promise(function(ok,ko){
      var url=URL.createObjectURL(file),img=new Image();
      img.onerror=function(){URL.revokeObjectURL(url);ko(new Error("unreadable image"))};
      img.onload=function(){
        var ov=document.createElement("div");ov.className="cCrop";ov.setAttribute("role","dialog");
        ov.innerHTML='<div class="cCropBox"><div class="cCropT">Crop your photo</div><div class="cCropV"><img alt=""><div class="cCropM"></div></div>'+
          '<input type="range" min="1" max="4" step="0.01" value="1" aria-label="Zoom"><div class="cCropB"><button type="button" class="cCropNon">Cancel</button><button type="button" class="cCropOui">Confirm</button></div></div>';
        document.body.appendChild(ov);
        var V=260,vp=ov.querySelector(".cCropV"),im=ov.querySelector("img"),rg=ov.querySelector("input");im.src=url;
        var base=Math.max(V/img.width,V/img.height),z=1,x=0,y=0,pts={};
        function maj(){var w=img.width*base*z,h=img.height*base*z,mx=(w-V)/2,my=(h-V)/2;x=Math.max(-mx,Math.min(mx,x));y=Math.max(-my,Math.min(my,y));
          im.style.width=w+"px";im.style.height=h+"px";im.style.left=(V/2-w/2+x)+"px";im.style.top=(V/2-h/2+y)+"px"}
        maj();
        vp.addEventListener("pointerdown",function(e){try{vp.setPointerCapture(e.pointerId)}catch(_){}pts[e.pointerId]={x:e.clientX,y:e.clientY};e.preventDefault()});
        vp.addEventListener("pointermove",function(e){var p=pts[e.pointerId];if(!p)return;var ids=Object.keys(pts);
          if(ids.length===1){x+=e.clientX-p.x;y+=e.clientY-p.y}
          else{var o=pts[ids[0]===String(e.pointerId)?ids[1]:ids[0]],d0=Math.hypot(p.x-o.x,p.y-o.y),d1=Math.hypot(e.clientX-o.x,e.clientY-o.y);if(d0>0){z=Math.max(1,Math.min(4,z*d1/d0));rg.value=z}}
          pts[e.pointerId]={x:e.clientX,y:e.clientY};maj()});
        function fin(e){delete pts[e.pointerId]}
        vp.addEventListener("pointerup",fin);vp.addEventListener("pointercancel",fin);
        vp.addEventListener("wheel",function(e){e.preventDefault();z=Math.max(1,Math.min(4,z*(e.deltaY<0?1.08:1/1.08)));rg.value=z;maj()},{passive:false});
        rg.addEventListener("input",function(){z=+rg.value;maj()});
        function ferme(){ov.remove();URL.revokeObjectURL(url)}
        ov.querySelector(".cCropNon").addEventListener("click",function(){ferme();ko(new Error("canceled"))});
        ov.querySelector(".cCropOui").addEventListener("click",function(){
          var s=base*z,w=img.width*s,h=img.height*s,l=V/2-w/2+x,tp=V/2-h/2+y,cv=document.createElement("canvas");cv.width=cv.height=480;
          cv.getContext("2d").drawImage(img,-l/s,-tp/s,V/s,V/s,0,0,480,480);
          cv.toBlob(function(b){ferme();b?ok(b):ko(new Error("unreadable image"))},"image/jpeg",.88)});
      };
      img.src=url})}
    function avId(){return window.__avatarML||(window.__profilML&&window.__profilML.avatar)||null}
    function contenuRond(){var id=avId(),p=window.__profilML;
      return id?'<img src="/_blob/'+esc(id)+'" alt="">':(p&&p.pseudo?'<span>'+esc(p.pseudo.charAt(0).toUpperCase())+'</span>':'<span class="cAvPlus">+</span>')}
    function srcId(){return window.__avatarSrcML||(window.__profilML&&window.__profilML.avatarSrc)||null}
    // photo d'origine gardée (réduite à 1600 px) pour pouvoir recadrer plus tard
    function reduit(file){return new Promise(function(ok,ko){var u=URL.createObjectURL(file),im=new Image();
      im.onload=function(){var k=Math.min(1,1600/Math.max(im.width,im.height)),cv=document.createElement("canvas");cv.width=Math.round(im.width*k);cv.height=Math.round(im.height*k);
        cv.getContext("2d").drawImage(im,0,0,cv.width,cv.height);URL.revokeObjectURL(u);cv.toBlob(function(b){b?ok(b):ko(new Error("unreadable image"))},"image/jpeg",.9)};
      im.onerror=function(){URL.revokeObjectURL(u);ko(new Error("unreadable image"))};im.src=u})}
    // menu au toucher de l'avatar quand une photo existe : Recadrer / Changer (Sami, 21/11)
    function menuAvatar(lab){
      var ov=document.createElement("div");ov.className="cCrop";ov.setAttribute("role","dialog");
      ov.innerHTML='<div class="cCropBox"><div class="cCropT">Profile photo</div><div class="cAvMenuB">'+
        '<button type="button" data-a="recadrer">Crop the photo</button><button type="button" data-a="changer">Change the photo</button>'+
        '<button type="button" data-a="non" class="cCropNon">Cancel</button></div></div>';
      document.body.appendChild(ov);
      ov.addEventListener("click",function(e){var b=e.target.closest("[data-a]");if(!b&&e.target!==ov)return;ov.remove();if(!b)return;
        if(b.dataset.a==="changer"){lab.querySelector("input").click();return}
        if(b.dataset.a!=="recadrer")return;
        var id=srcId()||avId();
        lireFichier(id).then(function(r){return r.blob()}).then(function(bl){choisirImage(bl,lab.querySelector(".cAvIn"),id)})
          .catch(function(){var n=$("jaugeNote");if(n)n.textContent="Photo not found: choose it again."});
      });
    }
    async function choisirImage(f,rond,srcExistant){
      if(!f)return;rond.classList.add("charge");
      try{
        var b=await recadrer(f);rond.innerHTML='<img src="'+URL.createObjectURL(b)+'" alt="">';
        await capacites();if(!assets)throw new Error("image upload unavailable");
        var r=await assets.upload(new File([b],"avatar.jpg",{type:"image/jpeg"}),{public:true});
        var sid=srcExistant||null;
        if(!sid){try{var o=await reduit(f);sid=(await assets.upload(new File([o],"avatar_source.jpg",{type:"image/jpeg"}))).id}catch(_){sid=null}}
        window.__avatarML=r.id;window.__avatarSrcML=sid;var p=window.__profilML||{};p.avatar=r.id;if(sid)p.avatarSrc=sid;window.__profilML=p;
        if(p.pseudo&&db&&uid)await db.collection("data/users/"+uid).doc("profil").update(sid?{avatar:r.id,avatarSrc:sid}:{avatar:r.id});
      }catch(e){rond.innerHTML=contenuRond();if(e&&e.message==="annulé")return;var n=$("jaugeNote");if(n)n.textContent="Image not saved: "+(e.message||e)}
      finally{rond.classList.remove("charge")}
    }
    function rondHTML(){return '<label class="cAv" title="Choose my picture"><span class="cAvIn">'+contenuRond()+'</span><input type="file" accept="image/*" hidden></label>'}
    function brancher(lab){var inp=lab.querySelector("input");inp.addEventListener("change",function(e){var f=e.target.files[0];e.target.value="";choisirImage(f,lab.querySelector(".cAvIn"))});
      lab.addEventListener("click",function(e){e.stopPropagation();if(e.target.tagName==="INPUT")return;if(avId()){e.preventDefault();menuAvatar(lab)}})}
    function verifie(){
      if(qui.querySelector(".cAv"))return;
      var p=window.__profilML,saisie=$("pseudoIn");
      if(saisie){
        qui.classList.add("cInscrit");
        qui.insertAdjacentHTML("afterbegin",(p&&p.pseudo?"":'<span class="cInsT">Sign up here</span>')+rondHTML());
        brancher(qui.querySelector(".cAv"));return;
      }
      qui.classList.remove("cInscrit");
      if(qui.querySelector(".nm")){qui.insertAdjacentHTML("afterbegin",rondHTML());brancher(qui.querySelector(".cAv"))}
    }
    new MutationObserver(verifie).observe(qui,{childList:true});verifie();
  })();

  // ───── tout effacer (propriétaire seulement, pour retester de zéro) ─────
  var modeBtn=document.getElementById("modeBtn");
  if(modeBtn){
    (document.getElementById("btBtn")||modeBtn).insertAdjacentHTML("afterend",'<button type="button" class="mode" id="cRazBtn" hidden style="color:var(--ko);border-color:var(--ko)">Delete my account</button>');
    var raz=document.createElement("div");raz.id="cRaz";raz.className="cZone";raz.setAttribute("role","dialog");
    raz.innerHTML='<div class="cPanel carte"><h2>Delete my account?</h2>'+
      '<p class="cNom" style="font-size:14px">Your days, reviews, photos, achievements, points, coaching plans and first name will be deleted from this Carnet. This is permanent.</p>'+
      '<div class="cRow" style="justify-content:flex-end"><button type="button" class="cBtn" id="cRazNon">Cancel</button><button type="button" class="cBtn cRazOui" id="cRazOui">Yes, delete</button></div>'+
      '<p class="cNom" id="cRazEtat"></p></div>';
    document.body.appendChild(raz);
    (window.claude&&window.claude.use?claude.use("user"):Promise.resolve(null)).then(function(u){
      return u&&u.isOwner?u.isOwner():false}).then(function(o){
      // coach : remise à zéro pour retester ; élève : suppression du compte sur le serveur (Sami, 01/12)
      var C=window.__connexionML;if(!(C&&C.connecte()))return;   // un seul bouton, le même pour tous (Sami, 01/12)
      window.__razCoach=false;$("cRazBtn").hidden=false;
      raz.querySelector("h2").textContent="Delete your account?";raz.querySelector(".cNom").textContent="Your account and all your data (days, reviews, photos, points, coaching plans) will be erased from the server. This is permanent. To come back, you'll have to ask your coach.";$("cRazOui").textContent="Yes, delete my account";
    }).catch(function(){});
    $("cRazBtn").addEventListener("click",function(){raz.classList.add("on");$("cRazEtat").textContent=""});
    $("cRazNon").addEventListener("click",function(){raz.classList.remove("on")});
    $("cRazOui").addEventListener("click",async function(){
      var b=this;b.disabled=true;$("cRazNon").disabled=true;$("cRazEtat").textContent="Erasing…";
      if(!window.__razCoach){
        try{var S=JSON.parse(localStorage.getItem("carnet_session")||"null");
          var R=await fetch("/api/carnet/supprimer",{method:"POST",headers:{Authorization:S&&S.token||""}});
          if(!R.ok){var J=await R.json().catch(function(){return{}});throw new Error(J.message||"the server refused")}
          try{Object.keys(localStorage).filter(function(k){return /^carnet/.test(k)}).forEach(function(k){localStorage.removeItem(k)})}catch(e){}
          $("cRazEtat").textContent="Your account has been deleted.";
          setTimeout(function(){location.reload()},1500);
        }catch(e){$("cRazEtat").innerHTML='<span class="cErr">Couldn\'t delete: '+esc(e.message||e)+'. Try again, or message your coach.</span>';b.disabled=false;$("cRazNon").disabled=false}
        return;
      }
      try{
        await capacites();if(!db||!uid)throw new Error("Carnet not connected");
        var snap=await db.collection("data/users/"+uid).get();
        var arr=(snap&&snap.docs)?snap.docs:(Array.isArray(snap)?snap:[]),blobs=[];
        arr.forEach(function(x){var d=x.data?x.data():x;if(!d)return;
          if(d.pdf&&d.pdf.id)blobs.push(d.pdf.id);
          (d.photos||[]).forEach(function(p){var id=p&&(p.id||p);if(typeof id==="string")blobs.push(id)})});
        for(var i=0;i<arr.length;i++){var id=arr[i].id||(arr[i].ref&&arr[i].ref.id);if(id)await db.collection("data/users/"+uid).doc(id).delete()}
        if(assets)for(var k=0;k<blobs.length;k++){try{await assets.delete(blobs[k])}catch(e){}}
        try{localStorage.removeItem("carnet-mode");Object.keys(localStorage).filter(function(k){return /^carnet_/.test(k)&&k!=="carnet_bienvenue_vue"&&k!=="carnet_session"}).forEach(function(k){localStorage.removeItem(k)})}catch(e){}
        try{var S=JSON.parse(localStorage.getItem("carnet_session")||"null");if(S&&S.token){var R=await fetch("/api/carnet/raz",{method:"POST",headers:{Authorization:S.token}});var J=await R.json();if(J&&J.user){S.user=J.user;localStorage.setItem("carnet_session",JSON.stringify(S))}}}catch(e){}
        window.__profilML=null;window.__avatarML=null;
        $("cRazEtat").textContent="Done. The Carnet starts from scratch.";
        setTimeout(function(){location.reload()},900);
      }catch(e){$("cRazEtat").innerHTML='<span class="cErr">Incomplete deletion: '+esc(e.message||e)+'. Try again.</span>';b.disabled=false;$("cRazNon").disabled=false}
    });
  }
})();
