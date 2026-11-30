/* Une ligne d'aide sous chaque partie du bilan du vendredi (Sami, 24/11).
   Les phrases sont celles de Sami. Ne pas les réécrire sans son accord. */
(function(){
  var AIDES = {
    "Mes bilans": "Retrouve tes précédents bilans du vendredi.",
    "Le poids": "Indique ton poids exact avec la décimale. Pèse-toi à jeun, après être passé aux toilettes.",
    "Les photos": "Contracté, dans la même pose que les exemples, corps bien cadré, bonne lumière."
  };
  var M_AIDE = "Écris ce que tu veux.";
  var Q_TITRE = "Les questions", Q_AIDE = "Réponds à ces questions de manière succincte, en disant ton ressenti.";

  var st = document.createElement("style");
  st.textContent = "#carteQuestions .carte{border:0;box-shadow:none;background:none;padding:0;margin-bottom:14px}#carteQuestions #sections{margin-top:4px}#monBilanTxt{min-height:110px}";
  document.head.appendChild(st);

  function aide(txt){ var p = document.createElement("p"); p.className = "aide aideML"; p.textContent = txt; return p; }

  function poser(){
    var vue = document.getElementById("vueBilan"); if (!vue) return;
    vue.querySelectorAll(".carte > h2").forEach(function(h){
      var t = (h.textContent || "").trim();
      if (AIDES[t] && !(h.nextElementSibling && h.nextElementSibling.classList.contains("aideML"))) h.parentNode.insertBefore(aide(AIDES[t]), h.nextSibling);
    });
    var sec = document.getElementById("sections");
    if (sec && !document.getElementById("carteQuestions")){
      var c = document.createElement("section"); c.className = "carte"; c.id = "carteQuestions";
      var h = document.createElement("h2"); h.textContent = Q_TITRE;
      c.appendChild(h); c.appendChild(aide(Q_AIDE));
      sec.parentNode.insertBefore(c, sec);
      // si les questions ne sont pas déjà dans des cartes, on les range dans celle-ci
      if (!sec.querySelector(".carte")) c.appendChild(sec); else c.classList.add("seule");
    }
    // « Mon bilan » : texte libre, obligatoire, après les questions (Sami, 24/11)
    if (!document.getElementById("carteMonBilan")){
      var apres = document.getElementById("carteQuestions") || sec;
      if (apres){
        var m = document.createElement("section"); m.className = "carte"; m.id = "carteMonBilan";
        var h2 = document.createElement("h2"); h2.textContent = "Mon bilan";
        var ta = document.createElement("textarea"); ta.id = "monBilanTxt"; ta.rows = 5; ta.placeholder = "Ton bilan de la semaine.";
        ta.setAttribute("aria-label", "Mon bilan");
        m.appendChild(h2); m.appendChild(aide(M_AIDE)); m.appendChild(ta);
        apres.parentNode.insertBefore(m, apres.nextSibling);
      }
    }
    remplir();
  }
  // reprend le texte déjà enregistré pour la semaine
  function remplir(){
    var ta = document.getElementById("monBilanTxt"); if (!ta || ta.value) return;
    try { var s = window.__bilanSemML && window.__bilanSemML(); if (s && s.bilan && s.bilan.perso) ta.value = s.bilan.perso; } catch(e){}
  }
  /* Mes bilans : petites flèches sur la photo pour passer face → profil → dos sans ouvrir le bilan (Sami, 24/11) */
  var NOMS = ["Face","Profil","Dos"];
  function fleches(){
    var box = document.getElementById("glisseBilans"); if (!box) return;
    box.querySelectorAll(".gb .gph").forEach(function(g){
      if (g.dataset.fl) return; g.dataset.fl = "1";
      var ims = Array.prototype.slice.call(g.querySelectorAll("img"), 0, 3);
      if (!ims.length) return;
      ims.forEach(function(im, k){ im.classList.toggle("on", k===0); });
      if (ims.length < 2) return;
      var i = 0, nom = document.createElement("span"); nom.className = "flNom"; nom.textContent = NOMS[0];
      function va(d, ev){ ev.preventDefault(); ev.stopPropagation(); ims[i].classList.remove("on"); i = (i+d+ims.length)%ims.length; ims[i].classList.add("on"); nom.textContent = NOMS[i]; }
      [["flG","‹",-1,"Photo précédente"],["flD","›",1,"Photo suivante"]].forEach(function(f){
        var b = document.createElement("button"); b.type = "button"; b.className = "fl "+f[0]; b.textContent = f[1]; b.setAttribute("aria-label", f[3]);
        b.addEventListener("click", function(ev){ va(f[2], ev); }, true);
        ["pointerdown","mousedown","touchstart"].forEach(function(t){ b.addEventListener(t, function(ev){ ev.stopPropagation(); }, {passive:true}); });
        g.appendChild(b);
      });
      g.appendChild(nom);
    });
  }
  var st2 = document.createElement("style");
  st2.textContent = "#glisseBilans .gb .gph{position:relative}"+
    "#glisseBilans .gb .gph img{display:none!important}#glisseBilans .gb .gph img.on{display:block!important}"+
    "#glisseBilans .gph .fl{position:absolute;top:50%;transform:translateY(-50%);width:22px;height:22px;border-radius:50%;border:0;padding:0;cursor:pointer;"+
    "display:flex;align-items:center;justify-content:center;font:400 17px/1 Archivo,Arial,sans-serif;color:rgba(242,239,232,.9);background:rgba(20,20,18,.42)}"+
    "#glisseBilans .gph .flG{left:3px}#glisseBilans .gph .flD{right:3px}"+
    "#glisseBilans .gph .flNom{position:absolute;left:50%;bottom:4px;transform:translateX(-50%);font-size:8.5px;letter-spacing:.08em;text-transform:uppercase;font-weight:700;"+
    "color:#F2EFE8;background:rgba(20,20,18,.6);padding:2px 5px;border-radius:3px;pointer-events:none}";
  document.head.appendChild(st2);
  /* Mes bilans : appuyer sur une carte ouvre le bilan complet, réponses et photos (Sami, 24/11) */
  function esc(t){ return String(t==null?"":t).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]; }); }
  function ouvrir(cle){
    var e = null; try { e = window.__etatML && window.__etatML(); } catch(x){}
    var d = e && e.bilans && e.bilans[cle]; if (!d) return;
    var h = '<div class="dbTete"><b>Bilan du '+esc(jourFr(cle))+'</b><button type="button" class="dbFerme" aria-label="Fermer">×</button></div>';
    if (typeof d.poids==="number") h += '<div class="dbPoids">'+d.poids.toFixed(1).replace(".",",")+' <small>kg</small></div>';
    var ph = (d.photos||[]).filter(Boolean);
    if (ph.length) h += '<div class="dbPh">'+ph.map(function(id,k){ return '<figure><img src="/_blob/'+esc(id)+'" alt=""><figcaption>'+(["Face","Profil","Dos","Balance"][k]||"")+'</figcaption></figure>'; }).join("")+'</div>';
    (e.bilanQ||[]).forEach(function(sec){
      var o = d[sec.cle]; if (!o) return;
      var l = (sec.questions||[]).filter(function(q){ return o[q.k]!=null && o[q.k]!==""; })
        .map(function(q){ return '<p><span>'+esc(q.t)+'</span>'+esc(String(o[q.k])+(q.unite?" "+q.unite:""))+'</p>'; }).join("");
      if (l) h += '<h4 data-a="'+esc(sec.cle)+'">'+esc(sec.nom)+'</h4>'+l;
    });
    if (d.perso) h += '<h4>Mon bilan</h4><p class="dbPerso">'+esc(d.perso).replace(/\n/g,"<br>")+'</p>';
    if (window.__envoyerML) h += '<div class="dbEnv"><button type="button" class="envoiBtn dbEnvBtn">Envoyer cette fiche à mon coach</button><p class="etat dbEnvEt" aria-live="polite"></p></div>';
    var fond = document.createElement("div"); fond.className = "dbFond";
    fond.innerHTML = '<div class="dbBoite carte" role="dialog" aria-modal="true">'+h+'</div>';
    function fermer(){ fond.remove(); document.removeEventListener("keydown", esc2); }
    function esc2(ev){ if (ev.key==="Escape") fermer(); }
    fond.addEventListener("click", function(ev){
      if (ev.target===fond || ev.target.closest(".dbFerme")) { fermer(); return; }
      var eb = ev.target.closest(".dbEnvBtn"); if (!eb) return;
      var et = fond.querySelector(".dbEnvEt");
      eb.disabled = true;
      var ok = window.__envoyerML(cle, function(t){ et.textContent = t; if (/^C'est envoyé|pas passé|connecte Gmail|Enregistre|première question/.test(t)) eb.disabled = false; });
      if (!ok){ et.textContent = "Un envoi est déjà en cours. Réessaie dans un instant."; eb.disabled = false; }
    });
    document.addEventListener("keydown", esc2);
    document.body.appendChild(fond);
    var b = fond.querySelector(".dbFerme"); if (b) b.focus();
  }
  function jourFr(c){ try { var p=c.split("-"); return new Date(+p[0],+p[1]-1,+p[2]).toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"}); } catch(x){ return c; } }
  function cles(){ var e=null; try { e = window.__etatML && window.__etatML(); } catch(x){} return Object.keys((e&&e.bilans)||{}).sort().reverse(); }
  var st3 = document.createElement("style");
  st3.textContent = "#glisseBilans .gb{cursor:pointer}"+
    ".dbFond{position:fixed;inset:0;z-index:9999;background:rgba(10,10,9,.72);display:flex;align-items:flex-start;justify-content:center;padding:24px 12px;overflow-y:auto}"+
    ".dbBoite{width:100%;max-width:520px;margin:0;box-sizing:border-box}"+
    ".dbTete{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px}.dbTete b{font-family:var(--display);font-size:22px;letter-spacing:.04em;font-weight:400;text-transform:uppercase}"+
    ".dbFerme{font:400 26px/1 Archivo,Arial,sans-serif;width:34px;height:34px;border-radius:50%;border:1px solid var(--rule);background:transparent;color:var(--ink);cursor:pointer}"+
    ".dbPoids{font-family:var(--display);font-size:38px;line-height:1;margin:4px 0 12px}.dbPoids small{font-size:.45em;color:var(--muted)}"+
    ".dbPh{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:12px}.dbPh figure{margin:0;min-width:0}.dbPh img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:7px;display:block}"+
    ".dbPh figcaption{font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);text-align:center;margin-top:3px;font-weight:700}"+
    ".dbBoite h4{margin:14px 0 6px;font-size:11px;letter-spacing:.12em;text-transform:uppercase}"+
    ".dbBoite h4[data-a=sante]{color:var(--sante)}.dbBoite h4[data-a=sport]{color:var(--sport)}.dbBoite h4[data-a=nutrition]{color:var(--nutrition)}"+
    ".dbBoite p{margin:0 0 9px;line-height:1.45}.dbBoite p span{display:block;font-size:11.5px;color:var(--muted)}.dbPerso{white-space:normal}.dbEnv{margin-top:18px}.dbEnvEt{margin-top:8px;text-align:center}";
  document.head.appendChild(st3);
  function suivreGlisse(){
    var box = document.getElementById("glisseBilans"); if (!box || box.dataset.obs) return; box.dataset.obs = "1";
    fleches(); if (window.MutationObserver) new MutationObserver(fleches).observe(box, {childList:true});
    box.addEventListener("click", function(ev){
      if (ev.target.closest(".fl")) return;
      var gb = ev.target.closest(".gb"); if (!gb) return;
      var i = Array.prototype.indexOf.call(box.querySelectorAll(".gb"), gb), c = cles()[i];
      if (c) ouvrir(c);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function(){ poser(); suivreGlisse(); }); else { poser(); suivreGlisse(); }
  if (window.MutationObserver){
    var vue = document.getElementById("vueBilan");
    if (vue) new MutationObserver(function(){ if (!vue.hidden) poser(); }).observe(vue, {attributes:true, attributeFilter:["hidden"]});
  }
})();
