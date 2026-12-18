/// <reference path="../pb_data/types.d.ts" />
// Site Muslim Life : espace membre v2 (17/12/2026).
// Rétractation en ligne, paiements et reçus, changement d'adresse, catalogue avec campagnes,
// avis, historique des prix. Chaque route recharge ses bibliothèques (contextes séparés).

// ---------- Rétractation en ligne (article L. 221-21 du Code de la consommation, depuis le 19/06/2026) ----------
// Étape 1 : { etape: "verifier", ... } renvoie le récapitulatif, rien n'est enregistré.
// Étape 2 : { etape: "envoyer", ... } enregistre, envoie l'accusé de réception au client et prévient l'admin.
routerAdd("POST", "/api/ml/retractation", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const E = require(`${__hooks}/espace_lib.js`);
  const b = e.requestInfo().body || {};
  if (b.site) return e.json(200, { ok: true }); // champ piège
  const NATURES = { retractation: "Rétractation légale", garantie: "Garantie Satisfaction Assurée", resiliation: "Résiliation ou arrêt", autre: "Autre demande" };
  const d = {
    nom: E.propre(b.nom, 120),
    email: L.emailPropre(b.email),
    reference: E.propre(b.reference, 120),
    produit: E.propre(b.produit, 160),
    nature: NATURES[b.nature] ? b.nature : "",
    precisions: E.propre(b.precisions, 4000),
  };
  if (!d.nom) return L.erreur(e, 400, "Indique ton nom complet.");
  if (!d.email) return L.erreur(e, 400, "Indique l'adresse e-mail utilisée pour la commande.");
  if (!d.nature) return L.erreur(e, 400, "Choisis la nature de ta demande.");
  if (!d.produit) return L.erreur(e, 400, "Indique le produit concerné.");
  const recap = { nom: d.nom, email: d.email, reference: d.reference || "non indiquée", produit: d.produit, nature: NATURES[d.nature], precisions: d.precisions || "aucune" };
  if (b.etape !== "envoyer") return e.json(200, { recap });

  const r = new Record($app.findCollectionByNameOrId("retractations"));
  for (const k in d) r.set(k, d[k]);
  r.set("numero", E.numero());
  r.set("statut", "recue");
  // rattache la commande si la référence ou l'adresse la désignent
  let cmd = null;
  if (/^[a-z0-9]{15}$/.test(d.reference)) { try { cmd = $app.findRecordById("commandes", d.reference); } catch (_) {} }
  if (cmd && cmd.getString("email") !== d.email) cmd = null;
  if (!cmd) { try { cmd = $app.findFirstRecordByFilter("commandes", "email = {:e} && statut = 'payee'", { e: d.email }); } catch (_) {} }
  if (cmd) r.set("commande", cmd.id);
  $app.save(r);

  const quand = new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" });
  const corps = "Salam alaykoum " + d.nom + ",\n\nNous avons bien reçu ta demande le " + quand + " (heure de Paris).\n\n" +
    "Numéro de la demande : " + r.getString("numero") + "\nNature : " + recap.nature + "\nProduit : " + d.produit +
    "\nRéférence de commande : " + recap.reference + "\nPrécisions : " + recap.precisions +
    "\n\nCe mail vaut accusé de réception. Nous revenons vers toi rapidement.\n\nMuslim Life\n" + L.siteUrl();
  r.set("accuse", L.envoyerMail(d.email, "Accusé de réception de ta demande " + r.getString("numero"), corps));
  $app.save(r);
  for (const a of L.adressesAdmins()) L.envoyerMail(a, "Demande de rétractation " + r.getString("numero"),
    "Nouvelle demande : " + recap.nature + "\nDe : " + d.nom + " <" + d.email + ">\nProduit : " + d.produit + "\nRéférence : " + recap.reference +
    "\nPrécisions : " + recap.precisions + "\n\nBack-office : " + L.siteUrl() + "/admin.html#retractations");
  return e.json(200, { ok: true, numero: r.getString("numero"), accuse: r.getBool("accuse") });
});

