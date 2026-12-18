/// <reference path="../pb_data/types.d.ts" />
// Site Muslim Life : back-office (14/12/2026). Routes réservées aux admins (/api/ml/admin/*),
// statistiques de visite, et accès admin pour l'adresse du compte superuser.

// L'adresse du compte superuser reçoit un compte membre admin à sa première demande de code.
// Ainsi Sami entre dans le back-office (admin.muslimlifefitness.com depuis le 18/12) avec admin@muslimlifefitness.com, sans tunnel SSH.
onRecordRequestOTPRequest((e) => {
  try {
    const email = String((e.requestInfo().body || {}).email || "").trim().toLowerCase();
    if (email) {
      let su = null;
      try { su = $app.findAuthRecordByEmail("_superusers", email); } catch (_) {}
      if (su) {
        let m = null;
        try { m = $app.findAuthRecordByEmail("membres", email); } catch (_) {}
        if (!m) {
          m = new Record($app.findCollectionByNameOrId("membres"));
          m.setEmail(email); m.setPassword($security.randomString(48)); m.setVerified(true); m.setEmailVisibility(true);
          m.set("source", "manuel"); m.set("nom", "Admin");
        }
        if (!m.getBool("admin")) { m.set("admin", true); $app.save(m); e.record = m; }
        else if (!e.record) e.record = m;
      }
    }
  } catch (err) { $app.logger().warn("admin : création du compte impossible", "erreur", String(err)); }
  e.next();
}, "membres");

// Le lien du mail de code d'un compte admin mène au back-office, pas à la connexion du site (18/12/2026).
onMailerRecordOTPSend((e) => {
  try {
    if (e.record && e.record.getBool("admin") && e.message) {
      const L = require(`${__hooks}/site_lib.js`);
      const vers = L.adminUrl() + "/#otp=";
      const re = /https?:\/\/[^"'\s<>]*\/connexion\.html#otp=/g;
      if (e.message.html) e.message.html = String(e.message.html).replace(re, vers).split("Entrer dans mon espace").join("Ouvrir le back-office");
      if (e.message.text) e.message.text = String(e.message.text).replace(re, vers).split("Entrer dans mon espace").join("Ouvrir le back-office");
      e.message.subject = "Ton code du back-office Muslim Life";
    }
  } catch (err) { $app.logger().warn("admin : lien du code non changé", "erreur", String(err)); }
  e.next();
}, "membres");

// Une page vue (sans adresse IP, sans cookie) : page, source, téléphone ou non.
routerAdd("POST", "/api/ml/visite", (e) => {
  const b = e.requestInfo().body || {};
  const page = String(b.page || "index").toLowerCase().replace(/\.html$/, "");
  if (!/^[a-z0-9-]{1,80}$/.test(page)) return e.json(200, { ok: true });
  if (/^(admin|connexion|espace|formation|merci)$/.test(page)) return e.json(200, { ok: true });
  let source = String(b.source || "direct").toLowerCase().replace(/^www\./, "");
  if (!/^[a-z0-9._-]{1,80}$/.test(source)) source = "autre";
  const ua = String(e.request.header.get("User-Agent") || "");
  if (/bot|crawl|spider|preview|curl|wget|python|headless/i.test(ua)) return e.json(200, { ok: true });
  const r = new Record($app.findCollectionByNameOrId("visites"));
  r.set("jour", new Date().toISOString().slice(0, 10));
  r.set("page", page);
  r.set("source", source);
  r.set("mobile", /Mobi|Android|iPhone/i.test(ua));
  $app.save(r);
  return e.json(200, { ok: true });
});

// Qui suis-je côté back-office (pour que admin.html sache s'il peut s'ouvrir).
routerAdd("GET", "/api/ml/admin/moi", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const a = L.admin(e);
  if (!a) return L.erreur(e, 403, "Réservé à l'admin.");
  return e.json(200, { email: a.email(), nom: a.getString("nom") || "", site: L.siteUrl() });
});

