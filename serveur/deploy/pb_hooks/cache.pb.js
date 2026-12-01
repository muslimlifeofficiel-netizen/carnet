/// <reference path="../pb_data/types.d.ts" />
// Les fichiers de l'app (HTML, JS, CSS) sont revérifiés à chaque ouverture : sans ça, le navigateur
// garde une ancienne version quelque temps après une mise à jour (Sami, 01/12/2026).
routerUse((e) => {
  const p = e.request.url.path || "";
  if (!p.startsWith("/api/") && (/\.(html|js|css|json|webmanifest)$/.test(p) || p.endsWith("/"))) {
    e.response.header().set("Cache-Control", "no-cache");
  }
  return e.next();
});