// ---------- Paiements de l'élève ----------
routerAdd("GET", "/api/ml/paiements", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const m = L.membre(e);
  if (!m) return L.erreur(e, 401, "Connexion requise.");
  const liste = $app.findRecordsByFilter("commandes", "(membre = {:m} || email = {:e}) && (statut = 'payee' || statut = 'remboursee')", "-created", 200, 0, { m: m.id, e: m.email() });
  return e.json(200, { paiements: liste.map((c) => {
    let nom = "?"; try { nom = $app.findRecordById("produits", c.getString("produit")).getString("nom"); } catch (_) {}
    return { id: c.id, date: c.getString("created"), produit: nom, montant: c.getInt("total_paye") || c.getInt("montant"), statut: c.getString("statut"),
      mode: c.getString("mode"), echeances: c.getInt("echeances_payees"), nb_echeances: c.getInt("nb_echeances") || 3, recu: !!(c.getString("stripe_paiement") || c.getString("stripe_abonnement")) };
  }) });
});

// Reçu Stripe d'un paiement (lien de la page de reçu de Stripe), seulement pour le propriétaire.
routerAdd("GET", "/api/ml/recu/{id}", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const m = L.membre(e);
  if (!m) return L.erreur(e, 401, "Connexion requise.");
  let c;
  try { c = $app.findRecordById("commandes", e.request.pathValue("id")); } catch (_) { return L.erreur(e, 404, "Paiement introuvable."); }
  if (c.getString("membre") !== m.id && c.getString("email") !== m.email()) return L.erreur(e, 404, "Paiement introuvable.");
  try {
    if (c.getString("stripe_paiement")) {
      const pi = L.stripe("GET", "payment_intents/" + encodeURIComponent(c.getString("stripe_paiement")) + "?expand[]=latest_charge", {});
      const u = pi.latest_charge && pi.latest_charge.receipt_url;
      if (u) return e.json(200, { url: u });
    }
    if (c.getString("stripe_abonnement")) {
      const f = L.stripe("GET", "invoices?limit=12&subscription=" + encodeURIComponent(c.getString("stripe_abonnement")), {});
      const liste = (f.data || []).filter((x) => x.hosted_invoice_url).map((x) => ({ date: x.created, montant: x.amount_paid, url: x.hosted_invoice_url }));
      if (liste.length) return e.json(200, { url: liste[0].url, echeances: liste });
    }
  } catch (err) { $app.logger().warn("reçu : Stripe ne répond pas", "commande", c.id, "erreur", String(err)); }
  return L.erreur(e, 404, "Reçu pas encore disponible. Écris à contact@muslimlifefitness.com si besoin.");
});

// ---------- Changement d'adresse par l'élève (confirmé par un lien envoyé à la nouvelle adresse) ----------
routerAdd("POST", "/api/ml/adresse", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const m = L.membre(e);
  if (!m) return L.erreur(e, 401, "Connexion requise.");
  const b = e.requestInfo().body || {};
  const nouvelle = L.emailPropre(b.email);
  if (!nouvelle) return L.erreur(e, 400, "Adresse e-mail invalide.");
  if (nouvelle === m.email()) return L.erreur(e, 400, "C'est déjà ton adresse.");
  try { $app.findAuthRecordByEmail("membres", nouvelle); return L.erreur(e, 409, "Cette adresse a déjà un compte. Écris à contact@muslimlifefitness.com pour réunir les deux."); } catch (_) {}
  const jeton = $security.randomString(40);
  m.set("email_nouvelle", nouvelle);
  m.set("email_jeton", jeton);
  m.set("email_jeton_fin", new Date(Date.now() + 3600000).toISOString().replace("T", " "));
  $app.save(m);
  const ok = L.envoyerMail(nouvelle, "Confirme ta nouvelle adresse Muslim Life",
    "Salam alaykoum,\n\nPour que ton espace Muslim Life utilise désormais cette adresse, ouvre ce lien (valable 1 heure) :\n" +
    L.siteUrl() + "/espace.html#adresse=" + jeton + "\n\nSi tu n'as rien demandé, ignore ce mail.\n\nMuslim Life");
  L.envoyerMail(m.email(), "Changement d'adresse demandé",
    "Salam alaykoum,\n\nUn changement d'adresse vers " + nouvelle + " vient d'être demandé pour ton espace Muslim Life.\n" +
    "Si ce n'est pas toi, ne fais rien : rien ne change sans la confirmation envoyée à la nouvelle adresse. Et écris-nous à contact@muslimlifefitness.com.\n\nMuslim Life");
  if (!ok) return L.erreur(e, 503, "Le mail de confirmation n'a pas pu partir. Réessaie plus tard.");
  return e.json(200, { ok: true });
});

