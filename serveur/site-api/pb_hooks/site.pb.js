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
    const item = { slug: p.getString("slug"), nom: p.getString("nom"), type: p.getString("type"), fin: fin || null };
    if (p.getString("type") === "rendez-vous" && p.getString("lien_reservation")) item.reservation = p.getString("lien_reservation");
    produits.push(item);
  }
  return e.json(200, { email: m.email(), nom: m.getString("nom"), admin: m.getBool("admin"), produits });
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
  const faites = {};
  if (ok) {
    for (const g of $app.findRecordsByFilter("progression", "membre = {:m} && lecon.produit = {:p}", "", 2000, 0, { m: m.id, p: p.id })) {
      faites[g.getString("lecon")] = true;
    }
  }
  const plan = sections.map((s) => ({
    titre: s.getString("titre"),
    lecons: $app.findRecordsByFilter("lecons", "section = {:s}", "ordre,created", 500, 0, { s: s.id }).map((l) => ({
      id: l.id, titre: l.getString("titre"), ouverte: ok || l.getBool("apercu"), faite: !!faites[l.id],
    })),
  }));
  return e.json(200, { slug: p.getString("slug"), nom: p.getString("nom"), type: p.getString("type"), acces: ok, page: p.getString("page"), sections: plan });
});

// Une leçon complète, seulement avec un accès valide (ou si c'est un aperçu).
routerAdd("GET", "/api/ml/lecon/{id}", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const m = L.membre(e);
  if (!m) return L.erreur(e, 401, "Connexion requise.");
  let l;
  try { l = $app.findRecordById("lecons", e.request.pathValue("id")); } catch (_) { return L.erreur(e, 404, "Leçon introuvable."); }
  if (!l.getBool("apercu") && !L.aAcces(m.id, l.getString("produit"))) return L.erreur(e, 403, "Cette leçon fait partie d'une formation que tu n'as pas encore.");
  // Jeton de fichier court (3 minutes) pour télécharger les pièces jointes protégées.
  let jeton = "";
  try { jeton = m.newFileToken(); } catch (_) {}
  const fichiers = l.getStringSlice("fichiers").map((f) => ({
    nom: f.replace(/_[a-z0-9]{10}(\.[^.]+)$/i, "$1"),
    url: "/api/files/" + l.collection().id + "/" + l.id + "/" + encodeURIComponent(f) + "?token=" + jeton,
  }));
  return e.json(200, {
    id: l.id, titre: l.getString("titre"), video: l.getString("video"), contenu: l.getString("contenu"),
    fichiers, faite: (() => { try { $app.findFirstRecordByFilter("progression", "membre = {:m} && lecon = {:l}", { m: m.id, l: l.id }); return true; } catch (_) { return false; } })(),
  });
});

// Marquer une leçon faite ou non faite.
routerAdd("POST", "/api/ml/progression", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const m = L.membre(e);
  if (!m) return L.erreur(e, 401, "Connexion requise.");
  const b = e.requestInfo().body || {};
  let l;
  try { l = $app.findRecordById("lecons", String(b.lecon || "")); } catch (_) { return L.erreur(e, 404, "Leçon introuvable."); }
  if (!l.getBool("apercu") && !L.aAcces(m.id, l.getString("produit"))) return L.erreur(e, 403, "Accès refusé.");
  let g = null;
  try { g = $app.findFirstRecordByFilter("progression", "membre = {:m} && lecon = {:l}", { m: m.id, l: l.id }); } catch (_) {}
  if (b.faite && !g) {
    g = new Record($app.findCollectionByNameOrId("progression"));
    g.set("membre", m.id); g.set("lecon", l.id);
    $app.save(g);
  } else if (!b.faite && g) {
    $app.delete(g);
  }
  return e.json(200, { ok: true });
});

// ---------- Vente ----------

// Prix d'un produit vendu en ligne (pour le choix 1 fois / 3 fois). Rien pour le Premium.
routerAdd("GET", "/api/ml/produit/{slug}", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const p = L.produitParSlug(e.request.pathValue("slug"));
  if (!p || !p.getBool("vente_en_ligne") || p.getInt("prix") <= 0 || p.getString("statut") === "ferme") return L.erreur(e, 404, "Produit introuvable.");
  return e.json(200, { slug: p.getString("slug"), nom: p.getString("nom"), prix: p.getInt("prix"), prix_3x: p.getInt("prix_3x"), codes: L.reglage("codes_actifs", false) === true });
});

// Vérifie un code promo pour un produit (seulement si les codes sont allumés dans les réglages).
routerAdd("GET", "/api/ml/code", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const q = e.requestInfo().query || {};
  const p = L.produitParSlug(q.produit);
  if (!p || !p.getBool("vente_en_ligne")) return L.erreur(e, 404, "Produit introuvable.");
  const c = L.codeValable(q.code, p.id);
  if (!c) return L.erreur(e, 404, "Ce code n'est pas valable.");
  return e.json(200, { code: c.getString("code"), une_fois: p.getInt("prix") - L.remise(c, p.getInt("prix"), 1), trois_fois: p.getInt("prix_3x") ? p.getInt("prix_3x") - L.remise(c, p.getInt("prix_3x"), 3) : 0 });
});

