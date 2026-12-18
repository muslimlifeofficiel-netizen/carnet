/// <reference path="../pb_data/types.d.ts" />
// Site Muslim Life : routes publiques et espace membre (14/12/2026).
// Chaque route recharge site_lib.js (les hooks PocketBase tournent dans des contextes séparés).

// ---------- Espace membre ----------

// Le membre connecté et ses produits.
routerAdd("GET", "/api/ml/moi", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const m = L.membre(e);
  if (!m) return L.erreur(e, 401, "Connexion requise.");
  const acces = $app.findRecordsByFilter("acces", "membre = {:m} && actif = true", "-created", 100, 0, { m: m.id });
  const produits = [];
  for (const a of acces) {
    const fin = a.getString("fin");
    if (fin && new Date(fin.replace(" ", "T")) < new Date()) continue;
    let p;
    try { p = $app.findRecordById("produits", a.getString("produit")); } catch (_) { continue; }
    if (!p.getBool("actif")) continue;
    const item = { slug: p.getString("slug"), nom: p.getString("nom"), type: p.getString("type"), fin: fin || null, image: p.getString("image") };
    if (p.getString("type") === "live") { item.live_date = p.getString("live_date") || null; item.live_lien = p.getString("live_lien") || ""; }
    item.lecons = $app.findRecordsByFilter("lecons", "produit = {:p}", "", 2000, 0, { p: p.id }).length;
    item.faites = item.lecons ? $app.findRecordsByFilter("progression", "membre = {:m} && lecon.produit = {:p} && faite = true", "", 2000, 0, { m: m.id, p: p.id }).length : 0;
    try { const av = $app.findFirstRecordByFilter("avis", "membre = {:m} && produit = {:p}", { m: m.id, p: p.id }); item.avis = { note: av.getInt("note"), statut: av.getString("statut") }; } catch (_) { item.avis = null; }
    if (p.getString("type") === "rendez-vous" && p.getString("lien_reservation")) item.reservation = p.getString("lien_reservation");
    produits.push(item);
  }
  let docs = 0; try { docs = $app.countRecords("documents", $dbx.exp("membre = {:m}", { m: m.id })); } catch (_) {}
  return e.json(200, { email: m.email(), nom: m.getString("nom"), admin: m.getBool("admin"), produits,
    bienvenue: String(L.reglage("bienvenue", "") || ""), liens: L.reglage("liens_espace", []) || [], documents: docs,
    email_en_attente: m.getString("email_nouvelle") && m.getString("email_jeton_fin") && new Date(m.getString("email_jeton_fin").replace(" ", "T")) > new Date() ? m.getString("email_nouvelle") : "" });
});

// Changer son nom affiché.
routerAdd("POST", "/api/ml/moi", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const m = L.membre(e);
  if (!m) return L.erreur(e, 401, "Connexion requise.");
  const b = e.requestInfo().body || {};
  const nom = String(b.nom || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 80);
  m.set("nom", nom);
  $app.save(m);
  return e.json(200, { ok: true });
});

// Le plan d'une formation : sections, titres des leçons, leçons faites.
routerAdd("GET", "/api/ml/formation/{slug}", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const m = L.membre(e);
  if (!m) return L.erreur(e, 401, "Connexion requise.");
  const p = L.produitParSlug(e.request.pathValue("slug"));
  if (!p) return L.erreur(e, 404, "Formation introuvable.");
  const ok = L.aAcces(m.id, p.id);
  const sections = $app.findRecordsByFilter("sections", "produit = {:p}", "ordre,created", 200, 0, { p: p.id });
  const debut = ok ? L.debutAcces(m.id, p.id) : 0;
  const suivi = {};
  if (ok) {
    for (const g of $app.findRecordsByFilter("progression", "membre = {:m} && lecon.produit = {:p}", "", 2000, 0, { m: m.id, p: p.id })) {
      suivi[g.getString("lecon")] = { faite: g.getBool("faite"), secondes: g.getInt("secondes") };
    }
  }
  const plan = sections.map((s) => {
    const ouvre = debut && s.getInt("delai_jours") ? debut + s.getInt("delai_jours") * 86400000 : 0;
    const libre = !ouvre || ouvre <= Date.now();
    return {
      titre: s.getString("titre"), ouvre_le: libre ? null : new Date(ouvre).toISOString(),
      lecons: $app.findRecordsByFilter("lecons", "section = {:s}", "ordre,created", 500, 0, { s: s.id }).map((l) => {
        const x = suivi[l.id] || {};
        return { id: l.id, titre: l.getString("titre"), ouverte: (ok && libre) || l.getBool("apercu"), faite: !!x.faite, secondes: x.secondes || 0, duree: l.getInt("duree") };
      }),
    };
  });
  const E = require(`${__hooks}/espace_lib.js`);
  return e.json(200, { slug: p.getString("slug"), nom: p.getString("nom"), type: p.getString("type"), acces: ok, page: p.getString("page"), sections: plan, certificat: p.getBool("certificat"),
    ressources: ok ? E.ressources(m, p.id, "") : [] });
});