routerAdd("POST", "/api/ml/adresse/confirmer", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const b = e.requestInfo().body || {};
  const j = String(b.jeton || "");
  if (!/^[A-Za-z0-9]{40}$/.test(j)) return L.erreur(e, 400, "Lien invalide.");
  let m;
  try { m = $app.findFirstRecordByFilter("membres", "email_jeton = {:j}", { j }); } catch (_) { return L.erreur(e, 400, "Lien invalide ou déjà utilisé."); }
  const fin = m.getString("email_jeton_fin");
  if (!fin || new Date(fin.replace(" ", "T")) < new Date()) return L.erreur(e, 400, "Lien expiré. Refais la demande depuis ton espace.");
  const nouvelle = m.getString("email_nouvelle");
  try { $app.findAuthRecordByEmail("membres", nouvelle); return L.erreur(e, 409, "Cette adresse a déjà un compte. Écris à contact@muslimlifefitness.com."); } catch (_) {}
  const ancienne = m.email();
  m.setEmail(nouvelle);
  m.set("email_nouvelle", ""); m.set("email_jeton", ""); m.set("email_jeton_fin", "");
  $app.save(m);
  L.envoyerMail(ancienne, "Ton adresse Muslim Life a changé",
    "Salam alaykoum,\n\nTon espace Muslim Life utilise maintenant l'adresse " + nouvelle + ".\nSi ce n'est pas toi, écris-nous tout de suite à contact@muslimlifefitness.com.\n\nMuslim Life");
  return e.json(200, { ok: true, email: nouvelle });
});

// ---------- Catalogue : prix en cours et campagne (bandeau, prix barrés) ----------
routerAdd("GET", "/api/ml/catalogue", (e) => {
  const E = require(`${__hooks}/espace_lib.js`);
  const produits = $app.findRecordsByFilter("produits", "actif = true && vente_en_ligne = true && prix > 0 && statut = 'publie' && cache != true", "ordre", 100, 0);
  let campagne = null;
  const out = produits.map((p) => {
    const x = E.prix(p);
    if (x.campagne && (!campagne || x.campagne.pourcentage > campagne.pourcentage)) campagne = x.campagne;
    return { slug: p.getString("slug"), nom: p.getString("nom"), type: p.getString("type"), page: p.getString("page"),
      prix: x.prix, prix_3x: x.prix_3x, nb_echeances: x.prix_3x ? (p.getInt("nb_echeances") || 3) : 0, catalogue: x.catalogue, reference: x.reference, campagne: x.campagne ? x.campagne.titre : null, panier: E.enPanier(p) };
  });
  return e.json(200, { campagne, produits: out });
});

// ---------- Avis ----------
// Publics : seulement les avis publiés par l'admin.
routerAdd("GET", "/api/ml/avis/{slug}", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const p = L.produitParSlug(e.request.pathValue("slug"));
  if (!p) return L.erreur(e, 404, "Produit introuvable.");
  const liste = $app.findRecordsByFilter("avis", "produit = {:p} && statut = 'publie'", "-created", 100, 0, { p: p.id });
  const notes = liste.map((a) => a.getInt("note")).filter((n) => n > 0);
  return e.json(200, {
    nombre: liste.length, moyenne: notes.length ? Math.round(notes.reduce((s, n) => s + n, 0) / notes.length * 10) / 10 : null,
    avis: liste.map((a) => ({ prenom: a.getString("prenom") || "Un élève", note: a.getInt("note"), texte: a.getString("texte"), date: a.getString("created").slice(0, 10) })),
  });
});

