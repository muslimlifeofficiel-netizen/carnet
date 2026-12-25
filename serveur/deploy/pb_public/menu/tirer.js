/* Tirer l'écran vers le bas pour recharger (Sami, 25/12/2026 : « un moyen de refresh l'app facilement, comme avant »).
   Chrome le fait tout seul ; l'app Android et l'app installée sur iPhone, non : seulement pour elles.
   Seulement sur le tableau de bord, tout en haut, sans fenêtre ouverte : ailleurs, recharger ferait perdre ce qui est en train d'être écrit. */
(function () {
  if (!window.CarnetNatif && !navigator.standalone) return;
  var SEUIL = 80, x0, y0, d = 0, suit = false, tire = false, rond = null, parti = false;
  var st = document.createElement("style");
  st.textContent = '#tirerML{position:fixed;z-index:8000;top:0;left:50%;width:44px;height:44px;margin-left:-22px;border-radius:50%;background:#1D1D1B;box-shadow:0 4px 18px rgba(0,0,0,.45);display:grid;place-items:center;pointer-events:none;transform:translateY(-60px)}' +
    '#tirerML span{display:block;width:28px;height:28px;background:conic-gradient(from 90deg,#F6F4EF 0deg,#F6F4EF 25deg,#E3B544 125deg,#A27BFF 225deg,#966EFA 300deg,#F6F4EF 360deg)}#tirerML.lache{transition:transform .25s}#tirerML.va span{animation:tirerML .45s linear infinite}@keyframes tirerML{to{transform:rotate(360deg)}}';
  document.head.appendChild(st);
  function fixe(e) { for (; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).position === "fixed") return true; return false; }
  function possible(e) {
    var a = document.getElementById("vueAccueil"), f = document.activeElement;
    return !parti && a && !a.hidden && a.getClientRects().length && (window.scrollY || document.documentElement.scrollTop) <= 0 && !fixe(e) && !(f && /^(INPUT|TEXTAREA)$/.test(f.tagName));
  }
  function pose() {
    if (!rond) {
      rond = document.createElement("div"); rond.id = "tirerML"; rond.setAttribute("aria-hidden", "true");
      // rond avec une flèche (l'image habituelle du « recharger »), un seul dégradé blanc, or, violet qui suit le tour (Sami, 25/12) ;
      // la roue à trois couleurs reste celle de l'infusion du coaching
      rond.innerHTML = '<span><svg viewBox="0 0 24 24" fill="none"><path d="M12 4.6A7.4 7.4 0 1 0 19.4 12" stroke="#000" stroke-width="2.5" stroke-linecap="round"/><path d="M11.6 .9v7.4l5.2-3.7z" fill="#000" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/></svg></span>';
      var m = 'url("data:image/svg+xml,' + encodeURIComponent(rond.querySelector("svg").outerHTML.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"')) + '") center/100% 100% no-repeat', sp = rond.firstChild;
      sp.innerHTML = ""; sp.style.webkitMask = m; sp.style.mask = m;
      document.body.appendChild(rond);
    }
    rond.className = ""; rond.style.transform = "translateY(" + (d - 50) + "px)";
    rond.firstChild.style.transform = "rotate(" + d * 6 + "deg)"; rond.style.opacity = Math.min(1, d / SEUIL + .25);
  }
  function range() { if (rond) { rond.className = "lache"; rond.style.transform = "translateY(-60px)"; } }
  document.addEventListener("touchstart", function (e) {
    suit = e.touches.length === 1 && possible(e.target); tire = false; d = 0;
    if (suit) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }
  }, { passive: true });
  document.addEventListener("touchmove", function (e) {
    if (!suit) return;
    var dx = Math.abs(e.touches[0].clientX - x0), dy = e.touches[0].clientY - y0;
    if (e.touches.length > 1 || (!tire && (dy < -4 || dx > Math.max(10, dy)))) { suit = false; if (tire) range(); return; }
    if (!tire && dy < 12) return;
    tire = true; if (e.cancelable) e.preventDefault();
    d = Math.max(0, Math.min(130, (dy - 12) * .5)); pose();
  }, { passive: false });
  document.addEventListener("touchend", function () {
    if (!suit || !tire) return; suit = tire = false;
    if (d < SEUIL) return range();
    parti = true; d = SEUIL; pose(); rond.style.opacity = 1; rond.firstChild.style.transform = ""; rond.className = "va"; try { sessionStorage.setItem("carnet-roue", Date.now()); } catch (_) {}
    // la roue tourne pendant que la nouvelle version arrive, s'il y en a une (25 s au plus), puis l'app se recharge dessus
    var fait = false, va = function () { if (!fait) { fait = true; location.reload(); } }, t0 = Date.now();
    Promise.resolve(window.__majCarnetML && window.__majCarnetML()).then(function () { setTimeout(va, Math.max(0, 350 - (Date.now() - t0))); }, va); setTimeout(va, 25000);
  }, { passive: true });
  document.addEventListener("touchcancel", function () { suit = tire = false; range(); }, { passive: true });
})();
