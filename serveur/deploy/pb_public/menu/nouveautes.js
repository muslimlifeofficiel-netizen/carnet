/* Nouveautés (Sami, 25/12/2026) : une partie de la lettre (notifs/notifs.js, clé n:) dit ce que chaque mise à jour apporte.
   Aucun bandeau, aucune annonce ailleurs (Sami : « laisse le bandeau, c'est pas une bonne idée ») ; la mise à jour se fait seule à l'ouverture (precharge.js).
   À chaque version qui apporte quelque chose : ajouter une entrée EN HAUT de LISTE, textes finalisés par Sami. Une simple correction n'annonce rien.
   Ne jamais retirer ni renommer une entrée. Même texte pour tous ; dire « pour les frères » quand c'est le cas. */
(function () {
  var LISTE = [
    { id: "2026-12-25", points: [
      ["Ton parcours.", "Ta photo (pour les frères) et ton poids du début, à côté de ceux de maintenant. Et tes 3 meilleures performances."],
      ["Tes notifications.", "Touche la lettre en haut à droite : tes invitations, tes pactes et tes hauts faits sont là."],
      ["Recharger l'app.", "Sur le tableau de bord, tire l'écran vers le bas."]
    ] }
  ];
  var fen = null, st = document.createElement("style");
  st.textContent =
    '.nmVoile{position:fixed;inset:0;z-index:8700;display:grid;place-items:center;padding:20px;box-sizing:border-box;background:rgba(0,0,0,.6);opacity:0;transition:opacity .25s}.nmVoile.on{opacity:1}' +
    '.nmFen{width:min(420px,100%);max-height:84vh;overflow-y:auto;box-sizing:border-box;padding:20px;border:2px solid transparent;border-radius:18px;color:var(--ink);background:linear-gradient(var(--surface),var(--surface)) padding-box,var(--tex,var(--rule)) border-box}' +
    '.nmFen header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px}.nmFen h2{margin:0;font-family:var(--display);font-weight:400;font-size:30px;line-height:1.05;letter-spacing:.03em}' +
    '.nmFen .pt{padding:14px 0;border-top:1px solid var(--rule)}.nmFen h3 + .pt{border-top:0}.nmFen .pt b{display:block;font-size:16px;margin-bottom:3px}.nmFen .pt span{font-size:14.5px;line-height:1.5;color:var(--muted)}' +
    '.nmFen h3{margin:18px 0 0;font-size:13px;font-weight:600;color:var(--sante)}.nmFen h3:first-of-type{margin-top:4px}' +
    '@media(prefers-reduced-motion:reduce){.nmVoile{transition:none}}';
  document.head.appendChild(st);

  function ouvrir(ids) { // toutes les mises à jour reçues par l'élève, la plus récente en haut
    if (fen) return;
    fen = document.createElement("div"); fen.className = "nmVoile";
    fen.innerHTML = '<div class="nmFen" role="dialog" aria-label="Les nouveautés"><header><h2>Les nouveautés</h2><button type="button" class="mcX" aria-label="Fermer">×</button></header></div>';
    LISTE.forEach(function (v) {
      if (ids.indexOf(v.id) < 0) return;
      var h = document.createElement("h3"); h.textContent = new Date(v.id + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }); fen.firstChild.appendChild(h);
      v.points.forEach(function (p) {
        var d = document.createElement("div"); d.className = "pt"; d.innerHTML = "<b></b><span></span>";
        d.firstChild.textContent = p[0]; d.lastChild.textContent = p[1]; fen.firstChild.appendChild(d);
      });
    });
    fen.onclick = function (ev) { if (ev.target === fen || ev.target.closest(".mcX")) fermer(); };
    document.addEventListener("keydown", echap); document.body.appendChild(fen); fen.getBoundingClientRect(); fen.classList.add("on");
  }
  function echap(ev) { if (ev.key === "Escape") fermer(); }
  function fermer() { if (!fen) return; var f = fen; fen = null; document.removeEventListener("keydown", echap); f.classList.remove("on"); setTimeout(function () { f.remove(); }, 260); }

  window.__nouveautesML = { ids: LISTE.map(function (x) { return x.id; }), ouvrir: ouvrir };
})();
