/* Muslim Life : achat, panier, newsletter, espace membre et rétractation en ligne (14/12/2026, v2 le 17/12/2026).
   Parle seulement à /api/ml/* et à l'authentification de PocketBase, sur le même domaine.
   Aucune donnée venue du serveur n'est insérée comme HTML, sauf le contenu des leçons (écrit par Sami),
   qui passe d'abord par un nettoyage (balises et attributs dangereux retirés). */
(function () {
  "use strict";
  var CLE = "ml_session";

  // ---------- session ----------
  function session() {
    try { var s = JSON.parse(localStorage.getItem(CLE) || "null"); if (s && s.jeton && s.exp > Date.now()) return s; } catch (_) {}
    return null;
  }
  function poserSession(jeton) {
    var exp = Date.now() + 13 * 86400000;
    try { var p = JSON.parse(atob(jeton.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); if (p.exp) exp = p.exp * 1000; } catch (_) {}
    try { localStorage.setItem(CLE, JSON.stringify({ jeton: jeton, exp: exp })); } catch (_) {}
  }
  function quitter() { try { localStorage.removeItem(CLE); } catch (_) {} location.href = "connexion.html"; }

  function api(methode, chemin, corps) {
    var h = { "content-type": "application/json" };
    var s = session();
    if (s) h.authorization = s.jeton;
    return fetch(chemin, { method: methode, headers: h, body: corps ? JSON.stringify(corps) : undefined, credentials: "same-origin", cache: "no-store" })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.status === 401 && s) { try { localStorage.removeItem(CLE); } catch (_) {} }
          if (!r.ok) { var e = new Error(j.erreur || "Ce service ouvre très bientôt. Réessaie plus tard."); e.statut = r.status; throw e; }
          return j;
        });
      });
  }

  // ---------- petits outils d'affichage (texte seulement) ----------
  function el(tag, attrs, enfants) {
    var n = document.createElement(tag);
    for (var k in (attrs || {})) {
      if (k === "texte") n.textContent = attrs[k];
      else if (k === "style") n.style.cssText = attrs[k];
      else if (k.indexOf("on") === 0) n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    }
    (enfants || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function vider(n) { while (n.firstChild) n.removeChild(n.firstChild); return n; }
  function euros(c) { return (c / 100).toLocaleString("fr-FR", { minimumFractionDigits: c % 100 ? 2 : 0 }) + " €"; }
  var BTN = "display:inline-block;padding:15px 28px;border-radius:10px;border:0;font:700 15px Inter,sans-serif;cursor:pointer;text-decoration:none;";
  var NOIR = BTN + "background:#111;color:#fff;";
  var CLAIR = BTN + "background:#fff;color:#111;border:1px solid #DADADA;";
  var CHAMP = "width:100%;box-sizing:border-box;padding:16px;border:1px solid #DADADA;border-radius:10px;font:15px Inter,sans-serif;";
  function message(zone, texte, erreur) {
    var m = zone.querySelector(".ml-msg") || zone.appendChild(el("p", { "class": "ml-msg", role: "status", "aria-live": "polite" }));
    m.style.cssText = "margin:12px 0 0;font-size:14px;line-height:1.5;color:" + (erreur ? "#B3261E" : "#2E6B3F");
    m.textContent = texte;
  }

  // ---------- affiliation (?ref=code, gardé 30 jours) et visites ----------
  function refAffilie() {
    try {
      var q = new URLSearchParams(location.search).get("ref");
      if (q && /^[a-z0-9-]{1,40}$/i.test(q)) localStorage.setItem("ml_ref", JSON.stringify({ c: q.toLowerCase(), exp: Date.now() + 30 * 86400000 }));
      var r = JSON.parse(localStorage.getItem("ml_ref") || "null");
      return r && r.exp > Date.now() ? r.c : "";
    } catch (_) { return ""; }
  }
  function visite() {
    try {
      var page = (location.pathname.split("/").pop() || "index.html").replace(/\.html$/, "") || "index";
      var src = new URLSearchParams(location.search).get("utm_source") || "";
      if (!src && document.referrer) { var h = new URL(document.referrer).hostname; if (h !== location.hostname) src = h; }
      if (new URLSearchParams(location.search).get("ref")) src = "affilie";
      var corps = JSON.stringify({ page: page, source: (src || "direct").slice(0, 80) });
      if (navigator.sendBeacon) navigator.sendBeacon("/api/ml/visite", new Blob([corps], { type: "application/json" }));
      else fetch("/api/ml/visite", { method: "POST", headers: { "content-type": "application/json" }, body: corps, keepalive: true });
    } catch (_) {}
  }

  // ---------- en-tête : espace membre ----------
  function entete() {
    var lien = document.querySelector('a[href="espace.html"]');
    if (lien && session()) lien.textContent = "Mon espace";
  }

  // ---------- source de la visite (gardée le temps de la session, envoyée avec un paiement) ----------
  function sourceVisite() {
    try {
      var q = new URLSearchParams(location.search);
      var s = q.get("utm_source") || (q.get("ref") ? "affilie" : "");
      if (!s && document.referrer) { var h = new URL(document.referrer).hostname.replace(/^www\./, ""); if (h !== location.hostname) s = h; }
      if (s) sessionStorage.setItem("ml_source", s.toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 80));
      return sessionStorage.getItem("ml_source") || "direct";
    } catch (_) { return "direct"; }
  }

  // ---------- styles des éléments ajoutés par ce script ----------
  function styles() {
    if (document.getElementById("ml-styles")) return;
    var css = [
      ".ml-bandeau{position:relative;z-index:60;background:#111;color:#fff;text-align:center;padding:10px 16px;font:600 14px/1.4 Inter,sans-serif}",
      ".ml-bandeau b{color:#EBD49A;font-weight:800;letter-spacing:.04em;margin-right:8px}",
      ".ml-prix-barre{text-decoration:line-through;color:#8A8A8A;font-weight:500;margin-right:6px}",
      ".ml-ref{display:block;font-size:12px;color:#777;margin-top:6px}",
      ".ml-onglets{display:flex;flex-wrap:wrap;gap:8px;margin:26px 0 22px}",
      ".ml-onglets button{padding:10px 18px;border-radius:999px;border:1px solid #E2E2E2;background:#fff;font:600 14px Inter,sans-serif;color:#111;cursor:pointer}",
      ".ml-onglets button[aria-selected=true]{background:#111;color:#fff;border-color:#111}",
      ".ml-carte{padding:22px;border:1px solid #E6E6E6;border-radius:16px;background:#fff}",
      ".ml-barre{height:6px;border-radius:99px;background:#EFEFEF;overflow:hidden}",
      ".ml-barre>i{display:block;height:100%;background:linear-gradient(90deg,var(--ml-f,#C9A24A),var(--ml-c,#EBD49A));border-radius:99px;transition:width .6s ease}",
      ".ml-form{width:100%;max-width:620px;margin:28px auto 0;display:grid;gap:16px;text-align:left}",
      ".ml-form label{display:grid;gap:8px;font:600 14px Inter,sans-serif;color:#111}",
      ".ml-form input,.ml-form select,.ml-form textarea{width:100%;box-sizing:border-box;padding:14px;border:1px solid #DADADA;border-radius:10px;font:15px Inter,sans-serif;background:#fff;color:#111}",
      ".ml-form textarea{min-height:120px;resize:vertical}",
      ".ml-recap{display:grid;grid-template-columns:auto 1fr;gap:8px 18px;padding:20px;border:1px solid #E6E6E6;border-radius:14px;background:#FAFAFA;font:15px/1.5 Inter,sans-serif;text-align:left}",
      ".ml-recap dt{color:#777}.ml-recap dd{margin:0;color:#111;font-weight:600;word-break:break-word}",
      ".ml-cours{display:grid;grid-template-columns:minmax(0,320px) minmax(0,1fr);gap:24px;align-items:start;text-align:left;margin-top:8px}",
      "@media (max-width:900px){.ml-cours{grid-template-columns:minmax(0,1fr)}.ml-cours .ml-plan{order:2}}",
      ".ml-plan{border:1px solid #E6E6E6;border-radius:16px;padding:12px;background:#fff;max-height:none}",
      "@media (min-width:901px){.ml-plan{position:sticky;top:90px;max-height:calc(100vh - 120px);overflow:auto}}",
      ".ml-module{font:700 12px Inter,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#8A8A8A;padding:14px 10px 8px}",
      ".ml-lecon{display:flex;align-items:center;gap:12px;width:100%;padding:12px 10px;border:0;border-radius:12px;background:none;text-align:left;cursor:pointer;font:15px/1.35 Inter,sans-serif;color:#111}",
      ".ml-lecon:hover{background:var(--ml-doux,#F6F4EE)}.ml-lecon[aria-current=true]{background:var(--ml-f,#111);color:var(--ml-ft,#fff)}",
      ".ml-lecon[aria-current=true] .ml-duree{color:inherit;opacity:.75}",
      ".ml-lecon .ml-rond{flex:0 0 26px;height:26px;border-radius:50%;border:1.5px solid #CFCFCF;display:flex;align-items:center;justify-content:center;font:700 12px Inter,sans-serif;color:#8A8A8A}",
      ".ml-lecon.faite .ml-rond{background:var(--ml-c,#C9A24A);border-color:var(--ml-c,#C9A24A);color:var(--ml-ct,#fff)}",
      ".ml-lecon[aria-current=true] .ml-rond{border-color:currentColor;color:inherit}",
      ".ml-plan,.ml-lecteur{border-color:var(--ml-bord,#E6E6E6)}",
      ".ml-sur{color:var(--ml-c,#BFA35A)}",
      ".ml-btn-p{background:var(--ml-f,#111)!important;color:var(--ml-ft,#fff)!important}",
      ".ml-visuel{display:block;margin:0 auto 18px;max-height:150px;max-width:70%;width:auto;mix-blend-mode:multiply}",
      ".ml-vignette{flex:0 0 64px;height:64px;object-fit:contain;mix-blend-mode:multiply}",
      ".ml-lecon .ml-t{flex:1;min-width:0}.ml-duree{display:block;font-size:12px;color:#8A8A8A;margin-top:2px}",
      ".ml-lecon.fermee{cursor:default;color:#AAA}",
      ".ml-lecteur{border:1px solid #E6E6E6;border-radius:16px;padding:18px;background:#fff}",
      ".ml-video{position:relative;padding-top:56.25%;border-radius:12px;overflow:hidden;background:#000}",
      ".ml-video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}",
      ".ml-ressources{display:grid;gap:8px;margin-top:10px}",
      ".ml-ressources a{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid #E6E6E6;border-radius:12px;color:#111;text-decoration:none;font:600 14px Inter,sans-serif;background:#fff}",
      ".ml-ressources a:hover{border-color:var(--ml-c,#EBD49A);box-shadow:0 0 18px var(--ml-ombre,rgba(201,162,74,.18))}",
      ".ml-ressources small{margin-left:auto;color:#8A8A8A;font-weight:500;text-transform:uppercase;font-size:11px;letter-spacing:.08em}",
      ".ml-etoiles{display:flex;gap:6px}.ml-etoiles button{font-size:28px;line-height:1;background:none;border:0;cursor:pointer;color:#DDD;padding:0}",
      ".ml-etoiles button.on{color:#C9A24A}",
      ".ml-avis{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));text-align:left}",
      ".ml-panier-n{position:absolute;top:-6px;right:-8px;min-width:18px;height:18px;border-radius:9px;background:#EBD49A;color:#111;font:800 11px/18px Inter,sans-serif;text-align:center;padding:0 4px}",
      ".ml-notifs{position:fixed;right:max(18px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));z-index:9998;width:min(360px,calc(100vw - 32px));pointer-events:none}",
      ".ml-notif{display:grid;grid-template-columns:34px 1fr 26px;gap:12px;align-items:center;min-height:76px;padding:13px 11px 13px 14px;background:#fff;color:#111;border:1px solid #EAE3D2;border-radius:14px;box-shadow:0 18px 45px rgba(0,0,0,.13),0 2px 8px rgba(0,0,0,.05);font:14px/1.3 Inter,sans-serif;opacity:0;transform:translateY(12px);transition:opacity .22s ease,transform .22s ease;pointer-events:auto}",
      ".ml-notif.on{opacity:1;transform:none}",
      ".ml-notif.lien{cursor:pointer}",
      ".ml-notif.lien:hover,.ml-notif.lien:focus-visible{border-color:#D9C48C;outline:0}",
      ".ml-notif strong{display:block;font-weight:750;overflow-wrap:anywhere}",
      ".ml-notif small{display:block;margin-top:4px;color:#6B6B6B;font-size:13px}",
      ".ml-notif-ic{width:34px;height:34px;border-radius:50%;background:#F6EFDC;color:#8A6D2B;display:grid;place-items:center}",
      ".ml-notif-ic svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}",
      ".ml-notif-x{position:relative;align-self:start;width:26px;height:26px;border:0;border-radius:99px;background:none;color:#888;cursor:pointer}",
      ".ml-notif-x:hover,.ml-notif-x:focus-visible{background:rgba(0,0,0,.06);color:#111;outline:0}",
      ".ml-notif-x::before,.ml-notif-x::after{content:'';position:absolute;left:8px;top:12px;width:10px;height:1.8px;border-radius:9px;background:currentColor}",
      ".ml-notif-x::before{transform:rotate(45deg)}",
      ".ml-notif-x::after{transform:rotate(-45deg)}",
      "@media (max-width:560px){.ml-notifs{right:16px;bottom:16px;width:calc(100vw - 32px)}}",
      "@media (prefers-reduced-motion:reduce){.ml-notif{transition:none;transform:none}}",
      "@media print{header,footer,.ml-sans-impression,section:not(:has(.ml-attestation)) ,.ml-notifs{display:none !important}.ml-attestation{border-color:#C9A24A !important;margin:0 auto !important}body{background:#fff !important}}",
      ".ml-tiroir{position:fixed;inset:0;z-index:9999;pointer-events:none}",
      ".ml-tiroir-fond{position:absolute;inset:0;border:0;background:rgba(0,0,0,.4);opacity:0;transition:opacity .25s;cursor:pointer;pointer-events:auto}",
      ".ml-tiroir.on .ml-tiroir-fond{opacity:1}",
      ".ml-tiroir-boite{position:absolute;top:0;right:0;bottom:0;width:min(420px,100vw);background:#fff;display:flex;flex-direction:column;transform:translateX(100%);transition:transform .25s ease;pointer-events:auto;font:15px/1.5 Inter,sans-serif;color:#111}",
      ".ml-tiroir.on .ml-tiroir-boite{transform:none}",
      ".ml-tiroir-boite header{display:flex;justify-content:space-between;align-items:flex-start;padding:24px 24px 12px}",
      ".ml-tiroir-boite header span{font:700 12px Inter,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#BFA35A}",
      ".ml-tiroir-boite h2{margin:2px 0 0;font:400 34px/1 'Bebas Neue',sans-serif}",
      ".ml-tiroir-fermer,.ml-vider,.ml-lien{background:none;border:0;color:#666;text-decoration:underline;cursor:pointer;font:14px Inter,sans-serif;padding:0}",
      ".ml-tiroir-items{flex:1;overflow:auto;padding:8px 24px;display:grid;align-content:start;gap:10px}",
      ".ml-tiroir-boite footer{padding:18px 24px 24px;border-top:1px solid #EEE;display:grid;gap:12px}",
      ".ml-tiroir-boite footer small{color:#777;text-align:center}",
      ".ml-ligne{display:grid;grid-template-columns:56px 1fr auto;gap:12px;align-items:center;padding:10px 12px;border:1px solid #ECECEC;border-radius:12px;list-style:none}",
      ".ml-ligne img,.ml-ligne-vide{width:56px;height:56px;object-fit:contain;mix-blend-mode:multiply;border-radius:8px;background:#F7F4EC;display:block}",
      ".ml-ligne img{background:none}",
      ".ml-ligne a,.ml-ligne strong{display:block;color:#111;font-weight:700;text-decoration:none}",
      ".ml-ligne small{display:block;color:#2E6B3F;font-size:12.5px}",
      ".ml-ligne-x{border:0;background:none;font-size:22px;color:#888;cursor:pointer;padding:4px 8px}",
      ".ml-total{display:flex;justify-content:space-between;align-items:baseline;font-size:17px}",
      ".ml-total strong{font-size:20px}",
      ".ml-btn-noir{display:block;width:100%;box-sizing:border-box;text-align:center;padding:16px;border-radius:10px;border:0;background:#111;color:#fff !important;font:700 15px Inter,sans-serif;text-decoration:none;cursor:pointer}",
      ".ml-btn-noir:disabled{opacity:.6;cursor:wait}",
      ".ml-commande{max-width:560px;margin:0 auto;padding:30px;border:1px solid #ECE6D6;border-radius:18px;background:#fff;display:grid;gap:16px;font:15px/1.5 Inter,sans-serif;color:#111;text-align:left}",
      ".ml-commande h2{margin:0;font:400 38px/1 'Bebas Neue',sans-serif}",
      ".ml-cmd-lignes{margin:0;padding:0;display:grid;gap:10px}",
      ".ml-cmd-prix{white-space:nowrap;font-weight:700;text-align:right}",
      ".ml-cmd-note,.ml-cmd-petit{margin:-6px 0 0;color:#666;font-size:13px}",
      ".ml-cmd-mode{border:1px solid #ECECEC;border-radius:12px;padding:10px 14px;display:flex;gap:20px;flex-wrap:wrap;margin:0}",
      ".ml-cmd-mode legend{font-weight:700;padding:0 6px}",
      ".ml-cmd-mode label{display:flex;gap:8px;align-items:center;cursor:pointer}",
      ".ml-cmd-code>div{display:flex;gap:8px}",
      ".ml-cmd-code input,.ml-cmd-mail input{flex:1;width:100%;box-sizing:border-box;padding:14px;border:1px solid #DADADA;border-radius:10px;font:15px Inter,sans-serif}",
      ".ml-cmd-code input{text-transform:uppercase}",
      ".ml-cmd-code button{padding:0 16px;border:1px solid #DADADA;border-radius:10px;background:#fff;font:700 14px Inter,sans-serif;cursor:pointer}",
      ".ml-cmd-code p,.ml-cmd-mail p{margin:6px 0 0;font-size:13px;color:#666}",
      ".ml-cmd-mail label{display:block;font-weight:700;margin-bottom:6px}",
      ".ml-cmd-mail input[readonly]{background:#F6F6F6;color:#444}",
      ".ml-cmd-ok{color:#2E6B3F !important}",
      ".ml-cmd-erreur{margin:0;color:#B3261E;font-size:14px}",
      ".ml-cmd-erreur:empty{display:none}",
      ".ml-upsell .ml-u-t span{display:block;font-size:13px;color:#555}",
      ".ml-upsell .ml-u-t .ml-badge{display:inline-block;color:#EBD49A;margin-bottom:4px}",
      "@media (max-width:560px){.ml-commande{padding:20px;border-radius:14px}}",
      ".ml-upsells{margin:0 0 18px;text-align:left}",
      ".ml-upsells h3{margin:0 0 10px;font:800 12px Inter,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#BFA35A;text-align:center}",
      ".ml-upsell{display:flex;gap:12px;align-items:center;padding:12px;border:1.5px dashed #E3C77E;border-radius:14px;background:#FFFBEF;cursor:pointer;margin-bottom:8px}",
      ".ml-upsell.on{border-style:solid;border-color:#C9A24A;background:#FFF6DC}",
      ".ml-upsell input{width:20px;height:20px;flex:0 0 auto;accent-color:#111}",
      ".ml-upsell img{width:54px;height:54px;object-fit:contain;mix-blend-mode:multiply;flex:0 0 auto}",
      ".ml-upsell .ml-u-t{flex:1;min-width:0;font:13px/1.45 Inter,sans-serif;color:#444}",
      ".ml-upsell strong{display:block;font-size:14px;color:#111}",
      ".ml-upsell .ml-u-p{white-space:nowrap;font:700 14px Inter,sans-serif;color:#111;text-align:right}",
      ".ml-badge{display:inline-block;background:#111;color:#EBD49A;font:800 11px Inter,sans-serif;border-radius:6px;padding:2px 6px;margin-right:6px}",
      ".ml-ajout-panier{display:inline-block;margin:12px 0 0;background:none;border:0;color:inherit;text-decoration:underline;font:600 14px Inter,sans-serif;cursor:pointer;padding:0}",
      ".ml-case{display:flex;gap:10px;align-items:flex-start;text-align:left;font:13px/1.5 Inter,sans-serif;color:#444;margin:0 0 16px}",
      ".ml-case input{margin-top:3px;flex:0 0 auto;width:18px;height:18px;accent-color:#111}",
    ].join("\n");
    document.head.appendChild(el("style", { id: "ml-styles" }, [css]));
  }

  // ---------- catalogue en cours (campagne, prix) ----------
  var catalogue = null;
  function lireCatalogue() {
    if (!catalogue) catalogue = api("GET", "/api/ml/catalogue").catch(function () { return { campagne: null, produits: [] }; });
    return catalogue;
  }
  function produitDuCatalogue(slug) {
    return lireCatalogue().then(function (c) { return (c.produits || []).filter(function (p) { return p.slug === slug; })[0] || null; });
  }
  function bandeauCampagne() {
    var z = document.getElementById("ml-app");
    if (z && /^(espace|formation|connexion|merci|retractation|avis|commande|attestation|desinscription)$/.test(z.getAttribute("data-page"))) return;
    lireCatalogue().then(function (c) {
      var k = c.campagne; if (!k) return;
      var fin = new Date(String(k.fin).replace(" ", "T"));
      var txt = (k.message || k.titre) + " · jusqu'au " + fin.toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
      var b = el("a", { "class": "ml-bandeau", href: "catalogue.html", style: "display:block;text-decoration:none" }, [el("b", { texte: k.badge || ("-" + k.pourcentage + " %") }), txt]);
      document.body.insertBefore(b, document.body.firstChild);
    });
  }

  // ---------- panier (formations et guides, payés ensemble en une fois) ----------
  var PANIER = "ml_panier";
  function panier() { try { var p = JSON.parse(localStorage.getItem(PANIER) || "[]"); return Array.isArray(p) ? p.filter(function (x) { return /^[a-z0-9-]{1,60}$/.test(x); }).slice(0, 10) : []; } catch (_) { return []; } }
  function poserPanier(p) { try { localStorage.setItem(PANIER, JSON.stringify(p)); } catch (_) {} compteurPanier(); }
  function compteurPanier() {
    var lien = document.querySelector('a[aria-label="Panier"]'); if (!lien) return;
    var n = panier().length;
    lien.style.position = "relative";
    var b = lien.querySelector(".ml-panier-n");
    if (!n) { if (b) b.remove(); lien.setAttribute("href", "catalogue.html"); return; }
    if (!b) { b = el("span", { "class": "ml-panier-n", "aria-hidden": "true" }); lien.appendChild(b); }
    b.textContent = String(n);
    lien.setAttribute("href", "#panier");
  }
  // Panier : tiroir à droite. Pas d'upsell ici : ils sont sur la page « Passer commande », comme chez Antoine.
  function ouvrirPanier() {
    var deja = document.querySelector(".ml-tiroir"); if (deja) deja.remove();
    Promise.all([lireCatalogue(), lireThemes()]).then(function (r) {
      var c = r[0], th = r[1] || {};
      var slugs = panier();
      var items = slugs.map(function (s) { return (c.produits || []).filter(function (p) { return p.slug === s && p.panier; })[0]; }).filter(Boolean);
      if (items.length !== slugs.length) poserPanier(items.map(function (p) { return p.slug; }));
      var racine = el("div", { "class": "ml-tiroir", role: "dialog", "aria-modal": "true", "aria-labelledby": "ml-tiroir-t" });
      function fermer() { racine.classList.remove("on"); document.removeEventListener("keydown", esc); setTimeout(function () { racine.remove(); }, 250); }
      function esc(e) { if (e.key === "Escape") fermer(); }
      var total = 0, liste = el("div", { "class": "ml-tiroir-items" });
      items.forEach(function (p) {
        total += p.prix;
        var v = th[p.slug] && th[p.slug].visuel;
        liste.appendChild(el("article", { "class": "ml-ligne" }, [
          v && /^img\/[a-z0-9._-]+$/i.test(v) ? el("img", { src: v, alt: "" }) : el("span", { "class": "ml-ligne-vide" }),
          el("div", {}, [el("a", { href: p.page || "catalogue.html", texte: p.nom }), el("span", {}, [libellePrix(p.prix, p.catalogue)])]),
          el("button", { type: "button", "class": "ml-ligne-x", "aria-label": "Retirer " + p.nom, texte: "×", onclick: function () { poserPanier(panier().filter(function (x) { return x !== p.slug; })); ouvrirPanier(); } }),
        ]));
      });
      if (!items.length) liste.appendChild(el("p", { texte: "Ton panier est vide.", style: "color:#666" }));
      var commander = el("a", { "class": "ml-btn-noir", href: "commande.html?panier=1", texte: "Commander" });
      if (!items.length) { commander.removeAttribute("href"); commander.setAttribute("aria-disabled", "true"); commander.style.opacity = ".4"; }
      var tiroir = el("aside", { "class": "ml-tiroir-boite" }, [
        el("header", {}, [el("div", {}, [el("span", { texte: "Panier" }), el("h2", { id: "ml-tiroir-t", texte: "Tes produits" })]),
          el("button", { type: "button", "class": "ml-tiroir-fermer", texte: "Fermer", onclick: fermer })]),
        liste,
        el("footer", {}, [
          items.length ? el("button", { type: "button", "class": "ml-vider", texte: "Vider le panier", onclick: function () { poserPanier([]); ouvrirPanier(); } }) : null,
          el("div", { "class": "ml-total" }, [el("span", { texte: "Total" }), el("strong", { texte: euros(total) })]),
          commander,
          el("small", { texte: "Paiement sécurisé par Stripe." }),
        ]),
      ]);
      racine.appendChild(el("button", { type: "button", "class": "ml-tiroir-fond", "aria-label": "Fermer le panier", onclick: fermer }));
      racine.appendChild(tiroir);
      document.body.appendChild(racine);
      document.addEventListener("keydown", esc);
      requestAnimationFrame(function () { racine.classList.add("on"); });
      (tiroir.querySelector("button") || tiroir).focus();
    });
  }
  function ajouterAuPanier(slug) {
    var p = panier(); if (p.indexOf(slug) < 0) p.push(slug); poserPanier(p); ouvrirPanier();
  }

  // ---------- achat ----------
  var BOITE = "background:#fff;border-radius:16px;max-width:460px;width:100%;padding:30px;font:16px/1.6 Inter,sans-serif;color:#111;text-align:center;max-height:90vh;overflow:auto";
  function fond() { return el("div", { role: "dialog", "aria-modal": "true", style: "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:20px" }); }
  // Contenu numérique : le client demande l'accès immédiat et renonce à son droit de rétractation (CGV, article 7).
  function caseRenonciation() {
    var input = el("input", { type: "checkbox", id: "ml-renon" });
    var zone = el("label", { "class": "ml-case", "for": "ml-renon" }, [input, el("span", { texte: "Je demande l'accès immédiat à la formation et je reconnais perdre mon droit de rétractation dès mon premier accès au contenu (CGV, article 7). La garantie Satisfaction Assurée reste valable." })]);
    input.addEventListener("change", function () { zone.style.color = ""; });
    return { input: input, zone: zone };
  }
  function alerte(t) {
    var f = fond();
    f.setAttribute("role", "alertdialog");
    var b = el("div", { style: "background:#fff;border-radius:16px;max-width:420px;width:100%;padding:28px;font:16px/1.6 Inter,sans-serif;color:#111;text-align:center" }, [
      el("p", { texte: t, style: "margin:0 0 20px" }),
      el("button", { type: "button", texte: "OK", style: NOIR, onclick: function () { f.remove(); } }),
    ]);
    f.appendChild(b); f.addEventListener("click", function (e) { if (e.target === f) f.remove(); });
    document.body.appendChild(f); b.querySelector("button").focus();
  }
  function libellePrix(prix, catalogueCt) {
    var s = el("span", {});
    if (catalogueCt && catalogueCt > prix) s.appendChild(el("span", { "class": "ml-prix-barre", texte: euros(catalogueCt) }));
    s.appendChild(document.createTextNode(euros(prix)));
    return s;
  }
  function boutonsAchat() {
    document.querySelectorAll("[data-achat]").forEach(function (a) {
      a.setAttribute("href", "commande.html?produit=" + encodeURIComponent(a.getAttribute("data-achat")));
      // prix de campagne sous le bouton d'achat
      produitDuCatalogue(a.getAttribute("data-achat")).then(function (p) {
        if (p && p.panier && !a.dataset.attente && !a.parentNode.querySelector(".ml-ajout-panier") && !a.closest(".carte")) {
          var ap = el("button", { type: "button", "class": "ml-ajout-panier", texte: "Ajouter au panier" });
          ap.addEventListener("click", function () { ajouterAuPanier(p.slug); });
          a.parentNode.appendChild(el("div", { style: "flex-basis:100%;height:0" })); a.parentNode.appendChild(ap);
        }
        if (!p || !p.campagne || a.nextElementSibling && a.nextElementSibling.classList.contains("ml-offre")) return;
        var info = el("p", { "class": "ml-offre", style: "margin:10px 0 0;font:14px/1.5 Inter,sans-serif;color:inherit;text-align:inherit" }, [
          el("strong", {}, [libellePrix(p.prix, p.catalogue)]), " · " + p.campagne,
          p.reference ? el("span", { "class": "ml-ref", texte: "Prix le plus bas des 30 jours avant l'offre : " + euros(p.reference) }) : null,
        ]);
        a.insertAdjacentElement("afterend", info);
      });
    });
    // Liste d'attente / places limitées (réglés dans le back-office, produit par produit)
    var slugs = {};
    document.querySelectorAll("[data-achat]").forEach(function (a) { slugs[a.getAttribute("data-achat")] = 1; });
    Object.keys(slugs).forEach(function (slug) {
      api("GET", "/api/ml/produit/" + encodeURIComponent(slug)).then(function (p) {
        document.querySelectorAll('[data-achat="' + slug + '"]').forEach(function (a) {
          if (p.ouvre_le) {
            a.dataset.attente = "1";
            a.textContent = "Ouvre le " + new Date(p.ouvre_le.replace(" ", "T")).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
            a.removeAttribute("href"); a.setAttribute("aria-disabled", "true"); a.style.pointerEvents = "none";
            var ap0 = a.parentNode.querySelector(".ml-ajout-panier"); if (ap0) ap0.remove();
          } else if (p.attente) {
            a.dataset.attente = "1";
            a.textContent = "Rejoindre la liste d'attente"; a.setAttribute("href", "#");
            a.addEventListener("click", function (e) { e.preventDefault(); listeAttente(p); });
            var ap = a.parentNode.querySelector(".ml-ajout-panier"); if (ap) ap.remove();
          } else if (p.places === 0) {
            a.textContent = "Complet"; a.removeAttribute("href"); a.setAttribute("aria-disabled", "true"); a.style.opacity = ".5"; a.style.pointerEvents = "none";
          } else if (p.places && !a.closest(".carte") && !(a.nextElementSibling && a.nextElementSibling.classList.contains("ml-places"))) {
            a.insertAdjacentElement("afterend", el("p", { "class": "ml-places", style: "margin:10px 0 0;font:600 14px Inter,sans-serif;color:inherit", texte: p.places + " place" + (p.places > 1 ? "s" : "") + " restante" + (p.places > 1 ? "s" : "") }));
          }
        });
      }).catch(function () {});
    });
    var lien = document.querySelector('a[aria-label="Panier"]');
    if (lien) lien.addEventListener("click", function (e) { if (panier().length) { e.preventDefault(); ouvrirPanier(); } });
    if (location.hash === "#panier" && panier().length) ouvrirPanier();
    compteurPanier();
  }

  // ---------- avis publiés, sur la page de vente ----------
  function avisPublics() {
    var b = document.querySelector("[data-achat]"); if (!b) return;
    var slug = b.getAttribute("data-achat");
    api("GET", "/api/ml/avis/" + encodeURIComponent(slug)).then(function (r) {
      if (!r.nombre) return;
      var pied = document.querySelector("footer"); if (!pied) return;
      var grille = el("div", { "class": "ml-avis" });
      r.avis.slice(0, 12).forEach(function (a) {
        grille.appendChild(el("div", { "class": "ml-carte" }, [
          el("div", { texte: "★★★★★".slice(0, a.note) + "☆☆☆☆☆".slice(0, 5 - a.note), style: "color:#C9A24A;font-size:18px;letter-spacing:2px" }),
          el("p", { texte: a.texte, style: "margin:10px 0 12px;line-height:1.6;color:#222" }),
          el("p", { texte: a.prenom, style: "margin:0;font-weight:700;font-size:14px" }),
        ]));
      });
      var sec = el("section", { style: "max-width:1100px;margin:0 auto;padding:60px 20px;text-align:center" }, [
        el("p", { texte: "AVIS DES ÉLÈVES", style: "margin:0 0 6px;font:700 12px Inter,sans-serif;letter-spacing:.14em;color:#BFA35A" }),
        el("h2", { texte: r.moyenne + " / 5 · " + r.nombre + " avis", style: "margin:0 0 28px;font:400 42px/1 'Bebas Neue',sans-serif;letter-spacing:.02em" }),
        grille,
      ]);
      pied.parentNode.insertBefore(sec, pied);
    }).catch(function () {});
  }

  // Notifications du site : présence réelle, achats, renouvellements. Vrais chiffres seulement, jamais de prénom.
  // Signal de présence sur toutes les pages publiques ; cartes seulement sur les pages de vente et le catalogue.
  var presence = null;
  function signalPresence() {
    if (document.visibilityState === "hidden") return Promise.resolve(presence);
    return fetch("/api/ml/presence", { method: "POST", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer" })
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { presence = d; return d; }).catch(function () { return null; });
  }
  function pagePublique() {
    var z = document.getElementById("ml-app");
    return !(z && /^(espace|formation|connexion|merci|retractation|avis|commande|attestation|desinscription)$/.test(z.getAttribute("data-page")));
  }
  var ICONES = {
    personne: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    renouv: '<path d="M21 12a9 9 0 0 1-15.5 6.2"/><path d="M3 12A9 9 0 0 1 18.5 5.8"/><path d="M18.5 2v3.8h-3.8"/><path d="M5.5 22v-3.8h3.8"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    groupe: '<path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16.5 3.13a4 4 0 0 1 0 7.75"/>',
  };
  function etatNotifs() { try { return JSON.parse(sessionStorage.getItem("ml_notifs2") || "{}"); } catch (_) { return {}; } }
  function ecrireNotifs(e) { try { sessionStorage.setItem("ml_notifs2", JSON.stringify(e)); } catch (_) {} }
  function achatsRecents() {
    if (!pagePublique()) return;
    signalPresence(); setInterval(signalPresence, 60000);
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") signalPresence(); });
    var surVente = !!document.querySelector("[data-achat]") || /catalogue\.html$/.test(location.pathname);
    if (!surVente || etatNotifs().coupe) return;
    function depuis(s) {
      if (s < 3600) return "il y a " + Math.max(1, Math.round(s / 60)) + " min";
      if (s < 86400) return "il y a " + Math.round(s / 3600) + " h";
      var j = Math.round(s / 86400); return j === 1 ? "hier" : "il y a " + j + " jours";
    }
    Promise.all([api("GET", "/api/ml/achats-recents").catch(function () { return {}; }), signalPresence()]).then(function (r) {
      var file = [];
      var n = r[1] && r[1].count;
      if (n > 0) file.push({ cle: "presence", icone: "groupe", titre: n + " personnes", texte: "visitent le site en ce moment", lien: "" });
      (r[0].achats || []).forEach(function (a) {
        var t;
        if (a.type === "inscription") t = "Quelqu'un vient de rejoindre les mails privés";
        else if (a.renouvellement) t = (a.qui || "Un élève") + " vient de renouveler son " + a.produit;
        else t = (a.qui || "Un nouvel élève") + (a.type === "coaching" ? " a rejoint le " : " a rejoint ") + a.produit;
        file.push({ cle: "a:" + a.id, icone: a.renouvellement ? "renouv" : (a.type === "inscription" ? "mail" : "personne"), titre: t, texte: depuis(a.secondes), lien: a.page || "" });
      });
      var deja = etatNotifs().vus || [];
      file = file.filter(function (x) { return deja.indexOf(x.cle) < 0; });
      if (file.length) jouer(file);
    });
  }
  function jouer(file) {
    var calme = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var hote = el("div", { "class": "ml-notifs", "aria-live": "polite", "aria-atomic": "true" });
    document.body.appendChild(hote);
    var minuteur = null, reste = 0, debut = 0, enPause = false, fini = false, carte = null, suite = null;
    function lancer(fn, ms) { clearTimeout(minuteur); suite = fn; reste = ms; debut = Date.now(); enPause = false; minuteur = setTimeout(fn, ms); }
    function pause() { if (enPause || fini || !minuteur) return; clearTimeout(minuteur); minuteur = null; reste = Math.max(0, reste - (Date.now() - debut)); enPause = true; }
    function reprise() { if (!enPause || fini) return; enPause = false; debut = Date.now(); minuteur = setTimeout(suite, reste); }
    function tout_couper() { fini = true; clearTimeout(minuteur); var e = etatNotifs(); e.coupe = true; ecrireNotifs(e); hote.remove(); }
    function montrer(i) {
      if (fini) return;
      if (i >= file.length) { hote.remove(); return; }
      var x = file[i], e = etatNotifs(); e.vus = (e.vus || []).concat(x.cle).slice(-100); ecrireNotifs(e);
      vider(hote);
      carte = el("div", { "class": "ml-notif", role: x.lien ? "link" : "status" });
      var ic = el("span", { "class": "ml-notif-ic", "aria-hidden": "true" });
      ic.innerHTML = '<svg viewBox="0 0 24 24">' + ICONES[x.icone] + "</svg>";
      var x_ = el("button", { type: "button", "class": "ml-notif-x", "aria-label": "Masquer les notifications" });
      x_.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); tout_couper(); });
      carte.appendChild(ic);
      carte.appendChild(el("span", {}, [el("strong", { texte: x.titre }), el("small", { texte: x.texte })]));
      carte.appendChild(x_);
      if (x.lien && /^[a-z0-9-]+\.html$/.test(x.lien)) {
        carte.classList.add("lien"); carte.tabIndex = 0; carte.setAttribute("aria-label", x.titre + ". Ouvrir la page.");
        carte.addEventListener("click", function () { location.href = x.lien; });
        carte.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); location.href = x.lien; } });
      }
      ["mouseenter", "focusin"].forEach(function (t) { carte.addEventListener(t, pause); });
      ["mouseleave", "focusout"].forEach(function (t) { carte.addEventListener(t, reprise); });
      hote.appendChild(carte);
      requestAnimationFrame(function () { carte.classList.add("on"); });
      var avance = function () { if (fini) return; carte.classList.remove("on"); setTimeout(function () { montrer(i + 1); }, calme ? 0 : 900); };
      lancer(avance, 5200);
    }
    setTimeout(function () { montrer(0); }, 1400);
  }

  // Fiche produit lisible par Google (prix réel, note réelle des avis publiés). Rien d'inventé : sans avis, pas de note.
  function ficheGoogle() {
    var b = document.querySelector("[data-achat]"); if (!b || document.getElementById("ml-jsonld")) return;
    var slug = b.getAttribute("data-achat");
    Promise.all([api("GET", "/api/ml/produit/" + encodeURIComponent(slug)), api("GET", "/api/ml/avis/" + encodeURIComponent(slug)).catch(function () { return {}; })]).then(function (r) {
      var p = r[0], a = r[1] || {};
      if (!p || !p.prix) return;
      var desc = document.querySelector('meta[name="description"]');
      var img = document.querySelector('meta[property="og:image"]');
      var d = { "@context": "https://schema.org", "@type": "Product", name: p.nom, brand: { "@type": "Brand", name: "Muslim Life" },
        offers: { "@type": "Offer", price: (p.prix / 100).toFixed(2), priceCurrency: "EUR", availability: "https://schema.org/InStock", url: location.href.split("#")[0].split("?")[0] } };
      if (desc) d.description = desc.getAttribute("content");
      if (img) d.image = img.getAttribute("content");
      if (a.nombre) d.aggregateRating = { "@type": "AggregateRating", ratingValue: String(a.moyenne), reviewCount: a.nombre, bestRating: "5", worstRating: "1" };
      var s = document.createElement("script"); s.type = "application/ld+json"; s.id = "ml-jsonld"; s.textContent = JSON.stringify(d);
      document.head.appendChild(s);
    }).catch(function () {});
  }

  // ---------- newsletter ----------
  function newsletter() {
    document.querySelectorAll("form").forEach(function (f) {
      var champ = f.querySelector('input[type="email"]');
      if (!champ || f.hasAttribute("data-ml-connexion")) return;
      var piege = el("input", { type: "text", name: "site", tabindex: "-1", autocomplete: "off", "aria-hidden": "true", style: "position:absolute;left:-9999px;width:1px;height:1px" });
      f.appendChild(piege);
      champ.required = true;
      f.querySelectorAll('button[type="button"]').forEach(function (b) { b.type = "submit"; });
      f.removeAttribute("onsubmit");
      f.onsubmit = null;
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        var zone = f.parentNode;
        var source = (location.pathname.split("/").pop() || "index.html").replace(".html", "") || "index";
        api("POST", "/api/ml/newsletter", { email: champ.value, source: source, site: piege.value })
          .then(function () { champ.value = ""; message(zone, "C'est noté. Tu reçois bientôt les mails privés de Muslim Life."); })
          .catch(function (err) { message(zone, err.statut === 429 ? "Trop d'essais. Réessaie dans quelques minutes." : err.message, true); });
      });
    });
  }

  // ---------- connexion par code ----------
  function pageConnexion(zone) {
    if (session()) { location.replace("espace.html"); return; }
    var etape1 = el("form", { "data-ml-connexion": "1", novalidate: "" });
    var mail = el("input", { type: "email", required: "", autocomplete: "email", placeholder: "Ton adresse e-mail", style: CHAMP, id: "ml-mail" });
    etape1.appendChild(el("label", { "for": "ml-mail", texte: "L'adresse utilisée pour ton achat", style: "display:block;margin:0 0 8px;font-weight:600" }));
    etape1.appendChild(mail);
    etape1.appendChild(el("button", { type: "submit", texte: "Recevoir mon code", style: NOIR + "margin-top:14px;width:100%" }));
    var otpId = "";
    etape1.addEventListener("submit", function (e) {
      e.preventDefault();
      var b = etape1.querySelector("button"); b.disabled = true;
      api("POST", "/api/collections/membres/request-otp", { email: mail.value.trim() })
        .then(function (r) { otpId = r.otpId; vider(zone).appendChild(etape2); message(zone, "Si cette adresse a un accès, un code de 6 chiffres vient de partir. Regarde aussi tes spams."); etape2.querySelector("input").focus(); })
        .catch(function (err) { b.disabled = false; message(zone, err.statut === 429 ? "Trop de demandes. Réessaie dans 5 minutes." : "Adresse e-mail invalide.", true); });
    });
    var etape2 = el("form", { "data-ml-connexion": "1" });
    var code = el("input", { inputmode: "numeric", autocomplete: "one-time-code", pattern: "[0-9]{6}", maxlength: "6", placeholder: "Code à 6 chiffres", style: CHAMP + "letter-spacing:.3em;text-align:center;font-size:22px", id: "ml-code" });
    etape2.appendChild(el("label", { "for": "ml-code", texte: "Ton code", style: "display:block;margin:0 0 8px;font-weight:600" }));
    etape2.appendChild(code);
    etape2.appendChild(el("button", { type: "submit", texte: "Entrer", style: NOIR + "margin-top:14px;width:100%" }));
    etape2.addEventListener("submit", function (e) {
      e.preventDefault();
      api("POST", "/api/collections/membres/auth-with-otp", { otpId: otpId, password: code.value.trim() })
        .then(function (r) { poserSession(r.token); var ret = ""; try { ret = sessionStorage.getItem("ml_retour") || ""; } catch (_) {}
          location.replace(new URLSearchParams(location.search).get("retour") === "formation" && /^formation\.html\?p=[a-z0-9-]+$/.test(ret) ? ret : "espace.html"); })
        .catch(function (err) { message(zone, err.statut === 429 ? "Trop d'essais. Réessaie dans 5 minutes." : "Code incorrect ou expiré.", true); });
    });
    vider(zone).appendChild(etape1);
    // lien du mail : connexion.html#otp=<otpId>.<code> (le code ne part jamais dans l'adresse envoyée au serveur)
    var h = location.hash.match(/^#otp=([a-z0-9]{15})\.(\d{6})$/);
    if (h) {
      history.replaceState(null, "", location.pathname + location.search);
      otpId = h[1]; code.value = h[2];
      vider(zone).appendChild(etape2);
      etape2.dispatchEvent(new Event("submit", { cancelable: true }));
    }
  }

  function exigerSession() {
    if (session()) return true;
    try { sessionStorage.setItem("ml_retour", location.pathname.split("/").pop() + location.search); } catch (_) {}
    location.replace("connexion.html?retour=formation");
    return false;
  }

  // ---------- couleurs de chaque produit (themes.json, tirées des pages de vente) ----------
  var themes = null;
  function lireThemes() { if (!themes) themes = fetch("themes.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }); return themes; }
  function hexRgb(h) { var m = /^#?([0-9a-f]{6})$/i.exec(h || ""); if (!m) return null; var n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function clair(h) { var c = hexRgb(h); if (!c) return false; return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) > 165; }
  // Pose les couleurs du produit sur la page : variables CSS, halo, surtitre et visuel au-dessus du titre.
  function appliquerTheme(slug, avecVisuel) {
    return lireThemes().then(function (t) {
      var x = t[slug]; if (!x) return null;
      var r = document.documentElement.style, c = x.couleur || "#111111", f = x.fonce || c, rgb = hexRgb(c) || [17, 17, 17];
      r.setProperty("--ml-c", c); r.setProperty("--ml-f", f);
      r.setProperty("--ml-ct", clair(c) ? "#111" : "#fff"); r.setProperty("--ml-ft", clair(f) ? "#111" : "#fff");
      r.setProperty("--ml-doux", "rgba(" + rgb.join(",") + ",.08)"); r.setProperty("--ml-bord", "rgba(" + rgb.join(",") + ",.22)");
      r.setProperty("--ml-ombre", "rgba(" + rgb.join(",") + ",.22)");
      if (x.halos && window.mlHaloTeinte) window.mlHaloTeinte(x.halos);
      var sur = document.querySelector(".sur-titre"); if (sur) sur.style.color = clair(c) ? f : c;
      if (avecVisuel && x.visuel && /^img\/[a-z0-9._-]+$/i.test(x.visuel)) {
        var h1 = document.querySelector("h1");
        if (h1 && !document.querySelector(".ml-visuel")) h1.parentNode.insertBefore(el("img", { "class": "ml-visuel", src: x.visuel, alt: "" }), h1);
      }
      return x;
    });
  }

  // ---------- espace membre ----------
  function duree(s) {
    s = Math.round(s || 0); if (!s) return "";
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return (h ? h + ":" + (m < 10 ? "0" : "") : "") + m + ":" + (x < 10 ? "0" : "") + x;
  }
  function barre(pc) { return el("div", { "class": "ml-barre", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(Math.round(pc)) }, [el("i", { style: "width:" + Math.max(0, Math.min(100, pc)) + "%" })]); }
  function onglets(zone, liste, actif) {
    liste = liste.filter(Boolean);
    var nav = el("div", { "class": "ml-onglets", role: "tablist" });
    var corps = el("div", {});
    function aller(k) {
      Array.prototype.forEach.call(nav.children, function (b) { b.setAttribute("aria-selected", b.getAttribute("data-k") === k ? "true" : "false"); });
      vider(corps); liste.filter(function (o) { return o[0] === k; })[0][2](corps);
      try { history.replaceState(null, "", "#" + k); } catch (_) {}
    }
    liste.forEach(function (o) { nav.appendChild(el("button", { type: "button", role: "tab", "data-k": o[0], texte: o[1], onclick: function () { aller(o[0]); } })); });
    zone.appendChild(nav); zone.appendChild(corps);
    aller(liste.some(function (o) { return o[0] === actif; }) ? actif : liste[0][0]);
  }
  function confirmerAdresse(zone) {
    var h = location.hash.match(/^#adresse=([A-Za-z0-9]{40})$/);
    if (!h) return false;
    history.replaceState(null, "", location.pathname);
    vider(zone).appendChild(el("p", { texte: "Confirmation de ta nouvelle adresse…" }));
    api("POST", "/api/ml/adresse/confirmer", { jeton: h[1] }).then(function (r) {
      try { localStorage.removeItem(CLE); } catch (_) {}
      vider(zone);
      zone.appendChild(el("p", { texte: "C'est fait. Ton espace utilise maintenant " + r.email + ". Reconnecte-toi avec cette adresse.", style: "margin:24px 0" }));
      zone.appendChild(el("a", { href: "connexion.html", texte: "Me connecter", style: NOIR }));
    }).catch(function (e) { vider(zone); message(zone, e.message, true); });
    return true;
  }
  function pageEspace(zone) {
    if (confirmerAdresse(zone)) return;
    if (!exigerSession()) return;
    api("GET", "/api/ml/moi").then(function (m) {
      vider(zone);
      zone.appendChild(el("p", { texte: "Connecté avec " + m.email, style: "margin:22px 0 0;color:#555" }));
      if (m.admin) zone.appendChild(el("p", { style: "margin:16px 0 0" }, [el("a", { href: "admin.html", texte: "Ouvrir le back-office", style: NOIR })]));
      if (m.bienvenue) zone.appendChild(el("div", { style: "margin:22px auto 0;max-width:640px;padding:16px 18px;border-radius:14px;background:#F7F4EC;text-align:left;white-space:pre-line;font:15px/1.6 Inter,sans-serif;color:#222", texte: m.bienvenue }));
      if (m.liens && m.liens.length) zone.appendChild(el("p", { style: "margin:16px 0 0;display:flex;gap:10px;justify-content:center;flex-wrap:wrap" }, m.liens.filter(function (x) { return x && /^https:\/\//.test(x.url); }).map(function (x) {
        return el("a", { href: x.url, target: "_blank", rel: "noopener", texte: x.titre || x.url, style: "padding:8px 14px;border:1px solid #DDD;border-radius:999px;color:#111;text-decoration:none;font:600 14px Inter,sans-serif" });
      })));
      onglets(zone, [
        ["produits", "Mes produits", function (c) { ongletProduits(c, m); }],
        m.documents ? ["documents", "Mes documents", ongletDocuments] : null,
        ["paiements", "Mes paiements", ongletPaiements],
        ["compte", "Mon compte", function (c) { ongletCompte(c, m); }],
        ["aide", "Aide", ongletAide],
      ], location.hash.slice(1));
      zone.appendChild(el("button", { type: "button", texte: "Me déconnecter", style: "margin-top:34px;background:none;border:0;color:#777;text-decoration:underline;font:14px Inter,sans-serif;cursor:pointer", onclick: quitter }));
    }).catch(function (e) { if (e.statut === 401) quitter(); else message(zone, e.message, true); });
  }
  function ongletDocuments(c) {
    c.appendChild(el("p", { texte: "Chargement…" }));
    api("GET", "/api/ml/documents").then(function (r) {
      vider(c);
      if (!r.documents.length) { c.appendChild(el("p", { texte: "Aucun document pour le moment." })); return; }
      c.appendChild(el("div", { style: "display:grid;gap:12px;text-align:left" }, r.documents.map(function (d) {
        var lien = el("a", { href: d.url, target: "_blank", rel: "noopener", texte: "Ouvrir", style: NOIR + "padding:10px 18px" });
        lien.addEventListener("click", function () { if (d.nouveau) api("POST", "/api/ml/documents/" + d.id + "/vu").catch(function () {}); });
        return el("div", { style: "display:flex;gap:14px;align-items:center;justify-content:space-between;padding:16px 18px;border:1px solid #E6E2D8;border-radius:14px;background:#fff" }, [
          el("div", {}, [el("strong", { texte: d.titre }), d.nouveau ? el("span", { texte: "Nouveau", style: "margin-left:8px;padding:2px 8px;border-radius:99px;background:#111;color:#EBD49A;font:700 11px Inter,sans-serif" }) : null,
            el("div", { texte: new Date(d.quand.replace(" ", "T")).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }), style: "color:#777;font-size:13px" }),
            d.message ? el("p", { texte: d.message, style: "margin:6px 0 0;color:#444;font-size:14px;white-space:pre-line" }) : null]), lien]);
      })));
    }).catch(function (e) { vider(c); c.appendChild(el("p", { texte: e.message })); });
  }
  function ongletProduits(c, m) {
    if (!m.produits.length) {
      c.appendChild(el("p", { texte: "Aucun produit sur ce compte pour le moment. Si tu as acheté avec une autre adresse, déconnecte-toi et entre avec celle-là." }));
      c.appendChild(el("a", { href: "catalogue.html", texte: "Voir le catalogue", style: NOIR }));
      return;
    }
    var grille = el("div", { style: "display:grid;gap:14px;text-align:left" });
    lireThemes().then(function (t) {
      Array.prototype.forEach.call(grille.querySelectorAll("[data-slug]"), function (carte) {
        var x = t[carte.getAttribute("data-slug")]; if (!x) return;
        var c = x.couleur || "#111", f = x.fonce || c, rgb = hexRgb(c) || [17, 17, 17];
        carte.style.setProperty("--ml-c", c); carte.style.setProperty("--ml-f", f); carte.style.setProperty("--ml-ft", clair(f) ? "#111" : "#fff");
        carte.style.borderColor = "rgba(" + rgb.join(",") + ",.35)";
        carte.style.background = "linear-gradient(135deg,rgba(" + rgb.join(",") + ",.07),#fff 55%)";
        if (x.visuel && /^img\/[a-z0-9._-]+$/i.test(x.visuel)) { var tete = carte.querySelector(".ml-tete"); if (tete) tete.insertBefore(el("img", { "class": "ml-vignette", src: x.visuel, alt: "" }), tete.firstChild); }
      });
    });
    m.produits.forEach(function (p) {
      var pc = p.lecons ? p.faites / p.lecons * 100 : 0;
      var action = p.type === "live"
        ? el("div", {}, [el("p", { texte: p.live_date ? "Le " + new Date(p.live_date.replace(" ", "T")).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "Date annoncée bientôt", style: "margin:0 0 10px;font-weight:700" }),
            p.live_lien && /^https:\/\//.test(p.live_lien) ? el("a", { href: p.live_lien, target: "_blank", rel: "noopener noreferrer", texte: "Rejoindre le live", style: NOIR }) : el("span", { texte: "Le lien arrive ici avant le live.", style: "color:#555" })])
        : p.type === "rendez-vous"
        ? (p.reservation && /^https:\/\//.test(p.reservation) ? el("a", { href: p.reservation, target: "_blank", rel: "noopener noreferrer", texte: "Réserver mon appel", style: NOIR }) : el("span", { texte: "Ibn Jawad te contacte pour fixer l'appel.", style: "color:#555" }))
        : el("a", { href: "formation.html?p=" + encodeURIComponent(p.slug), "class": "ml-btn-p", texte: p.faites ? "Continuer" : "Commencer", style: NOIR });
      var avisBtn = p.type !== "rendez-vous" ? el("button", { type: "button", style: "background:none;border:0;color:#111;text-decoration:underline;font:14px Inter,sans-serif;cursor:pointer;padding:0",
        texte: p.avis ? "Modifier mon avis (" + p.avis.note + "/5)" : "Donner mon avis", onclick: function () { formulaireAvis(p); } }) : null;
      grille.appendChild(el("div", { "class": "ml-carte", "data-slug": p.slug }, [
        el("div", { style: "display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px" }, [
          el("div", { "class": "ml-tete", style: "display:flex;align-items:center;gap:14px" }, [el("div", {}, [
            el("p", { texte: p.nom, style: "margin:0;font-weight:800;letter-spacing:.04em" }),
            el("p", { texte: p.fin ? "Accès jusqu'au " + new Date(p.fin.replace(" ", "T")).toLocaleDateString("fr-FR") : "Accès à vie", style: "margin:4px 0 0;color:#666;font-size:14px" }),
          ])]),
          action,
        ]),
        p.lecons ? el("div", { style: "margin-top:16px;display:grid;gap:6px" }, [barre(pc), el("span", { texte: p.faites + " / " + p.lecons + " leçons", style: "font-size:13px;color:#777" })]) : null,
        avisBtn ? el("div", { style: "margin-top:12px" }, [avisBtn]) : null,
      ]));
    });
    c.appendChild(grille);
  }
  function formulaireAvis(p) {
    var f = fond(), fermer = function () { f.remove(); };
    var note = p.avis ? p.avis.note : 0;
    var etoiles = el("div", { "class": "ml-etoiles", role: "radiogroup", "aria-label": "Note sur 5" });
    function peindre() { Array.prototype.forEach.call(etoiles.children, function (b, i) { b.classList.toggle("on", i < note); b.setAttribute("aria-checked", i + 1 === note ? "true" : "false"); }); }
    for (var i = 1; i <= 5; i++) (function (n) { etoiles.appendChild(el("button", { type: "button", role: "radio", "aria-label": n + " sur 5", texte: "★", onclick: function () { note = n; peindre(); } })); })(i);
    peindre();
    var texte = el("textarea", { placeholder: "Ce que la formation t'a apporté", maxlength: "2000" });
    var prenom = el("input", { placeholder: "Ton prénom (affiché avec l'avis)", maxlength: "40" });
    var form = el("form", { "class": "ml-form", style: "max-width:none" }, [
      el("p", { texte: "Ton avis sur " + p.nom, style: "margin:0;font-weight:800;letter-spacing:.04em;text-align:center" }),
      etoiles, el("label", {}, ["Ton avis", texte]), el("label", {}, ["Prénom", prenom]),
      el("p", { texte: "Il sera lu par Ibn Jawad avant d'être publié sur la page de la formation.", style: "margin:0;font-size:13px;color:#777" }),
      el("button", { type: "submit", texte: "Envoyer mon avis", style: NOIR + "width:100%" }),
      el("button", { type: "button", texte: "Annuler", style: "background:none;border:0;color:#777;font:14px Inter,sans-serif;cursor:pointer", onclick: fermer }),
    ]);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      api("POST", "/api/ml/avis", { produit: p.slug, note: note, texte: texte.value, prenom: prenom.value })
        .then(function () { fermer(); alerte("Merci. Ton avis est bien reçu."); })
        .catch(function (err) { message(form, err.message, true); });
    });
    f.appendChild(el("div", { style: BOITE }, [form])); f.addEventListener("click", function (e) { if (e.target === f) fermer(); });
    document.body.appendChild(f); etoiles.firstChild.focus();
  }
  function ongletPaiements(c) {
    c.appendChild(el("p", { texte: "Chargement…", style: "color:#777" }));
    api("GET", "/api/ml/paiements").then(function (r) {
      vider(c);
      if (!r.paiements.length) { c.appendChild(el("p", { texte: "Aucun paiement fait sur le site avec cette adresse. Les achats faits sur l'ancien site arrivent par mail." })); return; }
      var liste = el("div", { style: "display:grid;gap:10px;text-align:left" });
      r.paiements.forEach(function (p) {
        var lien = p.recu ? el("button", { type: "button", texte: "Voir le reçu", style: CLAIR + "padding:10px 16px", onclick: function () {
          var w = window.open("", "_blank");
          api("GET", "/api/ml/recu/" + p.id).then(function (x) { if (w && /^https:\/\/(pay|invoice)\.stripe\.com\//.test(x.url)) w.location.href = x.url; else { if (w) w.close(); alerte("Reçu indisponible pour le moment."); } })
            .catch(function (e) { if (w) w.close(); alerte(e.message); });
        } }) : null;
        liste.appendChild(el("div", { "class": "ml-carte", style: "display:flex;flex-wrap:wrap;align-items:center;gap:14px;padding:16px 18px" }, [
          el("div", { style: "flex:1;min-width:180px" }, [
            el("strong", { texte: p.produit }),
            el("div", { texte: new Date(p.date.replace(" ", "T")).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) +
              (p.mode === "trois_fois" ? " · " + p.nb_echeances + " fois, " + p.echeances + " sur " + p.nb_echeances + " payées" : "") + (p.statut === "remboursee" ? " · remboursé" : ""), style: "font-size:13px;color:#777" }),
          ]),
          el("strong", { texte: euros(p.montant) }),
          lien,
        ]));
      });
      c.appendChild(liste);
    }).catch(function (e) { vider(c); message(c, e.message, true); });
  }
  function ongletCompte(c, m) {
    var champ = el("input", { type: "email", autocomplete: "email", placeholder: "Nouvelle adresse e-mail", required: "" });
    var form = el("form", { "class": "ml-form", style: "margin:0" }, [
      el("p", { texte: "Ton adresse actuelle : " + m.email, style: "margin:0;color:#555" }),
      m.email_en_attente ? el("p", { texte: "Confirmation en attente pour " + m.email_en_attente + " : ouvre le lien reçu sur cette adresse.", style: "margin:0;color:#8A6D1F" }) : null,
      el("label", {}, ["Changer d'adresse", champ]),
      el("button", { type: "submit", texte: "Recevoir le lien de confirmation", style: NOIR }),
    ]);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      api("POST", "/api/ml/adresse", { email: champ.value.trim() })
        .then(function () { message(form, "Un lien vient de partir sur " + champ.value.trim() + ". Il marche 1 heure."); })
        .catch(function (err) { message(form, err.statut === 429 ? "Trop de demandes. Réessaie dans 5 minutes." : err.message, true); });
    });
    c.appendChild(form);
  }
  function ongletAide(c) {
    c.appendChild(el("div", { "class": "ml-carte", style: "text-align:left;max-width:620px;margin:0 auto" }, [
      el("p", { texte: "Une question sur ton accès, une formation ou un paiement ?", style: "margin:0 0 12px;font-weight:700" }),
      el("p", { texte: "Écris depuis l'adresse de ton compte, en disant de quel produit il s'agit.", style: "margin:0 0 18px;color:#555" }),
      el("a", { href: "mailto:contact@muslimlifefitness.com", texte: "Écrire à contact@muslimlifefitness.com", style: NOIR }),
      el("p", { style: "margin:22px 0 0;font-size:14px;color:#555" }, ["Pour te rétracter d'un achat : ", el("a", { href: "retractation.html", texte: "se rétracter du contrat ici", style: "color:#111" }), "."]),
    ]));
  }

  // ---------- lecteur de formation : suivi automatique de la vidéo ----------
  var VIDEO_OK = /^https:\/\/(iframe\.mediadelivery\.net\/embed\/|player\.mediadelivery\.net\/embed\/|www\.youtube-nocookie\.com\/embed\/)/;
  function urlVideo(u, depuis) {
    if (!u) return "";
    var t = Math.max(0, Math.floor(depuis || 0));
    var y = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube-nocookie\.com\/embed\/)([A-Za-z0-9_-]{11})/);
    if (y) return "https://www.youtube-nocookie.com/embed/" + y[1] + "?rel=0&enablejsapi=1&origin=" + encodeURIComponent(location.origin) + (t ? "&start=" + t : "");
    if (!VIDEO_OK.test(u)) return "";
    return u + (u.indexOf("?") < 0 ? "?" : "&") + "autoplay=false" + (t ? "&t=" + t : "");
  }
  // Écoute la position de lecture (YouTube et Bunny, par messages du lecteur) ; rappelle suivi(secondes, duree, fin).
  function suivreVideo(iframe, suivi) {
    var yt = /youtube-nocookie\.com/.test(iframe.src);
    var origine = new URL(iframe.src).origin;
    function envoyer(o) { try { iframe.contentWindow.postMessage(yt ? JSON.stringify(o) : JSON.stringify(Object.assign({ context: "player.js", version: "0.0.11" }, o)), origine); } catch (_) {} }
    function ecouter(e) {
      if (e.origin !== origine || e.source !== iframe.contentWindow) return;
      var d = e.data; if (typeof d === "string") { try { d = JSON.parse(d); } catch (_) { return; } }
      if (!d) return;
      if (yt) {
        var i = d.info || {};
        if (typeof i.currentTime === "number") suivi(i.currentTime, i.duration || 0, i.playerState === 0);
        else if (i.playerState === 0) suivi(null, null, true);
      } else if (d.context === "player.js") {
        if (d.event === "ready") ["timeupdate", "ended"].forEach(function (ev) { envoyer({ method: "addEventListener", value: ev, listener: "ml-" + ev }); });
        else if (d.event === "timeupdate" && d.value) suivi(d.value.seconds, d.value.duration, false);
        else if (d.event === "ended") suivi(null, null, true);
      }
    }
    window.addEventListener("message", ecouter);
    iframe.addEventListener("load", function () {
      if (yt) { envoyer({ event: "listening", id: 1, channel: "widget" }); setTimeout(function () { envoyer({ event: "listening", id: 1, channel: "widget" }); }, 1500); }
      else ["timeupdate", "ended"].forEach(function (ev) { envoyer({ method: "addEventListener", value: ev, listener: "ml-" + ev }); });
    });
    return function () { window.removeEventListener("message", ecouter); };
  }
  function nettoyer(htmlTexte) {
    var doc = new DOMParser().parseFromString("<div>" + htmlTexte + "</div>", "text/html");
    var permis = /^(P|BR|STRONG|B|EM|I|U|H2|H3|H4|UL|OL|LI|A|BLOCKQUOTE|IMG|FIGURE|FIGCAPTION|TABLE|THEAD|TBODY|TR|TD|TH|SPAN|DIV|HR|CODE|PRE)$/;
    (function marcher(n) {
      Array.prototype.slice.call(n.children).forEach(function (c) {
        if (!permis.test(c.tagName)) { c.remove(); return; }
        Array.prototype.slice.call(c.attributes).forEach(function (a) {
          var nom = a.name.toLowerCase(), v = a.value.trim();
          var garde = (nom === "href" && /^(https:|mailto:|#)/i.test(v)) || (nom === "src" && c.tagName === "IMG" && /^https:/i.test(v)) || nom === "alt" || nom === "title" || nom === "colspan" || nom === "rowspan";
          if (!garde) c.removeAttribute(a.name);
        });
        if (c.tagName === "A") { c.setAttribute("rel", "noopener noreferrer"); c.setAttribute("target", "_blank"); }
        marcher(c);
      });
    })(doc.body.firstChild);
    return doc.body.firstChild;
  }
  // Question privée sur une leçon (réponse d'Ibn Jawad, visible par cet élève seulement)
  function blocQuestions(leconId) {
    var zone = el("div", { style: "margin-top:26px;padding:18px;border:1px solid #ECE6D6;border-radius:14px;text-align:left;background:#FCFBF7" });
    var liste = el("div", { style: "display:grid;gap:12px;margin-bottom:12px" });
    var champ = el("textarea", { rows: "3", maxlength: "3000", placeholder: "Ta question sur cette leçon…", style: "width:100%;box-sizing:border-box;padding:12px;border:1px solid #DADADA;border-radius:10px;font:15px Inter,sans-serif" });
    var msg = el("p", { style: "margin:8px 0 0;font-size:14px" });
    var b = el("button", { type: "button", texte: "Envoyer à Ibn Jawad", style: NOIR + "margin-top:10px;padding:10px 16px" });
    function charger() {
      api("GET", "/api/collections/questions/records?perPage=50&sort=created&filter=" + encodeURIComponent("lecon = '" + leconId + "'")).then(function (r) {
        vider(liste);
        r.items.forEach(function (q) {
          liste.appendChild(el("div", {}, [el("p", { texte: q.texte, style: "margin:0;font-weight:600;white-space:pre-line" }),
            q.reponse ? el("p", { style: "margin:6px 0 0;padding:10px 12px;border-left:3px solid #C9A24A;background:#fff;white-space:pre-line" }, [el("strong", { texte: "Ibn Jawad : " }), q.reponse])
              : el("p", { texte: "En attente de réponse.", style: "margin:4px 0 0;color:#777;font-size:13px" })]));
        });
      }).catch(function () {});
    }
    b.addEventListener("click", function () {
      if (champ.value.trim().length < 3) return;
      b.disabled = true;
      api("POST", "/api/ml/questions", { lecon: leconId, texte: champ.value.trim() }).then(function () { champ.value = ""; msg.textContent = "Envoyée. La réponse arrive par mail et ici."; msg.style.color = "#2E6B3F"; b.disabled = false; charger(); })
        .catch(function (e) { msg.textContent = e.message; msg.style.color = "#B3261E"; b.disabled = false; });
    });
    zone.appendChild(el("p", { texte: "Une question sur cette leçon ?", style: "margin:0 0 4px;font-weight:800" }));
    zone.appendChild(el("p", { texte: "Elle arrive directement à Ibn Jawad. La réponse est pour toi seul.", style: "margin:0 0 12px;color:#666;font-size:14px" }));
    zone.appendChild(liste); zone.appendChild(champ); zone.appendChild(b); zone.appendChild(msg);
    charger();
    return zone;
  }

  // ---------- attestation de fin de formation ----------
  function pageAttestation(zone) {
    var rub = zone.parentNode && zone.parentNode.querySelector(".entete-rubrique"); if (rub) rub.style.display = "none";
    if (!exigerSession()) return;
    var slug = new URLSearchParams(location.search).get("p") || "";
    api("GET", "/api/ml/attestation/" + encodeURIComponent(slug)).then(function (a) {
      vider(zone);
      var nom = el("input", { value: a.nom || "", placeholder: "Ton nom tel qu'il doit apparaître", style: "padding:12px;border:1px solid #DADADA;border-radius:10px;font:15px Inter,sans-serif;width:min(360px,100%)" });
      var affNom = el("div", { texte: a.nom || "Ton nom", style: "font:400 clamp(34px,6vw,54px)/1.1 'Bebas Neue',sans-serif;letter-spacing:.02em;margin:10px 0" });
      nom.addEventListener("input", function () { affNom.textContent = nom.value || "Ton nom"; });
      var d = new Date(String(a.date).replace(" ", "T")).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
      var feuille = el("div", { "class": "ml-attestation", style: "max-width:820px;margin:30px auto;padding:clamp(28px,6vw,64px);border:2px solid #C9A24A;border-radius:6px;background:#fff;text-align:center;font:16px/1.6 Inter,sans-serif;color:#111" }, [
        el("img", { src: "img/logo-ml-noir.png?v=2", alt: "Muslim Life", style: "height:54px" }),
        el("p", { texte: "ATTESTATION DE FIN DE FORMATION", style: "margin:26px 0 4px;font:800 13px Inter,sans-serif;letter-spacing:.2em;color:#BFA35A" }),
        el("p", { texte: "Décernée à", style: "margin:18px 0 0;color:#555" }), affNom,
        el("p", { texte: "pour avoir suivi l'intégralité de la formation", style: "margin:0;color:#555" }),
        el("p", { texte: a.formation, style: "margin:8px 0 0;font:700 22px Inter,sans-serif" }),
        el("p", { texte: "Terminée le " + d, style: "margin:26px 0 0;color:#555" }),
        el("p", { texte: "Ibn Jawad · Muslim Life", style: "margin:22px 0 0;font-weight:700" }),
        el("p", { texte: "N° " + a.numero, style: "margin:6px 0 0;font-size:12px;color:#888" }),
      ]);
      zone.appendChild(el("div", { "class": "ml-sans-impression", style: "display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:20px" }, [nom,
        el("button", { type: "button", texte: "Imprimer ou enregistrer en PDF", style: NOIR, onclick: function () { window.print(); } })]));
      zone.appendChild(feuille);
    }).catch(function (e) { if (e.statut === 401) quitter(); else { vider(zone); message(zone, e.message, true); zone.appendChild(el("p", {}, [el("a", { href: "formation.html?p=" + encodeURIComponent(slug), texte: "Retour à la formation", style: NOIR })])); } });
  }

  function listeRessources(titre, liste) {
    if (!liste || !liste.length) return null;
    return el("div", { style: "margin-top:24px;text-align:left" }, [
      el("p", { texte: titre, style: "margin:0;font:700 12px Inter,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#8A8A8A" }),
      el("div", { "class": "ml-ressources" }, liste.map(function (r) {
        var ok = r.type === "lien" ? /^https:\/\//.test(r.url) : /^\/api\/files\//.test(r.url);
        return ok ? el("a", r.type === "lien" ? { href: r.url, target: "_blank", rel: "noopener noreferrer" } : { href: r.url }, [el("span", { texte: r.titre }), el("small", { texte: r.type === "lien" ? "Lien" : (r.extension || "Fichier") })]) : null;
      })),
    ]);
  }
  function pageFormation(zone) {
    if (!exigerSession()) return;
    var slug = new URLSearchParams(location.search).get("p") || "";
    var arreter = null;
    api("GET", "/api/ml/formation/" + encodeURIComponent(slug)).then(function (f) {
      vider(zone);
      var titre = document.querySelector("h1"); if (titre) titre.textContent = f.nom;
      appliquerTheme(f.slug, true);
      if (!f.acces) {
        zone.appendChild(el("p", { texte: "Tu n'as pas encore accès à cette formation sur ce compte." }));
        zone.appendChild(el("a", { href: f.page || "catalogue.html", texte: "Voir la formation", style: NOIR }));
      }
      var lecons = [];
      f.sections.forEach(function (s) { s.lecons.forEach(function (l) { l.module = s.titre + (s.ouvre_le ? " · s'ouvre le " + new Date(s.ouvre_le).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : ""); lecons.push(l); }); });
      if (!lecons.length) { zone.appendChild(el("p", { texte: "Les leçons arrivent ici très bientôt.", style: "color:#555" })); return; }
      var compte = el("span", { style: "font-size:14px;color:#555;white-space:nowrap" });
      var jauge = el("div", { style: "flex:1" });
      function majCompte() { var n = lecons.filter(function (l) { return l.faite; }).length; compte.textContent = n + " / " + lecons.length; vider(jauge).appendChild(barre(n / lecons.length * 100)); }
      zone.appendChild(el("div", { style: "display:flex;align-items:center;gap:14px;margin:22px 0 22px" }, [jauge, compte]));
      majCompte();
      var plan = el("nav", { "class": "ml-plan", "aria-label": "Plan de la formation" });
      var lecteur = el("article", { "class": "ml-lecteur" });
      var boutons = {};
      var module = null;
      lecons.forEach(function (l, i) {
        if (l.module !== module) { module = l.module; plan.appendChild(el("div", { "class": "ml-module", texte: module })); }
        var b = el("button", { type: "button", "class": "ml-lecon" + (l.faite ? " faite" : "") + (l.ouverte ? "" : " fermee"), disabled: l.ouverte ? null : "" }, [
          el("span", { "class": "ml-rond", texte: l.faite ? "✓" : String(i + 1) }),
          el("span", { "class": "ml-t" }, [l.titre, el("span", { "class": "ml-duree", texte: l.ouverte ? duree(l.duree) : "Réservée aux inscrits" })]),
        ]);
        if (l.ouverte) b.addEventListener("click", function () { ouvrir(l.id, true); });
        boutons[l.id] = b; plan.appendChild(b);
      });
      zone.style.cssText = "width:min(1120px,calc(100vw - 40px));position:relative;left:50%;transform:translateX(-50%)";
      zone.appendChild(el("div", { "class": "ml-cours" }, [plan, lecteur]));
      var res = listeRessources("Ressources de la formation", f.ressources); if (res) zone.appendChild(res);
      function marquer(id, faite) {
        lecons.forEach(function (l) { if (l.id === id) l.faite = faite; });
        var b = boutons[id]; if (b) { b.classList.toggle("faite", faite); var r = b.querySelector(".ml-rond"); r.textContent = faite ? "✓" : String(lecons.map(function (l) { return l.id; }).indexOf(id) + 1); }
        majCompte();
      }
      function ouvrir(id, defiler) {
        if (arreter) { arreter(); arreter = null; }
        Object.keys(boutons).forEach(function (k) { boutons[k].setAttribute("aria-current", k === id ? "true" : "false"); });
        history.replaceState(null, "", "#" + id);
        vider(lecteur).appendChild(el("p", { texte: "Chargement…", style: "color:#777" }));
        api("GET", "/api/ml/lecon/" + encodeURIComponent(id)).then(function (l) {
          vider(lecteur);
          var rang = lecons.map(function (x) { return x.id; }).indexOf(l.id);
          var fait = !!l.faite;
          var terminer = el("button", { type: "button" });
          function peindreBouton() { terminer.style.cssText = (fait ? CLAIR : NOIR) + "padding:11px 18px"; terminer.className = fait ? "" : "ml-btn-p"; terminer.textContent = fait ? "✓ Terminée" : "Terminer"; }
          peindreBouton();
          terminer.addEventListener("click", function () {
            api("POST", "/api/ml/progression", { lecon: l.id, faite: !fait }).then(function () { fait = !fait; peindreBouton(); marquer(l.id, fait); }).catch(function (e) { alerte(e.message); });
          });
          lecteur.appendChild(el("div", { style: "display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin:0 0 14px;text-align:left" }, [
            el("div", {}, [el("p", { "class": "ml-sur", texte: "Leçon " + (rang + 1), style: "margin:0;font:700 12px Inter,sans-serif;letter-spacing:.12em;text-transform:uppercase" }), el("h2", { texte: l.titre, style: "margin:2px 0 0;font:700 22px/1.25 Inter,sans-serif;letter-spacing:0" })]),
            terminer,
          ]));
          var reprise = l.secondes && (!l.duree || l.secondes < l.duree * 0.95) ? Math.max(0, l.secondes - 3) : 0;
          var v = urlVideo(l.video, reprise);
          if (v) {
            var iframe = el("iframe", { src: v, title: l.titre, allow: "encrypted-media; picture-in-picture; fullscreen", allowfullscreen: "", referrerpolicy: "strict-origin-when-cross-origin" });
            lecteur.appendChild(el("div", { "class": "ml-video" }, [iframe]));
            if (reprise > 5) lecteur.appendChild(el("p", { texte: "Reprise à " + duree(reprise) + ", là où tu t'étais arrêté.", style: "margin:10px 0 0;font-size:13px;color:#777;text-align:left" }));
            var vu = l.secondes || 0, envoye = vu, ouverte = false, finie = fait;
            var envoyerSuivi = function (dureeVideo) {
              if (vu <= envoye && ouverte) return;
              var corps = { lecon: l.id, secondes: Math.floor(vu), duree: Math.floor(dureeVideo || 0) || undefined, ouverte: true };
              ouverte = true; envoye = vu;
              var s = session(); if (!s) return;
              fetch("/api/ml/progression", { method: "POST", keepalive: true, headers: { "content-type": "application/json", authorization: s.jeton }, body: JSON.stringify(corps) })
                .then(function (r) { return r.json(); }).then(function (r) { if (r && r.faite && !finie) { finie = true; fait = true; peindreBouton(); marquer(l.id, true); } }).catch(function () {});
            };
            var dureeConnue = l.duree || 0;
            var stop = suivreVideo(iframe, function (sec, d, fin) {
              if (d) dureeConnue = d;
              if (typeof sec === "number" && sec > vu) vu = sec;
              if (fin && dureeConnue) vu = dureeConnue;
              if (!ouverte || vu - envoye >= 30 || fin || (dureeConnue && vu / dureeConnue >= 0.9 && !finie) || (dureeConnue && envoye / dureeConnue < 0.25 && vu / dureeConnue >= 0.25)) envoyerSuivi(dureeConnue);
            });
            var cache = function () { if (document.visibilityState === "hidden") envoyerSuivi(dureeConnue); };
            document.addEventListener("visibilitychange", cache);
            window.addEventListener("pagehide", cache);
            arreter = function () { envoyerSuivi(dureeConnue); stop(); document.removeEventListener("visibilitychange", cache); window.removeEventListener("pagehide", cache); };
          }
          if (l.contenu) { var c = nettoyer(l.contenu); c.style.cssText = "margin-top:20px;line-height:1.7;text-align:left"; lecteur.appendChild(c); }
          var fichiers = (l.fichiers || []).filter(function (x) { return /^\/api\/files\//.test(x.url); }).map(function (x) { return { titre: x.nom, type: "fichier", url: x.url, extension: (x.nom.match(/\.([a-z0-9]{1,6})$/i) || ["", ""])[1] }; });
          var rl = listeRessources("Ressources de la leçon", fichiers.concat(l.ressources || [])); if (rl) lecteur.appendChild(rl);
          if (f.acces) lecteur.appendChild(blocQuestions(l.id || id));
          if (f.certificat && f.acces) {
            var finies = lecons.filter(function (x) { return x.faite; }).length;
            lecteur.appendChild(el("p", { style: "margin-top:18px;text-align:left;font-size:14px;color:#555" }, finies >= lecons.length
              ? [el("a", { href: "attestation.html?p=" + encodeURIComponent(f.slug), texte: "Télécharger mon attestation de fin de formation", style: NOIR + "padding:10px 16px" })]
              : ["Attestation de fin de formation : " + finies + " leçon" + (finies > 1 ? "s" : "") + " sur " + lecons.length + "."]));
          }
          var suivante = lecons.slice(rang + 1).filter(function (x) { return x.ouverte; })[0];
          if (suivante) lecteur.appendChild(el("div", { style: "margin-top:22px;text-align:right" }, [el("button", { type: "button", texte: "Leçon suivante →", style: CLAIR + "padding:11px 18px", onclick: function () { ouvrir(suivante.id, true); } })]));
          if (defiler && window.matchMedia("(max-width:900px)").matches) lecteur.scrollIntoView({ behavior: "smooth", block: "start" });
        }).catch(function (e) { vider(lecteur); message(lecteur, e.message, true); });
      }
      var h = location.hash.slice(1);
      var depart = (/^[a-z0-9]{15}$/.test(h) && boutons[h] && !boutons[h].disabled) ? h
        : ((lecons.filter(function (l) { return l.ouverte && !l.faite; })[0] || lecons.filter(function (l) { return l.ouverte; })[0] || {}).id);
      if (depart) ouvrir(depart, false);
    }).catch(function (e) { if (e.statut === 401) quitter(); else { vider(zone); message(zone, e.message, true); } });
  }

  // ---------- avis par le lien privé du mail de demande ----------
  function pageAvis(zone) {
    var t = new URLSearchParams(location.search).get("t") || "";
    if (!/^[A-Za-z0-9]{40}$/.test(t)) { vider(zone); message(zone, "Ce lien n'est pas valable. Tu peux donner ton avis depuis ton espace.", true); return; }
    api("GET", "/api/ml/avis-lien/" + t).then(function (r) {
      vider(zone);
      var note = 0;
      var etoiles = el("div", { "class": "ml-etoiles", role: "radiogroup", "aria-label": "Note sur 5", style: "justify-content:center" });
      function peindre() { Array.prototype.forEach.call(etoiles.children, function (b, i) { b.classList.toggle("on", i < note); b.setAttribute("aria-checked", i + 1 === note ? "true" : "false"); }); }
      for (var i = 1; i <= 5; i++) (function (n) { etoiles.appendChild(el("button", { type: "button", role: "radio", "aria-label": n + " sur 5", texte: "★", style: "font-size:36px", onclick: function () { note = n; peindre(); } })); })(i);
      var texte = el("textarea", { placeholder: "Ce qui t'a servi, ce qui t'a manqué", maxlength: "2000" });
      var prenom = el("input", { placeholder: "Ton prénom (affiché avec l'avis)", maxlength: "40" });
      var form = el("form", { "class": "ml-form" }, [
        el("p", { texte: r.nom, style: "margin:0;font-weight:800;letter-spacing:.06em;text-align:center" }),
        etoiles, el("label", {}, ["Ton avis", texte]), el("label", {}, ["Prénom", prenom]),
        el("p", { texte: "Lu par Ibn Jawad avant d'être publié sur la page de " + r.nom + ".", style: "margin:0;font-size:13px;color:#777" }),
        el("button", { type: "submit", texte: "Envoyer mon avis", style: NOIR + "width:100%" }),
      ]);
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!note) { message(form, "Choisis une note de 1 à 5.", true); return; }
        api("POST", "/api/ml/avis", { jeton: t, note: note, texte: texte.value, prenom: prenom.value })
          .then(function () { vider(zone).appendChild(el("p", { texte: "Merci. Ton avis est bien reçu. Qu'Allah te récompense.", style: "margin:28px 0 0;font-weight:700;font-size:18px" })); })
          .catch(function (err) { message(form, err.statut === 429 ? "Trop d'envois. Réessaie dans quelques minutes." : err.message, true); });
      });
      zone.appendChild(form);
    }).catch(function (e) { vider(zone); message(zone, e.message, true); });
  }

  // ---------- rétractation en ligne, en deux étapes ----------
  function pageRetractation(zone) {
    var s = session();
    var champs = {
      nom: el("input", { autocomplete: "name", required: "", maxlength: "120" }),
      email: el("input", { type: "email", autocomplete: "email", required: "", maxlength: "254" }),
      reference: el("input", { maxlength: "120", placeholder: "Si tu l'as : dans le mail de confirmation ou le reçu" }),
      produit: el("input", { required: "", maxlength: "160", placeholder: "Par exemple : OUSSOUL" }),
      nature: el("select", { required: "" }, [["", "Choisir"], ["retractation", "Rétractation légale (14 jours)"], ["garantie", "Garantie Satisfaction Assurée"], ["resiliation", "Résiliation ou arrêt"], ["autre", "Autre demande"]].map(function (o) { return el("option", { value: o[0], texte: o[1] }); })),
      precisions: el("textarea", { maxlength: "4000", placeholder: "Facultatif" }),
    };
    var piege = el("input", { type: "text", name: "site", tabindex: "-1", autocomplete: "off", "aria-hidden": "true", style: "position:absolute;left:-9999px;width:1px;height:1px" });
    if (s) api("GET", "/api/ml/moi").then(function (m) { if (!champs.email.value) champs.email.value = m.email; if (!champs.nom.value && m.nom) champs.nom.value = m.nom; }).catch(function () {});
    function donnees(etape) { var d = { etape: etape, site: piege.value }; Object.keys(champs).forEach(function (k) { d[k] = champs[k].value; }); return d; }
    var etape1 = el("form", { "class": "ml-form", novalidate: "" }, [
      el("p", { texte: "Étape 1 sur 2", style: "margin:0;font:700 12px Inter,sans-serif;letter-spacing:.14em;color:#BFA35A;text-align:center" }),
      el("label", {}, ["Nom complet", champs.nom]),
      el("label", {}, ["Adresse e-mail utilisée pour la commande", champs.email]),
      el("label", {}, ["Référence de commande", champs.reference]),
      el("label", {}, ["Produit concerné", champs.produit]),
      el("label", {}, ["Nature de la demande", champs.nature]),
      el("label", {}, ["Précisions", champs.precisions]),
      piege,
      el("p", { texte: "Ces informations servent seulement à retrouver ta commande, traiter ta demande, t'envoyer l'accusé de réception et en garder la preuve.", style: "margin:0;font-size:13px;color:#777" }),
      el("button", { type: "submit", texte: "Vérifier ma demande", style: NOIR + "width:100%" }),
    ]);
    etape1.addEventListener("submit", function (e) {
      e.preventDefault();
      api("POST", "/api/ml/retractation", donnees("verifier")).then(function (r) {
        var dl = el("dl", { "class": "ml-recap" });
        [["Nom", r.recap.nom], ["E-mail", r.recap.email], ["Référence", r.recap.reference], ["Produit", r.recap.produit], ["Demande", r.recap.nature], ["Précisions", r.recap.precisions]]
          .forEach(function (x) { dl.appendChild(el("dt", { texte: x[0] })); dl.appendChild(el("dd", { texte: x[1] })); });
        var confirmer = el("button", { type: "button", texte: "Confirmer ma rétractation", style: NOIR + "width:100%" });
        var etape2 = el("div", { "class": "ml-form" }, [
          el("p", { texte: "Étape 2 sur 2 · vérifie avant d'envoyer", style: "margin:0;font:700 12px Inter,sans-serif;letter-spacing:.14em;color:#BFA35A;text-align:center" }),
          dl, confirmer,
          el("button", { type: "button", texte: "Modifier", style: CLAIR + "width:100%", onclick: function () { vider(zone).appendChild(etape1); } }),
        ]);
        confirmer.addEventListener("click", function () {
          confirmer.disabled = true; confirmer.textContent = "Envoi…";
          api("POST", "/api/ml/retractation", donnees("envoyer")).then(function (x) {
            vider(zone).appendChild(el("div", { "class": "ml-form" }, [
              el("p", { texte: "Ta demande est bien enregistrée.", style: "margin:0;font-weight:800;font-size:18px;text-align:center" }),
              el("p", { texte: "Numéro : " + x.numero, style: "margin:0;text-align:center" }),
              el("p", { texte: x.accuse ? "L'accusé de réception vient de partir sur " + champs.email.value + "." : "L'accusé de réception part sur " + champs.email.value + " dès que possible. Garde ce numéro.", style: "margin:0;color:#555;text-align:center" }),
            ]));
          }).catch(function (err) { confirmer.disabled = false; confirmer.textContent = "Confirmer ma rétractation"; message(etape2, err.statut === 429 ? "Trop de demandes. Réessaie dans quelques minutes." : err.message, true); });
        });
        vider(zone).appendChild(etape2);
        zone.scrollIntoView({ behavior: "smooth", block: "start" });
      }).catch(function (err) { message(etape1, err.message, true); });
    });
    vider(zone).appendChild(etape1);
  }

  // ---------- merci ----------
  function listeAttente(p) {
    var f = fond(), fermer = function () { f.remove(); };
    var mail = el("input", { type: "email", placeholder: "Ton adresse e-mail", autocomplete: "email", style: "width:100%;box-sizing:border-box;padding:14px;border:1px solid #DADADA;border-radius:10px;font:15px Inter,sans-serif;margin:0 0 12px" });
    var piege = el("input", { type: "text", name: "site", tabindex: "-1", autocomplete: "off", style: "position:absolute;left:-9999px" });
    var msg = el("p", { style: "margin:0 0 12px;font-size:14px;color:#B3261E" });
    var ok = el("button", { type: "button", "class": "ml-btn-noir", texte: "Me prévenir à l'ouverture" });
    var boite = el("div", { style: BOITE }, [el("p", { texte: p.nom, style: "margin:0 0 6px;font-weight:800" }),
      el("p", { texte: "Pas encore ouvert. Laisse ton e-mail : tu seras prévenu en premier.", style: "margin:0 0 16px;color:#555" }), mail, piege, msg, ok]);
    ok.addEventListener("click", function () {
      msg.textContent = ""; ok.disabled = true;
      api("POST", "/api/ml/attente", { produit: p.slug, email: mail.value.trim(), site: piege.value || undefined })
        .then(function () { vider(boite).appendChild(el("p", { texte: "C'est noté. Tu seras prévenu en premier, in shâ Allah.", style: "margin:0;font-weight:700" })); setTimeout(fermer, 2500); })
        .catch(function (e) { ok.disabled = false; msg.textContent = e.message; });
    });
    f.appendChild(boite); f.addEventListener("click", function (e) { if (e.target === f) fermer(); }); document.body.appendChild(f); mail.focus();
  }

  // ---------- page « Passer commande » (seul endroit des upsells, comme chez Antoine) ----------
  function pageCommande(zone) {
    // Page sobre, comme une page de commande : pas d'en-tête de rubrique au-dessus du formulaire.
    var rub = zone.parentNode && zone.parentNode.querySelector(".entete-rubrique"); if (rub) rub.style.display = "none";
    var q = new URLSearchParams(location.search);
    var unSeul = q.get("produit") && /^[a-z0-9-]{1,60}$/.test(q.get("produit")) ? q.get("produit") : "";
    var clePrivee = unSeul && /^[A-Za-z0-9]{20,64}$/.test(q.get("cle") || "") ? q.get("cle") : "";
    var slugs = unSeul ? [unSeul] : panier();
    if (!slugs.length) { vider(zone).appendChild(el("div", { "class": "ml-commande" }, [el("p", { texte: "Ton panier est vide." }), el("a", { "class": "ml-btn-noir", href: "catalogue.html", texte: "Voir le catalogue" })])); return; }
    if (unSeul) appliquerTheme(unSeul, false);
    var chargeItems = unSeul
      ? api("GET", "/api/ml/produit/" + encodeURIComponent(unSeul) + (clePrivee ? "?cle=" + clePrivee : "")).then(function (p) { return { items: [p], upsells: p.upsells || [], seul: p }; })
      : lireCatalogue().then(function (c) {
          var items = slugs.map(function (s) { return (c.produits || []).filter(function (p) { return p.slug === s && p.panier; })[0]; }).filter(Boolean);
          return api("GET", "/api/ml/upsells?produits=" + encodeURIComponent(items.map(function (p) { return p.slug; }).join(","))).catch(function () { return { upsells: [] }; })
            .then(function (u) { return { items: items, upsells: u.upsells || [], seul: null }; });
        });
    Promise.all([chargeItems, lireThemes(), session() ? api("GET", "/api/ml/moi").catch(function () { return null; }) : Promise.resolve(null)]).then(function (r) {
      var d = r[0], th = r[1] || {}, moi = r[2], p1 = d.seul;
      if (!d.items.length) { location.href = "catalogue.html"; return; }
      var mode = "une_fois", codeOk = "", prixCode = null, choisis = [], premiere = 0;
      function vignette(slug) { var v = th[slug] && th[slug].visuel; return v && /^img\/[a-z0-9._-]+$/i.test(v) ? el("img", { src: v, alt: "" }) : el("span", { "class": "ml-ligne-vide" }); }
      function prixLigne(p) { return p1 && prixCode !== null ? prixCode : (p1 && mode === "trois_fois" ? p.prix_3x * p.nb_echeances : p.prix); }
      var lignes = el("ul", { "class": "ml-cmd-lignes", "aria-label": "Produits commandés" });
      var totalZone = el("div", { "class": "ml-total" });
      var note = el("p", { "class": "ml-cmd-note" });
      var numerique = d.items.some(function (p) { return p.type === "formation" || p.type === "guide"; });
      var renon = caseRenonciation();
      var erreur = el("p", { "class": "ml-cmd-erreur", role: "alert" });
      function dessiner() {
        vider(lignes);
        var total = 0, normal = 0;
        d.items.forEach(function (p) {
          var px = prixLigne(p); total += px; normal += Math.max(p.catalogue || p.prix, px);
          lignes.appendChild(el("li", { "class": "ml-ligne" }, [vignette(p.slug), el("div", {}, [el("strong", { texte: p.nom }),
            codeOk && p1 ? el("small", { texte: "Code " + codeOk + " appliqué" }) : null]),
            el("span", { "class": "ml-cmd-prix" }, [libellePrix(px, (p.catalogue || p.prix) > px ? (p.catalogue || p.prix) : 0)])]));
        });
        choisis.forEach(function (u) {
          total += u.prix; normal += u.catalogue;
          lignes.appendChild(el("li", { "class": "ml-ligne" }, [vignette(u.slug), el("div", {}, [el("strong", { texte: u.nom }), el("small", { texte: "Ajouté à ta commande" })]),
            el("span", { "class": "ml-cmd-prix" }, [libellePrix(u.prix, u.catalogue)])]));
        });
        vider(totalZone).appendChild(el("span", { texte: "Total" }));
        totalZone.appendChild(el("strong", {}, [libellePrix(total, normal > total ? normal : 0)]));
        note.textContent = p1 && mode === "trois_fois" ? (premiere && codeOk ? "Soit " + euros(premiere) + " le premier mois, puis " + (p1.nb_echeances - 1) + " × " + euros(p1.prix_3x) + ", sans frais." : "Soit " + p1.nb_echeances + " × " + euros(prixCode !== null ? Math.round(prixCode / p1.nb_echeances) : p1.prix_3x) + ", un paiement par mois, sans frais.") : (p1 && p1.campagne && p1.reference ? "Prix le plus bas des 30 jours avant l'offre : " + euros(p1.reference) : "");
        note.hidden = !note.textContent;
        var num = numerique || choisis.some(function (u) { return u.type === "formation" || u.type === "guide"; });
        renon.zone.style.display = num ? "" : "none";
        if (zoneUps) zoneUps.hidden = mode === "trois_fois";
      }
      // mode de paiement (un seul produit, si le 3 fois existe)
      var zoneMode = null;
      if (p1 && p1.prix_3x) {
        zoneMode = el("fieldset", { "class": "ml-cmd-mode" }, [el("legend", { texte: "Paiement" })]);
        [["une_fois", "En une fois"], ["trois_fois", "En " + p1.nb_echeances + " fois sans frais"]].forEach(function (m) {
          var i = el("input", { type: "radio", name: "ml-mode", value: m[0] }); if (m[0] === mode) i.checked = true;
          i.addEventListener("change", function () { mode = m[0]; if (mode === "trois_fois") { choisis = []; Array.prototype.forEach.call(zone.querySelectorAll(".ml-upsell input"), function (c) { c.checked = false; c.closest(".ml-upsell").classList.remove("on"); }); } if (codeOk) appliquerCode(); else dessiner(); });
          zoneMode.appendChild(el("label", {}, [i, m[1]]));
        });
      }
      // code promo (un seul produit)
      var zoneCode = null, champCode, msgCode;
      function appliquerCode() {
        api("GET", "/api/ml/code?produit=" + encodeURIComponent(p1.slug) + "&code=" + encodeURIComponent(champCode.value.trim()) + (clePrivee ? "&cle=" + clePrivee : ""))
          .then(function (r) { codeOk = r.code; premiere = r.premiere || 0; prixCode = mode === "trois_fois" ? (r.premiere ? r.premiere + r.trois_fois * (p1.nb_echeances - 1) : r.trois_fois * p1.nb_echeances) : r.une_fois; msgCode.className = "ml-cmd-ok"; msgCode.textContent = "Code " + r.code + " appliqué."; dessiner(); })
          .catch(function (e) { codeOk = ""; prixCode = null; msgCode.className = "ml-cmd-erreur"; msgCode.textContent = e.message; dessiner(); });
      }
      if (p1 && p1.codes) {
        champCode = el("input", { placeholder: "Code promo", autocomplete: "off", "aria-label": "Code promo" });
        msgCode = el("p", {});
        zoneCode = el("div", { "class": "ml-cmd-code" }, [el("div", {}, [champCode, el("button", { type: "button", texte: "Appliquer", onclick: appliquerCode })]), msgCode]);
      }
      // email
      var champMail = el("input", { id: "ml-cmd-mail", type: "email", autocomplete: "email", inputmode: "email", autocapitalize: "none", spellcheck: "false" });
      var zoneMail = el("div", { "class": "ml-cmd-mail" }, [el("label", { "for": "ml-cmd-mail", texte: "Ton adresse e-mail" }), champMail]);
      if (moi && moi.email) {
        champMail.value = moi.email; champMail.readOnly = true;
        zoneMail.appendChild(el("p", {}, ["Ton espace membre est ouvert avec cet e-mail. ",
          el("button", { type: "button", "class": "ml-lien", texte: "Ce n'est pas toi ?", onclick: function () { try { localStorage.removeItem("ml_session"); } catch (_) {} location.reload(); } })]));
      } else zoneMail.appendChild(el("p", { texte: "Si tu as déjà un espace membre, entre l'e-mail associé : tes accès s'y ajoutent." }));
      // cadeau (réglage « Offrir un produit »)
      var zoneCadeau = null, estCadeau = null, cMail, cPrenom, cMsg;
      if (p1 && p1.cadeaux) {
        estCadeau = el("input", { type: "checkbox" });
        cMail = el("input", { type: "email", placeholder: "Son adresse e-mail", autocomplete: "off" });
        cPrenom = el("input", { placeholder: "Son prénom (facultatif)", autocomplete: "off" });
        cMsg = el("textarea", { placeholder: "Un mot pour accompagner le cadeau (facultatif)", rows: "3", maxlength: "600", style: "width:100%;box-sizing:border-box;padding:12px;border:1px solid #DADADA;border-radius:10px;font:15px Inter,sans-serif" });
        var champs = el("div", { "class": "ml-cmd-mail", style: "display:none;gap:8px" }, [cMail, cPrenom, cMsg]);
        estCadeau.addEventListener("change", function () { champs.style.display = estCadeau.checked ? "grid" : "none"; });
        zoneCadeau = el("div", {}, [el("label", { "class": "ml-case" }, [estCadeau, el("span", { texte: "C'est un cadeau : j'offre ce produit à quelqu'un" })]), champs]);
      }
      // upsells
      var zoneUps = null;
      if (d.upsells.length) {
        zoneUps = el("section", { "class": "ml-upsells", "aria-labelledby": "ml-ups-t" }, [el("h3", { id: "ml-ups-t", texte: "Offre valable seulement maintenant" })]);
        d.upsells.forEach(function (u) {
          var pc = u.catalogue > u.prix ? Math.round((1 - u.prix / u.catalogue) * 100) : 0;
          var cb = el("input", { type: "checkbox", "aria-label": "Ajouter " + u.nom });
          var lab = el("label", { "class": "ml-upsell" }, [cb, vignette(u.slug),
            el("span", { "class": "ml-u-t" }, [pc ? el("span", { "class": "ml-badge", texte: "-" + pc + " %" }) : null, el("strong", { texte: u.nom }), u.texte ? el("span", { texte: u.texte }) : null]),
            el("span", { "class": "ml-u-p" }, [pc ? el("span", { "class": "ml-prix-barre", texte: euros(u.catalogue) }) : null, el("br"), euros(u.prix)])]);
          cb.addEventListener("change", function () { lab.classList.toggle("on", cb.checked); choisis = choisis.filter(function (x) { return x.slug !== u.slug; }); if (cb.checked) choisis.push(u); dessiner(); });
          zoneUps.appendChild(lab);
        });
        if (p1 && p1.prix_3x) zoneUps.appendChild(el("p", { "class": "ml-cmd-petit", texte: "Ces offres se paient en une fois, avec ta commande." }));
      }
      var bouton = el("button", { type: "submit", "class": "ml-btn-noir", texte: "Continuer vers le paiement" });
      var form = el("form", { "class": "ml-commande", novalidate: "novalidate" }, [
        lignes, totalZone, note, zoneMode, zoneCode, zoneMail, zoneCadeau, zoneUps, renon.zone, erreur, bouton,
        el("small", { "class": "ml-cmd-petit", texte: "Paiement sécurisé par Stripe. Tu pourras vérifier ta commande avant de payer." }),
      ]);
      form.addEventListener("submit", function (e) {
        e.preventDefault(); erreur.textContent = "";
        var mail = champMail.value.trim();
        if (!moi && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { erreur.textContent = "Indique ton e-mail pour continuer."; champMail.focus(); return; }
        if (renon.zone.style.display !== "none" && !renon.input.checked) { renon.zone.style.color = "#B3261E"; renon.input.focus(); return; }
        bouton.disabled = true; bouton.textContent = "Chargement de la page de paiement…";
        var corps = { mode: mode, ref: refAffilie() || undefined, source: sourceVisite(), renonciation: true, email: moi ? undefined : mail,
          upsells: mode === "une_fois" && choisis.length ? choisis.map(function (u) { return u.slug; }) : undefined };
        if (estCadeau && estCadeau.checked) {
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cMail.value.trim())) { erreur.textContent = "Indique l'adresse de la personne à qui tu offres."; cMail.focus(); bouton.disabled = false; bouton.textContent = "Continuer vers le paiement"; return; }
          corps.cadeau = { email: cMail.value.trim(), prenom: cPrenom.value.trim(), message: cMsg.value.trim() };
        }
        if (p1) { corps.produit = p1.slug; corps.code = codeOk || undefined; corps.cle = clePrivee || undefined; } else corps.produits = d.items.map(function (p) { return p.slug; });
        api("POST", "/api/ml/paiement", corps).then(function (r) {
          if (r.url && /^https:\/\/checkout\.stripe\.com\//.test(r.url)) location.href = r.url; else throw new Error("Lien de paiement inattendu.");
        }).catch(function (e2) { bouton.disabled = false; bouton.textContent = "Continuer vers le paiement"; erreur.textContent = e2.message; });
      });
      window.addEventListener("pageshow", function (e) { if (e.persisted) { bouton.disabled = false; bouton.textContent = "Continuer vers le paiement"; } });
      dessiner();
      vider(zone).appendChild(form);
    }).catch(function (e) { vider(zone).appendChild(el("div", { "class": "ml-commande" }, [el("p", { texte: e.message }), el("a", { "class": "ml-btn-noir", href: "catalogue.html", texte: "Retour au catalogue" })])); });
  }

  // Désinscription des mails privés, en un clic depuis le lien du mail.
  function pageDesinscription(zone) {
    var rub = zone.parentNode && zone.parentNode.querySelector(".entete-rubrique"); if (rub) rub.style.display = "none";
    var j = new URLSearchParams(location.search).get("j") || "";
    if (!/^[A-Za-z0-9]{32,64}$/.test(j)) { vider(zone); message(zone, "Ce lien de désinscription n'est pas valable.", true); return; }
    api("POST", "/api/ml/desinscription", { jeton: j }).then(function () {
      vider(zone).appendChild(el("div", { "class": "ml-commande" }, [el("p", { texte: "C'est fait. Tu ne recevras plus les mails privés de Muslim Life." }),
        el("p", { texte: "Tu peux te réinscrire quand tu veux depuis la page Newsletter." }), el("a", { "class": "ml-btn-noir", href: "newsletter.html", texte: "Page Newsletter" })]));
    }).catch(function (e) { vider(zone); message(zone, e.message, true); });
  }

  function pageMerci(zone) {
    var c = new URLSearchParams(location.search).get("c") || "";
    if (!/^([a-z0-9]{15}|pan[a-z0-9]{17})$/.test(c)) return;
    if (/^pan/.test(c)) poserPanier([]);
    var essais = 0;
    (function verifier() {
      api("GET", "/api/ml/commande/" + c).then(function (r) {
        if (r.payee) {
          vider(zone);
          zone.appendChild(el("p", { texte: "Ton accès à " + r.produit + " est ouvert. Un mail de confirmation part sur ton adresse." }));
          zone.appendChild(el("a", { href: "connexion.html", texte: "Entrer dans mon espace", style: NOIR }));
          if (r.apres && r.apres.length) {
            zone.appendChild(el("div", { style: "margin:36px auto 0;max-width:560px;text-align:left" }, [
              el("p", { texte: r.apres_titre || "Pour aller plus loin", style: "margin:0 0 12px;font:800 12px Inter,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#BFA35A;text-align:center" }),
            ].concat(r.apres.map(function (u) {
              return el("a", { "class": "ml-ligne", href: "commande.html?produit=" + encodeURIComponent(u.slug), style: "text-decoration:none;margin-bottom:10px" }, [
                el("span", { "class": "ml-ligne-vide" }), el("div", {}, [el("strong", { texte: u.nom }), el("small", { texte: "Voir et commander", style: "color:#666" })]), el("span", { "class": "ml-cmd-prix", texte: euros(u.prix) })]);
            }))));
          }
        } else if (++essais < 10) setTimeout(verifier, 2000);
        else message(zone, "Ton paiement est en cours de validation. Tu recevras un mail dès que ton accès est ouvert.");
      }).catch(function () {});
    })();
  }

  document.addEventListener("DOMContentLoaded", function () {
    // Un grand titre de page ne déborde jamais de sa colonne (téléphone) : il rétrécit jusqu'à tenir.
    (function () { var t = document.querySelector("h1"); if (!t) return; var ajuster = function () { t.style.fontSize = ""; var f = parseFloat(getComputedStyle(t).fontSize), n = 0; while (t.scrollWidth > t.clientWidth + 1 && f > 24 && n++ < 40) { f -= 2; t.style.fontSize = f + "px"; } }; ajuster(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(ajuster); window.addEventListener("resize", ajuster); })();
    styles(); refAffilie(); sourceVisite(); visite(); entete(); boutonsAchat(); newsletter(); bandeauCampagne(); avisPublics(); ficheGoogle(); achatsRecents();
    var z = document.getElementById("ml-app");
    if (!z) return;
    var page = z.getAttribute("data-page");
    if (page === "connexion") pageConnexion(z);
    else if (page === "espace") pageEspace(z);
    else if (page === "formation") pageFormation(z);
    else if (page === "merci") pageMerci(z);
    else if (page === "retractation") pageRetractation(z);
    else if (page === "avis") pageAvis(z);
    else if (page === "commande") pageCommande(z);
    else if (page === "attestation") pageAttestation(z);
    else if (page === "desinscription") pageDesinscription(z);
  });
})();
