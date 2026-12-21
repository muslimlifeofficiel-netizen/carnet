/* Classement (Sami, 25/11).
   Une ligne par élève : place, bannière (avatar + anneau + plaque du rang), pseudo, points.
   Sur le total des points. Tout le monde y est. Frères et sœurs séparés : chacun ne voit que son côté.
   Chaque élève publie une petite fiche « classement/<son id> » : pseudo, photo, rang, points, description. Rien d'autre. */
(function(){
  var db = null, dernier = "", S = window.innerWidth <= 380 ? 0.42 : 0.5;
  var ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21V10h6v11"/><path d="M3 21v-6h6"/><path d="M15 21v-8h6v8"/><path d="M2 21h20"/><path d="M12 3l1.1 2.2 2.4.4-1.7 1.7.4 2.4L12 8.6 9.8 9.7l.4-2.4-1.7-1.7 2.4-.4Z"/></svg>';
  function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
  function fmtK(n){ return window.__fmtKML ? window.__fmtKML(n) : String(n||0); }
  function genreDe(g){ g = String(g||"").toLowerCase(); return !g ? "" : (/^s/.test(g) ? "soeur" : "frere"); }

  // ma fiche, sur les points réels (l'aperçu des rangs de Progression ne compte pas)
  function moi(){
    var e = window.__etatML ? window.__etatML() : null, p = window.__profilML || {};
    if (!e || !e.userId || !p.pseudo) return null;
    var t = window.__totalReelML ? window.__totalReelML() : (e.total||0);
    var g = window.__gradeML ? window.__gradeML(t) : (e.grade||{});
    return {id: e.userId, d: {pseudo: String(p.pseudo).slice(0,24), total: t||0, cle: g.cle||g.nom||"NC", nom: g.nom||"", titre: g.titre||"", cc: g.cc||"",
      genre: genreDe(p.genre), avatar: p.avatar || window.__avatarML || "", description: String(p.description||"").slice(0,100)}};
  }
  function publie(){
    if (!db) return; var m = moi(); if (!m || !m.d.genre) return;
    var k = JSON.stringify(m.d); if (k === dernier) return; dernier = k;
    var d = JSON.parse(k); d.maj = new Date().toISOString();
    db.collection("classement").doc(m.id).set(d).catch(function(){ dernier = ""; });
  }

  // tuile du menu, à côté des autres
  function tuile(){
    return; // déplacé dans le menu du compte (Sami, 03/12 : « classement, on peut le mettre dans le menu plutôt qu'en bas ») : menu/menu.js
    var menu = document.querySelector(".menu"); if (!menu || menu.querySelector(".clTuile")) return;
    var hf = menu.querySelector('.ligne[data-va="hf"]'); if (!hf) return;
    var b = hf.cloneNode(true); b.removeAttribute("data-va"); b.classList.add("clTuile");
    var ic = b.querySelector(".ic"); if (ic) ic.innerHTML = ICO;
    var t = b.querySelector(".t"); if (t) t.textContent = "Classement";
    var s = b.querySelector(".s"); if (s){ s.removeAttribute("id"); s.textContent = "Ta place"; s.classList.add("clSousT"); }
    menu.appendChild(b);
    b.addEventListener("click", function(ev){ ev.preventDefault(); ev.stopPropagation(); ouvrirVue(); });
  }

  function lire(){
    return db.collection("classement").get().then(function(snap){
      var docs = (snap && snap.docs) ? snap.docs : (Array.isArray(snap) ? snap : []);
      // l'identifiant peut arriver en chemin complet (« classement/u_… ») : on garde le dernier morceau
      return docs.map(function(d){ var x = typeof d.data === "function" ? d.data() : (d.data && typeof d.data === "object" ? d.data : d); x = Object.assign({}, x || {});
        x.id = String(d.id || (d.ref && d.ref.id) || d.path || x.id || "").split("/").pop(); return x; });
    });
  }
  function range(liste, genre){
    var vus = {}; liste = liste.filter(function(x){ if (!x) return false; var k = x.id || ("p:"+x.pseudo+"|"+x.genre); var k2 = "p:"+x.pseudo+"|"+x.genre; if (vus[k] || (!x.id && vus[k2])) return false; vus[k] = 1; vus[k2] = 1; return true; });
    var L = liste.filter(function(x){ return x && x.genre === genre && x.pseudo; })
      .map(function(x){ return {id:x.id, pseudo:String(x.pseudo).slice(0,24), total:+x.total||0, cle:x.cle||"NC", nom:x.nom||"", titre:x.titre||"", cc:x.cc||"", avatar:x.avatar||"", description:String(x.description||"").slice(0,100)}; })
      .map(function(x){ // le rang suit toujours les points affichés (21/12)
        var g = window.__gradeML ? window.__gradeML(x.total) : null; if (g){ x.cle = g.cle||g.nom||"NC"; x.nom = g.nom||""; x.titre = g.titre||""; x.cc = g.cc||""; } return x; })
      .sort(function(a,b){ return b.total - a.total || a.pseudo.localeCompare(b.pseudo); });
    var place = 0; L.forEach(function(x,i){ if (!i || x.total !== L[i-1].total) place = i+1; x.place = place; x.tag = window.__tagClanML ? window.__tagClanML(x.id) : ""; });
    return L;
  }
// marche du podium, dessin vectoriel inspiré de l'image de Sami (sans étendards, vert remplacé par du jaune)
  function blocPodium(n){
  var M = {1:{c:["#FFF3C4","#F2C94C","#C8901C","#8A5C0A"], p:["#5A430C","#2E2204"], h:170},
           2:{c:["#FFFFFF","#D3D9E0","#9AA3AE","#5E6773"], p:["#2C3546","#161C27"], h:138},
           3:{c:["#FFE0C2","#E59B5F","#B0632A","#6E3812"], p:["#4A2414","#221008"], h:122}}[n];
  var H = M.h, id = "pdm"+n, by = H-30, ay = 74, mid = (42+H-24)/2+4, fs = n===1 ? 64 : 48;
  var star = function(x,y,r){ return '<path d="M'+x+' '+(y-r)+' L'+(x+r*0.28)+' '+(y-r*0.28)+' L'+(x+r)+' '+y+' L'+(x+r*0.28)+' '+(y+r*0.28)+' L'+x+' '+(y+r)+' L'+(x-r*0.28)+' '+(y+r*0.28)+' L'+(x-r)+' '+y+' L'+(x-r*0.28)+' '+(y-r*0.28)+'Z"/>'; };
  return '<svg class="clBloc" viewBox="0 0 200 '+H+'" aria-hidden="true"><defs>'+
    '<linearGradient id="'+id+'m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+M.c[0]+'"/><stop offset=".35" stop-color="'+M.c[1]+'"/><stop offset=".75" stop-color="'+M.c[2]+'"/><stop offset="1" stop-color="'+M.c[3]+'"/></linearGradient>'+
    '<linearGradient id="'+id+'h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="'+M.c[2]+'"/><stop offset=".5" stop-color="'+M.c[0]+'"/><stop offset="1" stop-color="'+M.c[2]+'"/></linearGradient>'+
    '<linearGradient id="'+id+'p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+M.p[0]+'"/><stop offset="1" stop-color="'+M.p[1]+'"/></linearGradient>'+
    '<linearGradient id="'+id+'n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+M.c[0]+'"/><stop offset=".55" stop-color="'+M.c[1]+'"/><stop offset="1" stop-color="'+M.c[2]+'"/></linearGradient></defs>'+
    // socle
    '<path d="M2 '+H+' L198 '+H+' L188 '+(H-14)+' L12 '+(H-14)+'Z" fill="url(#'+id+'m)"/>'+
    '<path d="M12 '+(H-14)+' L188 '+(H-14)+'" stroke="'+M.c[0]+'" stroke-opacity=".7" stroke-width="1"/>'+
    // corps : cadre métal + panneau sombre
    '<rect x="14" y="30" width="172" height="'+(H-44)+'" fill="url(#'+id+'m)"/>'+
    '<rect x="16" y="32" width="6" height="'+(H-48)+'" fill="'+M.c[0]+'" opacity=".35"/>'+
    '<rect x="26" y="42" width="148" height="'+(H-66)+'" fill="url(#'+id+'p)" stroke="'+M.c[3]+'" stroke-width="2"/>'+
    '<rect x="29" y="45" width="142" height="'+(H-72)+'" fill="none" stroke="'+M.c[1]+'" stroke-opacity=".35" stroke-width="1"/>'+
    // arc de mihrab
    '<path d="M44 '+(by)+' V'+ay+' Q44 '+(ay-10)+' 62 '+(ay-13)+' Q84 '+(ay-16)+' 100 '+(ay-24)+' Q116 '+(ay-16)+' 138 '+(ay-13)+' Q156 '+(ay-10)+' 156 '+ay+' V'+by+'" fill="none" stroke="url(#'+id+'m)" stroke-width="2.6"/>'+
    // chapeau + losange du haut
    '<path d="M4 34 L196 34 L190 22 L10 22Z" fill="url(#'+id+'h)"/><rect x="4" y="34" width="192" height="5" fill="'+M.c[3]+'" opacity=".55"/>'+
    '<path d="M100 2 L120 20 L100 38 L80 20Z" fill="url(#'+id+'m)" stroke="'+M.c[3]+'" stroke-width="1.2"/>'+
    '<g fill="'+M.p[1]+'">'+star(100,20,8)+'</g>'+
    // chiffre et étoiles
    '<text x="100" y="'+(mid+fs*0.36)+'" text-anchor="middle" font-family="Georgia,\'Times New Roman\',serif" font-weight="700" font-size="'+fs+'" fill="url(#'+id+'n)" stroke="'+M.c[3]+'" stroke-width="1.4" paint-order="stroke">'+n+'</text>'+
    '<g fill="'+M.c[1]+'" opacity=".9">'+star(56,mid+2,5)+star(144,mid+2,5)+'</g>'+
    // losange du bas
    '<path d="M100 '+(H-24)+' L111 '+(H-13)+' L100 '+(H-2)+' L89 '+(H-13)+'Z" fill="url(#'+id+'p)" stroke="url(#'+id+'m)" stroke-width="2"/>'+
    '<g fill="'+M.c[1]+'">'+star(100,H-13,4.5)+'</g></svg>';
}

  // branche de laurier qui encadre le chiffre du podium
  var LAURIER = '<svg class="clLau" viewBox="0 0 20 40" aria-hidden="true"><path d="M15 38C7 32 4 22 7 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'+
    [[7.2,8,-40],[6.2,14,-30],[5.8,20,-20],[6.4,26,-10],[8.2,31.5,5]].map(function(f){ return '<ellipse cx="'+(f[0]-2.6)+'" cy="'+f[1]+'" rx="1.6" ry="3.6" transform="rotate('+f[2]+' '+(f[0]-2.6)+' '+f[1]+')"/><ellipse cx="'+(f[0]+2.4)+'" cy="'+(f[1]+1.5)+'" rx="1.6" ry="3.6" transform="rotate('+(-f[2]-60)+' '+(f[0]+2.4)+' '+(f[1]+1.5)+')"/>'; }).join("")+'</svg>';
  function lieu(n){ return n === 1 ? "1re" : n+"e"; }
  function majSous(L, monId){
    var me = L.filter(function(x){ return x.id === monId; })[0];
    if (me && !me.total) me = null; // 0 point : « Pointe ta première journée pour entrer dans le classement », pas de « #1 » (veille 09/12)
    window.__placeML = me ? {place: me.place, n: L.length} : null;
    var s = document.querySelector(".clTuile .s");
    if (s) s.textContent = me ? "#"+me.place+" sur "+L.length : "Ta place";
    placeCouv();
  }
  // ta place sous ton prénom, sur la couverture (Sami, 25/11)
  function placeCouv(){
    var p = window.__placeML, nm = document.querySelector(".couvtop #qui .nm");
    var el = document.querySelector(".clPlCouv");
    if (!p || !nm){ if (el) el.remove(); return; }
    if (!el || el.parentNode !== nm){ if (el) el.remove(); el = document.createElement("span"); el.className = "clPlCouv"; nm.appendChild(el);
      el.addEventListener("click", function(ev){ ev.preventDefault(); ev.stopPropagation(); ouvrirVue(); }); }
    var t = 'Classement : <b>#'+p.place+'</b>';
    if (el.innerHTML !== t) el.innerHTML = t;
  }
  function rafraichit(){
    var m = moi(); if (!db || !m || !m.d.genre) return;
    lire().then(function(liste){ liste = liste.filter(function(x){ return x.id !== m.id; }); var me = JSON.parse(JSON.stringify(m.d)); me.id = m.id; liste.unshift(me); majSous(range(liste, m.d.genre), m.id); }).catch(function(){});
  }

  // effets du rang de chaque élève sur sa bannière (Sami, 25/11 : halo des joyaux, reflet, étoiles, Prisme) :
  // chaque bannière vit dans son propre petit monde (shadow DOM) avec les styles de l'app, où « la page » = sa ligne
  function poseRang(h, cle){ if (window.__poseRangML) window.__poseRangML(h, cle); }
  function feuille(){ return window.__feuilleML ? window.__feuilleML() : ""; }
  function monte(h, html, fe){
    var sr = h.shadowRoot || h.attachShadow({mode:"open"});
    sr.innerHTML = html; if (window.__habilleML) window.__habilleML(sr, fe);
    return sr;
  }


  window.__ouvrirClassementML = function(onglet){ ouvrirVue(); if (onglet === "clans") setTimeout(function(){ var b = document.querySelector('.clVue .clOng [data-o="clans"]'); if (b) b.click(); }, 50); };
  // invitations : banderole qui glisse en haut de l'écran (Sami, 25/11)
  var vues = {};
  function invitCouv(){
    var L = [].concat(window.__invitClansML ? window.__invitClansML() : [], window.__invitPactesML ? window.__invitPactesML() : [])
      .filter(function(x){ return x && !vues[x.cle]; });
    var b = document.querySelector(".invBand");
    if (!L.length){ if (b){ b.classList.remove("on"); setTimeout(function(){ if (b && !b.classList.contains("on")) b.remove(); }, 400); } return; }
    var x = L[0], txt = '<span class="invT"><b>'+esc(x.de || "Un frère")+'</b> t\'invite dans '+esc(x.quoi)+(L.length > 1 ? ' <small>+'+(L.length-1)+'</small>' : '')+'</span>';
    if (!b){ b = document.createElement("div"); b.className = "invBand"; b.setAttribute("role","status"); document.body.appendChild(b);
      b.addEventListener("click", function(ev){
        var k = b.dataset.cle, t = ev.target.closest("button[data-a]"); if (!t) return;
        if (t.dataset.a === "fermer"){ vues[k] = 1; b.classList.remove("on"); setTimeout(invitCouv, 450); return; }
        vues[k] = 1; b.classList.remove("on");
        if (/^c:/.test(k)) window.__ouvrirClassementML("clans");
        else { var j = document.createElement("span"); j.dataset.va = "jour"; j.hidden = true; document.body.appendChild(j); j.click(); j.remove();
          setTimeout(function(){ var z = document.getElementById("pactesJour"); if (z) z.scrollIntoView({behavior:"smooth", block:"center"}); }, 300); }
      });
      requestAnimationFrame(function(){ requestAnimationFrame(function(){ b.classList.add("on"); }); });
    }
    if (b.dataset.cle !== x.cle || b.dataset.n !== String(L.length)){
      b.dataset.cle = x.cle; b.dataset.n = String(L.length);
      b.innerHTML = '<span class="invIco" aria-hidden="true">✉</span>'+txt+'<button type="button" data-a="voir">Voir</button><button type="button" class="invX" data-a="fermer" aria-label="Fermer">×</button>';
      b.classList.add("on");
    }
  }
  function ouvrirVue(){
    if (document.querySelector(".clVue")) return;
    var v = document.createElement("div"); v.className = "clVue";
    v.innerHTML = '<div class="clIn"><div class="barrehaut"><button type="button" class="retour">← Tableau de bord</button><span class="titre">Classement</span></div>'+
      '<div class="clOng" role="tablist"><button type="button" data-o="eleves" aria-pressed="true">Élèves</button><button type="button" data-o="clans" aria-pressed="false">Clans</button></div>'+
      '<p class="clSous"></p><div class="clListe"><p class="clVide">Chargement…</p></div><div class="clClans" hidden></div></div>';
    // pied de page de l'app (logo + © et version), recopié tel quel (Sami, 25/11 : « il manque le footer »)
    var pd = document.querySelector("footer.pied");
    if (pd){ var f = document.createElement("footer"); f.className = "pied clPied"; var lg = pd.querySelector(":scope > img"), cp = pd.querySelector(":scope > span");
      if (lg) f.appendChild(lg.cloneNode(true)); if (cp) f.appendChild(cp.cloneNode(true)); v.querySelector(".clIn").appendChild(f); }
    document.body.appendChild(v); document.documentElement.classList.add("clOuvert");
    requestAnimationFrame(function(){ v.classList.add("on"); });
    var direct = null, affiche = "", L = [];
    function ferme(){ clearInterval(direct); v.classList.remove("on"); document.documentElement.classList.remove("clOuvert"); setTimeout(function(){ v.remove(); }, 200); document.removeEventListener("keydown", clav); }
    function clav(ev){ if (ev.key === "Escape" && !document.querySelector(".etdFond")) ferme(); }
    document.addEventListener("keydown", clav);
    v.querySelector(".retour").addEventListener("click", ferme);
    // onglets Élèves / Clans (Sami, 25/11)
    v.querySelector(".clOng").addEventListener("click", function(ev){
      var b = ev.target.closest("button[data-o]"); if (!b) return; var cl = b.dataset.o === "clans";
      v.querySelectorAll(".clOng button").forEach(function(x){ x.setAttribute("aria-pressed", String(x === b)); });
      v.querySelector(".clSous").hidden = cl; v.querySelector(".clListe").hidden = cl; v.querySelector(".clClans").hidden = !cl;
      if (cl && window.__rendClansML) window.__rendClansML(v.querySelector(".clClans"), window.__dernierClassementML || [], moi());
    });
    var m = moi();
    if (!m){ v.querySelector(".clListe").innerHTML = '<p class="clVide">Choisis ton pseudo dans le menu (les trois traits, Mon profil) pour entrer dans le classement.</p>'; return; }
    if (!m.d.genre){ v.querySelector(".clListe").innerHTML = '<p class="clVide">Indique si tu es un frère ou une sœur dans ton bilan du vendredi pour entrer dans le classement.</p>'; return; }
    if (!db){ v.querySelector(".clListe").innerHTML = '<p class="clVide">Classement indisponible ici.</p>'; return; }
    // En direct (Sami, 21/12 : « voir où en est l'autre en direct ») : relu toutes les 5 s, redessiné seulement si quelque chose a changé.
    function charge(){ var mm = moi(); if (mm) m = mm; publie(); return lire().then(dessine); }
    direct = setInterval(function(){
      if (document.hidden) return;
      charge().then(function(){ var z = v.querySelector(".clClans"); if (!z.hidden && window.__majClansML) window.__majClansML(z, L, m); }).catch(function(){});
    }, 5000);
    v.querySelector(".clListe").addEventListener("click", function(ev){
      var r = ev.target.closest(".clLig"); if (!r) return;
      var x = L[+r.dataset.i]; if (!x || !window.__ouvrirEtendardML) return;
      if (x.id === m.id && document.querySelector("#qui .cAv")) document.querySelector("#qui .cAv").click(); else window.__ouvrirEtendardML(x);
    });
    charge().catch(function(){ v.querySelector(".clListe").innerHTML = '<p class="clVide">Le classement n\'a pas pu se charger. Réessaie.</p>'; });
    function dessine(liste){
      // ma fiche à jour même si l'écriture n'est pas encore revenue
      liste = liste.filter(function(x){ return x.id !== m.id; }); var me = JSON.parse(JSON.stringify(m.d)); me.id = m.id; liste.unshift(me);
      L = range(liste, m.d.genre);
      var sig = JSON.stringify(L); if (sig === affiche) return; affiche = sig;
      L.forEach(function(x){ if (window.__majEtendardML) window.__majEtendardML(x); });
      majSous(L, m.id); window.__dernierClassementML = L;
      v.querySelector(".clSous").textContent = (m.d.genre === "soeur" ? "Les sœurs" : "Les frères")+" · "+L.length+(L.length > 1 ? " élèves" : " élève");
      var box = v.querySelector(".clListe");
      // podium : l'image de Sami (marches or, argent, bronze), le vrai étendard de chacun posé sur sa marche (25/11)
      var podium = L.length >= 1 ? '<div class="clPodium"><span class="clFx" aria-hidden="true"><span class="clRay"></span><span class="clSol"></span>'+[[50,5,0],[19,22,1.1],[81,25,2.2],[35,14,.6],[66,16,1.7],[50,58,2.8],[10,48,.3],[90,50,1.4]].map(function(t){ return '<i style="left:'+t[0]+'%;top:'+t[1]+'%;animation-delay:'+t[2]+'s"></i>'; }).join("")+'</span><img class="clPodImg" src="podium/podium.webp?v=3" alt="" draggable="false">'+[1,0,2].map(function(i){ var x = L[i]; if (!x) return '';
          return '<button type="button" class="clLig clPod p'+(i+1)+(x.id === m.id ? " moi" : "")+'" data-i="'+i+'" aria-label="'+esc(x.place+"e, "+x.pseudo)+'">'+
            (i === 0 ? '<span class="clCour" aria-hidden="true"><svg viewBox="0 0 24 16"><path d="M2 14 1 3l6 5 5-7 5 7 6-5-1 11Z"/></svg></span>' : '')+
            '<span class="clEtd"></span></button>'; }).join("")+'</div>' : '';
      box.innerHTML = podium + (podium && L.length > 3 ? '<div class="clSep" aria-hidden="true"></div>' : '') + L.map(function(x,i){ if (podium && i < 3) return "";
        var b = window.__banniereML ? window.__banniereML(x) : {av:"", bw:""};
        return '<button type="button" class="clLig'+(x.id === m.id ? " moi" : "")+(x.place <= 3 ? " p"+x.place : "")+'" data-i="'+i+'" style="'+esc(window.__varsRangML ? window.__varsRangML(x) : "")+'">'+
          '<span class="clPl">'+x.place+'</span>'+
          '<span class="clBan"></span>'+
          '<span class="clTx"><span class="clPs">'+(x.tag ? '<span class="clTag">['+esc(x.tag)+']</span> ' : '')+esc(x.pseudo)+'</span>'+
          '</span><span class="clPt clPtD"><b>'+fmtK(x.total)+'</b><small>points</small></span></button>';
      }).join("") || '<p class="clVide">Personne pour l\'instant.</p>';
      Promise.resolve(feuille()).then(function(fe){
      var pod = box.querySelector(".clPodium");
      if (pod){
        var W = pod.getBoundingClientRect().width || 340, IH = W*359/900, REP = {p2:[0.1911,0.227], p1:[0.5006,0.0245], p3:[0.8107,0.2546]};
        var places = [];
        pod.querySelectorAll(".clPod").forEach(function(r){
          var x = L[+r.dataset.i], z = r.querySelector(".clEtd"), cl = r.classList.contains("p1") ? "p1" : r.classList.contains("p2") ? "p2" : "p3";
          var wE = W*(cl === "p1" ? 0.30 : 0.26), k = wE/270, hE = 570*k, cr = cl === "p1" ? 22 : 0;
          if (z && window.__etendardMiniML){ var hm = window.__etendardMiniML(x, k); z.appendChild(hm); requestAnimationFrame(function(){ hm.pret(); }); }
          places.push({r:r, wE:wE, hE:hE+cr, cx:REP[cl][0]*W, ty:REP[cl][1]*IH});
        });
        // les étendards flottent au-dessus des marches, sans cacher le losange (Sami, 25/11)
        var ecart = Math.max(14, W*0.05);
        var haut = Math.max.apply(null, places.map(function(p){ return p.hE + ecart - p.ty + 6; }).concat([0]));
        pod.style.paddingTop = Math.ceil(haut)+"px";
        places.forEach(function(p){ p.r.style.left = (p.cx - p.wE/2)+"px"; p.r.style.width = p.wE+"px"; p.r.style.top = (haut + p.ty - ecart - p.hE)+"px"; });
      }
      box.querySelectorAll(".clLig:not(.clPod)").forEach(function(r){
        var x = L[+r.dataset.i], h = r.querySelector(".clBan"), b = window.__banniereML ? window.__banniereML(x) : {av:"", bw:""};
        poseRang(h, x.cle); h.setAttribute("style", window.__varsRangML ? window.__varsRangML(x) : "");
        var sc = r.classList.contains("p1") && r.classList.contains("clPod") ? S*1.2 : r.classList.contains("clPod") ? S*1.02 : S;
        monte(h, '<div class="clBanIn couv" style="transform:scale('+sc+')"><div class="couvtop"><div class="qui" id="qui">'+b.av+'</div><div class="hero"><div class="cumul">'+b.bw+'</div></div></div></div>', fe);
      });
      requestAnimationFrame(function(){ box.querySelectorAll(".clBan").forEach(cale); });
      });
    }
  }
  // centre l'avatar et sa plaque dans la case de la ligne
  function cale(box){
    var m = box.shadowRoot && box.shadowRoot.querySelector(".clBanIn"); if (!m) return;
    var a = m.querySelector(".cAv"), b = m.querySelector(".badgewrap"); if (!a || !b) return;
    var rB = box.getBoundingClientRect(), ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    var g = Math.min(ra.left, rb.left), d = Math.max(ra.right, rb.right), h = Math.min(ra.top, rb.top), bas = Math.max(ra.bottom, rb.bottom);
    m.style.left = (parseFloat(m.style.left||0) + (rB.left + rB.width/2) - (g + d)/2) + "px";
    m.style.top = (parseFloat(m.style.top||0) + (rB.top + rB.height/2) - (h + bas)/2) + "px";
  }

  function demarre(){
    tuile();
    if (!window.claude || !window.claude.use) return;
    claude.use("db").then(function(d){
      db = d; if (!db) return;
      setInterval(publie, 3000); setTimeout(publie, 3000);
      // place sur la tuile, une fois au chargement
      setTimeout(rafraichit, 4000); setInterval(rafraichit, 60000);
    }).catch(function(){});
  }
  var essais = 0;
  (function attend(){ if (document.querySelector('.menu .ligne[data-va="hf"]')) demarre(); else if (essais++ < 60) setTimeout(attend, 250); })();
  // la tuile revient si le menu est redessiné
  setInterval(function(){ tuile(); placeCouv(); invitCouv(); }, 2000);
})();