// Une leçon complète, seulement avec un accès valide (ou si c'est un aperçu).
routerAdd("GET", "/api/ml/lecon/{id}", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const m = L.membre(e);
  if (!m) return L.erreur(e, 401, "Connexion requise.");
  let l;
  try { l = $app.findRecordById("lecons", e.request.pathValue("id")); } catch (_) { return L.erreur(e, 404, "Leçon introuvable."); }
  if (!l.getBool("apercu") && !L.aAcces(m.id, l.getString("produit"))) return L.erreur(e, 403, "Cette leçon fait partie d'une formation que tu n'as pas encore.");
  if (!l.getBool("apercu") && l.getString("section")) {
    try {
      const sec = $app.findRecordById("sections", l.getString("section")), dj = sec.getInt("delai_jours");
      if (dj) { const ouvre = L.debutAcces(m.id, l.getString("produit")) + dj * 86400000; if (ouvre > Date.now()) return L.erreur(e, 403, "Ce module s'ouvre le " + L.dateFr(ouvre) + "."); }
    } catch (_) {}
  }
  // Jeton de fichier court (3 minutes) pour télécharger les pièces jointes protégées.
  let jeton = "";
  try { jeton = m.newFileToken(); } catch (_) {}
  const fichiers = l.getStringSlice("fichiers").map((f) => ({
    nom: f.replace(/_[a-z0-9]{10}(\.[^.]+)$/i, "$1"),
    url: "/api/files/" + l.collection().id + "/" + l.id + "/" + encodeURIComponent(f) + "?token=" + jeton,
  }));
  let g = null;
  try { g = $app.findFirstRecordByFilter("progression", "membre = {:m} && lecon = {:l}", { m: m.id, l: l.id }); } catch (_) {}
  const E = require(`${__hooks}/espace_lib.js`);
  return e.json(200, {
    id: l.id, titre: l.getString("titre"), video: l.getString("video"), contenu: l.getString("contenu"), duree: l.getInt("duree"),
    fichiers, faite: !!(g && g.getBool("faite")), secondes: g ? g.getInt("secondes") : 0,
    ressources: E.ressources(m, l.getString("produit"), l.id),
  });
});

// Progression d'une leçon. Deux usages :
// - à la main : { lecon, faite: true|false } (bouton « Terminer »)
// - par le lecteur vidéo : { lecon, secondes, duree, ouverte, commencee } toutes les 30 s ;
//   à 25 % la date « quart » est posée (preuve d'usage du contenu), à 90 % la leçon passe faite.
routerAdd("POST", "/api/ml/progression", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const m = L.membre(e);
  if (!m) return L.erreur(e, 401, "Connexion requise.");
  const b = e.requestInfo().body || {};
  let l;
  try { l = $app.findRecordById("lecons", String(b.lecon || "")); } catch (_) { return L.erreur(e, 404, "Leçon introuvable."); }
  if (!l.getBool("apercu") && !L.aAcces(m.id, l.getString("produit"))) return L.erreur(e, 403, "Accès refusé.");
  const maintenant = new Date().toISOString().replace("T", " ");
  let g = null;
  try { g = $app.findFirstRecordByFilter("progression", "membre = {:m} && lecon = {:l}", { m: m.id, l: l.id }); } catch (_) {}
  if (!g) { g = new Record($app.findCollectionByNameOrId("progression")); g.set("membre", m.id); g.set("lecon", l.id); }
  // durée : apprise du lecteur à la première lecture si l'admin ne l'a pas saisie
  const d = Math.floor(Number(b.duree) || 0);
  if (d > 0 && d < 36000 && !l.getInt("duree")) { l.set("duree", d); $app.save(l); }
  const duree = l.getInt("duree") || d;
  if (b.ouverte && !g.getString("ouverte")) g.set("ouverte", maintenant);
  if (typeof b.secondes === "number" && isFinite(b.secondes)) {
    const sec = Math.max(0, Math.min(Math.floor(b.secondes), duree > 0 ? duree : 36000));
    if (sec > 0 && !g.getString("commencee")) g.set("commencee", maintenant);
    g.set("secondes", Math.max(g.getInt("secondes"), sec));
    if (duree > 0 && sec / duree >= 0.25 && !g.getString("quart")) g.set("quart", maintenant);
    if (duree > 0 && sec / duree >= 0.9 && !g.getBool("faite")) { g.set("faite", true); g.set("terminee", maintenant); }
  }
  if (b.faite === true && !g.getBool("faite")) { g.set("faite", true); g.set("terminee", maintenant); }
  if (b.faite === false) { g.set("faite", false); g.set("terminee", ""); }
  $app.save(g);
  return e.json(200, { ok: true, faite: g.getBool("faite"), secondes: g.getInt("secondes") });
});

// ---------- Vente ----------

