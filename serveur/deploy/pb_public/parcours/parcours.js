/* Parcours (Sami, 25/12/2026) : en haut de la page, d'où l'élève est parti et où il en est.
   1) Avant / après : la photo de face seulement (les autres poses sont dans les bilans), premier et dernier bilan ; poids du début et de maintenant.
      Écart de poids sans vert ni rouge : certains sont là pour prendre du muscle. Sœurs : jamais de photo.
   2) Performances : les trois plus gros progrès en proportion, première séance → meilleure séance, avec la courbe. Calcul dans sport/sport.js (__sportPerfML).
   Écarté par Sami : les 4 poses, premier et dernier « Mon bilan », dates clés, graisse et muscle (« ça ferait trop »). */
(function () {
  var vue = document.getElementById("vueCal"), sig = "";
  if (!vue) return;
  var haut = document.createElement("div"); haut.id = "pcHaut"; vue.querySelector(".barrehaut").after(haut);
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function kg(p) { return p.toFixed(1).replace(".", ",") + "\u00a0kg"; }
  function date(c) { return new Date(c + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }); }
  // la durée exacte : en jours jusqu'à un mois, puis en mois entiers du calendrier, puis en années (Sami)
  function temps(a, b) {
    var x = new Date(a + "T12:00:00"), y = new Date(b + "T12:00:00"), j = Math.round((y - x) / 864e5);
    var m = (y.getFullYear() - x.getFullYear()) * 12 + y.getMonth() - x.getMonth() - (y.getDate() < x.getDate() ? 1 : 0), n = Math.floor(m / 12), r = m % 12;
    if (m < 1) return (j > 1 ? "en # jours" : "en # jour").replace("#", j);
    if (m === 1) return "en 1 mois";
    if (m < 12) return "en # mois".replace("#", m);
    return (n > 1 ? "en # ans" : "en # an").replace("#", n) + (r ? (r > 1 ? " et # mois" : " et 1 mois").replace("#", r) : "");
  }
  function corps(E) {
    var bilans = E.bilans || {}, cles = Object.keys(bilans).sort(), soeur = /^s/i.test(String((window.__profilML || {}).genre || ""));
    var ph = soeur ? [] : cles.filter(function (c) { return (bilans[c].photos || [])[0]; }); // 0 = la face
    var vus = {}, P = [];
    cles.forEach(function (c) { if (typeof bilans[c].poids === "number") { vus[c] = 1; P.push({ c: c, p: bilans[c].poids }); } });
    (window.__corpsPoidsML || []).forEach(function (x) { if (!vus[x.cle] && typeof x.p === "number") P.push({ c: x.cle, p: x.p }); });
    P.sort(function (a, b) { return a.c < b.c ? -1 : 1; });
    if (!ph.length && !P.length) return '<div class="vide">Ton premier bilan apparaîtra ici.</div>';
    var h = "";
    if (ph.length) {
      var a = ph[0], z = ph[ph.length - 1], seul = a === z;
      var img = function (c) { return '<img src="/_blob/' + esc(bilans[c].photos[0]) + '" alt="Face" loading="lazy">'; };
      h += '<div class="pcPaire"><figure>' + img(a) + '<figcaption>' + (seul ? "Ton point de départ" : "Au début") + '<small>' + date(a) + '</small></figcaption></figure>' +
        '<figure class="z">' + (seul ? '<span class="pcRien">Ton prochain bilan</span><figcaption>Maintenant</figcaption>' : img(z) + '<figcaption>Maintenant<small>' + date(z) + '</small></figcaption>') + '</figure></div>';
    }
    if (P.length) {
      var d = P[0], f = P[P.length - 1], e = Math.round((f.p - d.p) * 10) / 10;
      h += '<div class="pcPoids"><div><span>' + (P.length > 1 ? "Au début" : "Ton point de départ") + '</span><b>' + kg(d.p) + '</b></div>' +
        (P.length > 1 ? '<i aria-hidden="true">→</i><div><span>Maintenant</span><b>' + kg(f.p) + '</b></div><p>' + (e === 0 ? "=" : (e > 0 ? "+" : "−") + kg(Math.abs(e))) + " " + temps(d.c, f.c) + '</p>' : "") + '</div>';
    }
    return h;
  }
  // Courbe de toutes les séances jusqu'à la meilleure : trait et fond en SVG étiré, points posés par-dessus pour rester ronds
  function courbe(x) {
    var mn = Math.min.apply(null, x.pts), n = x.pts.length - 1;
    var P = x.pts.map(function (v, i) { return [i / n * 100, 100 - (v - mn) / (x.z - mn) * 100]; });
    var f = function (v) { return v.toFixed(1); }, borne = function (v) { return Math.max(0, Math.min(100, v)); };
    var d = "M" + f(P[0][0]) + " " + f(P[0][1]); // Catmull-Rom : la courbe suit la pente des séances voisines
    for (var i = 0; i < n; i++) { var a = P[i - 1] || P[i], b = P[i], c = P[i + 1], e = P[i + 2] || c;
      d += "C" + f(b[0] + (c[0] - a[0]) / 6) + " " + f(borne(b[1] + (c[1] - a[1]) / 6)) + " " + f(c[0] - (e[0] - b[0]) / 6) + " " + f(borne(c[1] - (e[1] - b[1]) / 6)) + " " + f(c[0]) + " " + f(c[1]); }
    return '<div class="pcCb" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="f" d="M-15 ' + f(P[0][1]) + "L" + d.slice(1) + "L115 " + f(P[n][1]) + 'V140H-15Z"/><path class="l" d="' + d + '"/></svg>' +
      '<i style="left:0;top:' + P[0][1].toFixed(1) + '%"></i><i class="t" style="left:100%;top:' + P[n][1].toFixed(1) + '%"></i></div>';
  }
  function perf() {
    var L = window.__sportPerfML && window.__sportPerfML(); if (!L) return "";
    return '<section class="carte pcCarte"><h2>Performances</h2>' + (L.length ? '<p class="pcQuoi">' + (L.length > 2 ? "Tes 3 meilleures performances : les exercices où tu as le plus progressé depuis ta première séance." : "Tes meilleures performances : les exercices où tu as le plus progressé depuis ta première séance.") + '</p>' + L.slice(0, 3).map(function (x) {
      return '<div class="pcPf"><small class="g">' + (x.g === "force" ? "Force" : "Endurance") + '</small><div class="h"><b>' + esc(x.nom) + '</b><span>+' + esc(x.gain) + '</span><button type="button" class="pcX" data-n="' + esc(x.nom) + '" aria-label="Retirer">✕</button></div>' +
        '<div class="v"><strong>' + esc(x.top) + '</strong><small>' + "# au début".replace("#", esc(x.debut)) + '</small></div>' + courbe(x) + '</div>';
    }).join("") : '<div class="vide">Tes progrès apparaîtront ici à partir de deux séances.</div>') + '</section>';
  }
  function rend() {
    var E = window.__etatML && window.__etatML(); if (vue.hidden || !E || !E.userId) return;
    var h = '<section class="carte pcCarte"><h2>Avant / après</h2>' + corps(E) + '</section>' + perf();
    if (h === sig) return; sig = h; haut.innerHTML = h;
  }
  var arme = "", armeT = 0; // ✕ : deux touches, comme partout dans l'app (Sami, 26/12)
  haut.addEventListener("click", function (e) {
    var b = e.target.closest(".pcX"); if (!b || !window.__sportCacherML) return;
    if (arme === b.dataset.n && Date.now() - armeT < 4000) { arme = ""; window.__sportCacherML(b.dataset.n); rend(); return; }
    arme = b.dataset.n; armeT = Date.now(); b.classList.add("on"); setTimeout(function () { b.classList.remove("on"); }, 4000);
  });
  new MutationObserver(rend).observe(vue, { attributes: true, attributeFilter: ["hidden"] });
  setInterval(rend, 2000); // séances et pesées arrivent après l'ouverture ; rien n'est redessiné si rien n'a changé
})();
