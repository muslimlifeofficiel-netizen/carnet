/* Connexion de la balance et de la montre, dans une fenêtre guidée (Sami, 02/12/2026 : « les boutons ne font rien,
   il faudrait que ça ouvre un pop-up et qu'on puisse connecter, un truc pro »).
   Balance : app Android du Carnet (pont natif) ou Chrome (Web Bluetooth), même protocole FFB0 (ICOMON / Fitdays).
   Montre : app Android du Carnet seulement (Health Connect ; une page web ne peut pas le lire).
   window.__appareilsML.balance(profil, sauveTaille) -> Promise({kg, ohms, compo}) ou null si fermé
   window.__appareilsML.montre() -> Promise(donnees Health Connect) ou null si fermé */
(function () {
  var ICO = {
    balance: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8.5 8.5a5 5 0 0 1 7 0"/><path d="M12 8.5 13.2 6.6"/></svg>',
    montre: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="6.5" y="6" width="11" height="12" rx="3"/><path d="M9 6l.6-3h4.8l.6 3M9 18l.6 3h4.8l.6-3M12 9.5V12l1.6 1.2"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
  };
  var css = document.createElement("style");
  css.textContent =
    '.cxVoile{position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center;animation:cxF .2s ease-out}' +
    '@media(min-width:560px){.cxVoile{align-items:center}}' +
    '.cxFen{width:100%;max-width:440px;background:var(--surface,#1c1c1a);color:var(--ink,#fff);border-radius:22px 22px 0 0;padding:22px 20px calc(20px + env(safe-area-inset-bottom,0px));box-shadow:0 -10px 40px rgba(0,0,0,.35);animation:cxM .28s cubic-bezier(.2,.8,.2,1);position:relative;text-align:center}' +
    '@media(min-width:560px){.cxFen{border-radius:22px}}' +
    '.cxX{position:absolute;top:12px;right:12px;width:34px;height:34px;border-radius:50%;border:1px solid var(--rule,#444);background:transparent;color:inherit;font-size:18px;cursor:pointer}' +
    '.cxIc{width:64px;height:64px;margin:6px auto 12px;border-radius:18px;display:grid;place-items:center;background:var(--rule-soft,rgba(255,255,255,.06));color:var(--ink,#fff);position:relative}' +
    '.cxIc svg{width:32px;height:32px}' +
    '.cxIc.cherche::after{content:"";position:absolute;inset:-6px;border-radius:22px;border:2px solid var(--sport,#8094F0);animation:cxOnde 1.4s ease-out infinite}' +
    '.cxIc.ok{background:var(--sante,#5DAE8B);color:#fff}' +
    '.cxT{font-family:var(--display,inherit);font-size:24px;letter-spacing:.03em;margin:0 0 6px}' +
    '.cxP{font-size:14px;line-height:1.45;color:var(--muted,#aaa);margin:0 auto 14px;max-width:340px}' +
    '.cxEt{list-style:none;padding:0;margin:0 auto 16px;max-width:320px;text-align:left;font-size:13.5px}' +
    '.cxEt li{display:flex;gap:10px;align-items:flex-start;padding:6px 0}' +
    '.cxEt b{flex:0 0 22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:12px;background:var(--rule,#333)}' +
    '.cxKg{font-family:var(--display,inherit);font-size:54px;line-height:1;margin:4px 0 2px;font-variant-numeric:tabular-nums}' +
    '.cxKg small{font-size:20px;margin-left:4px;color:var(--muted,#aaa)}' +
    '.cxEtat{font-size:13px;color:var(--muted,#aaa);min-height:18px;margin:6px 0 14px}' +
    '.cxGr{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0 16px}' +
    '.cxGr div{border:1px solid var(--rule,#333);border-radius:12px;padding:10px 4px}.cxGr b{display:block;font-size:17px}.cxGr span{font-size:11px;color:var(--muted,#aaa)}' +
    '.cxB{display:block;width:100%;font:inherit;font-size:15px;font-weight:700;padding:14px;border-radius:14px;border:0;background:var(--ink,#fff);color:var(--surface,#111);cursor:pointer;text-decoration:none;box-sizing:border-box}' +
    '.cxB2{display:block;width:100%;margin-top:8px;font:inherit;font-size:13.5px;padding:10px;border-radius:12px;border:0;background:transparent;color:var(--muted,#aaa);cursor:pointer;text-decoration:underline}' +
    '.cxTaille{display:flex;gap:8px;align-items:center;justify-content:center;margin:0 0 14px;font-size:14px}' +
    '.cxTaille span{white-space:nowrap}.cxTaille input{width:90px!important;flex:0 0 90px;font:inherit;font-size:16px;padding:9px 10px;border-radius:10px;border:1px solid var(--rule,#444);background:transparent;color:inherit;text-align:center}' +
    '.cxErr{color:var(--ko,#e57373)}' +
    '.cxLs{max-height:42vh;overflow-y:auto;margin:4px 0 12px;text-align:left}' +
    '.cxAp{display:flex;align-items:center;gap:12px;width:100%;font:inherit;color:inherit;background:transparent;border:1px solid var(--rule,#333);border-radius:14px;padding:12px 14px;margin-bottom:8px;cursor:pointer;text-align:left;animation:cxF .25s ease-out}' +
    '.cxAp.bal{border-color:var(--sport,#8094F0);background:rgba(128,148,240,.08)}.cxAp .tx{flex:1;min-width:0}.cxAp b{display:block;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.cxAp small{display:block;font-size:12px;color:var(--muted,#aaa);margin-top:2px}.cxAp .tag{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--sport,#8094F0)}' +
    '.cxSig{display:flex;gap:2px;align-items:flex-end;height:14px}.cxSig i{width:3px;border-radius:1px;background:var(--rule,#444)}.cxSig i.on{background:var(--ink,#fff)}' +
    '.cxAstuce{font-size:12.5px;color:var(--muted,#aaa);text-align:left;margin:0 auto 14px;max-width:340px;line-height:1.5}' +
    '@keyframes cxF{from{opacity:0}}@keyframes cxM{from{transform:translateY(24px);opacity:0}}' +
    '@keyframes cxOnde{0%{opacity:.9;transform:scale(.92)}100%{opacity:0;transform:scale(1.25)}}' +
    '@media(prefers-reduced-motion:reduce){.cxVoile,.cxFen,.cxIc.cherche::after{animation:none}}';
  document.head.appendChild(css);

  function fenetre() {
    var v = document.createElement("div"); v.className = "cxVoile";
    v.innerHTML = '<div class="cxFen" role="dialog" aria-modal="true"><button type="button" class="cxX" aria-label="Fermer">×</button><div class="cxC"></div></div>';
    document.body.appendChild(v);
    var f = { v: v, c: v.querySelector(".cxC"), fermee: false, surFerme: null,
      ferme: function () { if (f.fermee) return; f.fermee = true; v.remove(); if (f.surFerme) f.surFerme(); } };
    v.querySelector(".cxX").addEventListener("click", f.ferme);
    v.addEventListener("click", function (e) { if (e.target === v) f.ferme(); });
    return f;
  }
  /* Composition à partir de l'impédance : formules « Xiaomi / Zepp Life » publiées par bodymiscale
     (github.com/dckiller51/bodymiscale, licence Apache-2.0, metrics/impedance.py et weight.py), lues le 02/12/2026.
     Mêmes définitions que les apps de balance (muscle = poids − graisse − os), donc comparables à Fitdays.
     Estimation : la balance de Sami est une ICOMON, pas une Xiaomi ; les chiffres peuvent différer un peu de son app. */
  function borne(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function compo(w, z, p) {
    if (!p || !p.cm || !p.age || !(z > 100 && z < 1500)) return null;
    var h = p.cm, a = p.age, F = !!p.femme;
    var lbm = (h * 9.058 / 100) * (h / 100) + w * 0.32 + 12.226 - z * 0.0068 - a * 0.0542, adj, co = 1;
    if (!F) { adj = 0.8; co = w < 61 ? 0.98 : 1; }
    else { adj = a <= 49 ? 9.25 : 7.25; if (w > 60) co = 0.96 * (h > 160 ? 1.03 : 1); else if (w < 50) co = 1.02 * (h > 160 ? 1.03 : 1); }
    var gras = borne((1 - ((lbm - adj) * co / w)) * 100, 5, 75);
    var eau = (100 - gras) * 0.7; eau = borne(eau * (eau <= 50 ? 1.02 : 0.98), 35, 75);
    var os = (( F ? 0.245691014 : 0.18016894) - lbm * 0.05158) * -1; os = os > 2.2 ? os + 0.1 : os - 0.1; if ((F && os > 5.1) || (!F && os > 5.2)) os = 8; os = borne(os, 0.5, 8);
    var muscle = w - gras / 100 * w - os; if ((F && muscle >= 84) || (!F && muscle >= 93.5)) muscle = 120; muscle = borne(muscle, 10, 120);
    var prot = borne(muscle / w * 100 - eau, 5, 32);
    var bmr = borne(F ? 864.6 + w * 10.2036 - h * 0.39336 - a * 6.204 : 877.8 + w * 14.916 - h * 0.726 - a * 8.976, 500, 5000);
    return { gras: gras, maigre: w - gras / 100 * w, eau: eau, os: os, muscle: muscle, proteines: prot, bmr: bmr };
  }
  function nb(v, d) { return Number(v).toFixed(d).replace(".", ","); }

  /* ---------- Balance : protocole FFB0 (copie fidèle du pont natif, natif.js), transport au choix ---------- */
  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function chk(f) { var s = 0; for (var i = 3; i <= 18; i++) s += f[i]; return s & 0x1f; }
  function protocole(profil, ecrire, suivi, fin) {
    var sortie = 0, baEnvoyes = 0, dernierKg = 0, fini = false;
    function fab(type, charge) { var f = new Uint8Array(20); f[0] = sortie; sortie = (sortie + 1) & 0xff; f[1] = charge.length + 1; f[2] = 0; f[3] = type; f.set(charge, 4); f[19] = chk(f); return f; }
    function accuse(seq) { ecrire(fab(0xb0, [seq, 0x00])); }
    function envoieProfil() {
      if (!profil || !profil.age || !profil.cm) return;
      var t = Math.floor(Date.now() / 1000), off = -new Date().getTimezoneOffset(), o = off < 0 ? (0x8000 | -off) : off, w = 6000;
      ecrire(fab(0xba, [t >>> 24 & 255, t >>> 16 & 255, t >>> 8 & 255, t & 255, o >> 8, o & 255, 0, 0, 0, 0, profil.cm & 255, w >> 8, w & 255, ((profil.femme ? 0 : 1) << 7) | (profil.age & 0x7f), 0x2f]));
      baEnvoyes++;
    }
    function termine(r) { if (fini) return; fini = true; fin(r); }
    return {
      perdu: function () { if (!fini) dernierKg ? termine({ kg: dernierKg, ohms: 0 }) : (fini = true, fin(null, "La balance s'est déconnectée.")); },
      trame: function (b) {
        if (fini || b.length < 6) return;
        var seq = b[0], partie = b[2], t = b[3];
        if (b.length >= 20 && partie === 0) {
          if (t === 0xa1) { accuse(seq); if (baEnvoyes < 3) envoieProfil(); }
          else if (t === 0xa0 || t === 0xa3 || t === 0xa4) accuse(seq);
        }
        if (partie === 0 && t === 0xa2 && b.length >= 9) {
          var g = (b[6] << 16) | (b[7] << 8) | b[8];
          if (g > 0) { dernierKg = g / 1000; suivi({ kg: dernierKg, stable: b[4] === 3 }); }
        }
        if (partie === 0 && t === 0xa3 && b.length >= 8) {
          var g2 = (b[5] << 16) | (b[6] << 8) | b[7]; if (g2 > 0) dernierKg = g2 / 1000;
          var imp = b.length > 10 ? ((b[9] << 8) | b[10]) : 0;
          if (imp > 0) return termine({ kg: dernierKg, ohms: imp });
          suivi({ kg: dernierKg, stable: true, texte: "Reste immobile, mesure de la composition…" });
          setTimeout(function () { termine({ kg: dernierKg, ohms: 0 }); }, 8000);
        }
        if (partie === 1 && b[1] === 0x12 && dernierKg) termine({ kg: dernierKg, ohms: (b[3] << 8) | b[4] });
      }
    };
  }
  // Chrome (Android, ordinateur) : Web Bluetooth
  function balanceWeb(profil, suivi, tous) {
    return new Promise(function (ok, ko) {
      var opts = tous ? { acceptAllDevices: true, optionalServices: [0xffb0] }
        : { filters: [{ services: [0xffb0] }, { namePrefix: "HPS" }, { namePrefix: "QN" }, { namePrefix: "icomon" }, { namePrefix: "BF" }], optionalServices: [0xffb0] };
      var gatt = null, ecr = null, P;
      navigator.bluetooth.requestDevice(opts).then(function (dev) {
        suivi({ texte: "Connexion à " + (dev.name || "ta balance") + "…" });
        dev.addEventListener("gattserverdisconnected", function () { P && P.perdu(); });
        return dev.gatt.connect();
      }).then(function (g) { gatt = g; return g.getPrimaryService(0xffb0); })
        .then(function (s) { return s.getCharacteristics(); })
        .then(function (cs) {
          P = protocole(profil, function (f) { if (ecr) (ecr.writeValueWithoutResponse ? ecr.writeValueWithoutResponse(f) : ecr.writeValue(f)).catch(function () {}); }, suivi,
            function (r, err) { try { gatt && gatt.disconnect(); } catch (e) {} r ? ok(r) : ko(new Error(err || "Mesure interrompue.")); });
          return Promise.all(cs.map(function (c) {
            if (/^0000ffb1/.test(c.uuid) && (c.properties.write || c.properties.writeWithoutResponse)) ecr = c;
            if (!c.properties.notify && !c.properties.indicate) return null;
            c.addEventListener("characteristicvaluechanged", function (e) { P.trame(new Uint8Array(e.target.value.buffer)); });
            return c.startNotifications().catch(function () {});
          }));
        }).then(function () { suivi({ texte: "Connectée. Monte sur la balance pieds nus et reste immobile." }); })
        .catch(function (e) { ko(e && e.name === "NotFoundError" ? Object.assign(new Error("annule"), { annule: true }) : e); });
    });
  }
  function balanceNative(profil, suivi, adresse) {
    return window.__balanceML.connecte(profil, function (t) {
      var m = /([\d,.]+) kg/.exec(t || "");
      suivi(m ? { kg: parseFloat(m[1].replace(",", ".")), stable: /stabilisé/.test(t), texte: /Reste immobile/.test(t) ? t.replace(/^.*kg\.\s*/, "") : null } : { texte: t });
    }, adresse);
  }

  function ouvrirBalance(profil, sauveTaille) {
    return new Promise(function (resolu) {
      var f = fenetre(), natif = !!window.CarnetNatif, web = !natif && !!navigator.bluetooth, resultat = null;
      f.surFerme = function () { resolu(resultat); };
      function intro(msgErr) {
        if (!natif && !web) {
          f.c.innerHTML = '<div class="cxIc">' + ICO.balance + '</div><h3 class="cxT">Connecter ta balance</h3>' +
            '<p class="cxP">Ce navigateur n\'a pas accès au Bluetooth. Ta balance se connecte depuis l\'app Carnet sur ton téléphone.</p>' +
            '<button type="button" class="cxB" data-x>Compris</button>';
          f.c.querySelector("[data-x]").onclick = f.ferme; return;
        }
        f.c.innerHTML = '<div class="cxIc">' + ICO.balance + '</div><h3 class="cxT">Connecter ta balance</h3>' +
          '<ol class="cxEt"><li><b>1</b>Allume le Bluetooth de ton téléphone.</li><li><b>2</b>Monte sur ta balance pieds nus pour la réveiller, puis descends.</li><li><b>3</b>Touche « Chercher ma balance » et choisis-la dans la liste.</li></ol>' +
          (natif ? '<p class="cxAstuce">Si l\'app Fitdays est ouverte, ferme-la : la balance ne parle qu\'à un seul téléphone à la fois.</p>' : "") +
          (profil.cm ? "" : '<label class="cxTaille"><span>Ta taille</span><input type="number" inputmode="numeric" min="120" max="230" placeholder="175"  data-taille><span>cm</span></label>') +
          (profil.age ? "" : '<label class="cxTaille"><span>Ta date de naissance</span><input type="date" style="width:160px!important;flex:0 0 160px" data-naiss></label>') +
          (msgErr ? '<p class="cxEtat cxErr">' + msgErr + '</p>' : "") +
          '<button type="button" class="cxB" data-go>Chercher ma balance</button>' + (web ? '<button type="button" class="cxB2" data-tous>Ma balance n\'apparaît pas</button>' : "");
        function go(tous) {
          var ti = f.c.querySelector("[data-taille]");
          if (ti) { var cm = parseInt(ti.value, 10); if (!(cm >= 120 && cm <= 230)) { ti.focus(); ti.style.borderColor = "var(--ko,#e57373)"; return; } profil.cm = cm; sauveTaille({taille: cm}); }
          var na = f.c.querySelector("[data-naiss]");
          if (na) { var d = new Date(na.value + "T00:00:00"), t = new Date(), ag = t.getFullYear() - d.getFullYear() - ((t.getMonth() < d.getMonth() || (t.getMonth() === d.getMonth() && t.getDate() < d.getDate())) ? 1 : 0);
            if (!na.value || !(ag >= 10 && ag <= 100)) { na.focus(); na.style.borderColor = "var(--ko,#e57373)"; return; } profil.age = ag; sauveTaille({naissance: na.value}); }
          natif ? choisir() : mesure(tous);
        }
        f.c.querySelector("[data-go]").onclick = function () { go(false); };
        var t = f.c.querySelector("[data-tous]"); if (t) t.onclick = function () { go(true); };
      }
      // App Android : on cherche tous les appareils autour, l'élève touche sa balance (gardée pour la prochaine fois).
      function choisir() {
        var memo = null; try { memo = localStorage.getItem("ml_balance_adr"); } catch (e) {}
        f.c.innerHTML = '<div class="cxIc cherche">' + ICO.balance + '</div><h3 class="cxT">Recherche de ta balance</h3>' +
          '<p class="cxEtat" data-etat>Monte sur ta balance pour la réveiller. Elle apparaît ici.</p><div class="cxLs" data-ls></div>' +
          '<button type="button" class="cxB2" data-sansnom hidden></button><button type="button" class="cxB2" data-x>Annuler</button>';
        var ls = f.c.querySelector("[data-ls]"), etEl = f.c.querySelector("[data-etat]"), sn = f.c.querySelector("[data-sansnom]"), vus = {}, voirTout = false, fini = false;
        f.c.querySelector("[data-x]").onclick = function () { arret(); f.ferme(); };
        function sig(r) { var n = r > -60 ? 4 : r > -70 ? 3 : r > -80 ? 2 : 1, h = ""; for (var i = 1; i <= 4; i++) h += '<i class="' + (i <= n ? "on" : "") + '" style="height:' + (3 + i * 3) + 'px"></i>'; return '<span class="cxSig">' + h + '</span>'; }
        function rend() {
          var l = Object.keys(vus).map(function (k) { return vus[k]; }), autres = l.filter(function (d) { return !d.balance; }).length;
          l = l.filter(function (d) { return voirTout || d.balance; }).sort(function (a, b) { return (b.balance - a.balance) || (b.rssi - a.rssi); });
          ls.innerHTML = l.map(function (d) {
            return '<button type="button" class="cxAp' + (d.balance ? " bal" : "") + '" data-adr="' + esc(d.adresse) + '"><span class="tx">' + (d.balance ? '<span class="tag">Balance</span>' : "") +
              '<b>' + esc(d.nom || "Appareil sans nom") + '</b><small>' + esc(d.adresse) + '</small></span>' + sig(d.rssi) + '</button>';
          }).join("");
          sn.hidden = !autres || voirTout; sn.textContent = "Ma balance n'apparaît pas";
          [].forEach.call(ls.querySelectorAll("[data-adr]"), function (b) { b.onclick = function () { prendre(b.dataset.adr); }; });
        }
        sn.onclick = function () { voirTout = true; rend(); };
        function prendre(adr) { if (fini) return; fini = true; arret(); try { localStorage.setItem("ml_balance_adr", adr); } catch (e) {} mesure(false, adr); }
        var arret = window.__bleML.cherche(function (d) {
          if (fini || f.fermee) return;
          vus[d.adresse] = d; rend();
          if (memo && d.adresse === memo) prendre(d.adresse);
        }, function (e) {
          if (fini || f.fermee) return;
          if (e.erreur) { fini = true; arret(); intro(e.erreur); return; }
          if (e.etat === "fin-recherche") {
            var rien = !Object.keys(vus).length;
            f.c.querySelector(".cxIc").classList.remove("cherche");
            etEl.innerHTML = rien ? '<span class="cxErr">Rien trouvé.</span>' : "Recherche terminée. Touche ta balance dans la liste.";
            if (rien) ls.innerHTML = '<p class="cxAstuce">Vérifie que le Bluetooth est allumé, que Fitdays est fermée, puis monte sur la balance et relance.</p>';
            var re = document.createElement("button"); re.type = "button"; re.className = "cxB"; re.textContent = "Relancer la recherche";
            re.onclick = function () { fini = true; arret(); choisir(); }; ls.parentNode.insertBefore(re, sn);
          }
        });
      }
      function mesure(tous, adresse) {
        f.c.innerHTML = '<div class="cxIc cherche">' + ICO.balance + '</div><h3 class="cxT">Ta balance</h3>' +
          '<div class="cxKg" data-kg>–<small>kg</small></div><p class="cxEtat" data-etat>Recherche de ta balance…</p>' +
          '<button type="button" class="cxB2" data-x>Annuler</button>';
        f.c.querySelector("[data-x]").onclick = f.ferme;
        var kgEl = f.c.querySelector("[data-kg]"), etEl = f.c.querySelector("[data-etat]");
        function suivi(s) {
          if (f.fermee) return;
          if (s.kg) { kgEl.innerHTML = nb(s.kg, 2) + "<small>kg</small>"; etEl.textContent = s.texte || (s.stable ? "Poids stabilisé. Reste immobile…" : "Pesée en cours…"); }
          else if (s.texte) etEl.textContent = s.texte;
        }
        (natif ? balanceNative(profil, suivi, adresse) : balanceWeb(profil, suivi, tous)).then(function (r) {
          if (f.fermee) return;
          r.compo = compo(r.kg, r.ohms, profil);
          fin(r);
        }).catch(function (e) {
          if (f.fermee) return;
          if (adresse) try { localStorage.removeItem("ml_balance_adr"); } catch (x) {}
          intro(e && e.annule ? "" : "La mesure n'a pas abouti. " + ((e && e.message) || "") + " Réessaie.");
        });
      }
      function fin(r) {
        var c = r.compo;
        f.c.innerHTML = '<div class="cxIc ok">' + ICO.ok + '</div><h3 class="cxT">Pesée reçue</h3>' +
          '<div class="cxKg">' + nb(r.kg, 1) + '<small>kg</small></div>' +
          (c ? '<div class="cxGr"><div><b>' + nb(c.gras, 1) + ' %</b><span>Masse grasse</span></div><div><b>' + nb(c.muscle, 1) + ' kg</b><span>Muscle</span></div><div><b>' + nb(c.eau, 1) + ' %</b><span>Eau</span></div></div>'
            : '<p class="cxP">Poids seul : la balance n\'a pas mesuré la composition. Reste pieds nus et immobile pour l\'avoir la prochaine fois.</p>') +
          '<button type="button" class="cxB" data-ok>Enregistrer</button><button type="button" class="cxB2" data-re>Recommencer</button>';
        f.c.querySelector("[data-ok]").onclick = function () { resultat = r; f.ferme(); };
        f.c.querySelector("[data-re]").onclick = function () { intro(""); };
      }
      intro("");
    });
  }

  function ouvrirMontre() {
    return new Promise(function (resolu) {
      var f = fenetre(), resultat = null, N = window.CarnetNatif;
      f.surFerme = function () { resolu(resultat); };
      if (!N || !window.__montreML) {
        f.c.innerHTML = '<div class="cxIc">' + ICO.montre + '</div><h3 class="cxT">Connecter ta montre</h3>' +
          '<p class="cxP">Ta montre se connecte avec l\'app Carnet sur Android. Elle lit tes pas, ton sommeil, ton cœur et tes calories par Health Connect. Tes données restent sur ton téléphone et dans ton carnet.</p>' +
          '<button type="button" class="cxB" data-x>Compris</button>';
        f.c.querySelector("[data-x]").onclick = f.ferme; return;
      }
      function intro(msgErr) {
        f.c.innerHTML = '<div class="cxIc">' + ICO.montre + '</div><h3 class="cxT">Connecter ta montre</h3>' +
          '<ol class="cxEt"><li><b>1</b>L\'app de ta montre (Samsung Health, Fitbit, Mi Fitness…) doit envoyer ses données à Health Connect.</li><li><b>2</b>Touche « Autoriser » et coche toutes les données.</li><li><b>3</b>Le Carnet lit tes 7 derniers jours.</li></ol>' +
          (msgErr ? '<p class="cxEtat cxErr">' + msgErr + '</p>' : "") + '<button type="button" class="cxB" data-go>Autoriser</button><button type="button" class="cxB2" data-x>Plus tard</button>';
        f.c.querySelector("[data-x]").onclick = f.ferme;
        f.c.querySelector("[data-go]").onclick = function () {
          f.c.innerHTML = '<div class="cxIc cherche">' + ICO.montre + '</div><h3 class="cxT">Ta montre</h3><p class="cxEtat">Lecture de tes données…</p>';
          window.__montreML.connecte(7).then(function (d) {
            if (f.fermee) return;
            var j = (d && d.jours) || [], aj = j[j.length - 1] || {};
            f.c.innerHTML = '<div class="cxIc ok">' + ICO.ok + '</div><h3 class="cxT">Montre connectée</h3>' +
              '<div class="cxGr"><div><b>' + (aj.pas != null ? Math.round(aj.pas) : "–") + '</b><span>Pas aujourd\'hui</span></div><div><b>' + (aj.sommeilMin ? Math.floor(aj.sommeilMin / 60) + " h " + String(aj.sommeilMin % 60).padStart(2, "0") : "–") + '</b><span>Sommeil</span></div><div><b>' + (aj.kcal != null ? aj.kcal : "–") + '</b><span>kcal</span></div></div>' +
              '<p class="cxP">' + j.length + ' jour' + (j.length > 1 ? "s" : "") + ' lu' + (j.length > 1 ? "s" : "") + '.</p><button type="button" class="cxB" data-ok>Enregistrer</button>';
            f.c.querySelector("[data-ok]").onclick = function () { resultat = d; f.ferme(); };
          }).catch(function (e) { if (!f.fermee) intro("La lecture n'a pas abouti. " + ((e && e.message) || "") ); });
        };
      }
      intro("");
    });
  }

  window.__appareilsML = { balance: ouvrirBalance, montre: ouvrirMontre };
})();
