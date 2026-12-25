/* Mises à jour annoncées dans l'app (Sami, 25/12/2026).
   1) App ouverte et nouvelle version en ligne : bandeau « Mettre à jour » en haut du tableau de bord. Rien ne se recharge tout seul.
   2) Mise à jour installée : bandeau « Découvre les nouveautés », une fois ; la notification reste dans la lettre (notifs/notifs.js, clé n:).
   À chaque version qui apporte quelque chose : ajouter une entrée EN HAUT de LISTE, textes finalisés par Sami. Une simple correction n'annonce rien.
   Ne jamais retirer ni renommer une entrée : les notifications gardées la relisent. Même texte pour tous ; dire « pour les frères » quand c'est le cas. */
(function () {
  var LISTE = [
    { id: "2026-12-25", points: [
      ["Ton parcours.", "Ta photo (pour les frères) et ton poids du début, à côté de ceux de maintenant. Et tes 3 meilleures performances."],
      ["Tes notifications.", "Touche la lettre en haut à droite : tes invitations, tes pactes et tes hauts faits sont là."],
      ["Recharger l'app.", "Sur le tableau de bord, tire l'écran vers le bas."]
    ] }
  ];
  var CLE_PRET = "carnet-pret", CLE_VU = "carnet-nouveautes", MIN = 6e4;
  var ici = null, neuve = null, ecartee = null, dernier = Date.now(), cours = false, barre = null, attente = null, fen = null;
  function lit(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }
  function ecrit(k, v) { try { localStorage.setItem(k, v); } catch (_) {} }

  var st = document.createElement("style");
  st.textContent =
    '.nmBar{position:fixed;z-index:8400;left:12px;right:12px;top:calc(10px + env(safe-area-inset-top,0px));max-width:480px;margin:0 auto;box-sizing:border-box;display:flex;align-items:center;gap:10px;padding:12px 8px 12px 14px;border-radius:16px;' +
    'background:var(--surface);color:var(--ink);border:1px solid var(--rule);box-shadow:0 10px 34px rgba(0,0,0,.4);transform:translateY(calc(-100% - 40px));transition:transform .4s cubic-bezier(.2,.8,.2,1)}.nmBar.on{transform:none}' +
    '.nmBar p{flex:1;min-width:0;margin:0;font-size:14px;line-height:1.35;font-weight:600}' +
    '.nmBar .go{flex:none;font:inherit;font-size:13px;font-weight:700;padding:11px 15px;border:0;border-radius:99px;color:#0B0B0A;cursor:pointer;background:linear-gradient(135deg,#F6F4EF 0%,#F6F4EF 20%,#E3B544 50%,#A27BFF 82%,#966EFA 100%)}' +
    '.nmBar .x{flex:none;width:36px;height:40px;border:0;background:none;color:var(--muted);font-size:20px;line-height:1;cursor:pointer;padding:0}' +
    '.nmVoile{position:fixed;inset:0;z-index:8700;display:grid;place-items:center;padding:20px;box-sizing:border-box;background:rgba(0,0,0,.6);opacity:0;transition:opacity .25s}.nmVoile.on{opacity:1}' +
    '.nmFen{width:min(420px,100%);max-height:84vh;overflow-y:auto;box-sizing:border-box;padding:20px;border:2px solid transparent;border-radius:18px;color:var(--ink);background:linear-gradient(var(--surface),var(--surface)) padding-box,var(--tex,var(--rule)) border-box}' +
    '.nmFen header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px}.nmFen h2{margin:0;font-family:var(--display);font-weight:400;font-size:30px;line-height:1.05;letter-spacing:.03em}' +
    '.nmFen .pt{padding:14px 0;border-top:1px solid var(--rule)}.nmFen .pt:first-of-type{border-top:0}.nmFen .pt b{display:block;font-size:16px;margin-bottom:3px}.nmFen .pt span{font-size:14.5px;line-height:1.5;color:var(--muted)}' +
    '@media(prefers-reduced-motion:reduce){.nmBar,.nmVoile{transition:none}}';
  document.head.appendChild(st);

  // Seulement sur le tableau de bord, sans fenêtre ouverte ni saisie en cours : rien à perdre si l'app recharge
  function libre() {
    var a = document.getElementById("vueAccueil"), f = document.activeElement;
    if (document.hidden || window.__carnetPrecharge || !a || a.hidden || !a.getClientRects().length || (f && /^(INPUT|TEXTAREA)$/.test(f.tagName))) return false;
    for (var e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).position === "fixed") return false;
    return true;
  }
  function range() { if (!barre) return; var b = barre; barre = null; b.classList.remove("on"); setTimeout(function () { b.remove(); }, 400); }
  function bandeau(genre, texte, bouton, va, ferme) {
    if (barre) barre.remove();
    var b = barre = document.createElement("div"); b.className = "nmBar"; b.dataset.genre = genre; b.setAttribute("role", "status");
    b.innerHTML = '<p></p><button type="button" class="go"></button><button type="button" class="x" aria-label="Fermer">×</button>';
    b.querySelector("p").textContent = texte; b.querySelector(".go").textContent = bouton;
    b.querySelector(".go").onclick = function () { range(); va(); };
    b.querySelector(".x").onclick = function () { range(); if (ferme) ferme(); };
    document.body.appendChild(b); b.getBoundingClientRect(); b.classList.add("on");
  }

  // Nouvelle version en ligne ? Au retour sur l'app (1 min d'écart au moins), puis toutes les 10 min.
  function cherche(ecart) {
    if (cours || neuve || !ici || document.hidden || Date.now() - dernier < ecart) return;
    cours = true; dernier = Date.now();
    fetch("/api/carnet/fichiers", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
      cours = false; if (m && m.version && "carnet-" + m.version !== ici && "carnet-" + m.version !== ecartee) neuve = "carnet-" + m.version;
    }).catch(function () { cours = false; });
  }
  function tour() {
    if (!ici) ici = lit(CLE_PRET); // version sur laquelle cette page a démarré
    cherche(10 * MIN);
    if (!libre()) { if (barre) range(); return; }
    if (barre || fen) return;
    if (neuve) return bandeau("maj", "Une nouvelle version du Carnet est prête.", "Mettre à jour", function () { location.reload(); }, function () { ecartee = neuve; neuve = null; });
    if (attente) {
      var n = attente, clos = function () { attente = null; ecrit(CLE_VU, n.id); };
      bandeau("nouv", "Mise à jour installée. Découvre les nouveautés.", "Voir", function () { clos(); n.lue(); ouvrir(n.id); }, clos);
    }
  }
  setInterval(tour, 1500);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) cherche(MIN); });

  function ouvrir(id) {
    var v = LISTE.filter(function (x) { return x.id === id; })[0]; if (!v || fen) return;
    fen = document.createElement("div"); fen.className = "nmVoile";
    fen.innerHTML = '<div class="nmFen" role="dialog" aria-label="Les nouveautés"><header><h2>Les nouveautés</h2><button type="button" class="mcX" aria-label="Fermer">×</button></header></div>';
    v.points.forEach(function (p) {
      var d = document.createElement("div"); d.className = "pt"; d.innerHTML = "<b></b><span></span>";
      d.firstChild.textContent = p[0]; d.lastChild.textContent = p[1]; fen.firstChild.appendChild(d);
    });
    fen.onclick = function (ev) { if (ev.target === fen || ev.target.closest(".mcX")) fermer(); };
    document.addEventListener("keydown", echap); document.body.appendChild(fen); fen.getBoundingClientRect(); fen.classList.add("on");
  }
  function echap(ev) { if (ev.key === "Escape") fermer(); }
  function fermer() { if (!fen) return; var f = fen; fen = null; document.removeEventListener("keydown", echap); f.classList.remove("on"); setTimeout(function () { f.remove(); }, 260); }

  window.__nouveautesML = {
    ids: LISTE.map(function (x) { return x.id; }), ouvrir: ouvrir,
    // appelé par notifs.js : la plus récente non lue (ou rien) ; le bandeau ne sort qu'une fois par appareil
    annonce: function (id, lue) { attente = id && lit(CLE_VU) !== id ? { id: id, lue: lue } : null; if (!attente && barre && barre.dataset.genre === "nouv") range(); }
  };
})();
