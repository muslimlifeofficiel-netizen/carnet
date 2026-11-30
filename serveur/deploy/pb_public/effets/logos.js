/* Badge Gold seulement (Sami, 24/11, aperçus validés) : les fentes transparentes autour et sous le ML, puis dans les
   piques et les ailes (détourage sur fond noir), sont remplies d'un brun doré sombre ; proportions, halo et contour inchangés.
   Version servie depuis effets/logo_gold.webp ; on remplace la source de l'image du logo Gold. */
(function(){
  var MAP = {"UklGRqyPAgBXRUJQVlA4WAoAAAAQAAAAzwIAyQMAQUxQSDWqAAAB/yckSPD/eGtEpO4TlASwjRtJgIBS": "effets/logo_gold.webp?v=2"};
  function fixe(racine){
    (racine.querySelectorAll ? racine.querySelectorAll('img[src^="data:image/webp;base64,"]') : []).forEach(function(im){
      var k = im.getAttribute("src").slice(23, 103);
      if (MAP[k]) im.setAttribute("src", MAP[k]);
    });
  }
  function demarrer(){
    fixe(document);
    if (window.MutationObserver) new MutationObserver(function(ms){
      ms.forEach(function(m){ m.addedNodes && m.addedNodes.forEach(function(n){ if (n.nodeType===1){ if (n.tagName==="IMG") fixe(n.parentNode||document); else fixe(n); } }); });
    }).observe(document.body, {childList:true, subtree:true});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer); else demarrer();
})();
