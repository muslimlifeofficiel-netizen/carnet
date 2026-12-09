// Carnet de Suivi : fichiers de l'app servis depuis le téléphone (08/12/2026).
// precharge.js télécharge tous les fichiers dans un cache « carnet-<version> » ; ici on les sert sans attendre le serveur.
// Ce qui n'est pas dans le cache (et tout /api/) passe par le réseau, comme avant.
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf("/api/") === 0 || url.pathname.indexOf("/_/") === 0) return;
  // téléchargement de mise à jour (precharge.js, cache: "no-cache") : toujours le réseau, jamais l'ancien cache (09/12 : sinon l'ancien fichier était recopié sous la nouvelle version)
  if (req.cache === "no-cache" || req.cache === "no-store" || req.cache === "reload") return;
  var cle = url.pathname.slice(-1) === "/" ? url.pathname + "index.html" : url.pathname; // « / » = index.html ; une autre page (confidentialite.html, iframe) garde son nom
  // precharge.js : servi depuis le téléphone, et rafraîchi en arrière-plan (une correction arrive à l'ouverture suivante)
  var rafraichir = url.pathname === "/precharge.js";
  e.respondWith(caches.match(cle, { ignoreSearch: true }).then(function (r) {
    if (r && rafraichir) {
      e.waitUntil(fetch(req, { cache: "no-cache" }).then(function (n) {
        if (!n.ok) return;
        return caches.keys().then(function (ks) {
          return Promise.all(ks.filter(function (k) { return k.indexOf("carnet-") === 0; }).map(function (k) {
            return caches.open(k).then(function (c) { return c.match(cle).then(function (vieux) { if (vieux) return c.put(cle, n.clone()); }); });
          }));
        });
      }).catch(function () {}));
    }
    return r || fetch(req);
  }));
});
