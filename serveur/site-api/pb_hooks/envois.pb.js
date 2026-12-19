/// <reference path="../pb_data/types.d.ts" />
// Mails groupés, séquence de bienvenue, lien de paiement privé (18/12/2026).

// Nombre de personnes visées, avant de lancer.
routerAdd("POST", "/api/ml/admin/envois/compte", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const V = require(`${__hooks}/envois_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  const b = e.requestInfo().body || {};
  return e.json(200, { total: V.destinataires(b.cible || {}).length });
});

// Mail de test, envoyé à l'admin connecté.
routerAdd("POST", "/api/ml/admin/envois/{id}/test", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const V = require(`${__hooks}/envois_lib.js`);
  const a = L.admin(e);
  if (!a) return L.erreur(e, 403, "Réservé à l'admin.");
  let ev = null; try { ev = $app.findRecordById("envois", e.request.pathValue("id")); } catch (_) {}
  if (!ev) return L.erreur(e, 404, "Mail introuvable.");
  const ok = V.envoyer(a.email(), "[TEST] " + ev.getString("objet"), ev.getString("texte"), "test-" + $security.randomString(30));
  if (!ok) return L.erreur(e, 502, "Le serveur mail a refusé l'envoi. Regarde les réglages mail.");
  return e.json(200, { ok: true, a: a.email() });
});

// Lancement : la liste des destinataires est figée, l'envoi part au rythme du réglage.
routerAdd("POST", "/api/ml/admin/envois/{id}/lancer", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const V = require(`${__hooks}/envois_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  let ev = null; try { ev = $app.findRecordById("envois", e.request.pathValue("id")); } catch (_) {}
  if (!ev) return L.erreur(e, 404, "Mail introuvable.");
  if (ev.getString("statut") && ev.getString("statut") !== "brouillon") return L.erreur(e, 400, "Ce mail est déjà parti.");
  let cible = {}; try { cible = JSON.parse(ev.getString("cible") || "{}") || {}; } catch (_) {}
  const ds = V.destinataires(cible);
  if (!ds.length) return L.erreur(e, 400, "Personne ne correspond à cette cible.");
  const col = $app.findCollectionByNameOrId("envois_dest");
  $app.runInTransaction((tx) => {
    ds.forEach((a) => {
      let j = a.getString("jeton");
      if (j.length < 32) { j = $security.randomString(40); a.set("jeton", j); tx.save(a); }
      const r = new Record(col);
      r.set("envoi", ev.id); r.set("email", a.getString("email")); r.set("jeton", j); r.set("statut", "attente");
      tx.save(r);
    });
    ev.set("statut", "en_cours"); ev.set("total", ds.length); ev.set("envoyes", 0); ev.set("erreurs", 0);
    ev.set("lance_le", new Date().toISOString().replace("T", " "));
    tx.save(ev);
  });
  const rythme = Math.max(10, Number(L.reglage("envoi_par_heure", 150)) || 150);
  const parJour = Math.max(1, Number(L.reglage("envoi_par_jour", 250)) || 250);
  return e.json(200, { ok: true, total: ds.length, minutes: Math.ceil(ds.length / rythme * 60), jours: Math.ceil(ds.length / parJour) });
});

// Arrêt : ce qui n'est pas parti ne partira pas.
routerAdd("POST", "/api/ml/admin/envois/{id}/arreter", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  let ev = null; try { ev = $app.findRecordById("envois", e.request.pathValue("id")); } catch (_) {}
  if (!ev) return L.erreur(e, 404, "Mail introuvable.");
  $app.findRecordsByFilter("envois_dest", "envoi = {:v} && statut = 'attente'", "", 20000, 0, { v: ev.id }).forEach((r) => $app.delete(r));
  ev.set("statut", "fini"); ev.set("fini_le", new Date().toISOString().replace("T", " ")); $app.save(ev);
  return e.json(200, { ok: true });
});