// Lien privé reçu par mail : le produit concerné (sans connexion).
routerAdd("GET", "/api/ml/avis-lien/{jeton}", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const j = e.request.pathValue("jeton");
  if (!/^[A-Za-z0-9]{40}$/.test(j)) return L.erreur(e, 404, "Lien invalide.");
  let c;
  try { c = $app.findFirstRecordByFilter("commandes", "avis_jeton = {:j} && statut = 'payee'", { j }); } catch (_) { return L.erreur(e, 404, "Lien invalide ou expiré."); }
  let p; try { p = $app.findRecordById("produits", c.getString("produit")); } catch (_) { return L.erreur(e, 404, "Produit introuvable."); }
  return e.json(200, { produit: p.getString("slug"), nom: p.getString("nom") });
});

// Un élève donne (ou modifie) son avis sur un produit auquel il a accès ; l'admin le publie.
// Connecté, ou par le lien privé du mail de demande d'avis ({ jeton }).
routerAdd("POST", "/api/ml/avis", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const E = require(`${__hooks}/espace_lib.js`);
  const b = e.requestInfo().body || {};
  let m = L.membre(e);
  let p = null;
  if (!m && /^[A-Za-z0-9]{40}$/.test(String(b.jeton || ""))) {
    try {
      const c = $app.findFirstRecordByFilter("commandes", "avis_jeton = {:j} && statut = 'payee'", { j: String(b.jeton) });
      m = $app.findRecordById("membres", c.getString("membre"));
      p = $app.findRecordById("produits", c.getString("produit"));
    } catch (_) { return L.erreur(e, 404, "Lien invalide ou expiré."); }
  }
  if (!m) return L.erreur(e, 401, "Connexion requise.");
  if (!p) p = L.produitParSlug(b.produit);
  if (!p || !L.aAcces(m.id, p.id) && !b.jeton) return L.erreur(e, 403, "Tu peux donner ton avis sur les produits de ton espace.");
  const note = Math.round(Number(b.note));
  if (!(note >= 1 && note <= 5)) return L.erreur(e, 400, "Choisis une note de 1 à 5.");
  const texte = E.propre(b.texte, 2000);
  if (texte.length < 10) return L.erreur(e, 400, "Écris quelques mots sur ce que ça t'a apporté.");
  let a;
  try { a = $app.findFirstRecordByFilter("avis", "membre = {:m} && produit = {:p}", { m: m.id, p: p.id }); }
  catch (_) { a = new Record($app.findCollectionByNameOrId("avis")); a.set("membre", m.id); a.set("produit", p.id); }
  a.set("prenom", E.propre(b.prenom, 40)); a.set("note", note); a.set("texte", texte); a.set("statut", "en_attente");
  $app.save(a);
  for (const x of L.adressesAdmins()) L.envoyerMail(x, "Nouvel avis sur " + p.getString("nom"),
    "Note : " + note + "/5\nDe : " + (a.getString("prenom") || m.email()) + "\n\n" + texte + "\n\nÀ publier ou non : " + L.siteUrl() + "/admin.html#avis");
  return e.json(200, { ok: true });
});

// ---------- Historique des prix : chaque changement de prix est noté (prix de référence sur 30 jours) ----------
onRecordAfterCreateSuccess((e) => {
  try { const h = new Record($app.findCollectionByNameOrId("historique_prix")); h.set("produit", e.record.id); h.set("prix", e.record.getInt("prix")); $app.save(h); } catch (_) {}
  e.next();
}, "produits");

onRecordAfterUpdateSuccess((e) => {
  try {
    const avant = e.record.original().getInt("prix");
    if (avant !== e.record.getInt("prix")) {
      const h = new Record($app.findCollectionByNameOrId("historique_prix")); h.set("produit", e.record.id); h.set("prix", e.record.getInt("prix")); $app.save(h);
    }
  } catch (_) {}
  e.next();
}, "produits");

