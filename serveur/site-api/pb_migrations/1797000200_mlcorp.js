/// <reference path="../pb_data/types.d.ts" />
// Site Muslim Life : MLCORP dans le back-office (14/12/2026).
// Les données du tableau de bord MLCORP (relevés YouTube et Instagram, compta, registre, bilans du mois)
// et les fiches prospects vivent ici, lisibles et modifiables par les admins seulement.
migrate((app) => {
  const ADMIN = "@request.auth.collectionName = 'membres' && @request.auth.admin = true";
  const docs = new Collection({
    type: "base", name: "mlcorp",
    fields: [
      { type: "text", name: "cle", required: true, max: 80 },     // stats, contenu, compta, semaine:AAAA-MM-JJ, bilan:AAAA-MM
      { type: "json", name: "donnees", maxSize: 5000000 },
      { type: "text", name: "source", max: 80 },
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_mlcorp_cle ON mlcorp (cle)"],
    listRule: ADMIN, viewRule: ADMIN, createRule: null, updateRule: null, deleteRule: ADMIN,
  });
  app.save(docs);
  const pr = new Collection({
    type: "base", name: "prospects",
    fields: [
      { type: "text", name: "ident", required: true, max: 80, pattern: "^[a-z0-9-]+$" },
      { type: "text", name: "nom", required: true, max: 120 },
      { type: "select", name: "statut", values: ["chaud", "froid", "eleve", "out"], maxSelect: 1 },
      { type: "bool", name: "statut_fixe" },          // statut choisi par Sami : une importation ne le change plus
      { type: "text", name: "tel", max: 40 },
      { type: "text", name: "mail", max: 200 },
      { type: "text", name: "origine", max: 2000 },
      { type: "text", name: "resume", max: 5000 },
      { type: "text", name: "notes", max: 10000 },    // notes importées (prospects_ml.md)
      { type: "text", name: "note", max: 10000 },     // note de Sami, écrite ici, jamais écrasée
      { type: "text", name: "appel", max: 40 },
      { type: "text", name: "paiement", max: 500 },
      { type: "text", name: "org", max: 40 },
      { type: "number", name: "ordre" },
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_prospects_ident ON prospects (ident)"],
    listRule: ADMIN, viewRule: ADMIN, createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN,
  });
  app.save(pr);
  const rg = app.findCollectionByNameOrId("reglages");
  const pose = (cle, valeur) => { const r = new Record(rg); r.set("cle", cle); r.set("valeur", valeur); app.save(r); };
  pose("objectif_mois", 1000000); // centimes : objectif de Sami, 10 000 € par mois (préférences de Sami, 20/10)
  pose("places_premium", 25);     // élèves Premium au maximum
  const st = app.settings();
  st.rateLimits.rules.push({ label: "POST /api/ml/mlcorp/depot", maxRequests: 10, duration: 3600 });
  app.save(st);
}, (app) => {
  for (const n of ["prospects", "mlcorp"]) { try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {} }
});
