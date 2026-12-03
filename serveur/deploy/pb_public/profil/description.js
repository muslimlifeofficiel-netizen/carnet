/* Description de l'élève sur la couverture, entre les points et la jauge (Sami, 25/11).
   Toucher pour écrire ou modifier. 100 caractères. Gardée dans le doc « profil » (champ description). */
(function(){
  var MAX = 100, el = null, edition = false;
  function $(id){ return document.getElementById(id); }
  function profil(){ return window.__profilML || {}; }
  function etat(){ try { return window.__etatML ? window.__etatML() : null; } catch(e){ return null; } }

  function rend(){
    if (!el) return;
    var p = profil(), d = String(p.description || "").trim();
    if (!p.pseudo || !d){ el.hidden = true; return; } // affichage seul : la description se change dans le menu (Sami, 03/12)
    el.hidden = false;
    if (edition){
      el.innerHTML = '<textarea id="descIn" maxlength="'+MAX+'" rows="2" placeholder="Quelques mots sur toi"></textarea>'+
        '<div class="descAct"><span id="descN"></span><button type="button" id="descNon">Annuler</button><button type="button" id="descOk">OK</button></div>';
      var t = $("descIn"); t.value = d; compte(); t.focus();
      t.addEventListener("input", compte);
      return;
    }
    el.innerHTML = "";
    var s = document.createElement("span");
    if (d){ s.className = "descTxt"; s.style.cursor = "default"; s.textContent = d; }
    else { s.className = "descVide"; s.textContent = "+ Ajoute une description"; }
    el.appendChild(s);
  }
  function compte(){ var t = $("descIn"), n = $("descN"); if (t && n) n.textContent = t.value.length+" / "+MAX; }

  function garde(){
    var t = $("descIn"); if (!t) return;
    var v = t.value.replace(/\s+/g," ").trim().slice(0, MAX), e = etat();
    var p = window.__profilML = window.__profilML || {}; p.description = v;
    edition = false; rend();
    if (!e || !e.userId || !window.claude || !claude.use) return;
    claude.use("db").then(function(db){
      if (!db) return;
      return db.collection("data/users/"+e.userId).doc("profil").update({description: v});
    }).catch(function(){ var n = $("jaugeNote"); if (n) n.textContent = "Description non enregistrée. Réessaie."; });
  }

  function poser(){
    var couv = document.querySelector("#vueAccueil .couv"), top = couv && couv.querySelector(".couvtop");
    if (!top){ setTimeout(poser, 400); return; }
    if ($("descML")) return;
    el = document.createElement("div"); el.id = "descML"; el.className = "descML"; el.hidden = true;
    top.parentNode.insertBefore(el, top.nextSibling);
    el.addEventListener("click", function(ev){
      if (ev.target.id === "descOk"){ garde(); return; }
      if (ev.target.id === "descNon"){ edition = false; rend(); return; }

    });
    el.addEventListener("keydown", function(ev){ if (ev.target.id === "descIn" && ev.key === "Enter"){ ev.preventDefault(); garde(); } });
    rend();
    // le profil arrive après le chargement du carnet : on redessine quand le prénom apparaît
    var q = $("qui"); if (q && window.MutationObserver) new MutationObserver(function(){ if (!edition) rend(); }).observe(q, {childList:true, subtree:true});
    setTimeout(rend, 1500); setTimeout(rend, 4000);
  }
  window.__descRendML = function(){ if (!edition) rend(); }; // redessin après l'inscription (01/12)
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", poser); else poser();
})();