// Prix d'un produit vendu en ligne (pour le choix 1 fois / 3 fois). Rien pour le Premium.
// Avec une campagne en cours : prix remisé, prix de référence (le plus bas des 30 jours avant la campagne).
routerAdd("GET", "/api/ml/produit/{slug}", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const E = require(`${__hooks}/espace_lib.js`);
  const p = L.produitParSlug(e.request.pathValue("slug"));
  if (!E.vendable(p, (e.requestInfo().query || {}).cle)) return L.erreur(e, 404, "Produit introuvable.");
  const x = E.prix(p);
  const m = L.membre(e);
  return e.json(200, { slug: p.getString("slug"), nom: p.getString("nom"), type: p.getString("type"), prix: x.prix, prix_3x: x.prix_3x, nb_echeances: x.prix_3x ? (p.getInt("nb_echeances") || 3) : 0,
    catalogue: x.catalogue, reference: x.reference, campagne: x.campagne, codes: L.reglage("codes_actifs", false) === true, panier: E.enPanier(p),
    attente: p.getBool("liste_attente"), places: E.placesRestantes(p), cadeaux: L.reglage("cadeaux", false) === true,
    ouvre_le: p.getString("vente_debut") && new Date(p.getString("vente_debut").replace(" ", "T")) > new Date() ? p.getString("vente_debut") : null,
    live: p.getString("type") === "live" ? { date: p.getString("live_date") || null } : null,
    upsells: E.upsells([p.id], m ? m.id : "").map((u) => ({ slug: u.slug, nom: u.nom, type: u.type, texte: u.texte, prix: u.prix, catalogue: u.catalogue })) });
});

// Upsells proposés pour un panier : GET /api/ml/upsells?produits=a,b
routerAdd("GET", "/api/ml/upsells", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const E = require(`${__hooks}/espace_lib.js`);
  const slugs = String((e.requestInfo().query || {}).produits || "").split(",").slice(0, 10);
  const ids = slugs.map((sl) => L.produitParSlug(sl)).filter(Boolean).map((p) => p.id);
  const m = L.membre(e);
  return e.json(200, { upsells: E.upsells(ids, m ? m.id : "").map((u) => ({ slug: u.slug, nom: u.nom, type: u.type, texte: u.texte, prix: u.prix, catalogue: u.catalogue })) });
});

// Vérifie un code promo pour un produit (seulement si les codes sont allumés dans les réglages).
routerAdd("GET", "/api/ml/code", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const E = require(`${__hooks}/espace_lib.js`);
  const q = e.requestInfo().query || {};
  const p = L.produitParSlug(q.produit);
  if (!E.vendable(p, q.cle)) return L.erreur(e, 404, "Produit introuvable.");
  const c = L.codeValable(q.code, p.id);
  if (!c) return L.erreur(e, 404, "Ce code n'est pas valable.");
  const x = E.prix(p);
  const n = p.getInt("nb_echeances") || 3;
  if (c.getBool("premiere_echeance")) return e.json(200, { code: c.getString("code"), une_fois: x.prix - L.remise(c, x.prix, 1), trois_fois: x.prix_3x, premiere: x.prix_3x ? x.prix_3x - L.remise(c, x.prix_3x, 1) : 0, nb_echeances: n });
  return e.json(200, { code: c.getString("code"), une_fois: x.prix - L.remise(c, x.prix, 1), trois_fois: x.prix_3x ? x.prix_3x - L.remise(c, x.prix_3x, n) : 0, nb_echeances: n });
});

