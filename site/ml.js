/* Muslim Life : achat, newsletter et espace membre (14/12/2026).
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

  // ---------- achat ----------
  function payer(slug, mode, bouton, code) {
    var texte = bouton ? bouton.textContent : "";
    if (bouton) { bouton.setAttribute("aria-busy", "true"); bouton.textContent = "Un instant…"; }
    return api("POST", "/api/ml/paiement", { produit: slug, mode: mode, ref: refAffilie() || undefined, code: code || undefined })
      .then(function (r) {
        if (r.url && /^https:\/\/checkout\.stripe\.com\//.test(r.url)) location.href = r.url;
        else throw new Error("Lien de paiement inattendu.");
      })
      .catch(function (e) {
        if (bouton) { bouton.textContent = texte; bouton.removeAttribute("aria-busy"); }
        alerte(e.message);
      });
  }
  function alerte(t) {
    var f = el("div", { role: "alertdialog", "aria-modal": "true", style: "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:20px" });
    var b = el("div", { style: "background:#fff;border-radius:16px;max-width:420px;width:100%;padding:28px;font:16px/1.6 Inter,sans-serif;color:#111;text-align:center" }, [
      el("p", { texte: t, style: "margin:0 0 20px" }),
      el("button", { type: "button", texte: "OK", style: NOIR, onclick: function () { f.remove(); } }),
    ]);
    f.appendChild(b); f.addEventListener("click", function (e) { if (e.target === f) f.remove(); });
    document.body.appendChild(f); b.querySelector("button").focus();
  }
  function choixPaiement(slug, bouton) {
    api("GET", "/api/ml/produit/" + encodeURIComponent(slug)).then(function (p) {
      if (!p.prix_3x && !p.codes) return payer(slug, "une_fois", bouton);
      var f = el("div", { role: "dialog", "aria-modal": "true", "aria-label": "Choisir le paiement", style: "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:20px" });
      var fermer = function () { f.remove(); };
      var codeOk = "";
      var b1 = el("button", { type: "button", style: NOIR + "width:100%;margin-bottom:10px", texte: "En une fois : " + euros(p.prix), onclick: function () { fermer(); payer(slug, "une_fois", bouton, codeOk); } });
      var b3 = p.prix_3x ? el("button", { type: "button", style: CLAIR + "width:100%", texte: "En 3 fois : 3 × " + euros(p.prix_3x) + ", sans frais", onclick: function () { fermer(); payer(slug, "trois_fois", bouton, codeOk); } }) : null;
      var zoneCode = null;
      if (p.codes) {
        var champ = el("input", { placeholder: "Code promo", autocomplete: "off", style: CHAMP + "padding:12px;text-transform:uppercase", "aria-label": "Code promo" });
        var msg = el("p", { style: "margin:6px 0 0;font-size:13px;color:#777;min-height:18px" });
        var appliquer = el("button", { type: "button", texte: "Appliquer", style: CLAIR + "padding:12px 16px", onclick: function () {
          api("GET", "/api/ml/code?produit=" + encodeURIComponent(slug) + "&code=" + encodeURIComponent(champ.value.trim()))
            .then(function (r) { codeOk = r.code; b1.textContent = "En une fois : " + euros(r.une_fois); if (b3 && r.trois_fois) b3.textContent = "En 3 fois : 3 × " + euros(r.trois_fois) + ", sans frais"; msg.style.color = "#2E6B3F"; msg.textContent = "Code " + r.code + " appliqué."; })
            .catch(function (e) { codeOk = ""; msg.style.color = "#B3261E"; msg.textContent = e.message; });
        } });
        zoneCode = el("div", { style: "margin:0 0 18px;text-align:left" }, [el("div", { style: "display:flex;gap:8px" }, [champ, appliquer]), msg]);
      }
      var b = el("div", { style: "background:#fff;border-radius:16px;max-width:440px;width:100%;padding:30px;font:16px/1.6 Inter,sans-serif;color:#111;text-align:center" }, [
        el("p", { texte: p.nom, style: "margin:0 0 4px;font-weight:800;letter-spacing:.04em" }),
        el("p", { texte: p.prix_3x ? "Comment veux-tu payer ?" : "Ton paiement", style: "margin:0 0 22px;color:#555" }),
        zoneCode, b1, b3,
        el("button", { type: "button", texte: "Annuler", style: "margin-top:14px;background:none;border:0;color:#777;font:14px Inter,sans-serif;cursor:pointer", onclick: fermer }),
      ]);
      f.appendChild(b); f.addEventListener("click", function (e) { if (e.target === f) fermer(); });
      document.addEventListener("keydown", function esc(e) { if (e.key === "Escape") { fermer(); document.removeEventListener("keydown", esc); } });
      document.body.appendChild(f); b.querySelector("button").focus();
    }).catch(function (e) { alerte(e.message); });
  }
  function boutonsAchat() {
    document.querySelectorAll("[data-achat]").forEach(function (a) {
      a.addEventListener("click", function (e) { e.preventDefault(); choixPaiement(a.getAttribute("data-achat"), a); });
    });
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

  // ---------- espace membre ----------
  function pageEspace(zone) {
    if (!exigerSession()) return;
    api("GET", "/api/ml/moi").then(function (m) {
      vider(zone);
      zone.appendChild(el("p", { texte: "Connecté avec " + m.email, style: "margin:22px 0 24px;color:#555" }));
      if (m.admin) zone.appendChild(el("p", { style: "margin:0 0 24px" }, [el("a", { href: "admin.html", texte: "Ouvrir le back-office", style: NOIR })]));
      if (!m.produits.length) {
        zone.appendChild(el("p", { texte: "Aucun produit sur ce compte pour le moment. Si tu as acheté avec une autre adresse, déconnecte-toi et entre avec celle-là." }));
        zone.appendChild(el("a", { href: "catalogue.html", texte: "Voir le catalogue", style: NOIR }));
      }
      var grille = el("div", { style: "display:grid;gap:14px" });
      m.produits.forEach(function (p) {
        var lien = p.type === "rendez-vous"
          ? (p.reservation && /^https:\/\//.test(p.reservation) ? el("a", { href: p.reservation, target: "_blank", rel: "noopener noreferrer", texte: "Réserver mon appel", style: NOIR }) : el("span", { texte: "Ibn Jawad te contacte pour fixer l'appel.", style: "color:#555" }))
          : el("a", { href: "formation.html?p=" + encodeURIComponent(p.slug), texte: "Ouvrir", style: NOIR });
        grille.appendChild(el("div", { style: "display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;padding:22px;border:1px solid #E6E6E6;border-radius:14px;background:#fff" }, [
          el("div", {}, [
            el("p", { texte: p.nom, style: "margin:0;font-weight:800;letter-spacing:.04em" }),
            el("p", { texte: p.fin ? "Accès jusqu'au " + new Date(p.fin.replace(" ", "T")).toLocaleDateString("fr-FR") : "Accès à vie", style: "margin:4px 0 0;color:#666;font-size:14px" }),
          ]),
          lien,
        ]));
      });
      zone.appendChild(grille);
      zone.appendChild(el("button", { type: "button", texte: "Me déconnecter", style: "margin-top:28px;background:none;border:0;color:#777;text-decoration:underline;font:14px Inter,sans-serif;cursor:pointer", onclick: quitter }));
    }).catch(function (e) { if (e.statut === 401) quitter(); else message(zone, e.message, true); });
  }

  // ---------- lecteur de formation ----------
  var VIDEO_OK = /^https:\/\/(iframe\.mediadelivery\.net\/embed\/|player\.mediadelivery\.net\/embed\/|www\.youtube-nocookie\.com\/embed\/)/;
  function urlVideo(u) {
    if (!u) return "";
    var y = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/);
    if (y) return "https://www.youtube-nocookie.com/embed/" + y[1] + "?rel=0";
    return VIDEO_OK.test(u) ? u : "";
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
  function pageFormation(zone) {
    if (!exigerSession()) return;
    var slug = new URLSearchParams(location.search).get("p") || "";
    api("GET", "/api/ml/formation/" + encodeURIComponent(slug)).then(function (f) {
      vider(zone);
      var titre = document.querySelector("h1"); if (titre) titre.textContent = f.nom;
      if (!f.acces) {
        zone.appendChild(el("p", { texte: "Tu n'as pas encore accès à cette formation sur ce compte." }));
        zone.appendChild(el("a", { href: f.page || "catalogue.html", texte: "Voir la formation", style: NOIR }));
      }
      var plan = el("nav", { "aria-label": "Plan de la formation", style: "display:grid;gap:18px" });
      var lecteur = el("article", { style: "margin-top:36px" });
      var total = 0, faites = 0;
      f.sections.forEach(function (s) {
        var liste = el("ol", { style: "list-style:none;margin:8px 0 0;padding:0;display:grid;gap:6px" });
        s.lecons.forEach(function (l) {
          total++; if (l.faite) faites++;
          liste.appendChild(el("li", {}, [l.ouverte
            ? el("a", { href: "#" + l.id, texte: l.titre + (l.faite ? "  · terminée" : ""), style: "display:block;padding:12px 14px;border:1px solid #E6E6E6;border-radius:10px;color:#111;text-decoration:none;background:#fff", onclick: function (e) { e.preventDefault(); history.replaceState(null, "", "#" + l.id); ouvrir(l.id); } })
            : el("span", { texte: l.titre + "  · réservée aux inscrits", style: "display:block;padding:12px 14px;border:1px dashed #DDD;border-radius:10px;color:#999" })]));
        });
        plan.appendChild(el("section", {}, [el("h2", { texte: s.titre, style: "margin:0;font-size:18px" }), liste]));
      });
      if (!total) plan.appendChild(el("p", { texte: "Les leçons arrivent ici très bientôt.", style: "color:#555" }));
      else zone.appendChild(el("p", { texte: faites + " leçon" + (faites > 1 ? "s" : "") + " terminée" + (faites > 1 ? "s" : "") + " sur " + total, style: "margin:22px 0 18px;color:#555" }));
      zone.appendChild(plan); zone.appendChild(lecteur);
      function ouvrir(id) {
        vider(lecteur).appendChild(el("p", { texte: "Chargement…", style: "color:#777" }));
        api("GET", "/api/ml/lecon/" + encodeURIComponent(id)).then(function (l) {
          vider(lecteur);
          lecteur.appendChild(el("h2", { texte: l.titre, style: "margin:0 0 16px" }));
          var v = urlVideo(l.video);
          if (v) lecteur.appendChild(el("div", { style: "position:relative;padding-top:56.25%;border-radius:14px;overflow:hidden;background:#000" }, [
            el("iframe", { src: v, title: l.titre, allow: "encrypted-media; picture-in-picture; fullscreen", allowfullscreen: "", referrerpolicy: "strict-origin-when-cross-origin", style: "position:absolute;inset:0;width:100%;height:100%;border:0" })]));
          if (l.contenu) { var c = nettoyer(l.contenu); c.style.cssText = "margin-top:20px;line-height:1.7"; lecteur.appendChild(c); }
          if (l.fichiers.length) {
            var fl = el("ul", { style: "margin:20px 0 0;padding-left:18px" });
            l.fichiers.forEach(function (x) { if (/^\/api\/files\//.test(x.url)) fl.appendChild(el("li", {}, [el("a", { href: x.url, texte: x.nom, download: "" })])); });
            lecteur.appendChild(fl);
          }
          var fait = !!l.faite;
          var b = el("button", { type: "button", style: (fait ? CLAIR : NOIR) + "margin-top:24px", texte: fait ? "Marquer comme non terminée" : "J'ai terminé cette leçon", onclick: function () {
            api("POST", "/api/ml/progression", { lecon: l.id, faite: !fait }).then(function () { pageFormation(zone); setTimeout(function () { ouvrir(l.id); }, 300); });
          } });
          lecteur.appendChild(b);
          lecteur.scrollIntoView({ behavior: "smooth", block: "start" });
        }).catch(function (e) { vider(lecteur); message(lecteur, e.message, true); });
      }
      var h = location.hash.slice(1); if (h && /^[a-z0-9]{15}$/.test(h)) ouvrir(h);
    }).catch(function (e) { if (e.statut === 401) quitter(); else { vider(zone); message(zone, e.message, true); } });
  }

  // ---------- merci ----------
  function pageMerci(zone) {
    var c = new URLSearchParams(location.search).get("c") || "";
    if (!/^[a-z0-9]{15}$/.test(c)) return;
    var essais = 0;
    (function verifier() {
      api("GET", "/api/ml/commande/" + c).then(function (r) {
        if (r.payee) {
          vider(zone);
          zone.appendChild(el("p", { texte: "Ton accès à " + r.produit + " est ouvert. Un mail de confirmation part sur ton adresse." }));
          zone.appendChild(el("a", { href: "connexion.html", texte: "Entrer dans mon espace", style: NOIR }));
        } else if (++essais < 10) setTimeout(verifier, 2000);
        else message(zone, "Ton paiement est en cours de validation. Tu recevras un mail dès que ton accès est ouvert.");
      }).catch(function () {});
    })();
  }

  document.addEventListener("DOMContentLoaded", function () {
    refAffilie(); visite(); entete(); boutonsAchat(); newsletter();
    var z = document.getElementById("ml-app");
    if (!z) return;
    var page = z.getAttribute("data-page");
    if (page === "connexion") pageConnexion(z);
    else if (page === "espace") pageEspace(z);
    else if (page === "formation") pageFormation(z);
    else if (page === "merci") pageMerci(z);
  });
})();
