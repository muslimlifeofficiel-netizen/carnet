/// <reference path="../pb_data/types.d.ts" />
// Site Muslim Life (17/12/2026) : demandes d'avis par mail et codes promo du site allumés.
// Sami, 17/12 : « les mails de demande d'avis c'est tip top » ; les codes promo se gèrent sur le site
// (le site remplace Podia, c'est l'objectif de la migration).
migrate((app) => {
  const c = app.findCollectionByNameOrId("commandes");
  c.fields.add(new TextField({ name: "avis_jeton", max: 64, hidden: true }));
  c.fields.add(new DateField({ name: "avis_demande" }));
  c.indexes = (c.indexes || []).concat(["CREATE INDEX idx_commandes_avis_jeton ON commandes (avis_jeton)"]);
  app.save(c);

  const rg = app.findCollectionByNameOrId("reglages");
  const pose = (cle, valeur) => {
    let r;
    try { r = app.findFirstRecordByFilter("reglages", "cle = {:c}", { c: cle }); } catch (_) { r = new Record(rg); r.set("cle", cle); }
    r.set("valeur", valeur); app.save(r);
  };
  pose("codes_actifs", true);
  pose("avis_demandes", true); // mail de demande d'avis
  pose("avis_jours", 10);      // jours après l'achat d'une formation ; coachings : à la fin de l'accès

  const st = app.settings();
  st.rateLimits.rules.push({ label: "GET /api/ml/avis-lien/", maxRequests: 20, duration: 300 });
  app.save(st);
}, (app) => {});
