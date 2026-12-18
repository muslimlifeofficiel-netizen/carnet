// Site Muslim Life : fonctions de l'espace membre v2 (17/12/2026).

function date(s) { return s ? new Date(String(s).replace(" ", "T")) : null; }

// Campagne en cours pour un produit (la plus forte si plusieurs), ou null.
function campagne(p) {
  const now = new Date();
  let best = null;
  let liste = [];
  try { liste = $app.findRecordsByFilter("campagnes", "actif = true", "-pourcentage", 50, 0); } catch (_) { return null; }
  for (const c of liste) {
    const d = date(c.getString("debut")), f = date(c.getString("fin"));
    if (!d || !f || d > now || f < now) continue;
    const ps = c.getStringSlice("produits");
    if (ps.length ? ps.indexOf(p.id) < 0 : p.getString("type") !== "formation") continue;
    if (!best || c.getFloat("pourcentage") > best.getFloat("pourcentage")) best = c;
  }
  return best;
}

// Prix le plus bas pratiqué pendant les 30 jours précédant une date (règle des annonces de réduction).
function reference30(p, avant) {
  const fin = avant || new Date();
  const debut = new Date(fin.getTime() - 30 * 86400000);
  let hist = [];
  try { hist = $app.findRecordsByFilter("historique_prix", "produit = {:p}", "created", 500, 0, { p: p.id }); } catch (_) {}
  if (!hist.length) return p.getInt("prix");
  // prix en vigueur au début de la fenêtre, puis chaque changement dans la fenêtre
  let enVigueur = null;
  let min = null;
  for (const h of hist) {
    const t = date(h.getString("created"));
    if (t <= debut) { enVigueur = h.getInt("prix"); continue; }
    if (t > fin) break;
    min = min === null ? h.getInt("prix") : Math.min(min, h.getInt("prix"));
  }
  if (enVigueur !== null) min = min === null ? enVigueur : Math.min(min, enVigueur);
  return min === null ? p.getInt("prix") : min;
}

// Prix à payer maintenant (une fois et 3 fois), prix catalogue, prix de référence et campagne.
function prix(p) {
  const c = campagne(p);
  const catalogue = p.getInt("prix");
  const out = { prix: catalogue, prix_3x: p.getInt("prix_3x"), catalogue, reference: null, campagne: null };
  if (!c) return out;
  const pc = Math.min(90, Math.max(1, c.getFloat("pourcentage")));
  const r = (v) => Math.max(100, Math.round(v * (100 - pc) / 100));
  out.prix = r(catalogue);
  if (out.prix_3x) out.prix_3x = r(out.prix_3x);
  out.reference = reference30(p, date(c.getString("debut")));
  out.campagne = { titre: c.getString("titre"), badge: c.getString("badge"), message: c.getString("message"), pourcentage: pc, fin: c.getString("fin") };
  return out;
}

// Produit payable : en vente en ligne, ou hors vente avec sa clé privée (Premium après l'Appel Bilan).
function vendable(p, cle) {
  if (!p || p.getInt("prix") <= 0 || p.getString("statut") === "ferme") return false;
  if (p.getBool("vente_en_ligne")) return true;
  const k = p.getString("cle_privee");
  return k.length >= 20 && String(cle || "") === k;
}

// Les produits qui peuvent aller dans un panier : formations et guides payés en une fois.
function enPanier(p) {
  return ["formation", "guide"].indexOf(p.getString("type")) >= 0 && p.getBool("vente_en_ligne") && p.getInt("prix") > 0;
}