// ---------- Demandes d'avis : chaque jour à 9 h UTC ----------
cronAdd("ml_demandes_avis", "0 9 * * *", () => {
  try { const E = require(`${__hooks}/espace_lib.js`); const n = E.demandesAvis(); if (n) $app.logger().info("avis : demandes envoyées", "nombre", n); }
  catch (err) { $app.logger().error("avis : demandes impossibles", "erreur", String(err)); }
});

// Lancer les demandes tout de suite (back-office, réglages).
routerAdd("POST", "/api/ml/admin/avis-demandes", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  const E = require(`${__hooks}/espace_lib.js`);
  return e.json(200, { envoyes: E.demandesAvis() });
});

// ---------- Back-office : demandes de rétractation et avis (compteurs pour le menu) ----------
routerAdd("GET", "/api/ml/admin/a-traiter", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  const n = (col, f) => { try { return $app.findRecordsByFilter(col, f, "", 1000, 0).length; } catch (_) { return 0; } };
  return e.json(200, { retractations: n("retractations", "statut = 'recue' || statut = 'en_cours'"), avis: n("avis", "statut = 'en_attente'"), questions: n("questions", "reponse = ''") });
});

// Liste d'attente d'un produit pas encore ouvert (Podia : « Waitlist »).
routerAdd("POST", "/api/ml/attente", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const b = e.requestInfo().body || {};
  if (b.site) return e.json(200, { ok: true });
  const p = L.produitParSlug(String(b.produit || ""));
  if (!p || !p.getBool("liste_attente")) return L.erreur(e, 404, "Ce produit n'a pas de liste d'attente.");
  const em = L.emailPropre(b.email);
  if (!em) return L.erreur(e, 400, "Adresse e-mail invalide.");
  try { $app.findFirstRecordByFilter("attentes", "produit = {:p} && email = {:e}", { p: p.id, e: em }); return e.json(200, { ok: true, deja: true }); } catch (_) {}
  const r = new Record($app.findCollectionByNameOrId("attentes")); r.set("produit", p.id); r.set("email", em); $app.save(r);
  L.envoyerMail(em, "Tu es sur la liste : " + p.getString("nom"),
    "Salam alaykoum,\n\nC'est noté : tu es sur la liste d'attente de " + p.getString("nom") + ".\n\nTu seras prévenu en premier à l'ouverture.\n\nIbn Jawad\nMuslim Life");
  return e.json(200, { ok: true });
});

// Documents de l'élève (ebook de coaching, bilan…), avec lien de téléchargement temporaire.
routerAdd("GET", "/api/ml/documents", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const m = L.membre(e);
  if (!m) return L.erreur(e, 401, "Connexion requise.");
  let tok = ""; try { tok = m.newFileToken(); } catch (_) {}
  const out = $app.findRecordsByFilter("documents", "membre = {:m}", "-created", 200, 0, { m: m.id }).map((d) => ({
    id: d.id, titre: d.getString("titre"), message: d.getString("message"), quand: d.getString("created"), nouveau: !d.getString("vu"),
    url: d.getString("fichier") ? "/api/files/documents/" + d.id + "/" + d.getString("fichier") + "?token=" + tok : d.getString("lien"),
  }));
  return e.json(200, { documents: out });
});
routerAdd("POST", "/api/ml/documents/{id}/vu", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const m = L.membre(e);
  if (!m) return L.erreur(e, 401, "Connexion requise.");
  try { const d = $app.findRecordById("documents", e.request.pathValue("id")); if (d.getString("membre") === m.id && !d.getString("vu")) { d.set("vu", new Date().toISOString().replace("T", " ")); $app.save(d); } } catch (_) {}
  return e.json(200, { ok: true });
});
// Back-office : prévenir l'élève par mail que son document est prêt (Podia : le mail « Ton coaching est prêt ! »).
routerAdd("POST", "/api/ml/admin/documents/{id}/envoyer", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  let d; try { d = $app.findRecordById("documents", e.request.pathValue("id")); } catch (_) { return L.erreur(e, 404, "Document introuvable."); }
  const m = $app.findRecordById("membres", d.getString("membre"));
  const b = e.requestInfo().body || {};
  const objet = String(b.objet || "").trim().slice(0, 150) || d.getString("titre");
  const corps = String(b.texte || "").trim().slice(0, 6000);
  if (!corps) return L.erreur(e, 400, "Le texte du mail est vide.");
  L.envoyerMail(m.email(), objet, corps + "\n\nTon document est dans ton espace, onglet Mes documents :\n" + L.siteUrl() + "/espace.html#documents");
  d.set("envoye", new Date().toISOString().replace("T", " ")); $app.save(d);
  return e.json(200, { ok: true });
});

