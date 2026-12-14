/**
 * MLCORP → back-office du site (14/12/2026).
 * À coller dans le projet Apps Script « MLCORP - releve stats » (le même qui écrit le relevé chaque nuit).
 * Envoie chaque nuit au site les fichiers que l'app MLCORP lit sur le Drive :
 * relevé YouTube et Instagram, contenu, prospects, compta.
 *
 * Réglage une seule fois :
 *  1. Sur le serveur : sudo bash /opt/carnet-depot/serveur/regler-site.sh --mlcorp  → affiche une clé.
 *  2. Apps Script : Paramètres du projet › Propriétés du script › ajouter MLCORP_CLE = cette clé.
 *  3. Lancer une fois deposerMlcorp() (autoriser), puis installerDeclencheur().
 * Aucune clé n'est écrite dans ce fichier.
 */
var SITE_DEPOT = "https://test.muslimlifefitness.com/api/ml/mlcorp/depot";
var FICHIERS = {
  stats: { id: "1YWKSFSKQbepgVFqRT-X81NEmkgplwOOS" },            // mlcorp_stats_latest.json
  contenu: { id: "1nXstS1S4ksiFiGxXNMHItOfL7Po5NI3r" },          // mlcorp_contenu_latest.json
  compta: { titre: "compta.json", dossier: "1-MSED5YFCXUc1hzxcLm-N3u172qQgXQf" },
  prospects: { titre: "prospects.json", dossier: "1GT663NJI8LC84a21gjgSv47rqBJlmTs1" },
};

function lireJson_(f) {
  var fichier;
  if (f.id) fichier = DriveApp.getFileById(f.id);
  else {
    var it = DriveApp.getFolderById(f.dossier).getFilesByName(f.titre);
    var dernier = null;
    while (it.hasNext()) { var x = it.next(); if (!dernier || x.getLastUpdated() > dernier.getLastUpdated()) dernier = x; }
    fichier = dernier;
  }
  if (!fichier) return null;
  return JSON.parse(fichier.getBlob().getDataAsString("UTF-8"));
}

function deposerMlcorp() {
  var cle = PropertiesService.getScriptProperties().getProperty("MLCORP_CLE");
  if (!cle) throw new Error("MLCORP_CLE absente des propriétés du script.");
  var docs = [];
  ["stats", "contenu", "compta"].forEach(function (k) { var v = lireJson_(FICHIERS[k]); if (v) docs.push({ cle: k, donnees: v }); });
  var prospects = lireJson_(FICHIERS.prospects) || [];
  var rep = UrlFetchApp.fetch(SITE_DEPOT, {
    method: "post", contentType: "application/json", muteHttpExceptions: true,
    headers: { "X-MLCORP-Cle": cle },
    payload: JSON.stringify({ source: "apps-script", docs: docs, prospects: prospects }),
  });
  if (rep.getResponseCode() !== 200) throw new Error("Site : " + rep.getResponseCode() + " " + rep.getContentText().slice(0, 200));
  Logger.log(rep.getContentText());
}

function installerDeclencheur() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "deposerMlcorp") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("deposerMlcorp").timeBased().everyDays(1).atHour(2).create(); // après le relevé de minuit
}
