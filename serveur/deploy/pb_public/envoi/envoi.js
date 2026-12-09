/* Envoi du Carnet de suivi au coach (Sami, 24/11).
   Quand l'élève enregistre son bilan, la fiche part EN MÊME TEMPS, depuis le Gmail de l'élève
   (connecteur Gmail de SON Claude) vers le coach. Le mail contient :
   une fiche récap en une image (rang, chiffres clés, 3 photos, poids, bilan, pointage et notes, carnet de sport),
   les 3 photos jointes en taille réelle (jamais pour une sœur : non-mixité, Sami 24/11).
   Pas d'IA : la fiche ne montre que ce que l'élève a écrit.
   « Réessayer l'envoi » n'apparaît qu'en cas d'échec. */
(function(){
  var COACH = "muslimlifeofficiel@gmail.com";
  var CLE_ENVOI = "carnet-envoi-v1", CLE_GENRE = "carnet-genre-v1";
  var AX = [{k:"sante",c:"#5DAE8B",n:"Santé"},{k:"sport",c:"#8094F0",n:"Sport"},{k:"nutrition",c:"#D98A96",n:"Nutrition"}];


  function $(id){ return document.getElementById(id); }
  function lireLS(k){ try { return JSON.parse(localStorage.getItem(k) || "null"); } catch(e){ return null; } }
  function ecrireLS(k,v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
  function jolie(iso){ try { var d = new Date(iso); return d.toLocaleDateString("fr-FR",{day:"numeric",month:"long"})+" à "+d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}); } catch(e){ return ""; } }
  function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
  function etat(){ try { return window.__etatML ? window.__etatML() : null; } catch(e){ return null; } }
  function semaine(){ try { return window.__bilanSemML ? window.__bilanSemML() : null; } catch(e){ return null; } }

  /* ───── frère ou sœur (gardé sur le téléphone et dans le profil) ───── */
  // Le bilan reprend le choix fait à l'inscription (« Faisons connaissance ») ; il reste modifiable ici (veille 09/12)
  function genre(){
    var g = lireLS(CLE_GENRE); if (g) return g;
    try { var p = JSON.parse(localStorage.getItem("carnet_profil") || "null"); if (p && (p.genre === "frere" || p.genre === "soeur")) return p.genre; } catch (e) {}
    try { var m = window.__connexionML && window.__connexionML.moi && window.__connexionML.moi(); if (m && (m.genre === "frere" || m.genre === "soeur")) return m.genre; } catch (e) {}
    return null;
  }
  function poserGenre(g){
    ecrireLS(CLE_GENRE, g);
    try {
      var e = etat();
      claude.use("db").then(function(db){
        if (!db || !e || !e.userId) return;
        var ref = db.collection("data/users/"+e.userId).doc("profil");
        return ref.update({genre:g}).catch(function(){ return ref.set({type:"profil", genre:g, pseudo:e.pseudo||""}); });
      }).catch(function(){});
    } catch(e){}
  }

  /* ───── image récap (Sami, 24/11 : « les 3 photos, le poids, puis le pointage avec les notes, puis le carnet de sport ») ───── */
  function dateCle(d){ return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
  function fmt(n){ return (Math.round(n*10)/10).toFixed(1).replace(".",","); }
  function ecart(x){ x = Math.round(x*10)/10; return x===0 ? "=" : (x<0?"−":"+")+fmt(Math.abs(x)); }
  var JOURS = ["Dimanche","Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi"];

  // photos : tableau d'ImageBitmap (ou null) ; sport : liste de séances de la semaine
  function recap(e, s, photos, sport){
    var W=1080, tall=document.createElement("canvas"); tall.width=W; tall.height=9000;
    var c=tall.getContext("2d"), col=(e.grade && e.grade.cc) || "#C9CCD1";
    var D="'Bebas Neue','Arial Narrow',Impact,sans-serif", A="Archivo,'Helvetica Neue',Arial,sans-serif";
    var x0=64, L=W-2*x0, y=110;
    c.fillStyle="#0F0F0E"; c.fillRect(0,0,W,9000);
    c.fillStyle="rgba(255,255,255,.55)"; c.font="600 26px "+A; c.fillText("CARNET DE SUIVI · SEMAINE DU "+jourFr(s.cle).toUpperCase(), x0, y);
    y+=92; c.fillStyle="#FFFFFF"; c.font="100px "+D; c.fillText((e.pseudo||"Élève").toUpperCase(), x0, y);
    y+=56; c.fillStyle=col; c.font="44px "+D;
    var gn=(e.grade && e.grade.nom) || "Non classé";
    var lr = gn.toUpperCase()+"  ·  "+String(e.total||0).replace(/\B(?=(\d{3})+(?!\d))/g," ")+" POINTS"+(e.coaching?"  ·  COACHING "+e.coaching:"");
    var fz=44; while (fz>28){ c.font=fz+"px "+D; if (c.measureText(lr).width<=L) break; fz-=2; }
    c.fillText(lr, x0, y);
    // chiffres clés
    var pointes7=0; for (var q=0;q<7;q++){ var dq=new Date(); dq.setDate(dq.getDate()-q); var jq=(e.jours||{})[dateCle(dq)]; if (jq && (jq.sante||jq.sport||jq.nutrition)) pointes7++; }
    var nbB=Object.keys(e.bilans||{}).length, cles=[[pointes7+"/7","jours pointés"],[String(e.serie||0),"série"],[String(e.perfects||0),"perfects"],[String(e.hautsFaits||0),"hauts faits"],[String(nbB),"bilans"]];
    y+=40; ligne(c,x0,y,W-x0); y+=80;
    cles.forEach(function(t,i){ var cx=x0+i*(L/5); c.fillStyle="#FFFFFF"; c.font="72px "+D; c.fillText(t[0],cx,y); c.fillStyle="rgba(255,255,255,.6)"; c.font="500 22px "+A; c.fillText(t[1],cx,y+32); });
    y+=40;

    // 1. les photos (face, profil, dos, balance ; pour une sœur : la balance seule)
    var slots=[0,1,2,3].filter(function(i){ return photos && photos[i]; });
    if (slots.length){
      y+=70; titre(c,"PHOTOS",x0,y,A); y+=24;
      var g=16, n=Math.max(slots.length,3), pw=(L-g*(n-1))/n, phh=pw*4/3;
      slots.forEach(function(i,j){
        var px=x0+j*(pw+g); c.save(); rr(c,px,y,pw,phh,14); c.clip();
        c.fillStyle="#1E1E1C"; c.fillRect(px,y,pw,phh);
        var im=photos[i], k=Math.max(pw/im.width, phh/im.height), iw=im.width*k, ih=im.height*k; c.drawImage(im, px+(pw-iw)/2, y+(phh-ih)/2, iw, ih);
        c.restore();
        c.fillStyle="rgba(255,255,255,.6)"; c.font="600 22px "+A; c.textAlign="center"; c.fillText(["FACE","PROFIL","DOS","BALANCE"][i], px+pw/2, y+phh+34); c.textAlign="left";
      });
      y+=phh+50;
    }

    // 2. le poids
    var pts = Object.keys(e.bilans||{}).filter(function(k){ return typeof e.bilans[k].poids==="number"; }).sort().map(function(k){ return e.bilans[k].poids; });
    y+=40; ligne(c,x0,y,W-x0); y+=66; titre(c,"POIDS",x0,y,A);
    if (pts.length){
      var der=pts[pts.length-1];
      c.fillStyle="#FFFFFF"; c.font="150px "+D; c.fillText(fmt(der), x0, y+140);
      var wN=c.measureText(fmt(der)).width; c.font="56px "+D; c.fillText("KG", x0+wN+14, y+140);
      c.font="500 28px "+A; c.fillStyle="rgba(255,255,255,.82)";
      var lp=[]; if (pts.length>1){ lp.push(ecart(der-pts[pts.length-2])+" kg sur la semaine"); lp.push(ecart(der-pts[0])+" kg depuis le départ"); } else lp.push("Premier relevé");
      lp.forEach(function(t,i){ c.fillText(t, x0, y+196+i*40); });
      if (typeof e.objectif==="number"){ c.fillStyle=col; c.fillText("Objectif : "+fmt(e.objectif)+" kg", x0, y+196+lp.length*40); }
      courbe(c, pts.slice(-12), 600, y+20, W-x0-600, 220, col);
      y+=196+(lp.length+(typeof e.objectif==="number"?1:0))*40;
    } else { c.fillStyle="#FFFFFF"; c.font="500 30px "+A; c.fillText("Pas de relevé cette semaine", x0, y+60); y+=90; }

    // 3. le bilan de la semaine (questions du Carnet de Suivi, réponses telles quelles)
    var bq=e.bilanQ||[], bs=s.bilan||{};
    if (bq.length){
      y+=40; ligne(c,x0,y,W-x0); y+=66; titre(c,"BILAN DE LA SEMAINE",x0,y,A); y+=10;
      bq.forEach(function(sec,si){
        var cc=(AX[si]||AX[0]).c, rep=bs[sec.cle]||{};
        y+=34; c.fillStyle=cc; rr(c,x0,y-20,8,26,3); c.fill(); c.font="600 26px "+A; c.fillText(sec.nom.toUpperCase(), x0+22, y+2); y+=14;
        (sec.questions||[]).forEach(function(qq){
          var v=rep[qq.k]; var vt = (v===true?"oui":v===false?"non":(v==null||v==="")?"non renseigné":String(v)+(qq.unite?" "+qq.unite:""));
          c.fillStyle="rgba(255,255,255,.6)"; c.font="500 23px "+A; y = texte(c, qq.t, x0+22, y+32, L-22, 30) - 6;
          c.fillStyle = (v==null||v==="") ? "rgba(255,255,255,.35)" : "#FFFFFF"; c.font="600 26px "+A; y = texte(c, vt, x0+22, y+30, L-22, 34) - 4;
        });
      });
      y+=10;
    }

    // 3 bis. « Mon bilan » : le texte libre de l'élève (Sami, 24/11)
    if (bs.perso){
      y+=40; ligne(c,x0,y,W-x0); y+=66; titre(c,"MON BILAN",x0,y,A);
      c.fillStyle="#FFFFFF"; c.font="500 27px "+A;
      String(bs.perso).split(/\n+/).forEach(function(par){ y = texte(c, par, x0, y+44, L, 38) - 30; });
      y+=30;
    }

    // 4. le pointage, jour par jour, avec les notes
    y+=40; ligne(c,x0,y,W-x0); y+=66; titre(c,"POINTAGE ET NOTES",x0,y,A);
    var lx=W-x0; [["Nutrition","#D98A96"],["Sport","#8094F0"],["Santé","#5DAE8B"]].forEach(function(a){
      c.font="500 22px "+A; var w=c.measureText(a[0]).width; lx-=w; c.fillStyle="rgba(255,255,255,.7)"; c.fillText(a[0],lx,y);
      lx-=30; c.fillStyle=a[1]; rr(c,lx,y-17,20,20,5); c.fill(); lx-=26; });
    y+=34;
    for (var i=6;i>=0;i--){
      var d=new Date(); d.setDate(d.getDate()-i); var k=dateCle(d), jd=(e.jours||{})[k];
      y+=20; c.fillStyle="#FFFFFF"; c.font="600 27px "+A; c.fillText(JOURS[d.getDay()]+" "+d.getDate(), x0, y+30);
      var bx=x0+250;
      AX.forEach(function(a,ai){
        var v = jd ? jd[a.k] : null, bxx=bx+ai*74;
        if (v){ c.globalAlpha = v==="bien" ? 1 : v==="moyen" ? .55 : .22; c.fillStyle=a.c; rr(c,bxx,y+8,60,30,8); c.fill(); c.globalAlpha=1; }
        else { c.strokeStyle="rgba(255,255,255,.2)"; c.lineWidth=2; rr(c,bxx+1,y+9,58,28,8); c.stroke(); }
      });
      var etq = jd && (jd.sante||jd.sport||jd.nutrition) ? "" : "non pointé";
      if (etq){ c.fillStyle="rgba(255,255,255,.4)"; c.font="italic 500 24px "+A; c.fillText(etq, bx+240, y+32); }
      // moral et énergie du jour, sur 5 (facultatif, Sami 25/11)
      var me = jd ? [jd.moral ? "Mental "+jd.moral+"/5" : "", jd.energie ? "Énergie "+jd.energie+"/5" : ""].filter(Boolean).join(" · ") : "";
      if (!etq && me){ c.fillStyle="rgba(255,255,255,.7)"; c.font="500 23px "+A; c.fillText(me, bx+236, y+32); }
      y+=48;
      if (jd && jd.note){ c.fillStyle="rgba(255,255,255,.82)"; c.font="italic 500 26px "+A; y = texte(c, "« "+jd.note+" »", x0, y+26, L, 36) - 8; }
      y+=6; c.strokeStyle="rgba(255,255,255,.06)"; c.lineWidth=1; c.beginPath(); c.moveTo(x0,y); c.lineTo(W-x0,y); c.stroke();
    }

    // 5. le carnet de sport, en bref (Sami, 24/11 : le détail reste dans l'app)
    y+=50; ligne(c,x0,y,W-x0); y+=66; titre(c,"CARNET DE SPORT",x0,y,A); y+=10;
    if (!sport || !sport.seances || !sport.seances.length){
      c.fillStyle="rgba(255,255,255,.6)"; c.font="500 28px "+A; c.fillText(sport ? "Aucune séance notée cette semaine" : "Carnet de sport non chargé", x0, y+40); y+=70;
    } else {
      var t=sport.total||{}, tl=[[String(t.nb||0),"séance"+((t.nb||0)>1?"s":"")],[t.duree||"—","au total"],[t.tonnage?String(t.tonnage).replace(/\B(?=(\d{3})+(?!\d))/g," ")+" kg":"—","soulevés"]];
      y+=70; tl.forEach(function(v,i){ var cx=x0+i*(L/3); c.fillStyle="#FFFFFF"; c.font="64px "+D; c.fillText(v[0],cx,y); c.fillStyle="rgba(255,255,255,.6)"; c.font="500 22px "+A; c.fillText(v[1],cx,y+30); });
      y+=50;
      if (sport.muscles && sport.muscles.length){ c.fillStyle="rgba(255,255,255,.6)"; c.font="500 23px "+A; y = texte(c, "Séries par muscle : "+sport.muscles.join(" · "), x0, y+30, L, 30) - 6; }
      y+=10;
      sport.seances.forEach(function(se){
        y+=42; c.fillStyle="#FFFFFF"; c.font="600 27px "+A;
        c.fillText(JOURS[new Date(se.date+"T12:00").getDay()]+" · "+se.nom, x0, y);
        var d2=[se.duree, se.nbExos ? se.nbExos+" exo"+(se.nbExos>1?"s":"") : ""].filter(Boolean).join(" · ");
        c.fillStyle="rgba(255,255,255,.6)"; c.font="500 25px "+A; c.textAlign="right"; c.fillText(d2, W-x0, y); c.textAlign="left";
      });
      if (sport.records && sport.records.length){ y+=56; c.fillStyle=col; c.font="600 24px "+A; c.fillText("RECORDS", x0, y); y+=6;
        sport.records.forEach(function(r){ c.fillStyle="#FFFFFF"; c.font="500 26px "+A; y = texte(c, r, x0, y+34, L, 34) - 34; }); y+=34; }
      if (sport.baisse && sport.baisse.length){ y+=40; c.fillStyle="#E5796F"; c.font="600 24px "+A; c.fillText("EN BAISSE", x0, y); y+=6;
        sport.baisse.forEach(function(r){ c.fillStyle="#FFFFFF"; c.font="500 26px "+A; y = texte(c, r, x0, y+34, L, 34) - 34; }); y+=34; }
    }

    y+=70; c.fillStyle="rgba(255,255,255,.4)"; c.font="600 22px "+A; c.fillText("MUSLIM LIFE · CARNET DE SUIVI", x0, y); y+=60;
    // cadre à la couleur du rang, puis découpe à la bonne hauteur
    var cv=document.createElement("canvas"); cv.width=W; cv.height=y;
    var o=cv.getContext("2d"); o.drawImage(tall,0,0);
    o.strokeStyle=col; o.lineWidth=4; rr(o,22,22,W-44,y-44,28); o.stroke();
    return cv;
  }
  function titre(c,t,x,y,A){ c.fillStyle="rgba(255,255,255,.55)"; c.font="600 24px "+A; c.fillText(t,x,y); }
  function rr(c,x,y,w,h,r){ c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }
  function ligne(c,x1,y,x2){ c.strokeStyle="rgba(255,255,255,.12)"; c.lineWidth=2; c.beginPath(); c.moveTo(x1,y); c.lineTo(x2,y); c.stroke(); }
  function jourFr(cle){ try { var p=cle.split("-"); return new Date(+p[0],+p[1]-1,+p[2]).toLocaleDateString("fr-FR",{day:"numeric",month:"long"}); } catch(e){ return cle; } }
  function texte(c,t,x,y,w,lh){ var mots=String(t).split(" "), l=""; for (var i=0;i<mots.length;i++){ var tst=l?l+" "+mots[i]:mots[i]; if (c.measureText(tst).width>w && l){ c.fillText(l,x,y); y+=lh; l=mots[i]; } else l=tst; } if (l){ c.fillText(l,x,y); } return y+lh; }
  function courbe(c,p,x,y,w,h,col){
    if (p.length<2) return;
    var mn=Math.min.apply(null,p), mx=Math.max.apply(null,p); if (mx-mn<1){ mx+=.5; mn-=.5; }
    var X=function(i){ return x+i*(w/(p.length-1)); }, Y=function(v){ return y+h-(v-mn)/(mx-mn)*h; };
    c.strokeStyle=col; c.lineWidth=6; c.lineJoin="round"; c.beginPath();
    p.forEach(function(v,i){ if(i) c.lineTo(X(i),Y(v)); else c.moveTo(X(i),Y(v)); }); c.stroke();
    c.fillStyle=col; c.beginPath(); c.arc(X(p.length-1),Y(p[p.length-1]),11,0,7); c.fill();
  }

  /* ───── photos : fichier du carnet → image (pour le récap) + JPEG base64 1600 px (pièce jointe) ───── */
  function photo(id){
    return fetch("/_blob/"+id).then(function(r){ if(!r.ok) throw 0; return r.blob(); }).then(createImageBitmap).then(function(im){
      var k=Math.min(1, 1400/Math.max(im.width,im.height)), cv=document.createElement("canvas");
      cv.width=Math.round(im.width*k); cv.height=Math.round(im.height*k);
      cv.getContext("2d").drawImage(im,0,0,cv.width,cv.height);
      return {im:im, b64:cv.toDataURL("image/jpeg",.82).split(",")[1]};
    }).catch(function(){ return null; });
  }

  /* données lisibles par le brief du matin, pour la section Élèves de MLCORP (Sami, 24/11). Ne pas changer les clés. */
  function donnees(e, s, soeur){
    var b = s.bilan || {}, cl = Object.keys(e.bilans||{}).sort(), i = cl.indexOf(s.cle), prec = i>0 ? e.bilans[cl[i-1]] : null;
    var ec = (typeof b.poids==="number" && prec && typeof prec.poids==="number") ? Math.round((b.poids-prec.poids)*10)/10 : null;
    var p7=0; for (var q=0;q<7;q++){ var dq=new Date(); dq.setDate(dq.getDate()-q); var jq=(e.jours||{})[dateCle(dq)]; if (jq && (jq.sante||jq.sport||jq.nutrition)) p7++; }
    var l = ["--- ML-FICHE ---",
      "pseudo: "+(e.pseudo||""),
      "id: "+(e.userId||""),
      "genre: "+(soeur?"soeur":"frere"),
      "semaine: "+s.cle,
      "rang: "+((e.grade && e.grade.nom) || "Non classé"),
      "points: "+(e.total||0),
      "poids: "+(typeof b.poids==="number" ? b.poids : ""),
      "ecart: "+(ec==null ? "" : ec),
      "jours: "+p7+"/7",
      "serie: "+(e.serie||0),
      "record: "+(e.record||0),
      "perso: "+String(b.perso||"").replace(/\s+/g," ").trim(),
      "--- FIN ---"];
    return l.join("\n");
  }
  function htmlMail(objet){
    return '<div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;color:#141414">'+
      '<img src="cid:att0" alt="'+esc(objet)+'" width="640" style="width:100%;max-width:640px;border-radius:14px;display:block">'+
      '<p style="font-size:12px;color:#8A877F;margin:16px 0 0">Envoyé depuis le Carnet de Suivi Muslim Life. Les photos en taille réelle sont jointes.</p></div>';
  }

  var btn, ligneEtat, choix, enCours = false, echec = false, attente = false;
  var ecoute = null;   // suivi de l'envoi d'un ancien bilan depuis Mes bilans (Sami, 25/11)
  function dire(t){ ligneEtat.textContent = t; if (ecoute) try { ecoute(t); } catch(x){} }
  window.__envoyerML = function(cle, cb){
    if (enCours) return false;
    ecoute = cb || null; envoyer(cle); if (!enCours) ecoute = null;
    return true;
  };
  function rendBtn(){
    if (!btn) return;
    var s = semaine(), env = s ? (lireLS(CLE_ENVOI)||{})[s.cle] : null;
    btn.hidden = !echec;
    majGenre();
    if (!enCours && !echec && !attente) dire(env ? "Fiche envoyée à ton coach le "+jolie(env)+"." : "");
  }

  function envoyer(cleF){
    if (enCours) return;
    var e = etat(), s = (typeof cleF === "string") ? {cle:cleF, bilan:((e||{}).bilans||{})[cleF]} : semaine();
    if (!s || !s.bilan){ dire("Enregistre d'abord ton bilan, puis ta fiche partira."); return; }
    if (!e){ dire("Le carnet n'est pas encore prêt. Réessaie dans un instant."); return; }
    if (!genre()){ attente = true; rendBtn(); dire("Réponds d'abord à la première question du bilan : frère ou sœur."); return; }
    var soeur = genre() === "soeur";
    enCours = true; echec = false; attente = false; rendBtn(); btn.disabled = true;
    dire("Envoi de ta fiche à ton coach… photos.");
    var tous = Array.isArray(s.bilan.photos) ? s.bilan.photos.slice(0,4) : [];
    var ids = soeur ? [] : tous;   // sœur : aucune photo envoyée, pas même la balance (Sami, 24/11)
    var pieces = [], objet = "Carnet de suivi · "+(e.pseudo||"élève")+" · semaine du "+jourFr(s.cle);
    var polices = document.fonts && document.fonts.load ? Promise.all([document.fonts.load("100px 'Bebas Neue'"), document.fonts.load("500 26px Archivo"), document.fonts.load("600 26px Archivo"), document.fonts.load("italic 500 26px Archivo")]).catch(function(){}) : Promise.resolve();
    Promise.all([Promise.all(ids.map(function(id){ return id ? photo(id) : null; })), polices]).then(function(res){
      var ph = res[0];
      dire("Envoi de ta fiche… image récap.");
      var sport = null; try { sport = window.__sportBrefML ? window.__sportBrefML() : null; } catch(x){}
      var cv = recap(e, s, ph.map(function(p){ return p && p.im; }), sport);
      pieces.push({content:cv.toDataURL("image/jpeg",.88).split(",")[1], filename:"recap.jpg", mimeType:"image/jpeg", inline:true});
      ["face","profil","dos","balance"].forEach(function(n,i){ if (ph[i]) pieces.push({content:ph[i].b64, filename:"photo-"+n+".jpg", mimeType:"image/jpeg"}); });
      dire("Envoi du mail…");
      return claude.use("mcp");
    }).then(function(mcp){
      if (!mcp) throw {code:"mcp"};
      return mcp.server("Gmail");
    }).then(function(gm){
      if (!gm || typeof gm.send_message !== "function") throw {code:"gmail"};
      return gm.send_message({ to:[COACH], subject:objet, body:objet+"\n\nOuvre ce mail en HTML pour voir la fiche récap. Envoyé depuis le Carnet de Suivi Muslim Life.\n\n"+donnees(e,s,soeur), htmlBody:htmlMail(objet), attachments:pieces });
    }).then(function(){
      var env = lireLS(CLE_ENVOI)||{}; env[s.cle] = new Date().toISOString(); ecrireLS(CLE_ENVOI, env);
      enCours = false; btn.disabled = false; echec = false; rendBtn();
      dire("C'est envoyé. Ton coach a reçu ta fiche."); ecoute = null;
    }).catch(function(err){
      enCours = false; btn.disabled = false; echec = true; rendBtn();
      var c = err && (err.code || (err.error && err.error.code)) || "";
      if (c === "mcp" || c === "gmail" || /not_connected|not_granted|authz|unauthor|denied/i.test(String(c)))
        dire("Pour envoyer, connecte Gmail à ton Claude (Paramètres, Connecteurs, Gmail), puis réessaie.");
      else dire("L'envoi n'est pas passé. Réessaie dans un instant.");
      ecoute = null;
    });
  }

  /* ───── photos obligatoires (Sami, 24/11) : pas d'enregistrement sans elles, le bouton reste grisé ───── */
  var NOMS_PH = ["face","profil","dos","balance"], regle;
  function manquantes(){
    var tuiles = $("photos") ? $("photos").children : [];
    var besoin = genre() === "soeur" ? [] : [0,1,2,3];   // sœur : aucune photo (Sami, 24/11)
    return besoin.filter(function(i){ return !(tuiles[i] && tuiles[i].querySelector("img")); });
  }
  // toutes les questions du bilan + le poids (Sami, 24/11 : « réponds à toutes les questions et ajoute tes photos »)
  function questionsOk(){
    var p = $("poids"); if (!p || String(p.value).trim()==="") return false;
    var mb = $("monBilanTxt"); if (mb && String(mb.value).trim()==="") return false;   // « Mon bilan » obligatoire (Sami, 24/11)
    var ok = true;
    document.querySelectorAll("#sections .q").forEach(function(q){
      var on = q.querySelector(".ouinon");
      if (on){ if (!on.querySelector('button[aria-pressed="true"]')) ok = false; return; }
      var f = q.querySelector("textarea, input"); if (f && String(f.value).trim()==="") ok = false;
    });
    return ok;
  }
  function verifie(){
    var v = $("validerBilan"); if (!v || !regle) return;
    var bloque = !genre() || !questionsOk() || manquantes().length > 0;
    v.disabled = bloque; v.classList.toggle("bloque", bloque);
    regle.textContent = bloque ? "Réponds à toutes les questions et ajoute tes photos pour enregistrer ton bilan." : "";
  }

  /* ───── frère ou sœur : première question du bilan, toujours visible et modifiable (Sami, 24/11) ───── */
  var blocGenre;
  function majGenre(){
    var vb = $("vueBilan"); if (vb) vb.classList.toggle("soeur", genre() === "soeur");
    if (!blocGenre) return; var g = genre();
    blocGenre.querySelectorAll("button").forEach(function(b){ b.setAttribute("aria-pressed", String(b.dataset.g === g)); });
  }
  function poserGenreBloc(){
    var vue = $("vueBilan"); if (!vue || $("genreBilan")) return;
    if (genre()) { majGenre(); return; } // choisi à l'inscription : plus demandé dans le bilan (Sami, 09/12) ; reste seulement si inconnu
    blocGenre = document.createElement("section"); blocGenre.className = "carte"; blocGenre.id = "genreBilan";
    blocGenre.innerHTML = '<h2>Je suis</h2><div class="ouinon genreBtns">'+
      '<button type="button" data-g="frere" aria-pressed="false">Un frère</button>'+
      '<button type="button" data-g="soeur" aria-pressed="false">Une sœur</button></div>';
    var rap = vue.querySelector(".rappel");
    if (rap && rap.nextSibling) vue.insertBefore(blocGenre, rap.nextSibling); else vue.insertBefore(blocGenre, vue.children[1] || null);
    blocGenre.addEventListener("click", function(ev){
      var b = ev.target.closest("button[data-g]"); if (!b) return;
      var relance = attente; poserGenre(b.dataset.g); attente = false; majGenre(); rendBtn(); verifie(); if (relance) envoyer();
    });
    majGenre();
  }

  function poser(){
    var ref = $("etatBilan");
    if (!ref || $("envoiCarnet")) return;
    var box = document.createElement("div"); box.className = "envoiCarnet";
    ligneEtat = document.createElement("div"); ligneEtat.className = "etat envoiEtat"; ligneEtat.setAttribute("aria-live","polite");
    btn = document.createElement("button"); btn.type="button"; btn.id="envoiCarnet"; btn.className="envoiBtn"; btn.textContent="Réessayer l'envoi"; btn.hidden = true;
    btn.addEventListener("click", envoyer);
    box.appendChild(ligneEtat); box.appendChild(btn);
    poserGenreBloc();
    ref.parentNode.insertBefore(box, ref.nextSibling);
    regle = document.createElement("div"); regle.className = "etat envoiRegle"; regle.setAttribute("aria-live","polite");
    var vb = $("validerBilan"); if (vb) vb.parentNode.insertBefore(regle, vb);
    if (vb) vb.addEventListener("click", function(ev){ verifie(); if (vb.disabled){ ev.stopImmediatePropagation(); ev.preventDefault(); } }, true);
    if ($("photos") && window.MutationObserver) new MutationObserver(verifie).observe($("photos"), {childList:true, subtree:true});
    var vB = $("vueBilan");
    if (vB){ vB.addEventListener("input", verifie); vB.addEventListener("click", function(){ setTimeout(verifie, 0); }); }
    if ($("sections") && window.MutationObserver) new MutationObserver(verifie).observe($("sections"), {childList:true, subtree:true, attributes:true, attributeFilter:["aria-pressed"]});
    verifie();
    rendBtn();
    if (window.MutationObserver){
      new MutationObserver(function(){ if (/^Bilan enregistré/.test(ref.textContent || "")) setTimeout(envoyer, 300); })
        .observe(ref, {childList:true, characterData:true, subtree:true});
      var vue = $("vueBilan");
      if (vue) new MutationObserver(function(){ if (!vue.hidden){ rendBtn(); verifie(); } }).observe(vue, {attributes:true, attributeFilter:["hidden"]});
    }
  }
  // pour l'aperçu de l'image récap (tests)
  window.__recapML = recap;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", poser); else poser();
})();
