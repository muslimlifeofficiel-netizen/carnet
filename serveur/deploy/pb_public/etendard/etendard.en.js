/* Carte de profil avec l'étendard du rang (Sami, 25/11).
   Toucher l'avatar de la couverture ouvre la carte. « Ma photo » ouvre l'ancien menu (recadrer, changer).
   Sans pseudo ni photo (« + »), le toucher garde son effet d'origine : choisir une image. */
(function(){
  var passe = false;
  function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
  // en K au-delà de 10 000 (Sami, 25/11 : « parle en K si on a besoin »)
  function fmtK(n){ n = n||0; var c = function(x){ return String(x).replace(/,0$/,""); };
    if (n >= 1000000) return c(Math.floor(n/100000)/10)+"M"; if (n >= 100000) return Math.floor(n/1000)+"K"; if (n >= 10000) return c(Math.floor(n/100)/10)+"K"; return fmt(n); }
  function fmt(n){ return String(n||0).replace(/\B(?=(\d{3})+(?!\d))/g,","); }

  // la bannière (avatar + anneau + plaque du rang), clonée de la couverture ; pour un autre élève, ses données à lui (classement, 25/11)
  function banniere(o){
    var lab = document.querySelector("#qui .cAv"), bw = document.querySelector(".couvtop .badgewrap");
    var av = lab ? lab.outerHTML.replace(/<input[^>]*>/,"") : '<label class="cAv"><span class="cAvIn"></span></label>';
    var b = bw ? bw.outerHTML.replace(/ id="badge"/,"") : '<div class="badgewrap"><div class="badge"></div></div>';
    if (!o) return {av:av, bw:b};
    var t = document.createElement("div"); t.innerHTML = av;
    var a = t.querySelector(".cAv"); if (a){ a.removeAttribute("title"); a.removeAttribute("for"); }
    var inn = t.querySelector(".cAvIn");
    if (inn) inn.innerHTML = o.avatar ? '<img src="/_blob/'+esc(o.avatar)+'" alt="">' : '<span>'+esc(String(o.pseudo||"?").charAt(0).toUpperCase())+'</span>';
    av = t.innerHTML;
    t.innerHTML = b; var bd = t.querySelector(".badge"), R = window.__rangML;
    if (bd){ bd.setAttribute("data-g", o.cle||"NC");
      bd.innerHTML = (R ? R.ico(o.cle) : "")+'<span class="tt"><span class="t">'+esc(o.cle==="NC" ? "Unranked" : ({Diamant:"Diamond",Saphir:"Sapphire",Prisme:"Prism"}[o.nom]||o.nom||""))+'</span>'+(o.titre ? '<span class="ti">'+esc(o.titre)+'</span>' : '')+'</span>'; }
    return {av:av, bw:t.innerHTML};
  }
  // couleurs du rang d'un autre élève, posées sur son élément (la page garde les tiennes)
  function vars(o){
    var R = window.__rangML; if (!R || !o) return "";
    var tx = R.tex(o.cle||"NC") || [];
    return (tx[0] ? "--tex:"+tx[0]+";" : "")+(tx[1] ? "--tex-ink:"+tx[1]+";" : "")+(o.cc && o.cle!=="Prisme" ? "--rang:"+o.cc+";" : "");
  }
  // styles de l'app recopiés pour un petit monde à part : « :root » y devient l'élément hôte ; urls rendues absolues
  var ORDRE = ["Wood","Iron","Bronze","Silver","Gold","Diamant","Emerald","Ruby","Saphir","Prisme"], FEUILLE = null;
  function poseRang(h, cle){
    var i = ORDRE.indexOf(cle); h.setAttribute("data-rang", cle||"NC");
    if (i >= 1) h.setAttribute("data-brille", i >= 5 ? "2" : "1"); if (i >= 2) h.setAttribute("data-etoiles", "1");
  }
  // texte source des styles (le navigateur perd les « background:var(--…) » quand on relit ses règles) ; une seule fois
  var PROMESSE = null;
  function absolu(css, base){
    return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, function(m, q, u){
      if (/^(data:|https?:|blob:|#|\/)/.test(u)) return m; try { return 'url("'+new URL(u, base).href+'")'; } catch(e){ return m; } });
  }
  function feuille(){
    if (PROMESSE) return PROMESSE;
    var parts = [].slice.call(document.querySelectorAll('style, link[rel="stylesheet"]')).map(function(n){
      if (n.tagName === "STYLE") return Promise.resolve(absolu(n.textContent || "", document.baseURI));
      var h = n.href || ""; if (!h || new URL(h, document.baseURI).origin !== location.origin) return Promise.resolve("");
      return fetch(h).then(function(r){ return r.ok ? r.text() : ""; }).then(function(t){ return absolu(t, h); }).catch(function(){ return ""; });
    });
    PROMESSE = Promise.all(parts).then(function(L){
      var css = L.join("\n").replace(/@import[^;]+;/g, "").replace(/:root((?:\[[^\]]*\]|:not\(\[[^\]]*\]\))*)/g, function(_, a){ return a ? ":host("+a+")" : ":host"; });
      try { FEUILLE = new CSSStyleSheet(); FEUILLE.replaceSync(css); } catch(e){ FEUILLE = css; }
      return FEUILLE;
    });
    return PROMESSE;
  }
  function habille(sr, fe){ if (typeof fe === "string"){ var st = document.createElement("style"); st.textContent = fe; sr.insertBefore(st, sr.firstChild); } else sr.adoptedStyleSheets = [fe]; }
  window.__habilleML = habille;
  window.__feuilleML = feuille; window.__poseRangML = poseRang;
  window.__banniereML = banniere; window.__varsRangML = vars; window.__fmtKML = fmtK;

  function ouvrir(lab, o){
    var e = o || (window.__etatML ? window.__etatML() : null); if (!e) return;
    var R = window.__rangML, cle = o ? (o.cle||"NC") : ((e.grade||{}).cle);
    var em = document.getElementById("embleme"), lg = o ? (R ? R.logo(cle) : "") : (em ? em.innerHTML : "");
    var ban = banniere(o);
    var tg = o ? (o.tag || (window.__tagClanML ? window.__tagClanML(o.id) : "")) : (window.__tagClanML ? window.__tagClanML(e.userId) : "");
    var pp = o ? o.place : (window.__placeML||{}).place, pl = pp ? 'Leaderboard: <b>#'+pp+'</b>' : "";
    var desc = String((o ? o.description : (window.__profilML||{}).description)||"").trim();
    var etoiles = [[8,6],[92,30],[50,96],[18,62]].map(function(p,i){ return '<i class="eEt" style="left:calc('+p[0]+'% - 8px);top:calc('+p[1]+'% - 8px);animation-delay:'+(-i*0.8)+'s"></i>'; }).join("");
    var f = document.createElement("div"); f.className = "etdFond"; f.setAttribute("role","dialog"); f.setAttribute("aria-label", o ? "Card of "+(o.pseudo||"") : "My card");
    // l'étendard d'un autre élève porte les effets de SON rang, sans toucher au reste de l'app (Sami, 25/11) :
    // il vit à part (shadow DOM) avec les styles de l'app, où « la page » est l'étendard
    var hote = null, lieu = f;
    if (o){
      hote = document.createElement("div"); hote.className = "etdHote"; hote.__o = o; ouvertE = {o:o, hote:hote, ferme:function(){ ferme(); }};
      poseRang(hote, cle); hote.setAttribute("style", vars(o)+"position:fixed;inset:0;z-index:2147483000");
      var sr = hote.attachShadow({mode:"open"});
      sr.appendChild(f); lieu = hote;
    }
    f.innerHTML = '<div class="etdBox">'+
      '<div class="etdZone"><div class="etd'+(desc ? ' aDesc' : '')+'"><div class="eHa"><i></i></div><div class="eTr"></div><div class="eDr"></div><div class="eIn"></div>'+
      '<div class="etdMini couv"><div class="couvtop"><div class="qui" id="qui">'+ban.av+'</div><div class="hero"><div class="cumul">'+ban.bw+'</div></div></div></div>'+
      '<div class="eCh"><b>'+fmtK(e.total)+'</b><small>points</small></div>'+(pl ? '<div class="ePlc">'+pl+'</div>' : '')+
      '<div class="ePs">'+(tg ? '<span class="eTg">['+esc(tg)+']</span> ' : '')+esc(e.pseudo||"")+'</div>'+(desc ? '<div class="eDe">'+esc(desc)+'</div>' : '')+
      '<div class="eLg">'+lg+'</div>'+etoiles+'</div></div>'+
      '<div class="etdBtns">'+(o ? '' : '<button type="button" data-a="photo">My photo</button>')+'<button type="button" data-a="fermer">Close</button></div></div>';
    if (hote) habille(hote.shadowRoot, FEUILLE);
    document.body.appendChild(lieu);
    echelle(f); centre(f); ajuste(f);
    function surTaille(){ echelle(f); }
    window.addEventListener("resize", surTaille);
    requestAnimationFrame(function(){ f.classList.add("on"); });
    function ferme(){ f.classList.remove("on"); setTimeout(function(){ lieu.remove(); }, 250); document.removeEventListener("keydown", clav); window.removeEventListener("resize", surTaille); }
    function clav(ev){ if (ev.key === "Escape") ferme(); }
    document.addEventListener("keydown", clav);
    f.addEventListener("click", function(ev){
      var b = ev.target.closest("[data-a]");
      if (b && b.dataset.a === "photo" && lab){ ferme(); passe = true; lab.click(); passe = false; return; }
      if (b || ev.target === f || ev.target.classList.contains("etdBox")) ferme();
    });
  }
  // étendard d'un autre élève déjà ouvert : ses points suivent en direct ; s'il change de rang, l'étendard est refait (21/12)
  var ouvertE = null;
  window.__majEtendardML = function(x){
    if (!ouvertE || !ouvertE.hote.isConnected || ouvertE.o.id !== x.id) return;
    if (JSON.stringify(ouvertE.o) === JSON.stringify(x)) return;
    if (ouvertE.o.cle !== x.cle){ var v = ouvertE; window.__ouvrirEtendardML(x); setTimeout(v.ferme, 300); return; }
    ouvertE.o = x; var r = ouvertE.hote.shadowRoot, b = r.querySelector(".eCh b"), p = r.querySelector(".ePlc b"); if (b) b.textContent = fmtK(x.total); if (p) p.textContent = "#"+x.place;
  };
  window.__ouvrirEtendardML = function(o){ feuille().then(function(){ ouvrir(null, o); }); };

  // le vrai étendard en petit, pour le podium du classement (Sami, 25/11 : « mets le vrai étendard, avec la description »)
  // renvoie l'hôte (à placer) ; appeler .pret() une fois l'hôte dans la page
  window.__etendardMiniML = function(o, k){
    var R = window.__rangML, cle = o.cle||"NC", lg = R ? R.logo(cle) : "", ban = banniere(o);
    var tg = o.tag || (window.__tagClanML ? window.__tagClanML(o.id) : ""), desc = String(o.description||"").trim();
    var etoiles = [[8,6],[92,30],[50,96],[18,62]].map(function(p,i){ return '<i class="eEt" style="left:calc('+p[0]+'% - 8px);top:calc('+p[1]+'% - 8px);animation-delay:'+(-i*0.8)+'s"></i>'; }).join("");
    var h = document.createElement("span"); h.className = "etdMiniHote";
    poseRang(h, cle); h.setAttribute("style", vars(o)+"display:block;width:"+Math.round(270*k)+"px;height:"+Math.round(570*k)+"px;pointer-events:none");
    var sr = h.attachShadow({mode:"open"}); habille(sr, FEUILLE);
    var f = document.createElement("div"); f.className = "etdFond on";
    f.setAttribute("style", "position:relative !important;inset:auto !important;display:block !important;background:none !important;backdrop-filter:none !important;-webkit-backdrop-filter:none !important;padding:0 !important;margin:0 !important;z-index:auto !important;opacity:1 !important;--k:"+k);
    f.innerHTML = '<div class="etdBox" style="display:block;padding:0;margin:0"><div class="etdZone"><div class="etd'+(desc ? ' aDesc' : '')+'"><div class="eHa"><i></i></div><div class="eTr"></div><div class="eDr"></div><div class="eIn"></div>'+
      '<div class="etdMini couv"><div class="couvtop"><div class="qui" id="qui">'+ban.av+'</div><div class="hero"><div class="cumul">'+ban.bw+'</div></div></div></div>'+
      '<div class="eCh"><b>'+fmtK(o.total)+'</b><small>points</small></div>'+
      '<div class="ePs">'+(tg ? '<span class="eTg">['+esc(tg)+']</span> ' : '')+esc(o.pseudo||"")+'</div>'+(desc ? '<div class="eDe">'+esc(desc)+'</div>' : '')+
      '<div class="eLg">'+lg+'</div>'+etoiles+'</div></div></div>';
    sr.appendChild(f);
    h.pret = function(){ try { centre(f); ajuste(f); } catch(e){} };
    return h;
  };

  // un pseudo trop long (avec son tag) rapetisse au lieu d'être coupé
  function ajuste(f){ var p = f.querySelector(".ePs"); if (!p) return; var t = 42; p.style.fontSize = "";
    while (p.scrollWidth > p.clientWidth + 1 && t > 18){ t -= 2; p.style.fontSize = t+"px"; } }
  // taille de l'étendard selon l'écran : téléphone et ordinateur (Sami, 25/11)
  function echelle(f){
    var k = Math.min((window.innerHeight - 110) / 580, (window.innerWidth - 48) / 290, 1.35);
    f.style.setProperty("--k", Math.max(0.6, k).toFixed(3));
  }
  // centre l'avatar et sa plaque dans l'étendard (mesures sans l'échelle)
  function centre(f){
    var m = f.querySelector(".etdMini"), d = f.querySelector(".etd"); if (!m || !d) return;
    var a = m.querySelector(".cAv"), b = m.querySelector(".badgewrap"); if (!a || !b) return;
    var k = parseFloat(getComputedStyle(f).getPropertyValue("--k")) || 1;
    var rd = d.getBoundingClientRect(), ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    var g = Math.min(ra.left, rb.left), dr = Math.max(ra.right, rb.right), h = Math.min(ra.top, rb.top);
    m.style.left = (parseFloat(m.style.left||0) + ((rd.left + rd.width/2) - (g + dr)/2) / k) + "px";
    m.style.top = (parseFloat(m.style.top||0) + ((rd.top + 46*k) - h) / k) + "px";
  }
  document.addEventListener("click", function(ev){
    if (passe) return;
    var lab = ev.target.closest && ev.target.closest("#qui .cAv"); if (!lab || lab.closest(".clVue,.etdFond")) return;
    if (ev.target.tagName === "INPUT") return;
    if (lab.querySelector(".cAvPlus") || document.getElementById("pseudoIn")) return; // pas encore inscrit : choisir une image
    ev.preventDefault(); ev.stopPropagation();
    ouvrir(lab);
  }, true);
  // page Classement (Sami, 25/11), chargée d'ici pour ne pas toucher au reste de l'app
  (function(){ var l = document.createElement("link"); l.rel = "stylesheet"; l.href = "classement/classement.css?v=22"; document.head.appendChild(l);
    var sc = document.createElement("script"); sc.src = "classement/classement.en.js?v=26"; document.head.appendChild(sc);
    // pacte (Sami, 25/11)
    var l2 = document.createElement("link"); l2.rel = "stylesheet"; l2.href = "pacte/pacte.css?v=2"; document.head.appendChild(l2);
    var s2 = document.createElement("script"); s2.src = "pacte/pacte.en.js?v=5"; document.head.appendChild(s2);
    // clans (Sami, 25/11)
    var l3 = document.createElement("link"); l3.rel = "stylesheet"; l3.href = "clans/clans.css?v=2"; document.head.appendChild(l3);
    var s3 = document.createElement("script"); s3.src = "clans/clans.en.js?v=7"; document.head.appendChild(s3);
    // Mon corps : montre et balance (Sami, 25/11)
    var l4 = document.createElement("link"); l4.rel = "stylesheet"; l4.href = "corps/corps.css?v=15"; document.head.appendChild(l4);
    var s5 = document.createElement("script"); s5.src = "corps/connexion.en.js?v=6"; document.head.appendChild(s5);
    var s4 = document.createElement("script"); s4.src = "corps/corps.en.js?v=24"; document.head.appendChild(s4); })();
})();
