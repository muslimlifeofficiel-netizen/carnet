/// <reference path="../pb_data/types.d.ts" />
// Site Muslim Life (17/12/2026) : upsells à l'achat (Sami : « tu n'as pas mis les upsells, ni dans le back-office ni à l'achat »).
// Un upsell = quand le client paie le produit A, on lui propose de cocher le produit B à un prix réservé à ce moment.
migrate((app) => {
  const ADMIN = "@request.auth.collectionName = 'membres' && @request.auth.admin = true";
  const p = app.findCollectionByNameOrId("produits");
  const u = new Collection({
    type: "base", name: "upsells",
    fields: [
      { type: "relation", name: "declencheur", collectionId: p.id, maxSelect: 1, required: true, cascadeDelete: true },
      { type: "relation", name: "propose", collectionId: p.id, maxSelect: 1, required: true, cascadeDelete: true },
      { type: "number", name: "prix", onlyInt: true, min: 100, required: true }, // centimes, prix réservé à l'achat
      { type: "text", name: "texte", max: 300 },
      { type: "bool", name: "actif" },
      { type: "number", name: "ordre", onlyInt: true },
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_upsells_paire ON upsells (declencheur, propose)"],
    listRule: ADMIN, viewRule: ADMIN, createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN,
  });
  app.save(u);
  const c = app.findCollectionByNameOrId("commandes");
  c.fields.add(new BoolField({ name: "upsell" }));
  app.save(c);
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("upsells")); } catch (_) {}
});
