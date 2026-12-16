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
   et suivent un peu la souris. */
(function () {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var css = document.createElement('style');
  css.textContent = [
    '.ml-halo-on{position:relative;isolation:isolate}',
    '.ml-halo-on::before{background:none !important;animation:none !important}',
    '.ml-halo{position:absolute;left:-10%;right:-10%;top:-130px;height:480px;z-index:-1;pointer-events:none;overflow:hidden;-webkit-mask-image:linear-gradient(to bottom,#000 0%,#000 52%,rgba(0,0,0,.65) 74%,transparent 100%);mask-image:linear-gradient(to bottom,#000 0%,#000 52%,rgba(0,0,0,.65) 74%,transparent 100%);transition:transform 1.4s cubic-bezier(.2,.7,.2,1)}',
    '@media (max-width:760px){.ml-halo{top:-70px;height:400px}}',
    '.ml-blob{position:absolute;width:62%;height:92%;margin-left:-31%;translate:var(--mx,0px) var(--my,0px);transition:translate 1.1s cubic-bezier(.2,.7,.2,1);border-radius:50%;opacity:0;scale:.35;filter:blur(30px);',
    'animation:ml-nait 2.4s cubic-bezier(.16,1,.3,1) var(--in) forwards,var(--k) var(--t) ease-in-out var(--dl) infinite alternate}',
    '@media (max-width:760px){.ml-blob{width:90%;margin-left:-45%}}',
    '@keyframes ml-nait{0%{opacity:0;scale:.35;filter:blur(30px)}60%{opacity:1}100%{opacity:1;scale:1;filter:blur(0)}}',
    '@keyframes ml-b1{0%{transform:translate3d(-14%,-6%,0) scale(.9)}25%{transform:translate3d(16%,10%,0) scale(1.22)}50%{transform:translate3d(4%,22%,0) scale(.95)}75%{transform:translate3d(-18%,8%,0) scale(1.15)}100%{transform:translate3d(10%,-10%,0) scale(1.05)}}',
    '@keyframes ml-b2{0%{transform:translate3d(12%,4%,0) scale(1.1)}30%{transform:translate3d(-20%,16%,0) scale(.88)}60%{transform:translate3d(14%,20%,0) scale(1.25)}100%{transform:translate3d(-10%,-8%,0) scale(1)}}',
    '@keyframes ml-b3{0%{transform:translate3d(10%,-8%,0) scale(.95)}35%{transform:translate3d(-16%,-2%,0) scale(1.2)}70%{transform:translate3d(18%,18%,0) scale(.9)}100%{transform:translate3d(-6%,10%,0) scale(1.12)}}'
  ].join('\n');
  document.head.appendChild(css);


  /* Particules : fines poussières lumineuses aux trois couleurs du halo, qui montent
     doucement en ondulant et scintillent. Une seule boucle pour tous les halos,
     arrêtée quand le halo sort de l'écran ou que l'onglet est caché. */
  var champs = [];
  function sprite(rgb) {
    var c = document.createElement('canvas'); c.width = c.height = 32;
    var g = c.getContext('2d'), d = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    d.addColorStop(0, 'rgba(' + rgb + ',1)');
    d.addColorStop(0.28, 'rgba(' + rgb + ',.85)');
    d.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = d; g.fillRect(0, 0, 32, 32);
    return c;
  }
  function vive(c) {
    /* teinte du halo, rendue plus franche pour rester lisible sur le blanc */
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    var h = 0, l = (mx + mn) / 2, d = mx - mn, sa = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
    if (sa > 0.08) sa = Math.max(sa, 0.62);
    l = Math.min(0.6, Math.max(0.42, l));
    var C = (1 - Math.abs(2 * l - 1)) * sa, X = C * (1 - Math.abs((h / 60) % 2 - 1)), m = l - C / 2;
    var t = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X];
    return t.map(function (v) { return Math.round((v + m) * 255); }).join(',');
  }
  function particules(cadre, couleurs) {
    var cv = document.createElement('canvas');
    cv.className = 'ml-poussiere';
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    cadre.appendChild(cv);
    var sprites = couleurs.map(function (c) {
      return sprite(vive(c[0].split(',').map(Number)));
    });
    champs.push({ cv: cv, ctx: cv.getContext('2d'), sprites: sprites, pts: [], w: 0, h: 0, vu: true });
  }
  function mesure(f) {
    var r = f.cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!r.width) return;
    f.w = r.width; f.h = r.height;
    f.cv.width = Math.round(r.width * dpr); f.cv.height = Math.round(r.height * dpr);
    f.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(Math.min(70, Math.max(26, r.width / 22)));
    while (f.pts.length < n) f.pts.push(nouveau(f, true));
    f.pts.length = n;
  }
  function nouveau(f, partout) {
    return {
      x: Math.random() * f.w,
      y: partout ? Math.random() * f.h * 0.85 : f.h * (0.55 + Math.random() * 0.3),
      r: 1.8 + Math.random() * Math.random() * 5,
      v: 6 + Math.random() * 14,
      o: Math.random() * 6.28, os: 0.4 + Math.random() * 0.8, oa: 6 + Math.random() * 16,
      s: Math.random() * 6.28, ss: 0.8 + Math.random() * 1.8,
      c: (Math.random() * f.sprites.length) | 0,
      a: 0.35 + Math.random() * 0.5
    };
  }
  function lance() {
    if (!champs.length) return;
    champs.forEach(mesure);
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { champs.forEach(mesure); }, 200); });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { champs.forEach(function (f) { if (f.cv === e.target) f.vu = e.isIntersecting; }); });
      });
      champs.forEach(function (f) { io.observe(f.cv); });
    }
    var avant = 0, debut = performance.now();
    function tour(t) {
      requestAnimationFrame(tour);
      if (document.hidden) { avant = t; return; }
      var dt = Math.min(0.05, avant ? (t - avant) / 1000 : 0.016); avant = t;
      var entree = Math.min(1, Math.max(0, (t - debut - 600) / 1800));
      champs.forEach(function (f) {
        if (!f.vu || !f.w) return;
        var g = f.ctx; g.clearRect(0, 0, f.w, f.h);
        f.pts.forEach(function (p, i) {
          p.y -= p.v * dt; p.o += p.os * dt; p.s += p.ss * dt;
          if (p.y < -10) f.pts[i] = p = nouveau(f, false);
          var x = p.x + Math.sin(p.o) * p.oa;
          var bas = Math.min(1, (f.h * 0.92 - p.y) / (f.h * 0.25));
          var sc = 0.55 + 0.45 * Math.sin(p.s);
          var al = p.a * sc * Math.max(0, bas) * entree;
          if (al <= 0.01) return;
          var d = p.r * 2.4;
          g.globalAlpha = al;
          g.drawImage(f.sprites[p.c], x - d / 2, p.y - d / 2, d, d);
        });
      });
    }
    requestAnimationFrame(tour);
  }

  var places = [[16, 2], [50, -8], [84, 2]];
  var cadres = [];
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
    var lav = couleurs.map(function (c) { return 'rgba(' + c[0] + ',' + Math.min(c[1] * 0.7, 0.24).toFixed(3) + ')'; });
    cadre.style.background = 'linear-gradient(90deg,' + lav[0] + ',' + lav[1] + ' 50%,' + lav[2] + ')';
    couleurs.forEach(function (c, i) {
      var b = document.createElement('div');
      var a = Math.min(c[1] * 1.9, 0.62);
      b.className = 'ml-blob';
      b.style.left = places[i][0] + '%';
      b.style.top = places[i][1] + '%';
      b.style.background = 'radial-gradient(closest-side,rgba(' + c[0] + ',' + a.toFixed(3) + '),rgba(' + c[0] + ',' + (a * 0.45).toFixed(3) + ') 55%,rgba(' + c[0] + ',0))';
      b.style.setProperty('--k', 'ml-b' + (i + 1));
      b.style.setProperty('--t', [11, 13, 15][i] + 's');
      b.style.setProperty('--dl', (-i * 3) + 's');
      b.style.setProperty('--in', (0.1 + i * 0.28) + 's');
      cadre.appendChild(b);
    });
    particules(cadre, couleurs);
    sec.classList.add('ml-halo-on');
    sec.insertBefore(cadre, sec.firstChild);
    cadres.push(cadre);
  });

  lance();

  if (cadres.length && window.matchMedia && matchMedia('(pointer:fine)').matches) {
    var att = false;
    window.addEventListener('pointermove', function (e) {
      if (att) return; att = true;
      requestAnimationFrame(function () {
        var nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5;
        cadres.forEach(function (c) {
          c.style.transform = 'translate3d(' + (nx * 30).toFixed(1) + 'px,' + (ny * 16).toFixed(1) + 'px,0)';
          var r = c.getBoundingClientRect();
          [].forEach.call(c.querySelectorAll('.ml-blob'), function (b, i) {
            var k = [90, 140, 110][i] || 100;
            b.style.setProperty('--mx', (nx * k * 2).toFixed(1) + 'px');
            b.style.setProperty('--my', (Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.35)) * k).toFixed(1) + 'px');
          });
        });
        att = false;
      });
    }, { passive: true });
  }
})();