// Import de contacts (CSV lu dans le navigateur) : comme l'import Podia. Pour le jour de la bascule.
// lignes : [{ email, nom, tags }] ; produit : id facultatif (ouvre l'accès) ; newsletter : ajoute aux abonnés ; mail : prévient la personne.
routerAdd("POST", "/api/ml/admin/import", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  const b = e.requestInfo().body || {};
  const lignes = Array.isArray(b.lignes) ? b.lignes.slice(0, 2000) : [];
  let prod = null;
  if (b.produit) { try { prod = $app.findRecordById("produits", String(b.produit)); } catch (_) { return L.erreur(e, 400, "Produit introuvable."); } }
  const res = { crees: 0, existants: 0, acces: 0, abonnes: 0, invalides: [] };
  for (const li of lignes) {
    const em = L.emailPropre(li && li.email);
    if (!em) { if (li && li.email) res.invalides.push(String(li.email).slice(0, 80)); continue; }
    let m;
    try { m = $app.findAuthRecordByEmail("membres", em); res.existants++; }
    catch (_) {
      m = new Record($app.findCollectionByNameOrId("membres"));
      m.setEmail(em); m.setPassword($security.randomString(48)); m.setVerified(true); m.setEmailVisibility(true); m.set("source", "import");
      if (li.nom) m.set("nom", String(li.nom).slice(0, 120));
      $app.save(m); res.crees++;
    }
    if (li.tags) {
      const neuf = String(li.tags).split(/[|,]/).map((x) => x.trim()).filter(Boolean);
      let tg = []; try { tg = JSON.parse(m.getString("tags") || "[]"); } catch (_) {}
      if (!Array.isArray(tg)) tg = [];
      for (const x of neuf) if (tg.indexOf(x) < 0) tg.push(x);
      m.set("tags", tg); $app.save(m);
    }
    if (prod) {
      let a;
      try { a = $app.findFirstRecordByFilter("acces", "membre = {:m} && produit = {:p}", { m: m.id, p: prod.id }); }
      catch (_) { a = new Record($app.findCollectionByNameOrId("acces")); a.set("membre", m.id); a.set("produit", prod.id); }
      if (!a.getBool("actif")) { const d = prod.getInt("duree_jours"); a.set("fin", d > 0 ? new Date(Date.now() + d * 86400000).toISOString().replace("T", " ") : ""); }
      a.set("actif", true); a.set("source", "import"); $app.save(a); res.acces++;
    }
    if (b.newsletter) {
      try { $app.findFirstRecordByFilter("abonnes", "email = {:e}", { e: em }); }
      catch (_) { const ab = new Record($app.findCollectionByNameOrId("abonnes")); ab.set("email", em); ab.set("source", "import"); ab.set("jeton", $security.randomString(40)); ab.set("bienvenue_etape", 99); $app.save(ab); res.abonnes++; }
    }
    if (b.mail && prod) L.envoyerMail(em, "Ton accès à " + prod.getString("nom") + " est ouvert",
      "Salam alaykoum,\n\nTon accès à " + prod.getString("nom") + " est ouvert sur le nouveau site Muslim Life.\n\nPour entrer dans ton espace :\n" + L.siteUrl() + "/connexion.html\n\nTu tapes ton adresse e-mail, tu reçois un code, et c'est bon.\n\nIbn Jawad\nMuslim Life");
  }
  return e.json(200, res);
});

