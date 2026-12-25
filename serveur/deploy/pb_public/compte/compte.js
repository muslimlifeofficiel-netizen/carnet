/* Identifiant de l'élève en petit sous le numéro de version (Sami, 25/11).
   Sert au coach pour retrouver et effacer les données d'un élève. Toucher l'identifiant le copie. */
(function(){
  var REGEX = /Carnet de Suivi v\d+\.\d+/;

  function trouverPied(){
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())){ if (REGEX.test(n.nodeValue || "")) return n.parentElement; }
    return null;
  }

  function demarrer(){
    var pied = trouverPied();
    if (!pied){ setTimeout(demarrer, 500); return; }
    if (!window.claude || !window.claude.use) return;
    claude.use("user").then(function(user){
      if (!user) return;
      return user.id().then(function(id){
        var l = document.createElement("div");
        l.style.cssText = "text-align:center;margin:4px auto 16px;font-size:11px;opacity:.55;user-select:all;-webkit-user-select:all;word-break:break-all";
        l.textContent = "Identifiant : " + id;
        l.addEventListener("click", function(){
          try { navigator.clipboard.writeText(id).then(function(){ l.textContent = "Identifiant copié"; setTimeout(function(){ l.textContent = "Identifiant : " + id; }, 1500); }, function(){}); } catch(e){}
        });
        pied.parentNode.insertBefore(l, pied.nextSibling);
      });
    }).catch(function(){});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer); else demarrer();
})();
