/* Muslim Life : animations d'apparition (site test).
   Sobres : les éléments montent et apparaissent une fois, quand on arrive dessus.
   Rien ne bouge si le visiteur a demandé moins d'animations, ni si le script ne charge pas. */
(function () {
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var css = document.createElement('style');
  css.textContent = [
    '.ml-a{opacity:0;transform:translate3d(0,26px,0);transition:opacity .8s cubic-bezier(.2,.7,.2,1),transform .8s cubic-bezier(.2,.7,.2,1);transition-delay:var(--d,0s)}',
    '.ml-a.ml-g{transform:translate3d(-26px,0,0)}',
    '.ml-a.ml-z{transform:scale(.94)}',
    '.ml-a.ml-f{transform:translate3d(80px,0,0);transition-duration:1.4s}',
    '.ml-a.ml-v{opacity:1;transform:none}',
    '@keyframes ml-flotte{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}',
    '.ml-flotte{animation:ml-flotte 6s ease-in-out infinite}',
    '.btn-final{position:relative;overflow:hidden}'
  ].join('\n');
  document.head.appendChild(css);

  var obs = new IntersectionObserver(function (entrees) {
    entrees.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('ml-v'); obs.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

  function marquer(el, sorte, delai) {
    if (!el || el.classList.contains('ml-a')) return;
    if (el.closest('.defile, .boite-video, header, .nav-haut')) return;
    el.classList.add('ml-a');
    if (sorte) el.classList.add(sorte);
    if (delai) el.style.setProperty('--d', delai + 's');
    obs.observe(el);
  }
  function tous(sel, sorte, pas, depart) {
    document.querySelectorAll(sel).forEach(function (el, i) { marquer(el, sorte, (depart || 0) + (pas ? i * pas : 0)); });
  }
  // groupes : décalage entre frères
  function groupes(parentSel, enfantSel, sorte, pas) {
    document.querySelectorAll(parentSel).forEach(function (p) {
      p.querySelectorAll(enfantSel).forEach(function (el, i) { if (el.parentElement === p) marquer(el, sorte, i * pas); });
    });
  }

  // 1. En-têtes (au chargement, en cascade)
  var hero = document.querySelector('.hero-ouss, .halo section, .halo-violet, section.halo-ouss');
  if (hero) {
    var n = 0;
    hero.querySelectorAll('.sur-titre, h1, .titre-hero, .promesse, .promesse-2, p, .faits li, .preuves > span, .achat, .garantie-mini, .boite-mail, .ancres a, img[src*="trois-piliers"]').forEach(function (el) {
      if (el.closest('.boite-mail') && !el.classList.contains('boite-mail')) return;
      marquer(el, null, 0.08 * n++);
    });
    var vis = document.querySelector('.visuel-ouss');
    if (vis) { marquer(vis, 'ml-z', 0.15); var im = vis.querySelector('img'); if (im) im.classList.add('ml-flotte'); }
  }
  // 2. Titres de rubrique : le numéro et le titre montent, le filigrane glisse
  document.querySelectorAll('.entete-rubrique').forEach(function (r) {
    marquer(r.querySelector('.numero'), null, 0);
    marquer(r.querySelector('h2'), null, 0.08);
    marquer(r.querySelector('.filigrane'), 'ml-f', 0.05);
  });
  tous('section h2:not(.entete-rubrique h2), .titre-final, .titre-art, .h2-art');
  // 3. Textes : par bloc, pas ligne par ligne
  tous('.texte > h3, .article > h3, .citation-ouss, .intro-rub, .bloc-ouss .colonne > p');
  groupes('.texte', 'p, ul', null, 0);
  // 4. Cartes et listes en cascade
  groupes('.besoins', '.besoin', 'ml-g', 0.07);
  groupes('.etapes', '.etape', 'ml-g', 0.09);
  groupes('.parties', '.partie', null, 0.09);
  groupes('.faq', 'details', null, 0.07);
  groupes('.trois-cartes', '.carte', null, 0.1);
  groupes('.deux-cartes', '.carte', null, 0.1);
  groupes('.un-pack', '.carte', null, 0);
  groupes('.liste-articles', '.carte-art', null, 0.06);
  groupes('.grille-aa', '.aa-photo', 'ml-z', 0.08);
  tous('.carte-garantie, .boite-mail, .vedette > *, .bande-guide h2, .bande-guide p, .bande-guide .btn-guide, .achat-final, .bientot', null, 0);
  // 5. Lueur douce sur le bouton principal de chaque page
  var principal = document.querySelector('.hero-ouss .btn-produit, .vedette .btn-produit');
})();

/* Halos vivants : toujours trois taches de couleur en haut de page, même taille partout
   (celle du blog), qui naissent l'une après l'autre puis dérivent chacune à leur rythme
   et suivent un peu la souris. Chaque tache porte ses lucioles, de sa couleur, qui la
   suivent quand elle bouge et s'effacent avant de toucher le texte.
   window.mlHaloTeinte(['r,g,b','r,g,b','r,g,b']) change les couleurs en fondu (blog). */
(function () {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var css = document.createElement('style');
  css.textContent = [
    '@property --hc{syntax:"<color>";inherits:false;initial-value:transparent}',
    '@property --v1{syntax:"<color>";inherits:false;initial-value:transparent}',
    '@property --v2{syntax:"<color>";inherits:false;initial-value:transparent}',
    '@property --v3{syntax:"<color>";inherits:false;initial-value:transparent}',
    '.ml-halo-on{position:relative;isolation:isolate}',
    '.ml-halo-on::before{background:none !important;animation:none !important}',
    '.ml-halo{position:absolute;left:-10%;right:-10%;top:-130px;height:480px;z-index:-1;pointer-events:none;overflow:hidden;-webkit-mask-image:linear-gradient(to bottom,#000 0%,#000 45%,rgba(0,0,0,.6) 70%,transparent 100%);mask-image:linear-gradient(to bottom,#000 0%,#000 45%,rgba(0,0,0,.6) 70%,transparent 100%);transition:transform 1.4s cubic-bezier(.2,.7,.2,1),--v1 1.4s ease,--v2 1.4s ease,--v3 1.4s ease;background:linear-gradient(90deg,var(--v1),var(--v2) 50%,var(--v3))}',
    '@media (max-width:760px){.ml-halo{top:-70px;height:400px}}',
    '.ml-blob{position:absolute;width:62%;height:92%;margin-left:-31%;translate:var(--mx,0px) var(--my,0px);transition:translate 1.1s cubic-bezier(.2,.7,.2,1),--hc 1.4s ease;border-radius:50%;opacity:0;scale:.35;filter:blur(30px);',
    'background:radial-gradient(closest-side,var(--hc),transparent);',
    'animation:ml-nait 2.4s cubic-bezier(.16,1,.3,1) var(--in) forwards,var(--k) var(--t) ease-in-out var(--dl) infinite alternate}',
    '@supports (background:color-mix(in srgb,red 50%,transparent)){.ml-blob{background:radial-gradient(closest-side,var(--hc),color-mix(in srgb,var(--hc) 45%,transparent) 55%,transparent)}}',
    '@media (max-width:760px){.ml-blob{width:90%;margin-left:-45%}}',
    '.ml-lucioles{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}',
    '@keyframes ml-nait{0%{opacity:0;scale:.35;filter:blur(30px)}60%{opacity:1}100%{opacity:1;scale:1;filter:blur(0)}}',
    '@keyframes ml-b1{0%{transform:translate3d(-14%,-6%,0) scale(.9)}25%{transform:translate3d(16%,10%,0) scale(1.22)}50%{transform:translate3d(4%,22%,0) scale(.95)}75%{transform:translate3d(-18%,8%,0) scale(1.15)}100%{transform:translate3d(10%,-10%,0) scale(1.05)}}',
    '@keyframes ml-b2{0%{transform:translate3d(12%,4%,0) scale(1.1)}30%{transform:translate3d(-20%,16%,0) scale(.88)}60%{transform:translate3d(14%,20%,0) scale(1.25)}100%{transform:translate3d(-10%,-8%,0) scale(1)}}',
    '@keyframes ml-b3{0%{transform:translate3d(10%,-8%,0) scale(.95)}35%{transform:translate3d(-16%,-2%,0) scale(1.2)}70%{transform:translate3d(18%,18%,0) scale(.9)}100%{transform:translate3d(-6%,10%,0) scale(1.12)}}'
  ].join('\n');
  document.head.appendChild(css);

  function rgba(c, a) { return 'rgba(' + c + ',' + a.toFixed(3) + ')'; }
  function aBlob(a) { return Math.min(a * 1.9, 0.62); }
  function aVoile(a) { return Math.min(a * 0.7, 0.24); }

  /* teinte d'une luciole : la couleur de sa tache, rendue franche pour briller sur le blanc */
  function vive(c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    var h = 0, l = (mx + mn) / 2, d = mx - mn, sa = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
    if (sa > 0.08) sa = Math.max(sa, 0.7);
    l = Math.min(0.56, Math.max(0.44, l));
    var C = (1 - Math.abs(2 * l - 1)) * sa, X = C * (1 - Math.abs((h / 60) % 2 - 1)), m = l - C / 2;
    var t = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X];
    return t.map(function (v) { return Math.round((v + m) * 255); });
  }
  /* image d'une luciole : coeur clair, anneau de sa couleur, grande lueur douce */
  function sprite(c) {
    var cv = document.createElement('canvas'); cv.width = cv.height = 64;
    var g = cv.getContext('2d'), d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    var clair = c.map(function (v) { return Math.round(v + (255 - v) * 0.75); }).join(','), s = c.join(',');
    d.addColorStop(0, 'rgba(' + clair + ',1)');
    d.addColorStop(0.1, 'rgba(' + clair + ',1)');
    d.addColorStop(0.2, 'rgba(' + s + ',.9)');
    d.addColorStop(0.4, 'rgba(' + s + ',.42)');
    d.addColorStop(0.7, 'rgba(' + s + ',.1)');
    d.addColorStop(1, 'rgba(' + s + ',0)');
    g.fillStyle = d; g.fillRect(0, 0, 64, 64);
    return cv;
  }

  function bokeh(c) {
    var cv = document.createElement('canvas'); cv.width = cv.height = 64;
    var g = cv.getContext('2d'), d = g.createRadialGradient(32, 32, 0, 32, 32, 32), s = c.join(',');
    var clair = c.map(function (v) { return Math.round(v + (255 - v) * 0.35); }).join(',');
    d.addColorStop(0, 'rgba(' + clair + ',.5)');
    d.addColorStop(0.45, 'rgba(' + s + ',.36)');
    d.addColorStop(0.75, 'rgba(' + s + ',.14)');
    d.addColorStop(1, 'rgba(' + s + ',0)');
    g.fillStyle = d; g.fillRect(0, 0, 64, 64);
    return cv;
  }
  var souris = 0, sourisLisse = 0;
  var places = [[16, 2], [50, -8], [84, 2]];
  var halos = [];
  document.querySelectorAll('.halo, .halo-violet, .halo-ouss').forEach(function (sec) {
    var fond = getComputedStyle(sec, '::before').backgroundImage || '';
    if (fond.indexOf('gradient') < 0) return;
    var couleurs = [];
    fond.replace(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/g, function (_, r, g, b, a) {
      a = a === undefined ? 1 : parseFloat(a);
      if (a >= 0.02 && couleurs.length < 3) couleurs.push([r + ',' + g + ',' + b, a]);
    });
    if (!couleurs.length) return;
    while (couleurs.length < 3) couleurs.push([couleurs[0][0], couleurs[0][1] * 0.6]);

    var cadre = document.createElement('div');
    cadre.className = 'ml-halo';
    var H = { sec: sec, cadre: cadre, blobs: [], alphas: couleurs.map(function (c) { return c[1]; }) };
    couleurs.forEach(function (c, i) {
      cadre.style.setProperty('--v' + (i + 1), rgba(c[0], aVoile(c[1])));
      var b = document.createElement('div');
      b.className = 'ml-blob';
      b.style.left = places[i][0] + '%';
      b.style.top = places[i][1] + '%';
      b.style.setProperty('--hc', rgba(c[0], aBlob(c[1])));
      b.style.setProperty('--k', 'ml-b' + (i + 1));
      b.style.setProperty('--t', [11, 13, 15][i] + 's');
      b.style.setProperty('--dl', (-i * 3) + 's');
      b.style.setProperty('--in', (0.1 + i * 0.28) + 's');
      cadre.appendChild(b);
      var v = vive(c[0].split(',').map(Number));
      H.blobs.push({ el: b, de: v, vers: v, t0: 0, coul: v, img: sprite(v), flou: bokeh(v), nait: 0.1 + i * 0.28 });
    });
    var cv = document.createElement('canvas');
    cv.className = 'ml-lucioles';
    cadre.appendChild(cv);
    H.cv = cv; H.ctx = cv.getContext('2d'); H.pts = []; H.vu = true; H.texte = [];
    sec.classList.add('ml-halo-on');
    sec.insertBefore(cadre, sec.firstChild);
    halos.push(H);
  });

  /* Changement de couleurs en fondu (filtres du blog) : taches, voile et lucioles ensemble */
  window.mlHaloTeinte = function (cs) {
    var H = halos[0]; if (!H) return;
    var t = performance.now();
    cs.forEach(function (c, i) {
      if (!H.blobs[i]) return;
      var a = H.alphas[i] || 0.2;
      H.cadre.style.setProperty('--v' + (i + 1), rgba(c, aVoile(a)));
      H.blobs[i].el.style.setProperty('--hc', rgba(c, aBlob(a)));
      var B = H.blobs[i];
      B.de = B.coul; B.vers = vive(c.split(',').map(Number)); B.t0 = t;
    });
  };

  if (!halos.length) return;

  /* Lucioles */
  function bruit(p, t) {
    return Math.sin(t * p.f1 + p.p1) * 0.6 + Math.sin(t * p.f2 + p.p2) * 0.4;
  }
  /* trois plans, comme une caméra : loin (minuscules, lentes), milieu, près (grosses, floues, rapides) */
  function luciole(i, H, partout) {
    var R = Math.random, z = R(), plan = z < 0.5 ? 0 : z < 0.94 ? 1 : 2;
    var P = [
      { t: [1.6, 2.6], v: [5, 9], a: [0.45, 0.7], par: 6 },
      { t: [3, 6.5], v: [10, 17], a: [0.75, 1], par: 14 },
      { t: [9, 16], v: [20, 30], a: [0.35, 0.55], par: 34 }
    ][plan];
    function e(m) { return m[0] + R() * (m[1] - m[0]); }
    return {
      b: i, plan: plan, x: null, xr: R(),
      y: H.h * (partout ? H.haut + R() * 0.45 : H.haut - 0.02 + R() * 0.25),
      ne: partout ? -R() * 1.2 : 0, chute: e(P.v), par: P.par,
      f1: 0.3 + R() * 0.3, p1: R() * 7, sway: 0.5 + R() * 1.5,
      taille: e(P.t), eclat: e(P.a),
      pul: 0.5 + R() * 1.2, pp: R() * 7,
      scint: R() < 0.25 ? 3 + R() * 6 : 0
    };
  }
  function mesure(H) {
    var r = H.cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!r.width) return;
    H.w = r.width; H.h = r.height;
    H.cv.width = Math.round(r.width * dpr); H.cv.height = Math.round(r.height * dpr);
    H.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var bandeau = document.querySelector('header, nav, .bandeau, .entete');
    H.haut = bandeau ? Math.min(0.4, Math.max(0, (bandeau.getBoundingClientRect().bottom - r.top) / r.height)) : 0;
    var parTache = r.width < 700 ? 22 : r.width < 1200 ? 34 : 46;
    H.pts = [];
    for (var k = 0; k < parTache * 3; k++) H.pts.push(luciole(0, H, true));
    zones(H);
  }
  /* zones du texte du haut, que les lucioles évitent */
  function zones(H) {
    var c = H.cv.getBoundingClientRect(), z = [];
    H.sec.querySelectorAll('h1,h2,h3,p,img,button,a,li,svg,label,input,.btn-produit').forEach(function (el) {
      if (H.cadre.contains(el)) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height || r.top > c.bottom || r.bottom < c.top) return;
      z.push([r.left - c.left, r.top - c.top, r.right - c.left, r.bottom - c.top]);
    });
    H.texte = z;
  }
  function loinDuTexte(H, x, y) {
    var m = 1, marge = 28, fondu = 46;
    for (var i = 0; i < H.texte.length; i++) {
      var r = H.texte[i];
      var dx = Math.max(r[0] - x, 0, x - r[2]), dy = Math.max(r[1] - y, 0, y - r[3]);
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d < marge) return 0;
      if (d < marge + fondu) m = Math.min(m, (d - marge) / fondu);
    }
    return m;
  }

  halos.forEach(mesure);
  var rt;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { halos.forEach(mesure); }, 200); });
  setInterval(function () { halos.forEach(function (H) { if (H.vu) zones(H); }); }, 700);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { halos.forEach(zones); });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { halos.forEach(function (H) { if (H.cv === e.target) H.vu = e.isIntersecting; }); });
    });
    halos.forEach(function (H) { io.observe(H.cv); });
  }

  var avant = 0, debut = performance.now();
  function tour(now) {
    requestAnimationFrame(tour);
    if (document.hidden) { avant = now; return; }
    var dt = Math.min(0.05, avant ? (now - avant) / 1000 : 0.016); avant = now;
    var t = (now - debut) / 1000;
    sourisLisse += (souris - sourisLisse) * Math.min(1, dt * 2.5);
    halos.forEach(function (H) {
      if (!H.vu || !H.w) return;
      var g = H.ctx, c = H.cv.getBoundingClientRect();
      g.clearRect(0, 0, H.w, H.h);
      var centres = H.blobs.map(function (B) {
        if (B.t0) {
          var k = Math.min(1, (now - B.t0) / 1400), e = k * k * (3 - 2 * k);
          B.coul = B.de.map(function (v, j) { return Math.round(v + (B.vers[j] - v) * e); });
          B.img = sprite(B.coul); B.flou = bokeh(B.coul);
          if (k >= 1) B.t0 = 0;
        }
        var r = B.el.getBoundingClientRect();
        return [r.left + r.width / 2 - c.left, r.top + r.height / 2 - c.top, r.width / 2, r.height / 2];
      });
      H.pts.forEach(function (p, i) {
        if (p.x === null) {
          p.x = p.xr * H.w;
          var meil = 0, md = 1e9;
          centres.forEach(function (o, j) { var dd = Math.abs(p.x - o[0]) / o[2]; if (dd < md) { md = dd; meil = j; } });
          p.b = meil;
        }
        var C = centres[p.b], B = H.blobs[p.b];
        p.y += p.chute * dt; p.ne += dt;
        if (p.y > H.h * 0.8) { H.pts[i] = p = luciole(0, H, false); return; }
        var x = p.x + Math.sin(t * p.f1 + p.p1) * p.sway + sourisLisse * p.par, y = p.y;
        var arrivee = Math.min(1, Math.max(0, p.ne / 1.4));
        var bas = Math.min(1, Math.max(0, (H.h * 0.78 - y) / (H.h * 0.3)));
        var cycle = arrivee * bas;
        var souffle = 0.8 + 0.2 * Math.sin(t * p.pul + p.pp);
        if (p.scint) { var k = Math.sin(t * 6.283 / p.scint + p.pp); if (k > 0.97) souffle += (k - 0.97) * 30; }
        var avecHalo = Math.min(1, Math.max(0, (t - B.nait) / 1.6));
        var chez = 1, dx0 = (x - C[0]) / C[2], d0 = dx0 * dx0 + 0.0001;
        for (var j = 0; j < centres.length && chez > 0; j++) {
          if (j === p.b) continue;
          var o = centres[j], dx1 = (x - o[0]) / o[2], d1 = dx1 * dx1;
          if (d1 < d0 * 1.15) chez = 0; else if (d1 < d0 * 1.6) chez = Math.min(chez, (d1 / d0 - 1.15) / 0.45);
        }
        var al = Math.min(1, p.eclat * souffle) * cycle * avecHalo * chez * loinDuTexte(H, x, y);
        if (al < 0.02) return;
        var d = p.taille * (p.plan === 2 ? 1 : 0.85 + 0.15 * Math.min(1.6, souffle));
        g.globalAlpha = al;
        g.drawImage(p.plan === 2 ? B.flou : B.img, x - d, y - d, d * 2, d * 2);
      });
    });
  }
  requestAnimationFrame(tour);

  if (window.matchMedia && matchMedia('(pointer:fine)').matches) {
    var att = false;
    window.addEventListener('pointermove', function (e) {
      if (att) return; att = true;
      requestAnimationFrame(function () {
        var nx = e.clientX / innerWidth - 0.5; souris = nx;
        halos.forEach(function (H) {
          var c = H.cadre;
          c.style.transform = 'translate3d(' + (nx * 30).toFixed(1) + 'px,' + ((e.clientY / innerHeight - 0.5) * 16).toFixed(1) + 'px,0)';
          var r = c.getBoundingClientRect();
          H.blobs.forEach(function (B, i) {
            var k = [90, 140, 110][i] || 100;
            B.el.style.setProperty('--mx', (nx * k * 2).toFixed(1) + 'px');
            B.el.style.setProperty('--my', (Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.35)) * k).toFixed(1) + 'px');
          });
        });
        att = false;
      });
    }, { passive: true });
  }
})();
