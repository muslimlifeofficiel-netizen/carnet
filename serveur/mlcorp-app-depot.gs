/**
 * MLCORP sur le site : envoi automatique, toutes les heures (15/12/2026).
 * À coller dans le même projet Apps Script que mlcorp-depot.gs (« MLCORP - releve stats »), dans un nouveau fichier.
 * Envoie au site ce que la page MLCORP lisait dans claude.ai par Drive et par Gmail :
 *  - Drive : stats, contenu, prospects, compta, registre_mlcorp.md ;
 *  - Gmail : les Appels Bilan (Cal.com) et les envois Podia, avec les mêmes recherches que la page.
 * Le site les range sous les mêmes clés que les appels de la page : MLCORP s'ouvre à jour, sans importation.
 *
 * Réglage une seule fois (la clé est la même que pour mlcorp-depot.gs) :
 *  1. Sur le serveur, si ce n'est pas déjà fait : sudo bash /opt/carnet-depot/serveur/regler-site.sh --mlcorp
 *  2. Apps Script : Propriétés du script › MLCORP_CLE = la clé affichée.
 *  3. Lancer une fois deposerApp() (autoriser Drive et Gmail), puis installerDeclencheurApp().
 * Aucune clé n'est écrite dans ce fichier.
 */
var SITE_APP = "https://test.muslimlifefitness.com/api/ml/mlcorp/app-depot";
var APP_FICHIERS = [
  { id: "1YWKSFSKQbepgVFqRT-X81NEmkgplwOOS" },                                          // stats
  { id: "1nXstS1S4ksiFiGxXNMHItOfL7Po5NI3r" },                                          // contenu
  { titre: "prospects.json", dossier: "1GT663NJI8LC84a21gjgSv47rqBJlmTs1" },
  { titre: "compta.json", dossier: "1-MSED5YFCXUc1hzxcLm-N3u172qQgXQf" },
  { titre: "registre_mlcorp.md", dossier: "18qrV_GWRZP8FaDnV4DmDj4XscYkWmuqi" },
];
// Les recherches exactes de la page MLCORP (ne pas les changer sans changer la page).
var Q_BILANS = 'from:hello@cal.com subject:"Appel Bilan" newer_than:400d';
var Q_ENVOIS = "from:email@e.podia.com muslimlifefitness newer_than:400d";

function fichierDrive_(f) {
  if (f.id) return DriveApp.getFileById(f.id);
  var it = DriveApp.getFolderById(f.dossier).getFilesByName(f.titre), dernier = null;
  while (it.hasNext()) { var x = it.next(); if (!dernier || x.getLastUpdated() > dernier.getLastUpdated()) dernier = x; }
  return dernier;
}

// Fils Gmail au format que lit la page : threads[].messages[].{id, subject, date, sender}.
function fils_(requete, debut, n) {
  return GmailApp.search(requete, debut, n).map(function (t) {
    return {
      id: t.getId(), threadId: t.getId(),
      messages: t.getMessages().map(function (m) {
        var de = m.getFrom(), mail = (de.match(/<([^>]+)>/) || [null, de])[1];
        return { id: m.getId(), threadId: t.getId(), subject: m.getSubject(), date: m.getDate().toISOString(), sender: String(mail).trim().toLowerCase() };
      }),
    };
  });
}

function deposerApp() {
  var cle = PropertiesService.getScriptProperties().getProperty("MLCORP_CLE");
  if (!cle) throw new Error("MLCORP_CLE absente des propriétés du script.");
  var mcp = [];
  APP_FICHIERS.forEach(function (f) {
    var x = fichierDrive_(f); if (!x) return;
    var parent = f.dossier || (x.getParents().hasNext() ? x.getParents().next().getId() : "");
    mcp.push({ cle: "Drive|meta|" + x.getId(), payload: { id: x.getId(), title: x.getName(), parentId: parent, modifiedTime: x.getLastUpdated().toISOString() } });
    mcp.push({ cle: "Drive|fichier|" + x.getId(), payload: { texte: x.getBlob().getDataAsString("UTF-8") } });
  });
  // Appels Bilan : une page de 50, comme la page.
  mcp.push({ serveur: "Gmail", outil: "search_threads", args: { query: Q_BILANS, pageSize: 50 }, payload: { threads: fils_(Q_BILANS, 0, 50) } });
  // Envois Podia : jusqu'à 3 pages de 50, chaînées par un jeton que la page renvoie tel quel.
  for (var p = 0; p < 3; p++) {
    var th = fils_(Q_ENVOIS, p * 50, 50), args = { query: Q_ENVOIS, pageSize: 50 };
    if (p > 0) args.pageToken = "page" + p;
    var payload = { threads: th };
    if (th.length === 50) payload.nextPageToken = "page" + (p + 1);
    mcp.push({ serveur: "Gmail", outil: "search_threads", args: args, payload: payload });
    if (th.length < 50) break;
  }
  var rep = UrlFetchApp.fetch(SITE_APP, {
    method: "post", contentType: "application/json", muteHttpExceptions: true,
    headers: { "X-MLCORP-Cle": cle }, payload: JSON.stringify({ mcp: mcp }),
  });
  if (rep.getResponseCode() !== 200) throw new Error("Site : " + rep.getResponseCode() + " " + rep.getContentText().slice(0, 200));
  Logger.log(rep.getContentText());
}

function installerDeclencheurApp() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "deposerApp") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("deposerApp").timeBased().everyHours(1).create();
}
