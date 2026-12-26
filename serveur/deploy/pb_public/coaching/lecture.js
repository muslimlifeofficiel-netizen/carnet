/* Lecture du PDF de coaching par le code (Sami, 02/12/2026 : « automatiser pour que l'IA ait moins de travail »).
   Les coachings suivent toujours le même modèle (Canva) : présentation de l'élève, santé, sport, nutrition, recettes à la fin.
   Tout ce qui a un format fixe est lu ici, sans IA : chiffres, objectif, vision, bilans, emploi du temps, planning, séances,
   menu, jeûne, compléments, recettes. L'IA n'écrit plus que les phrases du résumé.
   Entrée : le texte extrait par l'app (« === PAGE n === », colonnes séparées par « | »).
   Sortie : { infos, textes } ou null si le PDF ne suit pas le modèle (l'app revient alors à la lecture par l'IA). */
(function (racine) {
  function colle(l) { // « T O N P R O B L È M E » : lettres espacées recollées
    var m = l.split(" ").filter(Boolean);
    return m.length >= 4 && m.filter(function (x) { return x.length <= 2; }).length / m.length > 0.8 ? m.join("") : l;
  }
  function net(l) { return colle(String(l || "").replace(/\s*\|\s*/g, " | ").replace(/\s+/g, " ").trim()); }
  function cle(l) { return net(l).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, ""); }
  function paire(l) { var i = l.indexOf(":"); return i < 1 ? null : [l.slice(0, i).replace(/\|/g, "").trim(), l.slice(i + 1).replace(/^\s*\|\s*/, "").trim()]; }
  function lignes(t) { return t.split("\n").map(net).filter(Boolean); }
  var JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
  var RECETTE = /(\d+)\s*PERS\.?\s*([\d\s.,]+)\s*K?CAL/i;

  function lire(texte) {
    var pages = String(texte || "").split(/\n=== PAGE (\d+) ===\n?/), P = [];
    for (var i = 1; i < pages.length; i += 2) P.push({ n: +pages[i], l: lignes(pages[i + 1] || "") });
    var infos = { chiffres: {}, objectif: null, vision: {}, a_savoir: null, bilans: [], emploi_du_temps: [],
      sante: { textes: [] }, sport: { planning: [], seances: [], textes: [] },
      nutrition: { calories: null, menu: [], jeune: null, textes: [], recettes: [] }, objectifs_quotidiens: null };
    var section = "debut", trouve = false, seanceNom = null;

    P.forEach(function (p) {
      var L = p.l; if (!L.length) return;
      var t0 = cle(L[0]), tout = L.map(cle).join(" ");
      // présentation de l'élève : les chiffres
      if (/poidsaucommencement/.test(tout)) {
        trouve = true;
        var C = { poidsaucommencement: "poids_depart", poidsactuelle: "poids_actuel", poidsactuel: "poids_actuel", poidsfinalsuggere: "poids_final_suggere",
          depensesenergetiquesjournalieres: "depense_journaliere", metabolismedebase: "metabolisme_base", posture: "posture", bodyfat: "body_fat",
          diaphragme: "diaphragme", morphologie: "morphologie", problemesdivers: "problemes" };
        L.forEach(function (l) { var pr = paire(l); if (pr && C[cle(pr[0])]) infos.chiffres[C[cle(pr[0])]] = pr[1]; });
        infos.eleve = L[0] !== "Qui suis-je ?" ? L[0] : null; return;
      }
      if (t0 === "asavoir") { infos.a_savoir = L.slice(1).filter(function (l) { return !/^TES PHOTOS/i.test(l); }).join(" "); return; }
      if (t0 === "lavision") {
        var g = "identite";
        L.slice(1).forEach(function (l) { var k = cle(l), pr = paire(l);
          if (!pr && /^(identite|sante|sport|nutrition)$/.test(k)) { g = k; return; }
          if (pr) (infos.vision[g] = infos.vision[g] || {})[pr[0]] = pr[1]; });
        return;
      }
      if (t0 === "lobjectif") {
        var ph = L[1] || "", po = L.filter(function (l) { return /^POIDS\s*:/i.test(l); })[0];
        infos.objectif = { phase: ph.replace(/\s*:\s*/, " : "), texte: L.slice(2).filter(function (l) { return l !== po; }).join(" "), poids: po ? paire(po)[1] : null };
        return;
      }
      if (/^bilans\d/.test(t0)) {
        var num = (t0.match(/^bilans(\d)(\d)/) || [])[1] ? t0.replace(/^bilans(\d)(\d).*/, "$1.$2") : "";
        var cur = null;
        L.forEach(function (l) { var m = l.match(/^SEMAINE\s*(\d+)\s*:?\s*\|?\s*(.*)$/i);
          if (m) { cur = { bilan: num, semaine: +m[1], poids: m[2].replace(/kg$/i, "").trim() || null, note: "" }; infos.bilans.push(cur); return; }
          if (cur && !/^TU RETROUVERAS|^CHAQUES? SEMAINES/i.test(l)) cur.note = (cur.note ? cur.note + " " : "") + l; });
        infos.bilans = infos.bilans.filter(function (b) { return !/^[?\/-]$/.test(b.poids || "") || (b.note && !/sera inscrit ici/i.test(b.note) && !/^[-\/]$/.test(b.note)); });
        infos.bilans.forEach(function (b) { if (/^[?\/-]$/.test(b.poids || "")) b.poids = null; if (/sera inscrit ici/i.test(b.note) || /^[-\/]$/.test(b.note)) b.note = ""; });
        return;
      }
      if (t0 === "emploidutemps") {
        L.forEach(function (l) { var c = l.split(" | "); if (c.length === 2) infos.emploi_du_temps.push({ moment: c[0], activite: c[1] }); });
        section = "sante"; return;
      }
      if (/^(debloque|deviens)/.test(t0) || /^promotion/.test(cle(L[1] || "")) || /deviens.*lexemple|partagetonevolution/.test(tout)) return; // pages de promotion
      // recettes : toujours à la fin
      var rl = L.findIndex ? L.findIndex(function (l) { return RECETTE.test(l); }) : -1;
      if (rl >= 0 && rl <= 3) {
        section = "recettes";
        var m = L[rl].match(RECETTE), corps = L.slice(rl + 1).join("\n");
        function champ(nom) { var r = corps.match(new RegExp(nom + "\\s*:\\s*([\\s\\S]*?)(?=\\n(?:Ingr[ée]dients|Pr[ée]paration|Variantes?)\\s*:|$)", "i")); return r ? r[1].replace(/\n/g, " ").trim() : null; }
        infos.nutrition.recettes.push({ nom: L.slice(0, rl).join(" ").replace(/- /g, "-"), portions: +m[1], calories: +m[2].replace(/[\s.,]/g, ""),
          duree: (corps.match(/\b\d\d:\d\d:\d\d\b/) || [null])[0], difficulte: (corps.match(/FACILE|MOYEN|DIFFICILE/i) || [null])[0],
          ingredients: champ("Ingr[ée]dients"), preparation: champ("Pr[ée]paration"), variantes: champ("Variantes?") });
        return;
      }
      if (t0 === "planning") {
        section = "sport";
        L.forEach(function (l) { var c = l.split(" | "); if (c.length === 2 && JOURS.indexOf(cle(c[0])) >= 0) infos.sport.planning.push({ jour: c[0], contenu: c[1] }); });
        infos.sport.textes.push({ titre: "Planning", texte: L.filter(function (l) { return l.indexOf(" | ") < 0; }).slice(1).join(" ") });
        return;
      }
      if (t0 === "programme") { section = "sport"; seanceNom = L.length > 3 ? null : null;
        infos.sport.textes.push({ titre: "Programme", texte: L.slice(1).join(" ") }); return; }
      if (t0 === "menu") {
        section = "nutrition";
        var rep = null;
        L.slice(1).forEach(function (l) { var c = l.split(" | ");
          if (/kcal/i.test(l) && c.length === 1 && !infos.nutrition.calories) { infos.nutrition.calories = l; return; }
          if (c.length === 2) { rep = { repas: c[0], contenu: c[1] }; infos.nutrition.menu.push(rep); }
          else if (rep) rep.contenu += " " + l;
          else infos.nutrition.textes.push({ titre: "Menu", texte: l }); });
        return;
      }
      // page qui porte le nom d'une séance du planning : gardée ligne par ligne, même sans « 3x12 » (26/12 : la page MMA n'était pas reconnue)
      if (section === "sport" && t0 && infos.sport.planning.some(function (j) { return String(j.contenu).split("/").some(function (n) { return cle(n) === t0; }); })) {
        infos.sport.seances.push({ nom: L[0], exercices: L.slice(1) });
        infos.sport.textes.push({ titre: L[0], texte: L.slice(1).join(" ") }); return;
      }
      if (section === "sport") { // une page de séance : un titre puis des exercices
        var ex = L.slice(1).filter(function (l) { return /\d\s*x\s*\d|\d+\s*(min|sec|reps?)\b|\d{2,}\s*$/i.test(l) || /\d$/.test(l); });
        if (ex.length >= 3) { infos.sport.seances.push({ nom: L[0], exercices: L.slice(1) }); return; }
      }
      if (t0 === "lejeune" || t0 === "lejeune") {
        infos.nutrition.jeune = L.slice(1).join("\n"); return;
      }
      // le reste : textes du coach, rangés dans la partie en cours
      var bloc = { titre: L[0], texte: L.slice(1).join(" ") };
      var liste = section === "sport" ? infos.sport.textes : section === "sante" ? infos.sante.textes : infos.nutrition.textes;
      if (/^\d+\.\s/.test(L[0]) && liste.length) { liste[liste.length - 1].texte += " " + L.join(" "); return; } // suite de la page d'avant
      if (section === "nutrition" || section === "recettes") infos.nutrition.textes.push(bloc);
      else if (section === "sport") infos.sport.textes.push(bloc);
      else if (section === "sante") infos.sante.textes.push(bloc);
    });
    if (!trouve) return null;
    return infos;
  }

  // Ce que l'IA lit pour écrire le résumé : court, sans recettes ni bilans.
  function pourResume(I) {
    var o = [];
    o.push("CHIFFRES : " + Object.keys(I.chiffres).map(function (k) { return k + " " + I.chiffres[k]; }).join(" ; "));
    if (I.objectif) o.push("OBJECTIF : " + I.objectif.phase + ". " + I.objectif.texte + (I.objectif.poids ? " Poids visé : " + I.objectif.poids + "." : ""));
    if (I.a_savoir) o.push("À SAVOIR (lettres recollées) : " + I.a_savoir);
    Object.keys(I.vision).forEach(function (g) { o.push("VISION " + g.toUpperCase() + " : " + Object.keys(I.vision[g]).map(function (k) { return k + " : " + I.vision[g][k]; }).join(" ; ")); });
    if (I.emploi_du_temps.length) o.push("EMPLOI DU TEMPS : " + I.emploi_du_temps.map(function (x) { return x.moment + " " + x.activite; }).join(" ; "));
    I.sante.textes.forEach(function (t) { o.push("SANTÉ, " + t.titre + " : " + t.texte); });
    if (I.sport.planning.length) o.push("PLANNING : " + I.sport.planning.map(function (x) { return x.jour + " " + x.contenu; }).join(" ; "));
    I.sport.textes.forEach(function (t) { o.push("SPORT, " + t.titre + " : " + t.texte); });
    I.sport.seances.forEach(function (s) { o.push("SÉANCE " + s.nom + " : " + s.exercices.join(" ; ")); });
    if (I.nutrition.calories) o.push("CALORIES : " + I.nutrition.calories);
    if (I.nutrition.menu.length) o.push("MENU : " + I.nutrition.menu.map(function (x) { return x.repas + " " + x.contenu; }).join(" ; "));
    if (I.nutrition.jeune) o.push("JEÛNE : " + I.nutrition.jeune.replace(/\n/g, " "));
    I.nutrition.textes.forEach(function (t) { o.push("NUTRITION, " + t.titre + " : " + t.texte); });
    return o.join("\n");
  }

  var api = { lire: lire, pourResume: pourResume };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else racine.__lectureCoachingML = api;
})(typeof window !== "undefined" ? window : this);
