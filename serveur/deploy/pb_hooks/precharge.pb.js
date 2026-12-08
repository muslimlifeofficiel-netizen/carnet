/// <reference path="../pb_data/types.d.ts" />
// Pré-téléchargement du Carnet (Sami, 08/12/2026 : « comme les autres apps, un téléchargement avant de jouer, et pareil lors des maj »).
// Liste de tous les fichiers de l'app, avec une version qui change dès qu'un fichier change.
// L'app télécharge tout une fois (écran de chargement), puis seulement ce qui a changé.
routerAdd("GET", "/api/carnet/fichiers", (e) => {
  const st = e.app.store();
  const c = st.get("precharge_liste");
  if (c && Date.now() - c.t < 30000) return e.json(200, c.v);
  const racine = __hooks + "/../pb_public";
  const fichiers = [];
  let sig = "";
  const parcours = (dossier, rel, prof) => {
    if (prof > 6) return;
    for (const d of $os.readDir(dossier)) {
      const nom = d.name();
      if (nom.charAt(0) === ".") continue;
      const chemin = rel + nom;
      if (d.isDir()) { parcours(dossier + "/" + nom, chemin + "/", prof + 1); continue; }
      if (nom === "sw.js") continue; // le service worker se met à jour seul
      const i = d.info();
      const taille = i.size(), date = i.modTime().unixMilli();
      fichiers.push([chemin, taille, date]);
      sig += chemin + ":" + taille + ":" + date + ";";
    }
  };
  parcours(racine, "", 0);
  fichiers.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const v = { version: $security.sha256(sig).slice(0, 16), fichiers: fichiers };
  st.set("precharge_liste", { t: Date.now(), v: v });
  e.response.header().set("Cache-Control", "no-store");
  return e.json(200, v);
});
