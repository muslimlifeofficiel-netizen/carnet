/* Carnet de Suivi : remplace le moteur de claude.ai par le serveur de Muslim Life (PocketBase).
   Le code du Carnet appelle toujours `await claude.use("db" | "user" | "assets" | "sample" | "mcp")` :
   ce fichier rend les mêmes services, branchés sur le serveur. Rien d'autre à changer dans le Carnet.
   Connexion : code à 6 chiffres reçu par e-mail. Le jeton reste sur le téléphone. */
(function () {
  var SERVEUR = window.CARNET_SERVEUR || "https://carnet.muslimlifefitness.com";
  var CLE = "carnet_session";
  var session = null;
  try { session = JSON.parse(localStorage.getItem(CLE) || "null"); } catch (e) {}
  // Lien de connexion donné par le coach (#jeton=...) : en attendant l'envoi des codes par e-mail.
  // Le jeton est dans le #, il n'est jamais envoyé au serveur dans l'adresse ; il est retiré de la barre aussitôt.
  (function () {
    var m = /[#&]jeton=([^&]+)/.exec(location.hash || "");
    if (!m) return;
    var jeton = decodeURIComponent(m[1]);
    history.replaceState(null, "", location.pathname + location.search);
    try {
      var x = new XMLHttpRequest();
      x.open("POST", SERVEUR + "/api/collections/users/auth-refresh", false);
      x.setRequestHeader("Authorization", jeton);
      x.send();
      if (x.status === 200) {
        var r = JSON.parse(x.responseText);
        session = { token: r.token, user: r.record };
        localStorage.setItem(CLE, JSON.stringify(session));
      }
    } catch (e) {}
  })();

  function err(code, message) { var e = new Error((window.__msgML ? window.__msgML(message) : message) || code); e.code = code; return e; }
  // Un refus (401) du serveur ne déconnecte plus tout de suite (Sami, 23/12 : « à chaque fois je suis déco tout seul ») :
  // on redemande deux fois au serveur si la session est morte ; seul un double refus renvoie à la connexion.
  var controle = null, prolongee = 0;
  function pose(token, user) { session = { token: token, user: user || (session && session.user) }; prolongee = Date.now(); try { localStorage.setItem(CLE, JSON.stringify(session)); } catch (e) {} }
  function essaieJeton(jeton) { // "oui", "non" ou "?" (pas de réponse claire)
    return fetch(SERVEUR + "/api/collections/users/auth-refresh", { method: "POST", headers: { Authorization: jeton }, cache: "no-store" }).then(function (r) {
      if (r.status === 401) return "non";
      if (!r.ok) return "?";
      return r.json().then(function (j) { if (j && j.token && session && session.token === jeton) pose(j.token, j.record); return "oui"; });
    }).catch(function () { return "?"; });
  }
  function sessionVivante(jeton) {
    if (!session) return Promise.resolve("non");
    if (session.token !== jeton) return Promise.resolve("oui"); // renouvelée entre-temps
    try { var g = JSON.parse(localStorage.getItem(CLE) || "null"); if (g && g.token && g.token !== jeton) { session = g; return Promise.resolve("oui"); } } catch (e) {} // renouvelée dans un autre onglet
    if (!controle) controle = essaieJeton(jeton).then(function (a) {
      if (a !== "non") return a;
      return new Promise(function (ok) { setTimeout(ok, 3000); }).then(function () { return essaieJeton(jeton); });
    }).then(function (a) { controle = null; if (a === "non" && session && session.token === jeton) deconnexion(); return a; });
    return controle;
  }
  // Une lecture qui échoue (réseau coupé un instant, serveur qui redémarre) est refaite deux fois avant d'abandonner (25/12). Les écritures ne sont jamais rejouées.
  function api(methode, chemin, corps, brut, encore) {
    var essai = 0;
    function va() {
      return api1(methode, chemin, corps, brut, encore).catch(function (e) {
        if (methode !== "GET" || !e || (e.code !== "unavailable" && e.code !== "resource_exhausted") || essai >= 2) throw e;
        return new Promise(function (ok) { setTimeout(ok, essai++ ? 3000 : 1000); }).then(va);
      });
    }
    return va();
  }
  function api1(methode, chemin, corps, brut, encore) {
    var h = {}, jeton = session && session.token;
    if (session && session.token) h.Authorization = session.token;
    if (window.__langueML && window.__langueML.ici !== "fr") h["X-Carnet-Langue"] = window.__langueML.ici; // mail du code dans la langue choisie
    if (corps !== undefined && !brut) h["Content-Type"] = "application/json";
    return fetch(SERVEUR + chemin, { method: methode, headers: h, body: corps === undefined ? undefined : (brut ? corps : JSON.stringify(corps)) })
      .then(function (r) {
        return r.text().then(function (t) {
          var j = {}; try { j = t ? JSON.parse(t) : {}; } catch (e) {}
          if (r.status === 401) return sessionVivante(jeton).then(function (a) {
            if (a === "oui" && !encore) return api1(methode, chemin, corps, brut, true);
            if (a === "non") throw err("revoked", "Session expirée");
            throw err("unavailable", "Pas de connexion");
          });
          if (r.status === 404) throw err("not_found", j.message);
          if (r.status === 403) throw err("invalid_argument", j.message || "interdit");
          if (r.status === 429) throw err("resource_exhausted", j.message);
          if (r.status >= 500) throw err("unavailable", j.message);
          if (r.status >= 400) throw err("invalid_argument", j.message);
          return j;
        });
      }, function () { throw err("unavailable", "Pas de connexion"); });
  }
  function deconnexion() { session = null; try { localStorage.removeItem(CLE); } catch (e) {} try { if (window.caches) { caches.delete("photos-ml").catch(function () {}); caches.delete("coachings-ml").catch(function () {}); } } catch (e) {} }
  // Rester connecté (Sami, 08/12 : « recevoir tout le temps un nouveau code ») : à chaque ouverture, la session repart pour un an (23/12).
  // Aussi au retour dans une app restée ouverte (Android ne recharge pas la page). Sans réseau, rien ne change.
  function prolonge() { if (session && session.token) sessionVivante(session.token); }
  prolonge();
  document.addEventListener("visibilitychange", function () { if (!document.hidden && Date.now() - prolongee > 6 * 3600000) prolonge(); });
  function q(s) { return "'" + String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'"; }

  /* ---------- Connexion par code e-mail ---------- */
  window.__connexionML = {
    connecte: function () { return !!(session && session.token); },
    // D'abord le serveur vérifie que l'adresse est autorisée (et crée le compte si besoin), puis le code part.
    demanderCode: function (email) {
      email = String(email || "").trim().toLowerCase();
      return api("POST", "/api/carnet/connexion", { email: email })
        .then(function () { return api("POST", "/api/collections/users/request-otp", { email: email }); })
        .then(function (r) { return r.otpId; });
    },
    validerCode: function (otpId, code) {
      return api("POST", "/api/collections/users/auth-with-otp", { otpId: otpId, password: code }).then(function (r) {
        session = { token: r.token, user: r.record };
        try { localStorage.setItem(CLE, JSON.stringify(session)); } catch (e) {}
        // Décalage horaire de l'élève : sert au résumé du jour à minuit.
        return api("PATCH", "/api/collections/users/records/" + r.record.id, { decalage: new Date().getTimezoneOffset() }).then(function () { return r.record; });
      });
    },
    // Mot de passe (08/12) : connexion, et choix ou changement du mot de passe
    connexionMdp: function (email, mdp) {
      return api("POST", "/api/collections/users/auth-with-password", { identity: String(email || "").trim().toLowerCase(), password: mdp }).then(function (r) {
        session = { token: r.token, user: r.record };
        try { localStorage.setItem(CLE, JSON.stringify(session)); } catch (e) {}
        return api("PATCH", "/api/collections/users/records/" + r.record.id, { decalage: new Date().getTimezoneOffset() }).then(function () { return r.record; }, function () { return r.record; });
      });
    },
    choisirMdp: function (mdp, ancien) {
      return api("POST", "/api/carnet/mot-de-passe", { motDePasse: mdp, ancien: ancien || "" }).then(function (r) {
        session = { token: r.token, user: r.record };
        try { localStorage.setItem(CLE, JSON.stringify(session)); } catch (e) {}
        return r.record;
      });
    },
    deconnecter: deconnexion,
    moi: function () { return session && session.user; },
    profil: function (champs) { return api("PATCH", "/api/collections/users/records/" + session.user.id, champs).then(function (u) { session.user = u; try { localStorage.setItem(CLE, JSON.stringify(session)); } catch (e) {} return u; }); }
  };

  /* ---------- db ---------- */
  var cache = {}; // chemin -> enregistrement serveur
  function geler(o) { if (o && typeof o === "object") { Object.freeze(o); for (var k in o) geler(o[k]); } return o; }
  function snapDoc(chemin, rec) {
    var d = rec ? geler(JSON.parse(JSON.stringify(rec.data || {}))) : undefined;
    return { id: chemin.split("/").pop(), exists: !!rec, data: function () { return d; }, metadata: { fromCache: false, hasPendingWrites: false } };
  }
  function lireDoc(chemin) {
    return api("GET", "/api/collections/docs/records?perPage=1&filter=" + encodeURIComponent("path=" + q(chemin)))
      .then(function (r) { var rec = (r.items || [])[0] || null; if (rec) cache[chemin] = rec; else delete cache[chemin]; return rec; });
  }
  // Un null à l'intérieur d'un objet retire la clé (21/12 : refuser une invitation, quitter ou exclure ne retiraient rien, la fusion remettait l'ancienne valeur).
  // La fusion reste : deux élèves qui modifient le même clan ou pacte ne s'effacent pas l'un l'autre.
  function objet(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function fusion(a, b, dedans) {
    var r = JSON.parse(JSON.stringify(a || {}));
    for (var k in b) {
      if (dedans && b[k] === null) delete r[k];
      else r[k] = objet(b[k]) ? fusion(objet(r[k]) ? r[k] : {}, b[k], true) : b[k];
    }
    return r;
  }
  var abonnes = [];
  function prevenir() { abonnes.forEach(function (f) { try { f(); } catch (e) {} }); }
  setInterval(prevenir, 15000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) prevenir(); });

  function docRef(chemin) {
    var ref = {
      id: chemin.split("/").pop(), path: chemin,
      get: function () { return lireDoc(chemin).then(function (rec) { return snapDoc(chemin, rec); }); },
      set: function (data) {
        var p = cache[chemin] ? Promise.resolve(cache[chemin]) : lireDoc(chemin);
        return p.then(function (rec) {
          return rec ? api("PATCH", "/api/collections/docs/records/" + rec.id, { data: data }) : api("POST", "/api/collections/docs/records", { path: chemin, data: data });
        }).then(function (rec) { cache[chemin] = rec; prevenir(); });
      },
      update: function (data) {
        return lireDoc(chemin).then(function (rec) {
          if (!rec) throw err("invalid_argument", "document absent");
          return api("PATCH", "/api/collections/docs/records/" + rec.id, { data: fusion(rec.data, data) });
        }).then(function (rec) { cache[chemin] = rec; prevenir(); });
      },
      delete: function () {
        return lireDoc(chemin).then(function (rec) { return rec ? api("DELETE", "/api/collections/docs/records/" + rec.id) : null; })
          .then(function () { delete cache[chemin]; prevenir(); });
      },
      acquire: function () { return Promise.resolve({ acquired: true }); },
      onSnapshot: function (next, erreur) {
        var actif = true, dernier = null;
        function tour() { if (!actif) return; ref.get().then(function (s) { var j = JSON.stringify(s.exists ? s.data() : null); if (j !== dernier) { dernier = j; next(s); } }, function (e) { if (e.code === "revoked") { actif = false; erreur && erreur(e); } }); }
        abonnes.push(tour); tour();
        return function () { actif = false; abonnes = abonnes.filter(function (f) { return f !== tour; }); };
      },
      collection: function (p) { return collRef(chemin + "/" + p); }
    };
    return ref;
  }
  function val(o, champ) { return o ? o[champ] : undefined; }
  function compare(a, op, b) {
    switch (op) {
      case "==": return a === b; case "!=": return a !== b; case "<": return a < b; case "<=": return a <= b;
      case ">": return a > b; case ">=": return a >= b; case "in": return (b || []).indexOf(a) >= 0;
      case "not-in": return (b || []).indexOf(a) < 0; case "array-contains": return Array.isArray(a) && a.indexOf(b) >= 0;
    } return false;
  }
  function collRef(chemin, filtres, tri, max) {
    filtres = filtres || [];
    function lire() {
      return api("GET", "/api/collections/docs/records?perPage=1000&sort=path&filter=" + encodeURIComponent("coll=" + q(chemin) + filtres.filter(function (f) { return f[1] === "==" && typeof f[2] === "string" && /^[a-z]+$/i.test(f[0]); }).map(function (f) { return " && data." + f[0] + "=" + q(f[2]); }).join(""))).then(function (r) {
        var items = (r.items || []).filter(function (rec) { cache[rec.path] = rec; return filtres.every(function (f) { return compare(val(rec.data, f[0]), f[1], f[2]); }); });
        if (tri) items.sort(function (x, y) { var a = val(x.data, tri[0]), b = val(y.data, tri[0]); if (a === undefined) return 1; if (b === undefined) return -1; return (a < b ? -1 : a > b ? 1 : 0) * (tri[1] === "desc" ? -1 : 1); });
        if (max) items = items.slice(0, max);
        var docs = items.map(function (rec) { return snapDoc(rec.path, rec); });
        return docs;
      });
    }
    function qs(docs, avant) {
      var ids = {}; (avant || []).forEach(function (d, i) { ids[d.id] = i; });
      return { docs: docs, size: docs.length, empty: docs.length === 0, metadata: { fromCache: false, hasPendingWrites: false },
        docChanges: function () { return docs.map(function (d, i) { return { type: ids[d.id] === undefined ? "added" : "modified", doc: d, oldIndex: ids[d.id] === undefined ? -1 : ids[d.id], newIndex: i }; }); } };
    }
    return {
      path: chemin,
      where: function (c, op, v) { return collRef(chemin, filtres.concat([[c, op, v]]), tri, max); },
      orderBy: function (c, dir) { return collRef(chemin, filtres, [c, dir || "asc"], max); },
      limit: function (n) { return collRef(chemin, filtres, tri, n); },
      get: function () { return lire().then(function (d) { return qs(d); }); },
      onSnapshot: function (next, erreur) {
        var actif = true, dernier = null, precedent = [];
        function tour() { if (!actif) return; lire().then(function (d) { var j = JSON.stringify(d.map(function (x) { return [x.id, x.data()]; })); if (j !== dernier) { dernier = j; var s = qs(d, precedent); precedent = d; next(s); } }, function (e) { if (e.code === "revoked") { actif = false; erreur && erreur(e); } }); }
        abonnes.push(tour); tour();
        return function () { actif = false; abonnes = abonnes.filter(function (f) { return f !== tour; }); };
      },
      doc: function (id) { return docRef(chemin + "/" + (id || (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)))); },
      add: function (data) { var r = this.doc(); return r.set(data).then(function () { return r; }); }
    };
  }
  var db = { doc: docRef, collection: function (c) { return collRef(c); } };

  /* ---------- user ---------- */
  var user = {
    id: function () { return Promise.resolve(session ? session.user.id : null); },
    me: function () { return Promise.resolve(session ? { id: session.user.id, name: session.user.pseudo || "" } : { id: null, name: "" }); },
    isOwner: function () { return session ? api("GET", "/api/carnet/moi").then(function (r) { return !!(r && r.coach); }, function () { return false; }) : Promise.resolve(false); }, // coach (Sami, 01/12) canEdit: function () { return false; },
    can: function (n) { return n === "data.write" ? !!session : null; },
    profiles: function (ids) { var r = {}; (ids || []).forEach(function (i) { r[i] = { id: i, name: "" }; }); return Promise.resolve(r); }
  };

  /* ---------- assets (photos, PDF) : protégés, lus avec un jeton ---------- */
  var urls = {};
  // Un seul jeton de fichier pour toutes les photos, demandé en même temps que la fiche (08/12 : images trop lentes)
  var jetonF = null, jetonT = 0;
  function jetonFichier() {
    if (!jetonF || Date.now() - jetonT > 100000) { jetonT = Date.now(); jetonF = api("POST", "/api/files/token").then(function (t) { return t.token; }, function (e) { jetonF = null; throw e; }); }
    return jetonF;
  }
  function urlFichier(id, frais) { // frais : adresse refaite avec un jeton valable (les adresses gardées expirent), pour relire un fichier
    if (urls[id] && !frais) return Promise.resolve(urls[id]);
    return Promise.all([api("GET", "/api/collections/fichiers/records/" + id), jetonFichier()]).then(function (r) {
      urls[id] = SERVEUR + "/api/files/fichiers/" + id + "/" + r[0].fichier + "?token=" + r[1];
      return urls[id];
    });
  }
  // Photos gardées dans le téléphone : la sienne, celles du classement (Sami, 21/12) et toutes ses photos de bilan (Sami, 26/12 : « elles devraient se télécharger qu'une fois »).
  // Une photo changée a un nouvel identifiant, donc jamais d'ancienne photo affichée. Effacées à la déconnexion.
  // Copie réduite à 1600 px : l'originale reste sur le serveur.
  var PHOTOS = "photos-ml", enCours = {}, charge = {}, ajoutees = {};
  function photos() { return window.caches ? caches.open(PHOTOS).catch(function () { return null; }) : Promise.resolve(null); }
  function photoLocale(id) {
    return photos().then(function (c) { return c && c.match("/_blob/" + id); }).then(function (r) { return r ? r.blob() : null; }).catch(function () { return null; });
  }
  function reduite(b) {
    if (b.size < 500000 || !window.createImageBitmap) return Promise.resolve(b);
    return createImageBitmap(b).then(function (im) {
      var k = Math.min(1, 1600 / Math.max(im.width, im.height)), cv = document.createElement("canvas");
      cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
      cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); if (im.close) im.close();
      return new Promise(function (ok) { cv.toBlob(function (n) { ok(n && n.size < b.size ? n : b); }, "image/jpeg", .9); });
    }).catch(function () { return b; });
  }
  function garde(id, b) {
    var jeton = session && session.token;
    if (!jeton || !/^image\//.test(b.type || "")) return Promise.resolve(b);
    return reduite(b).then(function (n) {
      return photos().then(function (c) { return c && session ? c.put("/_blob/" + id, new Response(n, { headers: { "content-type": n.type } })) : null; }).catch(function () {}).then(function () { return n; });
    });
  }
  function telechargePhoto(id) { // un seul téléchargement, même si la photo est demandée à deux endroits
    if (charge[id]) return charge[id];
    return charge[id] = urlFichier(id, true).then(function (u) { return fetch(u); }).then(function (r) { if (!r.ok) throw err("unavailable"); return r.blob(); })
      .then(function (b) { return garde(id, b); }).then(function (b) { delete charge[id]; delete urls[id]; return b; }, function (e) { delete charge[id]; delete urls[id]; throw e; });
  }
  function urlImage(id) {
    if (urls[id] && urls[id].indexOf("blob:") === 0) return Promise.resolve(urls[id]);
    if (enCours[id]) return enCours[id];
    return enCours[id] = photoLocale(id).then(function (b) { return b || telechargePhoto(id); }).then(function (b) { return urls[id] = URL.createObjectURL(b); }).catch(function () { return urlFichier(id, true); })
      .then(function (u) { delete enCours[id]; return u; }, function (e) { delete enCours[id]; throw e; });
  }
  // Après l'ouverture : les photos qui manquent sont téléchargées, celles qui ne servent plus sont retirées.
  function rangePhotos() {
    if (!session) return;
    var liste = function (filtre, tri) { return api("GET", "/api/collections/docs/records?perPage=500&filter=" + encodeURIComponent(filtre) + (tri || "")).then(function (r) { return (r.items || []).map(function (x) { return x.data || {}; }); }); };
    Promise.all([liste("path~'data/users/" + session.user.id + "/%' && (data.type='profil' || data.type='bilan')", "&sort=-path"), liste("path~'classement/%'")]).then(function (l) {
      var ids = [window.__avatarML];
      l[0].forEach(function (d) { if (d.type === "profil") ids.push(d.avatar); });
      l[1].forEach(function (d) { ids.push(d.avatar); });
      l[0].forEach(function (d) { if (d.type === "bilan" && Array.isArray(d.photos)) ids = ids.concat(d.photos); });
      ids = ids.concat(Object.keys(ajoutees)).map(function (a) { return String(a || "").replace(/^\/_blob\//, "").split("?")[0]; }).filter(function (a, i, t) { return /^[a-z0-9]{15}$/.test(a) && t.indexOf(a) === i; });
      return photos().then(function (c) {
        if (!c) return;
        return c.keys().then(function (ks) {
          var deja = ks.map(function (k) { return new URL(k.url).pathname.slice(7); });
          deja.forEach(function (id) { if (ids.indexOf(id) < 0) c.delete("/_blob/" + id); });
          return ids.filter(function (id) { return deja.indexOf(id) < 0; }).reduce(function (p, id) {
            return p.then(function () { return session ? telechargePhoto(id).catch(function () {}) : null; });
          }, Promise.resolve());
        });
      });
    }).catch(function () {});
  }
  // Demande au navigateur de ne pas effacer l'app et les photos quand il manque de place (pas sur Firefox, qui afficherait une question)
  try { if (navigator.storage && navigator.storage.persist && !/Firefox/.test(navigator.userAgent)) navigator.storage.persist().catch(function () {}); } catch (_) {}
  setTimeout(rangePhotos, 5000); setInterval(function () { if (!document.hidden) rangePhotos(); }, 600000);
  var assets = {
    upload: function (blob, opts) {
      var f = new FormData();
      f.append("fichier", blob, (blob && blob.name) || ("fichier." + ((blob.type || "").split("/")[1] || "bin")));
      f.append("public", opts && opts.public ? "true" : "false");
      // Avec onProgress : envoi suivi octet par octet (08/12/2026), pour une barre juste pendant l'envoi du PDF.
      var envoi = opts && opts.onProgress && window.XMLHttpRequest ? new Promise(function (ok, ko) {
        var x = new XMLHttpRequest();
        x.open("POST", SERVEUR + "/api/collections/fichiers/records");
        if (session && session.token) x.setRequestHeader("Authorization", session.token);
        x.upload.onprogress = function (e) { if (e.lengthComputable) try { opts.onProgress(e.loaded, e.total); } catch (_) {} };
        x.onload = function () {
          var j = {}; try { j = JSON.parse(x.responseText || "{}"); } catch (_) {}
          if (x.status === 401) return api("POST", "/api/collections/fichiers/records", f, true).then(ok, ko); // contrôle de la session, puis nouvel essai
          if (x.status >= 400) return ko(err(x.status >= 500 ? "unavailable" : "invalid_argument", j.message));
          ok(j);
        };
        x.onerror = function () { ko(err("unavailable", "Pas de connexion")); };
        x.send(f);
      }) : api("POST", "/api/collections/fichiers/records", f, true);
      return envoi.then(function (rec) {
        if (blob && /^image\//.test(blob.type || "")) { ajoutees[rec.id] = 1; garde(rec.id, blob).catch(function () {}); } // déjà sur le téléphone : on ne la retélécharge pas
        return { id: rec.id, url: "/_blob/" + rec.id, sizeBytes: blob.size, contentType: blob.type };
      });
    },
    list: function () { return api("GET", "/api/collections/fichiers/records?perPage=500").then(function (r) { return { assets: (r.items || []).map(function (x) { return { id: x.id, url: "/_blob/" + x.id }; }), usage: {} }; }); },
    delete: function (id) { return api("DELETE", "/api/collections/fichiers/records/" + id); },
    urlFichier: urlFichier
  };
  // Le Carnet affiche les fichiers par « /_blob/<id> » : on remplace ces adresses par l'adresse protégée.
  function corrige(el) {
    var a = el.getAttribute && el.getAttribute("src");
    if (a && a.indexOf("/_blob/") === 0) { el.removeAttribute("src"); urlImage(a.slice(7).split("?")[0]).then(function (u) { el.setAttribute("src", u); }, function () {}); }
  }
  var OBS = { subtree: true, childList: true, attributes: true, attributeFilter: ["src"] };
  var obsBlob = new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      if (m.type === "attributes") corrige(m.target);
      (m.addedNodes || []).forEach(function (n) { if (n.nodeType === 1) { corrige(n); n.querySelectorAll && n.querySelectorAll("[src^='/_blob/']").forEach(corrige); } });
    });
  });
  obsBlob.observe(document.documentElement, OBS);
  // Les étendards du classement sont dans des « shadow DOM » que l'observateur ne voyait pas : photos de profil absentes (Sami, 09/12).
  try {
    var attache = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function (o) { var sr = attache.call(this, o); try { obsBlob.observe(sr, OBS); } catch (_) {} return sr; };
  } catch (_) {}

  /* ---------- sample (IA) : seulement lecture du coaching et import des séances, 1 fois par mois ---------- */
  function sample(input, opts) {
    opts = opts || {};
    var texte = typeof input === "string" ? input : (input || []).map(function (m) { return m.content; }).join("\n\n");
    // Le Carnet ne dit pas quel usage il fait de l'IA : on le reconnaît à sa consigne.
    var type = opts.carnetType || window.__carnetIA ||
      (/Tu écris le point du jour/.test(texte) ? "point" : /TEXTE DU PDF|Coaching Premium/.test(texte) ? "coaching" : null);
    if (!type) return Promise.reject(err("not_granted", "Cette demande d'IA n'existe pas dans l'app."));
    opts.json = opts.json || /JSON/.test(texte);
    var d = new Date(), jour = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    // L'IA native lit dans une file sur le serveur : on suit la demande jusqu'au résultat.
    // Si l'app est fermée, le résultat attend sur le serveur et revient à la prochaine demande du mois.
    function attends(r, essai) {
      if (r.etat === "fait") { window.__mesureIA = r.mesure || null; return { text: r.text, truncated: false }; }
      if (r.etat === "echec") return Promise.reject(err("unavailable", "L'IA n'a pas pu lire ton coaching. Réessaie plus tard."));
      if (opts.onText && essai === 0) opts.onText({ text: "", delta: "", attente: true });
      if (essai > 300) return Promise.reject(err("timeout", "Lecture toujours en cours. Reviens plus tard, le résultat t'attendra."));
      return new Promise(function (ok) { setTimeout(ok, essai < 30 ? 2000 : 10000); }).then(function () {
        return api("GET", "/api/carnet/ia/" + r.id).then(function (n) { return attends(n, essai + 1); });
      });
    }
    // Résumé du jour : déposé pour la nuit, rien à attendre (Sami, 02/12)
    if (opts.nuit) return api("POST", "/api/carnet/ia", { type: type, texte: texte, max: opts.maxTokens || 400, json: !!opts.json, jour: jour, doc: opts.doc || "" });
    return api("POST", "/api/carnet/ia", { type: type, texte: texte, max: opts.maxTokens || (type === "point" ? 400 : 3000), json: !!opts.json, jour: jour, nouveau: !!opts.nouveau }).then(function (r) {
      return attends(r, 0);
    }).then(function (r) {
      if (opts.onText) opts.onText({ text: r.text, delta: r.text });
      return r;
    });
  }
  sample.json = function (input, opts) { opts = Object.assign({}, opts || {}, { json: true }); return sample(input, opts).then(function (r) { var t = r.text.replace(/^```(json)?|```$/g, "").trim(); return JSON.parse(t); }); };
  // Photo du plat lue par l'IA du Carnet (08/12) : la consigne est fixée par le serveur ; la photo y est effacée dès la réponse.
  sample.photo = function (image) {
    var d = new Date(), jour = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    function suit(r, essai) {
      if (r.etat === "fait") return r.text;
      if (r.etat === "echec") return Promise.reject(err("unavailable", r.raison === "vision" ? "The Carnet's AI can't read photos yet. Use Describe or your own AI (Menu › Settings › My AI)." : "The Carnet's AI couldn't read the photo. Try again or use Describe."));
      if (essai > 120) return Promise.reject(err("timeout", "L'IA du Carnet est occupée. Réessaie dans quelques minutes."));
      return new Promise(function (ok) { setTimeout(ok, 2000); }).then(function () { return api("GET", "/api/carnet/ia/" + r.id).then(function (n) { return suit(n, essai + 1); }); });
    }
    return api("POST", "/api/carnet/ia", { type: "photo", texte: image, jour: jour }).then(function (r) { return suit(r, 0); });
  };
  sample.limits = function () { return Promise.resolve({ images: false }); };

  /* ---------- mcp : seule action gardée, envoyer la fiche au coach (adresse fixée par le serveur) ---------- */
  // 15/12/2026 : le Carnet appelle mcp.server("Gmail").send_message(...) ; cette forme manquait depuis la migration,
  // la fiche ne partait plus. Tout passe par le serveur : image récap, photos jointes et page HTML compris.
  function envoiFiche(args) {
    args = args || {};
    return api("POST", "/api/carnet/fiche", { sujet: args.subject, texte: args.body || args.text || "", html: args.htmlBody || "", pieces: args.attachments || [] });
  }
  var mcp = {
    server: function (nom) {
      if (/gmail/i.test(nom || "")) return Promise.resolve({ send_message: envoiFiche });
      return Promise.resolve(null);
    },
    call: function (serveur, outil, args) {
      if (/gmail/i.test(serveur) && /send/.test(outil)) return envoiFiche(args);
      return Promise.reject(err("not_granted", "Indisponible dans l'app."));
    }
  };

  var services = { db: db, user: user, assets: assets, sample: sample, mcp: mcp };
  window.claude = window.claude || {};
  window.claude.use = function (nom) { return Promise.resolve(session && services[nom] ? services[nom] : null); };
  window.__carnetServeur = { api: api, resumeDuJour: function () { return api("GET", "/api/collections/resumes/records?perPage=1&sort=-jour").then(function (r) { return (r.items || [])[0] || null; }); } };
})();
