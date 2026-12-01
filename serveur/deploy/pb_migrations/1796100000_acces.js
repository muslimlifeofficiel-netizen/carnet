/// <reference path="../pb_data/types.d.ts" />
// Carnet de Suivi : accès sur autorisation (Sami, 01/12/2026 : « c'est payant », c'est lui qui ouvre l'accès).
// Sami autorise un e-mail ; l'élève s'inscrit lui-même ; son compte se crée à sa première demande de code.
migrate((app) => {
  const acces = new Collection({
    type: "base",
    name: "acces",
    fields: [
      { type: "email", name: "email", required: true },
      { type: "bool", name: "coach" },
      { type: "text", name: "note", max: 200 },
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_acces_email ON acces (email)"],
    // Personne ne lit ni n'écrit cette liste par l'API publique : seulement les routes du serveur et l'administration.
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
  });
  app.save(acces);

  // Le compte coach (Sami) est autorisé d'office.
  const r = new Record(acces);
  r.set("email", "muslimlifeofficiel@gmail.com");
  r.set("coach", true);
  r.set("note", "Sami (coach)");
  app.save(r);
}, (app) => {
  app.delete(app.findCollectionByNameOrId("acces"));
});
