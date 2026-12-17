/// <reference path="../pb_data/types.d.ts" />
// Site Muslim Life : espace membre v2 (17/12/2026), inspiré de l'étude de l'espace d'Antoine BM
// (claude/etude_espace_membre_antoine.md). Rien de copié : fonctions refaites ici.
// - rétractation en ligne (obligation depuis le 19/06/2026, directive (UE) 2023/2673)
// - progression automatique des vidéos (reprise, 25 %, 90 %) et durée des leçons
// - ressources protégées par formation ou par leçon
// - changement d'adresse par l'élève
// - campagnes de prix (prix de référence des 30 derniers jours), avis, panier, source des ventes
migrate((app) => {
  const ADMIN = "@request.auth.collectionName = 'membres' && @request.auth.admin = true";
  const p = app.findCollectionByNameOrId("produits");
  const l = app.findCollectionByNameOrId("lecons");
  const m = app.findCollectionByNameOrId("membres");
  const c = app.findCollectionByNameOrId("commandes");

  // ---- Leçons : durée de la vidéo (secondes ; remplie par l'admin ou par le lecteur à la première lecture) ----
  l.fields.add(new NumberField({ name: "duree", onlyInt: true, min: 0 }));
  app.save(l);

  // ---- Progression : suivi automatique de la vidéo ----
  const g = app.findCollectionByNameOrId("progression");
  g.fields.add(new BoolField({ name: "faite" }));
  g.fields.add(new NumberField({ name: "secondes", onlyInt: true, min: 0 }));
  g.fields.add(new DateField({ name: "ouverte" }));
  g.fields.add(new DateField({ name: "commencee" }));
  g.fields.add(new DateField({ name: "quart" }));     // 25 % de la vidéo vus : preuve d'usage du contenu
  g.fields.add(new DateField({ name: "terminee" }));
  g.fields.add(new AutodateField({ name: "updated", onCreate: true, onUpdate: true }));
  app.save(g);
  // avant : une ligne = une leçon faite
  for (const r of app.findAllRecords("progression")) { r.set("faite", true); app.save(r); }

  // ---- Membres : changement d'adresse confirmé par lien ----
  m.fields.add(new EmailField({ name: "email_nouvelle" }));
  m.fields.add(new TextField({ name: "email_jeton", max: 64, hidden: true }));
  m.fields.add(new DateField({ name: "email_jeton_fin" }));
  app.save(m);

  // ---- Commandes : panier et source de la vente ----
  c.fields.add(new TextField({ name: "panier", max: 40 }));
  c.fields.add(new TextField({ name: "source", max: 80 }));
  c.fields.add(new NumberField({ name: "prix_catalogue", onlyInt: true, min: 0 })); // prix avant campagne, centimes
  c.fields.add(new TextField({ name: "campagne", max: 120 }));
  c.fields.add(new DateField({ name: "renonciation" })); // accès immédiat demandé et renonciation à la rétractation cochés avant paiement
  c.indexes = (c.indexes || []).concat(["CREATE INDEX idx_commandes_panier ON commandes (panier)"]);
  app.save(c);

  // ---- Rétractations ----
  const rt = new Collection({
    type: "base", name: "retractations",
    fields: [
      { type: "text", name: "numero", max: 20 },
      { type: "text", name: "nom", required: true, max: 120 },
      { type: "email", name: "email", required: true },
      { type: "text", name: "reference", max: 120 },
      { type: "text", name: "produit", max: 160 },
      { type: "select", name: "nature", values: ["retractation", "garantie", "resiliation", "autre"], maxSelect: 1, required: true },
      { type: "text", name: "precisions", max: 4000 },
      { type: "select", name: "statut", values: ["recue", "en_cours", "traitee", "refusee"], maxSelect: 1 },
      { type: "bool", name: "accuse" },
      { type: "relation", name: "commande", collectionId: c.id, maxSelect: 1 },
      { type: "text", name: "note", max: 4000 },
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    listRule: ADMIN, viewRule: ADMIN, createRule: null, updateRule: ADMIN, deleteRule: null,
  });
  app.save(rt);

  // ---- Ressources (par formation, ou rattachées à une leçon) ----
  const rs = new Collection({
    type: "base", name: "ressources",
    fields: [
      { type: "relation", name: "produit", collectionId: p.id, maxSelect: 1, required: true, cascadeDelete: true },
      { type: "relation", name: "lecon", collectionId: l.id, maxSelect: 1, cascadeDelete: true },
      { type: "text", name: "titre", required: true, max: 160 },
      { type: "select", name: "type", values: ["fichier", "lien"], maxSelect: 1, required: true },
      { type: "file", name: "fichier", maxSelect: 1, maxSize: 104857600, protected: true },
      { type: "url", name: "lien" },
      { type: "number", name: "ordre", onlyInt: true },
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE INDEX idx_ressources_produit ON ressources (produit, ordre)"],
    listRule: ADMIN, createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN,
  });
  rs.viewRule = "(" + ADMIN + ") || (@request.auth.collectionName = 'membres' && @collection.acces:x.membre ?= @request.auth.id && @collection.acces:x.produit ?= produit && @collection.acces:x.actif ?= true && (@collection.acces:x.fin ?= '' || @collection.acces:x.fin ?> @now))";
  app.save(rs);

  // ---- Avis ----
  const av = new Collection({
    type: "base", name: "avis",
    fields: [
      { type: "relation", name: "produit", collectionId: p.id, maxSelect: 1, required: true, cascadeDelete: true },
      { type: "relation", name: "membre", collectionId: m.id, maxSelect: 1 },
      { type: "text", name: "prenom", max: 40 },
      { type: "number", name: "note", onlyInt: true, min: 1, max: 5 },
      { type: "text", name: "texte", max: 2000 },
      { type: "select", name: "statut", values: ["en_attente", "publie", "refuse"], maxSelect: 1 },
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_avis_membre_produit ON avis (membre, produit) WHERE membre != ''"],
    listRule: ADMIN, viewRule: ADMIN, createRule: null, updateRule: ADMIN, deleteRule: ADMIN,
  });
  app.save(av);

  // ---- Campagnes de prix ----
  const cp = new Collection({
    type: "base", name: "campagnes",
    fields: [
      { type: "text", name: "titre", required: true, max: 120 },
      { type: "text", name: "badge", max: 40 },
      { type: "text", name: "message", max: 300 },
      { type: "number", name: "pourcentage", min: 1, max: 90, required: true },
      { type: "relation", name: "produits", collectionId: p.id, maxSelect: 50 }, // vide = toutes les formations vendues en ligne
      { type: "date", name: "debut", required: true },
      { type: "date", name: "fin", required: true },
      { type: "bool", name: "actif" },
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    listRule: ADMIN, viewRule: ADMIN, createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN,
  });
  app.save(cp);

  // ---- Historique des prix (pour le prix de référence des 30 derniers jours) ----
  const hp = new Collection({
    type: "base", name: "historique_prix",
    fields: [
      { type: "relation", name: "produit", collectionId: p.id, maxSelect: 1, required: true, cascadeDelete: true },
      { type: "number", name: "prix", onlyInt: true, min: 0 },
      { type: "autodate", name: "created", onCreate: true },
    ],
    indexes: ["CREATE INDEX idx_hprix_produit ON historique_prix (produit, created)"],
    listRule: ADMIN, viewRule: ADMIN, createRule: null, updateRule: null, deleteRule: null,
  });
  app.save(hp);
  for (const r of app.findAllRecords("produits")) {
    const x = new Record(hp); x.set("produit", r.id); x.set("prix", r.getInt("prix")); app.save(x);
  }

  // ---- Limites de débit des nouvelles routes ----
  const st = app.settings();
  st.rateLimits.rules.push(
    { label: "POST /api/ml/retractation", maxRequests: 5, duration: 300 },
    { label: "POST /api/ml/adresse", maxRequests: 3, duration: 300 },
    { label: "POST /api/ml/avis", maxRequests: 5, duration: 300 },
  );
  app.save(st);
}, (app) => {
  for (const n of ["historique_prix", "campagnes", "avis", "ressources", "retractations"]) {
    try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {}
  }
});
