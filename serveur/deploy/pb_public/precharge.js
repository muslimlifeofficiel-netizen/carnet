/* Pré-téléchargement du Carnet (Sami, 08/12/2026 : « comme les autres apps, un téléchargement avant de jouer, et pareil lors des maj »).
   Premier lancement : tout le Carnet est rangé dans le téléphone, avec une barre de progression.
   Mise à jour : seuls les fichiers changés sont téléchargés, puis l'app redémarre sur la nouvelle version.
   Écran de téléchargement (Sami, 25/12) : au premier lancement et pour une grande mise à jour seulement (numéro dans menu/grande.json).
   Les autres se téléchargent en silence pendant que l'app tourne ; sw.js passe dessus à l'ouverture ou au rechargement suivant.
   Ensuite sw.js sert l'app depuis le téléphone. Sans réseau, l'app s'ouvre avec ce qu'elle a. */
(function () {
  if (!("serviceWorker" in navigator) || !window.caches || !window.fetch) return;
  if (location.protocol !== "https:" && location.hostname !== "127.0.0.1" && location.hostname !== "localhost") return;
  var CLE_PRET = "carnet-pret";
  function lit(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }
  function ecrit(k, v) { try { localStorage.setItem(k, v); } catch (_) {} }
  navigator.serviceWorker.register("/sw.js").catch(function () {});

  // L'écran de démarrage (logo ML) reste affiché tant qu'on ne sait pas s'il faut télécharger, 4 s au plus.
  // S'il faut télécharger, la barre s'affiche dans cet écran (Sami, 08/12 : « j'ai déjà la page d'attente »).
  window.__carnetPrecharge = true;
  function libere() {
    if (!window.__carnetPrecharge) return;
    window.__carnetPrecharge = false;
    if (window.__carnetFinDemarrage) window.__carnetFinDemarrage();
  }
  var delai = setTimeout(libere, 4000);

  var ecran = null;
  // Copie de l'écran de démarrage (logo et slogan) : si le serveur met plus de 4 s à répondre, l'original est déjà parti ;
  // la mise à jour s'affiche alors dans cette copie, donc toujours sur le même écran (Sami, 25/12).
  var modele = null, copie = null;
  function prendsModele() { // quand la page est lue en entier : servi depuis le téléphone, ce fichier s'exécute avant que l'écran existe
    var e = document.getElementById("ecranDemarrage");
    if (e && !modele) { modele = e.cloneNode(true); modele.removeAttribute("style"); modele.className = ""; }
  }
  // Barre animée comme celle du coaching (Sami, 08/12 : « mets des petits effets comme pour la barre de coaching ») :
  // les couleurs coulent, un reflet la parcourt, la pointe brille.
  function styleBarre() {
    if (document.getElementById("pcStyle")) return;
    var st = document.createElement("style"); st.id = "pcStyle";
    st.textContent = "#pcBarre{position:relative;overflow:hidden;background:linear-gradient(90deg,#F6F4EF,#E3B544,#A27BFF,#966EFA,#E3B544,#F6F4EF) 0 0/300% 100%!important;" +
      "animation:pcCoule 3s linear infinite;transition:none;box-shadow:0 0 10px rgba(227,181,68,.55)}" +
      "#pcBarre::after{content:'';position:absolute;inset:0;background:linear-gradient(100deg,transparent 20%,rgba(255,255,255,.6) 50%,transparent 80%);transform:translateX(-100%);animation:pcReflet 1.8s ease-in-out infinite}" +
      "@keyframes pcCoule{to{background-position:-150% 0}}@keyframes pcReflet{60%,100%{transform:translateX(100%)}}" +
      "#pcChiffre{font-variant-numeric:tabular-nums}" +
      "@media (prefers-reduced-motion:reduce){#pcBarre,#pcBarre::after{animation:none}}";
    (document.head || document.documentElement).appendChild(st);
  }
  function montre(titre) {
    if (ecran) return;
    clearTimeout(delai);
    styleBarre();
    var dem = document.getElementById("ecranDemarrage");
    if (!(dem && window.__carnetPrecharge) && modele) {
      if (dem) dem.remove();
      dem = copie = modele; copie.style.zIndex = "2147483647"; (document.body || document.documentElement).appendChild(copie);
    }
    if (dem && (copie || window.__carnetPrecharge)) {
      dem.className = ""; // un rechargement (roue seule) devient l'écran complet
      ecran = document.createElement("div");
      ecran.setAttribute("style", "display:flex;flex-direction:column;align-items:center;font-family:Archivo,system-ui,sans-serif;color:#EDEBE5;text-align:center;opacity:0;transition:opacity .3s");
      ecran.innerHTML = '<div id="pcTitre" style="font-size:14px;font-weight:600;margin-bottom:4px"></div>' +
        '<div id="pcSous" style="font-size:12px;opacity:.6;margin-bottom:14px;max-width:80vw"></div>' +
        '<div style="width:min(260px,70vw);height:6px;border-radius:6px;background:rgba(255,255,255,.12);overflow:hidden"><div id="pcBarre" style="height:100%;width:0;background:linear-gradient(135deg,#F6F4EF 0%,#E3B544 50%,#A27BFF 82%,#966EFA 100%);border-radius:6px"></div></div>' +
        '<div id="pcChiffre" style="font-size:12px;opacity:.7;margin-top:8px">0 %</div>';
      dem.appendChild(ecran);
      setTimeout(function () { if (ecran) ecran.style.opacity = "1"; }, 20);
      ecran.querySelector("#pcTitre").textContent = titre;
      ecran.dansDemarrage = true;
      return;
    }
    ecran = document.createElement("div");
    ecran.setAttribute("style", "position:fixed;inset:0;z-index:2147483647;background:#0B0B0A;color:#EDEBE5;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:Archivo,system-ui,sans-serif;padding:24px;text-align:center");
    ecran.innerHTML = '<img src="/icone-192.png" alt="" style="width:96px;height:96px;border-radius:22%;margin-bottom:22px">' +
      '<div id="pcTitre" style="font-size:18px;font-weight:600;margin-bottom:6px"></div>' +
      '<div id="pcSous" style="font-size:13px;opacity:.65;margin-bottom:18px"></div>' +
      '<div style="width:min(320px,80vw);height:8px;border-radius:8px;background:rgba(255,255,255,.12);overflow:hidden"><div id="pcBarre" style="height:100%;width:0;background:#fff;border-radius:8px"></div></div>' +
      '<div id="pcChiffre" style="font-size:13px;opacity:.75;margin-top:10px">0 %</div>';
    (document.body || document.documentElement).appendChild(ecran);
    ecran.querySelector("#pcTitre").textContent = titre;
  }
  function progres(fait, total) {
    if (!ecran) return;
    var p = total ? Math.min(100, Math.floor(fait * 100 / total)) : 100;
    ecran.querySelector("#pcBarre").style.width = p + "%";
    ecran.querySelector("#pcChiffre").textContent = p + " %" + (!total ? "" : total < 1048576 ? "  ·  " + Math.round(fait / 1024) + " / " + Math.ceil(total / 1024) + " Ko"
      : "  ·  " + (fait / 1048576).toFixed(1).replace(".", ",") + " / " + (total / 1048576).toFixed(1).replace(".", ",") + " Mo");
  }
  function ferme() {
    if (ecran && !ecran.dansDemarrage) ecran.remove();
    if (copie) { copie.remove(); copie = null; }
    ecran = null;
    clearTimeout(delai); libere();
  }
  function relance() { try { sessionStorage.setItem("carnet-auto", "1"); } catch (_) {} location.reload(); } // rechargement fait par l'app : écran d'ouverture, pas la roue (index.html)
  function pret(premier) {
    if (!ecran) { if (premier) ferme(); else relance(); return; }
    progres(1, 1);
    ecran.querySelector("#pcTitre").textContent = premier ? "Ton Carnet est prêt" : "Mise à jour terminée";
    ecran.querySelector("#pcSous").textContent = "";
    ecran.querySelector("#pcChiffre").textContent = "100 %";
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = premier ? "Continuer" : "Ouvrir le Carnet";
    b.setAttribute("style", "margin-top:22px;padding:13px 34px;border:0;border-radius:99px;font:600 15px Archivo,system-ui,sans-serif;color:#0B0B0A;cursor:pointer;" +
      "background:linear-gradient(135deg,#F6F4EF 0%,#F6F4EF 20%,#E3B544 50%,#A27BFF 82%,#966EFA 100%);box-shadow:0 6px 22px rgba(162,123,255,.35);opacity:0;transform:translateY(6px);transition:opacity .3s,transform .3s");
    ecran.appendChild(b);
    setTimeout(function () { b.style.opacity = "1"; b.style.transform = "none"; }, 30);
    return new Promise(function (ok) {
      b.addEventListener("click", function () {
        b.disabled = true;
        if (premier) { ferme(); ok(); } else relance(); // nouvelle version : on redémarre dessus
      });
    });
  }
  function cache(nom) { return caches.open(nom); }
  // « Téléchargement complet » est noté dans le cache lui-même (22/12) : la note du localStorage se perdait
  // quand l'app était fermée juste après la mise à jour, et tout se retéléchargeait à l'ouverture suivante.
  var FINI = "/__complet";
  function complet(nom) { return cache(nom).then(function (c) { return c.match(FINI); }).then(function (r) { return !!r || lit(CLE_PRET) === nom; }); }

  // Le fichier gardé est-il le bon ? Signature ET taille réelle (Sami, 26/12 : version 1.0 affichée mais menu.js resté ancien, sans la lettre).
  // Pages .html : signature seulement, un antivirus peut y ajouter son script.
  function juste(b, f) { return /\.html$/.test(f[0]) || b.size === f[1]; }
  function bonFichier(r, f) {
    if (!r || r.headers.get("x-carnet-sig") !== f[1] + ":" + f[2]) return Promise.resolve(false);
    return r.clone().blob().then(function (b) { return juste(b, f); }).catch(function () { return false; });
  }
  // Une fois par version : les fichiers faux déjà gardés sont repris du serveur. Rend le nombre de fichiers réparés.
  function controle(m, nom) {
    if (lit("carnet-controle") === nom) return Promise.resolve(0);
    return cache(nom).then(function (c) {
      return m.fichiers.reduce(function (p, f) {
        return p.then(function (faux) { return c.match("/" + f[0]).then(function (r) { return bonFichier(r, f); }).then(function (ok) { if (!ok) faux.push(f); return faux; }); });
      }, Promise.resolve([])).then(function (faux) {
        if (!faux.length) return 0;
        return Promise.all(faux.map(function (f) { return c.delete("/" + f[0]); })).then(function () { return telecharge(faux, nom, null); }).then(function () { return faux.length; });
      });
    }).then(function (n) { ecrit("carnet-controle", nom); return n; });
  }
  function telecharge(liste, nom, ancienNom) {
    var total = 0, fait = 0;
    return Promise.all([cache(nom), ancienNom ? cache(ancienNom) : Promise.resolve(null)]).then(function (cs) {
      var neuf = cs[0], vieux = cs[1], i = 0;
      function un(f) {
        var cle = "/" + f[0], sig = f[1] + ":" + f[2];
        return Promise.resolve().then(function () {
          var essai = function (n) {
            // 21/12 : un fichier qui n'avance plus pendant 20 s est abandonné puis repris (avant, l'écran restait bloqué, à 92 % par exemple)
            var stop = window.AbortController ? new AbortController() : null, garde = null, recu = 0;
            function vivant() { clearTimeout(garde); if (stop) garde = setTimeout(function () { stop.abort(); }, 20000); }
            vivant();
            // adresse unique et « no-store » : une demande restée coincée dans la mémoire du navigateur ne peut plus faire attendre celle-ci (21/12)
            return fetch(cle + "?maj=" + f[2] + "-" + n + "-" + Date.now(), { cache: "no-store", credentials: "same-origin", signal: stop ? stop.signal : undefined }).then(function (res) {
              if (!res.ok) throw new Error(res.status);
              vivant();
              if (!res.body || !res.body.getReader) return res.blob().then(function (b) { return [res, b]; });
              var lecteur = res.body.getReader(), morceaux = [];
              return (function lis() {
                return lecteur.read().then(function (x) {
                  if (x.done) return [res, new Blob(morceaux, { type: res.headers.get("content-type") || "" })];
                  vivant(); morceaux.push(x.value);
                  var plus = Math.min(x.value.length, f[1] - recu); recu += plus; fait += plus; progres(fait, total); // la barre avance aussi pendant un gros fichier
                  return lis();
                });
              })();
            }).then(function (rb) {
              clearTimeout(garde);
              var res = rb[0], b = rb[1], vrai = juste(b, f);
              if (!vrai && n < 3) throw new Error("ancien fichier"); // reçu une autre version : on redemande
              return Promise.resolve().then(function () {
                var h = new Headers(res.headers); h.set("x-carnet-sig", vrai ? sig : ""); // toujours faux : gardé sans signature, donc repris à la prochaine mise à jour
               
                return neuf.put(cle, new Response(b, { status: 200, headers: h }));
              }).then(function () { return recu; });
            }).catch(function (x) { clearTimeout(garde); fait -= recu; recu = 0; if (n < 5) return new Promise(function (ok) { setTimeout(ok, 1500 * n); }).then(function () { return essai(n + 1); }); throw x; });
          };
          return essai(1);
        }).then(function (deja) { fait += f[1] - (typeof deja === "number" ? deja : 0); progres(fait, total); });
      }
      // Ce qui n'a pas changé est repris du téléphone ; la barre ne compte que ce qui se télécharge vraiment (Sami, 21/12)
      var manquants = [];
      return Promise.all(liste.map(function (f) {
        var cle = "/" + f[0];
        return neuf.match(cle).then(function (d) {
          return bonFichier(d, f).then(function (okd) { if (okd) return true; // déjà pris lors d'un essai interrompu (connexion lente, app fermée) : on reprend, on ne refait pas
          return (vieux ? vieux.match(cle) : Promise.resolve(null)).then(function (r) { return bonFichier(r, f).then(function (okr) { return okr ? neuf.put(cle, r).then(function () { return true; }) : false; }); }); });
        }).then(function (deja) {
          if (deja) return;
          manquants.push(f); total += f[1];
        });
      })).then(function () {
        function suivant() { if (i >= manquants.length) return Promise.resolve(); var f = manquants[i++]; return un(f).then(suivant); }
        progres(0, total);
        return Promise.all([suivant(), suivant(), suivant(), suivant()]); // 4 fichiers à la fois
      });
    });
  }

  // Réparation unique (09/12) : jusque-là, la mise à jour recopiait l'ancien fichier sous la nouvelle version.
  // On vide une fois tous les caches du Carnet : tout se retélécharge depuis le serveur.
  var CLE_REPARE = "carnet-reparation", repareIci = false;
  function repare() {
    if (lit(CLE_REPARE) === "0912") return Promise.resolve();
    return caches.keys().then(function (ks) {
      return Promise.all(ks.filter(function (k) { return k.indexOf("carnet-") === 0; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { try { localStorage.removeItem(CLE_PRET); } catch (_) {} ecrit(CLE_REPARE, "0912"); repareIci = true; }).catch(function () {});
  }

  var CLE_GRANDE = "carnet-grande", prete = false, enCours = null;
  function grande() { // numéro de la dernière grande mise à jour
    return fetch("/menu/grande.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (g) { return String(g.v || ""); }).catch(function () { return ""; });
  }
  // App déjà ouverte (geste de recharge, retour après une absence) : prend la nouvelle version en silence. Rend true si elle est prête, ou si c'est une grande (l'écran s'affichera au rechargement).
  function silence() {
    if (enCours) return enCours;
    enCours = fetch("/api/carnet/fichiers", { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (m) {
      if (!m || !m.version || !m.fichiers || !m.fichiers.length || !lit(CLE_PRET) || lit(CLE_PRET) === "carnet-" + m.version) return false;
      return grande().then(function (g) { return g && lit(CLE_GRANDE) && lit(CLE_GRANDE) !== g ? true : prends(m).then(function () { return prete = true; }); });
    }).catch(function () { return false; }).then(function (x) { enCours = null; return x; });
    return enCours;
  }
  function prends(m) { // l'ancienne version reste servie à la page ouverte ; sw.js l'efface au prochain chargement
    var nom = "carnet-" + m.version;
    return complet(nom).then(function (ok) {
      if (ok) return;
      return caches.keys().then(function (ks) {
        var autres = ks.filter(function (k) { return k.indexOf("carnet-") === 0 && k !== nom; });
        return telecharge(m.fichiers, nom, autres.indexOf(lit(CLE_PRET)) >= 0 ? lit(CLE_PRET) : autres[0] || null);
      }).then(function () { return cache(nom); }).then(function (c) { return c.put(FINI, new Response("1")); });
    });
  }
  window.__majCarnetML = silence;
  var cache0 = 0;
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { cache0 = Date.now(); return; }
    if (ecran || !cache0 || Date.now() - cache0 < 6e5) return; // au moins 10 min d'absence
    silence().then(function (x) { if (x && libre()) relance(); });
  });
  function libre() { // tableau de bord, sans fenêtre ouverte ni saisie : rien à perdre
    var a = document.getElementById("vueAccueil"), f = document.activeElement;
    if (document.hidden || !a || a.hidden || !a.getClientRects().length || (f && /^(INPUT|TEXTAREA)$/.test(f.tagName))) return false;
    for (var e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).position === "fixed") return false;
    return true;
  }

  function verifie() {
    prendsModele();
    return repare().then(function () { return fetch("/api/carnet/fichiers", { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (m) {
      if (!m || !m.version || !m.fichiers || !m.fichiers.length) return;
      var nom = "carnet-" + m.version;
      return caches.keys().then(function (ks) {
        var miens = ks.filter(function (k) { return k.indexOf("carnet-") === 0; });
        var autres = miens.filter(function (k) { return k !== nom; });
        return (miens.indexOf(nom) >= 0 ? complet(nom) : Promise.resolve(false)).then(function (ok) {
        if (ok) {
          ecrit(CLE_PRET, nom); ferme(); if (!lit(CLE_GRANDE)) grande().then(function (g) { if (g) ecrit(CLE_GRANDE, g); });
          setTimeout(function () { controle(m, nom).then(function (n) { if (n && libre()) relance(); }).catch(function () {}); }, 3000);
          return Promise.all(autres.map(function (k) { return caches.delete(k); }));
        }
        // l'ancienne version la plus sûre pour reprendre les fichiers inchangés (chacun est vérifié par sa signature)
        var ancien = autres.indexOf(lit(CLE_PRET)) >= 0 ? lit(CLE_PRET) : autres[autres.length - 1] || null;
        var premier = !ancien;
        return grande().then(function (g) {
        if (!premier && !(g && lit(CLE_GRANDE) && lit(CLE_GRANDE) !== g)) { // petite mise à jour : l'app s'ouvre tout de suite
          if (g) ecrit(CLE_GRANDE, g);
          ferme(); return prends(m).then(function () { prete = true; });
        }
        montre(premier ? "Téléchargement des données" : "Mise à jour du Carnet");
        // (Sami, 10/12 : aucune phrase d'explication sur cet écran)
        return telecharge(m.fichiers, nom, ancien).then(function () { return cache(nom); }).then(function (c) { return c.put(FINI, new Response("1")); }).then(function () {
          ecrit(CLE_PRET, nom); if (g) ecrit(CLE_GRANDE, g);
          return Promise.all(autres.map(function (k) { return caches.delete(k); }));
        }).then(function () {
          // Fin : bouton pour passer à la suite (Sami, 08/12 : « un bouton fini où tu dois appuyer pour passer à la suite »)
          return pret(premier && !repareIci); // après la réparation : redémarrage sur les fichiers neufs
        });
        });
        });
      });
    }); }).catch(function () {
      // pas de réseau ou téléchargement raté : l'app continue avec ce qu'elle a, on réessaiera à la prochaine ouverture
      ferme();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", verifie); else verifie();
})();
