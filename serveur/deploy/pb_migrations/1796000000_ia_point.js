/// <reference path="../pb_data/types.d.ts" />
// Carnet : le Point ML (résumé du jour de l'app) passe par l'IA native, 1 par jour (Sami, 27/11 et 30/11).
migrate((app) => {
  const t = app.findCollectionByNameOrId("ia_taches");
  t.fields.getByName("type").values = ["coaching", "seances", "point"];
  t.fields.add(new TextField({ name: "cle", max: 64 }));
  t.fields.getByName("mois").max = 10; // AAAA-MM-JJ pour le point du jour
  app.save(t);
  const j = app.findCollectionByNameOrId("ia_journal");
  j.fields.getByName("type").values = ["resume", "coaching", "seances", "point"];
  app.save(j);
}, (app) => {
  const t = app.findCollectionByNameOrId("ia_taches");
  t.fields.getByName("type").values = ["coaching", "seances"];
  t.fields.removeByName("cle");
  app.save(t);
  const j = app.findCollectionByNameOrId("ia_journal");
  j.fields.getByName("type").values = ["resume", "coaching", "seances"];
  app.save(j);
});
