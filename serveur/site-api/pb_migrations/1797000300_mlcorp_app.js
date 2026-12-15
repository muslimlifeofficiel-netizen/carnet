/// <reference path="../pb_data/types.d.ts" />
// L'app MLCORP telle quelle dans le back-office (14/12/2026).
// mlcorp_db  : la base de l'app (mêmes chemins « collection/document » que dans claude.ai).
// mlcorp_mcp : les réponses des connecteurs (Drive, Gmail, Podia, pub Meta), déposées par l'importation
//              ou chaque nuit par Apps Script ; Stripe est lu en direct si une clé de lecture est posée.
// La page elle-même (avec ses données) est rangée dans mlcorp_mcp sous « page », jamais dans le dépôt public.
migrate((app) => {
  const ADMIN = "@request.auth.collectionName = 'membres' && @request.auth.admin = true";
  const db = new Collection({
    type: "base", name: "mlcorp_db",
    fields: [
      { type: "text", name: "chemin", required: true, max: 300 },
      { type: "text", name: "coll", required: true, max: 200 },
      { type: "json", name: "data", maxSize: 5000000 },
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_mlcorp_db_chemin ON mlcorp_db (chemin)", "CREATE INDEX idx_mlcorp_db_coll ON mlcorp_db (coll)"],
    listRule: ADMIN, viewRule: ADMIN, createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN,
  });
  app.save(db);
  const mc = new Collection({
    type: "base", name: "mlcorp_mcp",
    fields: [
      { type: "text", name: "cle", required: true, max: 2000 },
      { type: "json", name: "payload", maxSize: 5000000 },
      { type: "text", name: "source", max: 80 },
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_mlcorp_mcp_cle ON mlcorp_mcp (cle)"],
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
  });
  app.save(mc);
}, (app) => {
  for (const n of ["mlcorp_mcp", "mlcorp_db"]) { try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {} }
});
