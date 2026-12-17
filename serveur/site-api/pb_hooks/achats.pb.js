/// <reference path="../pb_data/types.d.ts" />
// Achats récents pour les notifications du site. Vrais achats payés et non remboursés, jamais de nom ni de ville.
routerAdd("GET", "/api/ml/achats-recents", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (L.reglage("achats_recents", false) !== true) return e.json(200, { achats: [] });
  const jours = Math.max(1, Math.min(60, Number(L.reglage("achats_recents_jours", 14)) || 14));
  const depuis = new Date(Date.now() - jours * 86400000).toISOString().replace("T", " ");
  let cmds = [];
  try { cmds = $app.findRecordsByFilter("commandes", "statut = 'payee' && created >= {:d}", "-created", 30, 0, { d: depuis }); } catch (_) {}
  const vus = {}, out = [];
  for (const c of cmds) {
    let p;
    try { p = $app.findRecordById("produits", c.getString("produit")); } catch (_) { continue; }
    if (p.getString("statut") !== "publie" || p.getString("type") === "rendez-vous") continue;
    const cle = (c.getString("panier") || c.id) + p.id;
    if (vus[cle]) continue; vus[cle] = 1;
    const t = new Date(c.getString("created").replace(" ", "T")).getTime();
    out.push({ produit: p.getString("nom"), type: p.getString("type"), page: p.getString("page"), secondes: Math.max(60, Math.round((Date.now() - t) / 1000)) });
    if (out.length >= 6) break;
  }
  e.response.header().set("Cache-Control", "public, max-age=120");
  return e.json(200, { achats: out });
});
