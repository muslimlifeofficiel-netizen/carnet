// Saphir (Grand Master) : logo, ailes de flammes, pièces du passage (08/11)
var SAPHIR_AILES = "saphir/ailes.webp";
var SAPHIR_ET = [[50.0, 14.43, 0.6], [28.89, 29.9, 0.6], [71.11, 29.9, 0.6], [44.72, 25.57, 0.6], [50.0, 41.24, 0.6], [50.0, 44.85, 0.6], [25.0, 51.55, 0.6], [75.0, 51.55, 0.6], [50.0, 54.64, 0.6], [49.97, 69.33, 0.6], [49.97, 89.87, 0.6], [49.97, 79.6, 0.6], [21.82, 79.6, 0.6], [78.13, 79.6, 0.6], [49.97, 96.06, 0.6], [42.26, 96.06, 0.6], [57.69, 96.06, 0.6]];
var SAPHIR_PIECES = {"triH": "saphir/p_triH.webp", "barH": "saphir/p_barH.webp", "gem": "saphir/p_gem.webp", "barB": "saphir/p_barB.webp", "triB": "saphir/p_triB.webp", "rondC": "saphir/p_rondC.webp", "rondG": "saphir/p_rondG.webp", "rondD": "saphir/p_rondD.webp", "triG": "saphir/p_triG.webp", "triD": "saphir/p_triD.webp", "petitHG": "saphir/p_petitHG.webp", "petitBG": "saphir/p_petitBG.webp", "petitHD": "saphir/p_petitHD.webp", "petitBD": "saphir/p_petitBD.webp", "haut": "saphir/p_haut.webp"};
var SaphirFX = (function(){
    var W=720, H=970, OY=0, HF=1, etat=0, cF, cA, gF, gA, uF, uA, t0=0;
    var VS='attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0,1);}';
    var FSF="precision highp float;varying vec2 v;uniform sampler2D T;uniform float t;uniform vec4 fl4[45];uniform vec4 ph[18];\nfloat h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}\nfloat fbm(vec2 p){float s=0.,a=.5;for(int k=0;k<4;k++){s+=a*n(p);p*=2.03;a*=.5;}return s;}\nfloat ease(float x){x=clamp(x,0.,1.);return x*x*(3.-2.*x);}\nvoid main(){\n vec2 asp=vec2(1.,1.3472);\n vec2 P=v*asp;\n float bg=.12;\n float wsum=bg; float V=bg; float edgeG=0.; float frontG=0.; vec2 disp=vec2(0.);\n for(int i=0;i<18;i++){\n  float best=1e9,sb=0.,tot=0.,run=0.;vec2 tan=vec2(1.,0.);\n  for(int k=0;k<4;k++){vec2 a=(mix(fl4[(i*5+k)/2].xy,fl4[(i*5+k)/2].zw,mod(float(i*5+k),2.)))*asp,b=(mix(fl4[(i*5+k+1)/2].xy,fl4[(i*5+k+1)/2].zw,mod(float(i*5+k+1),2.)))*asp;tot+=length(b-a);}\n  for(int k=0;k<4;k++){\n   vec2 a=(mix(fl4[(i*5+k)/2].xy,fl4[(i*5+k)/2].zw,mod(float(i*5+k),2.)))*asp,b=(mix(fl4[(i*5+k+1)/2].xy,fl4[(i*5+k+1)/2].zw,mod(float(i*5+k+1),2.)))*asp;vec2 ab=b-a;float L=length(ab);\n   float u=clamp(dot(P-a,ab)/(L*L),0.,1.);float d=length(P-a-ab*u);\n   if(d<best){best=d;sb=(run+u*L)/tot;tan=ab/L;}\n   run+=L;\n  }\n  float w=exp(-pow(best/mix(.09,.05,sb),2.));\n  vec2 perp=vec2(-tan.y,tan.x);\n  float cross=dot(P-(mix(fl4[(i*5)/2].xy,fl4[(i*5)/2].zw,mod(float(i*5),2.)))*asp,perp);\n  // bruit de flamme qui coule du logo vers la pointe (propre \u00e0 chaque flamme)\n  float nz=fbm(vec2(sb*6.-t*1.8*ph[i].z,cross*24.+float(i)*7.3));\n  float e=(nz-.5)*.35;\n  // cycle solo : apparition (du logo vers la pointe) -> br\u00fble -> disparition (la flamme se d\u00e9tache vers la pointe)\n  float c=fract(t/ph[i].x+ph[i].y);\n  float head=ease(c/.38)*1.35-.1;\n  float tail=ease((c-.72)/.28)*1.5-.15;\n  float x=sb+e;\n  float vis=smoothstep(head+.03,head-.03,x)*smoothstep(tail-.03,tail+.03,x);\n  if(c<.72)vis=smoothstep(head+.03,head-.03,x);\n  V+=w*vis; wsum+=w;\n  // liser\u00e9 lumineux sur le bord qui avance (apparition) et sur le bord qui se consume (disparition)\n  float fA=exp(-pow((x-head)/.05,2.))*step(c,.45);\n  float fB=exp(-pow((x-tail)/.05,2.))*step(.72,c);\n  frontG+=w*fA; edgeG+=w*fB;\n  // la flamme vit : ondule, et sa pointe l\u00e8che vers le haut\n  float sway=sin(6.2831*(t*ph[i].w-sb*1.2)+float(i)*1.9)*.022*sb*sb\n            +(fbm(vec2(t*1.3+float(i),sb*3.))-.5)*.02*sb;\n  float lick=(fbm(vec2(cross*20.,sb*5.-t*2.2+float(i)))-.5)*.03*sb*sb;\n  disp+=w*(perp*sway+vec2(0.,lick));\n }\n V/=wsum;frontG/=wsum;edgeG/=wsum;disp/=wsum;disp/=asp;\n // flicker vertical l\u00e9ger\n float f1=fbm(vec2(v.x*10.,v.y*12.+t*1.6));\n vec4 wing=texture2D(T,v-disp+vec2(0.,(f1-.5)*.006));\n // apparition franche : pas de demi-transparence (sinon les traits blancs deviennent gris)\n float on=smoothstep(.25,.75,V);\n float flick=.92+.16*fbm(vec2(v.x*6.,v.y*7.+t*2.));\n vec3 col=wing.rgb*flick;\n col+=vec3(.82,.9,1.)*(frontG*1.8+edgeG*1.3)*wing.a;\n vec3 ghost=wing.rgb*vec3(.22,.30,.85)*.55;   // flamme \u00e9teinte : reflet bleu nuit, jamais gris (v11)\n gl_FragColor=vec4(min(mix(ghost,col*1.12,on),1.),wing.a*mix(.85,1.,on));\n}", FSA="precision highp float;varying vec2 v;uniform sampler2D T;uniform float t;\nfloat h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\nfloat n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);\n return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),\n            mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}\nfloat fbm(vec3 p){float s=0.,a=.5;for(int k=0;k<5;k++){s+=a*n(p);p*=2.1;a*=.5;}return s;}\nvoid main(){\n // Turbulent Displace (taille petite, complexit\u00e9 haute) qui monte + \u00e9volution\n vec3 q=vec3(v.x*22.,v.y*22.+t*1.1,t*.3);\n vec2 d=vec2(fbm(q)-.5,fbm(q+vec3(4.1,2.3,7.7))-.5);\n float R=texture2D(T,v+d*.05+vec2(0.,.01)).r;\n // d\u00e9coupe en taches : bruit fin qui d\u00e9file vers le haut\n float m=fbm(vec3(v.x*15.,v.y*12.+t*1.0,t*.4));\n float m2=fbm(vec3(v.x*40.,v.y*34.+t*1.6,t*.6));\n float k=m*1.05+m2*.35-(1.-R)*.75;\n float o1=smoothstep(.48,.53,k)*step(.02,R),o2=smoothstep(.58,.62,k),o3=smoothstep(.70,.74,k);\n vec3 c=vec3(.35,.55,1.);\n c=mix(c,vec3(.65,.8,1.),o2);\n c=mix(c,vec3(.9,.95,1.),o3);\n gl_FragColor=vec4(c,o1);\n}", FLAMES=[[[0.47129, 0.12331], [0.46737, 0.09551], [0.46345, 0.06746], [0.45953, 0.03917], [0.45561, 0.01064]], [[0.52871, 0.12331], [0.53263, 0.09551], [0.53655, 0.06746], [0.54047, 0.03917], [0.54439, 0.01064]], [[0.39381, 0.16304], [0.37082, 0.12755], [0.34784, 0.09105], [0.32485, 0.05353], [0.30187, 0.01499]], [[0.60619, 0.16304], [0.62918, 0.12755], [0.65216, 0.09105], [0.67515, 0.05353], [0.69813, 0.01499]], [[0.32591, 0.19966], [0.28969, 0.17286], [0.25347, 0.1444], [0.21726, 0.11427], [0.18104, 0.08247]], [[0.67409, 0.19966], [0.71031, 0.17286], [0.74653, 0.1444], [0.78274, 0.11427], [0.81896, 0.08247]], [[0.25106, 0.24208], [0.20665, 0.22634], [0.16224, 0.20849], [0.11783, 0.18852], [0.07342, 0.16642]], [[0.74894, 0.24208], [0.79335, 0.22634], [0.83776, 0.20849], [0.88217, 0.18852], [0.92658, 0.16642]], [[0.18385, 0.30787], [0.15372, 0.30515], [0.12358, 0.30011], [0.09345, 0.29276], [0.06331, 0.2831]], [[0.81615, 0.30787], [0.84628, 0.30515], [0.87642, 0.30011], [0.90655, 0.29276], [0.93669, 0.2831]], [[0.22338, 0.38309], [0.18366, 0.39043], [0.14395, 0.39554], [0.10423, 0.39842], [0.06451, 0.39907]], [[0.77662, 0.38309], [0.81634, 0.39043], [0.85605, 0.39554], [0.89577, 0.39842], [0.93549, 0.39907]], [[0.33232, 0.41455], [0.27165, 0.44634], [0.21097, 0.47625], [0.1503, 0.50428], [0.08962, 0.53043]], [[0.66768, 0.41455], [0.72835, 0.44634], [0.78903, 0.47625], [0.8497, 0.50428], [0.91038, 0.53043]], [[0.33488, 0.5201], [0.31041, 0.54856], [0.28594, 0.57579], [0.26147, 0.60178], [0.23699, 0.62655]], [[0.66512, 0.5201], [0.68959, 0.54856], [0.71406, 0.57579], [0.73853, 0.60178], [0.76301, 0.62655]], [[0.45513, 0.51209], [0.44759, 0.54362], [0.44005, 0.57474], [0.43252, 0.60546], [0.42498, 0.63578]], [[0.54487, 0.51209], [0.55241, 0.54362], [0.55995, 0.57474], [0.56748, 0.60546], [0.57502, 0.63578]]], AILES=SAPHIR_AILES, AURA="saphir/aura.webp";
    // chaque logo Saphir affiché a ses propres canvas WebGL, rendus directement comme dans la v11 validée
    function prog(gl,fs){ function sh(tp,s){var o=gl.createShader(tp);gl.shaderSource(o,s);gl.compileShader(o);return o;}
      var p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS)) return null; gl.useProgram(p);
      var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
      var l=gl.getAttribLocation(p,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0); return p; }
    var IMG={}; function image(src){ if(!IMG[src]){ var im=new Image(); im.src=src; IMG[src]=im; } return IMG[src]; }
    function cree(cv, fs, src, flammes){
      cv.width=W; cv.height=H;
      var gl=cv.getContext('webgl',{premultipliedAlpha:false,alpha:true}); if(!gl) return null;
      var p=prog(gl,fs); if(!p) return null;
      if (flammes){
        gl.uniform4fv(gl.getUniformLocation(p,'fl4'),new Float32Array([].concat.apply([],FLAMES.map(function(f){return [].concat.apply([],f);}))));
        var ORD=[0,11,4,15,2,9,6,17,13,1,8,3,12,5,10,7,16,14], P=[];
        for(var i=0;i<FLAMES.length;i++){ var r=Math.abs(Math.sin(i*91.7+1.3)*43758.5453)%1; P.push(7.0+3.0*r,ORD[i]/FLAMES.length,.5+.3*r,.18+.15*r); }
        gl.uniform4fv(gl.getUniformLocation(p,'ph'),new Float32Array(P));
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      } else gl.disable(gl.BLEND);
      var o={gl:gl, u:gl.getUniformLocation(p,'t'), pret:false}, im=image(src);
      function tex(){ var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
        [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(function(k){gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);});
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im); o.pret=true; }
      if (im.complete && im.naturalWidth) tex(); else im.addEventListener('load',tex);
      return o;
    }
    var liste=[];
    function place(sd, cv){
      var w=sd.clientWidth, h=sd.clientHeight; if(!w||!h) return;
      var s=Math.min(w/720,h/970), dw=720*s, dh=970*s, x=(w-dw)/2, y=(h-dh)/2;
      cv.style.left=x+'px'; cv.style.width=dw+'px'; cv.style.top=(y+OY*dh)+'px'; cv.style.height=(HF*dh)+'px';
    }
    function demarre(){
      if (etat) return; etat=1;
      try{ if (matchMedia('(prefers-reduced-motion: reduce)').matches){ etat=-1; return; } }catch(e){}
      t0=performance.now(); requestAnimationFrame(boucle);
    }
    function libere(x){ [x.a,x.f].forEach(function(o){ if(!o) return; try{ var e=o.gl.getExtension('WEBGL_lose_context'); if(e) e.loseContext(); }catch(er){} });
      x.sd.classList.remove('vivant'); x.sd.__fx=null; }
    function surveille(sd, cv){
      cv.addEventListener('webglcontextlost', function(ev){ ev.preventDefault(); sd.classList.remove('vivant'); sd.classList.add('fxperdu'); }, false);
    }
    function boucle(){
      // WebGL seulement pour les grands logos (couverture, passage) ; l'échelle garde les ailes fixes (évite la limite de contextes du navigateur)
      [].forEach.call(document.querySelectorAll('.sol.saphir'), function(sd){
        if (sd.__fx || sd.offsetParent===null || sd.closest('.elogo') || sd.classList.contains('fxperdu')) return;
        var ca=sd.querySelector('.dau'), cf=sd.querySelector('.dfl'); surveille(sd,ca); surveille(sd,cf);
        var a=cree(ca, FSA, AURA, false), f=cree(cf, FSF, AILES, true);
        if (a && f){ sd.__fx={sd:sd, a:a, f:f}; liste.push(sd.__fx); } else { sd.__fx='non'; sd.classList.add('fxperdu'); }
      });
      var t=(performance.now()-t0)/1000;
      liste = liste.filter(function(x){
        if (!x.sd.isConnected || x.sd.offsetParent===null || x.sd.classList.contains('fxperdu')){ libere(x); return false; }
        if (x.a.gl.isContextLost() || x.f.gl.isContextLost()){ x.sd.classList.add('fxperdu'); libere(x); return false; }
        [[x.a,'.dau'],[x.f,'.dfl']].forEach(function(z){ var o=z[0], gl=o.gl; place(x.sd, x.sd.querySelector(z[1])); if(!o.pret) return;
          gl.viewport(0,0,W,H); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(o.u,t); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); });
        if (x.a.pret && x.f.pret) x.sd.classList.add('vivant');
        return true;
      });
      requestAnimationFrame(boucle);
    }
    return {demarre:demarre};
  })();

