/// <reference path="../pb_data/types.d.ts" />
// Présence réelle sur le site (« X personnes visitent le site en ce moment ») : seuil réglable, rien n'est stocké en base.
migrate((app) => {
  const rg = app.findCollectionByNameOrId("reglages");
  const pose = (cle, valeur) => {
    try { app.findFirstRecordByFilter("reglages", "cle = {:c}", { c: cle }); return; } catch (_) {}
    const r = new Record(rg); r.set("cle", cle); r.set("valeur", valeur); app.save(r);
  };
  pose("presence_seuil", 15);
  pose("achats_prenom", true); // prénom seul de l'acheteur, comme Antoine (Sami, 17/12) ; jamais celui d'une sœur
  const st = app.settings();
  st.rateLimits.rules.push({ label: "POST /api/ml/presence", maxRequests: 10, duration: 60 });
  app.save(st);
}, (app) => {});