// Vue d'ensemble (comme l'accueil de Podia) : chiffres, chiffre d'affaires par mois, activité récente.
routerAdd("GET", "/api/ml/admin/resume", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  const maintenant = new Date();
  const debutMois = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), 1));
  const il30 = new Date(Date.now() - 30 * 86400000);
  const d = (r, k) => new Date(String(r.getString(k)).replace(" ", "T"));

  const commandes = $app.findRecordsByFilter("commandes", "statut != 'en_attente'", "-created", 5000, 0);
  const produits = {};
  for (const p of $app.findAllRecords("produits")) produits[p.id] = p.getString("nom");
  let ca = 0, caMois = 0, ca30 = 0, ventes = 0, ventesMois = 0, enAttente = 0;
  const parMois = {};
  const nbMois = {};
  for (const c of commandes) {
    if (c.getString("statut") !== "payee") continue;
    const t = c.getInt("total_paye") || c.getInt("montant");
    const dt = d(c, "created");
    ventes++; ca += t;
    if (dt >= debutMois) { ventesMois++; caMois += t; }
    if (dt >= il30) ca30 += t;
    const k = dt.toISOString().slice(0, 7); parMois[k] = (parMois[k] || 0) + t; nbMois[k] = (nbMois[k] || 0) + 1;
    if (c.getString("mode") === "trois_fois") enAttente += Math.max(0, (c.getInt("nb_echeances") || 3) - c.getInt("echeances_payees")) * c.getInt("montant");
  }
  const mois = [];
  for (let i = 11; i >= 0; i--) {
    const x = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth() - i, 1)).toISOString().slice(0, 7);
    mois.push({ mois: x, montant: parMois[x] || 0, nombre: nbMois[x] || 0 });
  }
  const membres = $app.findRecordsByFilter("membres", "admin != true", "-created", 5000, 0);
  const abonnes = $app.findRecordsByFilter("abonnes", "desabonne != true", "-created", 5000, 0);
  const contacts = {};
  for (const m of membres) contacts[m.email()] = 1;
  for (const a of abonnes) contacts[a.getString("email")] = 1;
  const visites30 = $app.findRecordsByFilter("visites", "jour >= {:j}", "", 100000, 0, { j: il30.toISOString().slice(0, 10) }).length;

  const fil = [];
  for (const c of commandes.slice(0, 40)) {
    fil.push({ quand: c.getString("created"), type: c.getString("statut"), qui: c.getString("email"),
      quoi: produits[c.getString("produit")] || "?", montant: c.getInt("total_paye") || c.getInt("montant"),
      detail: c.getString("mode") === "trois_fois" ? (c.getInt("nb_echeances") || 3) + " fois, " + c.getInt("echeances_payees") + " sur " + (c.getInt("nb_echeances") || 3) : "" });
  }
  for (const a of abonnes.slice(0, 20)) fil.push({ quand: a.getString("created"), type: "abonne", qui: a.getString("email"), quoi: a.getString("source") || "site" });
  for (const m of membres.slice(0, 20)) if (m.getString("source") !== "achat") fil.push({ quand: m.getString("created"), type: "membre", qui: m.email(), quoi: m.getString("source") || "" });
  fil.sort((a, b) => (a.quand < b.quand ? 1 : -1));

  return e.json(200, {
    contacts: Object.keys(contacts).length, membres: membres.length, abonnes: abonnes.length,
    ventes, ventes_mois: ventesMois, ca, ca_mois: caMois, ca_30: ca30, en_attente: enAttente,
    visites_30: visites30, mois, activite: fil.slice(0, 40),
  });
});

