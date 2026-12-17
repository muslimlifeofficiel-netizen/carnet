/// <reference path="../pb_data/types.d.ts" />
// Repris du back-office Podia (lu le 17/12/2026) : liste d'attente, places limitées,
// coupon une fois par client, historique de chaque échéance.
migrate((app) => {
  const ADMIN = "@request.auth.collectionName = 'membres' && @request.auth.admin = true";
  const p = app.findCollectionByNameOrId("produits");
  if (!p.fields.getByName("liste_attente")) p.fields.add(new BoolField({ name: "liste_attente" }));
  if (!p.fields.getByName("places_max")) p.fields.add(new NumberField({ name: "places_max", onlyInt: true, min: 0 }));
  app.save(p);
  const co = app.findCollectionByNameOrId("codes");
  if (!co.fields.getByName("un_par_client")) co.fields.add(new BoolField({ name: "un_par_client" }));
  app.save(co);
  const c = app.findCollectionByNameOrId("commandes");
  if (!c.fields.getByName("echeancier")) c.fields.add(new JSONField({ name: "echeancier", maxSize: 20000 }));
  app.save(c);
  let a; try { a = app.findCollectionByNameOrId("attentes"); } catch (_) { a = null; }
  if (!a) {
    a = new Collection({
      type: "base", name: "attentes",
      listRule: ADMIN, viewRule: ADMIN, createRule: null, updateRule: ADMIN, deleteRule: ADMIN,
      fields: [
        { type: "relation", name: "produit", collectionId: p.id, maxSelect: 1, required: true, cascadeDelete: true },
        { type: "email", name: "email", required: true },
        { type: "bool", name: "prevenu" },
        { type: "autodate", name: "created", onCreate: true },
      ],
      indexes: ["CREATE UNIQUE INDEX idx_attente ON attentes (produit, email)"],
    });
    app.save(a);
  }
  const st = app.settings();
  st.rateLimits.rules.push({ label: "POST /api/ml/attente", maxRequests: 5, duration: 60 });
  app.save(st);
}, (app) => {});
