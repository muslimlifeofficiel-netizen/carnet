/* Carnet de Suivi : connexion, inscription et tutoriel (l'intro).
   Ordre à la première ouverture : connexion (quand le serveur est en ligne) → accord (index.html) → inscription → tutoriel.
   Le tutoriel se revoit depuis « Comment ça marche ». Textes : brouillon de Claude du 27/11, à valider par Sami. */
(function () {
  var SERVEUR_ACTIF = window.CARNET_SERVEUR_ACTIF === true; // passe à true quand carnet.muslimlifefitness.com répond
  var $ = function (id) { return document.getElementById(id); };
  function lire(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function el(html) { var d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstChild; }

  var css = document.createElement("style");
  css.textContent = [
    ".ecran{position:fixed;inset:0;background:#0B0B0A;color:#F2EFE8;z-index:99990;overflow:auto;padding:32px 20px 40px;font:15px/1.5 -apple-system,Roboto,sans-serif}",
    ".ecran h2{font-family:BebasML,'Bebas Neue',Impact,sans-serif;font-weight:400;font-size:40px;letter-spacing:.03em;line-height:1;margin:8px 0 10px}.ecran .logo{display:block;width:72px;height:72px;border-radius:18px;margin:8px 0 22px}.ecran.centre{display:flex;flex-direction:column;justify-content:center}",
    ".slide h3{font-family:BebasML,'Bebas Neue',Impact,sans-serif;font-weight:400;letter-spacing:.03em}.slide h3{font-size:44px!important;line-height:1!important}.slide .ar{font-family:'Noto Naskh Arabic','Geeza Pro','Segoe UI',serif;font-size:46px;letter-spacing:0;direction:rtl;unicode-bidi:isolate}.slide .logo{width:84px;height:84px;border-radius:20px;margin:0 0 26px}.slide.avecImage{justify-content:flex-start;padding-top:48px}.slide.avecImage h3{font-size:38px!important;margin:6px 0 8px!important}.slide.avecImage p{font-size:16px}.capture{flex:0 1 auto;max-height:52vh;overflow:hidden;border-radius:18px;border:1px solid #2E2D2A;box-shadow:0 18px 40px rgba(0,0,0,.6);margin:0 0 22px;-webkit-mask-image:linear-gradient(#000 82%,transparent);mask-image:linear-gradient(#000 82%,transparent)}.capture img{display:block;width:100%}.ecran .gris{color:#9A968D;font-size:14px;margin:0 0 20px}",
    ".ecran input{width:100%;box-sizing:border-box;background:#1A1A18;color:#F2EFE8;border:1px solid #2E2D2A;border-radius:12px;padding:14px;font-size:16px;margin:6px 0 14px}",
    ".ecran button{display:block;width:100%;box-sizing:border-box;padding:15px;border:0;border-radius:12px;font:700 16px -apple-system,Roboto,sans-serif;color:#0B0B0A;background:linear-gradient(120deg,#FFFFFF 0%,#DBAF42 50%,#8663DB 100%);margin-top:8px;cursor:pointer}.ecran button:disabled{opacity:.4}.ecran .etat{color:#9A968D;font-size:14px;margin-top:10px;min-height:20px}",
    ".ecran label.t{font-size:13px;color:#9A968D}.choix{display:flex;gap:10px;margin:6px 0 16px}",
    ".choix button{flex:1;margin:0;background:#1A1A18;color:#F2EFE8;border:2px solid #2E2D2A}.choix .frere.on{border-color:#2C7AD8;background:#2C7AD8;color:#fff}.choix .soeur.on{border-color:#CE5A86;background:#CE5A86;color:#fff}",
    ".tuto{display:flex;flex-direction:column;justify-content:space-between;padding:0}",
    ".pistes{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;flex:1;scrollbar-width:none}.pistes::-webkit-scrollbar{display:none}",
    ".slide{flex:0 0 100%;scroll-snap-align:center;box-sizing:border-box;padding:56px 28px 20px;display:flex;flex-direction:column;justify-content:center}",
    ".slide .num{background:linear-gradient(120deg,#FFFFFF 0%,#DBAF42 50%,#8663DB 100%);-webkit-background-clip:text;background-clip:text;color:transparent;display:inline-block;font-weight:800;font-size:13px;letter-spacing:2px}.slide h3{font-size:28px;line-height:1.15;margin:10px 0 16px}",
    ".slide p{margin:0 0 8px;font-size:17px;color:#D9D5CC}.slide ul{padding-left:20px;margin:6px 0}.slide li{margin:6px 0;font-size:16px}",
    ".points{display:flex;justify-content:center;gap:8px;padding:10px}.points i{width:8px;height:8px;border-radius:4px;background:#2E2D2A}.points i.on{background:linear-gradient(120deg,#FFFFFF 0%,#DBAF42 50%,#8663DB 100%);width:22px}",
    "@media (min-width:820px){.ecran:not(.tuto){padding-left:max(20px,calc(50vw - 230px));padding-right:max(20px,calc(50vw - 230px))}.slide{padding:64px max(48px,calc(50vw - 500px)) 20px;align-items:center}.slide .txt{max-width:520px;width:100%}.slide:not(.avecImage) .txt{text-align:center}.slide.avecImage{flex-direction:row;align-items:center;justify-content:center;gap:64px;padding-top:64px}.slide.avecImage .capture{flex:0 0 400px;max-height:70vh;margin:0}.slide.avecImage .txt{flex:0 1 460px}.slide.avecImage h3{font-size:46px!important}.slide.avecImage p{font-size:17px}.tuto .bas{width:100%;max-width:420px;margin:0 auto;box-sizing:border-box}}",
    ".ecran .renvoi{display:flex;justify-content:space-between;gap:12px;margin-top:14px}.ecran button.lien{background:none;color:#DBAF42;width:auto;padding:6px 0;margin:0;font:600 14px -apple-system,Roboto,sans-serif}.ecran button.lien:disabled{color:#6E6A62;opacity:1}",
    ".tuto .bas{padding:0 20px 28px}.ecran .passer{position:absolute;top:18px;right:18px;color:#9A968D;font-size:14px;background:none;border:0;width:auto;margin:0;padding:6px}"
  ].join("\n");
  document.head.appendChild(css);

  /* ---------- Connexion (code par e-mail) ---------- */
  function ecranConnexion(fini) {
    var e = el('<div class="ecran centre"><img class="logo" src="icone-192.png" alt=""><h2>Connexion</h2><p class="gris">Entre l\'e-mail que tu as donné à ton coach.<br>Tu reçois un code à 6 chiffres. Pas de mot de passe.</p>'
      + '<label class="t">Ton e-mail</label><input id="iMail" type="email" autocomplete="email">'
      + '<div id="zCode" hidden><label class="t">Le code reçu</label><input id="iCode" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div>'
      + '<button id="bCo">Recevoir mon code</button><div class="etat" id="eCo"></div>'
      + '<div id="zRenvoi" class="renvoi" hidden><button type="button" id="bRenvoi" class="lien">Renvoyer le code</button><button type="button" id="bAutre" class="lien">Changer d\'adresse</button></div></div>');
    document.body.appendChild(e);
    var otp = null, attente = null;
    function minuteur() {
      // Renvoi possible au bout de 30 secondes (le serveur limite aussi les demandes).
      var n = 30; $("bRenvoi").disabled = true; $("bRenvoi").textContent = "Renvoyer le code (" + n + " s)";
      clearInterval(attente);
      attente = setInterval(function () {
        n--; if (n > 0) { $("bRenvoi").textContent = "Renvoyer le code (" + n + " s)"; return; }
        clearInterval(attente); $("bRenvoi").disabled = false; $("bRenvoi").textContent = "Renvoyer le code";
      }, 1000);
    }
    function envoyer() {
      var C = window.__connexionML;
      $("eCo").textContent = "Envoi…";
      return C.demanderCode($("iMail").value.trim()).then(function (id) {
        otp = id; $("zCode").hidden = false; $("zRenvoi").hidden = false; $("iMail").disabled = true;
        $("bCo").textContent = "Valider"; $("eCo").textContent = "Code envoyé. Regarde tes e-mails, et tes spams.";
        minuteur(); $("iCode").focus();
      }, function () { $("eCo").textContent = "Impossible d'envoyer le code. Vérifie l'adresse."; });
    }
    $("bCo").onclick = function () {
      var C = window.__connexionML;
      if (!otp) return envoyer();
      C.validerCode(otp, $("iCode").value.trim()).then(function () { location.reload(); },
        function () { $("eCo").textContent = "Code faux ou expiré."; });
    };
    $("bRenvoi").onclick = function () { $("iCode").value = ""; envoyer(); };
    $("bAutre").onclick = function () {
      otp = null; clearInterval(attente); $("iMail").disabled = false; $("iMail").focus();
      $("zCode").hidden = true; $("zRenvoi").hidden = true; $("iCode").value = "";
      $("bCo").textContent = "Recevoir mon code"; $("eCo").textContent = "";
    };
  }


  /* ---------- Accord (3 cases), gardé sur le téléphone et envoyé au serveur ---------- */
  function ecranAccord(fini) {
    var e = el('<div class="ecran"><h2>Avant de commencer</h2><p class="gris">Tes données sont à toi. Seul ton coach les voit.</p>'
      + '<label style="display:flex;gap:10px;margin:0 0 14px"><input type="checkbox" id="c18" style="width:auto;margin:3px 0 0"><span><b>J\'ai 18 ans ou plus.</b></span></label>'
      + '<label style="display:flex;gap:10px;margin:0 0 14px"><input type="checkbox" id="cSante" style="width:auto;margin:3px 0 0"><span><b>J\'accepte que le Carnet garde mes données de santé pour mon suivi</b> : poids, mesures de ma balance, données de ma montre, pointages, bilans et photos (frères seulement). Seul mon coach les voit. Je peux retirer cet accord et faire effacer mes données à tout moment.</span></label>'
      + '<label style="display:flex;gap:10px;margin:0 0 14px"><input type="checkbox" id="cIA" style="width:auto;margin:3px 0 0"><span><b>J\'accepte que l\'IA prépare mon Résumé ML et lise mon PDF de coaching.</b> Elle tourne sur le serveur du Carnet : rien ne part ailleurs. Elle ne reçoit ni mon nom, ni mon e-mail, ni mes photos.<br><small class="gris">Facultatif. Sans cette case, le Carnet marche, sans le Résumé ML.</small></span></label>'
      + '<button id="bAccord" disabled>Commencer</button><p class="gris" style="margin-top:14px"><a href="confidentialite.html" style="color:#DBAF42">Lire la page de confidentialité</a></p></div>');
    document.body.appendChild(e);
    function maj() { $("bAccord").disabled = !($("c18").checked && $("cSante").checked); }
    $("c18").onchange = maj; $("cSante").onchange = maj;
    $("bAccord").onclick = function () {
      var r = { majeur: true, sante: true, ia: $("cIA").checked, date: new Date().toISOString(), version: "2026-11-30" };
      ecrire("carnet_accord", r);
      var C = window.__connexionML;
      var envoi = (SERVEUR_ACTIF && C && C.connecte()) ? C.profil({ consentement: r }) : Promise.resolve();
      envoi.then(function () { e.remove(); fini(); }, function () { e.remove(); fini(); });
    };
  }

  /* ---------- Inscription : pseudo, frère ou sœur, date de naissance ---------- */
  function ecranInscription(fini) {
    var e = el('<div class="ecran"><h2>Faisons connaissance</h2><p class="gris">Trois questions. Une seule fois.</p>'
      + '<label class="t">Ton prénom ou ton pseudo (24 caractères)</label><input id="iPseudo" maxlength="24">'
      + '<label class="t">Tu es</label><div class="choix"><button class="frere" data-g="frere">Un frère</button><button class="soeur" data-g="soeur">Une sœur</button></div>'
      + '<label class="t">Ta date de naissance</label><input id="iNaiss" type="date">'
      + '<p class="gris" style="font-size:12px;margin-top:-6px">Elle sert à calculer ta composition, ton métabolisme et tes zones. Rien d\'autre.</p>'
      + '<button id="bIns" disabled>Continuer</button></div>');
    document.body.appendChild(e);
    var genre = null;
    e.querySelectorAll(".choix button").forEach(function (b) { b.onclick = function () { genre = b.dataset.g; e.querySelectorAll(".choix button").forEach(function (x) { x.classList.toggle("on", x === b); }); maj(); }; });
    function maj() { $("bIns").disabled = !($("iPseudo").value.trim() && genre && $("iNaiss").value); }
    $("iPseudo").oninput = maj; $("iNaiss").onchange = maj;
    $("bIns").onclick = function () {
      var p = { pseudo: $("iPseudo").value.trim(), genre: genre, naissance: $("iNaiss").value };
      ecrire("carnet_profil", p);
      var envoi = (SERVEUR_ACTIF && window.__connexionML && window.__connexionML.connecte())
        ? window.__connexionML.profil({ pseudo: p.pseudo, genre: p.genre, naissance: p.naissance + " 00:00:00.000Z", consentement: lire("carnet_accord") })
        : Promise.resolve();
      envoi.then(function () { e.remove(); fini(p); }, function () { e.remove(); fini(p); });
    };
  }

  /* ---------- Tutoriel en slides ---------- */
  function slides(genre) {
    var soeur = genre === "soeur";
    return [
      ["Bienvenue", "Salam aleykoum.<br>Voici ton Carnet.", "<p>Ta santé, ton sport, ta nutrition.</p><p>Chaque jour.</p><p>Avec ton coach.</p>"],
      ["Chaque jour", "Tu pointes.", "<p>Santé, sport, nutrition : bien, moyen ou mauvais.</p><p>30 secondes.</p><p>Tu ne pointes que le jour même. Ta série se construit jour après jour.</p>"],
      ["Le vendredi", "Ton bilan.", soeur
        ? "<p>Ton poids, tes réponses, ce que tu as à dire.</p><p>Aucune photo pour les sœurs.</p><p><b>En enregistrant ton bilan, ta fiche part à ton coach.</b></p>"
        : "<p>Ton poids, tes 4 photos, tes réponses, ce que tu as à dire.</p><p><b>En enregistrant ton bilan, ta fiche part à ton coach.</b></p>"],
      ["Ton coaching", "Dépose ton PDF.", "<p>Chaque mois, dépose ton coaching dans l'app.</p><p>Le Carnet le lit et en tire l'essentiel : ton objectif, tes calories, ton planning.</p>"],
      ["Les rangs", "Ça se mérite.", "<p>Chaque jour pointé te donne des points.</p><p>De Wood à Prisme.</p><p>Ton rang ne redescend jamais.</p>"],
      ["Ton corps", "Montre et balance.", "<p>Branche-les une fois.</p><p>Le Carnet lit tes pas, ton sommeil, ton cœur et ta composition.</p><p>Chaque jour, ton Résumé ML fait le point sur ta semaine.</p>"],
      ["Tes données", "Sont à toi.", "<p>Seul ton coach les voit.</p><p>Aucun autre élève. Rien n'est vendu.</p><p>Les autres voient seulement ton étendard : pseudo, rang, points.</p>"],
      ["Ta première mission", "Débloque ton rang.", "<ul><li>Choisis ton pseudo" + (soeur ? "" : " et ta photo") + "</li><li>Dépose ton coaching</li><li>Pointe aujourd'hui</li><li>Fais ton premier bilan vendredi</li></ul><p>Tout fait : rang Wood.</p>"]
    ];
  }
  function tutoriel(fini) {
    var p = lire("carnet_profil") || {};
    var S = slides(p.genre);
    var e = el('<div class="ecran tuto"><button class="passer">Passer</button><div class="pistes"></div><div class="points"></div><div class="bas"><button id="bTuto">Suivant</button></div></div>');
    var pistes = e.querySelector(".pistes"), pts = e.querySelector(".points");
    S.forEach(function (s, i) {
      pistes.appendChild(el('<section class="slide"><div class="num">' + String(i + 1).padStart(2, "0") + " · " + s[0].toUpperCase() + "</div><h3>" + s[1] + "</h3>" + s[2] + "</section>"));
      pts.appendChild(document.createElement("i"));
    });
    document.body.appendChild(e);
    function idx() { return Math.round(pistes.scrollLeft / pistes.clientWidth); }
    function maj() { var i = idx(); pts.querySelectorAll("i").forEach(function (x, k) { x.classList.toggle("on", k === i); }); $("bTuto").textContent = i === S.length - 1 ? "C'est parti" : "Suivant"; }
    pistes.addEventListener("scroll", function () { window.requestAnimationFrame(maj); });
    function fermer() { ecrire("carnet_tuto_vu", { date: new Date().toISOString() }); e.remove(); fini && fini(); }
    $("bTuto").onclick = function () { var i = idx(); if (i >= S.length - 1) fermer(); else pistes.scrollTo({ left: (i + 1) * pistes.clientWidth, behavior: "smooth" }); };
    e.querySelector(".passer").onclick = fermer;
    maj();
  }
  window.__tutorielML = tutoriel; // « Comment ça marche »


  /* ---------- Importer mes données (Carnet de claude.ai → serveur) : adresse …/#importer ---------- */
  // Lit le fichier d'export, écrit chaque document dans TON espace ; ne remplace jamais ce qui existe déjà sur le serveur.
  function ecranImport() {
    var e = el('<div class="ecran"><h2>Importer mes données</h2><p class="gris">Choisis le fichier d\'export de ton ancien Carnet. Ce qui existe déjà ici n\'est jamais remplacé.</p>'
      + '<input id="iFic" type="file" accept=".json,application/json"><button id="bImp" disabled>Importer</button><div class="etat" id="eImp"></div>'
      + '<button id="bFin" hidden>Ouvrir mon Carnet</button></div>');
    document.body.appendChild(e);
    var donnees = null;
    $("iFic").onchange = function () {
      var f = $("iFic").files[0]; if (!f) return;
      f.text().then(function (t) {
        try { donnees = JSON.parse(t); } catch (x) { donnees = null; }
        var ok = donnees && donnees.format === "carnet-export-1" && Array.isArray(donnees.docs);
        $("eImp").textContent = ok ? donnees.docs.length + " éléments trouvés." : "Ce fichier n'est pas un export du Carnet.";
        $("bImp").disabled = !ok;
      });
    };
    $("bImp").onclick = function () {
      $("bImp").disabled = true;
      Promise.all([window.claude.use("db"), window.claude.use("user")]).then(function (r) {
        var db = r[0]; return r[1].id().then(function (uid) {
          var faits = 0, gardes = 0, erreurs = 0, i = 0;
          function suivant() {
            if (i >= donnees.docs.length) return { faits: faits, gardes: gardes, erreurs: erreurs };
            var d = donnees.docs[i++], ref = db.doc("data/users/" + uid + "/" + d.id);
            $("eImp").textContent = "Import… " + i + " / " + donnees.docs.length;
            return ref.get().then(function (s) {
              if (s.exists) { gardes++; return; }
              return ref.set(d.data).then(function () { faits++; });
            }).catch(function () { erreurs++; }).then(suivant);
          }
          return suivant();
        });
      }).then(function (b) {
        $("eImp").textContent = b.faits + " importés, " + b.gardes + " déjà présents (gardés), " + b.erreurs + " en erreur.";
        $("bFin").hidden = false;
      }, function () { $("eImp").textContent = "Import impossible : connecte-toi d'abord."; $("bImp").disabled = false; });
    };
    $("bFin").onclick = function () { location.replace(location.pathname); };
  }


  /* ---------- Bienvenue : 5 pages avant la connexion (Sami, 30/11) ---------- */
  var BIENVENUE = [
    ["Bienvenue", "<span class=\"ar\">السلام عليكم</span>", "<p>Voici ton Carnet de Suivi !</p><p>La fusion des meilleures apps santé, tout en un. Ta santé, ton sport et ta nutrition, enfin lisibles au même endroit.</p>", true],
    ["Engagement", "Ici, tu tiens ta parole", "<p>Chaque jour, tu fais ton pointage. C'est ce qui t'oblige à rester discipliné, même quand la motivation baisse.</p><p>Et d'un coup d'œil, tu vois comment s'est passée chacune de tes journées.</p>", false, "pointage"],
    ["Le vendredi", "Chaque vendredi, ton bilan", "<p>Le vendredi, tu fais le point sur ta semaine. Tu vois ton évolution, et chaque bilan reste écrit dans l'app.</p><p>Ta fiche part automatiquement à ton coach, tu n'as rien à envoyer.</p>", false, "bilan"],
    ["Tout se mérite", "Chaque effort te rapporte", "<p>Tout ce que tu fais te rapporte des points !</p><p>Plus tu en gagnes, plus ton rang monte. Ton app change avec toi, et tu grimpes au classement.</p>", false, "rangs"],
    ["Ton coaching", "Infuse ton coaching !", "<p>Mets ton Coaching Premium dans l'app. Elle lit ta partie santé, ta partie sport et ta partie nutrition, et range tout au bon endroit.</p><p>Tu sais quoi faire sans fouiller dans le document.</p>", false, "infusion"],
    ["L'IA t'accompagne", "Une IA qui te suit", "<p>Elle lit ton coaching, tes pointages, tes bilans du vendredi et tout le reste. Elle te conseille, te met en garde et t'encourage !</p><p>Et elle tourne sur notre propre serveur : personne d'autre ne voit tes données.</p>", false, "resume"],
    ["Des outils", "Des outils pour t'aider", "<p>En plus de tout ça, tu as un carnet de sport, un chrono, ta balance et ta montre connectées, et plein d'autres outils.</p><p>De quoi profiter à fond de ton aventure chez Muslim Life !</p>", false, "outils"]
  ];
  function bienvenue(fini) {
    var e = el('<div class="ecran tuto"><button class="passer">Passer</button><div class="pistes"></div><div class="points"></div><div class="bas"><button id="bBv">Suivant</button></div></div>');
    var pistes = e.querySelector(".pistes"), pts = e.querySelector(".points");
    BIENVENUE.forEach(function (s, i) {
      pistes.appendChild(el('<section class="slide' + (s[4] ? ' avecImage' : '') + '">' + (s[3] ? '<img class="logo" src="icone-192.png" alt="">' : '') + (s[4] ? '<div class="capture"><img src="bienvenue/' + s[4] + '.webp" alt=""></div>' : '') + '<div class="txt"><div class="num">' + String(i + 1).padStart(2, "0") + " · " + s[0].toUpperCase() + "</div><h3>" + s[1] + "</h3>" + s[2] + "</div></section>"));
      pts.appendChild(document.createElement("i"));
    });
    document.body.appendChild(e);
    function idx() { return Math.round(pistes.scrollLeft / Math.max(1, pistes.clientWidth)); }
    function maj() { var i = idx(); [].forEach.call(pts.children, function (p, k) { p.classList.toggle("on", k === i); }); $("bBv").textContent = i >= BIENVENUE.length - 1 ? "Commencer" : "Suivant"; }
    pistes.addEventListener("scroll", function () { window.requestAnimationFrame(maj); });
    function fermer() { ecrire("carnet_bienvenue_vue", { date: new Date().toISOString() }); ecrire("carnet_tuto_vu", { date: new Date().toISOString(), via: "bienvenue" }); e.remove(); fini && fini(); }
    $("bBv").onclick = function () { var i = idx(); if (i >= BIENVENUE.length - 1) fermer(); else pistes.scrollTo({ left: (i + 1) * pistes.clientWidth, behavior: "smooth" }); };
    e.querySelector(".passer").onclick = fermer;
    maj();
  }

  /* ---------- Enchaînement à la première ouverture ---------- */
  // Connexion → accord → inscription → tutoriel. Un élève déjà inscrit sur un autre téléphone retrouve son profil.
  function suite() {
    var C = window.__connexionML, moi = C && C.connecte() ? C.moi() : null;
    if (moi && moi.consentement && moi.consentement.sante && !lire("carnet_accord")) ecrire("carnet_accord", moi.consentement);
    if (moi && moi.genre && !lire("carnet_profil")) ecrire("carnet_profil", { pseudo: moi.pseudo || "", genre: moi.genre, naissance: String(moi.naissance || "").slice(0, 10) });
    var A = lire("carnet_accord");
    if (!(A && A.sante && A.majeur)) return ecranAccord(suite);
    if (!lire("carnet_profil")) return ecranInscription(function () { suite(); });
    if (!lire("carnet_tuto_vu")) return tutoriel();
  }
  function demarrer() {
    if (SERVEUR_ACTIF && window.__connexionML && !window.__connexionML.connecte()) {
      if (!lire("carnet_bienvenue_vue")) return bienvenue(function () { ecranConnexion(function () {}); });
      return ecranConnexion(function () {});
    }
    if (/importer/.test(location.hash)) return ecranImport();
    suite();
  }
  // L'intro passe avant le Carnet (Sami, 01/12 : « je veux qu'on tombe sur l'intro direct »).
  // Tant qu'un écran d'intro est attendu, le Carnet reste caché ; l'intro démarre dès que <body> existe.
  function besoinIntro() {
    if (SERVEUR_ACTIF && window.__connexionML && !window.__connexionML.connecte()) return true;
    if (/importer/.test(location.hash)) return true;
    var C = window.__connexionML, moi = C && C.connecte() ? C.moi() : null;
    var A = lire("carnet_accord") || (moi && moi.consentement);
    if (!(A && A.sante && A.majeur)) return true;
    if (!lire("carnet_profil") && !(moi && moi.genre)) return true;
    return !lire("carnet_tuto_vu");
  }
  if (besoinIntro()) {
    var cache = document.createElement("style");
    cache.textContent = "html.mlIntro,html.mlIntro body{background:#0B0B0A!important}html.mlIntro body>*:not(.ecran):not(#ecranDemarrage):not(style):not(script){visibility:hidden!important}";
    document.head.appendChild(cache);
    document.documentElement.classList.add("mlIntro");
    var garde = setInterval(function () {
      if (document.readyState !== "loading" && document.body && !document.querySelector(".ecran")) {
        document.documentElement.classList.remove("mlIntro"); clearInterval(garde);
      }
    }, 300);
  }
  var lance = false;
  function lancer() { if (lance || !document.body) return; lance = true; demarrer(); }
  if (document.body) lancer();
  else {
    var mo = new MutationObserver(function () { if (document.body) { mo.disconnect(); lancer(); } });
    mo.observe(document.documentElement, { childList: true });
    document.addEventListener("DOMContentLoaded", lancer);
  }
})();
