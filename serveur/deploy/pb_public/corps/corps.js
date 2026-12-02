/* Mon corps : montre et balance (étape 4 de l'ordre de travail, Sami 25/11 : « tout ce qu'on peut faire avec une montre », « tout ce qu'on peut faire avec une balance co »).
   Partie préparée : écran et données. Le branchement réel (Health Connect, Apple Santé, balance) viendra à la migration.
   Données : docs « corps-AAAA-MM-JJ » de data/users/<id> : { type:"corps", date, montre:{…}, balance:{…} }.
   La carte n'apparaît que si l'élève a au moins une mesure : rien ne change pour les élèves tant que rien n'est branché.
   Placée sous « Le poids ». Chargée par etendard.js. */
(function(){
  "use strict";
  var MONTRE = [
    {k:"sommeil", l:"Sommeil", u:"", p:1, large:1},
    {k:"pas", l:"Pas", u:"", d:0},
    {k:"calories", l:"Calories dépensées", u:"kcal", d:0, p:1},
    {k:"fcRepos", l:"FC au repos", u:"bpm", d:0, p:1},
    {k:"minutesActives", l:"Minutes actives", u:"min", d:0},
    {k:"distance", l:"Distance", u:"km", d:1},
    {k:"etages", l:"Étages", u:"", d:0},
    {k:"fcMoy", l:"FC moyenne", u:"bpm", d:0},
    {k:"fcMax", l:"FC max", u:"bpm", d:0},
    {k:"vfc", l:"VFC", u:"ms", d:0},
    {k:"spo2", l:"Oxygène (SpO2)", u:"%", d:0},
    {k:"respiration", l:"Respiration", u:"/min", d:1},
    {k:"vo2max", l:"VO2 max", u:"", d:1},
    {k:"temperature", l:"Température", u:"°C", d:1, signe:1}
  ];
  var BALANCE = [
    {k:"poids", l:"Poids", u:"kg", d:1, p:1},
    {k:"masseGrasse", l:"Masse grasse", u:"%", d:1, p:1},
    {k:"masseMusculaire", l:"Masse musculaire", u:"kg", d:1, p:1},
    {k:"eau", l:"Eau corporelle", u:"%", d:1, p:1},
    {k:"imc", l:"IMC", u:"", d:1},
    {k:"masseMaigre", l:"Masse maigre", u:"kg", d:1},
    {k:"os", l:"Masse osseuse", u:"kg", d:1},
    {k:"visceral", l:"Graisse viscérale", u:"", d:0},
    {k:"proteines", l:"Protéines", u:"%", d:1},
    {k:"metabolisme", l:"Métabolisme de base", u:"kcal", d:0},
    {k:"ageMetabolique", l:"Âge métabolique", u:"ans", d:0}
  ];
  var docs = [], ouvert = {montre:false, balance:false}, choix = null, db = null;

  function nb(v, d){ var s = Number(v).toFixed(d); s = s.replace(".", ","); return s.replace(/\B(?=(\d{3})+(?!\d))/g, " "); }
  function hm(min){ min = Math.round(min); return Math.floor(min/60) + " h " + String(min%60).padStart(2,"0"); }
  function jj(d){ var p = d.split("-"); return p[2] + "/" + p[1]; }
  function auj(){ var t = new Date(); return t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0"); }
  function valeur(o, k){ var v = o && o[k]; if (k === "sommeil") return v && v.total != null ? v.total : null; return (typeof v === "number" && isFinite(v)) ? v : null; }
  function serie(src, k){ var c = src === "mensu" ? "mensurations" : src; return docs.filter(function(x){ return valeur(x[c], k) != null; }).map(function(x){ return {d:x.date, v:valeur(x[c], k)}; }); }
  function texte(f, v){ if (f.k === "sommeil") return hm(v); return (f.signe && v > 0 ? "+" : "") + nb(v, f.d); }

  function spark(pts){
    if (pts.length < 2) return "";
    var mn = Math.min.apply(null, pts), mx = Math.max.apply(null, pts), r = (mx - mn) || 1, n = pts.length;
    var p = pts.map(function(v, i){ return (i/(n-1)*100).toFixed(1) + "," + (20 - (v-mn)/r*16).toFixed(1); });
    var der = p[n-1].split(",");
    return '<svg class="cpS" viewBox="-2 0 104 22" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+p.join(" ")+'"/></svg>';
  }

  function tuile(src, f){
    var s = serie(src, f.k);
    if (!s.length) return '<div class="cpT cpVide'+(f.large ? " large" : "")+'"><span class="cpL">'+f.l+'</span><span class="cpV">—</span></div>';
    var der = s[s.length-1], v = der.v, sous = "";
    if (src === "montre"){
      var avant = s.slice(-8, -1).map(function(x){ return x.v; });
      if (avant.length >= 3){ var m = avant.reduce(function(a,b){ return a+b; }, 0) / avant.length; sous = "moyenne 7 j : " + texte(f, m) + (f.k === "sommeil" ? "" : (f.u ? " " + f.u : "")); }
    } else if (s.length > 1){
      var e = v - s[s.length-2].v; sous = (e > 0 ? "+" : "") + nb(e, f.d) + (f.u ? " " + f.u : "") + " depuis le " + jj(s[s.length-2].d);
    }
    var h = '<button type="button" class="cpT'+(f.large ? " large" : "")+'" data-src="'+src+'" data-k="'+f.k+'" aria-pressed="'+(choix && choix.src === src && choix.k === f.k)+'">'+
      '<span class="cpL">'+f.l+'</span><span class="cpV"'+(src === "montre" && couleurX(f.k, v, null) ? ' style="color:'+couleurX(f.k, v, null)+'"' : "")+'>'+texte(f, v)+'</span>'+(f.u ? '<span class="cpU">'+f.u+'</span>' : "");
    if (f.k === "sommeil"){
      var o = docs.filter(function(x){ return x.date === der.d; })[0].montre.sommeil, ph = [["profond","Profond",1],["paradoxal","Paradoxal",.7],["leger","Léger",.42],["eveil","Éveillé",.18]];
      var tot = ph.reduce(function(a, p){ return a + (o[p[0]] || 0); }, 0);
      if (tot){ h += '<span class="cpPh">' + ph.map(function(p){ return o[p[0]] ? '<i style="flex:'+o[p[0]]+';opacity:'+p[2]+'"></i>' : ""; }).join("") + '</span>' +
        '<span class="cpPhL">' + ph.map(function(p){ return o[p[0]] ? '<span style="--o:'+p[2]+'">'+p[1]+' '+hm(o[p[0]])+'</span>' : ""; }).join("") + '</span>'; }
    }
    h += (sous ? '<span class="cpD">'+sous+'</span>' : "") + spark(s.slice(src === "montre" ? -7 : -8).map(function(x){ return x.v; })) + '</button>';
    return h;
  }

  function courbe(){
    if (!choix) return "";
    var f = choix.src === "mensu" ? {k:choix.k, l:(MENS.filter(function(c){ return c[0] === choix.k; })[0] || [0, ""])[1], u:"cm", d:1} :
      (choix.src === "montre" ? MONTRE : BALANCE).filter(function(x){ return x.k === choix.k; })[0];
    var s = serie(choix.src, choix.k).slice(-30); if (s.length < 2) return "";
    var vs = s.map(function(x){ return x.v; }), mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs), r = (mx - mn) || 1, n = s.length;
    var W = 300, H = 110, pts = s.map(function(x, i){ return (8 + i/(n-1)*(W-16)).toFixed(1) + "," + (12 + (1-(x.v-mn)/r)*(H-34)).toFixed(1); });
    var aire = "8," + (H-22) + " " + pts.join(" ") + " " + (W-8) + "," + (H-22);
    return '<div class="cpC"><div class="cpCt"><b>'+f.l+'</b><span>'+n+(choix.src === "montre" ? " jour" : choix.src === "mensu" ? " mesure" : " pesée")+(n > 1 ? "s" : "")+'</span></div>'+
      '<svg viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true">'+
      '<line x1="8" y1="'+(H-22)+'" x2="'+(W-8)+'" y2="'+(H-22)+'"/>'+
      '<polygon class="aire" points="'+aire+'"/><polyline points="'+pts.join(" ")+'"/>'+
      '<text x="8" y="'+(H-6)+'">'+jj(s[0].d)+'</text><text x="'+(W-8)+'" y="'+(H-6)+'" text-anchor="end">'+jj(s[n-1].d)+'</text>'+
      '<text x="'+(W-8)+'" y="10" text-anchor="end">max '+texte(f, mx)+'</text></svg></div>';
  }

  function bloc(src, liste, titre, info, avant){
    var t = liste.map(function(f){ return {f:f, h:tuile(src, f)}; }).filter(function(x){ return x.h; });
    if (!t.length) return "";
    var princ = t.filter(function(x){ return x.f.p; }), autres = t.filter(function(x){ return !x.f.p; });
    var vis = t;
    // nombre impair de petites tuiles : la dernière prend toute la largeur (pas de trou)
    var pet = vis.filter(function(x){ return !x.f.large; });
    if (pet.length % 2) pet[pet.length-1] = {f:pet[pet.length-1].f, h:pet[pet.length-1].h.replace('class="cpT"', 'class="cpT large"')};
    vis = vis.filter(function(x){ return x.f.large; }).concat(pet).sort(function(a, b){ return liste.indexOf(a.f) - liste.indexOf(b.f); });
    var h = '<div class="cpBloc"><div class="cpTete"><b>'+titre+'</b><span>'+info+'</span></div>' + (avant || "");
    if (src === "montre" && choix && choix.src === "montre") h += courbe() + detailMontre();
    if (src === "montre"){
      h += '<div class="cpListe"><div class="cpLi'+(ouvert.montre ? " on" : "")+'"><button type="button" class="cpLb" data-plus="montre"><span class="cpLn">Toutes les mesures</span><span class="cpLc">›</span></button></div></div>';
      if (!ouvert.montre) return h + '</div>';
    }
    h += '<div class="cpGr'+(src === "montre" ? " cpGrM" : "")+'">' + vis.map(function(x){ return x.h; }).join("") + '</div>';
    if (choix && choix.src === src && src !== "montre") h += courbe();
    return h + '</div>';
  }

  /* ---------- Profil du corps : date de naissance, objectifs du coaching (doc « corps-profil ») ---------- */
  var prof = {};
  function genre(){ var g = String((window.__profilML || {}).genre || ""); return /s(oe|œ)ur|f[ée]m/i.test(g) ? "f" : (/fr[eè]re|hom|mas/i.test(g) ? "h" : ""); }
  function age(b){
    if (b && typeof b.age === "number") return b.age;
    var n = prof.naissance; if (!n) return null;
    var d = new Date(n + "T00:00:00"), t = new Date(), a = t.getFullYear() - d.getFullYear();
    if (t.getMonth() < d.getMonth() || (t.getMonth() === d.getMonth() && t.getDate() < d.getDate())) a--;
    return a;
  }
  function sauveProfil(champs){
    Object.assign(prof, champs); prof.type = "corpsProfil";
    var e = window.__etatML && window.__etatML(), uid = e && e.userId;
    if (db && uid) db.collection("data/users/" + uid).doc("corps-profil").set(prof).catch(function(){});
    rend();
  }

  /* ---------- Anneaux d'objectifs (Sami, 26/11 : « anneaux d'objectifs », objectifs fixés par le coaching) ---------- */
  /* Objectifs (Sami, 26/11 : « un algo comme pour les apps, et si j'en parle dans le coaching tu t'adaptes ») :
     1) le coaching s'il donne le chiffre (lu par l'IA : infos.objectifs_quotidiens) ;
     2) sinon : pas = moyenne des 7 jours d'avant + 5 %, arrondie à la centaine, dès 3 jours mesurés (objectif qui suit l'élève, comme l'« Auto Goal » de Garmin) ;
        sommeil = 7 h (AASM et SRS, 2015 : 7 h ou plus pour un adulte) ; minutes actives = 22 par jour (OMS 2020 : au moins 150 min par semaine). */
  function objectifs(){
    var c = (window.__coachingsML || []).slice().sort(function(a, b){ return String(a.version || a.mois || "").localeCompare(String(b.version || b.mois || ""), undefined, {numeric:true}); });
    var oq = c.length && c[c.length-1].infos && c[c.length-1].infos.objectifs_quotidiens || {}, o = {}, src = {};
    function n(v){ v = typeof v === "string" ? parseFloat(v.replace(/[^\d.,]/g, "").replace(",", ".")) : v; return (typeof v === "number" && isFinite(v) && v > 0) ? v : null; }
    if (n(oq.pas)){ o.pas = n(oq.pas); src.pas = "coaching"; }
    if (n(oq.sommeil_heures)){ o.sommeil = Math.round(n(oq.sommeil_heures) * 60); src.sommeil = "coaching"; }
    if (n(oq.minutes_actives)){ o.minutesActives = n(oq.minutes_actives); src.minutesActives = "coaching"; }
    if (!o.pas){ var av = docs.filter(function(x){ return x.date < auj() && x.montre && typeof x.montre.pas === "number"; }).slice(-7).map(function(x){ return x.montre.pas; });
      if (av.length >= 3){ o.pas = Math.round(av.reduce(function(a, b){ return a + b; }, 0) / av.length * 1.05 / 100) * 100; src.pas = "auto"; } }
    if (!o.sommeil){ o.sommeil = 420; src.sommeil = "auto"; }
    if (!o.minutesActives){ o.minutesActives = 22; src.minutesActives = "auto"; }
    return {o:o, src:src};
  }
  function anneaux(dm){
    var OB = objectifs(), o = OB.o, m = dm.montre || {};
    var A = [{k:"pas", l:"Pas", v:m.pas, ob:o.pas, t:function(v){ return nb(v, 0); }},
             {k:"sommeil", l:"Sommeil", v:m.sommeil && m.sommeil.total, ob:o.sommeil, t:hm},
             {k:"minutesActives", l:"Minutes actives", v:m.minutesActives, ob:o.minutesActives, t:function(v){ return nb(v, 0) + " min"; }}];
    // les trois anneaux toujours visibles, vides avec un tiret s'il n'y a pas de mesure (Sami, 26/11)
    return '<div class="cpAnn">' + A.map(function(a){
      var a_v = typeof a.v === "number", r = 30, C = 2*Math.PI*r, f = a.ob && a_v ? Math.min(a.v / a.ob, 1) : 0, ok = a.ob && a_v && a.v >= a.ob;
      return '<button type="button" class="cpA'+(ok ? " ok" : "")+'" data-src="montre" data-k="'+a.k+'">'+
        '<svg viewBox="0 0 76 76" aria-hidden="true"><circle class="fd" cx="38" cy="38" r="'+r+'"/>'+
        (a.ob && a_v ? '<circle class="pl" cx="38" cy="38" r="'+r+'" stroke-dasharray="'+(C*f).toFixed(1)+' '+C.toFixed(1)+'"/>' : "")+
        '<text x="38" y="'+(a.ob ? 36 : 42)+'" text-anchor="middle" class="pc">'+(a.ob && a_v ? Math.round(a.v / a.ob * 100) + " %" : "—")+'</text>'+
        (a.ob && a_v ? '<text x="38" y="50" text-anchor="middle" class="ck">'+(ok ? "atteint" : "")+'</text>' : "")+'</svg>'+
        '<span class="cpAl">'+a.l+'</span><span class="cpAv">'+(a_v ? a.t(a.v) : "—")+'</span></button>';
    }).join("") + '</div>';
  }

  /* ---------- Balance façon Renpho : une ligne par mesure, zones et analyse au toucher (Sami, 26/11) ----------
     Zones publiées, validées par Sami le 26/11 : IMC de l'OMS (18,5 / 25 / 30) ; masse grasse de Gallagher et al. 2000
     (Am J Clin Nutr 72:694), selon le sexe et l'âge (20-39, 40-59, 60-79). Poids : zones de l'IMC ramenées à la taille.
     Les autres mesures : pas de référence officielle commune, chiffre et courbe sans zone. */
  var ZC = ["#4D96FF", "#2FB36B", "#F29A2E", "#E5484D"];
  var GAL = {h:[[20,39,8,20,25],[40,59,11,22,28],[60,79,13,25,30]], f:[[20,39,21,33,39],[40,59,23,34,40],[60,79,24,36,42]]};
  var ANALYSE = {
    poids:"Le poids seul ne dit pas d'où viennent les kilos. Regarde-le avec la masse grasse et la masse musculaire.",
    imc:"Le poids divisé par la taille au carré. Repère de l'OMS. Il ne fait pas la différence entre le muscle et la graisse : un frère très musclé peut sortir en surpoids.",
    masseGrasse:"La part de graisse dans ton poids. La balance l'estime avec un faible courant électrique : ce que tu as bu change la mesure. Pèse-toi toujours dans les mêmes conditions, le matin à jeun.",
    masseMusculaire:"Le poids de tes muscles, estimé par la balance. Pendant une perte de poids, le but est de la garder.",
    eau:"La part d'eau dans ton corps. Elle bouge dans la journée avec ce que tu bois, manges et transpires. Environ 73 % de la masse maigre est de l'eau, la graisse en contient très peu : ta zone dépend donc de ta masse grasse. Quand tu perds de la graisse, ton pourcentage d'eau monte tout seul.",
    masseMaigre:"Tout ce qui n'est pas de la graisse : muscles, os, organes, eau. Ramenée à ta taille, elle donne l'indice de masse maigre. Plus le poids est haut, plus il monte : c'est normal.",
    os:"Le poids estimé de tes os. Il bouge très peu.",
    visceral:"La graisse autour des organes du ventre. La balance ne la voit pas directement : elle est estimée à partir de ton poids, ta taille et ton âge. Au-dessus de 10, elle est élevée. Compare-la à tes propres pesées.",
    proteines:"La part de protéines dans ton corps, estimée par la balance.",
    metabolisme:"Les calories que ton corps brûle au repos complet. Ce sont surtout tes muscles qui les brûlent, la graisse très peu. La barre compare ce que brûle ta masse maigre à ce qu'on attend pour ton poids : plus de muscle et moins de graisse, et ton métabolisme monte. Pour l'augmenter : de la musculation régulière pour gagner du muscle, assez de protéines pour le construire, et la perte de graisse.",
    ageMetabolique:"Ton corps comparé à ton âge, à partir de ton poids, ton IMC et ta masse grasse. C'est un repère de motivation, pas un âge biologique mesuré."
  };
  var SRC = {imc:"Zones : OMS.", masseGrasse:"Zones : Gallagher et al., 2000, selon le sexe et l'âge.", poids:"Zones : IMC de l'OMS ramené à ta taille."};
  var NOMS = ["Bas", "Normal", "Élevé", "Très élevé"];
  function zones(k, b){
    if (k === "imc") return [18.5, 25, 30];
    if (k === "poids" && b.imc && b.poids){ var t2 = b.poids / b.imc; return [18.5*t2, 25*t2, 30*t2].map(function(x){ return Math.round(x*10)/10; }); }
    if (k === "masseGrasse"){
      var g = genre(), a = age(b); if (!g || a == null || a < 20 || a > 79) return null;
      var r = GAL[g].filter(function(x){ return a >= x[0] && a <= x[1]; })[0]; return r ? [r[2], r[3], r[4]] : null;
    }
    return null;
  }

  /* ---------- Zones par rapport aux recommandations publiées (Sami, 26/11 : « une analyse pour chaque module ») ----------
     Seuils lus à la source (notes : research_notes/Références zones/references.md) :
     muscle en % du poids : Janssen, Heymsfield, Ross 2002 (J Am Geriatr Soc, doi 10.1046/j.1532-5415.2002.50216.x ; chiffres via Bijlsma 2013, PMC3636407) ;
     pas : Tudor-Locke & Bassett 2004 (Sports Med, doi 10.2165/00007256-200434010-00001) ; sommeil : Watson 2015 (AASM/SRS) et Hirshkowitz 2015 (NSF) ;
     activité : OMS 2020 (Bull, Br J Sports Med) ; FC au repos : AHA (60 à 100) et Zhang 2016 (CMAJ, risque au-dessus de 80) ;
     SpO2 : BTS 2017 (O'Driscoll, Thorax) ; VO2 max : registre FRIEND, Kaminsky 2015 (Mayo Clin Proc), quartiles par sexe et décennie.
     Pas de zone (aucune référence publiée lue) : eau, métabolisme, masse maigre, calories, distance, étages, VFC, respiration, température. */
  var R_ = "#E5484D", O_ = "#F29A2E", V_ = "#2FB36B", B_ = "#4D96FF";
  var FRIEND = {h:[[40.1,48.0,55.2],[35.9,42.4,49.2],[31.9,37.8,45.0],[27.1,32.6,39.7],[23.7,28.2,34.5],[20.4,24.4,30.4]],
                f:[[30.5,37.6,44.7],[25.3,30.2,36.1],[22.1,26.7,32.4],[19.9,23.4,27.6],[17.2,20.0,23.8],[15.6,18.3,20.8]]};
  var ANALYSE2 = {
    pas:"Le nombre de pas de la journée. Au-dessus de 7 500, tu sors de la sédentarité. 10 000 et plus, c'est une journée active.",
    sommeil:"Pour un adulte, au moins 7 heures par nuit. Moins, la récupération et la faim en souffrent.",
    minutesActives:"L'activité qui essouffle un peu, cumulée sur 7 jours. L'OMS recommande 150 à 300 minutes par semaine.",
    fcRepos:"Le cœur au repos. Plus il est bas, mieux il est entraîné, en général. Au-dessus de 80, le risque augmente.",
    spo2:"L'oxygène dans le sang. Au repos, il est normalement au-dessus de 95 %. Sous 94 %, parles-en à un médecin.",
    vo2max:"Ta capacité d'endurance, comparée aux personnes de ton âge et de ton sexe."
  };
  var SRC2 = {metabolisme:"Repères : Katch-McArdle (masse maigre) ; Schofield, OMS/FAO 1985 (poids, sexe, âge).", visceral:"Échelle : 1 à 9 normal, 10 à 14 élevé, 15 et plus très élevé.", eau:"Repères : Wang et al., 1999 et 2000 ; Ritz, 2000 (eau = 69 à 77 % de la masse maigre).", masseMaigre:"Repères : Kudsk et al., 2017 (percentiles d'adultes de poids normal).", masseMusculaire:"Seuils : Janssen et al., 2002.", pas:"Seuils : Tudor-Locke et Bassett, 2004.", sommeil:"Repère : AASM et SRS, 2015 ; NSF, 2015.",
    minutesActives:"Repère : OMS, 2020.", fcRepos:"Repères : AHA ; Zhang et al., 2016.", spo2:"Repères : BTS, 2017.", vo2max:"Repères : registre FRIEND, 2015."};
  function zonesX(k, v, b){
    var g = genre();
    if (k === "masseMusculaire"){ if (!b || !b.poids || !g) return null;
      return {v:v/b.poids*100, d:1, u:"% du poids", s:g === "f" ? [22,28] : [31,37], n:["Très bas","Bas","Normal"], c:[R_,O_,V_]}; }
    // indice de masse maigre (kg/m²) : Kudsk et al. 2017 (JPEN, doi 10.1177/0148607115592672), NHANES III, BIA 50 kHz, percentiles P10, P75, P95
    if (k === "masseMaigre"){ if (!b || !b.poids || !b.imc || !g) return null; var t2 = b.poids / b.imc;
      return {v:v/t2, d:1, u:"kg/m² (indice de masse maigre)", s:g === "f" ? [14.4,16.9,18.2] : [16.8,20.4,22.0], n:["Bas","Dans la moyenne","Élevé","Très élevé"], c:[O_,V_,B_,B_]}; }
    // eau : comparée à ce que permet la masse maigre (eau = 69 à 77 % de la masse maigre, moyenne 73 % : Wang 1999 ; Wang 2000 ; Ritz 2000)
    if (k === "eau"){ if (!b || !b.poids || !b.masseMaigre) return null; var fm = b.masseMaigre / b.poids * 100;
      return {v:v, d:1, u:"% du poids", s:[.69*fm, .71*fm, .75*fm, .77*fm].map(function(x){ return Math.round(x*10)/10; }), n:["Bas","Limite basse","Normal","Limite haute","Élevé"], c:[R_,O_,V_,O_,R_]}; }
    // métabolisme : ce que brûle la masse maigre (Katch-McArdle : 370 + 21,6 × masse maigre) rapporté à ce qu'on attend pour le poids,
    // le sexe et l'âge (équations de Schofield, OMS/FAO 1985) ; même principe que les balances, seuils 95-105 % (homme) et 90-110 % (femme).
    if (k === "metabolisme"){ var a3 = age(b); if (!b || !b.poids || !b.masseMaigre || a3 == null || !g) return null;
      var W = b.poids, att = g === "h" ? (a3 < 30 ? 15.3*W + 679 : a3 < 60 ? 11.6*W + 879 : 13.5*W + 487) : (a3 < 30 ? 14.7*W + 496 : a3 < 60 ? 8.7*W + 829 : 10.5*W + 596);
      var r = (370 + 21.6 * b.masseMaigre) / att * 100;
      return {v:r, d:0, u:"% de ce qu'on attend pour ton poids", s:g === "f" ? [90,110] : [95,105], n:["Bas","Normal","Élevé"], c:[O_,V_,B_]}; }
    if (k === "visceral") return {v:v, d:0, s:[10,15], n:["Normal","Élevé","Très élevé"], c:[V_,O_,R_]};
    if (k === "ageMetabolique"){ var a2 = age(b); if (a2 == null) return null; return {v:v, d:0, u:"ans (âge réel : "+a2+")", s:[a2+.5, a2+5.5], n:["Ton âge ou moins","Plus âgé","Bien plus âgé"], c:[V_,O_,R_]}; }
    if (k === "pas") return {v:v, d:0, s:[5000,7500,10000], n:["Sédentaire","Peu actif","Assez actif","Actif"], c:[R_,O_,B_,V_]};
    if (k === "sommeil") return {v:v/60, d:1, u:"h", s:[7,9], n:["Trop court","Recommandé","Long"], c:[R_,V_,O_]};
    if (k === "minutesActives"){ var sem = docs.slice(-7).reduce(function(a, x){ return a + (x.montre && typeof x.montre.minutesActives === "number" ? x.montre.minutesActives : 0); }, 0);
      return {v:sem, d:0, u:"min sur 7 jours", s:[150,300], n:["Insuffisant","Recommandé","Au-delà"], c:[O_,V_,B_]}; }
    if (k === "fcRepos") return {v:v, d:0, u:"bpm", s:[60,81,101], n:["Bas","Normal","Élevé","Très élevé"], c:[B_,V_,O_,R_]};
    if (k === "spo2") return {v:v, d:0, u:"%", s:[90,94,96], n:["Très bas","Bas","Limite","Normal"], c:[R_,O_,B_,V_]};
    if (k === "vo2max"){ var a = age(b); if (!g || a == null || a < 20 || a > 79) return null; var r = FRIEND[g][Math.floor((a-20)/10)];
      return {v:v, d:1, s:r, n:["Bas","Moyen","Bon","Excellent"], c:[R_,O_,B_,V_]}; }
    return null;
  }
  function barreX(Z){
    var z = Z.s, n = z.length, pas = (z[n-1]-z[0]) / Math.max(n-1, 1) || z[0]*.3, mn = Math.min(z[0] - pas*.8, Z.v), mx = Math.max(z[n-1] + pas*.8, Z.v);
    var seg = [mn].concat(z).concat([mx]), zi = 0; while (zi < n && Z.v >= z[zi]) zi++;
    var pos = Math.max(0, Math.min(1, (Z.v-mn)/(mx-mn)))*100, d = Z.d;
    return '<p class="cpZx">'+nb(Z.v, d)+(Z.u ? " "+Z.u : "")+' · <b style="color:'+Z.c[zi]+'">'+Z.n[zi]+'</b></p>'+
      '<div class="cpZn">' + z.map(function(x){ return '<span style="left:'+((x-mn)/(mx-mn)*100)+'%">'+nb(x, x % 1 === 0 ? 0 : d)+'</span>'; }).join("") + '</div>'+
      '<div class="cpZb">' + Z.n.map(function(x, i){ return '<i style="flex:'+(seg[i+1]-seg[i])+';background:'+Z.c[i]+'"></i>'; }).join("") + '<b style="left:'+pos+'%;border-color:'+Z.c[zi]+'"></b></div>'+
      '<div class="cpZl">' + Z.n.map(function(x, i){ return '<span style="flex:'+(seg[i+1]-seg[i])+(i === zi ? ';color:'+Z.c[i]+'" class="ici"' : '"')+'>'+x+'</span>'; }).join("") + '</div>';
  }
  function couleurX(k, v, b){ var Z = zonesX(k, v, b); if (!Z) return ""; var zi = 0; while (zi < Z.s.length && Z.v >= Z.s[zi]) zi++; return Z.c[zi]; }
  function detailMontre(){
    if (!choix || choix.src !== "montre") return "";
    var der = docs.filter(function(x){ return valeur(x.montre, choix.k) != null; }).pop(); if (!der) return "";
    var Z = zonesX(choix.k, valeur(der.montre, choix.k), (docs.filter(function(x){ return x.balance; }).pop() || {}).balance);
    var an = ANALYSE2[choix.k]; if (!Z && !an) return "";
    return '<div class="cpLd cpMd">' + (Z ? barreX(Z) : "") + (an ? '<p class="cpAn"><b>Analyse</b>'+an+(Z && SRC2[choix.k] ? ' <em>'+SRC2[choix.k]+'</em>' : "")+'</p>' : "") + '</div>';
  }

  /* ---------- Graisse viscérale et âge métabolique « comme les balances » (Sami, 26/11 : « je veux la même chose que les balances ») ----------
     Aucune formule scientifique publiée ne les calcule à partir de la seule balance ; les balances utilisent des formules de marque.
     On reprend ces formules de marque, reconstituées publiquement (réécrites ici, pas de code copié) :
     - graisse viscérale : formule des balances Xiaomi (projet bodymiscale, repris par openScale BodyMiScaleLib), indice de 1 à 50 ;
     - âge métabolique : formule des balances Etekcity (openScale EtekcityLib) : note de santé (poids, masse grasse, IMC) puis âge + 8 − ajustement.
     Sur la pesée de Sami du 26/11 : viscérale 16 (Fitdays : 16), âge métabolique 38 pour 31 ans (Fitdays : 36). */
  function visceralML(b, a, g){
    if (!b || !b.poids || !b.imc || a == null || !g) return null;
    var w = b.poids, h = Math.sqrt(b.poids / b.imc) * 100, v;
    if (g === "h") v = h < w * 1.6 + 63 ? a * 0.15 + (w * 305 / ((h * 0.0826 * h - h * 0.4) + 48) - 2.9) : a * 0.15 + (w * (h * -0.0015 + 0.765) - h * 0.143) - 5;
    else v = w <= h * 0.5 - 13 ? a * 0.07 + (w * (h * -0.0024 + 0.691) - h * 0.027) - 10.5 : a * 0.07 + ((w * 500) / ((h * 1.45 + h * 0.1158 * h) - 120) - 6);
    return Math.max(1, Math.min(50, Math.round(v)));
  }
  function ageMetaML(b, a, g){
    if (!b || !b.poids || !b.imc || typeof b.masseGrasse !== "number" || a == null || !g) return null;
    var w = b.poids, hm_ = Math.sqrt(b.poids / b.imc), bf = b.masseGrasse, imc = b.imc, H = g === "h";
    var res = (H ? .7 : .45) * ((H ? 100 : 137) * hm_ - (H ? 80 : 110)), ws;
    if (res <= w) ws = 1.3 * res < w ? 50 : Math.floor(100 - 50 * (w - res) / (.3 * res));
    else if (res * .7 < w) ws = Math.floor(100 - 50 * (res - w) / (.3 * res));
    else { ws = 0; for (var x = 0; x < 6; x++) if (res * x / 10 > w){ ws = x * 10; break; } }
    var c = H ? 16 : 26, fs = c < bf ? (bf >= 45 ? 50 : Math.floor(100 - 50 * (bf - c) / (45 - c))) : Math.floor(100 - 50 * (c - bf) / (c - 5));
    var is_ = imc >= 35 ? 50 : imc >= 22 ? Math.floor(100 - 3.85 * (imc - 22)) : imc >= 15 ? Math.floor(100 - 3.85 * (22 - imc)) : imc >= 10 ? 40 : imc >= 5 ? 30 : 20;
    var hs = Math.floor((ws + fs + is_) / 3), seuils = [50,60,65,68,70,73,75,80,85,88,90,93,95,97,98,99], adj = 0;
    while (adj < seuils.length && hs >= seuils[adj]) adj++;
    return Math.max(18, a + 8 - adj);
  }
  function enrichit(){
    var g = genre();
    docs.forEach(function(x){ if (!x.balance) return; var a = age(x.balance);
      if (typeof x.balance.visceral !== "number" || x.balance.__calc){ var v = visceralML(x.balance, a, g); if (v != null){ x.balance.visceral = v; x.balance.__calc = 1; } }
      if (typeof x.balance.ageMetabolique !== "number" || x.balance.__calc){ var m = ageMetaML(x.balance, a, g); if (m != null){ x.balance.ageMetabolique = m; x.balance.__calc = 1; } }
    });
  }
  function zoneDe(v, z){ for (var i = 0; i < 3; i++) if (v < z[i]) return i; return 3; }
  var ligneOuverte = null;
  function blocBalance(dd, info, seule){
    var b = dd.balance;
    var L = BALANCE.filter(function(f){ return !seule || f.k === seule; }).filter(function(f){ return typeof b[f.k] === "number"; }).map(function(f){
      var v = b[f.k], z = zones(f.k, b), zi = z ? zoneDe(v, z) : -1, ouv = ligneOuverte === f.k;
      var s = serie("balance", f.k), pr = s.length > 1 ? s[s.length-2] : null, ec = pr ? v - pr.v : null;
      var h = '<div class="cpLi'+(ouv ? " on" : "")+'"><button type="button" class="cpLb" data-li="'+f.k+'">'+
        '<span class="cpLn">'+f.l+'</span>'+(ec != null && Math.abs(ec) >= Math.pow(10, -f.d) ? '<span class="cpLe">'+(ec > 0 ? "+" : "")+nb(ec, f.d)+'</span>' : "")+
        '<span class="cpLv"'+(zi >= 0 ? ' style="color:'+ZC[zi]+'"' : "")+'>'+nb(v, f.d)+(f.u ? '<small>'+f.u+'</small>' : "")+'</span><span class="cpLc">›</span></button>';
      if (ouv){
        h += '<div class="cpLd">';
        if (z){
          var mn = z[0] - (z[1]-z[0])*.8, mx = z[2] + (z[2]-z[1])*1.1, pos = Math.max(0, Math.min(1, (v-mn)/(mx-mn)))*100;
          var seg = [mn].concat(z).concat([mx]);
          h += '<div class="cpZn">' + z.map(function(x, i){ return '<span style="left:'+((x-mn)/(mx-mn)*100)+'%">'+nb(x, f.d)+'</span>'; }).join("") + '</div>'+
            '<div class="cpZb">' + [0,1,2,3].map(function(i){ return '<i style="flex:'+(seg[i+1]-seg[i])+';background:'+ZC[i]+'"></i>'; }).join("") +
            '<b style="left:'+pos+'%;border-color:'+ZC[zi]+'"></b></div>'+
            '<div class="cpZl">' + [0,1,2,3].map(function(i){ return '<span'+(i === zi ? ' class="ici" style="color:'+ZC[i]+'"' : "")+' style="flex:'+(seg[i+1]-seg[i])+'">'+NOMS[i]+'</span>'; }).join("") + '</div>';
        } else if (zonesX(f.k, v, b)){
          h += barreX(zonesX(f.k, v, b));
        } else if (f.k === "masseGrasse"){
          h += '<p class="cpNs">Pour voir tes zones, il faut ton âge'+(genre() ? "" : " et savoir si tu es un frère ou une sœur (dans ton bilan)")+'.</p>'+
            (prof.naissance ? "" : '<label class="cpNa">Date de naissance <input type="date" id="cpNaiss" max="'+auj()+'"></label>');
        }
        h += '<p class="cpAn"><b>Analyse</b>'+ANALYSE[f.k]+(f.k === "masseMusculaire" ? " En pourcentage du poids, il baisse quand la graisse monte, même si le muscle ne bouge pas." : "")+(SRC[f.k] && z ? ' <em>'+SRC[f.k]+'</em>' : (SRC2[f.k] && zonesX(f.k, v, b) ? ' <em>'+SRC2[f.k]+'</em>' : ""))+'</p>';
        if (s.length > 1){ var sv = choix; choix = {src:"balance", k:f.k}; h += courbe(); choix = sv; }
        h += '</div>';
      }
      return h + '</div>';
    }).join("");
    if (seule) return '<div class="cpListe">'+L+'</div>';
    return '<div class="cpBloc"><div class="cpTete"><b>Balance</b><span>'+info+'</span></div><div class="cpListe">'+L+'</div></div>';
  }

  // Analyse du poids sous le grand poids du haut (Sami, 26/11 : « mets la partie analyse du poids au-dessus »)
  function analysePoids(dd){
    var b = dd.balance, f = BALANCE[0], v = b.poids, z = zones("poids", b); if (typeof v !== "number") return "";
    var h = '<div class="cpPz">';
    if (z){
      var zi = zoneDe(v, z), mn = z[0] - (z[1]-z[0])*.8, mx = z[2] + (z[2]-z[1])*1.1, pos = Math.max(0, Math.min(1, (v-mn)/(mx-mn)))*100, seg = [mn].concat(z).concat([mx]);
      h += '<div class="cpZn">' + z.map(function(x){ return '<span style="left:'+((x-mn)/(mx-mn)*100)+'%">'+nb(x, f.d)+'</span>'; }).join("") + '</div>'+
        '<div class="cpZb">' + [0,1,2,3].map(function(i){ return '<i style="flex:'+(seg[i+1]-seg[i])+';background:'+ZC[i]+'"></i>'; }).join("") + '<b style="left:'+pos+'%;border-color:'+ZC[zi]+'"></b></div>'+
        '<div class="cpZl">' + [0,1,2,3].map(function(i){ return '<span'+(i === zi ? ' class="ici" style="color:'+ZC[i]+'"' : "")+' style="flex:'+(seg[i+1]-seg[i])+'">'+NOMS[i]+'</span>'; }).join("") + '</div>';
    }
    return h + '<p class="cpAn"><b>Analyse</b>'+ANALYSE.poids+(z ? ' <em>'+SRC.poids+'</em>' : "")+'</p></div>';
  }

  function blocBalanceSil(dd, info){
    // le poids de la balance est fusionné avec le poids du haut de Mon corps (même chiffre, même courbe) : 3 et 3 autour du bonhomme (Sami, 26/11)
    var b = dd.balance, M = BALANCE.filter(function(f){ return f.k !== "poids" && typeof b[f.k] === "number"; });
    function tag(f){
      var v = b[f.k], z = zones(f.k, b), zi = z ? zoneDe(v, z) : -1, cx = zi >= 0 ? ZC[zi] : couleurX(f.k, v, b);
      var plus = "";
      if (f.k === "poids" && typeof b.imc === "number"){ var zI = zoneDe(b.imc, zones("imc", b)); plus = '<em class="cpMi">IMC <b style="color:'+ZC[zI]+'">'+nb(b.imc, 1)+'</b></em>'; }
      return '<button type="button" class="cpMt" data-li="'+f.k+'"'+(ligneOuverte === f.k ? ' aria-pressed="true"' : "")+'><span>'+f.l+'</span><b'+(cx ? ' style="color:'+cx+'"' : "")+'>'+nb(v, f.d)+(f.u ? '<small>'+f.u+'</small>' : "")+'</b>'+plus+'</button>';
    }
    var G = M.filter(function(f, i){ return i % 2 === 0; }), D = M.filter(function(f, i){ return i % 2 === 1; });
    var h = '<div class="cpBloc"><div class="cpTete"><b>Balance</b><span>'+info+'</span></div>';
    h += '<div class="cpMg'+(genre() === "f" ? " sans" : "")+'"><div class="cpMc">'+G.map(tag).join("")+'</div>'+(genre() === "f" ? "" : SIL)+'<div class="cpMc">'+D.map(tag).join("")+'</div></div>';
    if (ligneOuverte && typeof b[ligneOuverte] === "number") h += '<div class="cpSilD">'+blocBalance(dd, info, ligneOuverte)+(ligneOuverte === "poids" && typeof b.imc === "number" ? (function(){ var sv = ligneOuverte; ligneOuverte = "imc"; var x = blocBalance(dd, info, "imc"); ligneOuverte = sv; return x; })() : "")+'</div>';
    return h + '</div>';
  }

  /* ---------- Mensurations (données par la balance), sur la silhouette de Sami (Sami, 26/11 : « voir le corps comme ça c'est cool ») ----------
     Silhouette sans traits ni détails (règle de Sami pour les dessins d'êtres vivants). Pour une sœur : pas de silhouette, les mesures seules. Pas de saisie à la main (Sami, 26/11). */
  var MENS = [["tete","Tête"],["cou","Cou"],["epaules","Épaules"],["poitrine","Poitrine"],["taille","Taille"],["hanches","Hanches"],
              ["brasG","Bras G"],["brasD","Bras D"],["cuisseG","Cuisse G"],["cuisseD","Cuisse D"],["molletG","Mollet G"],["molletD","Mollet D"]];
  // silhouette dessinée par Sami (26/11 : « je t'ai fait une image, remplace »), fond blanc détouré, rien d'autre de changé
  // deux versions de Sami : noire en mode sombre, blanche en clair (26/11)
  var SIL = '<div class="cpSilB"><img class="cpSil sb" src="corps/silhouette.webp?v=1" alt="" aria-hidden="true"><img class="cpSil sn" src="corps/silhouette_noire.webp?v=1" alt="" aria-hidden="true"></div>';
  function blocMensu(){
    var ds = docs.filter(function(x){ return x.mensurations; }); if (!ds.length) return "";
    var der = ds[ds.length-1], av = ds.length > 1 ? ds[ds.length-2] : null, m = der.mensurations;
    function tag(c){
      var v = m[c[0]], p = av && av.mensurations[c[0]], ec = (typeof v === "number" && typeof p === "number") ? v - p : null;
      return '<button type="button" class="cpMt" data-mk="'+c[0]+'"'+(choix && choix.src === "mensu" && choix.k === c[0] ? ' aria-pressed="true"' : "")+'><span>'+c[1]+'</span><b>'+(typeof v === "number" ? nb(v, 1)+'<small>cm</small>' : "—")+'</b>'+
        (ec != null && Math.abs(ec) >= .1 ? '<em>'+(ec > 0 ? "+" : "")+nb(ec, 1)+'</em>' : "")+'</button>';
    }
    var G = MENS.filter(function(c, i){ return i % 2 === 0; }), D = MENS.filter(function(c, i){ return i % 2 === 1; });
    var h = '<div class="cpBloc"><div class="cpTete"><b>Mensurations</b><span>'+(der.mensurations.appareil ? der.mensurations.appareil + " · " : "")+'le '+jj(der.date)+'</span></div>';
    h += '<div class="cpMg'+(genre() === "f" ? " sans" : "")+'"><div class="cpMc">'+G.map(tag).join("")+'</div>'+(genre() === "f" ? "" : SIL)+'<div class="cpMc">'+D.map(tag).join("")+'</div></div>';
    if (typeof m.taille === "number" && typeof m.hanches === "number") h += '<p class="cpRt">Rapport taille / hanches : <b>'+nb(m.taille / m.hanches, 2)+'</b></p>';
    if (choix && choix.src === "mensu") h += courbe();
    return h + '</div>';
  }


  /* Fusion (Sami, 26/11 : « tu mets le poids et lorsqu'on ouvre tu vois le reste, tout ça s'appellerait Mon corps ») :
     la carte Le poids de l'index n'est ni déplacée ni réécrite ; on change son titre et on lui ajoute, en dessous,
     un bouton qui ouvre la montre, la balance et les mensurations. Si ce fichier échoue, Le poids reste tel quel. */
  /* Aperçu grisé quand rien n'est branché (Sami, 26/11) : exemple flouté et désaturé, on devine les couleurs, pas les chiffres. */
  var EXEMPLE = null;
  function exemple(){
    if (EXEMPLE) return EXEMPLE;
    var L = [], d0 = new Date(), p = 84;
    for (var i = 9; i >= 0; i--){
      var d = new Date(d0.getTime() - i*864e5), ds = d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
      var x = {type:"corps", date:ds, montre:{pas:7000+((i*1373)%5000), calories:2400+((i*97)%500), fcRepos:55+(i%5), minutesActives:25+((i*13)%50),
        sommeil:{total:400+((i*17)%60), profond:85, paradoxal:95, leger:200+((i*17)%60), eveil:20}}};
      if (i % 3 === 0){ p -= .3; x.balance = {poids:Math.round(p*10)/10, imc:Math.round(p/3.24*10)/10, masseGrasse:19-i*.1, masseMusculaire:64+i*.05, eau:56.2, masseMaigre:67, metabolisme:1850, visceral:8, ageMetabolique:29};
        x.mensurations = {tete:57, cou:40, epaules:122, poitrine:104, taille:87-i*.2, hanches:100, brasG:36, brasD:36.5, cuisseG:60, cuisseD:60.5, molletG:38.5, molletD:39}; }
      L.push(x);
    }
    return (EXEMPLE = L);
  }
  function apercu(quoi){
    var garde = {docs:docs, choix:choix, li:ligneOuverte, ouv:ouvert[quoi]}, h = "";
    docs = exemple(); choix = null; ouvert.montre = false;
    if (quoi === "balance"){
      ligneOuverte = null;
      var b = docs.filter(function(x){ return x.balance; }), bb = b[b.length-1];
      h = blocBalanceSil(bb, ""); // même présentation que la vraie : mesures autour du bonhomme (mensurations abandonnées, v0.185)
    } else {
      var m = docs[docs.length-1]; h = bloc("montre", MONTRE, "Activité", "", anneaux(m));
    }
    docs = garde.docs; choix = garde.choix; ligneOuverte = garde.li; ouvert[quoi] = garde.ouv;
    var msg = quoi === "balance" ? ["Connecte ta balance", "pour voir ta composition et tes zones."] : ["Connecte ta montre", "pour voir tes pas, ton sommeil, ton cœur et tes calories."];
    return '<div class="cpGris"><div class="cpGrisIn" aria-hidden="true" inert>'+h+'</div><div class="cpGrisMsg"><b>'+msg[0]+'</b><span>'+msg[1]+'</span></div></div>';
  }

  /* Bouton « Montre connectée » (Sami, 27/11 : « pour la montre on n'a pas de bouton pour la connecter »).
     Dans l'app installée : ouvre l'autorisation Health Connect (accroche window.__montreML.connecte, posée par l'app).
     Dans claude.ai : message d'attente, comme le bouton « Balance connectée » du bilan. */
  var msgMontre = "", msgBal = "";
  // Fenêtre guidée de connexion (Sami, 02/12 : « un truc pro ») : corps/connexion.js ; ici on enregistre ce qu'elle rapporte.
  function sauveJour(date, champ, valeur){
    var e = window.__etatML && window.__etatML(), uid = e && e.userId; if (!db || !uid) return Promise.resolve();
    var x = docs.filter(function(d){ return d.date === date; })[0] || {type:"corps", date:date}, n = JSON.parse(JSON.stringify(x));
    n[champ] = Object.assign({}, n[champ] || {}, valeur);
    if (n.balance){ delete n.balance.__calc; delete n.balance.visceral; delete n.balance.ageMetabolique; }
    return db.collection("data/users/" + uid).doc("corps-" + date).set(n);
  }
  function connecteMontre(){
    var C = window.__appareilsML; if (!C) return;
    C.montre().then(function(d){
      if (!d) return;
      var tache = (d.jours || []).map(function(j){
        var m = {}; if (j.pas != null) m.pas = j.pas; if (j.km != null) m.distance = j.km; if (j.kcal != null) m.calories = j.kcal;
        if (j.fcMoy != null) m.fcMoy = j.fcMoy; if (j.fcMin != null) m.fcRepos = j.fcMin; if (j.fcMax != null) m.fcMax = j.fcMax;
        if (j.seancesMin != null) m.minutesActives = j.seancesMin; if (j.sommeilMin) m.sommeil = {total:j.sommeilMin};
        return Object.keys(m).length ? sauveJour(j.date, "montre", m) : null;
      });
      var der = (d.jours || []).slice(-1)[0];
      if (der && (d.spo2 != null || d.vo2max != null)) tache.push(sauveJour(der.date, "montre", Object.assign({}, d.spo2 != null ? {spo2:d.spo2} : {}, d.vo2max != null ? {vo2max:d.vo2max} : {})));
      msgMontre = "Montre connectée."; return Promise.all(tache).then(lire);
    }).catch(function(){ msgMontre = "L'enregistrement n'a pas abouti. Réessaie."; rend(); });
  }
  function connecteBalance(quandPoids){
    var C = window.__appareilsML; if (!C) return;
    var g = genre(), profil = {cm: prof.taille || null, age: age(null), femme: g === "f"};
    C.balance(profil, function(champs){ sauveProfil(champs); }).then(function(r){
      if (!r) return;
      var c = r.compo, b = {poids: Math.round(r.kg*10)/10, imc: Math.round(r.kg / Math.pow((profil.cm || prof.taille) / 100, 2) * 10)/10};
      if (c){ b.masseGrasse = Math.round(c.gras*10)/10; b.masseMaigre = Math.round(c.maigre*10)/10; b.eau = Math.round(c.eau*10)/10;
        b.masseMusculaire = Math.round(c.muscle*10)/10; b.os = Math.round(c.os*10)/10; b.proteines = Math.round(c.proteines*10)/10; b.metabolisme = Math.round(c.bmr); }
      if (r.ohms) b.ohms = r.ohms;
      if (quandPoids) try{ quandPoids(b.poids); }catch(x){}
      msgBal = "Pesée enregistrée."; return sauveJour(auj(), "balance", b).then(lire);
    }).catch(function(){ msgBal = "L'enregistrement n'a pas abouti. Réessaie."; rend(); });
  }

  var plusOuvert = false;
  function rend(){
    try{ enrichit(); }catch(e){}
    var poids = document.getElementById("kpiPoids"), sec = poids && poids.closest("section");
    if (!sec) return;
    var mDocs = docs.filter(function(x){ return x.montre; }), bDocs = docs.filter(function(x){ return x.balance; }), nDocs = docs.filter(function(x){ return x.mensurations; });
    var c = document.getElementById("corpsPlus");
    if (!c){
      sec.classList.add("corpsC");
      var t = sec.querySelector(":scope > h2"); if (t) t.textContent = "Mon corps";
      c = document.createElement("div"); c.id = "corpsPlus"; sec.appendChild(c);
      c.addEventListener("change", function(ev){ if (ev.target.id === "cpNaiss" && ev.target.value) sauveProfil({naissance: ev.target.value}); });
      c.addEventListener("click", function(ev){
        if (ev.target.closest("[data-ouvre]")){ plusOuvert = !plusOuvert; rend(); return; }
        if (ev.target.closest("[data-montre]")){ connecteMontre(); return; }
        if (ev.target.closest("[data-balance]")){ connecteBalance(); return; }
        var li = ev.target.closest("[data-li]");
        if (li){ ligneOuverte = ligneOuverte === li.dataset.li ? null : li.dataset.li; rend(); return; }
        var mk = ev.target.closest("[data-mk]");
        if (mk){ choix = (choix && choix.src === "mensu" && choix.k === mk.dataset.mk) ? null : {src:"mensu", k:mk.dataset.mk}; rend(); return; }
        var an = ev.target.closest(".cpA");
        if (an){ choix = (choix && choix.src === "montre" && choix.k === an.dataset.k) ? null : {src:"montre", k:an.dataset.k}; rend(); return; }
        var p = ev.target.closest("[data-plus]");
        if (p){ ouvert[p.dataset.plus] = !ouvert[p.dataset.plus]; rend(); return; }
        var tu = ev.target.closest(".cpT"); if (!tu) return;
        choix = (choix && choix.src === tu.dataset.src && choix.k === tu.dataset.k) ? null : {src:tu.dataset.src, k:tu.dataset.k}; rend();
      });
    }
    var h = '<button type="button" class="cpOuvre" data-ouvre aria-expanded="'+plusOuvert+'"><span>'+(plusOuvert ? "Fermer" : "Voir mes mesures")+'</span><i>›</i></button>';
    if (plusOuvert){
      h += '<div class="cpPlusIn">';
      if (bDocs.length){
        var db_ = bDocs[bDocs.length-1], ap = db_.balance.appareil ? db_.balance.appareil + " · " : "";
        h += blocBalanceSil(db_, ap + "pesée du " + jj(db_.date));
      } else h += apercu("balance") + '<div class="cpMontreW"><button type="button" class="cpBalBt" data-balance>Connecter ma balance</button>'+(msgBal ? '<small class="cpBalMsg">'+msgBal+'</small>' : "")+'</div>';
      if (mDocs.length){
        var dm = mDocs[mDocs.length-1], app = dm.montre.appareil ? dm.montre.appareil + " · " : "";
        h += bloc("montre", MONTRE, "Activité", app + (dm.date === auj() ? "aujourd'hui" : "le " + jj(dm.date)), anneaux(dm));
      } else h += apercu("montre");
      h += '<div class="cpMontreW"><button type="button" class="cpBalBt" data-montre>Connecter ma montre</button>'+(msgMontre ? '<small class="cpBalMsg">'+msgMontre+'</small>' : "")+'</div>';
      h += '</div>';
    }
    c.innerHTML = h;
    // analyse du poids juste sous le grand poids, toujours visible
    var pz = document.getElementById("corpsPoidsZ");
    // sous la courbe du poids (Sami, 26/11 : « en bas du graphique, pas en haut »)
    var gr = document.getElementById("courbe");
    if (!pz){ pz = document.createElement("div"); pz.id = "corpsPoidsZ"; }
    var ancre = gr && sec.contains(gr) ? gr : poids;
    if (pz.previousElementSibling !== ancre) ancre.insertAdjacentElement("afterend", pz);
    pz.innerHTML = bDocs.length ? analysePoids(bDocs[bDocs.length-1]) : "";
  }

  function charge(liste){
    // copie : les documents lus dans la base peuvent être figés (on y ajoute la viscérale et l'âge calculés)
    docs = (liste || []).map(function(x){ try{ return JSON.parse(JSON.stringify(x)); }catch(e){ return x; } }).filter(function(x){ return x && x.type === "corps" && /^\d{4}-\d{2}-\d{2}$/.test(x.date || ""); })
      .sort(function(a, b){ return a.date < b.date ? -1 : 1; });
    // pesées de la balance envoyées à la courbe du poids de l'index (Sami, 26/11)
    window.__corpsPoidsML = docs.filter(function(x){ return x.balance && typeof x.balance.poids === "number"; }).map(function(x){ return {cle:x.date, p:x.balance.poids}; });
    if (window.__rendPoidsML) window.__rendPoidsML();
    rend();
  }
  function lire(){
    var e = window.__etatML && window.__etatML(), uid = e && e.userId;
    if (!db || !uid) return;
    db.collection("data/users/" + uid).get().then(function(snap){
      var L = (snap && snap.docs || []).filter(function(d){ return String(d.id).split("/").pop().indexOf("corps-") === 0; });
      L.forEach(function(d){ if (String(d.id).split("/").pop() === "corps-profil") prof = d.data() || {}; });
      charge(L.map(function(d){ return d.data(); }));
    }).catch(function(){});
  }

  /* ---------- Pour le Résumé ML (Sami, 26/11 : « que l'IA voie tout ça et en parle dans le résumé ») ----------
     Le bloc « MON CORPS » est ajouté au texte que l'IA lit déjà pour les pactes (window.__pacteTexteML), sans toucher à l'index. */
  function zoneTexte(k, v, b){
    var z = zones(k, b); if (z) return NOMS[zoneDe(v, z)];
    var Z = zonesX(k, v, b); if (!Z) return ""; var zi = 0; while (zi < Z.s.length && Z.v >= Z.s[zi]) zi++; return Z.n[zi];
  }
  function texteCorps(){
    try{ enrichit(); }catch(e){}
    var L = [], bd = docs.filter(function(x){ return x.balance; }), md = docs.filter(function(x){ return x.montre; });
    if (bd.length){
      var b = bd[bd.length-1].balance, av = bd.length > 1 ? bd[bd.length-2].balance : null;
      L.push("Balance, pesée du " + jj(bd[bd.length-1].date) + " :");
      BALANCE.forEach(function(f){ var v = b[f.k]; if (typeof v !== "number") return;
        var zt = zoneTexte(f.k, v, b), ec = av && typeof av[f.k] === "number" ? v - av[f.k] : null;
        L.push("- " + f.l + " : " + nb(v, f.d) + (f.u ? " " + f.u : "") + (zt ? " (" + zt + ")" : "") + (ec != null && Math.abs(ec) >= Math.pow(10, -f.d) ? ", " + (ec > 0 ? "+" : "") + nb(ec, f.d) + " depuis la pesée d'avant" : ""));
      });
      if (typeof b.masseMusculaire === "number" && typeof b.poids === "number") L.push("- Muscle en part du poids : " + nb(b.masseMusculaire / b.poids * 100, 1) + " % (" + zoneTexte("masseMusculaire", b.masseMusculaire, b) + ")");
    }
    var sept = md.slice(-7);
    if (sept.length){
      function moy(k){ var v = sept.map(function(x){ return valeur(x.montre, k); }).filter(function(v){ return v != null; }); return v.length ? {m:v.reduce(function(a, c){ return a + c; }, 0) / v.length, n:v.length} : null; }
      var bal = bd.length ? bd[bd.length-1].balance : null, A = [];
      var pas = moy("pas"); if (pas) A.push("- Pas : " + nb(pas.m, 0) + " par jour en moyenne (" + zoneTexte("pas", pas.m, bal) + ")");
      var so = moy("sommeil"); if (so) A.push("- Sommeil : " + hm(so.m) + " par nuit en moyenne (" + zoneTexte("sommeil", so.m, bal) + ")");
      var ma = zonesX("minutesActives", 0, bal); if (moy("minutesActives")) A.push("- Minutes actives : " + nb(ma.v, 0) + " sur 7 jours (" + zoneTexte("minutesActives", 0, bal) + ")");
      [["fcRepos","FC au repos","bpm"],["spo2","Oxygène (SpO2)","%"],["vo2max","VO2 max",""]].forEach(function(c){ var m = moy(c[0]); if (m){ var zt = zoneTexte(c[0], m.m, bal); A.push("- " + c[1] + " : " + nb(m.m, c[0] === "vo2max" ? 1 : 0) + (c[2] ? " " + c[2] : "") + (zt ? " (" + zt + ")" : "")); } });
      var ca = moy("calories"); if (ca) A.push("- Calories dépensées : " + nb(ca.m, 0) + " kcal par jour en moyenne");
      if (A.length){ L.push("Montre, " + (sept.length > 1 ? sept.length + " derniers jours mesurés :" : "dernier jour mesuré :")); L = L.concat(A); }
    }
    if (!L.length) return "";
    return "MON CORPS (mesures de la balance et de la montre de l'élève ; zones selon les repères publiés : OMS, Gallagher, Janssen, Tudor-Locke, AASM, BTS, FRIEND)\n" + L.join("\n") +
      "\nConsigne : en parler en une ou deux phrases dans le résumé, avec le chiffre qui compte le plus et sa zone. Rester factuel, sans diagnostic.";
  }
  function brancheIA(){
    var f = window.__pacteTexteML; if (f && f.__corps) return;
    var g = function(){ var a = ""; try{ a = f ? f() : ""; }catch(e){} var c = ""; try{ c = texteCorps(); }catch(e){} return [a, c].filter(Boolean).join("\n\n"); };
    g.__corps = 1; window.__pacteTexteML = g;
  }
  brancheIA(); var nbIA = 0, tIA = setInterval(function(){ brancheIA(); if (++nbIA > 30) clearInterval(tIA); }, 2000);
  window.__corpsTexteML = function(){ return texteCorps(); };

  /* ---------- Bilan du vendredi : bouton « Ma balance » à côté du poids (Sami, 27/11 : « elle écrit tout à ta place ») ----------
     Lecture directe en Bluetooth (protocole FFB0, A2 état 03 ou A3 = poids en grammes, 3 octets).
     claude.ai bloque le Bluetooth : ici le bouton prévient ; dans l'app installée, il remplit le poids. */
  function bilanBalance(){
    var inp = document.getElementById("poids"); if (!inp || document.getElementById("cpBalBt")) return;
    var lab = inp.closest("label") || inp, bt = document.createElement("button"), msg = document.createElement("small");
    bt.type = "button"; bt.id = "cpBalBt"; bt.className = "cpBalBt"; bt.textContent = "Balance connectée";
    msg.className = "cpBalMsg"; msg.hidden = true;
    var w = document.createElement("div"); w.className = "cpBalW"; lab.parentNode.insertBefore(w, lab); w.appendChild(lab); w.appendChild(bt);
    w.parentNode.insertBefore(msg, w.nextSibling);
    function dit(t){ msg.hidden = false; msg.textContent = t; }
    function ecrit(kg){ inp.value = (Math.round(kg*10)/10).toFixed(1); inp.dispatchEvent(new Event("input", {bubbles:true})); }
    bt.addEventListener("click", async function(){
      // même fenêtre guidée que « Connecter ma balance » (pont natif dans l'app, Web Bluetooth ailleurs)
      if (window.__appareilsML){ msg.hidden = true; connecteBalance(function(kg){ ecrit(kg); dit("Poids lu : " + nb(kg, 1) + " kg."); }); return; }
      if (!navigator.bluetooth){ dit("La balance se branchera dans l'app installée. Pour l'instant, écris ton poids."); return; }
      try{
        dit("Choisis ta balance, puis monte dessus pieds nus.");
        var dev = await navigator.bluetooth.requestDevice({filters:[{services:[0xffb0]}], optionalServices:[0xffb0]});
        var srv = await dev.gatt.connect(), svc = await srv.getPrimaryService(0xffb0), fini = false;
        function lit(e){
          var dv = e.target.value; if (fini || dv.byteLength < 9 || dv.getUint8(2) !== 0) return;
          var t = dv.getUint8(3), g = 0;
          if (t === 0xa2) g = (dv.getUint8(6) << 16) | (dv.getUint8(7) << 8) | dv.getUint8(8);
          if (t === 0xa3) g = (dv.getUint8(5) << 16) | (dv.getUint8(6) << 8) | dv.getUint8(7);
          if (!g) return; ecrit(g/1000);
          if (t === 0xa3 || (t === 0xa2 && dv.getUint8(4) === 3)){ fini = true; dit("Poids lu : " + nb(g/1000, 1) + " kg."); try{ dev.gatt.disconnect(); }catch(x){} }
          else dit("Pesée en cours…");
        }
        for (var u of [0xffb2, 0xffb3]){ try{ var c = await svc.getCharacteristic(u); c.addEventListener("characteristicvaluechanged", lit); await c.startNotifications(); }catch(x){} }
        dit("Monte sur ta balance.");
      }catch(e){
        if (e && e.name === "NotFoundError") dit("Aucune balance choisie.");
        else dit("La balance se branchera dans l'app installée. Pour l'instant, écris ton poids.");
      }
    });
  }
  bilanBalance(); var nbBB = 0, tBB = setInterval(function(){ bilanBalance(); if (++nbBB > 60) clearInterval(tBB); }, 1000);
  new MutationObserver(function(){ bilanBalance(); }).observe(document.body, {childList:true, subtree:true});

  // essais avec de fausses mesures (local seulement) : window.__corpsDemoML = [docs]
  window.__corpsChargeML = charge;
  if (window.__corpsDemoML){ prof = window.__corpsProfilDemoML || {}; setTimeout(function(){ charge(window.__corpsDemoML); }, 1500); return; }
  if (window.claude && claude.use) claude.use("db").then(function(d){ db = d; setTimeout(lire, 2500); }).catch(function(){});
})();