// Ouvre une page de paiement Stripe. Le prix vient toujours de la base, jamais du navigateur.
routerAdd("POST", "/api/ml/paiement", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const b = e.requestInfo().body || {};
  const p = L.produitParSlug(b.produit);
  if (!p || !p.getBool("vente_en_ligne") || p.getInt("prix") <= 0 || p.getString("statut") === "ferme") return L.erreur(e, 404, "Ce produit ne se vend pas en ligne.");
  const mode = b.mode === "trois_fois" ? "trois_fois" : "une_fois";
  if (mode === "trois_fois" && p.getInt("prix_3x") <= 0) return L.erreur(e, 400, "Ce produit ne se paie pas en 3 fois.");
  let email = "";
  const m = L.membre(e);
  if (m) email = m.email();
  else if (b.email) { email = L.emailPropre(b.email); if (!email) return L.erreur(e, 400, "Adresse e-mail invalide."); }
  if (!$os.getenv("STRIPE_SECRET")) return L.erreur(e, 503, "Le paiement en ligne ouvre très bientôt. Écris-nous sur la page Appel Bilan en attendant.");

  const base_montant = mode === "trois_fois" ? p.getInt("prix_3x") : p.getInt("prix");
  const codeRec = b.code ? L.codeValable(b.code, p.id) : null;
  if (b.code && !codeRec) return L.erreur(e, 400, "Ce code n'est pas valable.");
  const rem = L.remise(codeRec, base_montant, mode === "trois_fois" ? 3 : 1);
  const aff = L.affilieParCode(b.ref);
  const cmd = new Record($app.findCollectionByNameOrId("commandes"));
  cmd.set("email", email || "inconnu@commande.invalid");
  cmd.set("produit", p.id);
  cmd.set("mode", mode);
  cmd.set("statut", "en_attente");
  cmd.set("montant", base_montant - rem);
  if (codeRec) { cmd.set("code_promo", codeRec.getString("code")); cmd.set("remise", rem); }
  if (aff) cmd.set("affilie", aff.id);
  $app.save(cmd);

  const base = L.siteUrl();
  const prm = {
    "mode": mode === "trois_fois" ? "subscription" : "payment",
    "locale": "fr",
    "client_reference_id": cmd.id,
    "success_url": base + "/merci.html?c=" + cmd.id,
    "cancel_url": base + "/" + (p.getString("page") || "catalogue.html"),
    "line_items[0][quantity]": 1,
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][product_data][name]": p.getString("nom") + (mode === "trois_fois" ? " (3 paiements mensuels, sans frais)" : "") + (codeRec ? " · code " + codeRec.getString("code") : ""),
    "line_items[0][price_data][unit_amount]": base_montant - rem,
    "metadata[commande]": cmd.id,
    "metadata[produit]": p.getString("slug"),
    "consent_collection[terms_of_service]": "required",
    "custom_text[terms_of_service_acceptance][message]": "J'accepte les [conditions générales de vente](" + base + "/cgv.html).",
  };
  if (email) prm["customer_email"] = email;
  if (mode === "trois_fois") {
    prm["line_items[0][price_data][recurring][interval]"] = "month";
    prm["subscription_data[metadata][commande]"] = cmd.id;
  } else {
    prm["payment_intent_data[metadata][commande]"] = cmd.id;
  }
  try {
    const s = L.stripe("POST", "checkout/sessions", prm);
    cmd.set("stripe_session", s.id);
    $app.save(cmd);
    return e.json(200, { url: s.url });
  } catch (err) {
    $app.logger().error("paiement : session Stripe refusée", "erreur", String(err));
    cmd.set("statut", "echouee"); $app.save(cmd);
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
      const cmd = cmdPar("id = {:v}", o.client_reference_id);
      if (!cmd || cmd.getString("statut") === "payee") return;
      const email = (o.customer_details && o.customer_details.email) || o.customer_email || "";
      const em = L.emailPropre(email);
      if (!em) { $app.logger().error("stripe : commande payée sans e-mail exploitable", "commande", cmd.id); return; }
      const p = tx.findRecordById("produits", cmd.getString("produit"));
      const mb = (() => { try { return tx.findAuthRecordByEmail("membres", em); } catch (_) {
        const r = new Record(tx.findCollectionByNameOrId("membres"));
        r.setEmail(em); r.setPassword($security.randomString(48)); r.setVerified(true); r.setEmailVisibility(true); r.set("source", "achat"); tx.save(r); return r; } })();
      cmd.set("email", em); cmd.set("membre", mb.id); cmd.set("statut", "payee");
      if (o.payment_intent) cmd.set("stripe_paiement", String(o.payment_intent));
      if (o.subscription) { cmd.set("stripe_abonnement", String(o.subscription)); cmd.set("echeances_payees", 1); }
      const paye = typeof o.amount_total === "number" ? o.amount_total : cmd.getInt("montant");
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
      poser(p, "achat");
      for (const id of p.getStringSlice("contient")) { try { poser(tx.findRecordById("produits", id), "pack"); } catch (_) {} }
      const url = L.siteUrl();
      L.envoyerMail(em, "Ton accès à " + p.getString("nom") + " est ouvert",
        "Salam alaykoum,\n\nTon paiement est bien reçu. Ton accès à " + p.getString("nom") + " est ouvert.\n\n" +
        "Pour entrer dans ton espace :\n" + url + "/connexion.html\n\nTu tapes ton adresse e-mail, tu reçois un code, et c'est bon.\n\nIbn Jawad\nMuslim Life");
      if (L.reglage("alerte_ventes", true) === true) {
        const txt = "Nouvelle vente : " + p.getString("nom") + "\nMontant : " + (paye / 100).toFixed(2).replace(".", ",") + " €" +
          (cmd.getString("mode") === "trois_fois" ? " (1re échéance sur 3)" : "") + "\nClient : " + em +
          (cmd.getString("code_promo") ? "\nCode : " + cmd.getString("code_promo") : "") + "\n\nBack-office : " + url + "/admin.html";
        for (const a of L.adressesAdmins()) L.envoyerMail(a, "Nouvelle vente : " + p.getString("nom"), txt);
      }
      return;
    }

    // Paiement en 3 fois : chaque échéance payée est comptée ; à la 3e, l'abonnement s'arrête de lui-même.
    // Abonnement de la facture : champ « subscription » (anciennes versions de l'API) ou parent.subscription_details (depuis 2025-03).
    const abo = o.subscription || (o.parent && o.parent.subscription_details && o.parent.subscription_details.subscription) || "";
    if (evt.type === "invoice.paid" && abo && o.billing_reason === "subscription_cycle") {
      const cmd = cmdPar("stripe_abonnement = {:v}", abo);
      if (!cmd) return;
      const n = cmd.getInt("echeances_payees") + 1;
      const paye = typeof o.amount_paid === "number" ? o.amount_paid : cmd.getInt("montant");
      cmd.set("echeances_payees", n);
      cmd.set("total_paye", cmd.getInt("total_paye") + paye);
      if (cmd.getString("affilie")) {
        try { const af = tx.findRecordById("affilies", cmd.getString("affilie")); cmd.set("commission", cmd.getInt("commission") + Math.round(paye * af.getFloat("commission") / 100)); } catch (_) {}
      }
      tx.save(cmd);
      if (n >= 3) {
        try { L.stripe("POST", "subscriptions/" + encodeURIComponent(abo), { cancel_at_period_end: "true" }); }
        catch (err) { $app.logger().error("stripe : arrêt après 3 échéances impossible, à faire à la main", "abonnement", abo, "erreur", String(err)); }
      }
      return;
    }
    // Garde-fou : dès la 2e échéance payée de la commande, l'arrêt en fin de période est redemandé.
    if (evt.type === "customer.subscription.updated" && o.id) {
      const cmd = cmdPar("stripe_abonnement = {:v}", o.id);
      if (cmd && cmd.getInt("echeances_payees") >= 3 && !o.cancel_at_period_end && o.status === "active") {
        try { L.stripe("POST", "subscriptions/" + encodeURIComponent(o.id), { cancel_at_period_end: "true" }); } catch (_) {}
      }
      return;
    }

    // Remboursement total : accès fermé.
    if (evt.type === "charge.refunded" && o.refunded === true && o.payment_intent) {
      const cmd = cmdPar("stripe_paiement = {:v}", o.payment_intent);
      if (!cmd) return;
      cmd.set("statut", "remboursee"); cmd.set("commission", 0); tx.save(cmd);
      for (const a of tx.findRecordsByFilter("acces", "commande = {:c}", "", 50, 0, { c: cmd.id })) { a.set("actif", false); tx.save(a); }
      return;
    }

    if (evt.type === "checkout.session.expired" || evt.type === "checkout.session.async_payment_failed") {
      const cmd = cmdPar("id = {:v}", o.client_reference_id);
      if (cmd && cmd.getString("statut") === "en_attente") { cmd.set("statut", evt.type.endsWith("expired") ? "annulee" : "echouee"); tx.save(cmd); }
    }
  });
  return e.json(200, { ok: true });
});

// Page « merci » : dit seulement si la commande est payée (aucune donnée personnelle renvoyée).
routerAdd("GET", "/api/ml/commande/{id}", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  let c;
  try { c = $app.findRecordById("commandes", e.request.pathValue("id")); } catch (_) { return L.erreur(e, 404, "Commande introuvable."); }
  let nom = "";
  try { nom = $app.findRecordById("produits", c.getString("produit")).getString("nom"); } catch (_) {}
  return e.json(200, { payee: c.getString("statut") === "payee", produit: nom });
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
  if (j.length !== 40) return L.erreur(e, 400, "Lien invalide.");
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
