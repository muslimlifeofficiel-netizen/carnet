/* Phrase motivante du tableau de bord (Sami, 23/11).
   Une phrase tirée à chaque ouverture, juste au-dessus du résumé ML.
   Tirage pseudo-aléatoire sans répétition avant d'avoir vu les 32. */
(function(){
  var PHRASES = [
    "La discipline, c'est y aller même sans envie.",
    "N'attends pas d'avoir envie. Commence.",
    "Ton corps de demain se construit aujourd'hui.",
    "L'effort fait mal un moment. Le regret fait mal longtemps.",
    "Personne ne le fera à ta place.",
    "Ce que tu fais quand personne ne regarde, c'est toi.",
    "Les excuses ne te font pas évoluer.",
    "Choisis l'effort aujourd'hui, tu seras plus fort demain.",
    "Chaque répétition compte, même celle que personne ne voit.",
    "Fatigué ? Fais-le quand même.",
    "Le plus dur, c'est de commencer. Alors commence.",
    "La régularité finit toujours par battre le talent.",
    "Un objectif sans régularité reste un rêve.",
    "Ton corps change avec des actes, pas avec des paroles.",
    "Le jour parfait pour commencer, c'est maintenant.",
    "Personne ne regrette une séance faite.",
    "L'effort te construit. La régularité te fait durer.",
    "La faim passe. Le résultat reste.",
    "Ton premier adversaire, c'est toi.",
    "Tiens les promesses que tu te fais.",
    "Une journée faite vaut mieux qu'une semaine prévue.",
    "Chaque jour validé est une preuve de plus.",
    "Plus tu tiens, plus c'est facile de tenir.",
    "Tu deviens ce que tu répètes.",
    "Force-toi aujourd'hui pour être libre demain.",
    "Fais aujourd'hui ce dont tu seras fier demain.",
    "Une séance imparfaite vaut mieux qu'une séance jamais faite.",
    "Avance tout doucement, chaque jour.",
    "Sors du doux mensonge. Affronte l'amère vérité.",
    "Être et durer : sois là aujourd'hui, et tiens dans le temps.",
    "Celui qui abandonne une fois abandonnera toute sa vie.",
    "Abandonner une fois, c'est apprendre à abandonner."
  ];
  var CLE = "carnet-phrases-v1";

  function melange(n){
    var a = []; for (var i = 0; i < n; i++) a.push(i);
    for (var j = n - 1; j > 0; j--){ var k = Math.floor(Math.random() * (j + 1)); var t = a[j]; a[j] = a[k]; a[k] = t; }
    return a;
  }

  function tirer(){
    var etat = null;
    try { etat = JSON.parse(localStorage.getItem(CLE) || "null"); } catch(e){}
    if (!etat || !Array.isArray(etat.ordre) || etat.ordre.length !== PHRASES.length || !(etat.i < PHRASES.length)){
      var dernier = etat && Array.isArray(etat.ordre) ? etat.ordre[etat.ordre.length - 1] : -1;
      var ordre = melange(PHRASES.length);
      if (ordre[0] === dernier && ordre.length > 1){ var t = ordre[0]; ordre[0] = ordre[1]; ordre[1] = t; }
      etat = { ordre: ordre, i: 0 };
    }
    var idx = etat.ordre[etat.i];
    etat.i += 1;
    try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch(e){}
    return PHRASES[idx] || PHRASES[0];
  }

  // Les guillemets collent au texte : la boîte prend la largeur de la ligne la plus longue.
  function serrer(s){
    try {
      s.style.width = "";
      var r = document.createRange(); r.selectNodeContents(s.firstChild || s);
      var max = 0, rects = r.getClientRects();
      for (var i = 0; i < rects.length; i++) if (rects[i].width > max) max = rects[i].width;
      if (max > 0){ var cs = getComputedStyle(s); var dispo = s.parentNode.clientWidth - 16; s.style.width = Math.min(dispo, Math.ceil(max + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 1)) + "px"; }
    } catch(e){}
  }

  // Étoile du guillemet du bas posée sur le dessin réel du « ” » (Sami, 23/11 : « mal posée, vérifie à chaque fois »).
  // L'encre du caractère est mesurée dans la police que l'appareil utilise vraiment (elle change d'un téléphone à l'autre),
  // puis l'étoile est centrée sur la tête de la virgule de droite, là où la lumière accroche.
  function placerEtoile(s){
    try {
      var e = s.querySelector(".pmEc.b"); if (!e) return;
      var cs = getComputedStyle(s, "::after");
      var fs = parseFloat(cs.fontSize) || 54, lh = parseFloat(cs.lineHeight); if (!(lh > 0)) lh = fs;
      var c = document.createElement("canvas").getContext("2d");
      c.font = "normal " + cs.fontWeight + " " + fs + "px " + cs.fontFamily;
      var m = c.measureText("”");
      var fa = m.fontBoundingBoxAscent, fd = m.fontBoundingBoxDescent;
      if (!(fa > 0)) { fa = fs * 0.9; fd = fs * 0.22; }
      var W = s.offsetWidth, H = s.offsetHeight;
      var bas = parseFloat(cs.bottom) || 0, droite = parseFloat(cs.right) || 0;
      var boiteG = W - droite - m.width, boiteH = H - bas - lh;
      var ligneBase = boiteH + (lh - (fa + fd)) / 2 + fa;
      var g = boiteG - m.actualBoundingBoxLeft, d = boiteG + m.actualBoundingBoxRight;
      var h = ligneBase - m.actualBoundingBoxAscent, b = ligneBase + m.actualBoundingBoxDescent;
      var cx = d - (d - g) * 0.22, cy = h + (b - h) * 0.28;
      var t = e.offsetWidth || 22;
      e.style.right = "auto"; e.style.bottom = "auto";
      e.style.left = Math.round(cx - t / 2) + "px"; e.style.top = Math.round(cy - t / 2) + "px";
    } catch(err){}
  }

  function poser(){
    var el = document.getElementById("phraseML");
    if (!el) return;
    var s = document.createElement("span");
    s.className = "pm";
    s.textContent = tirer();
    el.textContent = "";
    el.appendChild(s);
    // Éclats étoilés sur les guillemets (CSS : dès Bronze).
    ["h","b"].forEach(function(c){ var e = document.createElement("i"); e.className = "pmEc " + c; e.setAttribute("aria-hidden","true"); s.appendChild(e); });
    serrer(s); placerEtoile(s);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ serrer(s); placerEtoile(s); });
    var t; window.addEventListener("resize", function(){ clearTimeout(t); t = setTimeout(function(){ serrer(s); placerEtoile(s); }, 150); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", poser);
  else poser();
})();
