// Bas universel des rangs joyaux (Diamant, Emerald, Ruby) : mêmes tailles que le Saphir (08/11)
var BAS_U_CFG = {"Diamant": {"cen": {"barH": [49.9, 63.7], "diamant": [50.1, 69.8], "barB": [50.1, 75.9], "rondC": [50.0, 81.8], "rondG": [42.2, 81.9], "rondD": [57.8, 81.9], "triG": [21.8, 69.8], "triD": [78.1, 69.8], "petitG": [21.9, 63.5], "petitD": [78.1, 63.5]}, "gem": "diamant", "sel": ".sol.diamant", "petH": ["petitG", "petitD"], "petB": null, "triH": null, "slam": 2.5, "glow": "140,200,255", "gc": "200,230,255"}, "Emerald": {"cen": {"barH": [49.9, 65.9], "gem": [50.0, 72.4], "barB": [49.9, 79.0], "rondC": [50.1, 85.0], "rondG": [42.3, 84.8], "rondD": [57.7, 84.8], "triG": [21.9, 72.3], "triD": [78.1, 72.3], "petitHG": [21.9, 66.6], "petitHD": [78.1, 66.6], "petitBG": [21.9, 78.5], "petitBD": [78.1, 78.5]}, "gem": "gem", "sel": ".sol.emerald", "petH": ["petitHG", "petitHD"], "petB": ["petitBG", "petitBD"], "triH": null, "slam": 2.8, "glow": "80,255,140", "gc": "180,255,210"}, "Ruby": {"cen": {"triH": [50.1, 65.6], "barH": [49.9, 70.4], "gem": [50.0, 76.8], "barB": [50.0, 83.1], "rondC": [50.0, 89.5], "rondG": [42.4, 89.3], "rondD": [57.8, 89.3], "triG": [21.9, 76.7], "triD": [78.1, 76.6], "petitHG": [21.7, 70.2], "petitHD": [78.3, 70.2], "petitBG": [21.7, 83.3], "petitBD": [78.3, 83.3]}, "gem": "gem", "sel": ".sol.ruby", "petH": ["petitHG", "petitHD"], "petB": ["petitBG", "petitBD"], "triH": "triH", "slam": 3.1, "glow": "255,80,110", "gc": "255,190,205"}};
var BAS_U_PIECES = {"Diamant": {"haut": "rangs/diam_p_haut.webp", "barH": "rangs/diam_p_barH.webp", "diamant": "rangs/diam_p_diamant.webp", "barB": "rangs/diam_p_barB.webp", "rondC": "rangs/diam_p_rondC.webp", "rondG": "rangs/diam_p_rondG.webp", "rondD": "rangs/diam_p_rondD.webp", "triG": "rangs/diam_p_triG.webp", "triD": "rangs/diam_p_triD.webp", "petitG": "rangs/diam_p_petitG.webp", "petitD": "rangs/diam_p_petitD.webp"}, "Emerald": {"haut": "rangs/emer_p_haut.webp", "barH": "rangs/emer_p_barH.webp", "gem": "rangs/emer_p_gem.webp", "barB": "rangs/emer_p_barB.webp", "rondC": "rangs/emer_p_rondC.webp", "rondG": "rangs/emer_p_rondG.webp", "rondD": "rangs/emer_p_rondD.webp", "triG": "rangs/emer_p_triG.webp", "triD": "rangs/emer_p_triD.webp", "petitHG": "rangs/emer_p_petitHG.webp", "petitHD": "rangs/emer_p_petitHD.webp", "petitBG": "rangs/emer_p_petitBG.webp", "petitBD": "rangs/emer_p_petitBD.webp"}, "Ruby": {"haut": "rangs/ruby_p_haut.webp", "triH": "rangs/ruby_p_triH.webp", "barH": "rangs/ruby_p_barH.webp", "gem": "rangs/ruby_p_gem.webp", "barB": "rangs/ruby_p_barB.webp", "rondC": "rangs/ruby_p_rondC.webp", "rondG": "rangs/ruby_p_rondG.webp", "rondD": "rangs/ruby_p_rondD.webp", "triG": "rangs/ruby_p_triG.webp", "triD": "rangs/ruby_p_triD.webp", "petitHG": "rangs/ruby_p_petitHG.webp", "petitHD": "rangs/ruby_p_petitHD.webp", "petitBG": "rangs/ruby_p_petitBG.webp", "petitBD": "rangs/ruby_p_petitBD.webp"}};
var BAS_U_ET = {"Diamant": [[50.04, 16.75, 0.6], [50.04, 27.34, 0.6], [36.27, 30.09, 0.6], [63.81, 30.09, 0.6], [26.38, 42.94, 0.6], [73.7, 42.94, 0.6], [46.17, 36.82, 0.6], [50.1, 69.8, 0.6], [21.8, 69.8, 0.6], [78.1, 69.8, 0.6], [42.2, 81.9, 0.6], [50.0, 81.8, 0.6], [57.8, 81.9, 0.6]], "Emerald": [[50.0, 16.5, 0.6], [25.5, 33.93, 0.6], [74.5, 33.93, 0.6], [43.5, 29.72, 0.6], [50.0, 47.89, 0.6], [50.0, 54.58, 0.6], [20.6, 60.94, 0.6], [79.4, 60.94, 0.6], [50.0, 72.4, 0.6], [21.9, 72.3, 0.6], [78.1, 72.3, 0.6], [42.3, 84.8, 0.6], [50.1, 85.0, 0.6], [57.7, 84.8, 0.6]], "Ruby": [[49.96, 25.97, 0.6], [29.93, 39.52, 0.6], [69.98, 39.52, 0.6], [45.22, 37.83, 0.6], [49.96, 51.6, 0.6], [49.66, 55.4, 0.6], [19.38, 59.36, 0.6], [80.53, 59.36, 0.6], [36.34, 41.35, 0.6], [63.57, 41.35, 0.6], [50.0, 76.8, 0.6], [21.9, 76.7, 0.6], [78.1, 76.6, 0.6], [42.4, 89.3, 0.6], [50.0, 89.5, 0.6], [57.8, 89.3, 0.6], [50.1, 65.6, 0.6]]};

