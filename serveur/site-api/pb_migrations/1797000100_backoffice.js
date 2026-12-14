/// <reference path="../pb_data/types.d.ts" />
// Site Muslim Life : back-office façon Podia (14/12/2026).
// Un membre marqué « admin » gère tout depuis admin.html. Les règles des collections n'ouvrent
// la lecture et l'écriture qu'aux admins ; le public et les élèves restent sur les routes /api/ml/*.
migrate((app) => {
  const ADMIN = "@request.auth.collectionName = 'membres' && @request.auth.admin = true";

  // ---- Membres : drapeau admin, étiquettes, note interne ----
  const m = app.findCollectionByNameOrId("membres");
  m.fields.add(new BoolField({ name: "admin" }));
  m.fields.add(new JSONField({ name: "tags", maxSize: 2000 }));
  m.fields.add(new TextField({ name: "note", max: 5000 }));
  m.listRule = ADMIN;
  m.viewRule = "id = @request.auth.id || (" + ADMIN + ")";
  m.createRule = ADMIN;
  m.updateRule = ADMIN;
  m.deleteRule = ADMIN;
  app.save(m);
  // l'adresse d'un membre n'est lisible que par lui et les admins (règle ci-dessus) : visibilité ouverte dans ce cadre
  for (const r of app.findAllRecords("membres")) { r.setEmailVisibility(true); app.save(r); }

  // ---- Produits : statut, visibilité, catégorie, texte court, image ----
  const p = app.findCollectionByNameOrId("produits");
  p.fields.add(new SelectField({ name: "statut", values: ["brouillon", "publie", "ferme"], maxSelect: 1 }));
  p.fields.add(new BoolField({ name: "cache" }));
  p.fields.add(new TextField({ name: "categorie", max: 60 }));
  p.fields.add(new TextField({ name: "description", max: 2000 }));
  p.fields.add(new TextField({ name: "image", max: 500 }));
  for (const k of ["listRule", "viewRule", "createRule", "updateRule", "deleteRule"]) p[k] = ADMIN;
  app.save(p);
  for (const r of app.findAllRecords("produits")) {
    r.set("statut", "publie");
    r.set("cache", r.getString("slug") === "coaching-premium");
    r.set("categorie", r.getString("type") === "formation" ? "Formations" : "Coachings");
    app.save(r);
  }

  // ---- Contenu, accès, commandes, progression, audience : gérés par les admins ----
  for (const n of ["sections", "acces", "commandes", "abonnes"]) {
    const c = app.findCollectionByNameOrId(n);
    for (const k of ["listRule", "viewRule", "createRule", "updateRule", "deleteRule"]) c[k] = ADMIN;
    app.save(c);
  }
  const l = app.findCollectionByNameOrId("lecons");
  l.listRule = ADMIN;
  l.viewRule = "(" + ADMIN + ") || (" + l.viewRule + ")";
  l.createRule = ADMIN; l.updateRule = ADMIN; l.deleteRule = ADMIN;
  app.save(l);
  const g = app.findCollectionByNameOrId("progression");
  g.listRule = ADMIN; g.viewRule = ADMIN; g.deleteRule = ADMIN;
  app.save(g);

  // ---- Codes promo (gérés ici, jamais dans Stripe ; éteints tant que le réglage est sur « non ») ----
  const codes = new Collection({
    type: "base", name: "codes",
    fields: [
      { type: "text", name: "code", required: true, max: 40, pattern: "^[A-Z0-9_-]+$" },
      { type: "select", name: "type", values: ["pourcentage", "montant"], maxSelect: 1, required: true },
      { type: "number", name: "valeur", min: 0, required: true },  // % ou centimes
      { type: "relation", name: "produits", collectionId: p.id, maxSelect: 50 }, // vide = tous
      { type: "date", name: "debut" },
      { type: "date", name: "fin" },
      { type: "number", name: "max_utilisations", onlyInt: true, min: 0 }, // 0 = illimité
      { type: "number", name: "utilisations", onlyInt: true, min: 0 },
      { type: "bool", name: "actif" },
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_codes_code ON codes (code)"],
    listRule: ADMIN, viewRule: ADMIN, createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN,
  });
  app.save(codes);

  // ---- Affiliés et versements ----
  const af = new Collection({
    type: "base", name: "affilies",
    fields: [
      { type: "text", name: "nom", required: true, max: 120 },
      { type: "email", name: "email" },
      { type: "text", name: "code", required: true, max: 40, pattern: "^[a-z0-9-]+$" },
      { type: "number", name: "commission", min: 0, max: 100 },  // %
      { type: "bool", name: "actif" },
      { type: "text", name: "note", max: 2000 },
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_affilies_code ON affilies (code)"],
    listRule: ADMIN, viewRule: ADMIN, createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN,
  });
  app.save(af);
  const vs = new Collection({
    type: "base", name: "versements",
    fields: [
      { type: "relation", name: "affilie", collectionId: af.id, maxSelect: 1, required: true, cascadeDelete: true },
      { type: "number", name: "montant", onlyInt: true, min: 0, required: true }, // centimes
      { type: "text", name: "note", max: 500 },
      { type: "autodate", name: "created", onCreate: true },
    ],
    listRule: ADMIN, viewRule: ADMIN, createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN,
  });
  app.save(vs);

  const c = app.findCollectionByNameOrId("commandes");
  c.fields.add(new RelationField({ name: "affilie", collectionId: af.id, maxSelect: 1 }));
  c.fields.add(new NumberField({ name: "commission", onlyInt: true, min: 0 }));   // centimes dus à l'affilié
  c.fields.add(new TextField({ name: "code_promo", max: 40 }));
  c.fields.add(new NumberField({ name: "remise", onlyInt: true, min: 0 }));       // centimes, par paiement
  c.fields.add(new NumberField({ name: "total_paye", onlyInt: true, min: 0 }));   // centimes encaissés
  app.save(c);

  // ---- Visites (statistiques maison, sans adresse IP ni cookie) ----
  const vi = new Collection({
    type: "base", name: "visites",
    fields: [
      { type: "text", name: "jour", required: true, max: 10 },
      { type: "text", name: "page", max: 120 },
      { type: "text", name: "source", max: 80 },
      { type: "bool", name: "mobile" },
      { type: "autodate", name: "created", onCreate: true },
    ],
    indexes: ["CREATE INDEX idx_visites_jour ON visites (jour)"],
    listRule: ADMIN, viewRule: ADMIN, createRule: null, updateRule: null, deleteRule: ADMIN,
  });
  app.save(vi);

  // ---- Réglages (une ligne par réglage) ----
  const rg = new Collection({
    type: "base", name: "reglages",
    fields: [
      { type: "text", name: "cle", required: true, max: 60 },
      { type: "json", name: "valeur", maxSize: 5000 },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_reglages_cle ON reglages (cle)"],
    listRule: ADMIN, viewRule: ADMIN, createRule: null, updateRule: ADMIN, deleteRule: null,
  });
  app.save(rg);
  const pose = (cle, valeur) => { const r = new Record(rg); r.set("cle", cle); r.set("valeur", valeur); app.save(r); };
  pose("codes_actifs", false);   // règle ML : codes promo sur Podia jusqu'à la bascule
  pose("alerte_ventes", true);   // mail aux admins à chaque vente
  pose("affiliation_jours", 30); // durée de validité d'un lien d'affilié

  // ---- Route d'API ouverte à Caddy pour le back-office : limite de débit dédiée ----
  const st = app.settings();
  st.rateLimits.rules.push({ label: "POST /api/ml/visite", maxRequests: 30, duration: 60 });
  app.save(st);
}, (app) => {
  for (const n of ["reglages", "visites", "versements", "affilies", "codes"]) {
    try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {}
  }
});
