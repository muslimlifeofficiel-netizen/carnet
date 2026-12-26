/* Carnet de Suivi : connexion, inscription et tutoriel (l'intro).
   Ordre à la première ouverture : connexion (quand le serveur est en ligne) → accord (index.html) → inscription → tutoriel.
   Le tutoriel se revoit depuis « Comment ça marche ». Textes : brouillon de Claude du 27/11, à valider par Sami. */
(function () {
  var SERVEUR_ACTIF = window.CARNET_SERVEUR_ACTIF === true; // passe à true quand carnet.muslimlifefitness.com répond
  var $ = function (id) { return document.getElementById(id); };
  function lire(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function el(html) { var d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstChild; }

  function langue() { return window.__langueML ? window.__langueML.html("choixLangue") : ""; }

  var css = document.createElement("style");
  css.textContent = [
    ".ecran{position:fixed;inset:0;background:#0B0B0A;color:#F2EFE8;z-index:99990;overflow:auto;padding:calc(32px + env(safe-area-inset-top,0px)) 20px calc(40px + env(safe-area-inset-bottom,0px));font:15px/1.5 -apple-system,Roboto,sans-serif}",
    ".ecran h2{font-family:BebasML,'Bebas Neue',Impact,sans-serif;font-weight:400;font-size:40px;letter-spacing:.03em;line-height:1;margin:8px 0 10px}.ecran .logo{display:block;width:72px;height:72px;border-radius:18px;margin:8px 0 22px}.ecran.centre{display:flex;flex-direction:column;justify-content:center}",
    ".slide h3{font-family:BebasML,'Bebas Neue',Impact,sans-serif;font-weight:400;letter-spacing:.03em}.slide h3{font-size:44px!important;line-height:1!important}.slide .ar{font-family:'Noto Naskh Arabic','Geeza Pro','Segoe UI',serif;font-size:34px;line-height:1.35;letter-spacing:0;direction:rtl;unicode-bidi:isolate}@media (min-width:820px){.ar{font-size:40px}}.slide .logo{width:84px;height:84px;border-radius:20px;margin:0 0 26px}.slide.avecImage{justify-content:flex-start;padding-top:48px}.slide.avecImage h3{font-size:38px!important;margin:6px 0 8px!important}.slide.avecImage p{font-size:16px}.capture{flex:0 1 auto;max-height:52vh;overflow:hidden;border-radius:18px;border:1px solid #2E2D2A;box-shadow:0 18px 40px rgba(0,0,0,.6);margin:0 0 22px;-webkit-mask-image:linear-gradient(#000 82%,transparent);mask-image:linear-gradient(#000 82%,transparent)}.capture img{display:block;width:100%}.ecran .gris{color:#9A968D;font-size:14px;margin:0 0 20px}",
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
    ".insc1{display:flex;flex-direction:column;background:#FAF8F4;color:#141414}.insc1 .defil{flex:1;overflow-y:auto;padding:48px 22px 20px;max-width:460px;width:100%;margin:0 auto;box-sizing:border-box}.insc1 .tete{margin-bottom:26px}.insc1 .tete h2{font-size:30px;margin:6px 0 6px;color:#141414}.insc1 .tete p{color:#6E6B64;margin:0}.insc1 .num{font-size:12px;letter-spacing:2px;color:#9A7212;font-weight:700}.insc1 .bloc{background:#fff;border:1px solid #E2DED6;border-radius:16px;padding:16px;margin-bottom:14px;box-shadow:0 3px 14px rgba(20,20,20,.04)}.insc1 .bloc .t{display:block;font-size:13px;font-weight:700;color:#141414;letter-spacing:.3px;margin-bottom:10px}.insc1 input{font-size:17px;margin:0;width:100%;box-sizing:border-box;background:#FAF8F4;color:#141414;border:1px solid #D9D6CF;color-scheme:light}.insc1 input[type=number]{background:#FAF8F4!important;color:#141414!important;border:1px solid #D9D6CF!important;-moz-appearance:textfield}.insc1 input[type=number]::-webkit-inner-spin-button{-webkit-appearance:none}.insc1 input::placeholder,.insc1 textarea::placeholder{color:#A8A49B}.insc1 textarea{font:inherit;font-size:16px;width:100%;box-sizing:border-box;background:#FAF8F4;color:#141414;border:1px solid #D9D6CF;border-radius:12px;padding:12px 14px;resize:none;margin:0}.insc1 .choix{margin:0}.insc1 .choix button{background:#FAF8F4;color:#141414;border-color:#D9D6CF}.insc1 .aide span+span{white-space:nowrap}.insc1 .aide{display:flex;justify-content:space-between;gap:10px;font-size:12.5px;color:#6E6B64;margin-top:8px}.insc1 .aide.col{margin:0;align-items:center}.insc1 .avLigne{display:flex;align-items:center;gap:16px}.insc1 .avatarChoix{flex:none;display:flex;align-items:center;justify-content:center;width:84px;height:84px;border-radius:50%;border:2px dashed #B98716;cursor:pointer;overflow:hidden;font-size:34px;color:#B98716;background:#FAF8F4}.avatarChoix img{width:100%;height:100%;object-fit:cover}.insc1 .bas{padding:12px 22px calc(26px + env(safe-area-inset-bottom,0px));max-width:460px;width:100%;margin:0 auto;box-sizing:border-box}.insc1 .bas button{width:100%;background:#141414;color:#fff}.insc1 .bas button:disabled{background:#D9D6CF;color:#8A867D;opacity:1}",
    ".mlToast{position:fixed;left:50%;top:14px;transform:translate(-50%,-140%);z-index:99994;display:flex;align-items:center;gap:12px;background:#FAF8F4;color:#141414;border-radius:14px;padding:12px 18px 12px 14px;box-shadow:0 8px 30px rgba(0,0,0,.35);font-family:Archivo,Helvetica Neue,Arial,sans-serif;transition:transform .4s cubic-bezier(.2,.8,.2,1);max-width:calc(100vw - 32px);box-sizing:border-box}.mlToast.on{transform:translate(-50%,0)}.mlToast .ok{flex:none;width:28px;height:28px;border-radius:50%;background:#141414;color:#fff;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:700}.mlToast b{display:block;font-size:15px}.mlToast small{display:block;font-size:12.5px;color:#9A7212;font-weight:700;margin-top:1px}",
    "html.mlPremier #vueJour .retour{visibility:hidden}",
    ".visite{position:fixed;inset:0;z-index:99995;opacity:0;transition:opacity .35s}.visite.on{opacity:1}.visite.sort{opacity:0}.vTrou{position:fixed;border-radius:18px;box-shadow:0 0 0 200vmax rgba(5,5,5,.82);transition:all .45s cubic-bezier(.2,.8,.2,1);pointer-events:none}.vBulle{position:fixed;background:#FAF8F4;color:#141414;border-radius:16px;padding:16px 18px 14px;box-sizing:border-box;opacity:0;transform:translateY(6px);transition:opacity .3s,transform .3s;font-family:Archivo,Helvetica Neue,Arial,sans-serif}.vBulle.on{opacity:1;transform:none}.vNum{font-size:11px;letter-spacing:2px;color:#9A7212;font-weight:700;min-height:13px}.vBulle h4{margin:4px 0 6px;font-size:19px}.vBulle p{margin:0;font-size:14.5px;line-height:1.45;color:#3A3833}.vBas{display:flex;justify-content:space-between;align-items:center;margin-top:14px}.vBas button{border:0;border-radius:12px;padding:10px 16px;font-weight:700;font-size:14px;cursor:pointer;font-family:inherit}.vSuite{background:#141414;color:#fff;margin-left:auto}.vPasser{background:none;color:#6E6B64}",
    ".choixLangue{position:absolute;top:calc(14px + env(safe-area-inset-top,0px));left:18px;z-index:2;display:flex;border:1px solid #2E2D2A;border-radius:99px;padding:2px}.ecran .choixLangue button{width:auto;margin:0;padding:6px 12px;border-radius:99px;background:none;color:#9A968D;font:600 12.5px -apple-system,Roboto,sans-serif}.ecran .choixLangue button.on{background:#F2EFE8;color:#0B0B0A}",
    ".tuto .bas{padding:0 20px calc(28px + env(safe-area-inset-bottom,0px))}.ecran .passer{position:absolute;top:calc(18px + env(safe-area-inset-top,0px));right:18px;color:#9A968D;font-size:14px;background:none;border:0;width:auto;margin:0;padding:6px}"
  ].join("\n");
  document.head.appendChild(css);

  /* ---------- Connexion : mot de passe, ou code par e-mail (première fois et oubli) ---------- */
  // Sami, 08/12 : « un nouveau code pour la première fois, mais ensuite on passe par mot de passe »
  function ecranConnexion(fini) {
    var e = el('<div class="ecran centre">' + langue() + '<img class="logo" src="icone-192.png" alt=""><h2 id="tCo">Connexion</h2><p class="gris" id="pCo">Ton e-mail et ton mot de passe.</p>'
      + '<label class="t">Ton e-mail</label><input id="iMail" type="email" autocomplete="username email">'
      + '<div id="zMdp"><label class="t">Ton mot de passe</label><input id="iMdp" type="password" autocomplete="current-password"></div>'
      + '<div id="zCode" hidden><label class="t">Le code reçu</label><input id="iCode" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div>'
      + '<button id="bCo">Me connecter</button><div class="etat" id="eCo"></div>'
      + '<div id="zLien" class="renvoi"><button type="button" id="bVersCode" class="lien">Mot de passe oublié ?</button><button type="button" id="bCreer" class="lien">Créer mon compte</button></div>'
      + '<div id="zDeja" class="renvoi" hidden><button type="button" id="bDeja" class="lien">J\'ai déjà un compte</button></div>'
      + '<div id="zRenvoi" class="renvoi" hidden><button type="button" id="bRenvoi" class="lien">Renvoyer le code</button><button type="button" id="bAutre" class="lien">Revenir au mot de passe</button></div></div>');
    document.body.appendChild(e);
    var mode = "mdp", otp = null, attente = null;
    function minuteur() {
      // Renvoi possible au bout de 30 secondes (le serveur limite aussi les demandes).
      var n = 30; $("bRenvoi").disabled = true; $("bRenvoi").textContent = "Renvoyer le code (" + n + " s)";
      clearInterval(attente);
      attente = setInterval(function () {
        n--; if (n > 0) { $("bRenvoi").textContent = "Renvoyer le code (" + n + " s)"; return; }
        clearInterval(attente); $("bRenvoi").disabled = false; $("bRenvoi").textContent = "Renvoyer le code";
      }, 1000);
    }
    // Ouverture sur « Créer mon compte », « J'ai déjà un compte » en dessous (Sami, 09/12)
    function versCode(oubli) {
      mode = "code"; otp = null; $("zMdp").hidden = true; $("zLien").hidden = true; $("zDeja").hidden = false; $("iMdp").value = "";
      $("tCo").textContent = oubli === true ? "Mot de passe oublié" : "Créer mon compte";
      $("pCo").innerHTML = "Entre l'e-mail que tu as donné à ton coach.<br>Tu reçois un code à 6 chiffres, puis tu choisis ton mot de passe.";
      $("bCo").textContent = "Recevoir mon code"; $("eCo").textContent = ""; $("iMail").focus();
    }
    function versMdp() {
      mode = "mdp"; otp = null; clearInterval(attente); $("iMail").disabled = false;
      $("zCode").hidden = true; $("zRenvoi").hidden = true; $("iCode").value = ""; $("zMdp").hidden = false; $("zLien").hidden = false; $("zDeja").hidden = true;
      $("tCo").textContent = "Connexion"; $("pCo").textContent = "Ton e-mail et ton mot de passe."; $("bCo").textContent = "Me connecter"; $("eCo").textContent = "";
    }
    function envoyer() {
      var C = window.__connexionML;
      $("eCo").textContent = "Envoi…";
      return C.demanderCode($("iMail").value.trim()).then(function (id) {
        otp = id; $("zCode").hidden = false; $("zRenvoi").hidden = false; $("iMail").disabled = true;
        $("bCo").textContent = "Valider"; $("eCo").textContent = "Code envoyé. Regarde tes e-mails, et tes spams.";
        minuteur(); $("iCode").focus();
      }, function (er) {
        $("eCo").textContent = er && er.code === "not_found" ? "Aucun compte ne correspond à cette adresse. Vérifie-la, ou demande à ton coach."
          : er && er.code === "invalid_argument" && er.message ? er.message : "Impossible d'envoyer le code. Réessaie dans un instant.";
      });
    }
    $("bCo").onclick = function () {
      var C = window.__connexionML;
      if (mode === "mdp") {
        var m = $("iMail").value.trim(), p = $("iMdp").value;
        if (!m || !p) { $("eCo").textContent = "Remplis ton e-mail et ton mot de passe."; return; }
        $("eCo").textContent = "Connexion…";
        return C.connexionMdp(m, p).then(function () { ecrire("carnet_tuto_vu", { date: new Date().toISOString(), via: "compte existant" }); try { sessionStorage.setItem("carnet-auto", "1"); } catch (_) {} location.reload(); }, function (er) {
          $("eCo").textContent = er && er.code === "resource_exhausted" ? er.message
            : "E-mail ou mot de passe faux. Mot de passe oublié : reçois un code.";
        });
      }
      if (!otp) return envoyer();
      C.validerCode(otp, $("iCode").value.trim()).then(function (u) {
        // après un code : l'élève choisit son mot de passe (première fois ou oubli)
        // un compte qui avait déjà un mot de passe (oubli) n'est pas nouveau : pas de visite (Sami, 09/12 : « la visite, que pour les nouveaux »)
        if (u && u.mdp) ecrire("carnet_tuto_vu", { date: new Date().toISOString(), via: "compte existant" });
        e.remove(); ecranMdp(!(u && u.mdp), function () { try { sessionStorage.setItem("carnet-auto", "1"); } catch (_) {} location.reload(); });
      }, function () { $("eCo").textContent = "Code faux ou expiré."; });
    };
    $("iMdp").onkeydown = function (ev) { if (ev.key === "Enter") $("bCo").click(); };
    $("bVersCode").onclick = function () { versCode(true); };
    $("bCreer").onclick = function () { versCode(false); };
    $("bDeja").onclick = versMdp;
    versCode(false); // on arrive sur « Créer mon compte »
    $("bRenvoi").onclick = function () { $("iCode").value = ""; envoyer(); };
    $("bAutre").onclick = versMdp;
  }

  // Choix du mot de passe : après le premier code, après un oubli, ou pour un élève déjà connecté qui n'en a pas encore.
  function ecranMdp(premier, fini, opts) {
    opts = opts || {};
    var e = el('<div class="ecran centre"><img class="logo" src="icone-192.png" alt=""><h2>' + (premier ? "Choisis ton mot de passe" : "Nouveau mot de passe") + '</h2>'
      + (premier ? '' : '<p class="gris">Il remplace l\'ancien.</p>') // Sami, 09/12 : phrase inutile sur le premier écran
      + (opts.ancien ? '<label class="t">Mot de passe actuel</label><input id="iAmdp" type="password" autocomplete="current-password" maxlength="72">' : "")
      + '<label class="t">' + (opts.ancien ? "Nouveau mot de passe" : "Mot de passe") + ' <small class="gris">(8 caractères au moins)</small></label><input id="iNmdp" type="password" autocomplete="new-password" maxlength="72">'
      + '<label style="display:flex;gap:10px;align-items:center;margin:0 0 14px"><input type="checkbox" id="cVoir" style="width:auto;margin:0"><span class="gris">Afficher</span></label>'
      + '<button id="bNmdp" disabled>Enregistrer</button><div class="etat" id="eNmdp"></div>'
      + (opts.annuler ? '<div class="renvoi"><button type="button" id="bAnMdp" class="lien">Annuler</button></div>' : "") + '</div>');
    document.body.appendChild(e);
    $("iNmdp").oninput = function () { $("bNmdp").disabled = this.value.length < 8; };
    $("cVoir").onchange = function () { $("iNmdp").type = this.checked ? "text" : "password"; if ($("iAmdp")) $("iAmdp").type = $("iNmdp").type; };
    if (opts.annuler) $("bAnMdp").onclick = function () { e.remove(); };
    $("bNmdp").onclick = function () {
      var v = $("iNmdp").value; if (v.length < 8) return;
      $("bNmdp").disabled = true; $("eNmdp").textContent = "Enregistrement…";
      window.__connexionML.choisirMdp(v, $("iAmdp") ? $("iAmdp").value : "").then(function () { e.remove(); fini(); }, function (er) {
        $("bNmdp").disabled = false; $("eNmdp").textContent = er && er.message ? er.message : "Pas enregistré. Réessaie.";
      });
    };
    setTimeout(function () { $("iNmdp").focus(); }, 200);
  }
  window.__ecranMdpML = ecranMdp;


  /* ---------- Accord (3 cases), gardé sur le téléphone et envoyé au serveur ---------- */
  function ecranAccord(fini) {
    var e = el('<div class="ecran"><h2>Avant de commencer</h2><p class="gris">Tes données sont à toi. Seul ton coach les voit.</p>'
      + '<label style="display:flex;gap:10px;margin:0 0 14px"><input type="checkbox" id="c18" style="width:auto;margin:3px 0 0"><span><b>J\'ai 18 ans ou plus.</b></span></label>'
      + '<label style="display:flex;gap:10px;margin:0 0 14px"><input type="checkbox" id="cSante" style="width:auto;margin:3px 0 0"><span><b>J\'accepte que le Carnet garde mes données de santé pour mon suivi</b> : poids, mesures de ma balance, données de ma montre, pointages, bilans et photos (frères seulement). Seul mon coach les voit. Je peux retirer cet accord et faire effacer mes données à tout moment.</span></label>'
      + '<label style="display:flex;gap:10px;margin:0 0 14px"><input type="checkbox" id="cIA" style="width:auto;margin:3px 0 0"><span><b>J\'accepte que l\'IA prépare mon Résumé du jour et lise mon PDF de coaching.</b> Elle tourne sur le serveur du Carnet : rien ne part ailleurs. Elle ne reçoit ni mon nom, ni mon e-mail, ni mes photos.<br><small class="gris">Facultatif. Sans cette case, le Carnet marche, sans le Résumé du jour.</small></span></label>'
      // Mon IA choisie dès le départ (Sami, 03/12 : « c'est décidé en amont ou après dans les paramètres »)
      + '<div style="margin:0 0 16px 30px"><b style="font-size:14px">Mon IA</b><label style="display:flex;gap:10px;margin:8px 0 0"><input type="radio" name="rIA" value="carnet" checked style="width:auto;margin:3px 0 0"><span>L\'IA du Carnet <small class="gris">(conseillé, rien à régler, elle lit aussi la photo de tes plats)</small></span></label>'
      + '<label style="display:flex;gap:10px;margin:8px 0 0"><input type="radio" name="rIA" value="perso" style="width:auto;margin:3px 0 0"><span>J\'ai ma propre clé (Claude, OpenAI…) <small class="gris">: je la règle juste après, ou plus tard dans Paramètres.</small></span></label></div>'
      + '<button id="bAccord" disabled>Commencer</button><p class="gris" style="margin-top:14px"><a href="confidentialite.html" style="color:#DBAF42">Lire la page de confidentialité</a></p></div>');
    document.body.appendChild(e);
    function maj() { $("bAccord").disabled = !($("c18").checked && $("cSante").checked); }
    $("c18").onchange = maj; $("cSante").onchange = maj;
    $("bAccord").onclick = function () {
      var r = { majeur: true, sante: true, ia: $("cIA").checked, date: new Date().toISOString(), version: "2026-11-30" };
      ecrire("carnet_accord", r);
      var C = window.__connexionML;
      var envoi = (SERVEUR_ACTIF && C && C.connecte()) ? C.profil({ consentement: r }) : Promise.resolve();
      var perso = (document.querySelector('input[name="rIA"]:checked') || {}).value === "perso";
      if (perso) ecrire("carnet_monia_a_regler", true);
      envoi.then(function () { e.remove(); fini(); }, function () { e.remove(); fini(); });
    };
  }

  // « J'ai ma propre clé » coché à l'accord : réglages de Mon IA ouverts une fois l'élève connecté
  (function regleMonIA(n) {
    if (!lire("carnet_monia_a_regler")) return;
    var e = window.__etatML ? window.__etatML() : null, pret = e && e.userId && window.__monIA && !document.querySelector(".ecran");
    if (pret) { try { localStorage.removeItem("carnet_monia_a_regler"); } catch (x) {} window.__monIA.ouvrirReglages(); return; }
    if (n < 300) setTimeout(function () { regleMonIA(n + 1); }, 2000);
  })(0);

  /* ---------- Inscription en pages, dans le style de la bienvenue (Sami, 01/12/2026) ----------
     Pseudo, frère ou sœur, date de naissance, puis l'avatar (frères seulement : pas de photo pour les sœurs). */
  var DESC_MAX = 100; // comme la description de la couverture (profil/description.js)
  var PSEUDO_MAX = 16; // Sami, 01/12 : 24 trop long ; X 15, Xbox 12, surnoms Fortnite 16
  function reduirePhoto(fichier) {
    return new Promise(function (ok, ko) {
      var img = new Image(), url = URL.createObjectURL(fichier);
      img.onload = function () {
        var c = Math.min(img.width, img.height), t = Math.min(512, c), cv = document.createElement("canvas");
        cv.width = cv.height = t;
        cv.getContext("2d").drawImage(img, (img.width - c) / 2, (img.height - c) / 2, c, c, 0, 0, t, t);
        URL.revokeObjectURL(url);
        cv.toBlob(function (b) { b ? ok(b) : ko(new Error("photo")); }, "image/jpeg", 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(url); ko(new Error("photo")); };
      img.src = url;
    });
  }
  function ecranInscription(fini) {
    var r = { pseudo: "", genre: null, naissance: "", taille: "", photo: null, description: "" };
    var e = el('<div class="ecran insc1"><div class="defil"><div class="tete"><div class="num">INSCRIPTION</div><h2>Faisons connaissance</h2><p>Ton premier pas, avant de commencer.</p></div>'
      + '<div class="bloc"><label class="t" for="iPseudo">Ton pseudo</label><input id="iPseudo" maxlength="' + PSEUDO_MAX + '" autocomplete="nickname" placeholder="Ex. Abou Yahya"><div class="aide"><span>Visible au classement.</span><span id="nPseudo">0 / ' + PSEUDO_MAX + '</span></div></div>'
      + '<div class="bloc"><label class="t">Tu es</label><div class="choix"><button class="frere" data-g="frere">Un frère</button><button class="soeur" data-g="soeur">Une sœur</button></div><div class="aide"><span>Chacun son classement, séparé.</span></div></div>'
      + '<div class="bloc"><label class="t" for="iNaiss">Ta date de naissance</label><input id="iNaiss" type="date" max="' + new Date().toISOString().slice(0, 10) + '"><div class="aide"><span>Pour ta composition et ton métabolisme.</span></div></div>'
      + '<div class="bloc"><label class="t" for="iTaille">Ta taille</label><input id="iTaille" type="number" inputmode="numeric" min="120" max="230" placeholder="Ex. 178"><div class="aide"><span>En centimètres. Pour ta balance et ton IMC.</span></div></div>'
      + '<div class="bloc"><label class="t" for="iDesc">Une phrase qui te définit</label><textarea id="iDesc" maxlength="' + DESC_MAX + '" rows="2" placeholder="Quelques mots sur toi"></textarea><div class="aide"><span>Visible sur ta couverture. Facultatif.</span><span id="nDesc">0 / ' + DESC_MAX + '</span></div></div>'
      + '<div class="bloc" id="bAvatar"><label class="t">Ton avatar</label><div class="avLigne"><label class="avatarChoix"><span id="vAv">+</span><input id="iAv" type="file" accept="image/*" hidden></label><div class="aide col"><span id="eAv">Facultatif. Tu pourras le changer plus tard.</span></div></div></div>'
      + '</div><div class="bas"><button id="bIns" disabled>Continuer</button></div></div>');
    document.body.appendChild(e);
    function valide() { return r.pseudo.trim().length > 0 && !!r.genre && /^\d{4}-\d{2}-\d{2}$/.test(r.naissance) && +r.taille >= 120 && +r.taille <= 230; }
    function maj() { $("bIns").disabled = !valide(); }
    $("iPseudo").oninput = function () { r.pseudo = this.value.slice(0, PSEUDO_MAX); $("nPseudo").textContent = r.pseudo.length + " / " + PSEUDO_MAX; maj(); };
    e.querySelectorAll(".choix button").forEach(function (b) {
      b.onclick = function () {
        r.genre = b.dataset.g;
        e.querySelectorAll(".choix button").forEach(function (x) { x.classList.toggle("on", x === b); });
        maj();
      };
    });
    $("iNaiss").onchange = $("iNaiss").oninput = function () { r.naissance = this.value; maj(); };
    $("iTaille").oninput = function () { r.taille = this.value; maj(); };
    $("iDesc").oninput = function () { r.description = this.value.slice(0, DESC_MAX); $("nDesc").textContent = r.description.length + " / " + DESC_MAX; };
    $("iAv").onchange = function () {
      var f = this.files && this.files[0]; if (!f) return;
      $("eAv").textContent = "Préparation…";
      reduirePhoto(f).then(function (b) { r.photo = b; $("vAv").innerHTML = '<img src="' + URL.createObjectURL(b) + '" alt="">'; $("eAv").textContent = "Belle photo. Touche pour la changer."; },
        function () { $("eAv").textContent = "Cette image ne passe pas. Essaie une autre photo."; });
    };
    $("bIns").onclick = function () { if (valide()) enregistrer(); };
    function enregistrer() {
      $("bIns").disabled = true; $("bIns").textContent = "Enregistrement…";
      var p = { pseudo: r.pseudo.trim().slice(0, PSEUDO_MAX), genre: r.genre, naissance: r.naissance };
      ecrire("carnet_profil", p);
      var fini0 = fini; fini = function (x) { try { window.__pseudoML && window.__pseudoML(x && x.pseudo); } catch (_) {} fini0(x); };
      var C = window.__connexionML;
      if (!(SERVEUR_ACTIF && C && C.connecte() && window.claude)) { e.remove(); fini(p); return; }
      var uid = C.moi().id, avatar = null;
      C.profil({ pseudo: p.pseudo, genre: p.genre, naissance: p.naissance + " 00:00:00.000Z" })
        .then(function () { return r.photo ? claude.use("assets").then(function (a) { return a.upload(new File([r.photo], "avatar.jpg", { type: "image/jpeg" }), { public: true }) /* photo de profil visible au classement (09/12) */; }).then(function (x) { avatar = x && (x.id || x.url); }, function () {}) : null; })
        .then(function () { return claude.use("db"); })
        .then(function (db) {
          var prof = { type: "profil", pseudo: p.pseudo, genre: p.genre, maj: new Date().toISOString() };
          if (avatar) { prof.avatar = avatar; prof.avatarSrc = avatar; }
          var d = r.description.replace(/\s+/g, " ").trim().slice(0, DESC_MAX); if (d) prof.description = d;
          try { window.__profilML = Object.assign({}, window.__profilML || {}, prof); } catch (x) {}
          return Promise.all([
            db.collection("data/users/" + uid).doc("profil").set(prof, { merge: true }),
            db.collection("data/users/" + uid).doc("corps-profil").set({ type: "corpsProfil", naissance: p.naissance, taille: Math.round(+r.taille) }, { merge: true })
          ]);
        })
        .then(function () { e.remove(); fini(p); try { window.__descRendML && window.__descRendML(); } catch (x) {} }, function () { e.remove(); fini(p); });
    }
    setTimeout(function () { $("iPseudo").focus(); }, 80);
  }

  /* ---------- Tuto : visite guidée sur le vrai Carnet (Sami, 01/12/2026) ----------
     Fondu au noir, un élément éclairé à la fois, à quoi il sert. On finit sur le premier pointage. */
  function etapesVisite(genre) {
    var soeur = genre === "soeur";
    return [
      { q: ".couv", t: "Ton dashboard", p: "Tu trouveras ton pseudo, ton rang, tes points et tes infos." },
      { q: ".action", t: "Ton pointage", p: "Chaque jour, tu pointes ta journée en 30 secondes. Plus tu es assidu, plus tu gagnes de points." },
      { q: ".bilanbtn:not(#btnCoaching)", t: "Ton bilan du vendredi", p: "Tu fais le point sur ta semaine. Les infos sont envoyées à ton coach automatiquement." },
      { q: "#btnCoaching", t: "Ton coaching", p: "Infuse ton coaching ici. Le Carnet le lit, en tire les informations et te guide à travers lui." },
      { q: "#iaCarte", t: "Ton résumé du jour", p: "Les points forts et les points faibles du moment, avec les conseils de l'IA." },
      { q: ".menu", t: "Tes outils", p: "Ton carnet de sport, ton compteur de calories et tout le reste." },
      { q: "#menuBtn", t: "Ton menu", p: "Ton profil, le classement et les paramètres." },
      { q: ".action", t: "À toi", p: "Commence par ton premier pointage !", fin: true }
    ];
  }
  function tutoriel(fini, etapes) {
    var p = lire("carnet_profil") || {}, mot = !!etapes;
    var E = (etapes || etapesVisite(p.genre)).filter(function (x) { return document.querySelector(x.q); });
    if (!E.length) { ecrire("carnet_tuto_vu", { date: new Date().toISOString() }); fini && fini(); return; }
    var v = el('<div class="visite"><div class="vTrou"></div><div class="vBulle"><div class="vNum"></div><h4></h4><p></p><div class="vBas"><button class="vPasser">Passer</button><button class="vSuite">Suivant</button></div></div></div>');
    document.body.appendChild(v);
    var trou = v.querySelector(".vTrou"), bulle = v.querySelector(".vBulle"), i = 0, cible = null;
    function placer() {
      if (!cible) return;
      var r = cible.getBoundingClientRect(), m = 8, H = window.innerHeight, W = window.innerWidth;
      trou.style.cssText = "top:" + (r.top - m) + "px;left:" + (r.left - m) + "px;width:" + (r.width + 2 * m) + "px;height:" + (r.height + 2 * m) + "px";
      var bh = bulle.offsetHeight, bw = Math.min(360, W - 32), lx = Math.max(16, Math.min(W - bw - 16, r.left + r.width / 2 - bw / 2));
      bulle.style.width = bw + "px"; bulle.style.left = lx + "px";
      var dessous = r.bottom + m + 14, dessus = r.top - m - 14 - bh;
      bulle.style.top = (dessous + bh < H - 12 ? dessous : dessus > 12 ? dessus : Math.max(12, H - bh - 16)) + "px";
    }
    function montrer() {
      var x = E[i];
      cible = document.querySelector(x.q);
      bulle.classList.remove("on");
      bulle.querySelector(".vNum").textContent = x.num != null ? x.num : x.fin ? "" : (i + 1) + " / " + (E.length - 1);
      bulle.querySelector("h4").textContent = x.t;
      bulle.querySelector("p").textContent = x.p;
      bulle.querySelector(".vSuite").textContent = x.fin ? (x.bouton || "Pointer aujourd'hui") : "Suivant";
      bulle.querySelector(".vPasser").hidden = !!x.fin || mot;
      var r = cible.getBoundingClientRect(), H = window.innerHeight;
      var y = window.scrollY + r.top - Math.max(90, (H - r.height) / 2 - 80);
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
      setTimeout(function () { placer(); bulle.classList.add("on"); }, 450);
    }
    function fermer(pointer) {
      if (!mot) ecrire("carnet_tuto_vu", { date: new Date().toISOString(), via: "visite" });
      if (pointer && !mot) { ecrire("carnet_mot_fin", { attente: true }); guetterPremierRang(); }
      window.removeEventListener("resize", placer); window.removeEventListener("scroll", placer);
      v.classList.add("sort"); setTimeout(function () { v.remove(); }, 300);
      fini && fini();
    }
    window.addEventListener("resize", placer); window.addEventListener("scroll", placer, { passive: true });
    v.querySelector(".vSuite").onclick = function () { if (E[i].fin) fermer(!mot); else { i++; montrer(); } };
    v.querySelector(".vPasser").onclick = function () { if (mot) return fermer(false); i = E.length - 1; montrer(); }; // le premier pointage est obligatoire (Sami, 01/12)
    requestAnimationFrame(function () { v.classList.add("on"); montrer(); });
  }
  // Premier pointage obligatoire après la visite (Sami, 01/12/2026) : la page de pointage s'ouvre, sans bouton retour.
  function guetterPremierRang() {
    var M = lire("carnet_mot_fin");
    if (!M || !M.attente) return;
    document.documentElement.classList.add("mlPremier");
    var a0 = document.querySelector(".action");
    if (a0 && !document.querySelector("#vueJour:not([hidden])")) a0.click();
  }
  // Dès qu'une journée est pointée, le mode « premier pointage » s'arrête (14/12/2026, Sami : « le pointer aujourd'hui il n'y a toujours
  // pas le retour en arrière ») : il ne s'arrêtait qu'à l'animation du rang Wood, qui ne se joue pas pour un compte déjà plus haut.
  window.__premierPointageFaitML = function () {
    var M = lire("carnet_mot_fin");
    if (M && M.attente) ecrire("carnet_mot_fin", { attente: false, fait: !!M.fait });
    document.documentElement.classList.remove("mlPremier");
  };
  // À la fermeture de l'animation du rang Wood : retour au tableau de bord et dernier mot, une seule fois.
  window.addEventListener("ml:rangFerme", function (ev) {
    document.documentElement.classList.remove("mlPremier");
    var cle = ev && ev.detail && ev.detail.cle, M = lire("carnet_mot_fin");
    if (cle !== "Wood" || (M && M.fait)) return;
    ecrire("carnet_mot_fin", { attente: false, fait: true, date: new Date().toISOString() });
    var r = document.querySelector("#vueJour:not([hidden]) .retour");
    if (r) r.click();
    setTimeout(function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
      tutoriel(null, [
        { q: ".couv", num: "PREMIER POINTAGE", t: "Waw, tu es passé rang Wood, ma chaa Allah !", p: "Ta série commence aujourd'hui. Chaque jour pointé te rapproche du rang suivant." },
        { q: ".couv", fin: true, num: "", t: "Voilà, tu connais les bases.", p: "Pour le reste, à toi de découvrir. Profite bien.", bouton: "Bismillah" }
      ]);
    }, 700);
  });
  // Bandeau de validation (Sami, 01/12 : « il manque une petite bannière, journée pointée, pareil pour le bilan »).
  window.__toastML = function (titre, sous) {
    var t = el('<div class="mlToast"><span class="ok">✓</span><span><b></b><small></small></span></div>');
    t.querySelector("b").textContent = titre; t.querySelector("small").textContent = sous || "";
    if (!sous) t.querySelector("small").remove();
    document.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add("on"); });
    setTimeout(function () { t.classList.remove("on"); setTimeout(function () { t.remove(); }, 400); }, 2800);
  };
  // La visite attend que le Carnet soit affiché (fin de l'intro, accueil rendu).
  function lancerVisite() {
    var essais = 0, t = setInterval(function () {
      var a = document.querySelector(".action");
      var pret = a && a.getBoundingClientRect().height > 0 && !document.documentElement.classList.contains("mlIntro") && !document.querySelector(".ecran");
      if (pret || ++essais > 60) { clearInterval(t); if (pret) setTimeout(function () { tutoriel(); }, 600); }
    }, 250);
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
    ["Bienvenue", "<span class=\"ar\">السلام عليكم ورحمة الله وبركاته</span>", "<p>Bienvenue dans ton Carnet de Suivi.</p><p>Le meilleur des apps santé, réuni dans une seule.</p><p>Ta santé, ton sport et ta nutrition au même endroit, et ton coach qui avance avec toi, semaine après semaine.</p>", true],
    ["Engagement", "Ici, tu tiens ta parole", "<p>Chaque jour, tu fais ton pointage. C'est ce qui t'oblige à rester discipliné, même quand la motivation baisse.</p><p>Et d'un coup d'œil, tu vois comment s'est passée chacune de tes journées.</p>", false, "pointage"],
    ["Le vendredi", "Chaque vendredi, ton bilan", "<p>Le vendredi, tu fais le point sur ta semaine. Tu vois ton évolution, et chaque bilan reste écrit dans l'app.</p><p>Ta fiche part automatiquement à ton coach, tu n'as rien à envoyer.</p>", false, "bilan"],
    ["Tout se mérite", "Chaque effort te rapporte", "<p>Tout ce que tu fais te rapporte des points !</p><p>Plus tu en gagnes, plus ton rang monte. Ton app change avec toi, et tu grimpes au classement.</p>", false, "rangs"],
    ["Ton coaching", "Infuse ton coaching !", "<p>Mets ton Coaching Premium dans l'app. Elle lit ta partie santé, ta partie sport et ta partie nutrition, et range tout au bon endroit.</p><p>Tu sais quoi faire sans fouiller dans le document.</p>", false, "infusion"],
    ["L'IA t'accompagne", "Une IA qui te suit", "<p>Ton coaching, tes pointages, tes bilans du vendredi : tout est lu et résumé pour toi. Le Carnet te conseille, te met en garde et t'encourage !</p><p>Et elle tourne sur notre propre serveur : personne d'autre ne voit tes données.</p>", false, "resume"],
    ["Des outils", "Des outils pour t'aider", "<p>En plus de tout ça, tu as un carnet de sport, un compteur de calories avec photo du plat et code-barres, un chrono, ta balance et ta montre connectées.</p><p>De quoi profiter à fond de ton aventure chez Muslim Life !</p>", false, "outils"]
  ];
  function bienvenue(fini) {
    var e = el('<div class="ecran tuto">' + langue() + '<button class="passer">Passer</button><div class="pistes"></div><div class="points"></div><div class="bas"><button id="bBv">Suivant</button></div></div>');
    var pistes = e.querySelector(".pistes"), pts = e.querySelector(".points");
    BIENVENUE.forEach(function (s, i) {
      pistes.appendChild(el('<section class="slide' + (s[4] ? ' avecImage' : '') + '">' + (s[3] ? '<img class="logo" src="icone-192.png" alt="">' : '') + (s[4] ? '<div class="capture"><img src="bienvenue/' + s[4] + '.webp" alt=""></div>' : '') + '<div class="txt"><div class="num">' + String(i + 1).padStart(2, "0") + " · " + s[0].toUpperCase() + "</div><h3>" + s[1] + "</h3>" + s[2] + "</div></section>"));
      pts.appendChild(document.createElement("i"));
    });
    document.body.appendChild(e);
    function idx() { return Math.round(pistes.scrollLeft / Math.max(1, pistes.clientWidth)); }
    function maj() { var i = idx(); [].forEach.call(pts.children, function (p, k) { p.classList.toggle("on", k === i); }); $("bBv").textContent = i >= BIENVENUE.length - 1 ? "Commencer" : "Suivant"; }
    pistes.addEventListener("scroll", function () { window.requestAnimationFrame(maj); });
    function fermer() { ecrire("carnet_bienvenue_vue", { date: new Date().toISOString() }); e.remove(); fini && fini(); }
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
    if (!lire("carnet_profil")) return ecranInscription(function () { suite(); });
    var A = lire("carnet_accord");
    if (!(A && A.sante && A.majeur)) return ecranAccord(suite);
    if (moi && moi.mdp === false) return ecranMdp(true, suite); // compte d'avant le mot de passe (08/12)
    if (!lire("carnet_tuto_vu")) return lancerVisite();
    guetterPremierRang();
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
    return false;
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