// Ouvre une page de paiement Stripe. Le prix vient toujours de la base, jamais du navigateur.
// Un produit : { produit, mode, code, ref, source }. Un panier : { produits: [slugs], ref, source } (en une fois).
routerAdd("POST", "/api/ml/paiement", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const E = require(`${__hooks}/espace_lib.js`);
  const b = e.requestInfo().body || {};
  const panier = Array.isArray(b.produits);
  const slugs = panier ? b.produits.map(String).filter((x, i, t) => t.indexOf(x) === i).slice(0, 10) : [String(b.produit || "")];
  if (!slugs.length) return L.erreur(e, 400, "Panier vide.");
  const prods = [];
  for (const sl of slugs) {
    const p = L.produitParSlug(sl);
    if (!E.vendable(p, panier ? "" : b.cle)) return L.erreur(e, 404, "Ce produit ne se vend pas en ligne.");
    if (panier && !E.enPanier(p)) return L.erreur(e, 400, p.getString("nom") + " se paie seul, hors panier.");
    prods.push(p);
  }
  const mode = !panier && b.mode === "trois_fois" ? "trois_fois" : "une_fois";
  // Upsells cochés : seulement en une fois, au prix réservé à l'achat, jamais deux fois le même produit.
  const prixUpsell = {};
  if (mode === "une_fois" && Array.isArray(b.upsells) && b.upsells.length) {
    const mm = L.membre(e);
    const dispo = E.upsells(prods.map((p) => p.id), mm ? mm.id : "");
    for (const sl of b.upsells.map(String).slice(0, 5)) {
      const u = dispo.filter((x) => x.slug === sl)[0];
      if (!u) return L.erreur(e, 400, "Cette offre n'est plus disponible. Recharge la page.");
      if (prixUpsell[u.id]) continue;
      prods.push($app.findRecordById("produits", u.id));
      prixUpsell[u.id] = u.prix;
    }
  }
  if (mode === "trois_fois" && prods[0].getInt("prix_3x") <= 0) return L.erreur(e, 400, "Ce produit ne se paie pas en plusieurs fois.");
  for (const p of prods) {
    if (p.getBool("liste_attente")) return L.erreur(e, 400, p.getString("nom") + " n'est pas encore ouvert : inscris-toi sur la liste d'attente.");
    if (E.placesRestantes(p) === 0) return L.erreur(e, 400, p.getString("nom") + " est complet.");
    if (p.getString("vente_debut") && new Date(p.getString("vente_debut").replace(" ", "T")) > new Date()) return L.erreur(e, 400, p.getString("nom") + " ouvre le " + L.dateFr(new Date(p.getString("vente_debut").replace(" ", "T")).getTime()) + ".");
  }
  const nbE = mode === "trois_fois" ? (prods[0].getInt("nb_echeances") || 3) : 0;
  let email = "";
  const m = L.membre(e);
  if (m) email = m.email();
  else if (b.email) { email = L.emailPropre(b.email); if (!email) return L.erreur(e, 400, "Adresse e-mail invalide."); }
  if (!$os.getenv("STRIPE_SECRET")) return L.erreur(e, 503, "Le paiement en ligne ouvre très bientôt. Écris-nous sur la page Appel Bilan en attendant.");

  // Contenu numérique (formations, guides) : accès immédiat demandé et renonciation à la rétractation, cochés par le client.
  const numerique = prods.some((p) => ["formation", "guide"].indexOf(p.getString("type")) >= 0);
  if (numerique && b.renonciation !== true) return L.erreur(e, 400, "Coche la case d'accès immédiat pour continuer.");
  let codeRec = !panier && b.code ? L.codeValable(b.code, prods[0].id) : null;
  if (codeRec && codeRec.getBool("un_par_client")) {
    const qui = L.emailPropre(b.email || (L.membre(e) ? L.membre(e).getString("email") : ""));
    try { if (qui && $app.findRecordsByFilter("commandes", "email = {:e} && code_promo = {:c} && statut = 'payee'", "", 1, 0, { e: qui, c: codeRec.getString("code") }).length) return L.erreur(e, 400, "Ce code a déjà été utilisé avec cette adresse."); } catch (_) {}
  }
  if (!panier && b.code && !codeRec) return L.erreur(e, 400, "Ce code n'est pas valable.");
  const aff = L.affilieParCode(b.ref);
  const source = String(b.source || "").toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 80);
  let remPremiere = 0;
  // Cadeau : le produit est ouvert au compte du bénéficiaire (réglage « cadeaux »).
  let cadeau = null;
  if (b.cadeau && L.reglage("cadeaux", false) === true) {
    const ce = L.emailPropre(b.cadeau.email);
    if (!ce) return L.erreur(e, 400, "Adresse de la personne à qui tu offres : invalide.");
    cadeau = { email: ce, prenom: String(b.cadeau.prenom || "").trim().slice(0, 60), message: String(b.cadeau.message || "").trim().slice(0, 600) };
  }
  const lot = prods.length > 1 ? "pan" + $security.randomStringWithAlphabet(17, "abcdefghijklmnopqrstuvwxyz0123456789") : "";
  const base = L.siteUrl();
  const cmds = [];
  const prm = {
    "mode": mode === "trois_fois" ? "subscription" : "payment",
    "locale": "fr",
    "success_url": "",
    // Annulation chez Stripe : retour sur la page de commande, panier intact.
    "expires_at": String(Math.floor(Date.now() / 1000) + 3600),
    "cancel_url": base + "/commande.html?" + (panier ? "panier=1" : "produit=" + encodeURIComponent(prods[0].getString("slug")) + (b.cle && !prods[0].getBool("vente_en_ligne") ? "&cle=" + encodeURIComponent(String(b.cle).slice(0, 64)) : "")),

    "consent_collection[terms_of_service]": "required",
    "custom_text[terms_of_service_acceptance][message]": "J'accepte les [conditions générales de vente](" + base + "/cgv.html).",
  };
  prods.forEach((p, i) => {
    const estUpsell = !!prixUpsell[p.id];
    const x = estUpsell ? { prix: prixUpsell[p.id], prix_3x: 0, campagne: null } : E.prix(p);
    const base_montant = mode === "trois_fois" ? x.prix_3x : x.prix;
    const rem = estUpsell || (codeRec && codeRec.getBool("premiere_echeance") && mode === "trois_fois") ? 0 : L.remise(codeRec, base_montant, mode === "trois_fois" ? nbE : 1);
    if (!estUpsell && codeRec && codeRec.getBool("premiere_echeance") && mode === "trois_fois") remPremiere = L.remise(codeRec, base_montant, 1);
    const cmd = new Record($app.findCollectionByNameOrId("commandes"));
    cmd.set("email", email || "inconnu@commande.invalid");
    cmd.set("produit", p.id); cmd.set("mode", mode); cmd.set("statut", "en_attente");
    cmd.set("montant", base_montant - rem);
    cmd.set("prix_catalogue", mode === "trois_fois" ? p.getInt("prix_3x") : p.getInt("prix"));
    if (x.campagne) cmd.set("campagne", x.campagne.titre);
    if (codeRec) { cmd.set("code_promo", codeRec.getString("code")); cmd.set("remise", rem); }
    if (aff) cmd.set("affilie", aff.id);
    if (lot) cmd.set("panier", lot);
    if (estUpsell) cmd.set("upsell", true);
    if (cadeau) cmd.set("cadeau", cadeau);
    if (nbE) cmd.set("nb_echeances", nbE);
    if (source) cmd.set("source", source);
    if (numerique && ["formation", "guide"].indexOf(p.getString("type")) >= 0) cmd.set("renonciation", new Date().toISOString().replace("T", " "));
    $app.save(cmd);
    cmds.push(cmd);
    prm["line_items[" + i + "][quantity]"] = 1;
    prm["line_items[" + i + "][price_data][currency]"] = "eur";
    prm["line_items[" + i + "][price_data][product_data][name]"] = p.getString("nom") + (estUpsell ? " · offre réservée à cette commande" : "") + (mode === "trois_fois" ? " (" + nbE + " paiements mensuels, sans frais)" : "") + (codeRec && !estUpsell ? " · code " + codeRec.getString("code") : "") + (x.campagne ? " · " + x.campagne.titre : "");
    prm["line_items[" + i + "][price_data][unit_amount]"] = base_montant - rem;
    if (mode === "trois_fois") prm["line_items[" + i + "][price_data][recurring][interval]"] = "month";
  });
  const ref = lot || cmds[0].id;
  if (remPremiere > 0) {
    try { const cp = L.stripe("POST", "coupons", { amount_off: String(remPremiere), currency: "eur", duration: "once", max_redemptions: "1", name: "Code " + codeRec.getString("code") }); prm["discounts[0][coupon]"] = cp.id; }
    catch (err) { return L.erreur(e, 502, "Le paiement n'a pas pu s'ouvrir. Réessaie dans un instant."); }
  }
  prm["client_reference_id"] = ref;
  prm["success_url"] = base + "/merci.html?c=" + ref;
  prm["metadata[commande]"] = ref;
  prm["metadata[produit]"] = slugs.join(",").slice(0, 400);
  if (email) prm["customer_email"] = email;
  if (mode === "trois_fois") prm["subscription_data[metadata][commande]"] = ref;
  else prm["payment_intent_data[metadata][commande]"] = ref;
  try {
    const s = L.stripe("POST", "checkout/sessions", prm);
    for (const c of cmds) { c.set("stripe_session", s.id); $app.save(c); }
    return e.json(200, { url: s.url });
  } catch (err) {
    $app.logger().error("paiement : session Stripe refusée", "erreur", String(err));
    for (const c of cmds) { c.set("statut", "echouee"); $app.save(c); }
    return L.erreur(e, 502, "Le paiement n'a pas pu s'ouvrir. Réessaie dans un instant.");
  }
});

