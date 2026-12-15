/* Envoi du Carnet de suivi au coach (Sami, 24/11).
   Quand l'élève enregistre son bilan, la fiche part EN MÊME TEMPS vers le coach.
   Depuis la migration, le mail part du serveur du Carnet (/api/carnet/fiche, 15/12/2026). Le mail contient :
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

  /* Fiche v2 (Sami, 15/12/2026 : « toutes les infos utiles, mais lisible facilement et rapidement ») :
     l'essentiel en 10 secondes, puis ce qui demande l'attention, puis le détail. Pas d'IA : tout est calculé par le code.
     photos / avant : tableaux d'ImageBitmap (face, profil, dos, balance ; avant = bilan précédent) ;
     sport : carnet de sport en bref ; cal : {obj, jours:[{cle,kcal}]} ou null. */
  function joursSemaine(s){
    var p=String(s.cle||"").split("-"), fin=p.length===3 ? new Date(+p[0],+p[1]-1,+p[2]) : new Date(), auj=new Date();
    if (isNaN(fin) || fin>auj) fin=auj;
    var l=[]; for (var i=6;i>=0;i--){ var d=new Date(fin); d.setDate(fin.getDate()-i); l.push(d); } return l;
  }
  function moyenne(t){ t=t.filter(function(v){ return typeof v==="number"; }); return t.length ? t.reduce(function(a,b){ return a+b; },0)/t.length : null; }
  // tous les chiffres de la semaine, partagés par l'image et par le bloc lu par le brief
  function chiffres(e, s, sport, cal){
    var js=joursSemaine(s), J=e.jours||{}, rows=js.map(function(d){ var k=dateCle(d); return {d:d, k:k, j:J[k]||null}; });
    var pointes=rows.filter(function(r){ return r.j && (r.j.sante||r.j.sport||r.j.nutrition); }).length;
    var pr=rows.filter(function(r){ return r.j && Array.isArray(r.j.prieres); }), prT=pr.reduce(function(a,r){ return a+r.j.prieres.filter(Boolean).length; },0);
    var cl=Object.keys(e.bilans||{}).filter(function(k){ return k<=s.cle && typeof e.bilans[k].poids==="number"; }).sort();
    var pts=cl.map(function(k){ return e.bilans[k].poids; });
    var der=pts.length ? pts[pts.length-1] : null, sem=pts.length>1 ? der-pts[pts.length-2] : null, dep=pts.length>1 ? der-pts[0] : null;
    var kc=cal && cal.jours ? cal.jours.map(function(x){ return x.kcal; }) : [], kcM=moyenne(kc), kcN=kc.filter(function(v){ return typeof v==="number"; }).length;
    return { rows:rows, pointes:pointes, prJours:pr.length, prieres:prT, pts:pts, poids:der, ecartSem:sem, ecartDep:dep,
      reste:(der!=null && typeof e.objectif==="number") ? der-e.objectif : null,
      seances: sport && sport.total ? (sport.total.nb||0) : null,
      energie: moyenne(rows.map(function(r){ return r.j && r.j.energie; })), mental: moyenne(rows.map(function(r){ return r.j && r.j.moral; })),
      kcMoy: kcM==null ? null : Math.round(kcM), kcJours: kcN, kcObj: cal && cal.obj || null,
      perfects: rows.filter(function(r){ return r.j && r.j.sante==="bien" && r.j.sport==="bien" && r.j.nutrition==="bien"; }).length };
  }
  // ce qui demande l'attention du coach (seuils fixés par Claude le 15/12/2026, modifiables)
  function alertes(c, sport){
    var a=[];
    if (c.ecartSem!=null && c.ecartSem>0) a.push("Poids en hausse : "+ecart(c.ecartSem)+" kg sur la semaine.");
    if (c.pointes<4) a.push("Seulement "+c.pointes+" jour"+(c.pointes>1?"s":"")+" pointé"+(c.pointes>1?"s":"")+" sur 7.");
    if (sport && c.seances===0) a.push("Aucune séance notée dans le carnet de sport.");
    if (c.prJours && c.prieres<c.prJours*5) a.push("Prières à l'heure : "+c.prieres+" sur "+(c.prJours*5)+" les jours notés.");
    ["energie","moral"].forEach(function(k){
      for (var i=1;i<c.rows.length;i++){ var x=c.rows[i-1].j, y=c.rows[i].j;
        if (x && y && x[k] && y[k] && x[k]<=2 && y[k]<=2){ a.push((k==="energie"?"Énergie":"Mental")+" bas deux jours de suite ("+JOURS[c.rows[i-1].d.getDay()].toLowerCase()+" et "+JOURS[c.rows[i].d.getDay()].toLowerCase()+")."); break; } }
    });
    if (c.kcObj && c.kcMoy!=null && c.kcMoy>c.kcObj*1.1) a.push("Calories au-dessus de l'objectif : "+nbE(c.kcMoy)+" kcal en moyenne pour "+nbE(c.kcObj)+".");
    if (c.kcObj && c.kcJours<4) a.push("Calories notées seulement "+c.kcJours+" jour"+(c.kcJours>1?"s":"")+" sur 7.");
    return a;
  }
  function nbE(n){ return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g," "); }
  function f1(n){ return n==null ? "—" : (Math.round(n*10)/10).toFixed(1).replace(".",",").replace(",0",""); }

  function recap(e, s, photos, sport, cal, avant){
    var W=1080, tall=document.createElement("canvas"); tall.width=W; tall.height=12000;
    var c=tall.getContext("2d"), col=(e.grade && e.grade.cc) || "#C9CCD1";
    var D="'Bebas Neue','Arial Narrow',Impact,sans-serif", A="Archivo,'Helvetica Neue',Arial,sans-serif";
    var VERT="#6FCF97", ROUGE="#E5796F", GRIS="rgba(255,255,255,.6)";
    var x0=64, L=W-2*x0, y=110, ch=chiffres(e, s, sport, cal), al=alertes(ch, sport);
    c.fillStyle="#0F0F0E"; c.fillRect(0,0,W,12000);

    // en-tête
    c.fillStyle="rgba(255,255,255,.55)"; c.font="600 26px "+A; c.fillText("CARNET DE SUIVI · SEMAINE DU "+jourFr(s.cle).toUpperCase(), x0, y);
    y+=92; c.fillStyle="#FFFFFF"; c.font="100px "+D; c.fillText((e.pseudo||"Élève").toUpperCase(), x0, y);
    y+=56; c.fillStyle=col;
    var lr=((e.grade && e.grade.nom) || "Non classé").toUpperCase()+"  ·  "+nbE(e.total||0)+" POINTS"+(e.coaching?"  ·  COACHING "+e.coaching:"")+"  ·  SÉRIE "+(e.serie||0);
    var fz=44; while (fz>28){ c.font=fz+"px "+D; if (c.measureText(lr).width<=L) break; fz-=2; }
    c.fillText(lr, x0, y);

    // 1. en 10 secondes : 8 cases, couleur verte ou rouge quand le chiffre parle tout seul
    y+=44; ligne(c,x0,y,W-x0); y+=62; titre(c,"EN 10 SECONDES",x0,y,A); y+=24;
    var dP = ch.ecartSem;
    var cases=[
      [ch.poids==null?"—":f1(ch.poids), "kg", dP==null ? (ch.poids==null?"pas de relevé":"premier relevé") : ecart(dP)+" kg / semaine", dP==null?null:(dP<=0?VERT:ROUGE)],
      [ch.ecartDep==null?"—":ecart(ch.ecartDep), "kg depuis le départ", ch.reste==null ? "" : (ch.reste>0 ? "reste "+f1(ch.reste)+" kg" : "objectif atteint"), ch.ecartDep==null?null:(ch.ecartDep<=0?VERT:ROUGE)],
      [ch.pointes+"/7", "jours pointés", ch.perfects ? ch.perfects+" perfect"+(ch.perfects>1?"s":"") : "", ch.pointes>=6?VERT:ch.pointes<4?ROUGE:null],
      [ch.prJours ? ch.prieres+"/"+(ch.prJours*5) : "—", "prières à l'heure", ch.prJours ? ch.prJours+" jour"+(ch.prJours>1?"s":"")+" noté"+(ch.prJours>1?"s":"") : "non notées", ch.prJours ? (ch.prieres===ch.prJours*5?VERT:ROUGE) : null],
      [ch.seances==null?"—":String(ch.seances), "séance"+(ch.seances>1?"s":""), sport && sport.total && sport.total.duree ? sport.total.duree : "", ch.seances===0?ROUGE:null],
      [ch.kcMoy==null?"—":nbE(ch.kcMoy), "kcal / jour", ch.kcObj ? "objectif "+nbE(ch.kcObj) : (ch.kcJours ? ch.kcJours+" jours notés" : "non notées"), (ch.kcObj && ch.kcMoy!=null) ? (ch.kcMoy>ch.kcObj*1.1?ROUGE:VERT) : null],
      [ch.energie==null?"—":f1(ch.energie), "énergie /5", "moyenne", ch.energie==null?null:(ch.energie>=3.5?VERT:ch.energie<2.5?ROUGE:null)],
      [ch.mental==null?"—":f1(ch.mental), "mental /5", "moyenne", ch.mental==null?null:(ch.mental>=3.5?VERT:ch.mental<2.5?ROUGE:null)]
    ];
    var cw=(L-3*16)/4, chh=168;
    cases.forEach(function(t,i){
      var cx=x0+(i%4)*(cw+16), cy=y+Math.floor(i/4)*(chh+16);
      c.fillStyle="#1A1A18"; rr(c,cx,cy,cw,chh,16); c.fill();
      if (t[3]){ c.fillStyle=t[3]; rr(c,cx,cy,6,chh,3); c.fill(); }
      c.fillStyle=t[3]||"#FFFFFF"; var fs=70; c.font=fs+"px "+D; while (c.measureText(t[0]).width>cw-36 && fs>40){ fs-=4; c.font=fs+"px "+D; } c.fillText(t[0], cx+22, cy+78);
      c.fillStyle="#FFFFFF"; c.font="600 21px "+A; c.fillText(t[1], cx+22, cy+112);
      c.fillStyle=GRIS; c.font="500 19px "+A; var st=t[2]; while (st && c.measureText(st).width>cw-30) st=st.slice(0,-2); c.fillText(st||"", cx+22, cy+142);
    });
    y+=2*chh+16;

    // 2. à regarder
    y+=50; ligne(c,x0,y,W-x0); y+=62; titre(c,"À REGARDER",x0,y,A);
    if (!al.length){ y+=46; c.fillStyle=VERT; c.font="600 28px "+A; c.fillText("Rien à signaler cette semaine.", x0, y); y+=10; }
    else al.forEach(function(t){ y+=46; c.fillStyle=ROUGE; c.beginPath(); c.arc(x0+9,y-9,8,0,7); c.fill(); c.fillStyle="#FFFFFF"; c.font="500 27px "+A; y = texte(c, t, x0+32, y, L-32, 36) - 36; });
    y+=20;

    // 3. photos : cette semaine, puis la semaine d'avant en dessous, même angle dans la même colonne
    var noms=["FACE","PROFIL","DOS","BALANCE"], g=14, pw=(L-g*3)/4, phh=pw*4/3;
    function rangee(ims, lib, voile){
      if (!ims || !ims.some(Boolean)) return;
      y+=46; c.fillStyle=GRIS; c.font="600 21px "+A; c.fillText(lib, x0, y); y+=16;
      [0,1,2,3].forEach(function(i){
        var px=x0+i*(pw+g); c.save(); rr(c,px,y,pw,phh,12); c.clip(); c.fillStyle="#1E1E1C"; c.fillRect(px,y,pw,phh);
        var im=ims[i]; if (im){ var k=Math.max(pw/im.width, phh/im.height), iw=im.width*k, ih=im.height*k; c.drawImage(im, px+(pw-iw)/2, y+(phh-ih)/2, iw, ih); }
        if (voile){ c.fillStyle="rgba(0,0,0,.25)"; c.fillRect(px,y,pw,phh); }
        c.restore();
        c.fillStyle=GRIS; c.font="600 19px "+A; c.textAlign="center"; c.fillText(noms[i], px+pw/2, y+phh+28); c.textAlign="left";
      });
      y+=phh+34;
    }
    if ((photos && photos.some(Boolean)) || (avant && avant.some(Boolean))){
      y+=40; ligne(c,x0,y,W-x0); y+=62; titre(c,"PHOTOS",x0,y,A);
      rangee(photos, "CETTE SEMAINE", false);
      rangee(avant, "SEMAINE D'AVANT", true);
    }

    // 4. le poids sur les 8 derniers bilans
    y+=40; ligne(c,x0,y,W-x0); y+=62; titre(c,"POIDS",x0,y,A);
    if (ch.pts.length){
      c.fillStyle="#FFFFFF"; c.font="130px "+D; c.fillText(fmt(ch.poids), x0, y+130);
      var wN=c.measureText(fmt(ch.poids)).width; c.font="50px "+D; c.fillText("KG", x0+wN+12, y+130);
      c.font="500 26px "+A; c.fillStyle="rgba(255,255,255,.82)";
      var lp=[]; if (ch.pts.length>1){ lp.push(ecart(ch.ecartSem)+" kg sur la semaine"); lp.push(ecart(ch.ecartDep)+" kg depuis le départ"); } else lp.push("Premier relevé");
      if (typeof e.objectif==="number") lp.push("Objectif : "+fmt(e.objectif)+" kg");
      lp.forEach(function(t,i){ c.fillStyle = i===lp.length-1 && typeof e.objectif==="number" ? col : "rgba(255,255,255,.82)"; c.fillText(t, x0, y+180+i*38); });
      var pv=ch.pts.slice(-8); courbe(c, pv, 560, y+30, W-x0-560, 200, col);
      if (pv.length>1){ c.fillStyle=GRIS; c.font="500 19px "+A; c.fillText(pv.length+" derniers bilans", 560, y+262); }
      y+=180+lp.length*38;
    } else { c.fillStyle="#FFFFFF"; c.font="500 28px "+A; c.fillText("Pas de relevé cette semaine", x0, y+56); y+=80; }

    // 5. la semaine jour par jour : une ligne par jour, les mêmes colonnes partout
    y+=40; ligne(c,x0,y,W-x0); y+=62; titre(c,"LA SEMAINE, JOUR PAR JOUR",x0,y,A);
    var COL=[{t:"SANTÉ",x:250},{t:"SPORT",x:322},{t:"NUTRI.",x:394},{t:"PRIÈRES",x:480},{t:"ÉNERGIE",x:610},{t:"MENTAL",x:730},{t:"KCAL",x:850}];
    y+=40; c.font="600 17px "+A; c.fillStyle=GRIS; COL.forEach(function(k){ c.fillText(k.t, x0+k.x-(k.x<450?2:0), y); });
    var calJ={}; (cal && cal.jours || []).forEach(function(x){ calJ[x.cle]=x; });
    ch.rows.forEach(function(r){
      var jd=r.j; y+=14;
      c.fillStyle="#FFFFFF"; c.font="600 26px "+A; c.fillText(JOURS[r.d.getDay()]+" "+r.d.getDate(), x0, y+30);
      AX.forEach(function(a,ai){ var v=jd?jd[a.k]:null, bx=x0+COL[ai].x;
        if (v){ c.globalAlpha = v==="bien" ? 1 : v==="moyen" ? .55 : .22; c.fillStyle=a.c; rr(c,bx,y+8,56,30,8); c.fill(); c.globalAlpha=1; }
        else { c.strokeStyle="rgba(255,255,255,.2)"; c.lineWidth=2; rr(c,bx+1,y+9,54,28,8); c.stroke(); } });
      c.font="600 25px "+A;
      var pj = jd && Array.isArray(jd.prieres) ? jd.prieres.filter(Boolean).length : null;
      c.fillStyle = pj==null ? "rgba(255,255,255,.3)" : pj===5 ? VERT : ROUGE; c.fillText(pj==null ? "—" : pj+"/5", x0+COL[3].x, y+32);
      [["energie",4],["moral",5]].forEach(function(m){ var v=jd&&jd[m[0]]; c.fillStyle = !v ? "rgba(255,255,255,.3)" : v<=2 ? ROUGE : "#FFFFFF"; c.fillText(v ? v+"/5" : "—", x0+COL[m[1]].x, y+32); });
      var kj=calJ[r.k]; c.fillStyle = kj && kj.kcal!=null ? "#FFFFFF" : "rgba(255,255,255,.3)"; c.fillText(kj && kj.kcal!=null ? nbE(kj.kcal) : "—", x0+COL[6].x, y+32);
      if (!(jd && (jd.sante||jd.sport||jd.nutrition))){ c.fillStyle="rgba(255,255,255,.4)"; c.font="italic 500 20px "+A; c.fillText("non pointé", x0, y+58); y+=22; }
      y+=50;
      if (jd && jd.note){ c.fillStyle="rgba(255,255,255,.82)"; c.font="italic 500 25px "+A; y = texte(c, "« "+jd.note+" »", x0, y+20, L, 34) - 10; }
      y+=4; c.strokeStyle="rgba(255,255,255,.06)"; c.lineWidth=1; c.beginPath(); c.moveTo(x0,y); c.lineTo(W-x0,y); c.stroke();
    });

    // 6. le carnet de sport, en bref (le détail reste dans l'app)
    y+=50; ligne(c,x0,y,W-x0); y+=62; titre(c,"CARNET DE SPORT",x0,y,A); y+=10;
    if (!sport || !sport.seances || !sport.seances.length){
      c.fillStyle=GRIS; c.font="500 28px "+A; c.fillText(sport ? "Aucune séance notée cette semaine" : "Carnet de sport non chargé", x0, y+40); y+=70;
    } else {
      var t=sport.total||{}, tl=[[String(t.nb||0),"séance"+((t.nb||0)>1?"s":"")],[t.duree||"—","au total"],[t.tonnage?nbE(t.tonnage)+" kg":"—","soulevés"]];
      y+=70; tl.forEach(function(v,i){ var cx=x0+i*(L/3); c.fillStyle="#FFFFFF"; c.font="64px "+D; c.fillText(v[0],cx,y); c.fillStyle=GRIS; c.font="500 22px "+A; c.fillText(v[1],cx,y+30); });
      y+=50;
      if (sport.muscles && sport.muscles.length){ c.fillStyle=GRIS; c.font="500 23px "+A; y = texte(c, "Séries par muscle : "+sport.muscles.join(" · "), x0, y+30, L, 30) - 6; }
      y+=10;
      sport.seances.forEach(function(se){
        y+=42; c.fillStyle="#FFFFFF"; c.font="600 27px "+A;
        c.fillText(JOURS[new Date(se.date+"T12:00").getDay()]+" · "+se.nom, x0, y);
        var d2=[se.duree, se.nbExos ? se.nbExos+" exo"+(se.nbExos>1?"s":"") : ""].filter(Boolean).join(" · ");
        c.fillStyle=GRIS; c.font="500 25px "+A; c.textAlign="right"; c.fillText(d2, W-x0, y); c.textAlign="left";
      });
      if (sport.records && sport.records.length){ y+=56; c.fillStyle=col; c.font="600 24px "+A; c.fillText("RECORDS", x0, y); y+=6;
        sport.records.forEach(function(r){ c.fillStyle="#FFFFFF"; c.font="500 26px "+A; y = texte(c, r, x0, y+34, L, 34) - 34; }); y+=34; }
      if (sport.baisse && sport.baisse.length){ y+=40; c.fillStyle=ROUGE; c.font="600 24px "+A; c.fillText("EN BAISSE", x0, y); y+=6;
        sport.baisse.forEach(function(r){ c.fillStyle="#FFFFFF"; c.font="500 26px "+A; y = texte(c, r, x0, y+34, L, 34) - 34; }); y+=34; }
    }

    // 7. ses mots : « Mon bilan » puis les réponses aux questions, en entier, à la fin
    var bq=e.bilanQ||[], bs=s.bilan||{};
    if (bs.perso){
      y+=40; ligne(c,x0,y,W-x0); y+=62; titre(c,"MON BILAN",x0,y,A);
      c.fillStyle="#FFFFFF"; c.font="500 27px "+A;
      String(bs.perso).split(/\n+/).forEach(function(par){ y = texte(c, par, x0, y+44, L, 38) - 30; });
      y+=30;
    }
    if (bq.length){
      y+=40; ligne(c,x0,y,W-x0); y+=62; titre(c,"RÉPONSES AU BILAN",x0,y,A); y+=10;
      bq.forEach(function(sec,si){
        var cc=(AX[si]||AX[0]).c, rep=bs[sec.cle]||{};
        y+=34; c.fillStyle=cc; rr(c,x0,y-20,8,26,3); c.fill(); c.font="600 26px "+A; c.fillText(sec.nom.toUpperCase(), x0+22, y+2); y+=14;
        (sec.questions||[]).forEach(function(qq){
          var v=rep[qq.k]; var vt = (v===true?"oui":v===false?"non":(v==null||v==="")?"non renseigné":String(v)+(qq.unite?" "+qq.unite:""));
          c.fillStyle=GRIS; c.font="500 23px "+A; y = texte(c, qq.t, x0+22, y+32, L-22, 30) - 6;
          c.fillStyle = (v==null||v==="") ? "rgba(255,255,255,.35)" : "#FFFFFF"; c.font="600 26px "+A; y = texte(c, vt, x0+22, y+30, L-22, 34) - 4;
        });
      });
      y+=10;
    }

    y+=70; c.fillStyle="rgba(255,255,255,.4)"; c.font="600 22px "+A; c.fillText("MUSLIM LIFE · CARNET DE SUIVI", x0, y); y+=60;
    var cv=document.createElement("canvas"); cv.width=W; cv.height=Math.min(y,12000);
    var o=cv.getContext("2d"); o.drawImage(tall,0,0);
    o.strokeStyle=col; o.lineWidth=4; rr(o,22,22,W-44,cv.height-44,28); o.stroke();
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
  // 15/12/2026 : sur le serveur, les photos ne sont plus à « /_blob/ » ; on passe par l'adresse protégée du Carnet.
  function adresse(id){
    return claude.use("assets").then(function(a){ return a && a.urlFichier ? a.urlFichier(id) : "/_blob/"+id; }).catch(function(){ return "/_blob/"+id; });
  }
  function photo(id){
    return adresse(id).then(function(u){ return fetch(u); }).then(function(r){ if(!r.ok) throw 0; return r.blob(); }).then(createImageBitmap).then(function(im){
      var k=Math.min(1, 1400/Math.max(im.width,im.height)), cv=document.createElement("canvas");
      cv.width=Math.round(im.width*k); cv.height=Math.round(im.height*k);
      cv.getContext("2d").drawImage(im,0,0,cv.width,cv.height);
      return {im:im, b64:cv.toDataURL("image/jpeg",.82).split(",")[1]};
    }).catch(function(){ return null; });
  }

  /* données lisibles par le brief du matin, pour la section Élèves de MLCORP (Sami, 24/11). Ne pas changer les clés. */
  function donnees(e, s, soeur, ch){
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
      // ajoutés le 15/12/2026 (fiche v2)
      "prieres: "+(ch && ch.prJours ? ch.prieres+"/"+(ch.prJours*5) : ""),
      "seances: "+(ch && ch.seances!=null ? ch.seances : ""),
      "kcal_moy: "+(ch && ch.kcMoy!=null ? ch.kcMoy : ""),
      "kcal_obj: "+(ch && ch.kcObj ? ch.kcObj : ""),
      "energie: "+(ch && ch.energie!=null ? Math.round(ch.energie*10)/10 : ""),
      "mental: "+(ch && ch.mental!=null ? Math.round(ch.mental*10)/10 : ""),
      "alertes: "+(ch ? alertes(ch, ch.sport).join(" | ") : ""),
      "perso: "+String(b.perso||"").replace(/\s+/g," ").trim(),
      "--- FIN ---"];
    return l.join("\n");
  }
  function htmlMail(objet){
    return '<div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;color:#141414">'+
      '<img src="cid:recap.jpg" alt="'+esc(objet)+'" width="640" style="width:100%;max-width:640px;border-radius:14px;display:block">'+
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
    // photos du bilan précédent, pour comparer dans l'image (frère seulement ; non jointes au mail)
    var cl = Object.keys(e.bilans||{}).filter(function(k){ return k < s.cle; }).sort(), pb = cl.length ? e.bilans[cl[cl.length-1]] : null;
    var idsAvant = (!soeur && pb && Array.isArray(pb.photos)) ? pb.photos.slice(0,4) : [];
    var pieces = [], objet = "Carnet de suivi · "+(e.pseudo||"élève")+" · semaine du "+jourFr(s.cle), ch = null;
    var polices = document.fonts && document.fonts.load ? Promise.all([document.fonts.load("100px 'Bebas Neue'"), document.fonts.load("500 26px Archivo"), document.fonts.load("600 26px Archivo"), document.fonts.load("italic 500 26px Archivo")]).catch(function(){}) : Promise.resolve();
    var calories = window.__caloriesSemaineML ? Promise.race([window.__caloriesSemaineML(s.cle).catch(function(){ return null; }), new Promise(function(ok){ setTimeout(function(){ ok(null); }, 8000); })]) : Promise.resolve(null);
    Promise.all([Promise.all(ids.map(function(id){ return id ? photo(id) : null; })), polices, calories, Promise.all(idsAvant.map(function(id){ return id ? photo(id) : null; }))]).then(function(res){
      var ph = res[0], cal = res[2], av = res[3];
      dire("Envoi de ta fiche… image récap.");
      var sport = null; try { sport = window.__sportBrefML ? window.__sportBrefML() : null; } catch(x){}
      ch = chiffres(e, s, sport, cal); ch.sport = sport;
      var cv = recap(e, s, ph.map(function(p){ return p && p.im; }), sport, cal, av.map(function(p){ return p && p.im; }));
      pieces.push({content:cv.toDataURL("image/jpeg",.86).split(",")[1], filename:"recap.jpg", mimeType:"image/jpeg", inline:true});
      ["face","profil","dos","balance"].forEach(function(n,i){ if (ph[i]) pieces.push({content:ph[i].b64, filename:"photo-"+n+".jpg", mimeType:"image/jpeg"}); });
      dire("Envoi du mail…");
      return claude.use("mcp");
    }).then(function(mcp){
      if (!mcp || typeof mcp.server !== "function") throw {code:"mcp"};
      return mcp.server("Gmail");
    }).then(function(gm){
      if (!gm || typeof gm.send_message !== "function") throw {code:"gmail"};
      return gm.send_message({ to:[COACH], subject:objet, body:objet+"\n\nOuvre ce mail en HTML pour voir la fiche récap. Envoyé depuis le Carnet de Suivi Muslim Life.\n\n"+donnees(e,s,soeur,ch), htmlBody:htmlMail(objet), attachments:pieces });
    }).then(function(){
      var env = lireLS(CLE_ENVOI)||{}; env[s.cle] = new Date().toISOString(); ecrireLS(CLE_ENVOI, env);
      enCours = false; btn.disabled = false; echec = false; rendBtn();
      dire("C'est envoyé. Ton coach a reçu ta fiche."); ecoute = null;
    }).catch(function(err){
      enCours = false; btn.disabled = false; echec = true; rendBtn();
      var c = err && (err.code || (err.error && err.error.code)) || "";
      if (c === "revoked") dire("Ta session a expiré. Reconnecte-toi, puis réessaie.");
      else if (c === "unavailable") dire("Pas de connexion pour l'instant. Réessaie dans un instant.");
      else dire("L'envoi n'est pas passé. Réessaie dans un instant.");
      try { console.warn("envoi fiche", err); } catch(x){}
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
