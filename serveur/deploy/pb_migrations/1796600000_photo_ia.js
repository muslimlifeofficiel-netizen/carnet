/// <reference path="../pb_data/types.d.ts" />
// Photo du plat lue par l'IA du Carnet (08/12/2026) : nouveau type de demande.
migrate((app) => {
  const c = app.findCollectionByNameOrId("ia_taches");
  c.fields.getByName("type").values = ["coaching", "seances", "point", "infos", "photo"];
  app.save(c);
  const j = app.findCollectionByNameOrId("ia_journal");
  j.fields.getByName("type").values = ["resume", "coaching", "seances", "point", "infos", "photo"];
  app.save(j);
}, (app) => {});