// Statistiques : visites par jour, pages, sources, téléphone, ventes par jour, taux d'achat par page de vente.
routerAdd("GET", "/api/ml/admin/stats", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  const jours = Math.min(365, Math.max(7, parseInt((e.requestInfo().query || {}).jours || "30", 10) || 30));
  const depuis = new Date(Date.now() - (jours - 1) * 86400000).toISOString().slice(0, 10);
  const vis = $app.findRecordsByFilter("visites", "jour >= {:j}", "", 200000, 0, { j: depuis });
  const parJour = {}, pages = {}, sources = {};
  let mobile = 0;
  for (const v of vis) {
    const j = v.getString("jour"); parJour[j] = (parJour[j] || 0) + 1;
    pages[v.getString("page")] = (pages[v.getString("page")] || 0) + 1;
    sources[v.getString("source")] = (sources[v.getString("source")] || 0) + 1;
    if (v.getBool("mobile")) mobile++;
  }
  const ventesJour = {}, ventesPage = {};
  const prods = {};
  for (const p of $app.findAllRecords("produits")) prods[p.id] = p.getString("page").replace(/\.html$/, "");
  for (const c of $app.findRecordsByFilter("commandes", "statut = 'payee' && created >= {:d}", "", 10000, 0, { d: depuis + " 00:00:00" })) {
    const j = c.getString("created").slice(0, 10);
    ventesJour[j] = (ventesJour[j] || 0) + 1;
    const pg = prods[c.getString("produit")] || "";
    ventesPage[pg] = (ventesPage[pg] || 0) + 1;
  }
  const serie = [];
  for (let i = jours - 1; i >= 0; i--) {
    const j = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    serie.push({ jour: j, visites: parJour[j] || 0, ventes: ventesJour[j] || 0 });
  }
  const tri = (o) => Object.keys(o).map((k) => ({ cle: k, n: o[k] })).sort((a, b) => b.n - a.n).slice(0, 15);
  const conversion = Object.keys(ventesPage).map((pg) => ({ page: pg, ventes: ventesPage[pg], visites: pages[pg] || 0 }));
  return e.json(200, { jours, total: vis.length, mobile, serie, pages: tri(pages), sources: tri(sources), conversion });
});

