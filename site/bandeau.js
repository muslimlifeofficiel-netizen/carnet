/* Muslim Life : sous-banderole, bouton « Appel bilan gratuit » et bouton WhatsApp.
   Décidé avec Sami le 19/12/2026 (claude/projet_site_ml.md § 3 quater).
   Chargé sur toutes les pages publiques par site-src/gen.py (fonction relier). */
(function () {
  if (window.__mlBandeau) return; window.__mlBandeau = 1;

  var WA = '212694243330';
  var WA_TEXTE = "Salam, j'ai une question sur le coaching";

  /* Les trois messages, dans l'ordre. Couleurs : app = blanc, or, prisme (icône du Carnet) ;
     guide = dégradé vert ; mails privés = dégradé vert, bleu, rouge du logo (Sami, 20/12). */
  /* Une icône par message, au trait, couleur du texte (Sami, 20/12) :
     app = téléphone, guide = livre ouvert, mails privés = enveloppe. */
  function ico(d) {
    return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  }
  var ICONES = {
    app: ico('<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>'),
    guide: ico('<path d="M12 6.5C10.3 5 7.8 4.5 3.5 4.5v14c4.3 0 6.8.5 8.5 2 1.7-1.5 4.2-2 8.5-2v-14c-4.3 0-6.8.5-8.5 2z"/><path d="M12 6.5v14"/>'),
    mails: ico('<rect x="2.5" y="5" width="19" height="14" rx="2.2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/>')
  };

  var MESSAGES = [
    { cls: 'bd-app', ic: 'app', lien: 'newsletter.html',
      txt: "Bientôt : le <strong>Carnet de Suivi</strong>, l'application Muslim Life. Sois prévenu le premier" },
    { cls: 'bd-guide', ic: 'guide', lien: 'guide-de-la-sante.html',
      txt: "<strong>Le Guide de la Santé</strong> t'est offert. Récupère-le gratuitement" },
    { cls: 'bd-mails', ic: 'mails', lien: 'newsletter.html',
      txt: "<strong>Les mails privés de Muslim Life</strong> : inscris-toi, c'est gratuit" }
  ];

  var css = '' +
    '[id]{scroll-margin-top:130px}' +
    '.haut-colle{position:sticky;top:0;z-index:50;box-shadow:0 6px 18px rgba(0,0,0,.08)}' +
    '.bd{position:relative;height:42px;overflow:hidden;font-family:Inter,system-ui,sans-serif;font-size:14px;line-height:1.2}' +
    '.bd a{position:absolute;inset:0;display:flex;white-space:nowrap;overflow:hidden;align-items:center;justify-content:center;gap:10px;padding:0 18px;text-align:center;text-decoration:none;transform:translateX(100%);transition:none}' +
    '.bd a.on{transform:translateX(0);transition:transform .7s cubic-bezier(.65,0,.35,1)}' +
    '.bd a.out{transform:translateX(-100%);transition:transform .7s cubic-bezier(.65,0,.35,1)}' +
    '.bd a:hover{opacity:1}' +
    '.bd .tx{display:inline-flex;align-items:center;gap:9px;white-space:nowrap}' +
    '.bd .ic{width:18px;height:18px;flex:0 0 auto}' +
    '.bd a.long{justify-content:flex-start}' +
    '.bd-app{color:#111111;background:linear-gradient(100deg,#FFFFFF 0%,#F7E9B8 30%,#EBD49A 52%,#C9B8F5 78%,#9C86F0 100%)}' +
    '.bd-guide{color:#FFFFFF;background:linear-gradient(100deg,#0F3F2F 0%,#14513D 45%,#1F7A58 100%)}' +
    '.bd-mails{color:#FFFFFF;background:linear-gradient(100deg,#14513D 0%,#1F7A58 18%,#11558C 50%,#1A6FB0 62%,#A3141A 88%,#C21814 100%)}' +
    '.bd-app strong{color:#000000}' +
    '.cta-bilan{display:inline-flex;align-items:center;gap:8px;padding:11px 18px;border-radius:10px;font-weight:700;font-size:15px;color:#111111 !important;text-decoration:none;white-space:nowrap;background:linear-gradient(120deg,#E3C77E,#F7E9B8 55%,#EBD49A);box-shadow:0 0 18px rgba(235,212,154,.35);transition:transform .3s ease,box-shadow .3s ease}' +
    '.cta-bilan:hover{opacity:1;transform:translateY(-2px);box-shadow:0 0 28px rgba(235,212,154,.6)}' +
    '.cta-bilan-tel{display:none}' +
    '.wa-flot{position:fixed;right:18px;bottom:18px;z-index:60;width:58px;height:58px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#25D366;box-shadow:0 8px 24px rgba(0,0,0,.25);transition:transform .3s ease,box-shadow .3s ease}' +
    '.wa-flot:hover{opacity:1;transform:translateY(-3px) scale(1.05);box-shadow:0 12px 30px rgba(37,211,102,.45)}' +
    '.ml-notifs{bottom:max(90px,env(safe-area-inset-bottom)) !important}' +
    '@media (max-width:640px){' +
      '.bd{height:40px;font-size:13px}.bd a{padding:0 14px}.bd .ic{width:16px;height:16px}.bd .tx{gap:7px}' +
      '.nav-haut .cta-bilan{display:none}' +
      '.cta-bilan-tel{display:inline-flex;margin-left:auto;padding:9px 13px;font-size:13.5px}' +
      '.cta-bilan-tel+.burger{margin-left:4px !important}' +
      '.wa-flot{right:14px;bottom:14px;width:54px;height:54px}' +
    '}' +
    '@media (prefers-reduced-motion:reduce){.bd a,.bd a.on,.bd a.out{transition:none !important}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function bouton(cls) {
    var a = document.createElement('a');
    a.href = 'appel-bilan.html';
    a.className = 'cta-bilan ' + cls;
    a.textContent = 'Appel bilan gratuit';
    return a;
  }

  var tete = document.querySelector('header.entete');
  if (tete) {
    /* Bouton doré en haut : dans le menu sur ordinateur, à côté du menu burger sur téléphone. */
    var nav = tete.querySelector('.nav-haut');
    if (nav && !nav.querySelector('.cta-bilan')) nav.appendChild(bouton('cta-bilan-nav'));
    var burger = tete.querySelector('.burger');
    if (burger && !tete.querySelector('.cta-bilan-tel')) tete.insertBefore(bouton('cta-bilan-tel'), burger);

    /* Sous-banderole, juste sous le bandeau noir. */
    var bloc = tete.parentElement;
    if (bloc && !document.querySelector('.bd')) {
      var bd = document.createElement('div');
      bd.className = 'bd';
      bd.setAttribute('role', 'region');
      bd.setAttribute('aria-label', 'À la une');
      MESSAGES.forEach(function (m, k) {
        var a = document.createElement('a');
        a.href = m.lien; a.className = m.cls + (k === 0 ? ' on' : '');
        a.innerHTML = '<span class="tx">' + ICONES[m.ic] + '<span>' + m.txt + '</span></span>';
        if (k) a.setAttribute('tabindex', '-1');
        bd.appendChild(a);
      });
      /* Bandeau du haut et banderole restent visibles pendant le défilement (Sami, 19/12, 22 h 14). */
      var colle = document.createElement('div');
      colle.className = 'haut-colle';
      bloc.parentNode.insertBefore(colle, bloc);
      colle.appendChild(bloc);
      colle.appendChild(bd);
      var liens = bd.querySelectorAll('a'), i = 0, t, anim;
      var calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
      /* Une seule ligne, toujours : si le texte dépasse, il défile au lieu de passer à la ligne. */
      function depasse(a) { var tx = a.querySelector('.tx'); return Math.max(0, tx.scrollWidth - (a.clientWidth - 28)); }
      function duree(a) { var d = depasse(a); return d ? Math.max(5000, 1500 + d * 28 + 1500) : 5000; }
      function defile(a) {
        var tx = a.querySelector('.tx'), d = depasse(a);
        if (anim) { anim.cancel(); anim = null; }
        a.classList.toggle('long', d > 0);
        tx.style.transform = '';
        if (!d || calme || !tx.animate) return;
        var tot = duree(a);
        anim = tx.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(0)', offset: 1500 / tot },
          { transform: 'translateX(' + (-d) + 'px)', offset: (tot - 1500) / tot }, { transform: 'translateX(' + (-d) + 'px)' }],
          { duration: tot, fill: 'forwards' });
      }
      function montre(k) {
        var avant = liens[i];
        avant.classList.add('out'); avant.classList.remove('on'); avant.setAttribute('tabindex', '-1');
        setTimeout(function () { avant.classList.remove('out'); }, 750);
        i = k; liens[i].classList.add('on'); liens[i].removeAttribute('tabindex');
        defile(liens[i]); lance();
      }
      function lance() { clearTimeout(t); t = setTimeout(function () { montre((i + 1) % liens.length); }, duree(liens[i])); }
      bd.addEventListener('mouseenter', function () { clearTimeout(t); });
      bd.addEventListener('mouseleave', lance);
      bd.addEventListener('focusin', function () { clearTimeout(t); });
      bd.addEventListener('focusout', lance);
      addEventListener('resize', function () { defile(liens[i]); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { defile(liens[i]); lance(); });
      defile(liens[0]);
      lance();
    }
  }

  /* Bouton WhatsApp en bas, message déjà écrit. */
  if (!document.querySelector('.wa-flot')) {
    var w = document.createElement('a');
    w.className = 'wa-flot';
    w.href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(WA_TEXTE);
    w.target = '_blank'; w.rel = 'noopener';
    w.setAttribute('aria-label', 'Écrire sur WhatsApp');
    w.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path fill="#FFFFFF" d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 4.54 0 8.24 3.7 8.24 8.24 0 4.55-3.7 8.24-8.24 8.24zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.11-.22-.17-.47-.29z"/></svg>';
    document.body.appendChild(w);
  }
})();
