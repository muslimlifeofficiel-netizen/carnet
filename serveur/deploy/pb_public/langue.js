/* Carnet de Suivi : choix de la langue (Sami, 23/12/2026). Le choix reste sur le téléphone.
   Français : index.html. Anglais : en.html, fabriqué par outils-langue/fabrique.js à partir du français. */
(function () {
  var PAGES = { fr: "index.html", en: "en.html" };
  var ici = /\/en\.html$/.test(location.pathname) ? "en" : "fr", voulue = null;
  try { voulue = localStorage.getItem("carnet_langue"); } catch (e) {}
  if (PAGES[voulue] && voulue !== ici) location.replace(PAGES[voulue] + location.search + location.hash);
  try { if (window.CarnetNatif && window.CarnetNatif.langue) window.CarnetNatif.langue(voulue === "en" ? "en" : "fr"); } catch (e) {} // notifications du téléphone
  window.__langueML = {
    ici: ici,
    changer: function (l) { if (!PAGES[l] || l === ici) return; try { localStorage.setItem("carnet_langue", l); } catch (e) {} location.replace(PAGES[l]); },
    // bouton Français | English ; classe : style du menu ou de l'intro
    html: function (classe) { return '<span class="' + classe + '"><button type="button" data-langue="fr" lang="fr"' + (ici === "fr" ? ' class="on"' : "") + '>Français</button><button type="button" data-langue="en" lang="en"' + (ici === "en" ? ' class="on"' : "") + '>English</button></span>'; }
  };
  document.addEventListener("click", function (ev) { var b = ev.target.closest && ev.target.closest("[data-langue]"); if (b) window.__langueML.changer(b.dataset.langue); });
})();
