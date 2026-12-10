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

/* Halos vivants : la nappe de couleur du haut de page devient 2 ou 3 taches
   qui dérivent chacune à leur rythme et suivent un peu la souris. Mêmes couleurs, même place. */
(function () {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var css = document.createElement('style');
  css.textContent = [
    '.ml-halo-on{position:relative;isolation:isolate}',
    '.ml-halo-on::before{background:none !important;animation:none !important}',
    '.ml-halo{position:absolute;z-index:-1;pointer-events:none;overflow:hidden;transition:transform 1.2s cubic-bezier(.2,.7,.2,1)}',
    '.ml-blob{position:absolute;width:56%;height:92%;margin-left:-28%;border-radius:50%;opacity:0;animation:ml-entre 2.2s ease-out forwards,var(--k) var(--t) ease-in-out var(--dl) infinite alternate}',
    '@keyframes ml-entre{to{opacity:1}}',
    '@keyframes ml-b1{0%{transform:translate3d(0,0,0) scale(1)}33%{transform:translate3d(9%,8%,0) scale(1.12)}66%{transform:translate3d(-5%,12%,0) scale(.94)}100%{transform:translate3d(6%,-4%,0) scale(1.08)}}',
    '@keyframes ml-b2{0%{transform:translate3d(0,0,0) scale(1.05)}40%{transform:translate3d(-10%,10%,0) scale(.92)}75%{transform:translate3d(7%,6%,0) scale(1.15)}100%{transform:translate3d(-4%,-6%,0) scale(1)}}',
    '@keyframes ml-b3{0%{transform:translate3d(0,0,0) scale(.95)}50%{transform:translate3d(-8%,-6%,0) scale(1.18)}100%{transform:translate3d(10%,9%,0) scale(1.02)}}'
  ].join('\n');
  document.head.appendChild(css);

  var sections = document.querySelectorAll('.halo, .halo-violet, .halo-ouss');
  var cadres = [];
  sections.forEach(function (sec) {
    var avant = getComputedStyle(sec, '::before');
    var fond = avant.backgroundImage || '';
    if (fond.indexOf('gradient') < 0) return;
    var vus = {}, couleurs = [];
    fond.replace(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/g, function (_, r, g, b, a) {
      a = a === undefined ? 1 : parseFloat(a);
      var k = r + ',' + g + ',' + b;
      if (a < 0.02 || k === '255,255,255') return;
      if (!(k in vus)) { vus[k] = couleurs.length; couleurs.push([k, a]); }
      else if (a > couleurs[vus[k]][1]) couleurs[vus[k]][1] = a;
    });
    if (!couleurs.length) return;
    var places;
    if (couleurs.length >= 3) { couleurs = couleurs.slice(0, 3); places = [[18, 22], [50, 12], [82, 22]]; }
    else if (couleurs.length === 2) { couleurs.push([couleurs[0][0], couleurs[0][1] * 0.55]); places = [[28, 22], [72, 18], [50, 8]]; }
    else { couleurs = [couleurs[0], [couleurs[0][0], couleurs[0][1] * 0.7]]; places = [[32, 20], [70, 16]]; }

    var cadre = document.createElement('div');
    cadre.className = 'ml-halo';
    ['top', 'left', 'right', 'height', 'maxHeight'].forEach(function (p) { cadre.style[p] = avant[p]; });
    couleurs.forEach(function (c, i) {
      var b = document.createElement('div');
      var a = Math.min(c[1] * 1.25, 0.42);
      b.className = 'ml-blob';
      b.style.left = places[i][0] + '%';
      b.style.top = (places[i][1] - 40) + '%';
      b.style.background = 'radial-gradient(closest-side,rgba(' + c[0] + ',' + a + '),rgba(' + c[0] + ',' + (a * 0.45).toFixed(3) + ') 55%,rgba(' + c[0] + ',0))';
      b.style.setProperty('--k', 'ml-b' + (i + 1));
      b.style.setProperty('--t', [17, 21, 25][i] + 's');
      b.style.setProperty('--dl', (-i * 4) + 's');
      cadre.appendChild(b);
    });
    sec.classList.add('ml-halo-on');
    sec.insertBefore(cadre, sec.firstChild);
    cadres.push(cadre);
  });

  if (cadres.length && window.matchMedia && matchMedia('(pointer:fine)').matches) {
    var att = false;
    window.addEventListener('pointermove', function (e) {
      if (att) return; att = true;
      requestAnimationFrame(function () {
        var x = (e.clientX / innerWidth - 0.5) * 24, y = (e.clientY / innerHeight - 0.5) * 14;
        cadres.forEach(function (c) { c.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)'; });
        att = false;
      });
    }, { passive: true });
  }
})();