// Question privée sur une leçon : seulement pour un élève qui a accès à la formation.
routerAdd("POST", "/api/ml/questions", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const m = L.membre(e);
  if (!m) return L.erreur(e, 401, "Connexion requise.");
  const b = e.requestInfo().body || {};
  const texte = String(b.texte || "").trim();
  if (texte.length < 3) return L.erreur(e, 400, "Écris ta question.");
  let l; try { l = $app.findRecordById("lecons", String(b.lecon || "")); } catch (_) { return L.erreur(e, 404, "Leçon introuvable."); }
  if (!L.aAcces(m.id, l.getString("produit"))) return L.erreur(e, 403, "Cette leçon fait partie d'une formation que tu n'as pas.");
  const q = new Record($app.findCollectionByNameOrId("questions"));
  q.set("lecon", l.id); q.set("produit", l.getString("produit")); q.set("membre", m.id); q.set("texte", texte.slice(0, 3000));
  $app.save(q);
  let nom = ""; try { nom = $app.findRecordById("produits", l.getString("produit")).getString("nom"); } catch (_) {}
  for (const a of L.adressesAdmins()) L.envoyerMail(a, "Question d'un élève : " + l.getString("titre"),
    "Formation : " + nom + "\nLeçon : " + l.getString("titre") + "\nÉlève : " + m.email() + "\n\n" + texte + "\n\nRépondre : " + L.siteUrl() + "/admin.html#questions");
  return e.json(200, { ok: true });
});
// Réponse de l'admin : enregistrée, et l'élève est prévenu par mail.
routerAdd("POST", "/api/ml/admin/questions/{id}/repondre", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  let q; try { q = $app.findRecordById("questions", e.request.pathValue("id")); } catch (_) { return L.erreur(e, 404, "Question introuvable."); }
  const rep = String((e.requestInfo().body || {}).reponse || "").trim();
  if (!rep) return L.erreur(e, 400, "La réponse est vide.");
  q.set("reponse", rep.slice(0, 6000)); q.set("repondue_le", new Date().toISOString().replace("T", " ")); $app.save(q);
  const m = $app.findRecordById("membres", q.getString("membre"));
  let p = null; try { p = $app.findRecordById("produits", q.getString("produit")); } catch (_) {}
  L.envoyerMail(m.email(), "Réponse à ta question",
    "Salam alaykoum,\n\nTa question :\n« " + q.getString("texte") + " »\n\nMa réponse :\n" + rep +
    (p ? "\n\nTu la retrouves aussi sous la leçon :\n" + L.siteUrl() + "/formation.html?p=" + encodeURIComponent(p.getString("slug")) : "") + "\n\nIbn Jawad\nMuslim Life");
  return e.json(200, { ok: true });
});
// Attestation de fin de formation : seulement si le produit la propose et que toutes les leçons sont faites.
routerAdd("GET", "/api/ml/attestation/{slug}", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const m = L.membre(e);
  if (!m) return L.erreur(e, 401, "Connexion requise.");
  const p = L.produitParSlug(e.request.pathValue("slug"));
  if (!p || !p.getBool("certificat") || !L.aAcces(m.id, p.id)) return L.erreur(e, 404, "Pas d'attestation pour ce produit.");
  const total = $app.findRecordsByFilter("lecons", "produit = {:p}", "", 2000, 0, { p: p.id }).length;
  const faites = $app.findRecordsByFilter("progression", "membre = {:m} && lecon.produit = {:p} && faite = true", "-updated", 2000, 0, { m: m.id, p: p.id });
  if (!total || faites.length < total) return L.erreur(e, 403, "L'attestation s'ouvre quand toutes les leçons sont terminées (" + faites.length + " sur " + total + ").");
  const fin = faites[0].getString("updated") || faites[0].getString("created");
  return e.json(200, { nom: m.getString("nom"), formation: p.getString("nom"), date: fin, numero: ("ML-" + p.getString("slug").slice(0, 6) + "-" + m.id.slice(0, 6)).toUpperCase() });
});
