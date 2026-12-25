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
  // sauf la page elle-même : un rechargement la demande en « no-cache », elle doit venir du téléphone comme le reste (25/12 : sinon page d'erreur sans réseau, et deux versions mélangées)
  if (req.mode !== "navigate" && (req.cache === "no-cache" || req.cache === "no-store" || req.cache === "reload")) return;
  var cle = url.pathname.slice(-1) === "/" ? url.pathname + "index.html" : url.pathname; // « / » = index.html ; une autre page (confidentialite.html, iframe) garde son nom
  // precharge.js : servi depuis le téléphone, et rafraîchi en arrière-plan (une correction arrive à l'ouverture suivante)
  var rafraichir = url.pathname === "/precharge.js";
  // La page s'ouvre ou se recharge : on passe sur la dernière version entièrement téléchargée (25/12, mises à jour silencieuses)
  var pret = req.mode === "navigate" && req.destination === "document" ? derniere() : Promise.resolve();
  e.respondWith(pret.then(function () { return caches.match(cle, { ignoreSearch: true }); }).then(function (r) {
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

function derniere() {
  return caches.keys().then(function (ks) {
    var miens = ks.filter(function (k) { return k.indexOf("carnet-") === 0; }); // dans l'ordre de création
    return Promise.all(miens.map(function (k) { return caches.open(k).then(function (c) { return c.match("/__complet"); }); })).then(function (f) {
      var i = f.length - 1; while (i > 0 && !f[i]) i--;
      return Promise.all(miens.slice(0, Math.max(0, i)).map(function (k) { return caches.delete(k); }));
    });
  }).catch(function () {});
}
