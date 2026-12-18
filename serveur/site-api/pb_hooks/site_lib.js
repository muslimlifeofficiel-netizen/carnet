// Site Muslim Life : fonctions partagées des routes (14/12/2026).
// Secrets lus dans l'environnement du service (/etc/ml-site/env, lisible par root seulement) :
//   STRIPE_SECRET, STRIPE_WEBHOOK_SECRET, SITE_URL, ADMIN_URL (facultatif). Jamais dans le dépôt.

const EMAIL_RE = /^[^\s@<>()",;:]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/;

function siteUrl() {
  return ($os.getenv("SITE_URL") || "https://test.muslimlifefitness.com").replace(/\/+$/, "");
}

// Back-office à part (18/12/2026, Sami : « un endroit à part, genre admin.muslimlifefitness.com »).
function adminUrl() {
  return ($os.getenv("ADMIN_URL") || "https://admin.muslimlifefitness.com").replace(/\/+$/, "");
}

// La requête arrive-t-elle par l'adresse du back-office (ou par le serveur lui-même, tests et tunnel) ?
function hoteAdmin(e) {
  let h = "";
  try { h = String(e.request.host || "").toLowerCase().replace(/:\d+$/, ""); } catch (_) {}
  if (h === "localhost" || h === "127.0.0.1") return true;
  let a = "";
  try { a = adminUrl().replace(/^https?:\/\//, "").toLowerCase(); } catch (_) {}
  return h === a;
}

function emailPropre(x) {
  const e = String(x || "").trim().toLowerCase();
  return e.length <= 254 && EMAIL_RE.test(e) ? e : "";
}

function erreur(e, code, message) {
  return e.json(code, { erreur: message });
}

// Le membre connecté, ou null (jeton d'un autre type refusé).
function membre(e) {
  const a = e.auth;
  if (!a || a.collection().name !== "membres") return null;
  return a;
}

function produitParSlug(slug) {
  try {
    const r = $app.findFirstRecordByFilter("produits", "slug = {:s} && actif = true && statut != 'brouillon'", { s: String(slug || "") });
    return r;
  } catch (_) { return null; }
}

function maintenant() { return new Date(); }

// Accès valide d'un membre à un produit : actif et non expiré.
function aAcces(membreId, produitId) {
  try {
    const a = $app.findFirstRecordByFilter("acces", "membre = {:m} && produit = {:p} && actif = true", { m: membreId, p: produitId });
    const fin = a.getString("fin");
    if (fin && new Date(fin.replace(" ", "T")) < maintenant()) return false;
    return true;
  } catch (_) { return false; }
}

// Trouve ou crée le membre d'une adresse.
function membreParEmail(email, source) {
  try { return $app.findAuthRecordByEmail("membres", email); } catch (_) {}
  const col = $app.findCollectionByNameOrId("membres");
  const r = new Record(col);
  r.setEmail(email);
  r.setPassword($security.randomString(48)); // jamais utilisé : connexion par code seulement
  r.setVerified(true);
  r.setEmailVisibility(true);
  r.set("source", source || "achat");
  $app.save(r);
  return r;
}

// Ouvre (ou prolonge) l'accès d'un membre à un produit et aux produits qu'il contient.
// Date lisible en français (jj/mm/aaaa), le moteur du serveur ne connaît pas les formats locaux.
function dateFr(t) { const d = new Date(t); const z = (n) => (n < 10 ? "0" : "") + n; return z(d.getUTCDate()) + "/" + z(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear(); }

// Début de l'accès d'un membre à un produit (pour la diffusion progressive), en millisecondes.
function debutAcces(membreId, produitId) {
  try { const a = $app.findFirstRecordByFilter("acces", "membre = {:m} && produit = {:p}", { m: membreId, p: produitId }); return new Date(a.getString("created").replace(" ", "T")).getTime(); } catch (_) { return Date.now(); }
}

function ouvrirAcces(membreRec, produitRec, source, commandeId) {
  const duree = produitRec.getInt("duree_jours");
  const fin = duree > 0 ? new Date(Date.now() + duree * 86400000).toISOString().replace("T", " ") : "";
  const poser = (prod, src) => {
    let a;
    try {
      a = $app.findFirstRecordByFilter("acces", "membre = {:m} && produit = {:p}", { m: membreRec.id, p: prod.id });
    } catch (_) {
      a = new Record($app.findCollectionByNameOrId("acces"));
      a.set("membre", membreRec.id);
      a.set("produit", prod.id);
    }
    const d = prod.getInt("duree_jours");
    const f = d > 0 ? new Date(Date.now() + d * 86400000).toISOString().replace("T", " ") : "";
    // un accès à vie ne redevient jamais limité
    if (!(a.getBool("actif") && !a.getString("fin"))) a.set("fin", f);
    a.set("actif", true);
    a.set("source", src);
    if (commandeId) a.set("commande", commandeId);
    $app.save(a);
  };
  poser(produitRec, source);
  for (const id of produitRec.getStringSlice("contient")) {
    try { poser($app.findRecordById("produits", id), "pack"); } catch (_) {}
  }
  return fin;
}

function fermerAcces(commandeRec) {
  const liste = $app.findRecordsByFilter("acces", "commande = {:c}", "", 50, 0, { c: commandeRec.id });
  for (const a of liste) { a.set("actif", false); $app.save(a); }
}

// Appel à l'API Stripe (formulaire encodé). Renvoie l'objet JSON, ou lève une erreur.
function stripe(methode, chemin, params) {
  const cle = $os.getenv("STRIPE_SECRET");
  if (!cle) throw new Error("STRIPE_SECRET absent");
  const corps = [];
  for (const k in (params || {})) {
    if (params[k] === undefined || params[k] === null) continue;
    corps.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(params[k])));
  }
  const res = $http.send({
    url: "https://api.stripe.com/v1/" + chemin,
    method: methode,
    timeout: 30,
    headers: {
      "authorization": "Bearer " + cle,
      "content-type": "application/x-www-form-urlencoded",
      "stripe-version": "2024-06-20",
    },
    body: corps.join("&"),
  });
  if (res.statusCode < 200 || res.statusCode >= 300) {
    const msg = (res.json && res.json.error && res.json.error.message) || ("HTTP " + res.statusCode);
    throw new Error("Stripe : " + msg);
  }
  return res.json;
}

// Vérifie la signature d'un webhook Stripe (en-tête Stripe-Signature, tolérance 5 minutes).
function signatureStripeOk(brut, entete) {
  const secret = $os.getenv("STRIPE_WEBHOOK_SECRET");
  if (!secret || !entete) return false;
  let t = "", v1 = [];
  for (const part of String(entete).split(",")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const k = part.slice(0, i).trim(), v = part.slice(i + 1).trim();
    if (k === "t") t = v;
    if (k === "v1") v1.push(v);
  }
  if (!/^\d+$/.test(t) || !v1.length) return false;
  if (Math.abs(Date.now() / 1000 - parseInt(t, 10)) > 300) return false;
  const attendu = $security.hs256(t + "." + brut, secret);
  for (const v of v1) if ($security.equal(v, attendu)) return true;
  return false;
}

// Mail simple (texte), envoyé seulement si le SMTP est réglé. Ne bloque jamais une commande.
function envoyerMail(a, sujet, texte) {
  try {
    const msg = new MailerMessage({
      from: { address: $app.settings().meta.senderAddress, name: $app.settings().meta.senderName },
      to: [{ address: a }],
      subject: sujet,
      text: texte,
      html: "<div style=\"font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#111\">" +
        texte.split("\n").map((x) => x.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]))).join("<br>") + "</div>",
    });
    $app.newMailClient().send(msg);
    return true;
  } catch (err) {
    $app.logger().warn("mail non envoyé", "a", a, "erreur", String(err));
    return false;
  }
}

