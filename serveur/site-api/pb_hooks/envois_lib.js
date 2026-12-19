// Mails groupés du site (18/12/2026). Envoi par le serveur mail réglé dans PocketBase (Brevo depuis le 19/12/2026),
// au rythme du réglage « envoi_par_heure », dans la limite du réglage « envoi_par_jour »,
// avec lien de désinscription dans chaque mail.

// Plan gratuit Brevo : 300 mails par jour en tout. Les mails groupés et la séquence en prennent au plus
// « envoi_par_jour » (250 par défaut) : le reste est gardé pour les mails du site (codes, accès, ventes).
function jourUtc() { return new Date().toISOString().slice(0, 10); }

function compteur() {
  let r = null;
  try { r = $app.findFirstRecordByFilter("reglages", "cle = 'envois_jour'"); } catch (_) {}
  if (!r) { r = new Record($app.findCollectionByNameOrId("reglages")); r.set("cle", "envois_jour"); r.set("valeur", { jour: jourUtc(), n: 0 }); }
  return r;
}

function lireCompteur(r) {
  let v = null; try { v = JSON.parse(r.getString("valeur") || "null"); } catch (_) {}
  if (!v || v.jour !== jourUtc()) v = { jour: jourUtc(), n: 0 };
  return v;
}

// Combien de mails groupés peuvent encore partir aujourd'hui (jour UTC).
function restantAujourdhui() {
  const L = require(`${__hooks}/site_lib.js`);
  const max = Math.max(0, Number(L.reglage("envoi_par_jour", 250)) || 0);
  return Math.max(0, max - lireCompteur(compteur()).n);
}

function compter() {
  try { const r = compteur(); const v = lireCompteur(r); v.n++; r.set("valeur", v); $app.save(r); } catch (_) {}
}

function lienDesinscription(jeton) {
  const L = require(`${__hooks}/site_lib.js`);
  return L.siteUrl() + "/desinscription.html?j=" + encodeURIComponent(jeton);
}

function echapper(x) {
  return String(x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]));
}

// Texte brut → HTML simple : sauts de ligne gardés, adresses http(s) rendues cliquables.
function versHtml(texte) {
  return texte.split("\n").map((ligne) => echapper(ligne).replace(/https?:\/\/[^\s<]+/g, (u) => "<a href=\"" + u + "\" style=\"color:#111\">" + u + "</a>")).join("<br>");
}

// Envoie un mail groupé à une adresse ; true si parti.
function envoyer(email, objet, texte, jeton) {
  texte = String(texte).replace(/\{site\}/g, require(`${__hooks}/site_lib.js`).siteUrl());
  const lien = jeton ? lienDesinscription(jeton) : "";
  const pied = lien ? "\n\n———\nTu reçois ce mail parce que tu es inscrit aux mails privés de Muslim Life.\nTe désinscrire en un clic : " + lien : "";
  try {
    const msg = new MailerMessage({
      from: { address: $app.settings().meta.senderAddress, name: $app.settings().meta.senderName },
      to: [{ address: email }],
      subject: objet,
      text: texte + pied,
      html: "<div style=\"font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#111;max-width:620px\">" + versHtml(texte) +
        (lien ? "<p style=\"margin-top:32px;font-size:12px;color:#777\">Tu reçois ce mail parce que tu es inscrit aux mails privés de Muslim Life.<br><a href=\"" + lien + "\" style=\"color:#777\">Te désinscrire en un clic</a></p>" : "") + "</div>",
      // Désinscription en un clic depuis Gmail ou Yahoo (RFC 8058) : le bouton envoie un POST à cette adresse.
      headers: lien ? { "List-Unsubscribe": "<" + require(`${__hooks}/site_lib.js`).siteUrl() + "/api/ml/desinscription/" + encodeURIComponent(jeton) + ">", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : {},
    });
    $app.newMailClient().send(msg);
    compter();
    return true;
  } catch (err) {
    $app.logger().warn("mail groupé non envoyé", "a", email, "erreur", String(err));
    return false;
  }
}

// Abonnés visés par un envoi : abonnés non désinscrits, filtrés par produit possédé, non possédé, ou étiquette d'élève.
function destinataires(cible) {
  cible = cible || {};
  const abonnes = $app.findRecordsByFilter("abonnes", "desabonne != true", "created", 20000, 0);
  let garde = null;
  const avec = (filtre, params) => {
    const s = {};
    $app.findRecordsByFilter("acces", filtre, "", 20000, 0, params).forEach((a) => {
      try { s[$app.findRecordById("membres", a.getString("membre")).email().toLowerCase()] = true; } catch (_) {}
    });
    return s;
  };
  if (cible.produit) garde = avec("produit = {:p} && actif = true", { p: cible.produit });
  const exclus = cible.sans_produit ? avec("produit = {:p} && actif = true", { p: cible.sans_produit }) : {};
  let etiq = null;
  if (cible.etiquette) {
    etiq = {};
    $app.findRecordsByFilter("membres", "tags ~ {:t}", "", 20000, 0, { t: cible.etiquette }).forEach((m) => {
      let t = []; try { t = JSON.parse(m.getString("tags") || "[]"); } catch (_) {}
      if (Array.isArray(t) && t.indexOf(cible.etiquette) >= 0) etiq[m.email().toLowerCase()] = true;
    });
  }
  return abonnes.filter((a) => {
    const em = a.getString("email").toLowerCase();
    if (garde && !garde[em]) return false;
    if (exclus[em]) return false;
    if (etiq && !etiq[em]) return false;
    return true;
  });
}

module.exports = { envoyer, destinataires, lienDesinscription, restantAujourdhui };