// Notifications de Stripe : signature vérifiée, chaque événement traité une seule fois.
routerAdd("POST", "/api/ml/stripe", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const brut = toString(e.request.body, 1048576);
  if (!L.signatureStripeOk(brut, e.request.header.get("Stripe-Signature"))) return L.erreur(e, 400, "Signature invalide.");
  let evt;
  try { evt = JSON.parse(brut); } catch (_) { return L.erreur(e, 400, "Corps invalide."); }

  const vus = $app.findCollectionByNameOrId("stripe_evenements");
  try {
    $app.findFirstRecordByFilter("stripe_evenements", "evt = {:i}", { i: String(evt.id) });
    return e.json(200, { deja: true });
  } catch (_) {}

  const o = (evt.data && evt.data.object) || {};
  $app.runInTransaction((tx) => {
    const trace = new Record(vus); trace.set("evt", String(evt.id)); trace.set("type", String(evt.type)); tx.save(trace);
    const cmdPar = (filtre, v) => { try { return tx.findFirstRecordByFilter("commandes", filtre, { v: String(v || "") }); } catch (_) { return null; } };

    if (evt.type === "checkout.session.completed" || evt.type === "checkout.session.async_payment_succeeded") {
      if (o.payment_status !== "paid") return; // paiement différé : on attend async_payment_succeeded
      const ref = String(o.client_reference_id || "");
      let lot = [];
      if (/^pan[a-z0-9]{17}$/.test(ref)) { try { lot = tx.findRecordsByFilter("commandes", "panier = {:v}", "created", 20, 0, { v: ref }); } catch (_) {} }
      else { const c1 = cmdPar("id = {:v}", ref); if (c1) lot = [c1]; }
      lot = lot.filter((c) => c.getString("statut") !== "payee");
      if (!lot.length) return;
      const email = (o.customer_details && o.customer_details.email) || o.customer_email || "";
      const em = L.emailPropre(email);
      if (!em) { $app.logger().error("stripe : commande payée sans e-mail exploitable", "commande", ref); return; }
      let mb = (() => { try { return tx.findAuthRecordByEmail("membres", em); } catch (_) {
        const r = new Record(tx.findCollectionByNameOrId("membres"));
        r.setEmail(em); r.setPassword($security.randomString(48)); r.setVerified(true); r.setEmailVisibility(true); r.set("source", "achat"); tx.save(r); return r; } })();
      const noms = [], cadeaux = [];
      let totalPaye = 0;
      for (const cmd of lot) {
        const p = tx.findRecordById("produits", cmd.getString("produit"));
        noms.push(p.getString("nom"));
        cmd.set("email", em); cmd.set("membre", mb.id); cmd.set("statut", "payee");
        if (o.payment_intent) cmd.set("stripe_paiement", String(o.payment_intent));
        if (o.subscription) { cmd.set("stripe_abonnement", String(o.subscription)); cmd.set("echeances_payees", 1); cmd.set("echeance_derniere", new Date().toISOString().replace("T", " ")); cmd.set("echeancier", [{ date: new Date().toISOString(), montant: Number(o.amount_total) || cmd.getInt("montant") }]); }
        // un seul article : le total de Stripe ; un panier : le montant de chaque ligne
        const paye = lot.length === 1 && typeof o.amount_total === "number" ? o.amount_total : cmd.getInt("montant");
        totalPaye += paye;
        cmd.set("total_paye", paye);
        if (cmd.getString("affilie")) {
          try { const af = tx.findRecordById("affilies", cmd.getString("affilie")); cmd.set("commission", Math.round(paye * af.getFloat("commission") / 100)); } catch (_) {}
        }
        tx.save(cmd);
        if (cmd.getString("code_promo")) {
          try { const cr = tx.findFirstRecordByFilter("codes", "code = {:c}", { c: cmd.getString("code_promo") }); cr.set("utilisations", cr.getInt("utilisations") + 1); tx.save(cr); } catch (_) {}
        }
        // accès (même logique que site_lib.ouvrirAcces, dans la transaction)
        const poser = (prod, src) => {
          let a;
          try { a = tx.findFirstRecordByFilter("acces", "membre = {:m} && produit = {:p}", { m: mb.id, p: prod.id }); }
          catch (_) { a = new Record(tx.findCollectionByNameOrId("acces")); a.set("membre", mb.id); a.set("produit", prod.id); }
          const d = prod.getInt("duree_jours");
          if (!(a.getBool("actif") && !a.getString("fin"))) a.set("fin", d > 0 ? new Date(Date.now() + d * 86400000).toISOString().replace("T", " ") : "");
          a.set("actif", true); a.set("source", src); a.set("commande", cmd.id); tx.save(a);
        };
        let pour = mb, cad = null;
        try { cad = JSON.parse(cmd.getString("cadeau") || "null"); } catch (_) {}
        if (cad && cad.email) {
          pour = (() => { try { return tx.findAuthRecordByEmail("membres", cad.email); } catch (_) {
            const r = new Record(tx.findCollectionByNameOrId("membres"));
            r.setEmail(cad.email); r.setPassword($security.randomString(48)); r.setVerified(true); r.setEmailVisibility(true); r.set("source", "cadeau"); if (cad.prenom) r.set("nom", cad.prenom); tx.save(r); return r; } })();
          cadeaux.push({ email: cad.email, prenom: cad.prenom, message: cad.message, produit: p.getString("nom") });
        }
        const mbSauve = mb; mb = pour;
        poser(p, cad && cad.email ? "cadeau" : "achat");
        for (const id of p.getStringSlice("contient")) { try { poser(tx.findRecordById("produits", id), cad && cad.email ? "cadeau" : "pack"); } catch (_) {} }
        mb = mbSauve;
      }
      for (const cg of cadeaux) {
        L.envoyerMail(cg.email, "On t'offre " + cg.produit,
          "Salam alaykoum" + (cg.prenom ? " " + cg.prenom : "") + ",\n\nQuelqu'un t'offre " + cg.produit + " sur Muslim Life." +
          (cg.message ? "\n\nSon message :\n« " + cg.message + " »" : "") +
          "\n\nTon accès est ouvert. Pour entrer dans ton espace :\n" + L.siteUrl() + "/connexion.html\n\nTu tapes cette adresse e-mail, tu reçois un code, et c'est bon.\n\nIbn Jawad\nMuslim Life");
      }
      const nomsTxt = noms.join(", ");
      const url = L.siteUrl();
      L.envoyerMail(em, "Ton accès à " + nomsTxt + " est ouvert",
        "Salam alaykoum,\n\nTon paiement est bien reçu. Ton accès à " + nomsTxt + " est ouvert.\n\n" +
        "Pour entrer dans ton espace :\n" + url + "/connexion.html\n\nTu tapes ton adresse e-mail, tu reçois un code, et c'est bon.\n\n" +
        "Ton reçu de paiement est dans ton espace, onglet Mes paiements.\n\nIbn Jawad\nMuslim Life");
      if (L.reglage("alerte_ventes", true) === true) {
        const c0 = lot[0];
        const txt = "Nouvelle vente : " + nomsTxt + "\nMontant : " + (totalPaye / 100).toFixed(2).replace(".", ",") + " €" +
          (c0.getString("mode") === "trois_fois" ? " (1re échéance sur " + (c0.getInt("nb_echeances") || 3) + ")" : "") + "\nClient : " + em +
          (c0.getString("code_promo") ? "\nCode : " + c0.getString("code_promo") : "") +
          (c0.getString("campagne") ? "\nCampagne : " + c0.getString("campagne") : "") +
          (c0.getString("source") ? "\nSource : " + c0.getString("source") : "") + "\n\nBack-office : " + url + "/admin.html";
        for (const a of L.adressesAdmins()) L.envoyerMail(a, "Nouvelle vente : " + nomsTxt, txt);
      }
      return;
    }

    // Paiement en plusieurs fois : chaque échéance payée est comptée ; à la dernière, l'abonnement s'arrête de lui-même.
    // Abonnement de la facture : champ « subscription » (anciennes versions de l'API) ou parent.subscription_details (depuis 2025-03).
    const abo = o.subscription || (o.parent && o.parent.subscription_details && o.parent.subscription_details.subscription) || "";
    if (evt.type === "invoice.paid" && abo && o.billing_reason === "subscription_cycle") {
      const cmd = cmdPar("stripe_abonnement = {:v}", abo);
      if (!cmd) return;
      const n = cmd.getInt("echeances_payees") + 1;
      const paye = typeof o.amount_paid === "number" ? o.amount_paid : cmd.getInt("montant");
      cmd.set("echeances_payees", n);
      let hist = []; try { hist = JSON.parse(cmd.getString("echeancier") || "[]"); } catch (_) {}
      if (!Array.isArray(hist)) hist = [];
      hist.push({ date: new Date().toISOString(), montant: Number(o.amount_paid) || cmd.getInt("montant") }); cmd.set("echeancier", hist);
      cmd.set("echeance_derniere", new Date().toISOString().replace("T", " "));
      cmd.set("echeance_en_echec", false);
      cmd.set("total_paye", cmd.getInt("total_paye") + paye);
      if (cmd.getString("affilie")) {
        try { const af = tx.findRecordById("affilies", cmd.getString("affilie")); cmd.set("commission", cmd.getInt("commission") + Math.round(paye * af.getFloat("commission") / 100)); } catch (_) {}
      }
      tx.save(cmd);
      if (n >= (cmd.getInt("nb_echeances") || 3)) {
        try { L.stripe("POST", "subscriptions/" + encodeURIComponent(abo), { cancel_at_period_end: "true" }); }
        catch (err) { $app.logger().error("stripe : arrêt après la dernière échéance impossible, à faire à la main", "abonnement", abo, "erreur", String(err)); }
      }
      return;
    }
    // Garde-fou : dès la 2e échéance payée de la commande, l'arrêt en fin de période est redemandé.
    if (evt.type === "customer.subscription.updated" && o.id) {
      const cmd = cmdPar("stripe_abonnement = {:v}", o.id);
      if (cmd && cmd.getInt("echeances_payees") >= (cmd.getInt("nb_echeances") || 3) && !o.cancel_at_period_end && o.status === "active") {
        try { L.stripe("POST", "subscriptions/" + encodeURIComponent(o.id), { cancel_at_period_end: "true" }); } catch (_) {}
      }
      return;
    }

    // Échéance refusée par la banque : signalée dans le back-office (Stripe réessaie de lui-même).
    if (evt.type === "invoice.payment_failed" && abo) {
      const cmd = cmdPar("stripe_abonnement = {:v}", abo);
      if (!cmd || cmd.getBool("echeance_en_echec")) return;
      cmd.set("echeance_en_echec", true); tx.save(cmd);
      let nom = ""; try { nom = tx.findRecordById("produits", cmd.getString("produit")).getString("nom"); } catch (_) {}
      for (const a of L.adressesAdmins()) L.envoyerMail(a, "Échéance refusée : " + nom,
        "Une échéance n'est pas passée.\nProduit : " + nom + "\nClient : " + cmd.getString("email") + "\nÉchéances payées : " + cmd.getInt("echeances_payees") + " sur " + (cmd.getInt("nb_echeances") || 3) +
        "\n\nStripe réessaie de lui-même. Le détail est dans le back-office, Ventes › Échéanciers.");
      return;
    }

    // Remboursement total : accès fermé.
    if (evt.type === "charge.refunded" && o.refunded === true && o.payment_intent) {
      let lot = [];
      try { lot = tx.findRecordsByFilter("commandes", "stripe_paiement = {:v}", "", 20, 0, { v: String(o.payment_intent) }); } catch (_) {}
      for (const cmd of lot) {
        cmd.set("statut", "remboursee"); cmd.set("commission", 0); tx.save(cmd);
        for (const a of tx.findRecordsByFilter("acces", "commande = {:c}", "", 50, 0, { c: cmd.id })) { a.set("actif", false); tx.save(a); }
      }
      return;
    }

    if (evt.type === "checkout.session.expired" || evt.type === "checkout.session.async_payment_failed") {
      const ref = String(o.client_reference_id || "");
      let lot = [];
      if (/^pan[a-z0-9]{17}$/.test(ref)) { try { lot = tx.findRecordsByFilter("commandes", "panier = {:v}", "", 20, 0, { v: ref }); } catch (_) {} }
      else { const c1 = cmdPar("id = {:v}", ref); if (c1) lot = [c1]; }
      const fermees = [];
      for (const cmd of lot) if (cmd.getString("statut") === "en_attente") { cmd.set("statut", evt.type.endsWith("expired") ? "annulee" : "echouee"); tx.save(cmd); fermees.push(cmd); }
      // Panier abandonné : un mail, comme Podia, si le réglage est allumé.
      if (fermees.length && evt.type.endsWith("expired") && L.reglage("panier_relance", false) === true) {
        const em = L.emailPropre(fermees[0].getString("email") || (o.customer_details && o.customer_details.email) || o.customer_email || "");
        if (em) {
          const ids = fermees.map((c) => c.getString("produit"));
          let deja = false;
          // Pas de relance si la personne a acheté depuis, ou a déjà été relancée cette semaine.
          try {
            const sem = new Date(Date.now() - 7 * 86400000).toISOString().replace("T", " ");
            const r1 = tx.findRecordsByFilter("commandes", "email = {:e} && (statut = 'payee' && created >= {:d} || relance_panier >= {:s})", "", 50, 0, { e: em, d: fermees[0].getString("created"), s: sem });
            deja = r1.some((c) => c.getString("statut") !== "payee" || ids.indexOf(c.getString("produit")) >= 0);
          } catch (_) {}
          if (!deja) {
            const noms = ids.map((id) => { try { return tx.findRecordById("produits", id).getString("nom"); } catch (_) { return ""; } }).filter(Boolean);
            const lien = L.siteUrl() + "/commande.html?" + (fermees.length > 1 ? "panier=1" : "produit=" + encodeURIComponent(tx.findRecordById("produits", ids[0]).getString("slug")));
            L.envoyerMail(em, "Ta commande t'attend",
              "Salam alaykoum,\n\nTu as commencé une commande sans aller au bout : " + noms.join(", ") + ".\n\n" +
              "Si c'est un souci de paiement ou une question, réponds à ce mail, je te réponds.\n\n" +
              "Si tu veux la reprendre, elle est ici :\n" + lien + "\n\nIbn Jawad\nMuslim Life");
            const maintenant = new Date().toISOString().replace("T", " ");
            for (const c of fermees) { c.set("relance_panier", maintenant); tx.save(c); }
          }
        }
      }
    }
  });
  return e.json(200, { ok: true });
});