// Valeur d'un réglage du back-office (collection « reglages »), ou la valeur par défaut.
function reglage(cle, defaut) {
  try {
    const t = $app.findFirstRecordByFilter("reglages", "cle = {:c}", { c: cle }).getString("valeur");
    if (!t) return defaut;
    const v = JSON.parse(t);
    return v === null || v === undefined ? defaut : v;
  } catch (_) { return defaut; }
}

// Le membre connecté s'il est admin (ou un superuser), sinon null.
// Un compte admin n'a ses droits que par l'adresse du back-office, jamais depuis le site (18/12/2026).
function admin(e) {
  try { if (e.hasSuperuserAuth && e.hasSuperuserAuth()) return e.auth; } catch (_) {}
  if (!hoteAdmin(e)) return null;
  const m = membre(e);
  return m && m.getBool("admin") ? m : null;
}

// Code promo valable pour un produit à cet instant (et si les codes sont allumés), sinon null.
function codeValable(code, produitId) {
  const c = String(code || "").trim().toUpperCase();
  if (!c || !/^[A-Z0-9_-]{1,40}$/.test(c)) return null;
  if (reglage("codes_actifs", false) !== true) return null;
  let r;
  try { r = $app.findFirstRecordByFilter("codes", "code = {:c} && actif = true", { c }); } catch (_) { return null; }
  const now = new Date();
  const d = r.getString("debut"), f = r.getString("fin");
  if (d && new Date(d.replace(" ", "T")) > now) return null;
  if (f && new Date(f.replace(" ", "T")) < now) return null;
  const max = r.getInt("max_utilisations");
  if (max > 0 && r.getInt("utilisations") >= max) return null;
  const prods = r.getStringSlice("produits");
  if (prods.length && prods.indexOf(produitId) < 0) return null;
  return r;
}

// Remise en centimes sur un paiement (une échéance si 3 fois).
function remise(codeRec, montant, nbPaiements) {
  if (!codeRec) return 0;
  const v = codeRec.getFloat("valeur");
  const x = codeRec.getString("type") === "pourcentage" ? Math.round(montant * Math.min(v, 100) / 100) : Math.round(v / (nbPaiements || 1));
  return Math.max(0, Math.min(x, montant - 100)); // Stripe : 1 € minimum par paiement
}

function affilieParCode(code) {
  const c = String(code || "").trim().toLowerCase();
  if (!/^[a-z0-9-]{1,40}$/.test(c)) return null;
  try { return $app.findFirstRecordByFilter("affilies", "code = {:c} && actif = true", { c }); } catch (_) { return null; }
}

// Adresses des admins (pour l'alerte de vente).
function adressesAdmins() {
  return $app.findRecordsByFilter("membres", "admin = true", "", 20, 0).map((r) => r.email()).filter(Boolean);
}

function csv(lignes) {
  const q = (v) => { const t = String(v === null || v === undefined ? "" : v); return /[",;\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  return "\ufeff" + lignes.map((l) => l.map(q).join(";")).join("\r\n");
}

module.exports = { dateFr, debutAcces,
  siteUrl, adminUrl, hoteAdmin, emailPropre, erreur, membre, produitParSlug, aAcces, membreParEmail,
  ouvrirAcces, fermerAcces, stripe, signatureStripeOk, envoyerMail,
  reglage, admin, codeValable, remise, affilieParCode, adressesAdmins, csv,
};
