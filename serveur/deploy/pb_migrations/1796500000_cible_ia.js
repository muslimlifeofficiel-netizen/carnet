/// <reference path="../pb_data/types.d.ts" />
// Lecture du coaching en deux temps (02/12/2026) : le détail des infos est écrit après le résumé,
// directement dans la fiche de l'élève (chemin du document dans « cible »).
migrate((app) => {
  const c = app.findCollectionByNameOrId("ia_taches");
  if (!c.fields.getByName("cible")) c.fields.add(new TextField({ name: "cible", max: 1000 }));
  c.fields.getByName("type").values = ["coaching", "seances", "point", "infos"];
  app.save(c);
  const j = app.findCollectionByNameOrId("ia_journal");
  j.fields.getByName("type").values = ["resume", "coaching", "seances", "point", "infos"];
  app.save(j);
}, (app) => {});