// Page « merci » : dit seulement si la commande (ou le panier) est payée (aucune donnée personnelle renvoyée).
routerAdd("GET", "/api/ml/commande/{id}", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const id = e.request.pathValue("id");
  let lot = [];
  if (/^pan[a-z0-9]{17}$/.test(id)) { try { lot = $app.findRecordsByFilter("commandes", "panier = {:v}", "", 20, 0, { v: id }); } catch (_) {} }
  else { try { lot = [$app.findRecordById("commandes", id)]; } catch (_) {} }
  if (!lot.length) return L.erreur(e, 404, "Commande introuvable.");
  const noms = lot.map((c) => { try { return $app.findRecordById("produits", c.getString("produit")).getString("nom"); } catch (_) { return ""; } }).filter(Boolean);
  // Upsells après l'achat (Podia : « upsell page ») : produits proposés, jamais déjà possédés.
  const apres = [], vus = {};
  let titre = "";
  const possede = {};
  try { const mb = lot[0].getString("membre"); if (mb) $app.findRecordsByFilter("acces", "membre = {:m} && actif = true", "", 500, 0, { m: mb }).forEach((a) => { possede[a.getString("produit")] = 1; }); } catch (_) {}
  for (const c of lot) {
    let p; try { p = $app.findRecordById("produits", c.getString("produit")); } catch (_) { continue; }
    if (!titre && p.getString("apres_achat_titre")) titre = p.getString("apres_achat_titre");
    for (const id of p.getStringSlice("apres_achat")) {
      if (vus[id] || possede[id]) continue; vus[id] = 1;
      try { const q = $app.findRecordById("produits", id); if (q.getBool("actif") && q.getBool("vente_en_ligne") && q.getInt("prix") > 0 && q.getString("statut") === "publie") apres.push({ slug: q.getString("slug"), nom: q.getString("nom"), prix: q.getInt("prix"), page: q.getString("page") }); } catch (_) {}
    }
  }
  return e.json(200, { payee: lot.every((c) => c.getString("statut") === "payee"), produit: noms.join(", "), apres: apres, apres_titre: titre });
});