// ───── passage de grade Saphir (appelé depuis RangUp) ─────
// règle de Sami : le bas d'abord, la nouveauté du bas en dernier (le triangle qui monte au-dessus des ronds), puis le haut
function SAPHIR_PASSAGE(tl, el, q, G, gerbe, RG){
  var srS = el.querySelector(".ru-solo .sol.saphir"), sq = function(k){ return srS.querySelector(".dp-"+k); };
  var ps = function(xp, yp){ var r = srS.getBoundingClientRect(); return {x:r.left+r.width*xp, y:r.top+r.height*yp}; };
  var hautS = srS.querySelectorAll(":scope > img:first-child, :scope > .lum, :scope > .omb"), etS = srS.querySelectorAll(".etin");
  var basS = ["rondG","rondC","rondD","gem","barH","barB","triG","triD","petitHG","petitHD","petitBG","petitBD","triH","triB"].map(sq);
  var EX = {duration:0.5, ease:"expo.out", immediateRender:false};
  function va(o){ var r={}; for (var k in EX) r[k]=EX[k]; for (var k2 in o) r[k2]=o[k2]; return r; }
  tl.set(q(".ru-solo"), {opacity:1}, 0); tl.set(basS, {opacity:0}, 0); tl.set(hautS, {opacity:0}, 0); tl.set(etS, {opacity:0, visibility:"hidden"}, 0);
  // 1) les trois ronds
  [["rondG",42.3],["rondC",50],["rondD",57.7]].forEach(function(r, i){
    tl.fromTo(sq(r[0]), {opacity:0, scale:0, transformOrigin:r[1]+"% 96.1%"}, {opacity:1, scale:1.18, duration:0.34, ease:"back.out(2.4)", immediateRender:false}, 0.3+i*0.06);
    tl.to(sq(r[0]), {scale:1, duration:0.2}, 0.64+i*0.06); });
  tl.call(function(){ var c = ps(.5,.961); gerbe(c.x, c.y, 18, 180); }, null, 0.4);
  // 2) le saphir se pose
  tl.fromTo(sq("gem"), {opacity:0, scale:0, transformOrigin:"50% 79.6%"}, {opacity:1, scale:1.1, duration:0.32, ease:"back.out(2.2)", immediateRender:false}, 0.55);
  tl.to(sq("gem"), {scale:1, duration:0.2}, 0.87);
  tl.call(function(){ var c = ps(.5,.796); gerbe(c.x, c.y, 16, 170); }, null, 0.65);
  // 3) les deux barres sortent du saphir
  tl.fromTo(sq("barH"), {opacity:0, yPercent:6.4, scaleX:.4, transformOrigin:"50% 73.2%"}, va({opacity:1, yPercent:0, scaleX:1, duration:0.45}), 0.85);
  tl.fromTo(sq("barB"), {opacity:0, yPercent:-6.4, scaleX:.4, transformOrigin:"50% 86%"}, va({opacity:1, yPercent:0, scaleX:1, duration:0.45}), 0.85);
  tl.call(function(){ var a = ps(.5,.732), b = ps(.5,.86); gerbe(a.x, a.y, 8, 140); gerbe(b.x, b.y, 8, 140); }, null, 0.93);
  // 4) les grands triangles sortent sur les côtés
  tl.fromTo(sq("triG"), {opacity:0, xPercent:16, scale:.55, transformOrigin:"21.8% 79.6%"}, va({opacity:1, xPercent:0, scale:1}), 1.2);
  tl.fromTo(sq("triD"), {opacity:0, xPercent:-16, scale:.55, transformOrigin:"78.1% 79.6%"}, va({opacity:1, xPercent:0, scale:1}), 1.26);
  tl.call(function(){ var a = ps(.218,.796), b = ps(.781,.796); gerbe(a.x, a.y, 10, 160); gerbe(b.x, b.y, 10, 160); }, null, 1.32);
  // 5) les petits triangles au-dessus des grands, en diagonale
  tl.fromTo(sq("petitHG"), {opacity:0, xPercent:6, yPercent:6.3, scale:.4, transformOrigin:"21.8% 73.3%"}, va({opacity:1, xPercent:0, yPercent:0, scale:1}), 1.5);
  tl.fromTo(sq("petitHD"), {opacity:0, xPercent:-6, yPercent:6.3, scale:.4, transformOrigin:"78.1% 73.3%"}, va({opacity:1, xPercent:0, yPercent:0, scale:1}), 1.56);
  tl.call(function(){ var a = ps(.218,.733), b = ps(.781,.733); gerbe(a.x, a.y, 10, 160); gerbe(b.x, b.y, 10, 160); }, null, 1.62);
  // 6) les petits triangles en dessous des grands
  tl.fromTo(sq("petitBG"), {opacity:0, xPercent:6, yPercent:-6.3, scale:.4, transformOrigin:"21.8% 86%"}, va({opacity:1, xPercent:0, yPercent:0, scale:1}), 1.8);
  tl.fromTo(sq("petitBD"), {opacity:0, xPercent:-6, yPercent:-6.3, scale:.4, transformOrigin:"78.1% 86%"}, va({opacity:1, xPercent:0, yPercent:0, scale:1}), 1.86);
  tl.call(function(){ var a = ps(.218,.86), b = ps(.781,.86); gerbe(a.x, a.y, 10, 160); gerbe(b.x, b.y, 10, 160); }, null, 1.92);
  // 7) le triangle du haut tombe et se pose sur la barre (comme le Rubis)
  tl.fromTo(sq("triH"), {opacity:0, yPercent:-6, scale:1.6, transformOrigin:"50% 69.3%", filter:"blur(6px) brightness(2)"}, {opacity:1, yPercent:0, scale:1, filter:"blur(0px) brightness(1)", duration:0.28, ease:"power4.in", immediateRender:false}, 1.85);
  tl.fromTo(sq("barH"), {y:0}, {keyframes:[{y:3,duration:.05},{y:-1,duration:.06},{y:0,duration:.08}], immediateRender:false}, 2.13);
  tl.call(function(){ var c = ps(.5,.712); gerbe(c.x, c.y, 16, 200, "190,210,255"); }, null, 2.13);
  // 8) la nouveauté en dernier : le triangle jaillit des ronds et se fixe sous la barre du bas
  var ronds = [sq("rondG"), sq("rondC"), sq("rondD")];
  tl.fromTo(ronds, {y:0}, {keyframes:[{y:3,duration:.05},{y:-1,duration:.06},{y:0,duration:.08}], immediateRender:false}, 2.3);
  tl.fromTo(sq("triB"), {opacity:0, yPercent:5, scale:.3, transformOrigin:"50% 89.9%", filter:"blur(4px) brightness(2.2)"}, {opacity:1, yPercent:0, scale:1.15, filter:"blur(0px) brightness(1)", duration:0.3, ease:"back.out(2)", immediateRender:false}, 2.3);
  tl.to(sq("triB"), {scale:1, duration:0.2}, 2.6);
  tl.call(function(){ var c = ps(.5,.899); gerbe(c.x, c.y, 16, 200, "190,210,255"); }, null, 2.45);
  // 9) tension, puis le haut claque (0,3 s après le Rubis)
  tl.fromTo(q(".ru-rays"), {opacity:0, scale:.7}, {opacity:.8, scale:1, duration:0.7, ease:"power2.in"}, 2.7);
  tl.fromTo(basS, {filter:"brightness(1) drop-shadow(0px 0px 0px rgba(90,140,255,0))"}, {filter:"brightness(1.35) drop-shadow(0px 0px 10px rgba("+RG+",0.8))", duration:0.6, ease:"power2.in", immediateRender:false}, 2.75);
  tl.fromTo(q(".ru-scene"), {x:0}, {x:1.5, duration:0.05, repeat:11, yoyo:true, ease:"none"}, 2.8);
  var tSlam = 3.4;
  tl.fromTo(hautS, {opacity:0, scale:1.9, transformOrigin:"50% 30%", filter:"blur(10px) brightness(2.2)"}, {opacity:1, scale:1, filter:"blur(0px) brightness(1)", duration:0.2, ease:"power4.in", immediateRender:false}, tSlam-0.2);
  tl.to(hautS, {duration:0.01, onComplete:function(){ G.set(hautS, {clearProps:"transform,filter"}); }}, tSlam+0.05);
  tl.to(basS, {filter:"brightness(1) drop-shadow(0px 0px 0px rgba(90,140,255,0))", duration:0.9}, tSlam+0.05);
  tl.set(etS, {opacity:1, visibility:"visible"}, tSlam+1.2);
  return tSlam;
}
// ailes de flammes qui jaillissent en lumière après le claquement
function SAPHIR_AILES_PASSAGE(tl, el, q, G, gerbe, centre, tSlam){
        var dw = el.querySelectorAll(".ru-solo .sol.saphir .dau,.ru-solo .sol.saphir .dfl,.ru-solo .sol.saphir .dwing"), dl = el.querySelector(".ru-solo .sol.saphir .dlum"), df = el.querySelector(".ru-solo .sol.saphir .dflare");
        tl.set(dw, {opacity:0}, 0);
        if (df){
          tl.fromTo(df, {opacity:0, scale:.3}, {opacity:1, scale:1.15, duration:.18, ease:"power3.out", immediateRender:false}, tSlam-.02);
          tl.to(df, {opacity:.35, scale:1, duration:.5, ease:"power2.out"}, tSlam+.16);
          tl.to(df, {opacity:1, scale:1.35, duration:.22, ease:"power3.out"}, tSlam+.32);
          tl.to(df, {opacity:0, scale:1.5, duration:1.6, ease:"power2.out"}, tSlam+.56);
        }
        tl.fromTo(dw, {opacity:0, scaleX:.1, scaleY:.45, transformOrigin:"50% 30%", filter:"brightness(5) blur(6px)"},
                      {opacity:1, scaleX:1.06, scaleY:1.06, filter:"brightness(2.4) blur(0px)", duration:.6, ease:"expo.out", immediateRender:false}, tSlam+.35);
        tl.to(dw, {scaleX:1, scaleY:1, duration:.5, ease:"power2.out"}, tSlam+.95);
        tl.to(dw, {filter:"brightness(1) blur(0px)", duration:1.8, ease:"sine.out", onComplete:function(){ G.set(dw, {clearProps:"filter,transform,opacity"}); }}, tSlam+.95);
        if (dl){
          tl.fromTo(dl, {opacity:0, scaleX:.1, scaleY:.45, transformOrigin:"50% 30%"}, {opacity:1, scaleX:1.08, scaleY:1.08, duration:.55, ease:"expo.out", immediateRender:false}, tSlam+.35);
          tl.to(dl, {opacity:1, duration:.4}, tSlam+.9);
          tl.to(dl, {opacity:0, scaleX:1, scaleY:1, duration:2.2, ease:"power2.out"}, tSlam+1.3);
        }
        tl.fromTo(q(".ru-flash"), {opacity:0}, {opacity:.7, duration:.05, ease:"none", immediateRender:false}, tSlam+.35);
        tl.to(q(".ru-flash"), {opacity:0, duration:.9, ease:"power2.out"}, tSlam+.4);
        tl.call(function(){ var c = centre(); gerbe(c.x-30, c.y-20, 26, 380, "185,205,255"); gerbe(c.x+30, c.y-20, 26, 380, "185,205,255"); gerbe(c.x, c.y-20, 18, 260, "255,255,255"); }, null, tSlam+.38);
}
// sons : ceux du Rubis, un swish et un choc de plus pour le triangle du bas, la suite décalée de 0,3 s
function SAPHIR_SONS(ac, t0, H){
  var joue=H.joue, metal=H.metal, boom=H.boom, swish=H.swish, montee=H.montee, bruit=H.bruit, env=H.env, bus=H.bus, nb=H.nb;
        // le bas : mêmes sons d'épée que les autres rangs ; le haut : son de halo, puis les ailes de lumière
        function bruitP(t, dur, type, f0, f1, q_, vol, att, wet, pan){
          var s=ac.createBufferSource(); s.buffer=nb; s.playbackRate.value=0.8+Math.random()*0.4; var f=ac.createBiquadFilter(); f.type=type; f.Q.value=q_;
          f.frequency.setValueAtTime(f0,t); f.frequency.exponentialRampToValueAtTime(f1,t+dur);
          var g=ac.createGain(); env(g,t,att||0.003,vol,dur); var p=ac.createStereoPanner ? ac.createStereoPanner() : null;
          s.connect(f); f.connect(g); if (p){ p.pan.setValueAtTime(0,t); p.pan.linearRampToValueAtTime(pan,t+dur*0.6); g.connect(p); p.connect(bus(1,wet||0)); } else g.connect(bus(1,wet||0)); s.start(t); s.stop(t+dur+0.05);
        }
        function halo(t){
          [220,277.18,329.63,440,554.37,659.25,880].forEach(function(f,i){ [-7,7].forEach(function(dt){
            var o=ac.createOscillator(); o.type= i<3 ? "sawtooth" : "sine"; o.frequency.value=f; o.detune.value=dt+(Math.random()-.5)*4;
            var lp=ac.createBiquadFilter(); lp.type="lowpass"; lp.frequency.setValueAtTime(500,t); lp.frequency.exponentialRampToValueAtTime(3000,t+0.6); lp.frequency.exponentialRampToValueAtTime(800,t+3.2);
            var g=ac.createGain(); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.05/(1+i*0.25),t+0.2); g.gain.exponentialRampToValueAtTime(0.0001,t+3.4);
            o.connect(lp); lp.connect(g); g.connect(bus(1,0.9)); o.start(t); o.stop(t+3.5); }); });
          bruit(t, 2.8, "bandpass", 3000, 9000, 0.7, 0.07, 0.25, 0.8);
        }

  if (!joue("clash", t0+0.3, 0.45)) metal(t0+0.3, 300, 1.0, 0.22); boom(t0+0.3, 64, 0.5, 0.35);   // les ronds
  metal(t0+0.55, 240, 0.9, 0.18); boom(t0+0.55, 56, 0.5, 0.35);                               // le saphir
  if (!joue("swish_court", t0+0.67, 0.8)) swish(t0+0.85, 0.16, 0.5, true);                      // les barres
  if (!joue("swish_long", t0+0.87, 0.85)) swish(t0+1.2, 0.18, 0.55, true);                      // les grands triangles
  if (!joue("swish_court", t0+1.32, 0.8, 1.08)) swish(t0+1.5, 0.16, 0.5, true);                 // les petits triangles du haut
  if (!joue("swish_court", t0+1.62, 0.8, 1.16)) swish(t0+1.8, 0.16, 0.5, true);                 // les petits triangles du bas
  if (!joue("swish_long", t0+1.88, 0.85, 1.1)) swish(t0+2.05, 0.18, 0.55, true);                // le triangle du haut tombe
  if (!joue("clash", t0+2.12, 0.5, 1.15)) metal(t0+2.12, 320, 1.0, 0.2); boom(t0+2.12, 70, 0.45, 0.35); // il se pose sur la barre
  if (!joue("swish_court", t0+2.22, 0.85, 1.25)) swish(t0+2.3, 0.16, 0.5, true);                // nouveauté : le triangle jaillit des ronds
  if (!joue("clash", t0+2.42, 0.5, 1.3)) metal(t0+2.42, 360, 1.0, 0.2); boom(t0+2.42, 76, 0.45, 0.35);  // il se fixe
  montee(t0+2.7, 0.7);
  boom(t0+3.40, 40, 2.0, 0.95); bruit(t0+3.40, 1.4, "lowpass", 1000, 70, 0.7, 0.4, 0.004, 0.55);   // le haut claque
  halo(t0+3.38);                                                                                 // son de halo
  boom(t0+3.75, 33, 2.0, 0.6);                                                                   // les ailes s'ouvrent
  bruitP(t0+3.73, 0.75, "bandpass", 500, 7000, 1.1, 0.42, 0.06, 0.45, -0.9);
  bruitP(t0+3.75, 0.75, "bandpass", 480, 6800, 1.1, 0.42, 0.06, 0.45, 0.9);
  for (var k=0; k<16; k++) bruitP(t0+3.80+k*0.08+Math.random()*0.04, 0.035, "bandpass", 2500+Math.random()*4000, 1800+Math.random()*2000, 4, 0.05+Math.random()*0.04, 0.002, 0.2, Math.random()*1.8-0.9);
  if (!joue("armor", t0+5.10, 1.0, 1, 0.2)) metal(t0+5.20, 260, 1.4, 0.12);
}
