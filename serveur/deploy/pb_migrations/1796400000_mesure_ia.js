/// <reference path="../pb_data/types.d.ts" />
// Durées de l'IA par demande (lecture du texte, écriture), pour optimiser le Résumé ML (01/12/2026).
migrate((app) => {
  const c = app.findCollectionByNameOrId("ia_taches");
  if (!c.fields.getByName("mesure")) c.fields.add(new JSONField({ name: "mesure", maxSize: 2000 }));
  app.save(c);
}, (app) => {});
