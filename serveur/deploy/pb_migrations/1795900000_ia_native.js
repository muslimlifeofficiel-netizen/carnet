/// <reference path="../pb_data/types.d.ts" />
// Carnet de Suivi : IA native (modèle libre sur le serveur), décision de Sami du 30/11/2026.
// L'IA ne fait jamais attendre l'élève : tout passe par une file traitée une demande à la fois.
migrate((app) => {
  // ---- Résumé du jour : version calculée tout de suite, version IA écrite dans la nuit ----
  const resumes = app.findCollectionByNameOrId("resumes");
  resumes.fields.add(new SelectField({ name: "etat", values: ["attente", "en_cours", "fait", "echec"], maxSelect: 1 }));
  resumes.fields.add(new AutodateField({ name: "updated", onCreate: true, onUpdate: true }));
  resumes.indexes = resumes.indexes.concat(["CREATE INDEX idx_resumes_etat ON resumes (etat)"]);
  app.save(resumes);

  // ---- Demandes à l'IA (lecture du coaching, import des séances) ----
  const users = app.findCollectionByNameOrId("users");
  const taches = new Collection({
    type: "base",
    name: "ia_taches",
    fields: [
      { type: "relation", name: "owner", collectionId: users.id, maxSelect: 1, cascadeDelete: true, required: true },
      { type: "select", name: "type", values: ["coaching", "seances"], maxSelect: 1, required: true },
      { type: "text", name: "mois", max: 7 },
      { type: "text", name: "consigne", max: 20000 },
      { type: "text", name: "texte", max: 300000 },
      { type: "number", name: "max" },
      { type: "bool", name: "json" },
      { type: "select", name: "etat", values: ["attente", "en_cours", "fait", "echec"], maxSelect: 1 },
      { type: "text", name: "resultat", max: 60000 },
      { type: "number", name: "essais" },
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE INDEX idx_taches_etat ON ia_taches (etat, created)",
      "CREATE INDEX idx_taches_owner ON ia_taches (owner, type, mois)",
    ],
    // L'élève ne lit que ses demandes, et seulement par les routes du serveur.
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
  });
  app.save(taches);

  // ---- Journal : la source du moteur (natif ou Claude) ----
  const ia = app.findCollectionByNameOrId("ia_journal");
  ia.fields.add(new TextField({ name: "moteur", max: 20 }));
  ia.fields.add(new NumberField({ name: "secondes" }));
  app.save(ia);
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("ia_taches")); } catch (_) {}
  const resumes = app.findCollectionByNameOrId("resumes");
  resumes.fields.removeByName("etat"); resumes.fields.removeByName("updated");
  resumes.indexes = resumes.indexes.filter((i) => i.indexOf("idx_resumes_etat") < 0);
  app.save(resumes);
  const ia = app.findCollectionByNameOrId("ia_journal");
  ia.fields.removeByName("moteur"); ia.fields.removeByName("secondes");
  app.save(ia);
});