// Ressources d'une formation (leconId vide = celles de la formation entière), avec lien de téléchargement protégé.
function ressources(m, produitId, leconId) {
  let liste = [];
  try {
    liste = $app.findRecordsByFilter("ressources", leconId ? "produit = {:p} && lecon = {:l}" : "produit = {:p} && lecon = ''", "ordre,created", 200, 0, { p: produitId, l: leconId });
  } catch (_) { return []; }
  let jeton = "";
  try { jeton = m.newFileToken(); } catch (_) {}
  const out = [];
  for (const r of liste) {
    if (r.getString("type") === "lien") {
      const u = r.getString("lien");
      if (/^https:\/\//.test(u)) out.push({ titre: r.getString("titre"), type: "lien", url: u });
    } else if (r.getString("fichier")) {
      const f = r.getString("fichier");
      out.push({ titre: r.getString("titre"), type: "fichier", extension: (f.match(/\.([a-z0-9]{1,6})$/i) || ["", ""])[1].toLowerCase(),
        url: "/api/files/" + r.collection().id + "/" + r.id + "/" + encodeURIComponent(f) + "?token=" + jeton + "&download=1" });
    }
  }
  return out;
}

// Numéro lisible d'une demande de rétractation : R-AAAAMMJJ-XXXX.
function numero() {
  return "R-" + new Date().toISOString().slice(0, 10).replace(/-/g, "") + "-" + $security.randomStringWithAlphabet(4, "ABCDEFGHJKLMNPQRSTUVWXYZ23456789");
}

function propre(x, max) { return String(x || "").replace(/[\u0000-\u0008\u000b-\u001f<>]/g, "").trim().slice(0, max); }

// Demandes d'avis par mail : formations et guides N jours après l'achat, coachings à la fin de l'accès.
// Une seule demande par commande ; rien si l'élève a déjà donné son avis, ou si la commande est remboursée.
function demandesAvis() {
  const L = require(`${__hooks}/site_lib.js`);
  if (L.reglage("avis_demandes", true) !== true) return 0;
  const jours = Math.max(1, Number(L.reglage("avis_jours", 10)) || 10);
  const now = new Date();
  let liste = [];
  try { liste = $app.findRecordsByFilter("commandes", "statut = 'payee' && avis_demande = '' && membre != ''", "created", 500, 0); } catch (_) { return 0; }
  let n = 0;
  for (const c of liste) {
    let p;
    try { p = $app.findRecordById("produits", c.getString("produit")); } catch (_) { continue; }
    const type = p.getString("type");
    if (type === "rendez-vous") continue;
    let pret = false;
    if (type === "formation" || type === "guide" || type === "pack") {
      pret = date(c.getString("created")) <= new Date(now.getTime() - jours * 86400000);
    } else {
      try {
        const a = $app.findFirstRecordByFilter("acces", "commande = {:c}", { c: c.id });
        const fin = date(a.getString("fin"));
        pret = !!fin && fin <= now;
      } catch (_) { pret = false; }
    }
    if (!pret) continue;
    const deja = (() => { try { $app.findFirstRecordByFilter("avis", "membre = {:m} && produit = {:p}", { m: c.getString("membre"), p: p.id }); return true; } catch (_) { return false; } })();
    c.set("avis_demande", now.toISOString().replace("T", " "));
    if (deja) { $app.save(c); continue; }
    const jeton = $security.randomString(40);
    c.set("avis_jeton", jeton);
    $app.save(c);
    const nom = p.getString("nom");
    const coaching = type === "coaching";
    const lien = L.siteUrl() + "/avis.html?t=" + jeton;
    L.envoyerMail(c.getString("email"), "Ton avis sur " + nom,
      "Salam alaykoum,\n\n" +
      (coaching ? "Ton " + nom + " vient de se terminer." : "Ça fait " + jours + " jours que tu as " + nom + ".") + "\n\n" +
      "Je voudrais savoir ce que ça t'a apporté.\nCe qui t'a servi. Ce qui t'a manqué.\n\n" +
      "Ton avis m'aide à " + (coaching ? "améliorer le coaching" : "améliorer la formation") + ".\nEt il aide ceux qui hésitent encore à se lancer.\n\n" +
      "Ça prend deux minutes :\n" + lien + "\n\nIbn Jawad\nMuslim Life");
    n++;
  }
  return n;
}

// Upsells proposés quand on paie ces produits (un par produit proposé, le moins cher gagne).
// Jamais un produit déjà dans la commande, ni un produit que le membre connecté possède déjà.
function upsells(produitIds, membreId) {
  const L = require(`${__hooks}/site_lib.js`);
  const out = {};
  for (const id of produitIds) {
    let liste = [];
    try { liste = $app.findRecordsByFilter("upsells", "declencheur = {:d} && actif = true", "ordre,created", 20, 0, { d: id }); } catch (_) { continue; }
    for (const u of liste) {
      const pid = u.getString("propose");
      if (produitIds.indexOf(pid) >= 0) continue;
      let q;
      try { q = $app.findRecordById("produits", pid); } catch (_) { continue; }
      if (!q.getBool("actif") || !q.getBool("vente_en_ligne") || q.getInt("prix") <= 0 || q.getString("statut") !== "publie") continue;
      if (membreId && L.aAcces(membreId, pid)) continue;
      const prix = Math.min(u.getInt("prix"), q.getInt("prix"));
      if (out[pid] && out[pid].prix <= prix) continue;
      out[pid] = { slug: q.getString("slug"), nom: q.getString("nom"), type: q.getString("type"), texte: u.getString("texte"),
        prix, catalogue: q.getInt("prix"), id: pid, upsell: u.id };
    }
  }
  return Object.keys(out).map((k) => out[k]);
}

// Places restantes (null = pas de limite). Compte les commandes payées du produit.
function placesRestantes(p) {
  const max = p.getInt("places_max");
  if (!max) return null;
  let n = 0;
  try { n = $app.countRecords("commandes", $dbx.exp("produit = {:p} AND statut = 'payee'", { p: p.id })); } catch (_) {}
  return Math.max(0, max - n);
}

module.exports = { vendable, placesRestantes, campagne, reference30, prix, enPanier, ressources, numero, propre, demandesAvis, upsells };
