/// <reference path="../pb_data/types.d.ts" />
// Cache du téléphone.
// - HTML, et JS/CSS/JSON sans numéro de version : revérifiés à chaque ouverture (Sami, 01/12/2026 : sinon l'ancienne version reste).
// - JS/CSS avec « ?v= » : gardés tels quels, puisque chaque mise à jour change le numéro (08/12/2026).
// - Images, polices, sons : affichés tout de suite depuis le téléphone, revérifiés en arrière-plan une fois par jour
//   (Sami, 08/12/2026 : « les images prennent du temps à charger, ça devrait être rapide comme une app »).
routerUse((e) => {
  const p = e.request.url.path || "";
  if (!p.startsWith("/api/")) {
    const versionne = /[?&]v=/.test("?" + (e.request.url.rawQuery || ""));
    if (/\.(js|css)$/.test(p) && versionne) e.response.header().set("Cache-Control", "public, max-age=31536000, immutable");
    else if (/\.(html|js|css|json|webmanifest)$/.test(p) || p.endsWith("/")) e.response.header().set("Cache-Control", "no-cache");
    else if (/\.(webp|png|jpe?g|gif|svg|ico|avif|woff2?|ttf|otf|mp3|ogg|wav|m4a|mp4|webm)$/i.test(p))
      e.response.header().set("Cache-Control", "public, max-age=86400, stale-while-revalidate=2592000");
  }
  return e.next();
});
