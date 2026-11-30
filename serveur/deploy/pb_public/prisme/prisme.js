// Prisme (Légende) : logo, flammes et aura arc-en-ciel, passage de grade (09/11)
// La page prisme/anim.html porte toute l'animation (#boucle : logo vivant ; #passage : passage de grade synchronisé).
var PRISME_LOGO = "prisme/logo.webp", PRISME_ANIM = "prisme/anim.html";
function PRISME_SOL(src){ return '<span class="sol prisme"><img src="'+(src||PRISME_LOGO)+'" alt=""></span>'; }
(function(){
  // le passage attend que la page du logo soit prête : la timeline et les sons partent ensemble avec elle (téléphone : chargement plus long)
  var PR = {tl:null, win:null, sons:null, parti:false, garde:0};
  function part(){ if (PR.parti || !PR.tl) return; PR.parti = true; clearTimeout(PR.garde);
    if (PR.win) try{ PR.win.postMessage({prismeGo:0}, "*"); }catch(e){}
    PR.tl.play(); if (PR.sons) PR.sons(); }
  addEventListener("message", function(e){ if (e.data==="prisme-pret"){ PR.win = e.source; requestAnimationFrame(function(){ requestAnimationFrame(part); }); } });
  window.__PR = PR;
  function cadre(sol, mode){
    var f = document.createElement("iframe"); f.className = "prisme-fx"; f.src = PRISME_ANIM+"#"+mode; f.setAttribute("aria-hidden","true"); f.tabIndex = -1;
    f.style.visibility = "hidden";
    f.addEventListener("load", function(){ f.style.visibility = ""; sol.classList.add("vivant"); }); sol.appendChild(f); return f;
  }
  // passage de grade : le bas d'abord, la nouveauté (les ailes de cristal) en dernier, le haut claque à 3,7 s
  window.PRISME_PASSAGE = function(tl, el, q, G){
    PR.tl = tl; PR.win = null; PR.parti = false; PR.sons = null; tl.pause();
    PR.garde = setTimeout(part, 3000);
    var sol = el.querySelector(".ru-solo .sol.prisme");
    if (sol){ [].forEach.call(sol.querySelectorAll("iframe"), function(x){ x.remove(); }); sol.classList.remove("vivant"); sol.classList.add("passage"); cadre(sol, "passage"); }
    tl.set(q(".ru-solo"), {opacity:1}, 0);
    el.classList.add("ru-prisme");   // la page du logo a ses propres gerbes et braises, à la taille du logo : celles du Carnet sont masquées
    // le nom du rang : un seul dégradé arc-en-ciel sur tout le mot, qui défile (comme partout dans l'app), pas un dégradé par lettre
    var nom = q(".ru-nom"), chs = nom ? nom.querySelectorAll(".ch") : [];
    if (chs.length){ var t0n = performance.now();
      (function defile(){ if (!nom.isConnected || !el.offsetParent && el.hidden) return;
        var W = nom.scrollWidth || 1, d = ((performance.now()-t0n)/3000*W) % W;
        [].forEach.call(chs, function(c){ c.style.backgroundImage = "linear-gradient(90deg,#FF6B6B,#FFB347,#FFE066,#06D6A0,#4D96FF,#C77DFF,#FF6B6B)";
          c.style.backgroundSize = W+"px 100%"; c.style.backgroundRepeat = "repeat-x"; c.style.backgroundPosition = (d - c.offsetLeft)+"px 0"; });
        if (!el.hidden) requestAnimationFrame(defile); })(); }
    return 3.7;
  };
  // couverture : le logo vivant (pas dans l'échelle, qui garde le logo fixe ; pas pendant le passage)
  function scan(){
    if (!document.querySelector(".ru-solo .sol.prisme.passage")) [].forEach.call(document.querySelectorAll(".ru-prisme"), function(x){ x.classList.remove("ru-prisme"); });
    var enPassage = !!document.querySelector(".ru-solo .sol.prisme.passage") && document.querySelector(".ru-solo .sol.prisme.passage").offsetParent!==null;
    [].forEach.call(document.querySelectorAll(".sol.prisme"), function(s){
      var vu = s.offsetParent!==null, f = s.querySelector("iframe");
      if (s.closest(".elogo") || s.classList.contains("passage")){ if (f && !vu){ f.remove(); s.classList.remove("vivant"); } return; }
      if (enPassage && f){ f.remove(); s.classList.remove("vivant"); return; }   // un seul logo animé à la fois (téléphone)
      if (enPassage) return;
      if (vu && !f) cadre(s, "boucle");
      else if (!vu && f){ f.remove(); s.classList.remove("vivant"); }
    });
  }
  setInterval(scan, 250); document.addEventListener("visibilitychange", scan);
})();
// sons du passage Prisme (synthèse)
var TSLAM = 3.7;
function PRISME_SONS(ac, t0, out){
 if (window.__PR && !window.__PR.parti && !arguments[3]){ window.__PR.sons = function(){ PRISME_SONS(ac, ac.currentTime+0.03, out, true); }; return; }

 var nb=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate), d=nb.getChannelData(0); for(var i=0;i<d.length;i++) d[i]=Math.random()*2-1;
 var dst=ac.createGain(); dst.gain.value=.9; dst.connect(out);
 var rv=ac.createConvolver(), ir=ac.createBuffer(2,ac.sampleRate*2.2,ac.sampleRate);
 for(var c=0;c<2;c++){ var x=ir.getChannelData(c); for(var j=0;j<x.length;j++) x[j]=(Math.random()*2-1)*Math.pow(1-j/x.length,3); }
 rv.buffer=ir; var wet=ac.createGain(); wet.gain.value=.35; rv.connect(wet); wet.connect(dst);
 function env(g,t,a,v,dur){ g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(v,t+a); g.gain.exponentialRampToValueAtTime(0.0001,t+dur); }
 function bus(n){ n.connect(dst); n.connect(rv); }
 function bruit(t,dur,type,f0,f1,q,vol,att){ var s=ac.createBufferSource(); s.buffer=nb; var f=ac.createBiquadFilter(); f.type=type; f.Q.value=q;
  f.frequency.setValueAtTime(f0,t); f.frequency.exponentialRampToValueAtTime(f1,t+dur); var g=ac.createGain(); env(g,t,att||.003,vol,dur); s.connect(f); f.connect(g); bus(g); s.start(t); s.stop(t+dur+.05); }
 function metal(t,f0,dur,vol){ [1,2.76,5.4,8.93,13.3].forEach(function(r,i){ var o=ac.createOscillator(); o.type='sine'; o.frequency.value=f0*r*(1+(Math.random()-.5)*.01);
  var g=ac.createGain(); env(g,t,.002,vol/(1+i*.7),dur/(1+i*.4)); o.connect(g); bus(g); o.start(t); o.stop(t+dur); }); bruit(t,.08,'highpass',4000,8000,.7,vol*.8); }
 function boom(t,f,dur,vol){ var o=ac.createOscillator(); o.type='sine'; o.frequency.setValueAtTime(f*2.2,t); o.frequency.exponentialRampToValueAtTime(f,t+.08);
  var ws=ac.createWaveShaper(), cu=new Float32Array(256); for(var i=0;i<256;i++){var x=i/128-1;cu[i]=Math.tanh(x*2.5);} ws.curve=cu;
  var g=ac.createGain(); env(g,t,.004,vol,dur); o.connect(ws); ws.connect(g); g.connect(dst); o.start(t); o.stop(t+dur); }
 function swish(t,dur,vol){ bruit(t,dur,'bandpass',600,5000,1.4,vol,dur*.6); }
 function cristal(t,vol){ [1568,2093,2637,3136].forEach(function(f,i){ var o=ac.createOscillator(); o.type='sine'; o.frequency.value=f*(1+i*.003);
  var g=ac.createGain(); env(g,t+i*.03,.003,vol/(1+i*.5),1.4); o.connect(g); bus(g); o.start(t+i*.03); o.stop(t+1.6); }); }
 function montee(t,dur){ var o=ac.createOscillator(); o.type='sawtooth'; o.frequency.setValueAtTime(50,t); o.frequency.exponentialRampToValueAtTime(140,t+dur);
  var lp=ac.createBiquadFilter(); lp.type='lowpass'; lp.frequency.setValueAtTime(200,t); lp.frequency.exponentialRampToValueAtTime(1400,t+dur);
  var g=ac.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.25,t+dur); g.gain.exponentialRampToValueAtTime(.0001,t+dur+.05);
  o.connect(lp); lp.connect(g); g.connect(dst); o.start(t); o.stop(t+dur+.1); bruit(t,dur,'bandpass',300,3000,.8,.12,dur*.9); }
 function halo(t){ [220,277.18,329.63,440,554.37,659.25,880,1108.7].forEach(function(f,i){ [-7,7].forEach(function(dt){
  var o=ac.createOscillator(); o.type=i<3?'sawtooth':'sine'; o.frequency.value=f; o.detune.value=dt;
  var lp=ac.createBiquadFilter(); lp.type='lowpass'; lp.frequency.setValueAtTime(500,t); lp.frequency.exponentialRampToValueAtTime(3200,t+.6); lp.frequency.exponentialRampToValueAtTime(800,t+3.2);
  var g=ac.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.045/(1+i*.25),t+.2); g.gain.exponentialRampToValueAtTime(.0001,t+3.4);
  o.connect(lp); lp.connect(g); bus(g); o.start(t); o.stop(t+3.5); }); }); bruit(t,2.8,'bandpass',3000,9000,.7,.07,.25); }
 metal(t0+.3,300,1,.22); boom(t0+.3,64,.5,.35);                     // ronds
 cristal(t0+.55,.12); boom(t0+.55,56,.5,.35);                        // prisme
 swish(t0+.85,.16,.5);                                               // barres
 swish(t0+1.2,.18,.55);                                              // grands triangles
 swish(t0+1.5,.16,.45); swish(t0+1.8,.16,.45);                       // petits triangles
 swish(t0+1.95,.18,.55); metal(t0+2.23,320,1,.2); boom(t0+2.23,70,.45,.35);   // triangle du haut
 swish(t0+2.35,.16,.5); metal(t0+2.5,360,1,.2); boom(t0+2.5,76,.45,.35);      // triangle du bas
 bruit(t0+2.75,.7,'bandpass',300,6000,1.1,.45,.08); cristal(t0+2.85,.1); boom(t0+2.8,48,.8,.5); // ailes de cristal (nouveauté)
 montee(t0+3.05,.65);
 boom(t0+TSLAM,40,2,.95); bruit(t0+TSLAM,1.4,'lowpass',1000,70,.7,.4,.004);     // le haut claque
 halo(t0+TSLAM-.02); boom(t0+TSLAM+.35,33,2,.6);
 bruit(t0+TSLAM+.33,.75,'bandpass',500,7000,1.1,.4,.06);
 for(var k=0;k<16;k++) bruit(t0+TSLAM+.4+k*.08+Math.random()*.04,.035,'bandpass',2500+Math.random()*4000,1800+Math.random()*2000,4,.05+Math.random()*.04,.002);
 cristal(t0+TSLAM+.4,.1);
}