function BAS_U(tl, el, q, G, gerbe, RG, cle){
  var C = BAS_U_CFG[cle], c = C.cen;
  var sr = el.querySelector(".ru-solo "+C.sel), sq = function(k){ return sr.querySelector(".dp-"+k); };
  var ps = function(k){ var r = sr.getBoundingClientRect(); return {x:r.left+r.width*c[k][0]/100, y:r.top+r.height*c[k][1]/100}; };
  var o = function(k){ return c[k][0]+"% "+c[k][1]+"%"; };
  var hautS = sr.querySelectorAll(":scope > img:first-child, :scope > .lum, :scope > .omb"), etS = sr.querySelectorAll(".etin");
  var cles = ["rondG","rondC","rondD",C.gem,"barH","barB","triG","triD"].concat(C.petH, C.petB||[], C.triH?[C.triH]:[]);
  var basS = cles.map(sq);
  var EX = function(p){ var r={duration:0.5, ease:"expo.out", immediateRender:false}; for (var k in p) r[k]=p[k]; return r; };
  tl.set(q(".ru-solo"), {opacity:1}, 0); tl.set(basS, {opacity:0}, 0); tl.set(hautS, {opacity:0}, 0); tl.set(etS, {opacity:0, visibility:"hidden"}, 0);
  // 1) les trois ronds
  ["rondG","rondC","rondD"].forEach(function(k, i){
    tl.fromTo(sq(k), {opacity:0, scale:0, transformOrigin:o(k)}, {opacity:1, scale:1.18, duration:0.34, ease:"back.out(2.4)", immediateRender:false}, 0.3+i*0.06);
    tl.to(sq(k), {scale:1, duration:0.2}, 0.64+i*0.06); });
  tl.call(function(){ var p = ps("rondC"); gerbe(p.x, p.y, 18, 180); }, null, 0.4);
  // 2) la gemme se pose
  tl.fromTo(sq(C.gem), {opacity:0, scale:0, transformOrigin:o(C.gem)}, {opacity:1, scale:1.1, duration:0.32, ease:"back.out(2.2)", immediateRender:false}, 0.55);
  tl.to(sq(C.gem), {scale:1, duration:0.2}, 0.87);
  tl.call(function(){ var p = ps(C.gem); gerbe(p.x, p.y, 16, 170); }, null, 0.65);
  // 3) les barres sortent de la gemme
  var dh = c[C.gem][1]-c.barH[1], db = c[C.gem][1]-c.barB[1];
  tl.fromTo(sq("barH"), {opacity:0, yPercent:dh, scaleX:.4, transformOrigin:o("barH")}, EX({opacity:1, yPercent:0, scaleX:1, duration:0.45}), 0.85);
  tl.fromTo(sq("barB"), {opacity:0, yPercent:db, scaleX:.4, transformOrigin:o("barB")}, EX({opacity:1, yPercent:0, scaleX:1, duration:0.45}), 0.85);
  tl.call(function(){ var a = ps("barH"), b = ps("barB"); gerbe(a.x, a.y, 8, 140); gerbe(b.x, b.y, 8, 140); }, null, 0.93);
  // 4) les grands triangles sortent sur les côtés
  var dx = (50-c.triG[0])*0.55;
  tl.fromTo(sq("triG"), {opacity:0, xPercent:dx, scale:.55, transformOrigin:o("triG")}, EX({opacity:1, xPercent:0, scale:1}), 1.2);
  tl.fromTo(sq("triD"), {opacity:0, xPercent:-dx, scale:.55, transformOrigin:o("triD")}, EX({opacity:1, xPercent:0, scale:1}), 1.26);
  tl.call(function(){ var a = ps("triG"), b = ps("triD"); gerbe(a.x, a.y, 10, 160); gerbe(b.x, b.y, 10, 160); }, null, 1.32);
  // 5) les petits triangles au-dessus des grands, en diagonale
  var py = c.triG[1]-c[C.petH[0]][1];
  tl.fromTo(sq(C.petH[0]), {opacity:0, xPercent:6, yPercent:py, scale:.4, transformOrigin:o(C.petH[0])}, EX({opacity:1, xPercent:0, yPercent:0, scale:1}), 1.5);
  tl.fromTo(sq(C.petH[1]), {opacity:0, xPercent:-6, yPercent:py, scale:.4, transformOrigin:o(C.petH[1])}, EX({opacity:1, xPercent:0, yPercent:0, scale:1}), 1.56);
  tl.call(function(){ var a = ps(C.petH[0]), b = ps(C.petH[1]); gerbe(a.x, a.y, 10, 160); gerbe(b.x, b.y, 10, 160); }, null, 1.62);
  // 6) les petits triangles en dessous des grands
  if (C.petB){
    var pb = c.triG[1]-c[C.petB[0]][1];
    tl.fromTo(sq(C.petB[0]), {opacity:0, xPercent:6, yPercent:pb, scale:.4, transformOrigin:o(C.petB[0])}, EX({opacity:1, xPercent:0, yPercent:0, scale:1}), 1.8);
    tl.fromTo(sq(C.petB[1]), {opacity:0, xPercent:-6, yPercent:pb, scale:.4, transformOrigin:o(C.petB[1])}, EX({opacity:1, xPercent:0, yPercent:0, scale:1}), 1.86);
    tl.call(function(){ var a = ps(C.petB[0]), b = ps(C.petB[1]); gerbe(a.x, a.y, 10, 160); gerbe(b.x, b.y, 10, 160); }, null, 1.92);
  }
  // 7) Ruby : le triangle du haut tombe et se pose sur la barre
  if (C.triH){
    tl.fromTo(sq(C.triH), {opacity:0, yPercent:-6, scale:1.6, transformOrigin:o(C.triH), filter:"blur(6px) brightness(2)"}, {opacity:1, yPercent:0, scale:1, filter:"blur(0px) brightness(1)", duration:0.28, ease:"power4.in", immediateRender:false}, 1.85);
    tl.fromTo(sq("barH"), {y:0}, {keyframes:[{y:3,duration:.05},{y:-1,duration:.06},{y:0,duration:.08}], immediateRender:false}, 2.13);
    tl.call(function(){ var p = ps(C.triH); gerbe(p.x, p.y+10, 16, 200, C.gc); }, null, 2.13);
  }
  // 8) tension, puis le haut claque
  var tSlam = C.slam;
  tl.fromTo(q(".ru-rays"), {opacity:0, scale:.7}, {opacity:.8, scale:1, duration:0.7, ease:"power2.in"}, tSlam-0.7);
  tl.fromTo(basS, {filter:"brightness(1) drop-shadow(0px 0px 0px rgba("+C.glow+",0))"}, {filter:"brightness(1.35) drop-shadow(0px 0px 10px rgba("+RG+",0.8))", duration:0.6, ease:"power2.in", immediateRender:false}, tSlam-0.65);
  tl.fromTo(q(".ru-scene"), {x:0}, {x:1.5, duration:0.05, repeat:11, yoyo:true, ease:"none"}, tSlam-0.6);
  tl.fromTo(hautS, {opacity:0, scale:1.9, transformOrigin:"50% 30%", filter:"blur(10px) brightness(2.2)"}, {opacity:1, scale:1, filter:"blur(0px) brightness(1)", duration:0.2, ease:"power4.in", immediateRender:false}, tSlam-0.2);
  tl.to(hautS, {duration:0.01, onComplete:function(){ G.set(hautS, {clearProps:"transform,filter"}); }}, tSlam+0.05);
  tl.to(basS, {filter:"brightness(1) drop-shadow(0px 0px 0px rgba("+C.glow+",0))", duration:0.9}, tSlam+0.05);
  tl.set(etS, {opacity:1, visibility:"visible"}, tSlam+1.2);
  return tSlam;
}