// Fiche d'un élève : accès, commandes, progression par formation.
routerAdd("GET", "/api/ml/admin/eleve/{id}", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  let m;
  try { m = $app.findRecordById("membres", e.request.pathValue("id")); } catch (_) { return L.erreur(e, 404, "Élève introuvable."); }
  const acces = $app.findRecordsByFilter("acces", "membre = {:m}", "-created", 200, 0, { m: m.id }).map((a) => {
    let p = null; try { p = $app.findRecordById("produits", a.getString("produit")); } catch (_) {}
    let total = 0, faites = 0;
    if (p) {
      total = $app.findRecordsByFilter("lecons", "produit = {:p}", "", 2000, 0, { p: p.id }).length;
      faites = $app.findRecordsByFilter("progression", "membre = {:m} && lecon.produit = {:p} && faite = true", "", 2000, 0, { m: m.id, p: p.id }).length;
    }
    return { id: a.id, produit: p ? p.getString("nom") : "?", produit_id: a.getString("produit"), source: a.getString("source"),
      fin: a.getString("fin") || null, actif: a.getBool("actif"), debut: a.getString("created"), lecons: total, faites };
  });
  const commandes = $app.findRecordsByFilter("commandes", "membre = {:m} || email = {:e}", "-created", 200, 0, { m: m.id, e: m.email() }).map((c) => {
    let nom = "?"; try { nom = $app.findRecordById("produits", c.getString("produit")).getString("nom"); } catch (_) {}
    return { id: c.id, quand: c.getString("created"), produit: nom, statut: c.getString("statut"), mode: c.getString("mode"),
      montant: c.getInt("montant"), total_paye: c.getInt("total_paye"), echeances: c.getInt("echeances_payees"), nb_echeances: c.getInt("nb_echeances") || 3, id: c.id, stripe: !!c.getString("stripe_paiement"), code: c.getString("code_promo") };
  });
  let abonne = null;
  try { const a = $app.findFirstRecordByFilter("abonnes", "email = {:e}", { e: m.email() }); abonne = { desabonne: a.getBool("desabonne"), depuis: a.getString("created") }; } catch (_) {}
  // Fil d'activité (comme Podia) : achats, échéances, accès, leçons terminées, avis, liste d'attente.
  const activite = [];
  commandes.forEach((c) => {
    if (c.statut === "payee" || c.statut === "remboursee") activite.push({ quand: c.quand, quoi: "a acheté " + c.produit + (c.mode === "trois_fois" ? " (" + c.nb_echeances + " fois, " + c.echeances + " payées)" : "") });
    if (c.statut === "remboursee") activite.push({ quand: c.quand, quoi: "remboursé : " + c.produit });
    if (c.statut === "annulee") activite.push({ quand: c.quand, quoi: "a abandonné sa commande de " + c.produit });
  });
  acces.filter((a) => a.source !== "achat").forEach((a) => activite.push({ quand: a.debut, quoi: "accès ouvert à " + a.produit + " (" + (a.source || "manuel") + ")" }));
  let derniere = "";
  try {
    $app.findRecordsByFilter("progression", "membre = {:m}", "-updated", 30, 0, { m: m.id }).forEach((g) => {
      const q = g.getString("updated") || g.getString("created");
      if (q && q > derniere) derniere = q;
      if (g.getBool("faite")) { let t = "une leçon"; try { t = "« " + $app.findRecordById("lecons", g.getString("lecon")).getString("titre") + " »"; } catch (_) {} activite.push({ quand: q, quoi: "a terminé " + t }); }
    });
  } catch (_) {}
  const attentes = [];
  try { $app.findRecordsByFilter("attentes", "email = {:e}", "-created", 20, 0, { e: m.email() }).forEach((a) => { let n = "?"; try { n = $app.findRecordById("produits", a.getString("produit")).getString("nom"); } catch (_) {} attentes.push({ produit: n, quand: a.getString("created") }); activite.push({ quand: a.getString("created"), quoi: "s'est inscrit sur la liste d'attente de " + n }); }); } catch (_) {}
  try { $app.findRecordsByFilter("avis", "membre = {:m}", "-created", 20, 0, { m: m.id }).forEach((v) => activite.push({ quand: v.getString("created"), quoi: "a laissé un avis (" + v.getInt("note") + "/5)" })); } catch (_) {}
  activite.sort((x, y) => (x.quand < y.quand ? 1 : -1));
  const enAttente = commandes.filter((c) => c.mode === "trois_fois" && c.statut === "payee").reduce((t, c) => t + Math.max(0, c.nb_echeances - c.echeances) * c.montant, 0);
  return e.json(200, { id: m.id, email: m.email(), nom: m.getString("nom"), genre: m.getString("genre"), admin: m.getBool("admin"),
    source: m.getString("source"), note: m.getString("note"), tags: m.get("tags") || [], depuis: m.getString("created"), acces, commandes, abonne,
    derniere_activite: derniere || null, en_attente: enAttente, attentes, activite: activite.slice(0, 60) });
});

// Affiliés : ventes, commissions dues, versées, restant à verser.
routerAdd("GET", "/api/ml/admin/affilies", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  const out = $app.findRecordsByFilter("affilies", "", "-created", 500, 0).map((a) => {
    let ventes = 0, ca = 0, du = 0, verse = 0;
    for (const c of $app.findRecordsByFilter("commandes", "affilie = {:a} && statut = 'payee'", "", 5000, 0, { a: a.id })) {
      ventes++; ca += c.getInt("total_paye"); du += c.getInt("commission");
    }
    for (const v of $app.findRecordsByFilter("versements", "affilie = {:a}", "", 5000, 0, { a: a.id })) verse += v.getInt("montant");
    return { id: a.id, nom: a.getString("nom"), email: a.getString("email"), code: a.getString("code"), commission: a.getFloat("commission"),
      actif: a.getBool("actif"), note: a.getString("note"), ventes, ca, du, verse, reste: Math.max(0, du - verse) };
  });
  return e.json(200, { affilies: out, jours: L.reglage("affiliation_jours", 30) });
});

