/// <reference path="../pb_data/types.d.ts" />
// Questions privées sous les leçons (Podia : commentaires publics ; ici, réponse privée d'Ibn Jawad)
// et attestation de fin de formation (Podia : « Certificate »).
migrate((app) => {
  const ADMIN = "@request.auth.collectionName = 'membres' && @request.auth.admin = true";
  const p = app.findCollectionByNameOrId("produits");
  if (!p.fields.getByName("certificat")) p.fields.add(new BoolField({ name: "certificat" }));
  app.save(p);
  let q; try { q = app.findCollectionByNameOrId("questions"); } catch (_) { q = null; }
  if (!q) {
    q = new Collection({
      type: "base", name: "questions",
      listRule: "membre = @request.auth.id || (" + ADMIN + ")", viewRule: "membre = @request.auth.id || (" + ADMIN + ")",
      createRule: null, updateRule: ADMIN, deleteRule: ADMIN,
      fields: [
        { type: "relation", name: "lecon", collectionId: app.findCollectionByNameOrId("lecons").id, maxSelect: 1, required: true, cascadeDelete: true },
        { type: "relation", name: "produit", collectionId: p.id, maxSelect: 1, cascadeDelete: true },
        { type: "relation", name: "membre", collectionId: app.findCollectionByNameOrId("membres").id, maxSelect: 1, required: true, cascadeDelete: true },
        { type: "text", name: "texte", max: 3000, required: true },
        { type: "text", name: "reponse", max: 6000 },
        { type: "date", name: "repondue_le" },
        { type: "autodate", name: "created", onCreate: true },
      ],
      indexes: ["CREATE INDEX idx_questions_membre ON questions (membre)"],
    });
    app.save(q);
  }
  const st = app.settings();
  st.rateLimits.rules.push({ label: "POST /api/ml/questions", maxRequests: 6, duration: 300 });
  app.save(st);
}, (app) => {});
