/// <reference path="../pb_data/types.d.ts" />
// Notifications du site (inspiré du module d'Antoine, refait) :
//  1. présence réelle, 2. achats, 3. renouvellements de coaching.
// Vrais chiffres seulement. Prénom seul (jamais le nom de famille ni la ville) si le réglage « achats_prenom » est allumé,
// frères et sœurs pareil (Sami, 17/12 : « on s'en fout, c'est des prénoms »). Tout est coupé si le réglage « achats_recents » est éteint.

// Présence : un signal par onglet ouvert toutes les 60 s. Empreinte = hachage de l'IP + navigateur + jour,
// gardée en mémoire 20 minutes, jamais en base, jamais en cookie.
routerAdd("POST", "/api/ml/presence", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (L.reglage("achats_recents", false) !== true) return e.json(200, { count: 0 });
  const FEN = 20 * 60 * 1000, now = Date.now();
  const jour = new Date().toISOString().slice(0, 10);
  const cle = $security.sha256(e.realIP() + "|" + (e.request.header.get("User-Agent") || "") + "|" + jour).slice(0, 24);
  let vus = {};
  try { vus = JSON.parse($app.store().get("ml_presence") || "{}"); } catch (_) { vus = {}; }
  vus[cle] = now;
  let n = 0;
  for (const k of Object.keys(vus)) { if (now - vus[k] > FEN) delete vus[k]; else n++; }
  $app.store().set("ml_presence", JSON.stringify(vus));
  const seuil = Math.max(2, Number(L.reglage("presence_seuil", 15)) || 15);
  // En dessous du seuil, le chiffre ne sort pas du serveur.
  return e.json(200, { count: n >= seuil ? n : 0, minutes: 20 });
});

routerAdd("GET", "/api/ml/achats-recents", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (L.reglage("achats_recents", false) !== true) return e.json(200, { achats: [] });
  const jours = Math.max(1, Math.min(60, Number(L.reglage("achats_recents_jours", 14)) || 14));
  const depuis = new Date(Date.now() - jours * 86400000).toISOString().replace("T", " ");
  let cmds = [];
  try { cmds = $app.findRecordsByFilter("commandes", "statut = 'payee' && created >= {:d}", "-created", 60, 0, { d: depuis }); } catch (_) {}
  const vus = {}, out = [];
  const avecPrenom = L.reglage("achats_prenom", true) === true;
  for (const c of cmds) {
    let p;
    try { p = $app.findRecordById("produits", c.getString("produit")); } catch (_) { continue; }
    if (p.getBool("cache")) continue; // produit caché (Premium) : jamais montré

    if (p.getString("statut") !== "publie" || p.getString("type") === "rendez-vous") continue;
    const lot = (c.getString("panier") || c.id) + p.id;
    if (vus[lot]) continue; vus[lot] = 1;
    // Renouvellement : un coaching déjà payé auparavant par le même membre (ou le même mail).
    let renouv = false;
    if (p.getString("type") === "coaching") {
      try {
        const qui = c.getString("membre") ? "membre = {:m}" : "email = {:m}";
        const avant = $app.findRecordsByFilter("commandes", "statut = 'payee' && produit = {:p} && created < {:c} && " + qui, "", 1, 0,
          { p: p.id, c: c.getString("created"), m: c.getString("membre") || c.getString("email") });
        renouv = avant.length > 0;
      } catch (_) {}
    }
    const t = new Date(c.getString("created").replace(" ", "T")).getTime();
    let qui = "";
    if (c.getString("membre")) {
      try {
        const mb = $app.findRecordById("membres", c.getString("membre"));
        if (avecPrenom) {
          const pr = (mb.getString("nom").trim().split(/\s+/)[0] || "").replace(/[^A-Za-zÀ-ÿ'-]/g, "");
          if (pr.length >= 2 && pr.length <= 20) qui = pr.charAt(0).toUpperCase() + pr.slice(1).toLowerCase();
        }
      } catch (_) {}
    }
    out.push({ qui: qui, id: $security.sha256(c.id).slice(0, 12), produit: p.getString("nom"), type: p.getString("type"), page: p.getString("page"),
      renouvellement: renouv, secondes: Math.max(60, Math.round((Date.now() - t) / 1000)) });
    if (out.length >= 30) break;
  }
  // Inscriptions aux mails privés (jamais de nom : le formulaire n'en demande pas).
  try {
    const ab = $app.findRecordsByFilter("abonnes", "desabonne != true && created >= {:d}", "-created", 15, 0, { d: depuis });
    for (const a of ab) {
      const t = new Date(a.getString("created").replace(" ", "T")).getTime();
      out.push({ id: $security.sha256(a.id).slice(0, 12), type: "inscription", produit: "les mails privés", page: "newsletter.html", qui: "",
        renouvellement: false, secondes: Math.max(60, Math.round((Date.now() - t) / 1000)) });
    }
  } catch (_) {}
  out.sort((x, y) => x.secondes - y.secondes);
  e.response.header().set("Cache-Control", "public, max-age=120");
  return e.json(200, { achats: out });
});
