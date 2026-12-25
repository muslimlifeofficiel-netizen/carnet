/* Notifications (Sami, 24/12/2026) : une lettre en haut à droite, sur la barre du menu (jamais de cloche),
   pastille rouge = nombre de non lues, liste qui s'ouvre à droite. Pas de messagerie.
   Les nouveautés se déduisent des données déjà là (clans, pactes, hauts faits), puis chaque notification est gardée
   pour toujours (Sami) dans data/users/<id>/notifs : {type:"notifs", vus:{clé:{le, lu, q:qui, x:quoi, n:points}}}.
   Clés : c: et p: invitations (partent une fois répondues), a: arrivée dans le clan, t: pacte tenu, k: craqué par un autre,
   m: craqué par moi, v: haut fait validé, r: refusé, n: nouveautés d'une mise à jour (menu/nouveautes.js ; c = 1 : cachée, sortie avant l'arrivée de l'élève). Lue = touchée, ou « Tout marquer comme lu ». */
(function () {
  var JOUR = 864e5, vus = null, db = null, uid = null, liste = [], voile = null, pan = null, occupe = false;
  var INVIT = /^[cp]:/;
  var LETTRE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2.8" y="5" width="18.4" height="14" rx="2.2"/><path d="m3.6 6.6 8.4 6.6 8.4-6.6"/></svg>';
  var css = document.createElement("style");
  css.textContent =
    '.nvBtn{position:relative;margin-left:auto;width:44px;height:44px;border:0;background:none;color:var(--ink);display:grid;place-items:center;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent}.nvBtn svg{width:26px;height:26px}' +
    '.nvBtn i{position:absolute;top:-1px;right:-3px;min-width:17px;height:17px;box-sizing:border-box;padding:0 5px;border-radius:99px;background:#D92D20;color:#fff;font:700 10.5px/17px Archivo,sans-serif;text-align:center;font-style:normal;box-shadow:0 0 0 2px var(--paper)}.nvBtn i[hidden]{display:none}' +
    '.mcPan.nvPan{left:auto;right:0;transform:translateX(100%);box-shadow:-12px 0 40px rgba(0,0,0,.3)}.mcPan.nvPan.on{transform:none}' +
    '.mcCarte.nvL{padding:0 14px}.nvR{display:flex;gap:12px;align-items:flex-start;padding:14px 0;border-top:1px solid var(--rule)}.nvR:first-child{border-top:0}' +
    '.nvR .p{width:8px;height:8px;border-radius:50%;background:#D92D20;margin-top:7px;flex:none}.nvR.nvLu .p{background:transparent}' +
    '.nvR .t{flex:1;min-width:0;font-size:14.5px;line-height:1.4;overflow-wrap:anywhere}.nvR.nvLu .t{color:var(--muted)}.nvR.nvLu b{color:var(--ink);font-weight:600}.nvR small{display:block;font-size:12px;color:var(--muted);margin-top:3px}' +
    '.nvR button{font:inherit;font-size:13px;font-weight:700;padding:9px 15px;border-radius:99px;border:0;background:var(--ink);color:var(--paper);align-self:center;cursor:pointer;flex:none}' +
    '.mcPan.nvPan{display:flex;flex-direction:column}.nvC{flex:1 0 auto}.nvBas{position:sticky;bottom:0;padding:10px 0 2px;background:var(--paper)}.nvBas[hidden]{display:none}.nvBas .mcB{margin:0}' +
    '.nvNouv{border:2px solid transparent;background:linear-gradient(var(--surface),var(--surface)) padding-box,var(--tex,var(--rule)) border-box}.nvNouv h3{margin:12px 0 -4px;font-family:var(--display);font-weight:400;font-size:20px;letter-spacing:.03em}.nvNouv .nvR{border-top:0}' +
    '.nvVide{text-align:center;color:var(--muted);font-size:14.5px;margin:28px 0}';
  document.head.appendChild(css);

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0"); }
  function pts(n) { return (n < 0 ? "\u2212" : "+") + fmt(Math.abs(n)) + "\u00a0points"; }
  function defi(t) { return "«\u00a0" + esc(t) + "\u00a0»"; }
  function quand(iso) {
    var d = new Date(iso), n = new Date(), s = Math.max(0, n - d), min = Math.floor(s / 6e4);
    var j = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / JOUR), t;
    if (min < 1) return "À l'instant";
    if (min < 60) return "Il y a # min".replace("#", min);
    if (j <= 0) return "Il y a # h".replace("#", Math.floor(min / 60));
    if (j === 1) return "Hier";
    t = d.toLocaleDateString("fr-FR", j < 7 ? { weekday: "long" } : { day: "numeric", month: "long" });
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  // Ce qu'il y a à dire en ce moment : {cle, le (date connue) ou jour (AAAA-MM-JJ), q, x, n}
  function releve() {
    var L = [], C = window.__notifsClansML && window.__notifsClansML(), P = window.__notifsPactesML && window.__notifsPactesML(), H = window.__hautsFaitsML && window.__hautsFaitsML();
    if (!C || !P || !H) return null; // tout doit être lu avant de juger ce qui est nouveau
    C.invit.concat(P.invit).forEach(function (i) { L.push({ cle: i.cle, q: i.de, x: i.quoi }); });
    C.arrivees.forEach(function (i) { L.push({ cle: "a:" + i.clan + ":" + i.id + ":" + i.le, le: i.le, q: i.pseudo }); });
    P.finis.forEach(function (i) { L.push({ cle: (i.reussi ? "t:" : i.moi ? "m:" : "k:") + i.id, jour: i.jour, q: i.de, x: i.titre, n: i.reussi ? i.points : -i.points }); });
    Object.keys(H).forEach(function (k) {
      var h = H[k]; if (!h.valide && !h.refuse) return;
      L.push({ cle: (h.valide ? "v:" : "r:") + k, le: h.le || h.maj, x: h.nom, n: h.valide ? { 1: 1000, 2: 10000, 3: 100000 }[h.niveau] || 1000 : 0 });
    });
    ((window.__nouveautesML || {}).ids || []).forEach(function (id) { L.push({ cle: "n:" + id }); });
    return { L: L, H: H };
  }
  function phrase(k, v) {
    var t = k.charAt(0), soeur = /^s/i.test(String((window.__profilML || {}).genre || "")), qui = "<b>" + esc(v.q || (soeur ? "Une sœur" : "Un frère")) + "</b> ";
    if (INVIT.test(k)) return qui + "t'invite dans" + " " + esc(v.x).replace(/« /g, "«\u00a0").replace(/ »/g, "\u00a0»");
    if (t === "a") return qui + "a rejoint ton clan";
    if (t === "t") return "<b>Pacte tenu</b>\u00a0: " + defi(v.x) + ". " + pts(v.n);
    if (t === "k") return qui + "a craqué\u00a0: " + defi(v.x) + ". " + pts(v.n);
    if (t === "m") return "<b>Tu as craqué</b>\u00a0: " + defi(v.x) + ". " + pts(v.n);
    if (t === "n") return "<b>Mise à jour installée</b>. Découvre les nouveautés.";
    if (t === "v") return "<b>Haut fait validé</b>\u00a0: " + esc(v.x) + ". " + pts(v.n);
    return "<b>Haut fait refusé</b>\u00a0: " + esc(v.x);
  }

  function maj() {
    if (!vus) return;
    var r = releve(); if (!r) return;
    var premier = !vus.pret, neuf = premier && nouveau(), ch = {}, ici = {}, now = Date.now();
    r.L.forEach(function (x) {
      ici[x.cle] = 1; if (vus.vus[x.cle]) return;
      var midi = x.jour + "T12:00:00", le = x.le || (x.jour && (premier || now - new Date(midi) > 7 * JOUR) ? new Date(midi).toISOString() : new Date().toISOString());
      // première ouverture : ce qui date d'avant n'est pas annoncé comme nouveau, sauf une invitation en attente
      var v = vus.vus[x.cle] = { le: le, lu: premier && !INVIT.test(x.cle) && (neuf || x.cle.charAt(0) !== "n") }; ch[x.cle] = v;
      if (x.q) v.q = x.q; if (x.x) v.x = x.x; if (x.n) v.n = x.n;
      if (neuf && x.cle.charAt(0) === "n") v.c = 1;
    });
    vus.pret = true;
    Object.keys(vus.vus).forEach(function (k) { // seules partent : une invitation répondue, et une décision que le coach a annulée ou changée
      var h = /^[vr]:/.test(k) && r.H[k.slice(2)];
      if (!ici[k] && (INVIT.test(k) || h)) { delete vus.vus[k]; ch[k] = null; }
    });
    liste = Object.keys(vus.vus).filter(function (k) { return !vus.vus[k].c; }).map(function (k) { return { cle: k, v: vus.vus[k] }; }).sort(function (a, b) { return new Date(b.v.le) - new Date(a.v.le); });
    if (premier || Object.keys(ch).length) garde(ch);
    pastille();
    if (pan) rend();
  }
  // Élève qui vient d'arriver (aucun jour avant aujourd'hui, aucun bilan) : les mises à jour passées ne le concernent pas
  function nouveau() {
    var e = window.__etatML() || {}, d = new Date(), auj = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
    return !Object.keys(e.bilans || {}).length && !Object.keys(e.jours || {}).some(function (k) { return k < auj; });
  }
  // N'écrit que ce qui a changé, fusionné avec le serveur : deux appareils ouverts ne s'effacent rien. null = retirer.
  var file = Promise.resolve();
  function garde(ch) {
    if (!db || !uid) return;
    file = file.then(function () {
      var d = db.collection("data/users/" + uid).doc("notifs"), base = { type: "notifs", pret: true, vus: ch, maj: new Date().toISOString() };
      return d.get().then(function (s) {
        if (s && s.exists) return d.update(base);
        Object.keys(ch).forEach(function (k) { if (!ch[k]) delete ch[k]; }); return d.set(base);
      });
    }).catch(function () {});
  }
  function pastille() {
    var n = liste.filter(function (x) { return !x.v.lu; }).length;
    [].forEach.call(document.querySelectorAll(".nvBtn"), function (b) { var i = b.querySelector("i"); i.hidden = !n; i.textContent = n > 9 ? "9+" : n; });
  }

  function estNouv(x) { return x.cle.charAt(0) === "n"; }
  function ligne(x, lu) {
    return '<div class="nvR' + (lu ? " nvLu" : "") + '" data-k="' + esc(x.cle) + '"><span class="p"></span><span class="t">' + phrase(x.cle, x.v) + '<small>' + quand(x.v.le) + '</small></span>' + (/^[cpn]:/.test(x.cle) ? '<button type="button" data-voir="' + x.cle.charAt(0) + '">Voir</button>' : "") + '</div>';
  }
  function rend() {
    var reste = liste.some(function (x) { return !x.v.lu; }), c = pan.querySelector(".nvC");
    var sig = liste.map(function (x) { return x.cle + (x.v.lu ? 1 : 0) + quand(x.v.le); }).join("|");
    if (c.dataset.sig === sig && c.firstChild) return; c.dataset.sig = sig;
    // Nouveautés : une partie à elles, en haut, sur une seule ligne ; « Voir » ouvre toutes les mises à jour
    var nv = liste.filter(estNouv), autres = liste.filter(function (x) { return !estNouv(x); }), lu = !nv.some(function (x) { return !x.v.lu; });
    c.innerHTML = (nv.length ? '<div class="mcCarte nvL nvNouv"><h3>Nouveautés</h3>' + ligne(nv[0], lu) + '</div>' : "") +
      (autres.length ? '<div class="mcCarte nvL">' + autres.map(function (x) { return ligne(x, x.v.lu); }).join("") + '</div>' : nv.length ? "" : '<p class="nvVide">Aucune notification.</p>');
    pan.querySelector(".nvBas").hidden = !reste;
  }
  function marque(cle) { // sans clé : toutes
    var ch = {}; liste.forEach(function (x) { if (!x.v.lu && (!cle || x.cle === cle || (cle.charAt(0) === "n" && estNouv(x)))) { x.v.lu = true; ch[x.cle] = { lu: true }; } });
    if (Object.keys(ch).length) { garde(ch); pastille(); if (pan) rend(); }
  }
  function ouvrir() {
    if (pan) return;
    voile = document.createElement("div"); voile.className = "mcVoile";
    pan = document.createElement("aside"); pan.className = "mcPan nvPan"; pan.setAttribute("role", "dialog"); pan.setAttribute("aria-label", "Notifications");
    pan.innerHTML = '<div class="mcHaut"><h2>Notifications</h2><button type="button" class="mcX" aria-label="Fermer">×</button></div><div class="nvC"></div><div class="nvBas" hidden><button type="button" class="mcB">Tout marquer comme lu</button></div>';
    document.body.appendChild(voile); document.body.appendChild(pan);
    rend();
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (voile) { voile.classList.add("on"); pan.classList.add("on"); } }); });
    voile.onclick = fermer; pan.querySelector(".mcX").onclick = fermer;
    pan.addEventListener("click", function (ev) { 
      if (ev.target.closest(".nvBas button")) return marque();
      var b = ev.target.closest("[data-voir]"), l = ev.target.closest(".nvR"); if (l) marque(l.dataset.k);
      if (b) { fermer(); if (b.dataset.voir === "n") window.__nouveautesML.ouvrir(liste.filter(estNouv).map(function (x) { return x.cle.slice(2); })); else voir(b.dataset.voir); }
    });
    document.addEventListener("keydown", echap);
  }
  function echap(ev) { if (ev.key === "Escape") fermer(); }
  function fermer() {
    if (!pan) return; var v = voile, p = pan; voile = pan = null; document.removeEventListener("keydown", echap);
    v.classList.remove("on"); p.classList.remove("on"); setTimeout(function () { v.remove(); p.remove(); }, 320);
  }
  function voir(t) {
    if (t === "c") { if (window.__ouvrirClassementML) window.__ouvrirClassementML("clans"); return; }
    [].forEach.call(document.querySelectorAll(".clVue .retour, .kcVue .retour"), function (b) { b.click(); });
    var j = document.createElement("span"); j.dataset.va = "jour"; j.hidden = true; document.body.appendChild(j); j.click(); j.remove();
    setTimeout(function () { var z = document.getElementById("pactesJour"); if (z) z.scrollIntoView({ behavior: "smooth", block: "center" }); }, 300);
  }

  // Le bouton, posé par menu.js sur chaque barre
  window.__notifsML = { bouton: function () {
    var b = document.createElement("button"); b.type = "button"; b.className = "nvBtn"; b.setAttribute("aria-label", "Notifications");
    b.innerHTML = LETTRE + "<i hidden></i>"; b.onclick = ouvrir; setTimeout(pastille, 0); return b;
  } };

  function lire() { // relit ce qui a été lu sur un autre appareil
    if (occupe || !db || !uid) return; occupe = true;
    db.collection("data/users/" + uid).doc("notifs").get().then(function (s) {
      var d = s && s.exists ? s.data() || {} : {}, a = vus ? vus.vus : {}, b = Object.assign({}, d.vus);
      Object.keys(b).forEach(function (k) { b[k] = Object.assign({}, b[k], { lu: !!(b[k].lu || (a[k] && a[k].lu)) }); });
      Object.keys(a).forEach(function (k) { if (!b[k]) b[k] = a[k]; });
      vus = { pret: !!d.pret || !!(vus && vus.pret), vus: b }; occupe = false; maj();
    }).catch(function () { occupe = false; });
  }
  var n = 0; (function attend() {
    var e = window.__etatML && window.__etatML();
    if (!e || !e.userId || !window.claude || !claude.use) { if (n++ < 600) setTimeout(attend, 500); return; }
    uid = e.userId;
    claude.use("db").then(function (d) { db = d; if (!db) return; lire(); setInterval(function () { if (document.hidden) return; if (vus) maj(); else lire(); }, 3000); }).catch(function () {});
    document.addEventListener("visibilitychange", function () { if (!document.hidden) lire(); });
  })();
})();
