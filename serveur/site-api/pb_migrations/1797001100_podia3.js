/// <reference path="../pb_data/types.d.ts" />
// Suite du back-office Podia (17/12/2026, liste : claude/backoffice_podia_vs_ml.md).
migrate((app) => {
  const ADMIN = "@request.auth.collectionName = 'membres' && @request.auth.admin = true";
  const membres = app.findCollectionByNameOrId("membres");
  const produits = app.findCollectionByNameOrId("produits");
  // Documents d'un élève (ex. « Rafiq 5.0.pdf », son ebook de coaching), visibles dans son espace.
  let d; try { d = app.findCollectionByNameOrId("documents"); } catch (_) { d = null; }
  if (!d) {
    d = new Collection({
      type: "base", name: "documents",
      listRule: "membre = @request.auth.id || (" + ADMIN + ")", viewRule: "membre = @request.auth.id || (" + ADMIN + ")",
      createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN,
      fields: [
        { type: "relation", name: "membre", collectionId: membres.id, maxSelect: 1, required: true, cascadeDelete: true },
        { type: "text", name: "titre", max: 200, required: true },
        { type: "file", name: "fichier", maxSelect: 1, maxSize: 104857600, protected: true },
        { type: "url", name: "lien" },
        { type: "text", name: "message", max: 4000 },
        { type: "date", name: "envoye" },
        { type: "date", name: "vu" },
        { type: "autodate", name: "created", onCreate: true },
      ],
      indexes: ["CREATE INDEX idx_documents_membre ON documents (membre)"],
    });
    app.save(d);
  }
  // Diffusion progressive : un module s'ouvre N jours après le début de l'accès.
  const s = app.findCollectionByNameOrId("sections");
  if (!s.fields.getByName("delai_jours")) s.fields.add(new NumberField({ name: "delai_jours", onlyInt: true, min: 0 }));
  app.save(s);
  // Produit : ouverture des ventes à une date, upsells après l'achat, Live (date + lien).
  if (!produits.fields.getByName("vente_debut")) produits.fields.add(new DateField({ name: "vente_debut" }));
  if (!produits.fields.getByName("apres_achat")) produits.fields.add(new RelationField({ name: "apres_achat", collectionId: produits.id, maxSelect: 5 }));
  if (!produits.fields.getByName("apres_achat_titre")) produits.fields.add(new TextField({ name: "apres_achat_titre", max: 120 }));
  if (!produits.fields.getByName("live_date")) produits.fields.add(new DateField({ name: "live_date" }));
  if (!produits.fields.getByName("live_lien")) produits.fields.add(new URLField({ name: "live_lien" }));
  const ty = produits.fields.getByName("type");
  if (ty && ty.values && ty.values.indexOf("live") < 0) ty.values = ty.values.concat(["live"]);
  app.save(produits);
  // Coupon : remise sur la première échéance seulement.
  const co = app.findCollectionByNameOrId("codes");
  if (!co.fields.getByName("premiere_echeance")) co.fields.add(new BoolField({ name: "premiere_echeance" }));
  app.save(co);
  // Cadeau : le produit est offert à quelqu'un d'autre.
  const c = app.findCollectionByNameOrId("commandes");
  if (!c.fields.getByName("cadeau")) c.fields.add(new JSONField({ name: "cadeau", maxSize: 4000 }));
  app.save(c);
  const rg = app.findCollectionByNameOrId("reglages");
  const pose = (cle, valeur) => {
    try { app.findFirstRecordByFilter("reglages", "cle = {:c}", { c: cle }); return; } catch (_) {}
    const r = new Record(rg); r.set("cle", cle); r.set("valeur", valeur); app.save(r);
  };
  pose("bienvenue", "");       // message affiché en haut de l'espace membre
  pose("liens_espace", []);    // liens utiles dans l'espace (YouTube, Instagram…)
  pose("cadeaux", false);      // « Offrir ce produit » sur la page de commande
}, (app) => {});