// ---------- Audience ----------

routerAdd("POST", "/api/ml/newsletter", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const b = e.requestInfo().body || {};
  if (b.site) return e.json(200, { ok: true }); // champ piège : rempli seulement par les robots
  const email = L.emailPropre(b.email);
  if (!email) return L.erreur(e, 400, "Adresse e-mail invalide.");
  const source = String(b.source || "site").replace(/[^a-z0-9-]/gi, "").slice(0, 60);
  let r;
  try { r = $app.findFirstRecordByFilter("abonnes", "email = {:e}", { e: email }); }
  catch (_) { r = new Record($app.findCollectionByNameOrId("abonnes")); r.set("email", email); r.set("jeton", $security.randomString(40)); }
  r.set("source", source); r.set("desabonne", false);
  $app.save(r);
  return e.json(200, { ok: true }); // même réponse que l'adresse soit nouvelle ou non
});

routerAdd("POST", "/api/ml/desinscription", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const b = e.requestInfo().body || {};
  const j = String(b.jeton || "");
  if (j.length < 32 || j.length > 64) return L.erreur(e, 400, "Lien invalide.");
  try {
    const r = $app.findFirstRecordByFilter("abonnes", "jeton = {:j}", { j });
    r.set("desabonne", true); $app.save(r);
  } catch (_) {}
  return e.json(200, { ok: true });
});

// ---------- Durcissement ----------

// En-têtes de sécurité sur toutes les réponses de l'API.
routerUse((e) => {
  const h = e.response.header();
  h.set("X-Content-Type-Options", "nosniff");
  h.set("Referrer-Policy", "strict-origin-when-cross-origin");
  h.set("Cache-Control", "no-store");
  return e.next();
});
