/// <reference path="../pb_data/types.d.ts" />
// Notifications « un élève vient de rejoindre » : vrais achats seulement, sans prénom. Éteint tant que Sami ne l'allume pas.
migrate((app) => {
  const rg = app.findCollectionByNameOrId("reglages");
  const pose = (cle, valeur) => {
    try { app.findFirstRecordByFilter("reglages", "cle = {:c}", { c: cle }); return; } catch (_) {}
    const r = new Record(rg); r.set("cle", cle); r.set("valeur", valeur); app.save(r);
  };
  pose("achats_recents", false);
  pose("achats_recents_jours", 14);
  const st = app.settings();
  st.rateLimits.rules.push({ label: "GET /api/ml/achats-recents", maxRequests: 30, duration: 60 });
  app.save(st);
}, (app) => {});
