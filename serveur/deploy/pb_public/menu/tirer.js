/* Tirer l'écran vers le bas pour recharger (Sami, 25/12/2026 : « un moyen de refresh l'app facilement, comme avant »).
   Chrome le fait tout seul ; l'app Android et l'app installée sur iPhone, non : seulement pour elles.
   Seulement sur le tableau de bord, tout en haut, sans fenêtre ouverte : ailleurs, recharger ferait perdre ce qui est en train d'être écrit. */
(function () {
  if (!window.CarnetNatif && !navigator.standalone) return;
  var SEUIL = 80, x0, y0, d = 0, suit = false, tire = false, rond = null, parti = false;
  var st = document.createElement("style");
  st.textContent = '#tirerML{position:fixed;z-index:8000;top:0;left:50%;width:44px;height:44px;margin-left:-22px;border-radius:50%;background:#1D1D1B;box-shadow:0 4px 18px rgba(0,0,0,.45);display:grid;place-items:center;pointer-events:none;transform:translateY(-60px)}' +
    '#tirerML svg{width:26px;height:26px}#tirerML.lache{transition:transform .25s}#tirerML.va svg{animation:tirerML .8s linear infinite}@keyframes tirerML{to{transform:rotate(360deg)}}';
  document.head.appendChild(st);
  function fixe(e) { for (; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).position === "fixed") return true; return false; }
  function possible(e) {
    var a = document.getElementById("vueAccueil"), f = document.activeElement;
    return !parti && a && !a.hidden && a.getClientRects().length && (window.scrollY || document.documentElement.scrollTop) <= 0 && !fixe(e) && !(f && /^(INPUT|TEXTAREA)$/.test(f.tagName));
  }
  function pose() {
    if (!rond) {
      rond = document.createElement("div"); rond.id = "tirerML"; rond.setAttribute("aria-hidden", "true");
      rond.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.6" stroke-linecap="round"><path stroke="#F6F4EF" d="M20 12a8 8 0 0 1-4 6.93"/><path stroke="#E3B544" d="M12.6 20A8 8 0 0 1 5.1 16"/><path stroke="#A27BFF" d="M4 12a8 8 0 0 1 13.7-5.6"/></svg>';
      document.body.appendChild(rond);
    }
    rond.className = ""; rond.style.transform = "translateY(" + (d - 50) + "px)";
    rond.firstChild.style.transform = "rotate(" + d * 3 + "deg)"; rond.style.opacity = Math.min(1, d / SEUIL + .25);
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
    parti = true; d = SEUIL; pose(); rond.style.opacity = 1; rond.firstChild.style.transform = ""; rond.className = "va";
    setTimeout(function () { location.reload(); }, 350);
  }, { passive: true });
  document.addEventListener("touchcancel", function () { suit = tire = false; range(); }, { passive: true });
})();
