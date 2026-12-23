/* Compteur de calories (Sami, 03/12 : « open nutri tracker », « on va tout prendre pour l'adapter », « ouvre l'app et fais mieux »).
   Écrans et fonctions repris d'OpenNutriTracker (GPL-3.0) par lecture de l'app et de ses écrans, sans copier son code :
   anneau des kcal restantes avec mangées et brûlées, macros, nutriments du jour, eau, repas avec macros, reprendre un repas,
   recherche, récents, ajout rapide, code-barres, fiche d'un aliment, historique (série, courbe, moyennes, calendrier).
   Adapté au Carnet : objectif, menu et recettes du coaching ; jour de jeûne mis par l'élève (Sahour, Ftor, Collation) ; calories brûlées de la montre (corps-AAAA-MM-JJ).
   Univers rouge de l'axe nutrition (Sami : « tu as gardé l'univers rouge, c'est cool »).
   Aliments : table Ciqual 2025 de l'Anses (calories/ciqual.json, sans porc ni alcool) et Open Food Facts (produits du commerce).
   Données : data/users/<id>/repas-AAAA-MM-JJ {type:"repas", date, items:[…], eau} et calprefs {type:"calprefs", recents:[…]}. */
(function () {
  var REPAS = [
    { k: "petit", nom: "Petit-déjeuner", jeune: "Sahour", ic: '<path d="M4 11h13v3a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6Z"/><path d="M17 12h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 4c0 1.5 1 1.5 1 3M12 4c0 1.5 1 1.5 1 3"/>', coach: /^petit/i },
    { k: "dejeuner", nom: "Déjeuner", jeune: "Ftor", ic: '<circle cx="12" cy="13" r="7"/><circle cx="12" cy="13" r="3.5"/><path d="M3 4v5M21 4v16"/>', coach: /^d[ée]jeun/i },
    { k: "collation", nom: "Collation", jeune: "Collation", ic: '<path d="M12 7c-4 0-6 3-6 7s3 7 6 7 6-3 6-7-2-7-6-7Z"/><path d="M12 7c0-2 1-3.5 3-4"/>', coach: /^collation|^go[uû]ter/i },
    { k: "diner", nom: "Dîner", jeune: null, ic: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>', coach: /^d[îi]ner/i }
  ];
  var MAC = [{ k: "g", nom: "Glucides", c: "#E3A857", f: 4 }, { k: "l", nom: "Lipides", c: "#E07B87", f: 9 }, { k: "p", nom: "Protéines", c: "#B8434F", f: 4 }];
  var FEU = '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.3 2.4-5.4 3.6-8.3.5 1.6 1.4 2.6 2.4 3.1.2-2.9 1.6-5.2 3.6-6.6-.4 3 1.4 4.5 2.4 6.7.6 1.3.9 2.6.9 3.8C18.4 18.4 15.9 21 12 21Z"/>';

  var db = null, uid = null, base = null, jour = cle(new Date()), doc = null, corps = null, prefs = { type: "calprefs", recents: [] }, vue = null, onglet = "jour", periode = 7, moisVu = null, tous = null, nutOuvert = false;

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function cle(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function dateDe(k) { var p = k.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function decale(k, n) { var d = dateDe(k); d.setDate(d.getDate() + n); return cle(d); }
  function nb(v, d) { return v == null || isNaN(v) ? "–" : Number(v).toFixed(d || 0).replace(".", ",").replace(/^(-?\d+)(\d{3})/, "$1 $2"); }
  function sansAccent(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/œ/g, "oe"); }
  function coll() { return db.collection("data/users/" + uid); }
  function svg(p, w) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 1.7) + '" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; }
  function r1(v) { return v == null ? null : Math.round(v * 10) / 10; }

  // ───── coaching : objectif, menu, jeûne, recettes (dernier coaching déposé) ─────
  function coaching() {
    var L = (window.__coachingsML || []).slice().sort(function (a, b) { return (parseFloat(b.version) || 0) - (parseFloat(a.version) || 0); });
    var c = L[0], n = c && ((c.infos && c.infos.nutrition) || (c.resume && c.resume.nutrition)) || {};
    var obj = null, m = /(\d[\d\s.]*)\s*k?cal/i.exec(String(n.calories || ""));
    if (m) obj = parseInt(m[1].replace(/[\s.]/g, ""), 10) || null;
    return { version: c ? c.version : null, objectif: obj, texte: n.calories || null, menu: n.menu || [], recettes: (c && c.infos && c.infos.nutrition && c.infos.nutrition.recettes) || [] };
  }
  // jour de jeûne : c'est l'élève qui le met (Sami, 03/12), pas le coaching
  function jeune(k) { return !!(doc && doc.date === k && doc.jeune); }

  // ───── données ─────
  function connecte() {
    if (db && uid) return Promise.resolve();
    var e = window.__etatML ? window.__etatML() : null;
    if (!window.claude || !claude.use || !e || !e.userId) return Promise.reject(new Error("Connecte-toi pour garder tes repas."));
    uid = e.userId;
    return claude.use("db").then(function (d) { db = d; if (!db) throw new Error("Carnet non connecté."); });
  }
  // copie : la base renvoie des données gelées (runtime.js), on ne pourrait pas y ajouter un aliment
  function copie(o) { return o == null ? null : JSON.parse(JSON.stringify(o)); }
  function lireDoc(id) { return coll().doc(id).get().then(function (s) { return s && s.exists ? copie(s.data()) : null; }).catch(function () { return null; }); }
  function chargeJour(k) {
    jour = k;
    return connecte().then(function () { return Promise.all([lireDoc("repas-" + k), prefs.charge ? prefs : lireDoc("calprefs"), lireDoc("corps-" + k)]); })
      .then(function (r) { if (jour !== k) return;
        if (doc && doc.date === k && doc.maj && !(r[0] && r[0].maj && r[0].maj >= doc.maj)) { corps = r[2]; prefs.charge = true; return; } // ajout local plus récent : on le garde
        doc = r[0] || { type: "repas", date: k, items: [] }; if (!doc.items) doc.items = []; corps = r[2];
        if (r[1] && !prefs.charge) { prefs = r[1]; prefs.recents = prefs.recents || []; } prefs.charge = true; });
  }
  function garde() {
    doc.maj = new Date().toISOString();
    var d = JSON.parse(JSON.stringify(doc)), p = JSON.parse(JSON.stringify(prefs)); delete p.charge;
    if (tous) tous[d.date] = d;
    try { if (window.__journeeML) window.__journeeML.repas(d.date, !!d.valide); } catch (e) {} // sport + nutrition le même jour = +100 points
    majTuile();
    return connecte().then(function () { return Promise.all([coll().doc("repas-" + d.date).set(d), coll().doc("calprefs").set(p)]); })
      .catch(function () { dire("L'enregistrement n'a pas abouti. Réessaie."); });
  }
  function chargeTous() {
    return connecte().then(function () { return coll().get(); }).then(function (snap) {
      var arr = (snap && snap.docs) ? snap.docs : (Array.isArray(snap) ? snap : []); tous = {};
      arr.forEach(function (x) { var d = copie(x.data ? x.data() : x); if (d && d.type === "repas" && d.date) tous[d.date] = d; });
      if (doc) tous[doc.date] = doc; return tous;
    });
  }
  function chargeBase() {
    if (base) return Promise.resolve(base);
    return fetch("calories/ciqual.json?v=3").then(function (r) { return r.json(); }).then(function (j) {
      base = j.aliments.map(function (a) { return { src: "ciqual", ref: a[0], nom: a[1], k: a[2], p: a[3], g: a[4], l: a[5], f: a[6], su: a[7], se: a[8], ags: a[9], po: a[11] || null, us: a[0] >= 900000, cle: sansAccent(a[1]) }; });
      return base;
    });
  }
  // recherche dans la table : tous les mots, pluriel compris (« dattes » trouve « Datte »), le cuit avant le cru
  function mots(v) { return sansAccent(v).split(/[\s,'-]+/).filter(function (w) { return w.length > 1 && !/^(de|du|des|la|le|les|au|aux|et|a|en|avec)$/.test(w); }).map(function (w) { return w.length > 3 ? w.replace(/(s|x)$/, "") : w; }); }
  function cherche(B, m, n) {
    return B.filter(function (a) { return m.every(function (w) { return a.cle.indexOf(w) >= 0; }); })
      .sort(function (a, b) { return (a.cle.indexOf(m[0]) === 0 ? 0 : 1) - (b.cle.indexOf(m[0]) === 0 ? 0 : 1) || (/\bcru/.test(a.cle) ? 1 : 0) - (/\bcru/.test(b.cle) ? 1 : 0) || a.nom.length - b.nom.length; }).slice(0, n);
  }
  function totaux(items) {
    var t = { k: 0, p: 0, g: 0, l: 0, f: 0, su: 0, se: 0, ags: 0, inc: 0 };
    (items || []).forEach(function (i) { t.k += i.kcal || 0; ["p", "g", "l", "f", "su", "se", "ags"].forEach(function (x) { t[x] += i[x] || 0; }); if (i.p == null) t.inc++; });
    return t;
  }

  // ───── Open Food Facts (produits du commerce) ─────
  function offProduit(p) {
    var n = p.nutriments || {}, k = n["energy-kcal_100g"];
    if (k == null && n["energy_100g"] != null) k = n["energy_100g"] / 4.184;
    if (k == null) return null;
    var nom = p.product_name_fr || p.product_name || p.generic_name_fr || "Produit sans nom";
    return { src: "off", ref: p.code || p._id, nom: nom + (p.brands ? " · " + String(p.brands).split(",")[0] : ""), k: Math.round(k), p: +n.proteins_100g || 0, g: +n.carbohydrates_100g || 0, l: +n.fat_100g || 0,
      f: +n.fiber_100g || 0, su: +n.sugars_100g || 0, se: +n.salt_100g || 0, ags: +n["saturated-fat_100g"] || 0,
      portion: parseFloat(p.serving_quantity) || null, image: p.image_small_url || p.image_front_small_url || null };
  }
  var CHAMPS = "code,product_name,product_name_fr,generic_name_fr,brands,nutriments,serving_quantity,ingredients_text,ingredients_text_fr,image_small_url,image_front_small_url";
  function offCodeBarres(code) {
    return fetch("https://world.openfoodfacts.org/api/v2/product/" + encodeURIComponent(code) + ".json?fields=" + CHAMPS)
      .then(function (r) { return r.json(); }).then(function (j) { return j && j.product ? offProduit(j.product) : null; });
  }
  function offCherche(q) {
    return fetch("https://search.openfoodfacts.org/search?q=" + encodeURIComponent(q) + "&langs=fr&page_size=20&fields=" + CHAMPS)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { return (j.hits || []).map(offProduit).filter(Boolean); })
      .catch(function () {
        return fetch("https://world.openfoodfacts.org/cgi/search.pl?search_terms=" + encodeURIComponent(q) + "&search_simple=1&json=1&page_size=20&lc=fr&fields=" + CHAMPS)
          .then(function (r) { return r.json(); }).then(function (j) { return (j.products || []).map(offProduit).filter(Boolean); });
      });
  }

  // ───── affichage ─────
  var toast = null, tToast = null;
  function dire(t) { if (!toast) { toast = document.createElement("div"); toast.className = "kcToast"; document.body.appendChild(toast); } toast.textContent = t; toast.classList.add("on"); clearTimeout(tToast); tToast = setTimeout(function () { toast.classList.remove("on"); }, 2600); }
  function titreJour(k) {
    var a = cle(new Date());
    if (k === a) return "Aujourd'hui"; if (k === decale(a, -1)) return "Hier";
    return dateDe(k).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  }
  function anneau(mange, obj, taille) {
    var R = 54, C = 2 * Math.PI * R, pc = obj ? Math.min(mange / obj, 1) : 0, trop = obj && mange > obj;
    return '<svg viewBox="0 0 128 128" class="kcAn' + (trop ? " trop" : "") + '" style="width:' + taille + 'px;height:' + taille + 'px"><circle cx="64" cy="64" r="' + R + '" class="f"/>' +
      '<circle cx="64" cy="64" r="' + R + '" class="v" stroke-dasharray="' + C + '" stroke-dashoffset="' + (C * (1 - pc)) + '" transform="rotate(-90 64 64)"/></svg>';
  }
  function vignette(i) { return i.image ? '<span class="kcVi"><img src="' + esc(i.image) + '" alt="" loading="lazy"></span>' : '<span class="kcVi">' + esc(String(i.nom || "?").charAt(0).toUpperCase()) + '</span>'; }

  function rend() {
    if (!vue) return;
    [].forEach.call(vue.querySelectorAll(".kcTab button"), function (b) { b.classList.toggle("on", b.dataset.t === onglet); });
    var c = vue.querySelector(".kcC");
    if (onglet === "histo") { rendHisto(c); return; }
    if (!doc) { c.innerHTML = '<p class="kcVide">Chargement…</p>'; return; }
    var co = coaching(), t = totaux(doc.items), obj = co.objectif, rest = obj ? obj - Math.round(t.k) : null, fj = jeune(jour);
    var brule = corps && corps.montre && corps.montre.calories ? Math.round(corps.montre.calories) : null, eau = doc.eau || 0;
    var h = '<div class="kcDate"><button type="button" data-j="-1" aria-label="Jour précédent">‹</button><b>' + esc(titreJour(jour)) + '</b><button type="button" data-j="1" aria-label="Jour suivant"' + (jour >= cle(new Date()) ? " disabled" : "") + '>›</button></div>';
    h += '<div class="kcPuces"><button type="button" class="kcPuce eau" data-eau>' + svg('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z"/>') + '<b>' + nb(eau / 1000, eau % 1000 ? 2 : 0) + ' L d\'eau</b><span class="pl">+250 ml</span></button>' +
      '<button type="button" class="kcPuce jeune' + (fj ? " on" : "") + '" data-jeune aria-pressed="' + fj + '">' + svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>') + '<b>' + (fj ? "Jour de jeûne" : "Je jeûne") + '</b></button></div>';
    h += '<section class="kcCarte kcTete"><div class="kcHaut">' +
      '<div class="kcCol"><span class="ico">' + svg('<path d="M12 5v14M6 13l6 6 6-6"/>', 2) + '</span><b>' + nb(t.k) + '</b><span>mangées</span></div>' +
      '<div class="kcAnW">' + anneau(t.k, obj, 160) + '<div class="kcAnT">' + (obj ? '<b>' + nb(Math.abs(rest)) + '</b><span>' + (rest >= 0 ? "kcal restantes" : "kcal en trop") + '</span>' : '<b>' + nb(t.k) + '</b><span>kcal</span>') + '</div></div>' +
      '<div class="kcCol"><span class="ico feu">' + svg(FEU) + '</span><b>' + (brule != null ? nb(brule) : "–") + '</b><span>brûlées' + (brule == null ? "<br>(montre)" : "") + '</span></div></div>' +
      '<p class="kcObj">' + (obj ? 'Objectif ' + nb(obj) + ' kcal · coaching ' + esc(co.version || "") : 'Ton objectif s\'affichera dès que ton coaching sera déposé.') + '</p></section>';
    var kmac = MAC.reduce(function (s, m) { return s + t[m.k] * m.f; }, 0) || 1;
    h += '<div class="kcMacs">' + MAC.map(function (m) { var pc = Math.round(t[m.k] * m.f / kmac * 100);
      return '<div class="kcCarte kcMa"><span class="n"><i style="background:' + m.c + '"></i>' + m.nom + '</span><b>' + nb(t[m.k]) + ' g</b><span class="pc"><em style="width:' + pc + '%;background:' + m.c + '"></em></span><small>' + (t.k && t.inc < doc.items.length ? pc + " % des kcal" : "–") + '</small></div>'; }).join("") + '</div>';
    if (t.inc) h += '<p class="kcNote">' + t.inc + ' élément' + (t.inc > 1 ? "s" : "") + ' sans macros (recette du coaching ou ajout rapide) : ' + (t.inc > 1 ? "ils comptent" : "il compte") + ' dans les kcal seulement.</p>';
    h += '<section class="kcCarte kcNut' + (nutOuvert ? " ouv" : "") + '"><button type="button" class="kcNh" data-nut><b>Nutriments du jour</b><span>' + svg('<path d="m6 9 6 6 6-6"/>', 2) + '</span></button><div class="kcNc">' +
      [["Fibres", t.f, 30, "repère : 30 g par jour (Anses)", true], ["Sel", t.se, 5, "limite : 5 g par jour (OMS)", false], ["Sucres", t.su, null, "", false], ["Graisses saturées", t.ags, null, "", false]].map(function (n) {
        var pc = n[2] ? Math.min(100, Math.round(n[1] / n[2] * 100)) : 0, mau = n[2] && !n[4] && n[1] > n[2];
        return '<div class="kcNl"><span>' + n[0] + '</span><b' + (mau ? ' class="ko"' : "") + '>' + nb(n[1], 1) + (n[2] ? " / " + n[2] : "") + ' g</b>' + (n[2] ? '<i><em class="' + (n[4] ? "bon" : mau ? "mau" : "") + '" style="width:' + pc + '%"></em></i><small>' + n[3] + '</small>' : "") + '</div>'; }).join("") +
      '</div></section>';
    REPAS.forEach(function (r) {
      var its = doc.items.filter(function (i) { return i.repas === r.k; }), tr = totaux(its);
      if (fj && !r.jeune && !its.length) return;
      var cm = !fj && (co.menu || []).filter(function (m) { return r.coach.test(String(m.repas || "").trim()); })[0];
      h += '<section class="kcCarte kcRepas"><div class="kcRh"><span class="ic">' + svg(r.ic) + '</span><span class="tt"><b>' + (fj && r.jeune ? r.jeune : r.nom) + '</b>' +
        (its.length ? '<small>' + nb(tr.k) + ' kcal · G ' + nb(tr.g) + ' · L ' + nb(tr.l) + ' · P ' + nb(tr.p) + '</small>' : '<small>Rien noté</small>') + '</span>' +
        '<button type="button" class="kcMenu" data-m="' + r.k + '" aria-label="Options">' + svg('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>', 2.4) + '</button>' +
        '<button type="button" class="kcPlus" data-r="' + r.k + '" aria-label="Ajouter">' + svg('<path d="M12 5v14M5 12h14"/>', 2.2) + '</button></div>' +
        (cm ? '<p class="kcCoach"><span>Ton coaching</span>' + esc(cm.contenu) + '</p>' : "") +
        its.map(function (i) { return '<div class="kcLigne"><button type="button" class="kcIt" data-id="' + esc(i.id) + '">' + vignette(i) + '<span class="tx"><b>' + esc(i.nom) + '</b><small>' + esc(qteTexte(i)) + '</small></span><span class="k">' + nb(i.kcal) + '<small> kcal</small></span></button><button type="button" class="kcDel" data-del="' + esc(i.id) + '" aria-label="Retirer ' + esc(i.nom) + '">×</button></div>'; }).join("") + '</section>';
    });
    // L'élève dit lui-même que tous ses repas sont faits (Sami, 23/12) : leur nombre change selon les gens, rien n'est imposé, ni noté ni compté.
    h += '<button type="button" class="kcValide' + (doc.valide ? " on" : "") + '" data-valide aria-pressed="' + !!doc.valide + '">' + (doc.valide ? svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 2.4) + 'Tous mes repas sont validés' : 'Valider tous mes repas') + '</button>';
    h += '<p class="kcLeg">Aliments : table Ciqual de l\'Anses (2020) et Open Food Facts. Valeurs indicatives.</p>';
    c.innerHTML = h;
  }
  function qteTexte(i) {
    if (i.unite === "portion") return nb(i.qte, i.qte % 1 ? 1 : 0) + " portion" + (i.qte > 1 ? "s" : "");
    if (i.unite === "kcal") return "Ajout rapide";
    if (i.unite === "pu" && i.pu) return nb(i.qte, i.qte % 1 ? 1 : 0) + " " + (i.qte > 1 ? i.pu[1] : i.pu[0]);
    return nb(i.qte) + " g";
  }

  // ───── historique : série, courbe, moyennes, calendrier (écrans Tendances et Journal d'OpenNutriTracker) ─────
  function rendHisto(c) {
    if (!tous) { c.innerHTML = '<p class="kcVide">Chargement…</p>'; chargeTous().then(rend).catch(function (e) { c.innerHTML = '<p class="kcVide">' + esc(e.message) + '</p>'; }); return; }
    var obj = coaching().objectif, auj = cle(new Date());
    function k(d) { var x = tous[d]; return x && x.items && x.items.length ? totaux(x.items) : null; }
    var serie = 0, d = auj; if (!k(d)) d = decale(d, -1); while (k(d)) { serie++; d = decale(d, -1); }
    var cles = Object.keys(tous).filter(function (x) { return k(x); }).sort(), best = 0, cur = 0, prev = null;
    cles.forEach(function (x) { cur = prev && decale(prev, 1) === x ? cur + 1 : 1; best = Math.max(best, cur); prev = x; });
    var jours = []; for (var i = periode - 1; i >= 0; i--) jours.push(decale(auj, -i));
    var vals = jours.map(function (x) { var t = k(x); return t ? t.k : null; }), notes = vals.filter(function (v) { return v != null; });
    var moy = notes.length ? notes.reduce(function (a, b) { return a + b; }, 0) / notes.length : null;
    var tm = { g: 0, l: 0, p: 0 }; jours.forEach(function (x) { var t = k(x); if (t) MAC.forEach(function (m) { tm[m.k] += t[m.k]; }); });
    var dans = obj ? notes.filter(function (v) { return Math.abs(v - obj) <= obj * 0.1; }).length : null;
    var h = '<section class="kcCarte kcSerie"><span class="ic">' + svg(FEU) + '</span><div><b>' + serie + '</b><span>jour' + (serie > 1 ? "s" : "") + ' noté' + (serie > 1 ? "s" : "") + ' de suite</span></div><small>record<br><b>' + best + '</b></small></section>';
    h += '<div class="kcSeg kcPer">' + [[7, "7 jours"], [30, "30 jours"], [90, "90 jours"]].map(function (p) { return '<button type="button" data-per="' + p[0] + '"' + (periode === p[0] ? ' class="on"' : "") + '>' + p[1] + '</button>'; }).join("") + '</div>';
    var max = Math.max(obj || 0, Math.max.apply(null, notes.concat([1]))) * 1.12, W = 320, H = 150, bw = W / periode;
    h += '<section class="kcCarte"><div class="kcCt"><b>Calories</b><span>moyenne ' + (moy != null ? nb(moy) + " kcal" : "–") + '</span></div><svg viewBox="0 0 ' + W + ' ' + (H + 18) + '" class="kcGr">' +
      vals.map(function (v, i) { if (v == null) return ""; var hh = v / max * H; return '<rect x="' + (i * bw + bw * 0.18) + '" y="' + (H - hh) + '" width="' + bw * 0.64 + '" height="' + hh + '" rx="' + Math.min(4, bw * 0.3) + '" class="' + (obj && v > obj * 1.1 ? "haut" : "") + '"/>'; }).join("") +
      (obj ? '<line x1="0" x2="' + W + '" y1="' + (H - obj / max * H) + '" y2="' + (H - obj / max * H) + '" class="obj"/><text x="' + W + '" y="' + (H - obj / max * H - 5) + '" text-anchor="end">objectif ' + nb(obj) + '</text>' : "") +
      (periode === 7 ? jours.map(function (x, i) { return '<text x="' + (i * bw + bw / 2) + '" y="' + (H + 14) + '" text-anchor="middle">' + dateDe(x).toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "") + '</text>'; }).join("") : "") +
      '</svg>' + (obj ? '<p class="kcObj">' + dans + ' jour' + (dans > 1 ? "s" : "") + ' sur ' + periode + ' proche' + (dans > 1 ? "s" : "") + ' de l\'objectif (à 10 % près)</p>' : "") + '</section>';
    var kt = MAC.reduce(function (s, m) { return s + tm[m.k] * m.f; }, 0) || 1;
    h += '<section class="kcCarte"><div class="kcCt"><b>Moyenne par jour noté</b><span>' + notes.length + ' jour' + (notes.length > 1 ? "s" : "") + '</span></div>' + MAC.map(function (m) {
      var g = notes.length ? tm[m.k] / notes.length : 0, pc = Math.round(tm[m.k] * m.f / kt * 100);
      return '<div class="kcNl"><span>' + m.nom + '</span><b>' + nb(g) + ' g · ' + pc + ' %</b><i><em style="width:' + pc + '%;background:' + m.c + '"></em></i></div>'; }).join("") + '</section>';
    var mv = moisVu || dateDe(auj); mv = new Date(mv.getFullYear(), mv.getMonth(), 1); moisVu = mv;
    var dec = (mv.getDay() + 6) % 7, nj = new Date(mv.getFullYear(), mv.getMonth() + 1, 0).getDate(), cases = "";
    for (var e = 0; e < dec; e++) cases += "<span></span>";
    for (var j = 1; j <= nj; j++) {
      var kk = cle(new Date(mv.getFullYear(), mv.getMonth(), j)), t = k(kk), futur = kk > auj;
      var etat = !t ? "" : !obj ? "note" : Math.abs(t.k - obj) <= obj * 0.1 ? "bon" : t.k > obj ? "haut" : "bas";
      cases += '<button type="button" data-jour="' + kk + '"' + (futur ? " disabled" : "") + ' class="' + (kk === auj ? "auj " : "") + etat + '">' + j + '</button>';
    }
    h += '<section class="kcCarte kcCal"><div class="kcCalH"><button type="button" data-mois="-1">‹</button><b>' + mv.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) + '</b><button type="button" data-mois="1"' + (cle(new Date(mv.getFullYear(), mv.getMonth() + 1, 1)) > auj ? " disabled" : "") + '>›</button></div>' +
      '<div class="kcCalG">' + ["L", "M", "M", "J", "V", "S", "D"].map(function (x) { return "<small>" + x + "</small>"; }).join("") + cases + '</div>' +
      (obj ? '<p class="kcLeg2"><i class="bon"></i>proche de l\'objectif <i class="haut"></i>au-dessus <i class="bas"></i>en dessous</p>' : "") + '</section>';
    c.innerHTML = h;
  }

  function majTuile() {
    var s = document.querySelector("#btnCalories .s"); if (!s) return;
    if (!doc || jour !== cle(new Date())) return;
    var o = coaching().objectif, t = Math.round(totaux(doc.items).k);
    s.textContent = o ? t + " / " + o + " kcal" : (t ? t + " kcal aujourd'hui" : "Ta journée");
  }

  // ───── feuilles (bas de l'écran) ─────
  function feuille(html, cls) {
    var ae = document.activeElement; if (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) ae.blur(); // le clavier se ferme maintenant, pas au premier appui dans la nouvelle feuille
    var f = document.createElement("div"); f.className = "kcFond";
    f.innerHTML = '<div class="kcF ' + (cls || "") + '" role="dialog"><span class="kcPoig"></span>' + html + '</div>';
    document.body.appendChild(f); requestAnimationFrame(function () { f.classList.add("on"); });
    f.ferme = function () { f.fermee = true; f.classList.remove("on"); setTimeout(function () { f.remove(); }, 220); };
    f.addEventListener("click", function (e) { if (e.target === f || e.target.closest("[data-ferme]")) f.ferme(); });
    return f;
  }
  function nomRepas(k) { var r = REPAS.filter(function (x) { return x.k === k; })[0]; if (!r) return "Repas"; return jeune(jour) && r.jeune ? r.jeune : r.nom; }

  function menuRepas(k) {
    var hier = decale(jour, -1), its = doc.items.filter(function (i) { return i.repas === k; });
    var f = feuille('<div class="kcFh"><b>' + nomRepas(k) + '</b><button type="button" data-ferme aria-label="Fermer">×</button></div>' +
      '<button type="button" class="kcOpt" data-c>' + svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>') + '<span>Reprendre le repas d\'hier</span></button>' +
      (its.length ? '<button type="button" class="kcOpt ko" data-v>' + svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>') + '<span>Tout retirer de ce repas</span></button>' : ""));
    f.querySelector("[data-c]").onclick = function () {
      connecte().then(function () { return lireDoc("repas-" + hier); }).then(function (h) {
        var L = (h && h.items || []).filter(function (i) { return i.repas === k; });
        if (!L.length) { dire("Rien noté à ce repas hier."); return; }
        L.forEach(function (i) { var x = JSON.parse(JSON.stringify(i)); x.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); doc.items.push(x); });
        garde(); rend(); f.ferme(); dire(L.length + " élément" + (L.length > 1 ? "s" : "") + " repris d'hier.");
      });
    };
    var v = f.querySelector("[data-v]");
    if (v) v.onclick = function () { if (!v.dataset.sur) { v.dataset.sur = 1; v.lastChild.textContent = "Touche encore pour tout retirer"; return; } doc.items = doc.items.filter(function (i) { return i.repas !== k; }); garde(); rend(); f.ferme(); };
  }

  function ouvrirAjout(repas) {
    var co = coaching(), og = "recents";
    var f = feuille('<div class="kcFh"><b>Ajouter · ' + nomRepas(repas) + '</b><button type="button" data-ferme aria-label="Fermer">×</button></div>' +
      '<label class="kcCh">' + svg('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>', 1.8) + '<input type="search" placeholder="Riz, poulet, dattes…" data-q autocomplete="off"></label>' +
      '<div class="kcOut"><button type="button" data-a="code">' + svg('<path d="M4 7V5h2M18 5h2v2M4 17v2h2M18 19h2v-2M8 8v8M11 8v8M14 8v8M17 8v8"/>') + 'Code-barres</button>' +
      '<button type="button" data-a="rapide">' + svg('<path d="M13 3 5 14h6l-1 7 8-11h-6Z"/>') + 'Ajout rapide</button>' +
      '<button type="button" data-a="decrire">' + svg('<path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13 7 4 4"/>') + 'Décrire' + (iaPrete() ? '<i class="kcIA">IA</i>' : "") + '</button>' +
      '<button type="button" data-a="photo">' + svg('<path d="M4 8h3l2-3h6l2 3h3v11H4Z"/><circle cx="12" cy="13" r="3.5"/>') + 'Photo du plat<i class="kcIA">IA</i></button></div>' + // toujours là (Sami, 08/12) : ton IA, sinon l'IA du Carnet
      '<div class="kcOng"><button type="button" data-o="recents" class="on">Récents</button><button type="button" data-o="recettes">Recettes du coaching</button></div>' +
      '<div class="kcRes" data-res></div>', "haut");
    var q = f.querySelector("[data-q]"), res = f.querySelector("[data-res]"), ong = f.querySelector(".kcOng"), tq = null, liste = [];
    function ligne(a, i) {
      return '<div class="kcAl" data-i="' + i + '">' + vignette(a) + '<span class="tx"><b>' + esc(a.nom) + '</b><small>' +
        (a.src === "recette" ? nb(a.kp) + " kcal la portion · recette du coaching" : a.po ? nb(a.k * a.po[0][2] / 100) + " kcal · 1 " + a.po[0][0] : nb(a.k) + " kcal · 100 g") +
        (a.src === "off" ? " · produit du commerce" : "") + '</small></span>' +
        '<button type="button" class="pl" data-vite="' + i + '" aria-label="Ajouter tout de suite">' + svg('<path d="M12 5v14M5 12h14"/>', 2.2) + '</button></div>';
    }
    // Récents du repas d'abord, comme MyFitnessPal (Sami, 14/12 : « si au petit-déj je mange de l'avoine, je devrais le voir le lendemain ») :
    // ce repas les 7 jours d'avant, puis les récents notés à ce repas, puis les autres récents.
    var dejaRepas = [];
    function cleAl(a) { return a.src + "|" + a.ref; }
    function depuisItem(it) {
      var b = it.base || {};
      return Object.assign({}, b, { src: it.src, ref: it.ref, nom: it.nom, image: it.image || b.image || null, qte: it.unite === "g" ? it.qte : null,
        pq: it.unite === "pu" ? it.qte : null, pi: it.unite === "pu" && b.po && it.pu ? Math.max(0, b.po.map(String).indexOf(String(it.pu))) : null });
    }
    function recentsRepas() {
      var vus = {}, L = [];
      function met(a) { var k = cleAl(a); if (!vus[k]) { vus[k] = 1; L.push(a); } }
      dejaRepas.forEach(met);
      prefs.recents.filter(function (x) { return x.rp === repas; }).forEach(met);
      prefs.recents.forEach(met);
      return L.slice(0, 40);
    }
    (function () {
      var d0 = new Date(jour + "T12:00:00"), cles = [];
      for (var i = 1; i <= 7; i++) { var d = new Date(d0); d.setDate(d.getDate() - i); cles.push("repas-" + cle(d)); }
      Promise.all(cles.map(lireDoc)).then(function (docs) {
        docs.forEach(function (dd) { (dd && dd.items || []).forEach(function (it) {
          if (it.repas === repas && it.src && it.src !== "rapide" && it.unite !== "kcal") dejaRepas.push(depuisItem(it)); }); });
        if (!q.value.trim() && og === "recents" && f.isConnected) affiche();
      });
    })();
    function montre(L, vide) { liste = L; res.innerHTML = L.length ? L.map(ligne).join("") : '<p class="kcVide">' + vide + '</p>'; }
    function recettes() { return co.recettes.map(function (r) { var pp = r.portions || 1; return { src: "recette", ref: r.nom, nom: r.nom, kp: Math.round((r.calories || 0) / pp), unite: "portion", portions: pp, total: r.calories }; }); }
    function affiche() {
      var v = q.value.trim(); ong.hidden = !!v;
      if (!v) return og === "recettes" ? montre(recettes(), "Pas de recette dans ton coaching.") : montre(recentsRepas(), "Tes aliments ajoutés s'afficheront ici.");
      var m = mots(v);
      chargeBase().then(function (B) {
        if (q.value.trim() !== v) return;
        var rec = recettes().filter(function (r) { var c = sansAccent(r.nom); return m.every(function (w) { return c.indexOf(w) >= 0; }); });
        var L = cherche(B, m, 40);
        montre(rec.concat(L), "Rien dans la table des aliments.");
        res.insertAdjacentHTML("beforeend", '<button type="button" class="kcOff" data-off>' + svg('<path d="M6 7h12l-1 13H7Z"/><path d="M9 7a3 3 0 0 1 6 0"/>') + '<span>Chercher « ' + esc(v) + ' » dans les produits du commerce</span></button>');
      });
    }
    q.addEventListener("input", function () { clearTimeout(tq); tq = setTimeout(affiche, 180); });
    ong.addEventListener("click", function (e) { var b = e.target.closest("[data-o]"); if (!b) return; og = b.dataset.o; [].forEach.call(ong.children, function (x) { x.classList.toggle("on", x === b); }); affiche(); });
    res.addEventListener("click", function (e) {
      var off = e.target.closest("[data-off]");
      if (off) {
        var v = q.value.trim(); off.disabled = true; off.lastChild.textContent = "Recherche…";
        offCherche(v).then(function (L) { var b0 = liste.length; liste = liste.concat(L); off.remove();
          res.insertAdjacentHTML("beforeend", L.length ? L.map(function (a, i) { return ligne(a, b0 + i); }).join("") : '<p class="kcVide">Aucun produit trouvé.</p>'); })
          .catch(function () { off.disabled = false; off.lastChild.textContent = "Recherche impossible. Réessayer"; });
        return;
      }
      var vite = e.target.closest("[data-vite]");
      if (vite) { var a = liste[+vite.dataset.vite], pv = a.po && a.src !== "recette" ? a.po[a.pi || 0] : null; if (pv) ajoute(a, repas, a.pq || 1, "pu", null, null, pv); else ajoute(a, repas, a.src === "recette" ? 1 : (a.qte || a.portion || 100), a.src === "recette" ? "portion" : "g"); vite.innerHTML = svg('<path d="m5 12 5 5 9-10"/>', 2.4); vite.classList.add("ok"); return; }
      var b = e.target.closest("[data-i]"); if (b) ouvrirFiche(liste[+b.dataset.i], repas, null, f);
    });
    f.querySelector("[data-a=code]").onclick = function () { ouvrirCode(repas, f); };
    f.querySelector("[data-a=rapide]").onclick = function () { ouvrirRapide(repas, f); };
    f.querySelector("[data-a=decrire]").onclick = function () { ouvrirDecrire(repas, f); };
    var bp = f.querySelector("[data-a=photo]"); if (bp) bp.onclick = function () { prendrePhoto(repas, f); };
    affiche(); setTimeout(function () { q.focus(); }, 300);
  }

  function calc(a, q, u, pu) {
    if (u === "pu" && pu) u = "g", q = q * pu[2];
    if (u === "kcal") return { k: q, p: a.p, g: a.g, l: a.l };
    if (a.src === "recette") return { k: u === "g" ? (a.portion ? a.kp * q / a.portion : 0) : a.kp * q, p: null, g: null, l: null };
    if (u === "portion" && !a.portion) return { k: 0, p: null, g: null, l: null }; // poids de la portion pas encore indiqué
    var x = (u === "portion" ? q * (a.portion || 100) : q) / 100, r = { k: a.k * x };
    ["p", "g", "l", "f", "su", "se", "ags"].forEach(function (c) { r[c] = a[c] == null ? null : a[c] * x; });
    return r;
  }
  function ajoute(a, rp, q, unite, item, groupe, pu) {
    var v = calc(a, q, unite, pu), it = item || { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) };
    Object.assign(it, { repas: rp, nom: a.nom, src: a.src, ref: a.ref, qte: q, unite: unite, pu: unite === "pu" ? pu : null, kcal: Math.round(v.k), p: r1(v.p), g: r1(v.g), l: r1(v.l), f: r1(v.f), su: r1(v.su), se: r1(v.se), ags: r1(v.ags), image: a.image || null,
      base: { us: a.us || false, k: a.k, p: a.p, g: a.g, l: a.l, f: a.f, su: a.su, se: a.se, ags: a.ags, kp: a.kp, portion: a.portion, portions: a.portions, total: a.total, unite: a.unite, image: a.image, po: a.po || null } });
    if (!item) doc.items.push(it);
    if (a.src !== "rapide") {
      var rec = Object.assign({}, it.base, { src: a.src, ref: a.ref, nom: a.nom, qte: unite === "g" ? q : null, pq: unite === "pu" ? q : null, pi: unite === "pu" && a.po ? Math.max(0, a.po.map(String).indexOf(String(pu))) : null, rp: rp });
      prefs.recents = [rec].concat(prefs.recents.filter(function (x) { return !(x.src === rec.src && String(x.ref) === String(rec.ref)); })).slice(0, 60);
    }
    if (groupe) return;
    garde(); rend();
    dire(item ? "Modifié." : nb(it.kcal) + " kcal ajoutées · " + nomRepas(rp));
  }

  // fiche d'un aliment : quantité, valeurs, repas
  function ouvrirFiche(a, repas, item, parent) {
    // poids d'une portion indiqué par l'élève : retenu pour cet aliment ou cette recette
    var clePoids = a.src + "|" + a.ref; a = Object.assign({}, a); if (prefs.poids && prefs.poids[clePoids]) a.portion = item && item.base && item.base.portion || prefs.poids[clePoids];
    var po = a.src !== "recette" && a.src !== "rapide" && a.po && a.po.length ? a.po : null;
    var pu = item ? item.pu : (po ? po[a.pi || 0] : null);
    var unite = item ? item.unite : (a.src === "recette" ? "portion" : a.src === "rapide" ? "kcal" : po ? "pu" : "g");
    var qte = item ? item.qte : (unite === "pu" ? (a.pq || 1) : unite === "portion" ? 1 : unite === "kcal" ? a.k : (a.qte || a.portion || 100)), rp = item ? item.repas : repas;
    function choix() { return unite === "g" ? [50, 100, 150, 200] : unite === "pu" ? [1, 2, 3, 4] : unite === "portion" ? [0.5, 1, 1.5, 2] : []; }
    var f = feuille('<div class="kcFh">' + vignette(a) + '<b>' + esc(a.nom) + '</b><button type="button" data-ferme aria-label="Fermer">×</button></div>' +
      
      (a.src === "rapide" ? "" : '<div class="kcSeg kcUn kcMode"><button type="button" data-mode="portion">Portion</button><button type="button" data-mode="g">Grammes</button></div>') +
      '<div class="kcQ"><button type="button" data-moins aria-label="Moins">−</button><input type="text" inputmode="decimal" autocomplete="off" data-qte value="' + qte + '"><button type="button" data-plus aria-label="Plus">+</button></div>' +
      (po ? '<div class="kcSeg kcUn kcPo" data-units>' + po.map(function (x, i) { return '<button type="button" data-pu="' + i + '">' + esc(x[0]) + ' (' + nb(x[2], x[2] % 1 ? 1 : 0) + ' g)</button>'; }).join("") + '</div>' : "") +
      (!po && a.src !== "rapide" ? '<label class="kcPp" data-pp>1 portion = <input type="text" inputmode="decimal" autocomplete="off" data-poids value="' + (a.portion || "") + '" placeholder="?"> g</label>' : "") +
      '<div class="kcVite" data-vites></div>' +
      '<div class="kcVal" data-val></div><p class="kcJour" data-jour></p>' +
      '<div class="kcRp">' + REPAS.map(function (r) { return '<button type="button" data-rp="' + r.k + '"' + (r.k === rp ? ' class="on"' : "") + '>' + nomRepas(r.k) + '</button>'; }).join("") + '</div>' +
      '<button type="button" class="kcB" data-ok>' + (item ? "Enregistrer" : "Ajouter") + '</button>' +
      (item ? '<button type="button" class="kcB2 ko" data-sup>Retirer de la journée</button>' : "") +
      (a.src === "recette" ? '<p class="kcSrc">Recette de ton coaching : ' + nb(a.total) + ' kcal pour ' + a.portions + ' portion' + (a.portions > 1 ? "s" : "") + '.</p>' : a.src === "ciqual" ? '<p class="kcSrc">' + (a.us ? 'USDA FoodData Central' : 'Table Ciqual (Anses, 2025)') + ', pour 100 g : ' + nb(a.k) + ' kcal.' + (po && !a.us ? ' Portions : USDA.' : '') + '</p>' : a.src === "off" ? '<p class="kcSrc">Open Food Facts, pour 100 g : ' + nb(a.k) + ' kcal.</p>' : ""));
    var inp = f.querySelector("[data-qte]"), val = f.querySelector("[data-val]"), dj = f.querySelector("[data-jour]"), vites = f.querySelector("[data-vites]");
    var pp = f.querySelector("[data-pp]"), poids = f.querySelector("[data-poids]"), unites = f.querySelector("[data-units]");
    if (poids) poids.addEventListener("input", function () { a.portion = parseFloat(String(poids.value).replace(",", ".")) || null; maj(); });
    function lit() { return parseFloat(String(inp.value).replace(",", ".")) || 0; }
    function majVites() { vites.innerHTML = choix().map(function (x) { return '<button type="button" data-v="' + x + '"' + (lit() === x ? ' class="on"' : "") + '>' + nb(x, x % 1 ? 1 : 0) + (unite === "g" ? " g" : "") + '</button>'; }).join(""); vites.hidden = !choix().length; }
    function maj() {
      var v = calc(a, lit(), unite, pu), t = totaux(doc.items.filter(function (x) { return x !== item; })), obj = coaching().objectif;
      val.innerHTML = '<div class="g"><b>' + nb(v.k) + '</b><span>kcal</span></div>' + MAC.map(function (m) { return '<div><b>' + (v[m.k] == null ? "–" : nb(v[m.k], 1) + " g") + '</b><span><i style="background:' + m.c + '"></i>' + m.nom + '</span></div>'; }).join("");
      dj.innerHTML = "Ta journée passera à <b>" + nb(t.k + v.k) + (obj ? " / " + nb(obj) : "") + " kcal</b>";
      [].forEach.call(f.querySelectorAll("[data-mode]"), function (x) { x.classList.toggle("on", (x.dataset.mode === "g") === (unite === "g")); });
      if (unites) { unites.hidden = unite === "g"; [].forEach.call(unites.children, function (x) { x.classList.toggle("on", String(po[+x.dataset.pu]) === String(pu)); }); }
      if (pp) pp.hidden = a.src === "recette" ? unite !== "g" : unite === "g"; // le poids ne sert qu'à passer de l'un à l'autre
      majVites();
    }
    inp.addEventListener("input", maj);
    f.addEventListener("click", function (e) {
      var pb = e.target.closest("[data-pu]"); if (pb) { unite = "pu"; pu = po[+pb.dataset.pu]; inp.value = 1; maj(); }
      var u = e.target.closest("[data-mode]"); if (u && (u.dataset.mode === "g") !== (unite === "g")) {   // Portion ou Grammes, comme sur MyFitnessPal (Sami, 23/12) : la quantité est convertie
        var w = unite === "pu" ? pu[2] : a.portion;
        if (u.dataset.mode === "g") { inp.value = w ? r1(lit() * w) : 100; unite = "g"; }
        else { if (po) { pu = pu || po[0]; w = pu[2]; unite = "pu"; } else unite = "portion"; inp.value = w ? (r1(lit() / w) || 1) : 1; }
        maj();
      }
      var r = e.target.closest("[data-rp]"); if (r) { rp = r.dataset.rp; [].forEach.call(f.querySelectorAll("[data-rp]"), function (x) { x.classList.toggle("on", x === r); }); }
      var vv = e.target.closest("[data-v]"); if (vv) { inp.value = vv.dataset.v; maj(); }
      var pas = unite === "portion" ? 0.5 : unite === "pu" ? 1 : 10;
      if (e.target.closest("[data-plus]")) { inp.value = r1(lit() + pas); maj(); }
      if (e.target.closest("[data-moins]")) { inp.value = Math.max(0, r1(lit() - pas)); maj(); }
    });
    f.querySelector("[data-ok]").onclick = function () {
      var q = lit(); if (!(q > 0)) { dire("Indique une quantité."); inp.focus(); return; }
      if (pp && !pp.hidden) {
        if (!(a.portion > 0)) { dire("Indique le poids d'une portion."); poids.focus(); return; }
        prefs.poids = prefs.poids || {}; prefs.poids[clePoids] = a.portion;
      }
      ajoute(a, rp, q, unite, item, null, pu); f.ferme(); if (parent) parent.ferme();
    };
    var sup = f.querySelector("[data-sup]");
    if (sup) sup.onclick = function () {
      if (!sup.dataset.sur) { sup.dataset.sur = 1; sup.textContent = "Touche encore pour retirer"; return; }
      doc.items = doc.items.filter(function (x) { return x !== item; }); garde(); rend(); f.ferme();
    };
    maj();
  }

  function ouvrirRapide(repas, parent) {
    var f = feuille('<div class="kcFh"><b>Ajout rapide</b><button type="button" data-ferme aria-label="Fermer">×</button></div>' +
      '<label class="kcLab"><span>Nom</span><input data-n placeholder="Repas au restaurant"></label>' +
      '<label class="kcLab"><span>Calories</span><input type="number" inputmode="numeric" data-k placeholder="650"></label>' +
      '<div class="kcTrois"><label class="kcLab"><span>Glucides (g)</span><input type="number" inputmode="decimal" data-g></label><label class="kcLab"><span>Lipides (g)</span><input type="number" inputmode="decimal" data-l></label><label class="kcLab"><span>Protéines (g)</span><input type="number" inputmode="decimal" data-p></label></div>' +
      '<button type="button" class="kcB" data-ok>Ajouter</button>');
    f.querySelector("[data-ok]").onclick = function () {
      var k = parseFloat(String(f.querySelector("[data-k]").value).replace(",", ".")); if (!(k > 0)) { dire("Indique les calories."); f.querySelector("[data-k]").focus(); return; }
      var v = function (s) { var x = parseFloat(f.querySelector(s).value); return x >= 0 ? x : null; };
      ajoute({ src: "rapide", ref: null, nom: f.querySelector("[data-n]").value.trim() || "Ajout rapide", k: Math.round(k), p: v("[data-p]"), g: v("[data-g]"), l: v("[data-l]") }, repas, Math.round(k), "kcal");
      f.ferme(); if (parent) parent.ferme();
    };
    setTimeout(function () { f.querySelector("[data-n]").focus(); }, 300);
  }

  // code-barres : scanner natif de l'app Android si présent (CarnetNatif.scanCode), sinon caméra du navigateur, sinon saisie des chiffres
  function ouvrirCode(repas, parent) {
    var natif = window.CarnetNatif && typeof window.CarnetNatif.scanCode === "function";
    var peutScanner = !natif && "BarcodeDetector" in window && navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
    var f = feuille('<div class="kcFh"><b>Code-barres</b><button type="button" data-ferme aria-label="Fermer">×</button></div>' +
      (natif ? '<button type="button" class="kcB kcScan" data-scan>' + svg('<path d="M4 7V5h2M18 5h2v2M4 17v2h2M18 19h2v-2M8 8v8M11 8v8M14 8v8M17 8v8"/>') + 'Scanner avec la caméra</button>' : "") +
      (peutScanner ? '<div class="kcCam"><video playsinline muted data-v></video><span class="cadre"></span></div>' : "") +
      '<label class="kcLab"><span>' + (natif || peutScanner ? "Ou tape les chiffres" : "Tape les chiffres sous le code-barres") + '</span><input type="text" inputmode="numeric" pattern="[0-9]*" data-c placeholder="3017620422003"></label>' +
      '<p class="kcEt" data-et></p><button type="button" class="kcB2" data-ok>Chercher ce code</button>');
    var et = f.querySelector("[data-et]"), flux = null, fini = false, ferme0 = f.ferme;
    f.ferme = function () { fini = true; if (flux) flux.getTracks().forEach(function (t) { t.stop(); }); ferme0(); };
    function cherche(code) {
      code = String(code || "").replace(/\D/g, ""); if (code.length < 8) { et.textContent = "Le code a 8 à 14 chiffres."; return; }
      f.querySelector("[data-c]").value = code; et.textContent = "Recherche du produit…";
      offCodeBarres(code).then(function (a) {
        if (!a) { et.textContent = "Produit introuvable dans Open Food Facts. Utilise la recherche ou l'ajout rapide."; return; }
        fini = true; if (flux) flux.getTracks().forEach(function (t) { t.stop(); }); ouvrirFiche(a, repas, null, { ferme: function () { f.ferme(); if (parent) parent.ferme(); } });
      }).catch(function () { et.textContent = "Recherche impossible. Vérifie ta connexion."; });
    }
    f.querySelector("[data-ok]").onclick = function () { cherche(f.querySelector("[data-c]").value); };
    var sc = f.querySelector("[data-scan]");
    if (sc) {
      var lance = function () {
        et.textContent = "";
        window.__natifCodeML = function (r) { window.__natifCodeML = null; if (f.fermee) return; if (r && r.code) cherche(r.code); else if (r && r.erreur) et.textContent = r.erreur; };
        try { window.CarnetNatif.scanCode(); } catch (x) { et.textContent = "Le scanner ne s'est pas ouvert. Tape les chiffres."; }
      };
      sc.onclick = lance; setTimeout(lance, 250);
    }
    if (peutScanner) {
      var v = f.querySelector("[data-v]"), det = new window.BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
      navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then(function (s) { flux = s; v.srcObject = s; return v.play(); })
        .then(function boucle() { if (fini) return; det.detect(v).then(function (c) { if (c && c[0] && !fini) cherche(c[0].rawValue); else setTimeout(boucle, 300); }).catch(function () { setTimeout(boucle, 500); }); })
        .catch(function () { var c = f.querySelector(".kcCam"); if (c) c.remove(); et.textContent = "La caméra n'est pas accessible ici. Tape les chiffres."; });
    }
  }

  // ───── photo d'un plat (modèle OpenNutriTracker : l'élève choisit son IA et met sa propre clé ; Sami, 03/12 : « on leur laisse le choix ») ─────
  // La clé reste dans le carnet de l'élève (doc monia, privé, ia/monia.js) et part seulement dans l'en-tête de la requête, du téléphone vers le service choisi.
  // Supprimer son compte supprime aussi la clé. La photo n'est envoyée que quand l'élève la choisit.
  // réglages communs à tout le Carnet : ia/monia.js (Sami : « pas que pour ça la clé IA, pour tout ce qui a besoin de l'IA »)
  function iaPrete() { return !!(window.__monIA && window.__monIA.pret()); }
  // Pas de grammes devinés sur une photo (Sami, 03/12 : « non, pas de grammage effectivement », comme OpenNutriTracker) : l'IA compte, l'élève pèse.
  var CONSIGNE_PHOTO = "Tu identifies les aliments d'un repas (photo ou description) pour les chercher dans une table d'aliments française (Ciqual).\n" +
    "Règles :\n- Une entrée par aliment distinct. Un plat composé qu'on note en une fois (tajine, couscous, lasagnes) est une seule entrée.\n" +
    "- \"nom\" : le nom de l'aliment en français, simple, comme dans une table d'aliments (« riz blanc cuit », « poulet rôti », « œuf dur »), sans quantité.\n" +
    "- \"nombre\" : seulement si on peut compter des pièces (2 œufs, 1 banane, 3 dattes), sinon null.\n" +
    "- \"grammes\" : seulement si la description écrit le poids (« 150 g de riz ») ; sur une photo, toujours null. Ne devine jamais un poids.\n" +
    "- N'invente rien : si tu ne reconnais pas un aliment, décris-le simplement (« ragoût de viande »). Pas d'aliment : liste vide.\n" +
    "Réponds UNIQUEMENT avec un objet JSON valide : {\"aliments\":[{\"nom\":\"\",\"nombre\":null,\"grammes\":null}]}";
  function appelIA(b64, decrit) {
    var ia = window.__monIA.conf(), F = window.__monIA.FOURN[ia.fournisseur], modele = ia.modele || F.modele;
    var txt = decrit ? "Repas décrit par l'élève : « " + decrit + " ». Liste ses aliments. Garde les poids écrits en grammes ; n'en devine aucun." : "Quels aliments vois-tu sur cette photo ?";
    var p;
    if (ia.fournisseur === "anthropic") {
      p = fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": ia.cle, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
        body: JSON.stringify({ model: modele, max_tokens: 800, system: CONSIGNE_PHOTO, messages: [{ role: "user", content: b64 ? [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data: b64 } }, { type: "text", text: txt }] : txt }] }) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j.error && j.error.message) || ("erreur " + r.status)); return (j.content || []).map(function (c) { return c.text || ""; }).join(""); }); });
    } else {
      var url = ia.fournisseur === "openai" ? "https://api.openai.com/v1/chat/completions" : ia.fournisseur === "openrouter" ? "https://openrouter.ai/api/v1/chat/completions" : String(ia.adresse || "").replace(/\/+$/, "") + "/v1/chat/completions";
      var h = { "content-type": "application/json" }; if (ia.cle) h.authorization = "Bearer " + ia.cle;
      p = fetch(url, { method: "POST", headers: h, body: JSON.stringify({ model: modele, max_tokens: 800, messages: [{ role: "system", content: CONSIGNE_PHOTO }, { role: "user", content: b64 ? [{ type: "text", text: txt }, { type: "image_url", image_url: { url: "data:image/jpeg;base64," + b64 } }] : txt }] }) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j.error && (j.error.message || j.error)) || ("erreur " + r.status)); return j.choices && j.choices[0] && j.choices[0].message ? String(j.choices[0].message.content || "") : ""; }); });
    }
    return p.then(function (t) { var a = t.indexOf("{"), b = t.lastIndexOf("}"); if (a < 0 || b < a) throw new Error("réponse illisible"); var o = JSON.parse(t.slice(a, b + 1)); return (o.aliments || []).filter(function (x) { return x && x.nom; }); });
  }
  function reduire(fichier, max) {
    return new Promise(function (ok, ko) {
      var u = URL.createObjectURL(fichier), im = new Image();
      im.onload = function () { var k = Math.min(1, (max || 1024) / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); var d = c.toDataURL("image/jpeg", max ? 0.75 : 0.82); ok({ url: d, b64: d.split(",")[1] }); };
      im.onerror = function () { ko(new Error("photo illisible")); }; im.src = u;
    });
  }
  function prendrePhoto(repas, parent) {
    var inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*"; inp.style.display = "none"; document.body.appendChild(inp);
    inp.onchange = function () { var fi = inp.files && inp.files[0]; inp.remove(); if (fi) lirePhoto(fi, repas, parent); };
    inp.click();
  }
  // Décrire le repas en mots (modèle OpenNutriTracker « Describe ») : ton IA si tu en as une, sinon une lecture simple sans IA
  function lireTexte(t) {
    return t.split(/\n|,|;|\+|\bet\b|\bavec\b/i).map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) {
      var m = /^(\d+(?:[.,]\d+)?)\s*(kg|g|gr|grammes?|ml|cl|l)?\.?\s*(?:de\s+|d['’]\s*)?(.+)$/i.exec(x), q = m ? parseFloat(m[1].replace(",", ".")) : null, u = m && m[2] ? m[2].toLowerCase() : "", nom = m ? m[3] : x;
      var g = null, nbr = null;
      if (q != null && u) g = u === "kg" || u === "l" ? q * 1000 : u === "cl" ? q * 10 : q; else if (q != null) nbr = q;
      return { nom: nom.replace(/^(un|une|des|du|de la|de l['’]|le|la|les)\s+/i, ""), nombre: nbr, grammes: g };
    });
  }
  function ouvrirDecrire(repas, parent) {
    var f = feuille('<div class="kcFh"><b>Décrire mon repas</b><button type="button" data-ferme aria-label="Fermer">×</button></div>' +
      '<textarea class="kcDesc" data-d rows="3" placeholder="Ex. 150 g de riz, 1 blanc de poulet, une salade et 2 dattes"></textarea>' +
      '<p class="kcTxt">' + (iaPrete() ? "Lu par ton IA (" + esc(window.__monIA.nom()) + ")." : "Lu sans IA : écris les grammes quand tu les connais, sinon tu les régleras ensuite.") + '</p><button type="button" class="kcB" data-ok>Analyser</button>');
    var d = f.querySelector("[data-d]");
    f.querySelector("[data-ok]").onclick = function () { var t = d.value.trim(); if (!t) { d.focus(); return; } f.ferme(); analyse({ texte: t }, repas, parent); };
    setTimeout(function () { d.focus(); }, 300);
  }
  function photoCarnet(url) {
    return (window.claude && window.claude.use ? window.claude.use("sample") : Promise.resolve(null)).then(function (s) {
      if (!s || !s.photo) throw new Error("connecte-toi pour utiliser l'IA du Carnet.");
      return s.photo(url);
    }).then(function (t) { var a = t.indexOf("{"), b = t.lastIndexOf("}"); if (a < 0 || b < a) throw new Error("réponse illisible"); var o = JSON.parse(t.slice(a, b + 1)); return (o.aliments || []).filter(function (x) { return x && x.nom; }); });
  }
  function lirePhoto(fi, repas, parent) { analyse({ fichier: fi }, repas, parent); }
  function analyse(src, repas, parent) {
    var f = feuille('<div class="kcFh"><b>' + (src.fichier ? "Photo du plat" : "Mon repas") + '</b><button type="button" data-ferme aria-label="Fermer">×</button></div>' + (src.fichier ? '<div class="kcPh" data-ph></div>' : '<p class="kcCite">« ' + esc(src.texte) + ' »</p>') + '<p class="kcEt" data-et>' + (src.fichier ? "Lecture de la photo…" : "Lecture…") + '</p><div data-res></div>', "haut");
    var et = f.querySelector("[data-et]"), res = f.querySelector("[data-res]"), rp = repas, L = [], sansIA = !src.fichier && !iaPrete();
    var perso = iaPrete();
    // sans clé : l'IA du Carnet, sur le serveur (photo plus petite : lue plus vite par le processeur)
    (src.fichier ? reduire(src.fichier, perso ? 0 : 512).then(function (im) {
      f.querySelector("[data-ph]").innerHTML = '<img src="' + im.url + '" alt=""><span class="kcScanL"></span>';
      et.innerHTML = perso ? 'L\'IA regarde ton plat (' + esc(window.__monIA.nom()) + ')…' : "L'IA du Carnet regarde ton plat… (jusqu'à une minute)";
      return Promise.all([perso ? appelIA(im.b64) : photoCarnet(im.url), chargeBase()]);
    }) : Promise.all([sansIA ? Promise.resolve(lireTexte(src.texte)) : appelIA(null, src.texte), chargeBase()])).then(function (r) {
      var B = r[1];
      f.querySelector(".kcScanL") && f.querySelector(".kcScanL").remove();
      L = r[0].map(function (x) {
        var m = mots(x.nom), t = cherche(B, m, 1)[0] || (m.length > 1 ? cherche(B, [m[0]], 1)[0] : null);
        var g = src.fichier ? 0 : Math.round(+x.grammes || 0); // photo : jamais de poids venu de l'IA
        return { ia: x.nom, nb: x.nombre || null, a: t || null, g: g > 0 ? g : null, garde: !!t };
      });
      if (!L.length) { et.textContent = src.fichier ? "Je ne vois pas d'aliment sur cette photo. Essaie la recherche ou l'ajout rapide." : "Je n'ai reconnu aucun aliment. Essaie la recherche."; return; }
      rendre2();
    }).catch(function (e) { f.querySelector(".kcScanL") && f.querySelector(".kcScanL").remove();
      et.innerHTML = '<span class="ko">La lecture n\'a pas abouti : ' + esc(e.message) + '</span>' + (perso ? '<br>Vérifie ta clé dans Menu › Paramètres › Mon IA, ou ajoute les aliments à la main.' : ""); });
    function rendre2() {
      var tot = 0, manque = 0; L.forEach(function (x) { if (x.garde && x.a) { if (x.g > 0) tot += x.a.k * x.g / 100; else manque++; } });
      et.innerHTML = manque ? 'Indique le poids de chaque aliment <b class="kcEstim">(' + manque + ' à remplir)</b>. L\'IA reconnaît les aliments, elle ne devine pas les poids.' : "Vérifie chaque ligne avant d'ajouter.";
      res.innerHTML = L.map(function (x, i) {
        return '<div class="kcPl' + (x.garde ? "" : " off") + '"><div class="h"><span class="tx"><b>' + esc(x.a ? x.a.nom : x.ia) + '</b><small>' + (x.a ? 'vu : ' + esc(x.ia) + (x.nb ? " · " + x.nb + " pièce" + (x.nb > 1 ? "s" : "") : "") : '<em class="ko">pas trouvé dans la table</em>') + '</small></span>' +
          '<button type="button" class="kcMini" data-chg="' + i + '">' + (x.a ? "Changer" : "Chercher") + '</button><button type="button" class="kcMini x" data-out="' + i + '" aria-label="Retirer">' + (x.garde ? "×" : "↺") + '</button></div>' +
          (x.a && x.garde ? '<div class="q"><button type="button" data-g="' + i + '" data-d="-10">−</button><input type="number" inputmode="numeric" class="' + (x.g > 0 ? "" : "est") + '" data-gi="' + i + '" value="' + (x.g > 0 ? x.g : "") + '" placeholder="?"><button type="button" data-g="' + i + '" data-d="10">+</button><span>g</span><b>' + nb(x.a.k * x.g / 100) + ' kcal</b></div>' : "") + '</div>';
      }).join("") +
        '<div class="kcRp">' + REPAS.map(function (r) { return '<button type="button" data-rp="' + r.k + '"' + (r.k === rp ? ' class="on"' : "") + '>' + nomRepas(r.k) + '</button>'; }).join("") + '</div>' +
        '<button type="button" class="kcB" data-tout' + (manque ? " disabled" : "") + '>' + (manque ? "Remplis les poids" : "Ajouter · " + nb(tot) + " kcal") + '</button>';
    }
    res.addEventListener("click", function (e) {
      var g = e.target.closest("[data-g]"); if (g) { var x = L[+g.dataset.g]; x.g = Math.max(0, (x.g || 0) + (+g.dataset.d)); rendre2(); return; }
      var o = e.target.closest("[data-out]"); if (o) { var y = L[+o.dataset.out]; y.garde = !y.garde && !!y.a; rendre2(); return; }
      var r = e.target.closest("[data-rp]"); if (r) { rp = r.dataset.rp; rendre2(); return; }
      var c = e.target.closest("[data-chg]"); if (c) { var z = L[+c.dataset.chg]; choisirAliment(z.ia, function (a) { z.a = a; z.garde = true; rendre2(); }); return; }
      if (e.target.closest("[data-tout]")) {
        var n = 0; L.forEach(function (x) { if (x.garde && x.a && x.g > 0) { ajoute(x.a, rp, x.g, "g", null, true); n++; } });
        if (!n) return; garde(); rend(); f.ferme(); if (parent) parent.ferme(); dire(n + " aliment" + (n > 1 ? "s" : "") + " ajouté" + (n > 1 ? "s" : "") + " · " + nomRepas(rp));
      }
    });
    // saisie au clavier : mise à jour sans redessiner (le champ garde la main)
    res.addEventListener("input", function (e) { var gi = e.target.dataset.gi; if (gi == null) return; var x = L[+gi]; x.g = Math.max(0, Math.round(+e.target.value || 0)) || null;
      e.target.classList.toggle("est", !x.g); var kb = e.target.parentNode.querySelector("b"); if (kb) kb.textContent = x.g ? nb(x.a.k * x.g / 100) + " kcal" : "–";
      var tot = 0, manque = 0; L.forEach(function (y) { if (y.garde && y.a) { if (y.g > 0) tot += y.a.k * y.g / 100; else manque++; } });
      var bt = res.querySelector("[data-tout]"); bt.disabled = !!manque; bt.textContent = manque ? "Remplis les poids" : "Ajouter · " + nb(tot) + " kcal";
      et.innerHTML = manque ? 'Indique le poids de chaque aliment <b class="kcEstim">(' + manque + ' à remplir)</b>. L\'IA reconnaît les aliments, elle ne devine pas les poids.' : "Vérifie chaque ligne avant d'ajouter."; });
  }
  function choisirAliment(q0, cb) {
    var f = feuille('<div class="kcFh"><b>Choisir l\'aliment</b><button type="button" data-ferme aria-label="Fermer">×</button></div><label class="kcCh">' + svg('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>', 1.8) + '<input type="search" data-q value="' + esc(q0) + '"></label><div class="kcRes" data-res></div>', "haut");
    var q = f.querySelector("[data-q]"), res = f.querySelector("[data-res]"), L = [], t = null;
    function aff() { var v = q.value.trim(); chargeBase().then(function (B) { L = v ? cherche(B, mots(v), 30) : []; res.innerHTML = L.length ? L.map(function (a, i) { return '<div class="kcAl" data-i="' + i + '">' + vignette(a) + '<span class="tx"><b>' + esc(a.nom) + '</b><small>' + nb(a.k) + ' kcal · 100 g</small></span></div>'; }).join("") : '<p class="kcVide">Rien trouvé. Essaie un autre mot.</p>'; }); }
    q.addEventListener("input", function () { clearTimeout(t); t = setTimeout(aff, 180); });
    res.addEventListener("click", function (e) { var b = e.target.closest("[data-i]"); if (b) { cb(L[+b.dataset.i]); f.ferme(); } });
    aff(); setTimeout(function () { q.focus(); q.select(); }, 300);
  }
  // ───── page ─────
  function ouvrir() {
    if (vue) return;
    vue = document.createElement("div"); vue.className = "kcVue";
    vue.innerHTML = '<div class="kcIn"><div class="barrehaut"><button type="button" class="retour">← Tableau de bord</button><span class="titre">Calories</span></div>' +
      '<div class="kcTab"><button type="button" data-t="jour" class="on">Ma journée</button><button type="button" data-t="histo">Historique</button></div><div class="kcC"><p class="kcVide">Chargement…</p></div></div>';
    document.body.appendChild(vue); document.documentElement.classList.add("kcOuvert");
    requestAnimationFrame(function () { vue.classList.add("on"); });
    vue.querySelector(".retour").onclick = fermer;
    vue.addEventListener("click", function (e) {
      var tb = e.target.closest("[data-t]"); if (tb) { onglet = tb.dataset.t; rend(); vue.scrollTop = 0; return; }
      var j = e.target.closest("[data-j]"); if (j) { var k = decale(jour, +j.dataset.j); if (k > cle(new Date())) return; doc = null; rend(); chargeJour(k).then(rend); return; }
      var dj = e.target.closest("[data-jour]"); if (dj && onglet === "histo") { onglet = "jour"; doc = null; rend(); chargeJour(dj.dataset.jour).then(rend); vue.scrollTop = 0; return; }
      var mo = e.target.closest("[data-mois]"); if (mo) { moisVu = new Date(moisVu.getFullYear(), moisVu.getMonth() + (+mo.dataset.mois), 1); rend(); return; }
      var pe = e.target.closest("[data-per]"); if (pe) { periode = +pe.dataset.per; rend(); return; }
      if (e.target.closest("[data-nut]")) { nutOuvert = !nutOuvert; e.target.closest(".kcNut").classList.toggle("ouv", nutOuvert); return; }
      if (e.target.closest("[data-eau]")) { if (!doc) return; if (eauZero) { eauZero = false; return; } doc.eau = (doc.eau || 0) + 250; garde(); rend(); dire("+250 ml · appui long : remise à zéro"); return; }
      if (e.target.closest("[data-jeune]")) { if (!doc) return; doc.jeune = !doc.jeune; garde(); rend(); dire(doc.jeune ? "Jour de jeûne : Sahour, Ftor et Collation." : "Repas habituels."); return; }
      if (e.target.closest("[data-valide]")) { if (!doc) return; doc.valide = !doc.valide; garde(); rend(); if (!doc.valide) dire("Validation retirée."); return; }
      var m = e.target.closest("[data-m]"); if (m) { if (doc) menuRepas(m.dataset.m); return; }
      var a = e.target.closest(".kcPlus[data-r]"); if (a) { if (doc) ouvrirAjout(a.dataset.r); else { dire("Chargement de ta journée…"); chargeJour(jour).then(function () { rend(); if (doc) ouvrirAjout(a.dataset.r); }); } return; }
      // croix : un appui retire l'aliment (Sami, 10/12 : « la croix suffit »)
      var del = e.target.closest("[data-del]"); if (del) {
        if (!doc) return;
        var nomX = (doc.items.filter(function (i) { return i.id === del.dataset.del; })[0] || {}).nom;
        doc.items = doc.items.filter(function (i) { return i.id !== del.dataset.del; }); garde(); rend();
        if (nomX) dire(nomX + " retiré.");
        return;
      }
      var it = e.target.closest(".kcIt"); if (it && doc) { var x = doc.items.filter(function (i) { return i.id === it.dataset.id; })[0]; if (x) ouvrirFiche(Object.assign({ nom: x.nom, src: x.src, ref: x.ref, image: x.image }, x.base || { k: x.kcal, p: x.p, g: x.g, l: x.l }), x.repas, x); }
    });
    var eauLong = null, eauZero = false;
    vue.addEventListener("pointerdown", function (e) { if (e.target.closest("[data-eau]")) eauLong = setTimeout(function () { if (!doc) return; eauZero = true; doc.eau = 0; garde(); rend(); dire("Eau remise à zéro."); }, 700); });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (t) { vue.addEventListener(t, function () { clearTimeout(eauLong); }); });
    vue.addEventListener("contextmenu", function (e) { if (e.target.closest("[data-eau]")) e.preventDefault(); });
    onglet = "jour"; tous = null;
    chargeJour(cle(new Date())).then(rend).catch(function (e) { vue.querySelector(".kcC").innerHTML = '<p class="kcVide">' + esc(e.message) + '</p>'; });
  }
  function fermer() { if (!vue) return; var v = vue; vue = null; v.classList.remove("on"); document.documentElement.classList.remove("kcOuvert"); setTimeout(function () { v.remove(); }, 200); if (jour !== cle(new Date())) chargeJour(cle(new Date())).then(majTuile).catch(function () {}); }
  document.addEventListener("mousedown", function (e) {
    var b = e.target.closest && e.target.closest(".kcFond button, .kcVue button");
    var ae = document.activeElement;
    if (b && ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && ae.closest(".kcFond, .kcVue")) e.preventDefault();
  }, true);
  // filet : si le clavier qui se ferme fait perdre le clic (écran qui bouge sous le doigt), on rejoue le clic sur le bouton appuyé
  var appui = null;
  document.addEventListener("pointerdown", function (e) { var b = e.target.closest && e.target.closest(".kcFond button"); appui = b ? { b: b, t: Date.now(), clic: false } : null; }, true);
  document.addEventListener("click", function (e) { if (appui && e.target.closest && e.target.closest("button") === appui.b) appui.clic = true; }, true);
  document.addEventListener("pointerup", function (e) {
    var a = appui; if (!a || Date.now() - a.t > 800) return;
    setTimeout(function () { if (appui === a && !a.clic && a.b.isConnected && !a.b.disabled) { a.clic = true; a.b.click(); } }, 450);
  }, true);
  window.__caloriesML = { ouvrir: ouvrir, totalJour: function () { return doc ? totaux(doc.items) : null; } };
  // Semaine des calories pour la fiche du vendredi (15/12/2026) : 7 jours finissant le jour « fin » (AAAA-MM-JJ), et l'objectif du coaching.
  window.__caloriesSemaineML = function (fin) {
    var p = String(fin || "").split("-"), d = p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]) : new Date(), cles = [];
    for (var i = 6; i >= 0; i--) { var x = new Date(d); x.setDate(d.getDate() - i); cles.push(cle(x)); }
    return connecte().then(function () { return Promise.all(cles.map(function (k) { return lireDoc("repas-" + k); })); }).then(function (docs) {
      var obj = null; try { obj = coaching().objectif || null; } catch (e) {}
      return { obj: obj, jours: cles.map(function (k, i) { var r = docs[i], n = r && r.items && r.items.length; return { cle: k, kcal: n ? Math.round(totaux(r.items).k) : null, jeune: !!(r && r.jeune) }; }) };
    });
  };

  function brancher() {
    var b = document.getElementById("btnCalories"); if (!b || b.dataset.kc) return; b.dataset.kc = 1;
    b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); ouvrir(); });
    var s = b.querySelector(".s"); if (s && /Bientôt/.test(s.textContent)) s.textContent = "Ta journée";
    setTimeout(function () { chargeJour(cle(new Date())).then(majTuile).catch(function () {}); }, 3500);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", brancher); else brancher();
  setTimeout(brancher, 2000);
})();