// Exports CSV (ouvrables dans Excel ou importables dans Brevo).
routerAdd("GET", "/api/ml/admin/export/{quoi}", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  const quoi = e.request.pathValue("quoi");
  const prods = {};
  for (const p of $app.findAllRecords("produits")) prods[p.id] = p.getString("nom");
  let lignes, nom;
  if (quoi === "audience") {
    const vus = {};
    lignes = [["email", "nom", "type", "produits", "newsletter", "depuis"]];
    for (const m of $app.findRecordsByFilter("membres", "", "-created", 10000, 0)) {
      const ps = $app.findRecordsByFilter("acces", "membre = {:m} && actif = true", "", 100, 0, { m: m.id }).map((a) => prods[a.getString("produit")] || "").join(" | ");
      let nl = "non"; try { nl = $app.findFirstRecordByFilter("abonnes", "email = {:e}", { e: m.email() }).getBool("desabonne") ? "désabonné" : "oui"; } catch (_) {}
      lignes.push([m.email(), m.getString("nom"), m.getBool("admin") ? "admin" : "élève", ps, nl, m.getString("created").slice(0, 10)]);
      vus[m.email()] = 1;
    }
    for (const a of $app.findRecordsByFilter("abonnes", "", "-created", 20000, 0)) {
      if (vus[a.getString("email")]) continue;
      lignes.push([a.getString("email"), "", "abonné", "", a.getBool("desabonne") ? "désabonné" : "oui", a.getString("created").slice(0, 10)]);
    }
    nom = "audience";
  } else if (quoi === "ventes") {
    lignes = [["date", "email", "produit", "mode", "statut", "montant_par_paiement", "total_paye", "echeances", "code", "remise", "affilie", "commission"]];
    const affs = {};
    for (const a of $app.findAllRecords("affilies")) affs[a.id] = a.getString("nom");
    for (const c of $app.findRecordsByFilter("commandes", "", "-created", 20000, 0)) {
      lignes.push([c.getString("created").slice(0, 16), c.getString("email"), prods[c.getString("produit")] || "", c.getString("mode"), c.getString("statut"),
        (c.getInt("montant") / 100).toFixed(2), (c.getInt("total_paye") / 100).toFixed(2), c.getInt("echeances_payees"), c.getString("code_promo"),
        (c.getInt("remise") / 100).toFixed(2), affs[c.getString("affilie")] || "", (c.getInt("commission") / 100).toFixed(2)]);
    }
    nom = "ventes";
  } else return L.erreur(e, 404, "Export inconnu.");
  e.response.header().set("Content-Type", "text/csv; charset=utf-8");
  e.response.header().set("Content-Disposition", "attachment; filename=\"muslim-life-" + nom + "-" + new Date().toISOString().slice(0, 10) + ".csv\"");
  return e.string(200, L.csv(lignes));
});

// Remboursement depuis le back-office (comme Podia) : paiement en une fois seulement, montant total.
// Le webhook charge.refunded ferme ensuite les accès. Un paiement en plusieurs fois se rembourse depuis Stripe.
routerAdd("POST", "/api/ml/admin/rembourser/{id}", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  let c; try { c = $app.findRecordById("commandes", e.request.pathValue("id")); } catch (_) { return L.erreur(e, 404, "Commande introuvable."); }
  if (c.getString("statut") !== "payee") return L.erreur(e, 400, "Seule une commande payée se rembourse.");
  if (c.getString("mode") !== "une_fois" || !c.getString("stripe_paiement")) return L.erreur(e, 400, "Ce paiement se rembourse depuis Stripe (paiement en plusieurs fois ou manuel).");
  try { L.stripe("POST", "refunds", { payment_intent: c.getString("stripe_paiement"), reason: "requested_by_customer" }); }
  catch (err) { return L.erreur(e, 502, "Stripe a refusé le remboursement : " + String(err).slice(0, 200)); }
  return e.json(200, { ok: true });
});
