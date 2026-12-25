/* Parcours (Sami, 25/12/2026) : en haut de la page, d'où l'élève est parti et où il en est.
   1) Avant / après : même pose côte à côte (premier et dernier bilan avec photos), on glisse d'une pose à l'autre ; poids du début et de maintenant.
      Écart de poids sans vert ni rouge : certains sont là pour prendre du muscle. Sœurs : jamais de photo.
   2) Performance : première séance → meilleure séance, en force et en endurance. Calcul dans sport/sport.js (__sportPerfML).
   Écarté par Sami : premier et dernier « Mon bilan », dates clés, graisse et muscle (« ça ferait trop »). */
(function () {
  var POSES = ["Face", "Profil", "Dos", "Balance"], vue = document.getElementById("vueCal"), sig = "", pose = 0;
  if (!vue) return;
  var haut = document.createElement("div"); haut.id = "pcHaut"; vue.querySelector(".barrehaut").after(haut);
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function kg(p) { return p.toFixed(1).replace(".", ",") + "\u00a0kg"; }
  function date(c) { return new Date(c + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }); }
  function temps(a, b) {
    var j = Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5), n;
    if (j < 14) return (j > 1 ? "en # jours" : "en # jour").replace("#", j);
    if (j < 61) return "en # semaines".replace("#", Math.round(j / 7));
    n = Math.round(j / 30.44); return "en # mois".replace("#", n);
  }
  function corps(E) {
    var bilans = E.bilans || {}, cles = Object.keys(bilans).sort(), soeur = /^s/i.test(String((window.__profilML || {}).genre || ""));
    var ph = soeur ? [] : cles.filter(function (c) { return (bilans[c].photos || []).some(Boolean); });
    var vus = {}, P = [];
    cles.forEach(function (c) { if (typeof bilans[c].poids === "number") { vus[c] = 1; P.push({ c: c, p: bilans[c].poids }); } });
    (window.__corpsPoidsML || []).forEach(function (x) { if (!vus[x.cle] && typeof x.p === "number") P.push({ c: x.cle, p: x.p }); });
    P.sort(function (a, b) { return a.c < b.c ? -1 : 1; });
    if (!ph.length && !P.length) return '<div class="vide">Ton premier bilan apparaîtra ici.</div>';
    var h = "";
    if (ph.length) {
      var a = ph[0], z = ph[ph.length - 1], seul = a === z;
      var img = function (c, i) { var id = (bilans[c].photos || [])[i]; return id ? '<img src="/_blob/' + esc(id) + '" alt="' + POSES[i] + '" loading="lazy">' : '<span class="pcRien">Pas de photo</span>'; };
      var ici = POSES.map(function (_, i) { return i; }).filter(function (i) { return (bilans[a].photos || [])[i] || (bilans[z].photos || [])[i]; });
      h += '<div class="pcOng" role="tablist">' + ici.map(function (i, k) { return '<button type="button" role="tab" data-p="' + k + '" aria-selected="' + (k === 0) + '">' + POSES[i] + '</button>'; }).join("") + '</div>' +
        '<div class="pcGl">' + ici.map(function (i) {
          return '<div class="pcPaire"><figure>' + img(a, i) + '<figcaption>' + (seul ? "Ton point de départ" : "Au début") + '<small>' + date(a) + '</small></figcaption></figure>' +
            '<figure class="z">' + (seul ? '<span class="pcRien">Ton prochain bilan</span><figcaption>Maintenant<small>\u00a0</small></figcaption>' : img(z, i) + '<figcaption>Maintenant<small>' + date(z) + '</small></figcaption>') + '</figure></div>';
        }).join("") + '</div>';
    }
    if (P.length) {
      var d = P[0], f = P[P.length - 1], e = Math.round((f.p - d.p) * 10) / 10;
      h += '<div class="pcPoids"><div><span>' + (P.length > 1 ? "Au début" : "Ton point de départ") + '</span><b>' + kg(d.p) + '</b></div>' +
        (P.length > 1 ? '<i aria-hidden="true">→</i><div><span>Maintenant</span><b>' + kg(f.p) + '</b></div><p>' + (e === 0 ? "=" : (e > 0 ? "+" : "−") + kg(Math.abs(e))) + " " + temps(d.c, f.c) + '</p>' : "") + '</div>';
    }
    return h;
  }
  function perf() {
    var L = window.__sportPerfML && window.__sportPerfML(); if (!L) return "";
    var bloc = function (titre, g) {
      var l = L.filter(function (x) { return x.g === g; }).slice(0, 4); if (!l.length) return "";
      return '<h3>' + titre + '</h3>' + l.map(function (x) {
        return '<div class="pcPf"><b>' + esc(x.nom) + '</b><span>' + esc(x.debut) + ' → <strong>' + esc(x.top) + '</strong></span>' +
          '<em><i style="width:' + Math.max(4, Math.round(x.a / x.z * 100)) + '%"></i></em></div>';
      }).join("");
    };
    var h = bloc("Force", "force") + bloc("Endurance", "endurance");
    return '<section class="carte pcCarte"><h2>Performance</h2>' + (h ? '<p class="pcSous">De ta première séance à ta meilleure.</p>' + h : '<div class="vide">Tes progrès apparaîtront ici à partir de deux séances.</div>') + '</section>';
  }
  function rend() {
    var E = window.__etatML && window.__etatML(); if (vue.hidden || !E || !E.userId) return;
    var h = '<section class="carte pcCarte"><h2>Avant / après</h2>' + corps(E) + '</section>' + perf();
    if (h === sig) return; sig = h; haut.innerHTML = h; pose = 0;
    var t, gl = haut.querySelector(".pcGl"), on = haut.querySelectorAll(".pcOng button"); if (!gl) return;
    var pas = function () { return gl.clientWidth + 10; }; // 10 = l'écart entre deux poses (parcours.css)
    var marque = function () { [].forEach.call(on, function (b, i) { b.setAttribute("aria-selected", i === pose); }); };
    if (window.ResizeObserver) new ResizeObserver(function () { gl.scrollLeft = pas() * pose; }).observe(gl); // écran tourné ou replié : on reste sur la même pose
    [].forEach.call(on, function (b) { b.onclick = function () { pose = +b.dataset.p; marque(); gl.scrollTo({ left: pas() * pose, behavior: "smooth" }); }; });
    gl.addEventListener("scroll", function () {
      clearTimeout(t); t = setTimeout(function () { pose = Math.round(gl.scrollLeft / pas()); marque(); }, 80);
    }, { passive: true });
  }
  new MutationObserver(rend).observe(vue, { attributes: true, attributeFilter: ["hidden"] });
  setInterval(rend, 2000); // séances et pesées arrivent après l'ouverture ; rien n'est redessiné si rien n'a changé
})();
