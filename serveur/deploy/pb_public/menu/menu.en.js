/* Menu du compte (Sami, 02/12/2026 : « un menu avec les paramètres en bas, au-dessus le profil et comment le changer », « les 3 traits »,
   « en haut à gauche les trois traits puis juste après mon logo, comme Facebook »). Panneau qui glisse depuis la gauche.
   Profil : avatar, pseudo, phrase, date de naissance, taille (frère ou sœur affiché, non modifiable : le serveur le refuse).
   Paramètres : apparence, notifications, IA du Carnet, contacter le coach, confidentialité, déconnexion, suppression du compte. */
(function () {
  // Notifications (Sami, 08/12/2026 : « dans les paramètres il y a même pas le bouton ; ça devrait être notifications »).
  // Réglées dans l'app Android (CarnetNatif) ; sur le site, on dit qu'elles sont dans l'app.
  function natifN() { var N = window.CarnetNatif; return N && N.notifs ? N : null; }
  function notifsEtat() { try { return JSON.parse(natifN().notifs()); } catch (e) { return null; } }
  function notifsHtml() {
    var N = natifN(), e = N ? notifsEtat() : null;
    if (!e) return '<div class="mcLi"><span class="tx">Notifications<small>' + (window.CarnetNatif ? "Update the Android app to set them here." : "In the Android app: a reminder to check in your day and one for your Friday review.") + '</small></span></div>';
    var h = '<button type="button" class="mcLi" data-nf="point"><span class="tx">Evening notification<small>Check in your day, at ' + e.heure + ' :00, if it isn\'t done yet</small></span><span class="mcSw' + (e.point ? " on" : "") + '"></span></button>';
    h += '<label class="mcLi" data-nfh' + (e.point ? "" : " hidden") + '><span class="tx">Evening notification time</span><select data-nfheure style="font:inherit;background:var(--surface);color:inherit;border:1px solid var(--rule);border-radius:10px;padding:6px 8px">';
    for (var k = 17; k <= 23; k++) h += '<option value="' + k + '"' + (k === e.heure ? " selected" : "") + '>' + k + ' h</option>';
    h += '</select></label>';
    h += '<button type="button" class="mcLi" data-nf="bilan"><span class="tx">Friday notification<small>Fill in your review, at 7 am, if it isn\'t done yet</small></span><span class="mcSw' + (e.bilan ? " on" : "") + '"></span></button>';
    if (e.autorise === false) h += '<button type="button" class="mcLi" data-nfsys><span class="tx">Notifications blocked by your phone<small>Tap here to allow them</small></span><span class="fl">›</span></button>';
    return h;
  }
  function branchNotifs(pan) {
    var N = natifN(); if (!N) return;
    function enregistre() {
      var p = pan.querySelector('[data-nf="point"] .mcSw'), b = pan.querySelector('[data-nf="bilan"] .mcSw'), hr = pan.querySelector("[data-nfheure]");
      try { N.notifsRegle(!!(p && p.classList.contains("on")), !!(b && b.classList.contains("on")), hr ? +hr.value : 21); } catch (e) {}
    }
    [].forEach.call(pan.querySelectorAll("[data-nf]"), function (bt) {
      bt.onclick = function () { var sw = bt.querySelector(".mcSw"); sw.classList.toggle("on");
        if (bt.dataset.nf === "point") { var l = pan.querySelector("[data-nfh]"); if (l) l.hidden = !sw.classList.contains("on"); }
        enregistre(); };
    });
    var hr = pan.querySelector("[data-nfheure]"); if (hr) hr.onchange = function () { enregistre(); var t = pan.querySelector('[data-nf="point"] small'); if (t) t.textContent = "Check in your day, at " + hr.value + " :00, if it isn't done yet"; };
    var sys = pan.querySelector("[data-nfsys]"); if (sys) sys.onclick = function () { try { N.notifsReglages(); } catch (e) {} };
  }
  // Installer l'app (Sami, 21/12/2026) : un seul bouton pour tous, l'explication en dessous. Absent dans l'app Android elle-même.
  var APK = "https://github.com/muslimlifeofficiel-netizen/carnet/releases/download/carnet-android/carnet-ml.apk";
  // « Écrire à mon coach » : WhatsApp de Sami, frères et sœurs (Sami, 21/12).
  function installerHtml() {
    if (window.CarnetNatif) return "";
    if (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return ""; // app Android seulement (Sami, 21/12)
    return '<section class="mcCarte"><a class="mcB mcBl" href="' + APK + '">Install the app</a><p class="mcEx">This button downloads the Carnet\'s Android app to your phone. Open the downloaded file, allow the installation if your phone asks, then sign in with your email and password.</p></section>';
  }
  var PSEUDO_MAX = 16, DESC_MAX = 100;
  var css = document.createElement("style");
  css.textContent =
    '.mlBarre{display:flex;align-items:center;gap:12px;margin:0 0 12px}' +
    '.mlMenuBtn{width:42px;height:42px;border-radius:12px;border:0;background:transparent;color:var(--ink);display:grid;place-items:center;cursor:pointer;margin-left:-8px}' +
    '.mlMenuBtn svg{width:26px;height:26px}' +
    '.mlLogo{height:22px;width:auto;display:block}:root[data-mode="clair"] .mlLogo{filter:invert(1)}' + // logo écriture blanc (Sami), noir en mode clair
    '.mcVoile{position:fixed;inset:0;z-index:8500;background:rgba(0,0,0,.5);opacity:0;transition:opacity .25s}.mcVoile.on{opacity:1}' +
    '.mcPan{position:fixed;top:0;left:0;bottom:0;z-index:8600;width:min(400px,92vw);background:var(--paper);color:var(--ink);overflow-y:auto;transform:translateX(-100%);transition:transform .3s cubic-bezier(.2,.8,.2,1);padding:calc(16px + env(safe-area-inset-top,0px)) 18px calc(28px + env(safe-area-inset-bottom,0px));box-sizing:border-box;box-shadow:12px 0 40px rgba(0,0,0,.3)}' +
    '.mcPan.on{transform:none}' +
    '.mcHaut{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}.mcHaut h2{font-family:var(--display);font-size:26px;letter-spacing:.03em;margin:0}' +
    '.mcX{width:36px;height:36px;border-radius:50%;border:1px solid var(--rule);background:transparent;color:inherit;font-size:18px;cursor:pointer}' +
    '.mcCarte{background:var(--surface);border:1px solid var(--rule);border-radius:16px;padding:16px;margin-bottom:14px}' +
    '.mcT{font-size:11px;letter-spacing:.1em;text-transform:uppercase;font-weight:700;color:var(--muted);margin:0 0 10px}' +
    '.mcAv{display:flex;align-items:center;gap:14px;margin-bottom:14px}.mcAv label{width:72px;height:72px;border-radius:50%;overflow:hidden;flex:none;cursor:pointer;display:grid;place-items:center;background:var(--rule-soft,rgba(127,127,127,.12));border:2px solid var(--rule);font-size:28px;font-weight:700;color:var(--muted)}' +
    '.mcAv img{width:100%;height:100%;object-fit:cover}.mcAv small{font-size:12.5px;color:var(--muted);line-height:1.4}' +
    '.mcCh{display:block;margin-bottom:12px}.mcCh>span{display:flex;justify-content:space-between;font-size:13px;font-weight:600;margin-bottom:6px}.mcCh>span i{font-style:normal;color:var(--muted);font-weight:500}' +
    '.mcCh input,.mcCh textarea{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:11px 12px;border-radius:12px;border:1px solid var(--rule);background:var(--paper);color:var(--ink);resize:none}' +
    '.mcFixe{display:flex;justify-content:space-between;align-items:center;font-size:14px;padding:4px 0 2px}.mcFixe small{color:var(--muted);font-size:12px}' +
    '.mcB{width:100%;font:inherit;font-size:15px;font-weight:700;padding:13px;border-radius:13px;border:0;background:var(--ink);color:var(--paper);cursor:pointer;margin-top:4px}.mcB:disabled{opacity:.5}' +
    '.mcEtat{font-size:12.5px;color:var(--muted);text-align:center;margin-top:8px;min-height:16px}' +
    '.mcLi{display:flex;align-items:center;gap:12px;width:100%;font:inherit;font-size:14.5px;color:inherit;text-decoration:none;background:none;border:0;border-top:1px solid var(--rule);padding:13px 2px;text-align:left;cursor:pointer}' +
    '.mcLi:first-of-type{border-top:0}.mcLi .tx{flex:1}.mcLi .tx small{display:block;font-size:12px;color:var(--muted);margin-top:2px}.mcLi .fl{color:var(--muted)}' +
    '.mcLi.ko{color:var(--ko)}' +
    '.mcSeg{display:flex;border:1px solid var(--rule);border-radius:99px;padding:2px}.mcSeg button{font:inherit;font-size:12.5px;padding:6px 12px;border:0;border-radius:99px;background:none;color:var(--muted);cursor:pointer}.mcSeg button.on{background:var(--ink);color:var(--paper)}' +
    '.mcSw{width:46px;height:28px;border-radius:99px;background:var(--rule);position:relative;flex:none;transition:background .2s}.mcSw::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:transform .2s}.mcSw.on{background:var(--sante)}.mcSw.on::after{transform:translateX(18px)}' +
    '.mcHaut .g{display:flex;align-items:center;gap:6px}.mcRet{width:36px;height:36px;margin-left:-8px;border:0;background:none;color:inherit;font-size:26px;line-height:1;cursor:pointer;display:none}.mcPan.sous .mcRet{display:block}' +
    '.mcVue{display:none}.mcVue.on{display:block;animation:mcIn .28s cubic-bezier(.2,.8,.2,1)}.mcVue.on.ar{animation-name:mcAr}' +
    '@keyframes mcIn{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:none}}@keyframes mcAr{from{opacity:0;transform:translateX(-24px)}to{opacity:1;transform:none}}' +
    '.mcListe{padding:2px 16px}' +
    '.mcMoi{display:flex;align-items:center;gap:14px;width:100%;font:inherit;color:inherit;text-align:left;background:var(--surface);border:1px solid var(--rule);border-radius:16px;padding:14px 16px;margin-bottom:14px;cursor:pointer}' +
    '.mcMoi .av{width:54px;height:54px;border-radius:50%;overflow:hidden;flex:none;display:grid;place-items:center;background:var(--rule-soft,rgba(127,127,127,.12));border:2px solid var(--rule);font-size:22px;font-weight:700;color:var(--muted)}.mcMoi .av img{width:100%;height:100%;object-fit:cover}' +
    '.mcMoi .tx{flex:1;min-width:0}.mcMoi b{display:block;font-size:16.5px}.mcMoi small{display:block;font-size:12.5px;color:var(--muted);margin-top:3px}.mcMoi .fl{color:var(--muted);font-size:20px}' +
    '.mcLi .fl{font-size:20px;line-height:1}' +
    '.mcBl{display:block;box-sizing:border-box;text-align:center;text-decoration:none;margin:0}.mcEx{margin:12px 0 0;font-size:13.5px;line-height:1.5;color:var(--muted)}' +
    '.mcVer{text-align:center;font-size:11.5px;color:var(--muted);margin-top:6px}' +
    '.pied #modeBtn,.pied #modeBtn+br,.pied #cRazBtn{display:none!important}' + // déplacés dans le menu
    '@media(prefers-reduced-motion:reduce){.mcPan,.mcVoile{transition:none}}';
  document.head.appendChild(css);

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function C() { return window.__connexionML; }
  function uid() { var c = C(); return c && c.connecte() && c.moi() ? c.moi().id : null; }
  function db() { return window.claude ? claude.use("db") : Promise.reject(new Error("offline")); }
  function lireDoc(d, id) { return d.collection("data/users/" + uid()).doc(id).get().then(function (s) { return s && s.exists ? (s.data() || {}) : {}; }).catch(function () { return {}; }); }
  function reduirePhoto(f) {
    return new Promise(function (ok, ko) {
      var img = new Image(), url = URL.createObjectURL(f);
      img.onload = function () { var c = Math.min(img.width, img.height), t = Math.min(512, c), cv = document.createElement("canvas"); cv.width = cv.height = t;
        cv.getContext("2d").drawImage(img, (img.width - c) / 2, (img.height - c) / 2, c, c, 0, 0, t, t); URL.revokeObjectURL(url);
        cv.toBlob(function (b) { b ? ok(b) : ko(new Error("photo")); }, "image/jpeg", 0.86); };
      img.onerror = function () { URL.revokeObjectURL(url); ko(new Error("photo")); }; img.src = url;
    });
  }

  var voile, pan, ouvert = false;
  function ouvrir() {
    if (ouvert) return; ouvert = true;
    voile = document.createElement("div"); voile.className = "mcVoile";
    pan = document.createElement("aside"); pan.className = "mcPan"; pan.setAttribute("role", "dialog"); pan.setAttribute("aria-label", "My account");
    pan.innerHTML = '<div class="mcHaut"><span class="g"><button type="button" class="mcRet" aria-label="Back">‹</button><h2>My account</h2></span><button type="button" class="mcX" aria-label="Close">×</button></div><div class="mcC"><p class="mcEtat">Loading…</p></div>';
    document.body.appendChild(voile); document.body.appendChild(pan);
    requestAnimationFrame(function () { voile.classList.add("on"); pan.classList.add("on"); });
    voile.onclick = fermer; pan.querySelector(".mcX").onclick = fermer;
    remplir();
  }
  function fermer() {
    if (!ouvert) return; ouvert = false;
    voile.classList.remove("on"); pan.classList.remove("on");
    var v = voile, p = pan; setTimeout(function () { v.remove(); p.remove(); }, 320);
  }

  function remplir() {
    var c = C(), moi = c && c.connecte() ? c.moi() : null, base;
    (moi ? db().then(function (d) { base = d; return Promise.all([lireDoc(d, "profil"), lireDoc(d, "corps-profil")]); }) : Promise.resolve([{}, {}])).then(function (r) {
      var prof = Object.assign({}, window.__profilML || {}, r[0]), cp = r[1];
      var pseudo = prof.pseudo || (moi && moi.pseudo) || "", genre = prof.genre || (moi && moi.genre) || "";
      var naiss = cp.naissance || (moi && String(moi.naissance || "").slice(0, 10)) || "", taille = cp.taille || "";
      var consent = (moi && moi.consentement) || {}, mode = document.documentElement.dataset.mode === "clair" ? "clair" : "sombre";
      var ver = (document.querySelector(".pied span") || {}).textContent || "";
      var av = prof.avatar ? '<img src="/_blob/' + esc(prof.avatar) + '" alt="">' : esc((pseudo || "?").charAt(0).toUpperCase());
      var nouvellePhoto = null;
      var mini = prof.avatar ? '<img src="/_blob/' + esc(prof.avatar) + '" alt="">' : esc((pseudo || "?").charAt(0).toUpperCase());
      pan.querySelector(".mcC").innerHTML =
        '<div class="mcVue on" data-v="compte">' +
        '<button type="button" class="mcMoi" data-go="profil"><span class="av">' + mini + '</span><span class="tx"><b>' + esc(pseudo || "My profile") + '</b><small>View and edit my profile</small></span><span class="fl">›</span></button>' +
        '<section class="mcCarte mcListe"><button type="button" class="mcLi" data-cl><span class="tx">Leaderboard<small>' + esc(window.__placeML ? "#" + window.__placeML.place + " of " + window.__placeML.n : "Your place among the students") + '</small></span><span class="fl">›</span></button></section>' +
        '<section class="mcCarte mcListe">' +
        '<button type="button" class="mcLi" data-go="param"><span class="tx">Settings<small>Appearance, notifications, AI</small></span><span class="fl">›</span></button>' +
        '<a class="mcLi" href="https://wa.me/212694243330"><span class="tx">Message my coach</span><span class="fl">›</span></a>' +
        '<a class="mcLi" href="confidentialite.en.html"><span class="tx">Privacy</span><span class="fl">›</span></a></section>' +
        '<section class="mcCarte mcListe"><button type="button" class="mcLi" data-out><span class="tx">Sign out</span><span class="fl">›</span></button></section>' +
        '<p class="mcVer">' + esc(ver) + '</p></div>' +
        '<div class="mcVue" data-v="profil"><section class="mcCarte">' +
        '<div class="mcAv"><label>' + av + '<input type="file" accept="image/*" hidden data-av></label><small>Tap your photo to change it.</small></div>' +
        '<label class="mcCh"><span>Nickname <i data-np>' + pseudo.length + ' / ' + PSEUDO_MAX + '</i></span><input data-ps maxlength="' + PSEUDO_MAX + '" value="' + esc(pseudo) + '"></label>' +
        '<label class="mcCh"><span>Description <i data-nd>' + String(prof.description || "").length + ' / ' + DESC_MAX + '</i></span><textarea data-de rows="2" placeholder="A few words about you" maxlength="' + DESC_MAX + '">' + esc(prof.description || "") + '</textarea></label>' +
        '<label class="mcCh"><span>Date of birth</span><input type="date" data-na value="' + esc(naiss) + '" max="' + new Date().toISOString().slice(0, 10) + '"></label>' +
        '<label class="mcCh"><span>Height <i>in cm</i></span><input type="number" inputmode="numeric" min="120" max="230" data-ta value="' + esc(taille) + '"></label>' +
        '<div class="mcFixe"><span>You are: <b>' + (genre === "soeur" ? "a sister" : genre === "frere" ? "a brother" : "not specified") + '</b></span><small>To change it, message your coach.</small></div>' +
        '<button type="button" class="mcB" data-ok>Save</button><p class="mcEtat" data-et></p></section></div>' +
        '<div class="mcVue" data-v="param">' + installerHtml() + '<section class="mcCarte mcListe">' +
        (window.__langueML ? '<div class="mcLi"><span class="tx">Language</span>' + window.__langueML.html("mcSeg") + '</div>' : "") +
        '<div class="mcLi"><span class="tx">Appearance</span><span class="mcSeg"><button type="button" data-mode="clair"' + (mode === "clair" ? ' class="on"' : "") + '>Light</button><button type="button" data-mode="sombre"' + (mode === "sombre" ? ' class="on"' : "") + '>Dark</button></span></div>' +
        notifsHtml() +
        '<button type="button" class="mcLi" data-ia><span class="tx">The Carnet\'s AI<small>Daily summary and reading of your coaching.</small></span><span class="mcSw' + (consent.ia === true ? " on" : "") + '"></span></button>' +
        '<button type="button" class="mcLi" data-monia><span class="tx">My AI<small>' + esc(window.__monIA ? window.__monIA.nom() : "Carnet AI") + ' · or your own key</small></span><span class="fl">›</span></button>' +
        '<button type="button" class="mcLi" data-mdp><span class="tx">Password<small>Change my password</small></span><span class="fl">›</span></button>' +
        '</section><section class="mcCarte mcListe"><button type="button" class="mcLi ko" data-del><span class="tx">Delete my account</span><span class="fl">›</span></button></section></div>';
      var q = function (s) { return pan.querySelector(s); };
      branchNotifs(pan);
      var TITRES = { compte: "My account", profil: "My profile", param: "Settings" };
      function aller(v, retour) {
        [].forEach.call(pan.querySelectorAll(".mcVue"), function (x) { var on = x.dataset.v === v; x.classList.toggle("on", on); x.classList.toggle("ar", on && !!retour); });
        pan.querySelector(".mcHaut h2").textContent = TITRES[v]; pan.classList.toggle("sous", v !== "compte"); pan.scrollTop = 0;
      }
      [].forEach.call(pan.querySelectorAll("[data-go]"), function (b) { b.onclick = function () { aller(b.dataset.go); }; });
      q(".mcRet").onclick = function () { aller("compte", true); };
      q("[data-cl]").onclick = function () { fermer(); setTimeout(function () { window.__ouvrirClassementML && window.__ouvrirClassementML(); }, 320); };
      q("[data-ps]").oninput = function () { q("[data-np]").textContent = this.value.length + " / " + PSEUDO_MAX; };
      q("[data-de]").oninput = function () { q("[data-nd]").textContent = this.value.length + " / " + DESC_MAX; };
      function choisirAv() {
        var f = this.files && this.files[0]; if (!f) return;
        reduirePhoto(f).then(function (b) { nouvellePhoto = b; q(".mcAv label").innerHTML = '<img src="' + URL.createObjectURL(b) + '" alt=""><input type="file" accept="image/*" hidden data-av>'; q("[data-av]").onchange = choisirAv; })
          .catch(function () { q("[data-et]").textContent = "This image doesn't work. Try another photo."; });
      }
      q("[data-av]").onchange = choisirAv;
      [].forEach.call(pan.querySelectorAll("[data-mode]"), function (b) {
        b.onclick = function () { if (b.dataset.mode !== (document.documentElement.dataset.mode === "clair" ? "clair" : "sombre")) { var m = document.getElementById("modeBtn"); m && m.click(); }
          [].forEach.call(pan.querySelectorAll("[data-mode]"), function (x) { x.classList.toggle("on", x === b); }); };
      });
      q("[data-mdp]").onclick = function () { var u = C() && C().moi(); fermer(); setTimeout(function () { if (window.__ecranMdpML) window.__ecranMdpML(!(u && u.mdp), function () { var t = document.createElement("div"); t.className = "mlToast on"; t.innerHTML = '<span class="ok">✓</span><b>Password saved</b>'; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2500); }, { ancien: !!(u && u.mdp), annuler: true }); }, 300); };
      q("[data-monia]").onclick = function () { fermer(); setTimeout(function () { if (window.__monIA) window.__monIA.ouvrirReglages(); }, 300); };
      q("[data-ia]").onclick = function () {
        var sw = this.querySelector(".mcSw"), on = !sw.classList.contains("on"); if (!moi) return;
        sw.classList.toggle("on", on);
        c.profil({ consentement: Object.assign({}, consent, { ia: on }) }).then(function (u) { consent = (u && u.consentement) || consent; })
          .catch(function () { sw.classList.toggle("on", !on); });
      };
      q("[data-out]").onclick = function () { if (c && c.deconnecter) c.deconnecter(); location.reload(); };
      q("[data-del]").onclick = function () { fermer(); var b = document.getElementById("cRazBtn"); if (b) setTimeout(function () { b.click(); }, 330); };
      q("[data-ok]").onclick = function () {
        var bt = this, et = q("[data-et]"), ps = q("[data-ps]").value.replace(/\s+/g, " ").trim().slice(0, PSEUDO_MAX),
          de = q("[data-de]").value.replace(/\s+/g, " ").trim().slice(0, DESC_MAX), na = q("[data-na]").value, ta = parseInt(q("[data-ta]").value, 10);
        if (!ps) { et.textContent = "Your nickname can't be empty."; return; }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(na)) { et.textContent = "Enter your date of birth."; return; }
        if (!(ta >= 120 && ta <= 230)) { et.textContent = "Your height in centimeters, between 120 and 230."; return; }
        if (!moi || !base) { et.textContent = "Sign in to save."; return; }
        bt.disabled = true; et.textContent = "Saving…";
        var avatar = null;
        c.profil({ pseudo: ps, naissance: na + " 00:00:00.000Z" })
          .then(function () { return nouvellePhoto ? claude.use("assets").then(function (a) { return a.upload(new File([nouvellePhoto], "avatar.jpg", { type: "image/jpeg" }), { public: true }) /* photo de profil visible au classement (09/12) */; }).then(function (x) { avatar = x && (x.id || x.url); }) : null; })
          .then(function () { return Promise.all([lireDoc(base, "profil"), lireDoc(base, "corps-profil")]); })
          .then(function (r2) {
            var p = Object.assign({}, r2[0], { type: "profil", pseudo: ps, description: de, maj: new Date().toISOString() }); if (avatar) p.avatar = avatar;
            if (!de) delete p.description;
            var k = Object.assign({}, r2[1], { type: "corpsProfil", naissance: na, taille: ta });
            return Promise.all([base.collection("data/users/" + uid()).doc("profil").set(p), base.collection("data/users/" + uid()).doc("corps-profil").set(k)]);
          })
          .then(function () { et.textContent = "Saved."; setTimeout(function () { location.reload(); }, 600); })
          .catch(function (e) { bt.disabled = false; et.textContent = "It wasn't saved. " + ((e && e.message) || ""); });
      };
    });
  }

  // Barre ☰ + logo sur toutes les pages (14/12/2026, Sami : « le logo Muslim Life avec le menu, il faut qu'il apparaisse partout ; pareil pour le footer ») :
  // en haut de l'app (au-dessus de chaque écran), et dans les pages plein écran (calories, classement) avec le pied de page.
  function barre(id) {
    var bar = document.createElement("div"); bar.className = "mlBarre";
    bar.innerHTML = '<button type="button"' + (id ? ' id="' + id + '"' : "") + ' class="mlMenuBtn" aria-label="My account"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>' +
      '<img class="mlLogo" src="menu/logo-ecriture.png" alt="Muslim Life">';
    bar.querySelector("button").onclick = ouvrir;
    if (window.__notifsML) bar.appendChild(window.__notifsML.bouton()); // lettre des notifications, à droite (Sami, 24/12)
    return bar;
  }
  function habiller(page) {
    var c = page.firstElementChild; if (!c || c.querySelector(":scope > .mlBarre")) return;
    c.insertBefore(barre(), c.firstChild);
    var pd = document.querySelector("footer.pied");
    if (pd && !c.querySelector("footer.pied")) { var f = document.createElement("footer"); f.className = "pied mlPiedCopie"; var lg = pd.querySelector(":scope > img"), cp = pd.querySelector(":scope > span");
      if (lg) f.appendChild(lg.cloneNode(true)); if (cp) f.appendChild(cp.cloneNode(true)); c.appendChild(f); }
  }
  function poser() {
    var v = document.getElementById("vueAccueil"); if (!v || document.getElementById("menuBtn")) return;
    v.parentNode.insertBefore(barre("menuBtn"), v);
    [].forEach.call(document.querySelectorAll(".kcVue, .clVue"), habiller);
    new MutationObserver(function (ms) { ms.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1 && n.matches && n.matches(".kcVue, .clVue")) habiller(n); }); }); })
      .observe(document.body, { childList: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", poser); else poser();
  window.__menuCompteML = { ouvrir: ouvrir };
})();
