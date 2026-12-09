/// <reference path="../pb_data/types.d.ts" />
// Copie de sauvegarde vers le PC de Sami (09/12/2026, règle 3-2-1).
// Le serveur chiffre la sauvegarde de la nuit avec la clé publique de Sami (carnet-deploie).
// Seule la clé privée de Sami, gardée hors du serveur, peut l'ouvrir. Ce fichier est donc illisible pour quiconque d'autre.
routerAdd("GET", "/api/carnet/sauvegarde", (e) => {
  const dir = "/opt/carnet/sauvegarde-chiffree";
  let date = "";
  try { date = String(toString($os.readFile(dir + "/date.txt"))).trim(); } catch (_) {}
  if (!date) return e.json(404, { message: "Aucune sauvegarde chiffrée pour l'instant." });
  e.response.header().set("X-Carnet-Date", date);
  e.response.header().set("Cache-Control", "no-store");
  if (e.request.method === "HEAD" || e.request.url.query().get("date") === "1") return e.json(200, { date: date });
  return e.fileFS($os.dirFS(dir), "derniere.zip.age");
});
