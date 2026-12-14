/// <reference path="../pb_data/types.d.ts" />
// Site Muslim Life : MLCORP dans le back-office (14/12/2026).
// Dépôt des données par un admin connecté (importation) ou par un envoi automatique signé
// d'une clé (en-tête X-MLCORP-Cle = MLCORP_CLE de /etc/ml-site/env, 32 signes minimum).

routerAdd("POST", "/api/ml/admin/mlcorp/import", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  const b = e.requestInfo().body || {};
  let res;
  res = require(`${__hooks}/mlcorp_lib.js`).deposerMlcorp(b, "import");
  return e.json(200, res);
});

routerAdd("POST", "/api/ml/mlcorp/depot", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const cle = $os.getenv("MLCORP_CLE") || "";
  const recue = String(e.request.header.get("X-MLCORP-Cle") || "");
  if (cle.length < 32 || !$security.equal(cle, recue)) return L.erreur(e, 401, "Clé refusée.");
  const b = e.requestInfo().body || {};
  const res = require(`${__hooks}/mlcorp_lib.js`).deposerMlcorp(b, String(b.source || "depot").replace(/[^a-z0-9 _-]/gi, "").slice(0, 60));
  return e.json(200, res);
});

// Tout MLCORP pour le back-office, plus ce que le site sait lui-même (ventes, élèves Premium actifs).
routerAdd("GET", "/api/ml/admin/mlcorp", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  const docs = {};
  for (const r of $app.findRecordsByFilter("mlcorp", "", "cle", 1000, 0)) {
    let v = null; try { v = JSON.parse(r.getString("donnees") || "null"); } catch (_) {}
    docs[r.getString("cle")] = { donnees: v, maj: r.getString("updated"), source: r.getString("source") };
  }
  const prospects = $app.findRecordsByFilter("prospects", "", "ordre,nom", 1000, 0).map((r) => ({
    id: r.id, ident: r.getString("ident"), nom: r.getString("nom"), statut: r.getString("statut"), statut_fixe: r.getBool("statut_fixe"),
    tel: r.getString("tel"), mail: r.getString("mail"), origine: r.getString("origine"), resume: r.getString("resume"),
    notes: r.getString("notes"), note: r.getString("note"), appel: r.getString("appel"), paiement: r.getString("paiement"), org: r.getString("org"), maj: r.getString("updated"),
  }));
  const debutMois = new Date(); debutMois.setUTCDate(1); debutMois.setUTCHours(0, 0, 0, 0);
  let caMois = 0;
  for (const c of $app.findRecordsByFilter("commandes", "statut = 'payee' && updated >= {:d}", "", 5000, 0, { d: debutMois.toISOString().replace("T", " ") })) caMois += c.getInt("total_paye") || c.getInt("montant");
  let premium = 0;
  try {
    const p = $app.findFirstRecordByFilter("produits", "slug = 'coaching-premium'");
    for (const a of $app.findRecordsByFilter("acces", "produit = {:p} && actif = true", "", 1000, 0, { p: p.id })) {
      const f = a.getString("fin"); if (!f || new Date(f.replace(" ", "T")) > new Date()) premium++;
    }
  } catch (_) {}
  return e.json(200, { docs, prospects, site: { ca_mois: caMois, premium_actifs: premium,
    objectif_mois: L.reglage("objectif_mois", 1000000), places_premium: L.reglage("places_premium", 25) } });
});
