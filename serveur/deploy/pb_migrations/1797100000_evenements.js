/// <reference path="../pb_data/types.d.ts" />
// Clashs de clans (21/12/2026, Sami) : créés depuis le back-office. Rien n'est encore montré dans l'app, aucun point donné.
migrate((app) => {
  app.save(new Collection({
    type: "base",
    name: "evenements",
    fields: [
      { type: "text", name: "nom", required: true, max: 60 },
      { type: "select", name: "genre", required: true, maxSelect: 1, values: ["frere", "soeur"] },
      { type: "text", name: "debut", required: true, pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
      { type: "text", name: "fin", required: true, pattern: "^\\d{4}-\\d{2}-\\d{2}$" }, // jour inclus
      { type: "number", name: "points", required: true, min: 1, max: 1000000, onlyInt: true }, // pour le clan gagnant
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    // Ni lue ni écrite par l'API publique : seulement par la route du back-office.
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
  }));
}, (app) => {
  app.delete(app.findCollectionByNameOrId("evenements"));
});