// Chaque minute : envoie la part de la minute (réglage par heure / 60), envoi par envoi, dans l'ordre.
cronAdd("ml_envois", "* * * * *", () => {
  const L = require(`${__hooks}/site_lib.js`);
  const V = require(`${__hooks}/envois_lib.js`);
  const rythme = Math.max(10, Number(L.reglage("envoi_par_heure", 150)) || 150);
  // Plafond du jour (plan gratuit Brevo) : au-delà, la suite part le lendemain.
  let reste = Math.min(Math.max(1, Math.floor(rythme / 60)), V.restantAujourdhui());
  if (reste <= 0) return;
  const envs = $app.findRecordsByFilter("envois", "statut = 'en_cours'", "lance_le", 20, 0);
  for (const ev of envs) {
    if (reste <= 0) break;
    const lot = $app.findRecordsByFilter("envois_dest", "envoi = {:v} && statut = 'attente'", "created", reste, 0, { v: ev.id });
    for (const d of lot) {
      // Désinscrit entre-temps : on saute.
      let parti = false;
      let desab = false; try { desab = $app.findFirstRecordByFilter("abonnes", "email = {:e}", { e: d.getString("email") }).getBool("desabonne"); } catch (_) {}
      if (!desab) parti = V.envoyer(d.getString("email"), ev.getString("objet"), ev.getString("texte"), d.getString("jeton"));
      d.set("statut", parti ? "envoye" : "erreur"); d.set("envoye_le", new Date().toISOString().replace("T", " "));
      $app.save(d);
      reste--;
    }
    const n = (s) => { try { return $app.countRecords("envois_dest", $dbx.hashExp({ envoi: ev.id, statut: s })); } catch (_) { return 0; } };
    ev.set("envoyes", n("envoye")); ev.set("erreurs", n("erreur"));
    if (n("attente") === 0) { ev.set("statut", "fini"); ev.set("fini_le", new Date().toISOString().replace("T", " ")); }
    $app.save(ev);
  }
});

// Séquence de bienvenue : chaque heure, les inscrits depuis l'allumage reçoivent le mail dont le jour est venu.
cronAdd("ml_bienvenue", "20 * * * *", () => {
  const L = require(`${__hooks}/site_lib.js`);
  const V = require(`${__hooks}/envois_lib.js`);
  if (L.reglage("bienvenue_active", false) !== true) return;
  const mails = L.reglage("bienvenue_mails", []);
  const depuis = String(L.reglage("bienvenue_depuis", "") || "");
  if (!Array.isArray(mails) || !mails.length || !depuis) return;
  const etapes = mails.slice(0, 10).map((m) => ({ jours: Math.max(0, Number(m.jours) || 0), objet: String(m.objet || ""), texte: String(m.texte || "") })).filter((m) => m.objet && m.texte);
  if (!etapes.length) return;
  let budget = Math.min(40, V.restantAujourdhui());
  const abs = $app.findRecordsByFilter("abonnes", "desabonne != true && created >= {:d} && bienvenue_etape < {:n}", "created", 500, 0, { d: depuis, n: etapes.length });
  for (const a of abs) {
    if (budget <= 0) break;
    const i = a.getInt("bienvenue_etape");
    const age = (Date.now() - new Date(a.getString("created").replace(" ", "T")).getTime()) / 86400000;
    if (age < etapes[i].jours) continue;
    let j = a.getString("jeton");
    if (j.length < 32) { j = $security.randomString(40); a.set("jeton", j); }
    V.envoyer(a.getString("email"), etapes[i].objet, etapes[i].texte, j);
    a.set("bienvenue_etape", i + 1); $app.save(a);
    budget--;
  }
});

// Lien de paiement privé d'un produit hors vente en ligne (Premium après l'Appel Bilan). ?nouveau=1 change le lien.
routerAdd("GET", "/api/ml/admin/lien-prive/{id}", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  let p; try { p = $app.findRecordById("produits", e.request.pathValue("id")); } catch (_) { return L.erreur(e, 404, "Produit introuvable."); }
  if (p.getInt("prix") <= 0) return L.erreur(e, 400, "Mets d'abord un prix à ce produit.");
  const q = e.requestInfo().query || {};
  if (!p.getString("cle_privee") || q.nouveau === "1") { p.set("cle_privee", $security.randomStringWithAlphabet(32, "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789")); $app.save(p); }
  return e.json(200, { lien: L.siteUrl() + "/commande.html?produit=" + encodeURIComponent(p.getString("slug")) + "&cle=" + p.getString("cle_privee") });
});

// Désinscription en un clic (bouton « Se désabonner » de Gmail ou Yahoo, RFC 8058).
routerAdd("POST", "/api/ml/desinscription/{jeton}", (e) => {
  const j = String(e.request.pathValue("jeton") || "");
  if (j.length >= 32 && j.length <= 64) {
    try { const r = $app.findFirstRecordByFilter("abonnes", "jeton = {:j}", { j }); r.set("desabonne", true); $app.save(r); } catch (_) {}
  }
  return e.json(200, { ok: true });
});
