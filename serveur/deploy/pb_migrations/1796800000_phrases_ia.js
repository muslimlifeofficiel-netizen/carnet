/// <reference path="../pb_data/types.d.ts" />
// Phrases du résumé du coaching écrites par le code puis rendues plus fluides par l'IA (08/12/2026) : nouveau type de demande.
migrate((app) => {
  const c = app.findCollectionByNameOrId("ia_taches");
  c.fields.getByName("type").values = ["coaching", "seances", "point", "infos", "photo", "phrases"];
  app.save(c);
  const j = app.findCollectionByNameOrId("ia_journal");
  j.fields.getByName("type").values = ["resume", "coaching", "seances", "point", "infos", "photo", "phrases"];
  app.save(j);
}, (app) => {});
