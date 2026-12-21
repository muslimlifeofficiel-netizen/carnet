/* Back-office Muslim Life (14/12/2026). Modèle : l'admin de Podia ; style : l'app MLCORP.
   Tout passe par l'API du site : routes /api/ml/admin/* et collections réservées aux admins.
   Aucune donnée n'est insérée comme HTML (textContent partout). */
(function () {
  "use strict";
  var CLE = "ml_admin_session"; // session à part de celle du site (18/12/2026)
  // Adresse du site public (le back-office vit à part, sur /admin, depuis le 18/12/2026).
  var SITE = location.origin;
  var racine = document.getElementById("racine");
  var cacheProduits = null;

  // ---------------- outils ----------------
  function session() { try { var s = JSON.parse(localStorage.getItem(CLE) || "null"); if (s && s.jeton && s.exp > Date.now()) return s; } catch (_) {} return null; }
  function poserSession(j) { var exp = Date.now() + 13 * 86400000; try { var p = JSON.parse(atob(j.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); if (p.exp) exp = p.exp * 1000; } catch (_) {} try { localStorage.setItem(CLE, JSON.stringify({ jeton: j, exp: exp })); } catch (_) {} }
  function api(m, chemin, corps, brut) {
    var h = {}; var s = session(); if (s) h.authorization = s.jeton;
    var opt = { method: m, headers: h, cache: "no-store" };
    if (corps instanceof FormData) opt.body = corps;
    else if (corps !== undefined) { h["content-type"] = "application/json"; opt.body = JSON.stringify(corps); }
    return fetch(chemin, opt).then(function (r) {
      if (brut && r.ok) return r;
      return r.text().then(function (t) {
        var j = {}; try { j = t ? JSON.parse(t) : {}; } catch (_) {}
        if (!r.ok) {
          var msg = j.erreur || j.message || ("Erreur " + r.status);
          if (j.data && typeof j.data === "object") { var k = Object.keys(j.data)[0]; if (k && j.data[k].message) msg = k + " : " + j.data[k].message; }
          var e = new Error(msg); e.statut = r.status; throw e;
        }
        return j;
      });
    });
  }
  function liste(col, opts) {
    opts = opts || {};
    var q = "?perPage=" + (opts.par || 500) + "&page=" + (opts.page || 1);
    if (opts.tri) q += "&sort=" + encodeURIComponent(opts.tri);
    if (opts.filtre) q += "&filter=" + encodeURIComponent(opts.filtre);
    if (opts.expand) q += "&expand=" + encodeURIComponent(opts.expand);
    return api("GET", "/api/collections/" + col + "/records" + q);
  }
  function h(tag, attrs, enfants) {
    var n = document.createElement(tag);
    for (var k in (attrs || {})) {
      var v = attrs[k]; if (v === null || v === undefined || v === false) continue;
      if (k === "texte") n.textContent = v;
      else if (k === "classe") n.className = v;
      else if (k === "style") n.style.cssText = v;
      else if (k.indexOf("on") === 0) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    }
    (enfants || []).forEach(function (c) { if (c === null || c === undefined || c === false) return; n.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c); });
    return n;
  }
  function vider(n) { while (n.firstChild) n.removeChild(n.firstChild); return n; }
  function eur(c) { c = c || 0; return (c / 100).toLocaleString("fr-FR", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 }) + " €"; }
  function dateCourte(s) { if (!s) return "—"; var d = new Date(String(s).replace(" ", "T")); return isNaN(d) ? "—" : d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" }); }
  function dateHeure(s) { if (!s) return ""; var d = new Date(String(s).replace(" ", "T")); return isNaN(d) ? "" : d.toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); }
  function versInputDate(s) { return s ? String(s).slice(0, 10) : ""; }
  function depuisInputDate(v) { return v ? v + " 00:00:00.000Z" : ""; }
  function toast(t, err) { var n = h("div", { classe: "toast" + (err ? " err" : ""), texte: t, role: "status" }); document.body.appendChild(n); setTimeout(function () { n.remove(); }, err ? 5000 : 2600); }
  function erreur(e) { toast(e.message || String(e), true); }
  function pastilleStatut(s) {
    var m = { payee: ["Payée", "vert"], en_attente: ["En attente", ""], echouee: ["Échouée", "rouge"], remboursee: ["Remboursée", "rouge"], annulee: ["Annulée", ""],
      publie: ["Publié", "vert"], brouillon: ["Brouillon", ""], ferme: ["Fermé", "rouge"] }[s] || [s || "—", ""];
    return h("span", { classe: "pastille " + m[1], texte: m[0] });
  }
  function produits() { if (cacheProduits) return Promise.resolve(cacheProduits); return liste("produits", { tri: "ordre,nom" }).then(function (r) { cacheProduits = r.items; return cacheProduits; }); }
  function nomProduit(id) { var p = (cacheProduits || []).filter(function (x) { return x.id === id; })[0]; return p ? p.nom : "?"; }

  // ---------------- fenêtres ----------------
  function fenetre(titre, contenu, large) {
    var v = h("div", { classe: "voile", role: "dialog", "aria-modal": "true", "aria-label": titre });
    var f = h("div", { classe: "fenetre" + (large ? " large" : "") }, [h("h2", { texte: titre }), contenu]);
    v.appendChild(f);
    var fermer = function () { v.remove(); document.removeEventListener("keydown", esc); };
    function esc(e) { if (e.key === "Escape") fermer(); }
    v.addEventListener("mousedown", function (e) { if (e.target === v) fermer(); });
    document.addEventListener("keydown", esc);
    document.body.appendChild(v);
    var premier = f.querySelector("input,select,textarea,button"); if (premier) premier.focus();
    return fermer;
  }
  function confirmer(texte, bouton) {
    return new Promise(function (ok) {
      var fermer;
      var c = h("div", {}, [h("p", { texte: texte, style: "margin:0" }), h("div", { classe: "pied" }, [
        h("button", { classe: "btn clair", type: "button", texte: "Annuler", onclick: function () { fermer(); ok(false); } }),
        h("button", { classe: "btn danger", type: "button", texte: bouton || "Supprimer", onclick: function () { fermer(); ok(true); } }),
      ])]);
      fermer = fenetre("Confirmer", c);
    });
  }
  // Formulaire générique : champs [{cle, lib, type, options, aide, plein, euros}]
  function formulaire(titre, champs, valeurs, enregistrer, large) {
    valeurs = valeurs || {};
    var refs = {};
    var grille = h("div", { classe: "formulaire" });
    champs.forEach(function (c) {
      var v = valeurs[c.cle];
      var input;
      if (c.type === "case") {
        input = h("input", { type: "checkbox" }); input.checked = !!v;
        grille.appendChild(h("label", { classe: "case" + (c.plein ? " plein" : "") }, [input, h("span", { texte: c.lib }), c.aide ? h("span", { classe: "aide", texte: c.aide }) : null]));
      } else {
        if (c.type === "select") {
          input = h("select", { classe: "champ" }, c.options.map(function (o) { var op = h("option", { value: o[0], texte: o[1] }); if (String(v) === String(o[0])) op.selected = true; return op; }));
        } else if (c.type === "multi") {
          input = h("select", { classe: "champ", multiple: true, size: Math.min(6, c.options.length || 1) }, c.options.map(function (o) { var op = h("option", { value: o[0], texte: o[1] }); if ((v || []).indexOf(o[0]) >= 0) op.selected = true; return op; }));
        } else if (c.type === "texte") {
          input = h("textarea", { classe: "champ", rows: c.lignes || 4, style: c.mono ? "" : "font-family:Archivo,sans-serif;font-size:14px" }); input.value = v || "";
        } else {
          input = h("input", { classe: "champ", type: c.type === "nombre" || c.euros ? "number" : (c.type === "heure" ? "datetime-local" : (c.type || "text")), step: c.euros ? "0.01" : (c.type === "nombre" ? "any" : null), placeholder: c.ph || null });
          input.value = c.euros ? (v ? (v / 100).toFixed(2) : "") : (c.type === "date" ? versInputDate(v) : c.type === "heure" ? (v ? (function () { var d = new Date(String(v).replace(" ", "T")); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); })() : "") : (v === undefined || v === null ? "" : v));
        }
        grille.appendChild(h("label", { classe: c.plein ? "plein" : "" }, [h("span", { texte: c.lib }), input, c.aide ? h("span", { classe: "aide", texte: c.aide }) : null]));
      }
      refs[c.cle] = { c: c, input: input };
    });
    var fermer;
    var btn = h("button", { classe: "btn", type: "submit", texte: "Enregistrer" });
    var form = h("form", {}, [grille, h("div", { classe: "pied" }, [h("button", { classe: "btn clair", type: "button", texte: "Annuler", onclick: function () { fermer(); } }), btn])]);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var out = {};
      Object.keys(refs).forEach(function (k) {
        var r = refs[k], c = r.c, i = r.input;
        if (c.type === "case") out[k] = i.checked;
        else if (c.type === "multi") out[k] = Array.prototype.filter.call(i.options, function (o) { return o.selected; }).map(function (o) { return o.value; });
        else if (c.euros) out[k] = i.value === "" ? 0 : Math.round(parseFloat(String(i.value).replace(",", ".")) * 100);
        else if (c.type === "nombre") out[k] = i.value === "" ? 0 : parseFloat(String(i.value).replace(",", "."));
        else if (c.type === "date") out[k] = depuisInputDate(i.value);
        else if (c.type === "heure") out[k] = i.value ? new Date(i.value).toISOString().replace("T", " ") : "";
        else out[k] = i.value.trim();
      });
      btn.disabled = true;
      Promise.resolve(enregistrer(out)).then(function () { fermer(); toast("Enregistré"); }).catch(function (e) { btn.disabled = false; erreur(e); });
    });
    fermer = fenetre(titre, form, large);
  }
  function telecharger(chemin) {
    api("GET", chemin, undefined, true).then(function (r) {
      var nom = (r.headers.get("Content-Disposition") || "").match(/filename="([^"]+)"/);
      return r.blob().then(function (b) { var a = h("a", { href: URL.createObjectURL(b), download: nom ? nom[1] : "export.csv" }); document.body.appendChild(a); a.click(); a.remove(); });
    }).catch(erreur);
  }

  // ---------------- connexion ----------------
  function ecranConnexion(message) {
    vider(racine);
    var zone = h("div", { classe: "connexion" });
    var otpId = "";
    var mail = h("input", { classe: "champ", type: "email", placeholder: "Adresse de l'admin", autocomplete: "email", style: "width:100%" });
    var code = h("input", { classe: "champ", inputmode: "numeric", autocomplete: "one-time-code", maxlength: "6", placeholder: "Code à 6 chiffres", style: "width:100%;letter-spacing:.3em;text-align:center;font-size:20px" });
    var info = h("p", { classe: "sous", texte: message || "Entre ton adresse d'admin : un code part par mail." });
    var f1 = h("form", {}, [mail, h("button", { classe: "btn", type: "submit", texte: "Recevoir mon code", style: "width:100%;justify-content:center;margin-top:12px" })]);
    var f2 = h("form", {}, [code, h("button", { classe: "btn", type: "submit", texte: "Entrer", style: "width:100%;justify-content:center;margin-top:12px" })]);
    f1.addEventListener("submit", function (e) { e.preventDefault(); api("POST", "/api/collections/membres/request-otp", { email: mail.value.trim() }).then(function (r) { otpId = r.otpId; f1.replaceWith(f2); info.textContent = "Code envoyé (pense aux spams)."; code.focus(); }).catch(erreur); });
    f2.addEventListener("submit", function (e) { e.preventDefault(); api("POST", "/api/collections/membres/auth-with-otp", { otpId: otpId, password: code.value.trim() }).then(function (r) { poserSession(r.token); demarrer(); }).catch(function () { toast("Code incorrect ou expiré.", true); }); });
    zone.appendChild(h("img", { src: "/img/logo-ml-noir.png?v=2", alt: "Muslim Life", style: "height:34px;margin-bottom:18px" }));
    zone.appendChild(h("h1", { texte: "Back-office" }));
    zone.appendChild(info); zone.appendChild(f1);
    var hsh = location.hash.match(/^#otp=([a-z0-9]{15})\.(\d{6})$/);
    if (hsh) { otpId = hsh[1]; code.value = hsh[2]; f1.replaceWith(f2); f2.dispatchEvent(new Event("submit", { cancelable: true })); }
    racine.appendChild(zone);
  }

  // ---------------- squelette ----------------
  var MENU = [
    ["apercu", "Vue d'ensemble", "M3 13h8V3H3zm10 8h8V11h-8zM3 21h8v-6H3zm10-18v6h8V3z"],
    ["produits", "Produits", "M20 7l-8-4-8 4v10l8 4 8-4zM4 7l8 4 8-4M12 11v10"],
    ["audience", "Audience", "M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0zM4 21c0-4 4-6 8-6s8 2 8 6"],
    ["carnet", "Carnet de Suivi", "M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2"],
    ["emails", "E-mails", "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3 7l9 6 9-6"],
    ["ventes", "Ventes", "M3 3h2l2 12h11l2-8H6M9 20a1 1 0 1 0 0 .01M18 20a1 1 0 1 0 0 .01"],
    ["echeanciers", "Échéanciers", "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"],
    ["paniers", "Paniers abandonnés", "M3 3h2l2 12h11l2-8H6M9 20a1 1 0 1 0 0 .01M18 20a1 1 0 1 0 0 .01M14 7l4 4M18 7l-4 4"],
    ["codes", "Codes promo", "M20 12V8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v4a2 2 0 0 1 0 4v4h16v-4a2 2 0 0 1 0-4zM10 9v6"],
    ["affilies", "Affiliés", "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"],
    ["campagnes", "Campagnes", "M3 11l18-8v18L3 13zM7 12v6a2 2 0 0 0 4 0v-4"],
    ["upsells", "Upsells", "M12 19V5M5 12l7-7 7 7"],
    ["questions", "Questions", "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"],
    ["avis", "Avis", "M12 3l2.7 5.6 6.3.9-4.5 4.4 1 6.1L12 17l-5.5 3 1-6.1L3 9.5l6.3-.9z"],
    ["retractations", "Rétractations", "M9 14l-4-4 4-4M5 10h9a5 5 0 0 1 0 10h-3"],
    ["stats", "Statistiques", "M4 20V10M10 20V4M16 20v-7M22 20H2"],
    ["reglages", "Réglages", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-2-4-2 1-2-2 1-2-4-2-1 2H9L8 2 4 4l1 2-2 2-2-1-2 4 2 1v0"],
    ["mlcorp", "Ouvrir MLCORP", "M3 12h4l3-8 4 16 3-8h4", "mlcorp.html"],
    ["mlcorp-import", "Mettre à jour", "M12 3v12M7 10l5 5 5-5M4 21h16"],
  ];
  var principal, cote;
  function icone(d) { var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", "1.8"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); var p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d); s.appendChild(p); return s; }
  function squelette(moi) {
    vider(racine);
    cote = h("nav", { classe: "cote", "aria-label": "Menu du back-office" }, [h("div", { classe: "marque" }, [h("img", { src: "/img/logo-ml-noir.png?v=2", alt: "" }), h("span", { texte: "Admin" })])]);
    cote.appendChild(h("button", { type: "button", texte: "Rechercher…  Ctrl K", onclick: function () { chercherPartout(); }, style: "margin:4px 12px 12px;padding:9px 12px;border:1px solid #E6E1D6;border-radius:10px;background:#fff;color:#6B665E;text-align:left;font:13px Archivo,sans-serif;cursor:pointer" }));
    MENU.forEach(function (m, i) {
      if (i === 7) cote.appendChild(h("div", { classe: "sep" }));
      if (i === 16) { cote.appendChild(h("div", { classe: "sep" })); cote.appendChild(h("div", { texte: "MLCORP", style: "font:16px/1 'Bebas Neue',sans-serif;letter-spacing:.12em;color:#BFA35A;padding:4px 12px 6px" })); }
      var a = h("a", m[3] ? { href: m[3] } : { href: "#" + m[0], "data-r": m[0] }, [icone(m[2]), h("span", { texte: m[1] })]);
      a.addEventListener("click", function () { cote.classList.remove("ouvert"); });
      cote.appendChild(a);
    });
    cote.appendChild(h("div", { classe: "bas" }, [
      h("a", { href: SITE + "/", target: "_blank", rel: "noopener", texte: "Voir le site" }),
      h("p", { texte: moi.email, style: "margin:10px 12px 4px;overflow:hidden;text-overflow:ellipsis" }),
      h("a", { href: "#", texte: "Me déconnecter", onclick: function (e) { e.preventDefault(); try { localStorage.removeItem(CLE); } catch (_) {} ecranConnexion("Déconnecté."); } }),
    ]));
    principal = h("main", {});
    racine.appendChild(h("div", { classe: "app" }, [cote, principal]));
    majCompteurs();
  }
  function page(titre, sousTitre, actions) {
    vider(principal);
    principal.appendChild(h("button", { classe: "btn clair burger", type: "button", texte: "Menu", onclick: function () { cote.classList.toggle("ouvert"); } }));
    principal.appendChild(h("div", { classe: "entete" }, [h("div", {}, [h("h1", { texte: titre }), sousTitre ? h("p", { classe: "sous", texte: sousTitre, style: "margin:0" }) : null]), h("div", { classe: "outils", style: "margin:0" }, actions || [])]));
    var corps = h("div", {}); principal.appendChild(corps); return corps;
  }
  function route() {
    var r = (location.hash.slice(1) || "apercu").split("/");
    Array.prototype.forEach.call(cote.querySelectorAll("a[data-r]"), function (a) { a.classList.toggle("actif", a.getAttribute("data-r") === r[0] || (r[0] === "eleve" && a.getAttribute("data-r") === "audience") || (r[0] === "contenu" && a.getAttribute("data-r") === "produits")); });
    var vues = { apercu: vueApercu, produits: vueProduits, contenu: vueContenu, audience: vueAudience, carnet: vueCarnet, emails: vueEmails, eleve: vueEleve, ventes: vueVentes, echeanciers: vueEcheanciers, paniers: vuePaniers, codes: vueCodes, affilies: vueAffilies, stats: vueStats, reglages: vueReglages, campagnes: vueCampagnes, upsells: vueUpsells, avis: vueAvis, questions: vueQuestions, retractations: vueRetractations,
      pilotage: vuePilotage, prospects: vueProspects, registre: vueRegistre, compta: vueCompta, "mlcorp-import": vueImportMlcorp };
    (vues[r[0]] || vueApercu)(r[1]);
    window.scrollTo(0, 0);
  }
  function tableau(entetes, lignes, clic) {
    if (!lignes.length) return h("p", { classe: "vide", texte: "Rien pour le moment." });
    return h("div", { classe: "tableau" }, [h("table", {}, [
      h("thead", {}, [h("tr", {}, entetes.map(function (t) { return t && t.nodeType ? h("th", { style: "width:34px" }, [t]) : h("th", { texte: t }); }))]),
      h("tbody", {}, lignes.map(function (l) {
        var tr = h("tr", { classe: clic ? "cliquable" : "" }, l.cellules.map(function (c) { return h("td", {}, [c]); }));
        if (clic) tr.addEventListener("click", function (e) { if (e.target.closest("button,a,input,select")) return; clic(l.donnee); });
        return tr;
      })),
    ])]);
  }

  // ---------------- vue d'ensemble ----------------
  function vueApercu() {
    var corps = page("Vue d'ensemble", "Ce qui se passe sur le site.");
    corps.appendChild(h("p", { classe: "vide", texte: "Chargement…" }));
    api("GET", "/api/ml/admin/resume").then(function (r) {
      vider(corps);
      // Cartes cliquables avec mini-courbe (comme la vue d'ensemble de Podia)
      function mini(vals) {
        if (!vals || vals.length < 2) return null;
        var mx = Math.max.apply(null, vals.concat([1])), W = 120, H = 28, NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
        svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("style", "width:100%;height:28px;display:block;margin-top:8px");
        var pts = vals.map(function (v, i) { return (i * W / (vals.length - 1)).toFixed(1) + "," + (H - 2 - v / mx * (H - 4)).toFixed(1); }).join(" ");
        var pl = document.createElementNS(NS, "polyline"); pl.setAttribute("points", pts); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", "#C9A24A"); pl.setAttribute("stroke-width", "2"); svg.appendChild(pl);
        return svg;
      }
      function lien(c, vers, vals) { c.style.cursor = "pointer"; c.title = "Ouvrir"; c.addEventListener("click", function () { location.hash = vers; }); var m = mini(vals); if (m) c.appendChild(m); return c; }
      var caMois = r.mois.map(function (m) { return m.montant; }), nbMois = r.mois.map(function (m) { return m.nombre || 0; });
      corps.appendChild(h("div", { classe: "cartes" }, [
        lien(carte("Contacts", r.contacts, r.membres + " élèves · " + r.abonnes + " abonnés"), "audience"),
        lien(carte("Ventes", r.ventes, r.ventes_mois + " ce mois-ci"), "ventes", nbMois.some(Boolean) ? nbMois : null),
        lien(carte("Chiffre d'affaires", eur(r.ca), eur(r.ca_mois) + " ce mois-ci"), "ventes", caMois),
        lien(carte("30 derniers jours", eur(r.ca_30), "encaissé"), "ventes"),
        lien(carte("À venir", eur(r.en_attente), "échéances restantes"), "echeanciers"),
        lien(carte("Visites", r.visites_30, "30 derniers jours"), "stats"),
      ]));
      var max = Math.max.apply(null, r.mois.map(function (m) { return m.montant; }).concat([1]));
      var barres = h("div", { classe: "barres" }, r.mois.map(function (m) {
        var lib = new Date(m.mois + "-01T00:00:00Z").toLocaleDateString("fr-FR", { month: "short" });
        return h("div", { classe: "b", title: m.mois + " : " + eur(m.montant) }, [h("span", { texte: m.montant ? eur(m.montant).replace(/ €/, "") : "" }), h("i", { style: "height:" + Math.max(2, Math.round(130 * m.montant / max)) + "px" }), h("span", { texte: lib })]);
      }));
      var fil = h("ul", { classe: "fil" }, r.activite.map(function (a) {
        var t = { payee: ["€", "#E3F1E6", "a payé", "vert"], abonne: ["@", "#E2ECF7", "s'est inscrit à la newsletter", ""], membre: ["+", "#EFEBE3", "a reçu un compte", ""],
          echouee: ["!", "#F8E3E1", "paiement échoué", ""], remboursee: ["↺", "#F8E3E1", "remboursé", ""], annulee: ["×", "#EFEBE3", "paiement abandonné", ""] }[a.type] || ["•", "#EFEBE3", a.type, ""];
        return h("li", {}, [h("span", { classe: "ic", texte: t[0], style: "background:" + t[1] }), h("div", {}, [
          h("strong", { texte: a.qui }), " " + t[2] + " ", a.type === "payee" || a.type === "echouee" || a.type === "remboursee" || a.type === "annulee" ? h("span", {}, [h("strong", { texte: a.quoi }), a.montant ? " (" + eur(a.montant) + (a.detail ? ", " + a.detail : "") + ")" : ""]) : h("span", { texte: a.quoi ? "(" + a.quoi + ")" : "", style: "color:#6B665E" }),
        ]), h("span", { classe: "q", texte: dateHeure(a.quand) })]);
      }));
      corps.appendChild(h("div", { classe: "grille2" }, [
        h("div", { classe: "bloc" }, [h("h2", { texte: "Chiffre d'affaires, 12 mois" }), barres]),
        h("div", { classe: "bloc" }, [h("h2", { texte: "Activité récente" }), r.activite.length ? fil : h("p", { classe: "vide", texte: "Rien pour le moment." })]),
      ]));
    }).catch(erreur);
  }
  function carte(lib, val, pt) { return h("div", { classe: "carte" }, [h("div", { classe: "lib", texte: lib }), h("div", { classe: "val", texte: String(val) }), pt ? h("div", { classe: "pt", texte: pt }) : null]); }

  // ---------------- recherche globale ----------------
  var cacheRecherche = null;
  function chercherPartout() {
    if (document.querySelector(".voile .recherche-globale")) return;
    var champ = h("input", { classe: "champ", type: "search", placeholder: "Un élève, un produit, une commande, un écran…", style: "width:100%" });
    var res = h("div", { style: "margin-top:12px;max-height:60vh;overflow:auto" });
    var fermer = fenetre("Rechercher", h("div", { classe: "recherche-globale" }, [champ, res]));
    champ.focus();
    var donnees = cacheRecherche ? Promise.resolve(cacheRecherche) : Promise.all([produits(), liste("membres", { tri: "-created", par: 3000 }), liste("commandes", { tri: "-created", par: 3000 })]).then(function (r) { cacheRecherche = { ps: r[0], ms: r[1].items, cs: r[2].items }; setTimeout(function () { cacheRecherche = null; }, 120000); return cacheRecherche; });
    function ligne(icone, titre, sous, vers) {
      var b = h("button", { type: "button", style: "display:flex;gap:12px;align-items:center;width:100%;text-align:left;padding:10px 12px;border:0;border-radius:10px;background:none;cursor:pointer;font:14px Archivo,sans-serif" }, [
        h("span", { texte: icone, style: "width:26px;height:26px;border-radius:8px;background:#F4F1EA;display:grid;place-items:center;flex:0 0 auto" }), h("span", {}, [h("strong", { texte: titre }), sous ? h("div", { texte: sous, style: "color:#6B665E;font-size:12px" }) : null])]);
      b.addEventListener("mouseenter", function () { b.style.background = "#F4F1EA"; }); b.addEventListener("mouseleave", function () { b.style.background = "none"; });
      b.addEventListener("click", function () { fermer(); location.hash = vers; });
      return b;
    }
    function chercher() {
      var q = champ.value.trim().toLowerCase(); vider(res);
      if (!q) { res.appendChild(h("p", { classe: "sous", texte: "Astuce : Ctrl K ou / ouvre cette recherche depuis n'importe quel écran." })); return; }
      donnees.then(function (d) {
        vider(res); var n = 0;
        MENU.filter(function (m) { return m[1].toLowerCase().indexOf(q) >= 0; }).slice(0, 5).forEach(function (m) { res.appendChild(ligne("→", m[1], "Écran", m[0])); n++; });
        d.ms.filter(function (m) { return (m.email + " " + (m.nom || "")).toLowerCase().indexOf(q) >= 0; }).slice(0, 8).forEach(function (m) { res.appendChild(ligne("@", m.nom || m.email, m.nom ? m.email : "Élève", "eleve/" + m.id)); n++; });
        d.ps.filter(function (p) { return (p.nom + " " + p.slug).toLowerCase().indexOf(q) >= 0; }).slice(0, 6).forEach(function (p) { res.appendChild(ligne("▦", p.nom, "Produit · contenu", "contenu/" + p.id)); n++; });
        d.cs.filter(function (c) { return (c.email || "").toLowerCase().indexOf(q) >= 0 || c.id === q || (c.code_promo || "").toLowerCase() === q; }).slice(0, 6).forEach(function (c) { res.appendChild(ligne("€", (c.email || "?") + " · " + nomProduit(c.produit), dateCourte(c.created) + " · " + (c.statut || ""), c.membre ? "eleve/" + c.membre : "ventes")); n++; });
        if (!n) res.appendChild(h("p", { classe: "vide", texte: "Rien trouvé." }));
      }).catch(erreur);
    }
    champ.addEventListener("input", chercher); chercher();
    champ.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { var b = res.querySelector("button"); if (b) b.click(); } });
  }

  // ---------------- produits ----------------
  var TYPES = [["formation", "Formation"], ["coaching", "Coaching"], ["rendez-vous", "Rendez-vous"], ["pack", "Pack"], ["guide", "Guide (gratuit)"], ["live", "Live (événement)"]];
  function vueProduits() {
    cacheProduits = null;
    var corps = page("Produits", "Formations, coachings, packs. Le prix du Premium ne s'affiche jamais en public.", [h("button", { classe: "btn", type: "button", texte: "Nouveau produit", onclick: function () { editerProduit(null); } })]);
    Promise.all([produits(), liste("acces", { filtre: "actif = true", par: 2000 }), liste("attentes", { tri: "-created", par: 5000 }).catch(function () { return { items: [] }; })]).then(function (res) {
      var nb = {}; res[1].items.forEach(function (a) { nb[a.produit] = (nb[a.produit] || 0) + 1; });
      var att = {}; res[2].items.forEach(function (a) { (att[a.produit] = att[a.produit] || []).push(a); });
      corps.appendChild(h("div", { classe: "bloc" }, [tableau(["Produit", "Type", "Statut", "Catégorie", "Prix", "Élèves", ""], res[0].map(function (p) {
        return { donnee: p, cellules: [
          h("div", {}, [h("strong", { texte: p.nom }), h("div", { texte: "/" + (p.page || p.slug), style: "font-size:12px;color:#6B665E" })]),
          TYPES.filter(function (t) { return t[0] === p.type; }).map(function (t) { return t[1]; })[0] || p.type,
          h("span", {}, [pastilleStatut(p.statut), p.cache ? h("span", { classe: "pastille", texte: "Caché", style: "margin-left:6px" }) : null, !p.vente_en_ligne ? h("span", { classe: "pastille or", texte: "Hors vente en ligne", style: "margin-left:6px" }) : null,
            p.liste_attente ? h("span", { classe: "pastille or", texte: "Liste d'attente", style: "margin-left:6px" }) : null, p.places_max ? h("span", { classe: "pastille", texte: p.places_max + " places", style: "margin-left:6px" }) : null]),
          p.categorie || "—",
          p.prix ? (eur(p.prix) + (p.prix_3x ? " · " + (p.nb_echeances || 3) + " × " + eur(p.prix_3x) : "")) : "—",
          String(nb[p.id] || 0),
          h("div", { classe: "mini" }, [h("a", { classe: "btn clair petit", href: "#contenu/" + p.id, texte: "Contenu" }),
            !p.vente_en_ligne && p.prix > 0 ? h("button", { classe: "btn clair petit", type: "button", texte: "Lien privé", onclick: function (ev) { ev.stopPropagation(); lienPrive(p, false); } }) : null,
            att[p.id] ? h("button", { classe: "btn clair petit", type: "button", texte: "Attente (" + att[p.id].length + ")", onclick: function (ev) { ev.stopPropagation(); voirAttente(p, att[p.id]); } }) : null]),
        ] };
      }), function (p) { editerProduit(p); })]));
    }).catch(erreur);
  }
  // Lien de paiement privé : pour un produit hors vente en ligne (Premium), envoyé après l'Appel Bilan.
  function lienPrive(p, nouveau) {
    api("GET", "/api/ml/admin/lien-prive/" + p.id + (nouveau ? "?nouveau=1" : "")).then(function (r) {
      var champ = h("input", { classe: "champ", readonly: true }); champ.value = r.lien;
      var fermer = fenetre("Lien de paiement privé : " + p.nom, h("div", {}, [
        h("p", { classe: "sous", texte: "À envoyer seulement au prospect qualifié. La page n'est reliée nulle part et ne s'ouvre pas sans ce lien. " + (p.prix_3x ? "Paiement en une fois ou en " + (p.nb_echeances || 3) + " fois sans frais." : "") }),
        champ,
        h("div", { classe: "pied" }, [
          h("button", { classe: "btn clair", type: "button", texte: "Changer le lien", onclick: function () { if (confirm("L'ancien lien ne marchera plus. Continuer ?")) { fermer(); lienPrive(p, true); } } }),
          h("button", { classe: "btn", type: "button", texte: "Copier", onclick: function () { navigator.clipboard.writeText(r.lien).then(function () { toast("Lien copié"); }); } }),
        ]),
      ]));
    }).catch(erreur);
  }
  function voirAttente(p, ls) {
    var csv = function () {
      var b = new Blob(["\ufeffemail;inscrit_le\n" + ls.map(function (a) { return a.email + ";" + String(a.created).slice(0, 10); }).join("\n")], { type: "text/csv;charset=utf-8" });
      var a = h("a", { href: URL.createObjectURL(b), download: "liste-attente-" + p.slug + ".csv" }); document.body.appendChild(a); a.click(); a.remove();
    };
    fenetre("Liste d'attente : " + p.nom, h("div", {}, [h("p", { classe: "sous", texte: ls.length + " personne" + (ls.length > 1 ? "s" : "") + " à prévenir à l'ouverture." }),
      tableau(["Adresse", "Inscrite le"], ls.map(function (a) { return { donnee: a, cellules: [a.email, dateCourte(a.created)] }; })),
      h("div", { classe: "pied" }, [h("button", { classe: "btn clair", type: "button", texte: "Exporter (CSV)", onclick: csv })])]));
  }
  function editerProduit(p) {
    produits().then(function (ps) {
      var autres = ps.filter(function (x) { return !p || x.id !== p.id; }).map(function (x) { return [x.id, x.nom]; });
      formulaire(p ? p.nom : "Nouveau produit", [
        { cle: "nom", lib: "Nom", plein: true },
        { cle: "slug", lib: "Identifiant", aide: "minuscules et tirets, ex. oussoul" },
        { cle: "type", lib: "Type", type: "select", options: TYPES },
        { cle: "statut", lib: "Statut", type: "select", options: [["publie", "Publié"], ["brouillon", "Brouillon"], ["ferme", "Fermé (plus de vente, accès gardés)"]] },
        { cle: "categorie", lib: "Catégorie", ph: "Formations, Coachings, Packs…" },
        { cle: "prix", lib: "Prix (une fois)", euros: true, aide: "0 = pas de vente en ligne" },
        { cle: "prix_3x", lib: "Prix par échéance", euros: true, aide: "0 = pas de paiement en plusieurs fois" },
        { cle: "nb_echeances", lib: "Nombre d'échéances", type: "nombre", aide: "2 à 12, une par mois (ex. Premium : 6)" },
        { cle: "duree_jours", lib: "Durée d'accès (jours)", type: "nombre", aide: "0 = à vie" },
        { cle: "ordre", lib: "Ordre d'affichage", type: "nombre" },
        { cle: "page", lib: "Page de vente", ph: "oussoul.html" },
        { cle: "lien_reservation", lib: "Lien de réservation (rendez-vous)", ph: "https://…" },
        { cle: "image", lib: "Image (adresse)", ph: "img/oussoul.webp", plein: true },
        { cle: "description", lib: "Description courte (interne)", type: "texte", plein: true, lignes: 3 },
        { cle: "contient", lib: "Contient (packs, Premium)", type: "multi", options: autres, plein: true, aide: "Ctrl + clic pour en choisir plusieurs. L'accès à ce produit ouvre aussi ceux-là." },
        { cle: "vente_en_ligne", lib: "Vendu en ligne", type: "case" },
        { cle: "cache", lib: "Caché du catalogue", type: "case", aide: "la page reste accessible par son lien" },
        { cle: "liste_attente", lib: "Liste d'attente", type: "case", aide: "pas encore ouvert : le bouton d'achat devient « Rejoindre la liste d'attente »" },
        { cle: "places_max", lib: "Places maximum", type: "nombre", aide: "0 = illimité ; au-delà, le produit affiche « Complet »" },
        { cle: "vente_debut", lib: "Ventes ouvertes à partir du", type: "date", aide: "vide = tout de suite ; avant, le bouton affiche « Ouvre le … »" },
        { cle: "live_date", lib: "Live : date et heure", type: "heure", aide: "type Live seulement (heure de ton ordinateur)" },
        { cle: "live_lien", lib: "Live : lien (Zoom, YouTube…)", ph: "https://…", aide: "visible seulement par les inscrits, dans leur espace" },
        { cle: "apres_achat", lib: "Proposé après l'achat", type: "multi", options: autres, plein: true, aide: "sur la page de remerciement ; jamais un produit déjà possédé" },
        { cle: "apres_achat_titre", lib: "Titre de cette proposition", ph: "Pour aller plus loin" },
        { cle: "certificat", lib: "Attestation de fin de formation", type: "case", aide: "l'élève la télécharge quand toutes les leçons sont faites" },
        { cle: "actif", lib: "Actif", type: "case", aide: "décoché : plus aucun accès possible" },
      ], p || { type: "formation", statut: "brouillon", actif: true, vente_en_ligne: true }, function (v) {
        if (!/^[a-z0-9-]+$/.test(v.slug)) throw new Error("Identifiant : minuscules, chiffres et tirets seulement.");
        if (v.prix_3x > 0) { if (!(v.nb_echeances >= 2 && v.nb_echeances <= 12)) throw new Error("Nombre d'échéances : entre 2 et 12."); } else v.nb_echeances = 0;
        var req = p ? api("PATCH", "/api/collections/produits/records/" + p.id, v) : api("POST", "/api/collections/produits/records", v);
        return req.then(function () { cacheProduits = null; vueProduits(); });
      }, true);
    });
  }

  // ---------------- contenu d'une formation ----------------
  function vueContenu(id) {
    var corps = page("Contenu", "Sections, leçons et ressources.");
    Promise.all([api("GET", "/api/collections/produits/records/" + id), liste("sections", { filtre: "produit = '" + id + "'", tri: "ordre,created" }), liste("lecons", { filtre: "produit = '" + id + "'", tri: "ordre,created", par: 1000 })]).then(function (r) {
      var p = r[0], sections = r[1].items, lecons = r[2].items;
      principal.querySelector("h1").textContent = p.nom;
      principal.querySelector(".entete .outils").appendChild(h("a", { classe: "btn clair", href: "#produits", texte: "Retour aux produits" }));
      principal.querySelector(".entete .outils").appendChild(h("a", { classe: "btn clair", href: SITE + "/formation.html?p=" + p.slug, target: "_blank", rel: "noopener", texte: "Voir comme un élève" }));
      principal.querySelector(".entete .outils").appendChild(h("button", { classe: "btn", type: "button", texte: "Nouvelle section", onclick: function () {
        api("POST", "/api/collections/sections/records", { produit: id, titre: "Nouvelle section", ordre: (sections.length + 1) * 10 }).then(function () { vueContenu(id); }).catch(erreur);
      } }));
      if (!sections.length) corps.appendChild(h("div", { classe: "bloc" }, [h("p", { classe: "vide", texte: "Aucune section. Commence par « Nouvelle section »." })]));
      sections.forEach(function (s, i) {
        var titre = h("input", { classe: "champ", value: s.titre, "aria-label": "Titre de la section" });
        titre.addEventListener("change", function () { api("PATCH", "/api/collections/sections/records/" + s.id, { titre: titre.value.trim() || "Section" }).then(function () { toast("Section renommée"); }).catch(erreur); });
        var ls = lecons.filter(function (l) { return l.section === s.id; });
        var bloc = h("div", { classe: "section-contenu" }, [h("div", { classe: "tete" }, [
          h("span", { texte: String(i + 1), style: "font:22px 'Bebas Neue';color:#BFA35A;width:22px" }), titre, (function () {
            var dj = h("input", { classe: "champ", type: "number", min: "0", value: s.delai_jours || "", placeholder: "0", title: "S'ouvre N jours après l'achat (0 = tout de suite)", style: "width:74px" });
            dj.addEventListener("change", function () { api("PATCH", "/api/collections/sections/records/" + s.id, { delai_jours: Math.max(0, parseInt(dj.value, 10) || 0) }).then(function () { toast(parseInt(dj.value, 10) ? "S'ouvre " + dj.value + " jours après l'achat" : "Ouvert tout de suite"); }).catch(erreur); });
            return h("label", { style: "display:flex;align-items:center;gap:6px;font-size:13px;color:#6B665E;white-space:nowrap" }, ["Ouvre à J+", dj]);
          })(),
          h("div", { classe: "mini" }, [
            h("button", { classe: "btn clair petit", type: "button", texte: "↑", title: "Monter", disabled: i === 0, onclick: function () { echanger("sections", sections[i - 1], s).then(function () { vueContenu(id); }); } }),
            h("button", { classe: "btn clair petit", type: "button", texte: "↓", title: "Descendre", disabled: i === sections.length - 1, onclick: function () { echanger("sections", s, sections[i + 1]).then(function () { vueContenu(id); }); } }),
            h("button", { classe: "btn petit", type: "button", texte: "Leçon +", onclick: function () { editerLecon(null, s, id, ls.length); } }),
            h("button", { classe: "btn danger petit", type: "button", texte: "Supprimer", onclick: function () { confirmer("Supprimer la section « " + s.titre + " » et ses " + ls.length + " leçons ? C'est définitif.").then(function (ok) { if (ok) api("DELETE", "/api/collections/sections/records/" + s.id).then(function () { vueContenu(id); }).catch(erreur); }); } }),
          ]),
        ])]);
        if (!ls.length) bloc.appendChild(h("div", { classe: "lecon" }, [h("span", { classe: "t", texte: "Aucune leçon", style: "color:#6B665E" })]));
        ls.forEach(function (l, j) {
          bloc.appendChild(h("div", { classe: "lecon" }, [
            h("span", { texte: (j + 1) + ".", style: "color:#6B665E;width:22px" }),
            h("span", { classe: "t", texte: l.titre }),
            l.video ? h("span", { classe: "pastille bleu", texte: "Vidéo" + (l.duree ? " · " + Math.floor(l.duree / 60) + ":" + ("0" + l.duree % 60).slice(-2) : "") }) : null,
            (l.fichiers || []).length ? h("span", { classe: "pastille", texte: l.fichiers.length + " fichier" + (l.fichiers.length > 1 ? "s" : "") }) : null,
            l.apercu ? h("span", { classe: "pastille or", texte: "Aperçu gratuit" }) : null,
            h("div", { classe: "mini" }, [
              h("button", { classe: "btn clair petit", type: "button", texte: "↑", disabled: j === 0, onclick: function () { echanger("lecons", ls[j - 1], l).then(function () { vueContenu(id); }); } }),
              h("button", { classe: "btn clair petit", type: "button", texte: "↓", disabled: j === ls.length - 1, onclick: function () { echanger("lecons", l, ls[j + 1]).then(function () { vueContenu(id); }); } }),
              h("button", { classe: "btn clair petit", type: "button", texte: "Modifier", onclick: function () { editerLecon(l, s, id); } }),
              h("button", { classe: "btn danger petit", type: "button", texte: "×", title: "Supprimer", onclick: function () { confirmer("Supprimer la leçon « " + l.titre + " » ?").then(function (ok) { if (ok) api("DELETE", "/api/collections/lecons/records/" + l.id).then(function () { vueContenu(id); }).catch(erreur); }); } }),
            ]),
          ]));
        });
        corps.appendChild(bloc);
      });
      blocRessources(corps, p, lecons);
    }).catch(erreur);
  }
  function blocRessources(corps, p, lecons) {
    var bloc = h("div", { classe: "section-contenu" }, [h("div", { classe: "tete" }, [
      h("span", { texte: "RESSOURCES", style: "font:20px 'Bebas Neue';letter-spacing:.06em;color:#BFA35A" }),
      h("span", { texte: "PDF, templates, liens Canva : protégés, seuls les inscrits les ouvrent.", style: "flex:1;color:#6B665E;font-size:13px" }),
      h("div", { classe: "mini" }, [h("button", { classe: "btn petit", type: "button", texte: "Ressource +", onclick: function () { editerRessource(null, p, lecons); } })]),
    ])]);
    corps.appendChild(bloc);
    liste("ressources", { filtre: "produit = '" + p.id + "'", tri: "ordre,created" }).then(function (r) {
      if (!r.items.length) bloc.appendChild(h("div", { classe: "lecon" }, [h("span", { classe: "t", texte: "Aucune ressource", style: "color:#6B665E" })]));
      r.items.forEach(function (x) {
        var lec = lecons.filter(function (l) { return l.id === x.lecon; })[0];
        bloc.appendChild(h("div", { classe: "lecon" }, [
          h("span", { classe: "t", texte: x.titre }),
          h("span", { classe: "pastille" + (x.type === "lien" ? " bleu" : ""), texte: x.type === "lien" ? "Lien" : "Fichier" }),
          h("span", { classe: "pastille", texte: lec ? "Leçon : " + lec.titre : "Toute la formation" }),
          h("div", { classe: "mini" }, [
            h("button", { classe: "btn clair petit", type: "button", texte: "Modifier", onclick: function () { editerRessource(x, p, lecons); } }),
            h("button", { classe: "btn danger petit", type: "button", texte: "×", onclick: function () { confirmer("Supprimer la ressource « " + x.titre + " » ?").then(function (ok) { if (ok) api("DELETE", "/api/collections/ressources/records/" + x.id).then(function () { vueContenu(p.id); }).catch(erreur); }); } }),
          ]),
        ]));
      });
    }).catch(erreur);
  }
  function editerRessource(x, p, lecons) {
    var titre = h("input", { classe: "champ", value: x ? x.titre : "", placeholder: "Ex. Template Canva" });
    var type = h("select", { classe: "champ" }, [["fichier", "Fichier (PDF, image…)"], ["lien", "Lien (Canva, Drive…)"]].map(function (o) { var op = h("option", { value: o[0], texte: o[1] }); if (x && x.type === o[0]) op.selected = true; return op; }));
    var lien = h("input", { classe: "champ", value: x ? x.lien || "" : "", placeholder: "https://…" });
    var fichier = h("input", { type: "file" });
    var lecon = h("select", { classe: "champ" }, [h("option", { value: "", texte: "Toute la formation" })].concat(lecons.map(function (l) { var op = h("option", { value: l.id, texte: l.titre }); if (x && x.lecon === l.id) op.selected = true; return op; })));
    var fermer;
    var btn = h("button", { classe: "btn", type: "submit", texte: "Enregistrer" });
    var form = h("form", {}, [h("div", { classe: "formulaire" }, [
      h("label", { classe: "plein" }, [h("span", { texte: "Titre" }), titre]),
      h("label", {}, [h("span", { texte: "Type" }), type]),
      h("label", {}, [h("span", { texte: "Rattachée à" }), lecon]),
      h("label", { classe: "plein" }, [h("span", { texte: "Lien" }), lien, h("span", { classe: "aide", texte: "Pour le type Lien seulement." })]),
      h("label", { classe: "plein" }, [h("span", { texte: "Fichier" }), x && x.fichier ? h("span", { classe: "aide", texte: "Actuel : " + x.fichier.replace(/_[a-z0-9]{10}(\.[^.]+)$/i, "$1") }) : null, fichier,
        h("span", { classe: "aide", texte: "2 Mo max ici pour l'instant. Plus lourd : ajoute-le dans les fichiers de la leçon (200 Mo)." })]),
    ]), h("div", { classe: "pied" }, [h("button", { classe: "btn clair", type: "button", texte: "Annuler", onclick: function () { fermer(); } }), btn])]);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!titre.value.trim()) return toast("Le titre est obligatoire.", true);
      if (type.value === "lien" && !/^https:\/\//.test(lien.value.trim())) return toast("Le lien doit commencer par https://", true);
      if (type.value === "fichier" && !fichier.files.length && !(x && x.fichier)) return toast("Choisis un fichier.", true);
      var fd = new FormData();
      fd.append("titre", titre.value.trim()); fd.append("type", type.value); fd.append("lecon", lecon.value); fd.append("lien", type.value === "lien" ? lien.value.trim() : "");
      if (!x) { fd.append("produit", p.id); fd.append("ordre", String(Date.now() % 100000)); }
      if (fichier.files.length) fd.append("fichier", fichier.files[0]);
      btn.disabled = true; btn.textContent = "Envoi…";
      (x ? api("PATCH", "/api/collections/ressources/records/" + x.id, fd) : api("POST", "/api/collections/ressources/records", fd))
        .then(function () { fermer(); toast("Ressource enregistrée"); vueContenu(p.id); })
        .catch(function (err) { btn.disabled = false; btn.textContent = "Enregistrer"; erreur(err.statut === 413 ? new Error("Fichier trop lourd pour ici : mets-le dans la leçon.") : err); });
    });
    fermer = fenetre(x ? "Modifier la ressource" : "Nouvelle ressource", form, true);
  }
  function echanger(col, a, b) {
    var oa = a.ordre || 0, ob = b.ordre || 0; if (oa === ob) { ob = oa + 1; }
    return Promise.all([api("PATCH", "/api/collections/" + col + "/records/" + a.id, { ordre: ob }), api("PATCH", "/api/collections/" + col + "/records/" + b.id, { ordre: oa })]).catch(erreur);
  }
  function editerLecon(l, s, produitId, rang) {
    var titre = h("input", { classe: "champ", value: l ? l.titre : "", placeholder: "Titre de la leçon" });
    var video = h("input", { classe: "champ", value: l ? l.video : "", placeholder: "Lien de la vidéo (Bunny Stream ou YouTube non répertorié)" });
    var apercu = h("input", { type: "checkbox" }); apercu.checked = !!(l && l.apercu);
    var duree = h("input", { classe: "champ", value: l && l.duree ? Math.floor(l.duree / 60) + ":" + ("0" + l.duree % 60).slice(-2) : "", placeholder: "16:57", style: "max-width:140px" });
    var contenu = h("textarea", { classe: "champ", rows: 12, placeholder: "Texte de la leçon. Balises permises : <p> <strong> <em> <h2> <h3> <ul> <li> <a href> <img src> <blockquote>" }); contenu.value = l ? l.contenu || "" : "";
    function ins(avant, apres) { var a = contenu.selectionStart, b = contenu.selectionEnd, t = contenu.value; contenu.value = t.slice(0, a) + avant + t.slice(a, b) + apres + t.slice(b); contenu.focus(); contenu.selectionStart = a + avant.length; contenu.selectionEnd = b + avant.length; }
    var barre = h("div", { classe: "mini", style: "flex-wrap:wrap;margin-bottom:6px" }, [
      ["Paragraphe", "<p>", "</p>"], ["Gras", "<strong>", "</strong>"], ["Italique", "<em>", "</em>"], ["Titre", "<h2>", "</h2>"], ["Sous-titre", "<h3>", "</h3>"], ["Liste", "<ul>\n<li>", "</li>\n</ul>"], ["Citation", "<blockquote>", "</blockquote>"],
    ].map(function (b) { return h("button", { classe: "btn clair petit", type: "button", texte: b[0], onclick: function () { ins(b[1], b[2]); } }); }).concat([
      h("button", { classe: "btn clair petit", type: "button", texte: "Lien", onclick: function () { var u = window.prompt("Adresse du lien (https://…)"); if (u && /^https:\/\//.test(u)) ins('<a href="' + u.replace(/"/g, "") + '">', "</a>"); } }),
    ]));
    var fichiers = h("input", { type: "file", multiple: true });
    var existants = h("div", { classe: "mini", style: "flex-wrap:wrap" });
    var aRetirer = [];
    (l && l.fichiers || []).forEach(function (f) {
      var b = h("button", { classe: "btn clair petit", type: "button", texte: f.replace(/_[a-z0-9]{10}(\.[^.]+)$/i, "$1") + " ×", title: "Retirer ce fichier" });
      b.addEventListener("click", function () { aRetirer.push(f); b.remove(); });
      existants.appendChild(b);
    });
    var fermer;
    var btn = h("button", { classe: "btn", type: "submit", texte: "Enregistrer" });
    var form = h("form", {}, [
      h("div", { classe: "formulaire" }, [
        h("label", { classe: "plein" }, [h("span", { texte: "Titre" }), titre]),
        h("label", { classe: "plein" }, [h("span", { texte: "Vidéo" }), video, h("span", { classe: "aide", texte: "Collé tel quel : lien YouTube, ou lien « embed » de Bunny Stream." })]),
        h("label", {}, [h("span", { texte: "Durée de la vidéo" }), duree, h("span", { classe: "aide", texte: "minutes:secondes. Vide : apprise à la première lecture." })]),
        h("label", { classe: "plein" }, [h("span", { texte: "Texte" }), barre, contenu]),
        h("label", { classe: "plein" }, [h("span", { texte: "Fichiers à télécharger" }), existants, fichiers, h("span", { classe: "aide", texte: "PDF, images… 100 Mo max par fichier. Protégés : seuls les inscrits les ouvrent." })]),
        h("label", { classe: "case plein" }, [apercu, h("span", { texte: "Aperçu gratuit (visible sans achat, connexion requise)" })]),
      ]),
      h("div", { classe: "pied" }, [h("button", { classe: "btn clair", type: "button", texte: "Annuler", onclick: function () { fermer(); } }), btn]),
    ]);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!titre.value.trim()) return toast("Le titre est obligatoire.", true);
      var fd = new FormData();
      var dm = String(duree.value || "").trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})$|^(\d+)$/);
      var sec = 0;
      if (dm) sec = dm[4] ? parseInt(dm[4], 10) * 60 : (parseInt(dm[1] || "0", 10) * 3600 + parseInt(dm[2], 10) * 60 + parseInt(dm[3], 10));
      else if (String(duree.value || "").trim()) return toast("Durée : écris 16:57 ou 1:03:54.", true);
      fd.append("duree", String(sec));
      fd.append("titre", titre.value.trim()); fd.append("video", video.value.trim()); fd.append("contenu", contenu.value); fd.append("apercu", apercu.checked ? "true" : "false");
      if (!l) { fd.append("section", s.id); fd.append("produit", produitId); fd.append("ordre", String(((rang || 0) + 1) * 10)); }
      Array.prototype.forEach.call(fichiers.files, function (f) { fd.append("fichiers+", f); });
      aRetirer.forEach(function (f) { fd.append("fichiers-", f); });
      btn.disabled = true; btn.textContent = "Envoi…";
      (l ? api("PATCH", "/api/collections/lecons/records/" + l.id, fd) : api("POST", "/api/collections/lecons/records", fd))
        .then(function () { fermer(); toast("Leçon enregistrée"); vueContenu(produitId); })
        .catch(function (err) { btn.disabled = false; btn.textContent = "Enregistrer"; erreur(err); });
    });
    fermer = fenetre(l ? "Modifier la leçon" : "Nouvelle leçon", form, true);
  }

  // ---------------- audience ----------------
  // Audience : recherche, filtres (comme Podia), segments enregistrés, export de la liste filtrée.
  var FILTRES = [
    ["a_produit", "A le produit", "produit"], ["sans_produit", "N'a pas le produit", "produit"],
    ["etiquette", "A l'étiquette", "texte"], ["sans_etiquette", "N'a pas l'étiquette", "texte"],
    ["depense_min", "A dépensé au moins (€)", "nombre"], ["depense_max", "A dépensé au plus (€)", "nombre"],
    ["newsletter", "Abonné aux mails", "ouinon"], ["inscrit_moins", "Inscrit il y a moins de (jours)", "nombre"], ["inscrit_plus", "Inscrit il y a plus de (jours)", "nombre"],
    ["actif_moins", "Actif dans les derniers (jours)", "nombre"], ["inactif_plus", "Inactif depuis plus de (jours)", "nombre"],
    ["origine", "Origine", "origine"], ["echec", "A une échéance en échec", "aucun"],
  ];
  function vueAudience() {
    var corps = page("Audience", "Élèves (comptes) et abonnés à la newsletter.", [
      h("button", { classe: "btn clair", type: "button", texte: "Étiquettes", onclick: function () { gererEtiquettes(); } }),
      h("button", { classe: "btn clair", type: "button", texte: "Importer (CSV)", onclick: function () { importer(); } }),
      h("button", { classe: "btn clair", type: "button", texte: "Exporter la liste (CSV)", onclick: function () { exporter(); } }),
      h("button", { classe: "btn", type: "button", texte: "Ajouter un élève", onclick: ajouterEleve }),
    ]);
    var recherche = h("input", { classe: "champ", type: "search", placeholder: "Rechercher une adresse ou un nom", style: "flex:1;min-width:220px" });
    var onglet = "eleves", filtres = [], segments = [], rgSeg = null, courant = [];
    var bE = h("button", { classe: "btn petit", type: "button", texte: "Élèves" }), bA = h("button", { classe: "btn clair petit", type: "button", texte: "Abonnés" });
    var selSeg = h("select", { classe: "champ" });
    var zoneF = h("div", { style: "display:flex;flex-wrap:wrap;gap:8px;align-items:center" });
    var barreF = h("div", { classe: "bloc", style: "padding:14px 18px" });
    var zone = h("div", { classe: "bloc" });
    corps.appendChild(h("div", { classe: "outils" }, [bE, bA, recherche, selSeg])); corps.appendChild(barreF); corps.appendChild(zone);
    var d = { eleves: [], abonnes: [], acces: [], commandes: [], progression: [] };
    var choix = {};
    var barreG = h("div", { classe: "bloc", style: "display:none;padding:12px 18px;position:sticky;top:10px;z-index:5" });
    corps.insertBefore(barreG, zone);
    function majBarre() {
      var ids = Object.keys(choix).filter(function (k) { return choix[k]; });
      barreG.style.display = ids.length ? "" : "none"; vider(barreG);
      if (!ids.length) return;
      barreG.appendChild(h("div", { classe: "outils", style: "margin:0" }, [h("strong", { texte: ids.length + " sélectionné" + (ids.length > 1 ? "s" : "") }),
        h("button", { classe: "btn clair petit", type: "button", texte: "Ajouter une étiquette", onclick: function () { etiqueterGroupe(ids, true); } }),
        h("button", { classe: "btn clair petit", type: "button", texte: "Retirer une étiquette", onclick: function () { etiqueterGroupe(ids, false); } }),
        h("button", { classe: "btn clair petit", type: "button", texte: "Inscrire aux mails", onclick: function () { inscrireGroupe(ids); } }),
        h("button", { classe: "btn clair petit", type: "button", texte: "Exporter la sélection", onclick: function () { var garde = courant; courant = d.eleves.filter(function (m) { return choix[m.id]; }); exporter(); courant = garde; } }),
        h("button", { classe: "btn clair petit", type: "button", texte: "Tout désélectionner", onclick: function () { choix = {}; dessiner(); majBarre(); } })]));
    }
    function etiqueterGroupe(ids, ajout) {
      var t = h("input", { classe: "champ", placeholder: "Étiquette (ex. Premium 2026)" });
      var fermer = fenetre((ajout ? "Ajouter" : "Retirer") + " une étiquette (" + ids.length + ")", h("div", { classe: "formulaire" }, [t, h("div", { classe: "pied" }, [h("button", { classe: "btn", type: "button", texte: "Valider", onclick: function () {
        var v = t.value.trim(); if (!v) return;
        Promise.all(ids.map(function (id) {
          var m = d.eleves.filter(function (x) { return x.id === id; })[0]; var tags = (m.tags || []).slice();
          if (ajout && tags.indexOf(v) < 0) tags.push(v); if (!ajout) tags = tags.filter(function (x) { return x !== v; });
          m.tags = tags; return api("PATCH", "/api/collections/membres/records/" + id, { tags: tags });
        })).then(function () { fermer(); toast("Étiquette " + (ajout ? "ajoutée" : "retirée")); dessiner(); }).catch(erreur);
      } })])])); t.focus();
    }
    function inscrireGroupe(ids) {
      var mails = d.eleves.filter(function (m) { return ids.indexOf(m.id) >= 0 && !abonnes[m.email.toLowerCase()]; }).map(function (m) { return m.email; });
      if (!mails.length) return toast("Tous sont déjà inscrits aux mails.");
      confirmer("Inscrire " + mails.length + " personne" + (mails.length > 1 ? "s" : "") + " aux mails privés ? À faire seulement si elles ont accepté de les recevoir.", "Inscrire").then(function (ok) {
        if (!ok) return;
        api("POST", "/api/ml/admin/import", { lignes: mails.map(function (x) { return { email: x }; }), newsletter: true }).then(function (r) { toast(r.abonnes + " inscription" + (r.abonnes > 1 ? "s" : "")); vueAudience(); }).catch(erreur);
      });
    }
    function gererEtiquettes() {
      var compte = {}; d.eleves.forEach(function (m) { (m.tags || []).forEach(function (t) { compte[t] = (compte[t] || 0) + 1; }); });
      var noms = Object.keys(compte).sort();
      var fermer = fenetre("Étiquettes", h("div", {}, [noms.length ? tableau(["Étiquette", "Personnes", ""], noms.map(function (t) {
        return { donnee: t, cellules: [h("strong", { texte: t }), String(compte[t]), h("div", { classe: "mini" }, [
          h("button", { classe: "btn clair petit", type: "button", texte: "Voir", onclick: function () { fermer(); filtres = [{ type: "etiquette", valeur: t }]; onglet = "eleves"; dessinerFiltres(); dessiner(); } }),
          h("button", { classe: "btn clair petit", type: "button", texte: "Renommer", onclick: function () { var n = prompt("Nouveau nom pour « " + t + " »", t); if (n && n.trim() && n.trim() !== t) remplacer(t, n.trim()); } }),
          h("button", { classe: "btn danger petit", type: "button", texte: "Retirer de tout le monde", onclick: function () { confirmer("Retirer « " + t + " » des " + compte[t] + " personnes ?").then(function (ok) { if (ok) remplacer(t, null); }); } })])] };
      })) : h("p", { classe: "vide", texte: "Aucune étiquette. Ajoute-en depuis la fiche d'un élève ou en sélectionnant plusieurs élèves." })]));
      function remplacer(ancien, neuf) {
        var vis = d.eleves.filter(function (m) { return (m.tags || []).indexOf(ancien) >= 0; });
        Promise.all(vis.map(function (m) { var tags = m.tags.filter(function (x) { return x !== ancien; }); if (neuf && tags.indexOf(neuf) < 0) tags.push(neuf); m.tags = tags; return api("PATCH", "/api/collections/membres/records/" + m.id, { tags: tags }); }))
          .then(function () { fermer(); toast("Fait pour " + vis.length + " personne" + (vis.length > 1 ? "s" : "")); dessiner(); }).catch(erreur);
      }
    }
    function importer() {
      produits().then(function (ps) {
        var f = h("input", { classe: "champ", type: "file", accept: ".csv,text/csv" });
        var prod = h("select", { classe: "champ" }, [h("option", { value: "", texte: "Aucun : seulement dans l'audience" })].concat(ps.map(function (p) { return h("option", { value: p.id, texte: "Ouvrir l'accès à " + p.nom }); })));
        var nl = h("input", { type: "checkbox" }), ml = h("input", { type: "checkbox" });
        var info = h("p", { classe: "sous", texte: "Fichier CSV avec une colonne email (et si tu veux nom, tags). L'export Podia marche tel quel." });
        var lignes = [];
        f.addEventListener("change", function () {
          var lec = new FileReader();
          lec.onload = function () {
            var txt = String(lec.result).replace(/^\ufeff/, ""), rows = txt.split(/\r?\n/).filter(function (l) { return l.trim(); });
            var sep = (rows[0].match(/;/g) || []).length > (rows[0].match(/,/g) || []).length ? ";" : ",";
            var coupe = function (l) { var out = [], cur = "", q = false; for (var i = 0; i < l.length; i++) { var c = l[i]; if (c === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (c === sep && !q) { out.push(cur); cur = ""; } else cur += c; } out.push(cur); return out.map(function (x) { return x.trim(); }); };
            var tete = coupe(rows[0]).map(function (x) { return x.toLowerCase(); });
            var iE = tete.findIndex(function (x) { return /e-?mail/.test(x); }), iN = tete.findIndex(function (x) { return /^(nom|name|full ?name|prénom|first ?name)/.test(x); }), iT = tete.findIndex(function (x) { return /tag|étiquette/.test(x); });
            if (iE < 0) { info.textContent = "Aucune colonne « email » trouvée dans la première ligne."; lignes = []; return; }
            lignes = rows.slice(1).map(coupe).map(function (c) { return { email: c[iE], nom: iN >= 0 ? c[iN] : "", tags: iT >= 0 ? c[iT] : "" }; }).filter(function (x) { return x.email; });
            info.textContent = lignes.length + " contact" + (lignes.length > 1 ? "s" : "") + " trouvé" + (lignes.length > 1 ? "s" : "") + ".";
          };
          lec.readAsText(f.files[0]);
        });
        var go = h("button", { classe: "btn", type: "button", texte: "Importer", onclick: function () {
          if (!lignes.length) return toast("Choisis d'abord un fichier CSV.", true);
          if (ml.checked && !prod.value) return toast("Le mail de bienvenue part seulement avec un accès à un produit.", true);
          go.disabled = true; go.textContent = "Import en cours…";
          var tot = { crees: 0, existants: 0, acces: 0, abonnes: 0, invalides: [] }, paquets = [];
          for (var i = 0; i < lignes.length; i += 200) paquets.push(lignes.slice(i, i + 200));
          paquets.reduce(function (pr, pq) { return pr.then(function () { return api("POST", "/api/ml/admin/import", { lignes: pq, produit: prod.value || undefined, newsletter: nl.checked, mail: ml.checked }).then(function (r) { ["crees", "existants", "acces", "abonnes"].forEach(function (k) { tot[k] += r[k]; }); tot.invalides = tot.invalides.concat(r.invalides); }); }); }, Promise.resolve())
            .then(function () { fermer(); toast(tot.crees + " créé(s), " + tot.existants + " déjà là, " + tot.acces + " accès, " + tot.abonnes + " inscrit(s) aux mails" + (tot.invalides.length ? ", " + tot.invalides.length + " adresse(s) invalide(s)" : "")); vueAudience(); })
            .catch(function (e2) { go.disabled = false; go.textContent = "Importer"; erreur(e2); });
        } });
        var fermer = fenetre("Importer des contacts", h("div", { classe: "formulaire" }, [info, f, prod,
          h("label", { classe: "case plein" }, [nl, h("span", { texte: "Les inscrire aussi aux mails privés (seulement s'ils l'avaient accepté)" })]),
          h("label", { classe: "case plein" }, [ml, h("span", { texte: "Leur envoyer un mail « ton accès est ouvert » (avec un produit)" })]),
          h("div", { classe: "pied" }, [go])]));
      });
    }
    var depense = {}, possede = {}, actif = {}, abonnes = {}, enEchec = {};
    function calculer() {
      d.commandes.forEach(function (c) {
        var k = c.membre || ""; if (!k) return;
        if (c.statut === "payee" || c.statut === "remboursee") depense[k] = (depense[k] || 0) + (c.statut === "payee" ? (c.total_paye || c.montant) : 0);
        if (c.echeance_en_echec && c.statut === "payee") enEchec[k] = true;
      });
      d.acces.forEach(function (a) { (possede[a.membre] = possede[a.membre] || {})[a.produit] = true; });
      d.progression.forEach(function (g) { var t = new Date(String(g.updated || g.created || "").replace(" ", "T")).getTime(); if (t && (!actif[g.membre] || t > actif[g.membre])) actif[g.membre] = t; });
      d.abonnes.forEach(function (a) { if (!a.desabonne) abonnes[a.email.toLowerCase()] = true; });
    }
    function jours(n) { return Date.now() - n * 86400000; }
    function passe(m, f) {
      var v = f.valeur, cree = new Date(String(m.created).replace(" ", "T")).getTime(), tags = (m.tags || []).map(function (t) { return String(t).toLowerCase(); });
      switch (f.type) {
        case "a_produit": return !!(possede[m.id] && possede[m.id][v]);
        case "sans_produit": return !(possede[m.id] && possede[m.id][v]);
        case "etiquette": return tags.indexOf(String(v).toLowerCase()) >= 0;
        case "sans_etiquette": return tags.indexOf(String(v).toLowerCase()) < 0;
        case "depense_min": return (depense[m.id] || 0) >= Number(v) * 100;
        case "depense_max": return (depense[m.id] || 0) <= Number(v) * 100;
        case "newsletter": return !!abonnes[m.email.toLowerCase()] === (v === "oui");
        case "inscrit_moins": return cree >= jours(Number(v));
        case "inscrit_plus": return cree < jours(Number(v));
        case "actif_moins": return (actif[m.id] || 0) >= jours(Number(v));
        case "inactif_plus": return (actif[m.id] || 0) < jours(Number(v));
        case "origine": return (m.source || "") === v;
        case "echec": return !!enEchec[m.id];
      }
      return true;
    }
    function libFiltre(f) {
      var def = FILTRES.filter(function (x) { return x[0] === f.type; })[0] || ["", f.type, ""];
      var v = def[2] === "produit" ? nomProduit(f.valeur) : f.valeur;
      return def[1] + (def[2] === "aucun" ? "" : " : " + v);
    }
    function dessinerFiltres() {
      vider(zoneF);
      filtres.forEach(function (f, i) {
        zoneF.appendChild(h("span", { classe: "pastille or", style: "display:inline-flex;gap:6px;align-items:center;padding:6px 10px" }, [libFiltre(f),
          h("button", { type: "button", texte: "×", "aria-label": "Retirer ce filtre", style: "border:0;background:none;cursor:pointer;font-size:16px;line-height:1", onclick: function () { filtres.splice(i, 1); selSeg.value = ""; dessinerFiltres(); dessiner(); } })]));
      });
      zoneF.appendChild(h("button", { classe: "btn clair petit", type: "button", texte: "+ Filtre", onclick: ajouterFiltre }));
      if (filtres.length) {
        zoneF.appendChild(h("button", { classe: "btn clair petit", type: "button", texte: "Enregistrer en segment", onclick: enregistrerSegment }));
        zoneF.appendChild(h("button", { classe: "btn clair petit", type: "button", texte: "Tout effacer", onclick: function () { filtres = []; selSeg.value = ""; dessinerFiltres(); dessiner(); } }));
      }
      vider(barreF).appendChild(zoneF);
    }
    function ajouterFiltre() {
      produits().then(function (ps) {
        var type = h("select", { classe: "champ" }, FILTRES.map(function (f) { return h("option", { value: f[0], texte: f[1] }); }));
        var zv = h("div", {});
        var val = null;
        function champ() {
          var genre = FILTRES.filter(function (f) { return f[0] === type.value; })[0][2];
          vider(zv);
          if (genre === "produit") val = h("select", { classe: "champ" }, ps.map(function (p) { return h("option", { value: p.id, texte: p.nom }); }));
          else if (genre === "ouinon") val = h("select", { classe: "champ" }, [["oui", "Oui"], ["non", "Non"]].map(function (o) { return h("option", { value: o[0], texte: o[1] }); }));
          else if (genre === "origine") val = h("select", { classe: "champ" }, [["achat", "Achat sur le site"], ["podia", "Import Podia"], ["manuel", "Ajouté à la main"]].map(function (o) { return h("option", { value: o[0], texte: o[1] }); }));
          else if (genre === "aucun") val = null;
          else val = h("input", { classe: "champ", type: genre === "nombre" ? "number" : "text", min: "0" });
          if (val) zv.appendChild(val);
        }
        type.addEventListener("change", champ); champ();
        var fermer = fenetre("Ajouter un filtre", h("div", { classe: "formulaire" }, [type, zv, h("div", { classe: "pied" }, [
          h("button", { classe: "btn", type: "button", texte: "Ajouter", onclick: function () {
            var v = val ? String(val.value).trim() : "";
            if (val && !v) return;
            filtres.push({ type: type.value, valeur: v }); selSeg.value = ""; fermer(); dessinerFiltres(); dessiner();
          } })])]));
      });
    }
    function enregistrerSegment() {
      var nom = h("input", { classe: "champ", placeholder: "Nom du segment (ex. Acheteurs OUSSOUL sans MUNDABIT)" });
      var fermer = fenetre("Enregistrer le segment", h("div", { classe: "formulaire" }, [nom, h("div", { classe: "pied" }, [h("button", { classe: "btn", type: "button", texte: "Enregistrer", onclick: function () {
        var n = nom.value.trim(); if (!n || !rgSeg) return;
        segments = segments.filter(function (x) { return x.nom !== n; }).concat([{ nom: n, filtres: filtres.slice() }]);
        api("PATCH", "/api/collections/reglages/records/" + rgSeg.id, { valeur: segments }).then(function () { fermer(); toast("Segment enregistré"); remplirSegments(); selSeg.value = n; }).catch(erreur);
      } })])]));
      nom.focus();
    }
    function remplirSegments() {
      vider(selSeg); selSeg.appendChild(h("option", { value: "", texte: "Segments…" }));
      segments.forEach(function (x) { selSeg.appendChild(h("option", { value: x.nom, texte: x.nom })); });
      selSeg.style.display = segments.length ? "" : "none";
    }
    selSeg.addEventListener("change", function () { var x = segments.filter(function (y) { return y.nom === selSeg.value; })[0]; filtres = x ? x.filtres.slice() : []; onglet = "eleves"; dessinerFiltres(); dessiner(); });
    function dessiner() {
      var q = recherche.value.trim().toLowerCase();
      bE.className = "btn petit" + (onglet === "eleves" ? "" : " clair"); bA.className = "btn petit" + (onglet === "abonnes" ? "" : " clair");
      barreF.style.display = onglet === "eleves" ? "" : "none";
      vider(zone);
      if (onglet === "eleves") {
        var ls = d.eleves.filter(function (m) { return (!q || (m.email + " " + (m.nom || "")).toLowerCase().indexOf(q) >= 0) && filtres.every(function (f) { return passe(m, f); }); });
        courant = ls;
        zone.appendChild(h("p", { classe: "sous", texte: ls.length + " élève" + (ls.length > 1 ? "s" : "") + (filtres.length ? " pour ces filtres" : "") }));
        var tous = h("input", { type: "checkbox", "aria-label": "Tout sélectionner", onclick: function (ev) { ev.stopPropagation(); } });
        tous.checked = ls.length > 0 && ls.every(function (m) { return choix[m.id]; });
        tous.addEventListener("change", function () { ls.forEach(function (m) { choix[m.id] = tous.checked; }); dessiner(); majBarre(); });
        zone.appendChild(tableau([tous, "Adresse", "Nom", "Produits", "Dépensé", "Dernière activité", "Depuis"], ls.map(function (m) {
          var ps = Object.keys(possede[m.id] || {}).map(nomProduit);
          var cb = h("input", { type: "checkbox", "aria-label": "Sélectionner " + m.email, onclick: function (ev) { ev.stopPropagation(); } }); cb.checked = !!choix[m.id];
          cb.addEventListener("change", function () { choix[m.id] = cb.checked; majBarre(); });
          return { donnee: m, cellules: [cb, h("span", {}, [h("strong", { texte: m.email }), m.admin ? h("span", { classe: "pastille or", texte: "Admin", style: "margin-left:8px" }) : null, enEchec[m.id] ? h("span", { classe: "pastille rouge", texte: "Échéance en échec", style: "margin-left:8px" }) : null]),
            m.nom || "—", ps.join(", ") || "—", eur(depense[m.id] || 0), actif[m.id] ? dateCourte(new Date(actif[m.id]).toISOString()) : "—", dateCourte(m.created)] };
        }), function (m) { location.hash = "eleve/" + m.id; }));
      } else {
        var la = d.abonnes.filter(function (a) { return !q || a.email.toLowerCase().indexOf(q) >= 0; });
        courant = la;
        zone.appendChild(h("p", { classe: "sous", texte: la.filter(function (a) { return !a.desabonne; }).length + " abonnés actifs" }));
        zone.appendChild(tableau(["Adresse", "Inscrit depuis", "Page", "Statut", ""], la.map(function (a) {
          return { donnee: a, cellules: [a.email, dateCourte(a.created), a.source || "—", a.desabonne ? h("span", { classe: "pastille rouge", texte: "Désabonné" }) : h("span", { classe: "pastille vert", texte: "Abonné" }),
            h("button", { classe: "btn clair petit", type: "button", texte: a.desabonne ? "Réabonner" : "Désabonner", onclick: function () { api("PATCH", "/api/collections/abonnes/records/" + a.id, { desabonne: !a.desabonne }).then(function () { a.desabonne = !a.desabonne; dessiner(); }).catch(erreur); } })] };
        })));
      }
    }
    function exporter() {
      var cel = function (x) { x = String(x == null ? "" : x); return /[;"\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
      var lignes = onglet === "eleves"
        ? [["email", "nom", "produits", "depense_eur", "etiquettes", "origine", "inscrit_le"]].concat(courant.map(function (m) { return [m.email, m.nom || "", Object.keys(possede[m.id] || {}).map(nomProduit).join(" | "), ((depense[m.id] || 0) / 100).toFixed(2).replace(".", ","), (m.tags || []).join(" | "), m.source || "", String(m.created).slice(0, 10)]; }))
        : [["email", "inscrit_le", "page", "statut"]].concat(courant.map(function (a) { return [a.email, String(a.created).slice(0, 10), a.source || "", a.desabonne ? "desabonne" : "abonne"]; }));
      var b = new Blob(["\ufeff" + lignes.map(function (l) { return l.map(cel).join(";"); }).join("\n")], { type: "text/csv;charset=utf-8" });
      var a = h("a", { href: URL.createObjectURL(b), download: "audience-" + onglet + "-" + new Date().toISOString().slice(0, 10) + ".csv" }); document.body.appendChild(a); a.click(); a.remove();
    }
    bE.onclick = function () { onglet = "eleves"; dessiner(); }; bA.onclick = function () { onglet = "abonnes"; dessiner(); };
    recherche.addEventListener("input", dessiner);
    Promise.all([produits(), liste("membres", { tri: "-created", par: 2000 }), liste("abonnes", { tri: "-created", par: 5000 }), liste("acces", { filtre: "actif = true", par: 5000 }),
      liste("commandes", { filtre: "statut = 'payee' || statut = 'remboursee'", par: 5000 }), liste("progression", { tri: "-updated", par: 5000 }).catch(function () { return { items: [] }; }), lireReglages()]).then(function (r) {
      d.eleves = r[1].items; d.abonnes = r[2].items; d.acces = r[3].items; d.commandes = r[4].items; d.progression = r[5].items;
      rgSeg = r[6].segments || null; segments = (rgSeg && Array.isArray(rgSeg.valeur)) ? rgSeg.valeur : [];
      calculer(); remplirSegments(); dessinerFiltres(); dessiner();
    }).catch(erreur);
  }
  function ajouterEleve() {
    produits().then(function (ps) {
      formulaire("Ajouter un élève", [
        { cle: "email", lib: "Adresse e-mail", type: "email", plein: true },
        { cle: "nom", lib: "Nom", plein: true },
        { cle: "produit", lib: "Lui ouvrir un accès à", type: "select", options: [["", "Aucun pour l'instant"]].concat(ps.map(function (p) { return [p.id, p.nom]; })), plein: true },
        { cle: "fin", lib: "Fin d'accès", type: "date", aide: "vide = durée du produit" },
      ], {}, function (v) {
        if (!v.email) throw new Error("Adresse obligatoire.");
        var mdp = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(24)), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
        return api("POST", "/api/collections/membres/records", { email: v.email.toLowerCase(), nom: v.nom, source: "manuel", emailVisibility: true, password: mdp, passwordConfirm: mdp }).then(function (m) {
          if (!v.produit) return m;
          return poserAcces(m.id, v.produit, v.fin, ps).then(function () { return m; });
        }).then(function (m) { location.hash = "eleve/" + m.id; });
      });
    });
  }
  function poserAcces(membreId, produitId, fin, ps) {
    var p = ps.filter(function (x) { return x.id === produitId; })[0];
    if (!fin && p && p.duree_jours > 0) fin = new Date(Date.now() + p.duree_jours * 86400000).toISOString().replace("T", " ");
    return liste("acces", { filtre: "membre = '" + membreId + "' && produit = '" + produitId + "'" }).then(function (r) {
      var corps = { membre: membreId, produit: produitId, actif: true, source: "manuel", fin: fin || "" };
      return r.items.length ? api("PATCH", "/api/collections/acces/records/" + r.items[0].id, corps) : api("POST", "/api/collections/acces/records", corps);
    }).then(function () {
      var sous = (p && p.contient) || [];
      return Promise.all(sous.map(function (id) { return liste("acces", { filtre: "membre = '" + membreId + "' && produit = '" + id + "'" }).then(function (r) { if (!r.items.length) return api("POST", "/api/collections/acces/records", { membre: membreId, produit: id, actif: true, source: "pack" }); }); }));
    });
  }
  function vueEleve(id) {
    var corps = page("Élève", "", [h("a", { classe: "btn clair", href: "#audience", texte: "Retour à l'audience" })]);
    Promise.all([produits(), api("GET", "/api/ml/admin/eleve/" + id)]).then(function (r) {
      var ps = r[0], e = r[1];
      principal.querySelector("h1").textContent = e.nom || e.email;
      var tags = h("input", { classe: "champ", value: (e.tags || []).join(", "), placeholder: "étiquettes, séparées par des virgules" });
      var note = h("textarea", { classe: "champ", rows: 4, style: "font-family:Archivo,sans-serif;font-size:14px" }); note.value = e.note || "";
      var nom = h("input", { classe: "champ", value: e.nom || "" });
      var adm = h("input", { type: "checkbox" }); adm.checked = e.admin;
      var enregistrer = h("button", { classe: "btn", type: "button", texte: "Enregistrer la fiche", onclick: function () {
        api("PATCH", "/api/collections/membres/records/" + e.id, { nom: nom.value.trim(), note: note.value, tags: tags.value.split(",").map(function (t) { return t.trim(); }).filter(Boolean), admin: adm.checked }).then(function () { toast("Fiche enregistrée"); }).catch(erreur);
      } });
      corps.appendChild(h("div", { classe: "grille2" }, [
        h("div", { classe: "bloc" }, [h("h2", { texte: "Fiche" }), h("div", { classe: "formulaire" }, [
          h("label", {}, [h("span", { texte: "Adresse" }), h("input", { classe: "champ", value: e.email, readonly: true })]),
          h("label", {}, [h("span", { texte: "Nom" }), nom]),
          h("label", { classe: "plein" }, [h("span", { texte: "Étiquettes" }), tags]),
          h("label", { classe: "plein" }, [h("span", { texte: "Note interne" }), note]),
          h("label", { classe: "case plein" }, [adm, h("span", { texte: "Admin du back-office" })]),
        ]), h("div", { classe: "pied" }, [enregistrer])]),
        h("div", { classe: "bloc" }, [h("h2", { texte: "En bref" }),
          h("p", {}, ["Compte créé le ", h("strong", { texte: dateCourte(e.depuis) }), " (", e.source || "—", ")"]),
          h("p", {}, ["Newsletter : ", h("strong", { texte: e.abonne ? (e.abonne.desabonne ? "désabonné" : "abonné depuis le " + dateCourte(e.abonne.depuis)) : "non inscrit" })]),
          h("p", {}, ["Total payé : ", h("strong", { texte: eur(e.commandes.filter(function (c) { return c.statut === "payee"; }).reduce(function (s, c) { return s + (c.total_paye || c.montant); }, 0)) })]),
          e.en_attente ? h("p", {}, ["Reste à encaisser (échéances) : ", h("strong", { texte: eur(e.en_attente) })]) : null,
          h("p", {}, ["Dernière activité : ", h("strong", { texte: e.derniere_activite ? dateCourte(e.derniere_activite) : "aucune" })]),
          e.attentes && e.attentes.length ? h("p", {}, ["Liste d'attente : ", h("strong", { texte: e.attentes.map(function (a) { return a.produit; }).join(", ") })]) : null,
        ]),
      ]));
      corps.appendChild(h("div", { classe: "bloc" }, [h("h2", { texte: "Activité" }),
        (e.activite || []).length ? h("ul", { style: "list-style:none;margin:0;padding:0;display:grid;gap:10px" }, e.activite.map(function (x) {
          return h("li", { style: "display:flex;gap:14px;align-items:baseline;border-bottom:1px solid #F0ECE3;padding-bottom:8px" }, [h("span", { texte: dateCourte(x.quand), style: "flex:0 0 90px;color:#6B665E;font-size:13px" }), h("span", {}, [h("strong", { texte: e.nom || e.email.split("@")[0] }), " " + x.quoi])]);
        })) : h("p", { classe: "vide", texte: "Pas encore d'activité." }),
      ]));
      blocDocuments(corps, e);
      var selProd = h("select", { classe: "champ" }, ps.map(function (p) { return h("option", { value: p.id, texte: p.nom }); }));
      var fin = h("input", { classe: "champ", type: "date", title: "Fin d'accès (vide = durée du produit)" });
      corps.appendChild(h("div", { classe: "bloc" }, [h("h2", { texte: "Accès" }),
        h("div", { classe: "outils" }, [selProd, fin, h("button", { classe: "btn", type: "button", texte: "Ouvrir l'accès", onclick: function () { poserAcces(e.id, selProd.value, fin.value ? fin.value + " 23:59:59.000Z" : "", ps).then(function () { toast("Accès ouvert"); vueEleve(id); }).catch(erreur); } })]),
        tableau(["Produit", "Origine", "Depuis", "Fin", "Progression", "Statut", ""], e.acces.map(function (a) {
          var finIn = h("input", { classe: "champ", type: "date", value: versInputDate(a.fin), style: "padding:6px 8px", "aria-label": "Fin d'accès" });
          finIn.addEventListener("change", function () { api("PATCH", "/api/collections/acces/records/" + a.id, { fin: finIn.value ? finIn.value + " 23:59:59.000Z" : "" }).then(function () { toast(finIn.value ? "Fin d'accès changée" : "Accès à vie"); }).catch(erreur); });
          return { donnee: a, cellules: [h("strong", { texte: a.produit }), a.source || "—", dateCourte(a.debut), finIn, a.lecons ? a.faites + " / " + a.lecons + " leçons" : "—",
            a.actif ? h("span", { classe: "pastille vert", texte: "Actif" }) : h("span", { classe: "pastille rouge", texte: "Fermé" }),
            h("button", { classe: "btn clair petit", type: "button", texte: a.actif ? "Fermer" : "Rouvrir", onclick: function () { api("PATCH", "/api/collections/acces/records/" + a.id, { actif: !a.actif }).then(function () { vueEleve(id); }).catch(erreur); } })] };
        })),
      ]));
      corps.appendChild(h("div", { classe: "bloc" }, [h("h2", { texte: "Commandes" }), tableau(["Date", "Produit", "Mode", "Montant", "Statut", ""], e.commandes.map(function (c) {
        return { donnee: c, cellules: [dateCourte(c.quand), c.produit, c.mode === "trois_fois" ? c.nb_echeances + " fois (" + c.echeances + "/" + c.nb_echeances + ")" : c.mode === "manuel" ? "manuel" : "1 fois", eur(c.total_paye || c.montant) + (c.code ? " · " + c.code : ""), pastilleStatut(c.statut), boutonRembourser(c, function () { vueEleve(id); })] };
      }))]));
    }).catch(erreur);
  }

  // Documents d'un élève (son ebook de coaching, ses bilans) + mail « ton coaching est prêt ».
  function blocDocuments(corps, e) {
    var zone = h("div", {}), bloc = h("div", { classe: "bloc" }, [h("h2", { texte: "Documents" }),
      h("p", { classe: "sous", texte: "Ses fichiers personnels (ebook de coaching, bilans). Il les retrouve dans son espace, onglet Mes documents." }), zone]);
    corps.appendChild(bloc);
    var prenom = (e.nom || "").split(" ")[0];
    function charger() {
      liste("documents", { filtre: "membre = '" + e.id + "'", tri: "-created", par: 200 }).then(function (r) {
        vider(zone);
        var titre = h("input", { classe: "champ", placeholder: "Titre (ex. Ton coaching 5.0)" });
        var fichier = h("input", { classe: "champ", type: "file" });
        var lien = h("input", { classe: "champ", placeholder: "ou un lien https (Google Drive…)" });
        var ajouter = h("button", { classe: "btn", type: "button", texte: "Ajouter", onclick: function () {
          if (!titre.value.trim()) return toast("Donne un titre au document.", true);
          var fd = new FormData(); fd.append("membre", e.id); fd.append("titre", titre.value.trim());
          if (fichier.files[0]) fd.append("fichier", fichier.files[0]); else if (/^https:\/\//.test(lien.value.trim())) fd.append("lien", lien.value.trim()); else return toast("Choisis un fichier ou colle un lien https.", true);
          ajouter.disabled = true;
          api("POST", "/api/collections/documents/records", fd).then(function () { toast("Document ajouté"); charger(); }).catch(function (err) { ajouter.disabled = false; erreur(err); });
        } });
        zone.appendChild(h("div", { classe: "outils" }, [titre, fichier, lien, ajouter]));
        if (!r.items.length) { zone.appendChild(h("p", { classe: "vide", texte: "Aucun document." })); return; }
        zone.appendChild(tableau(["Document", "Ajouté", "Prévenu", "Ouvert", ""], r.items.map(function (d) {
          return { donnee: d, cellules: [h("strong", { texte: d.titre }), dateCourte(d.created), d.envoye ? dateCourte(d.envoye) : "—", d.vu ? dateCourte(d.vu) : "pas encore",
            h("div", { classe: "mini" }, [
              h("button", { classe: "btn petit", type: "button", texte: "Prévenir par mail", onclick: function () { prevenir(d); } }),
              h("button", { classe: "btn danger petit", type: "button", texte: "Supprimer", onclick: function () { confirmer("Supprimer « " + d.titre + " » ? Il disparaît de son espace.").then(function (ok) { if (ok) api("DELETE", "/api/collections/documents/records/" + d.id).then(charger).catch(erreur); }); } })])] };
        })));
      }).catch(erreur);
    }
    function prevenir(d) {
      var objet = h("input", { classe: "champ", value: "Ton coaching est prêt !" });
      var texte = h("textarea", { classe: "champ", rows: 8, style: "font-family:Archivo,sans-serif;font-size:14px" });
      texte.value = "Salam alaykoum" + (prenom ? " " + prenom : "") + ",\n\nTon document « " + d.titre + " » est prêt.\n\nIbn Jawad";
      var fermer = fenetre("Prévenir " + (e.nom || e.email), h("div", { classe: "formulaire" }, [
        h("label", { classe: "plein" }, [h("span", { texte: "Objet" }), objet]), h("label", { classe: "plein" }, [h("span", { texte: "Message (le lien vers son espace est ajouté à la fin)" }), texte]),
        h("div", { classe: "pied" }, [h("button", { classe: "btn", type: "button", texte: "Envoyer à " + e.email, onclick: function () {
          api("POST", "/api/ml/admin/documents/" + d.id + "/envoyer", { objet: objet.value, texte: texte.value }).then(function () { fermer(); toast("Mail envoyé"); charger(); }).catch(erreur);
        } })])]));
    }
    charger();
  }

  // ---------------- ventes ----------------
  function vueVentes() {
    var corps = page("Ventes", "Chaque commande passée sur le site.", [h("button", { classe: "btn clair", type: "button", texte: "Exporter (CSV)", onclick: function () { telecharger("/api/ml/admin/export/ventes"); } }),
      h("a", { classe: "btn clair", href: "https://dashboard.stripe.com/", target: "_blank", rel: "noopener", texte: "Ouvrir Stripe" })]);
    var statut = h("select", { classe: "champ" }, [["payee", "Payées"], ["", "Toutes"], ["en_attente", "En attente"], ["echouee", "Échouées"], ["remboursee", "Remboursées"], ["annulee", "Abandonnées"]].map(function (o) { return h("option", { value: o[0], texte: o[1] }); }));
    var prod = h("select", { classe: "champ" }, [h("option", { value: "", texte: "Tous les produits" })]);
    var rech = h("input", { classe: "champ", type: "search", placeholder: "Adresse du client", style: "flex:1;min-width:200px" });
    var periode = h("select", { classe: "champ" }, [["tout", "Depuis le début"], ["jour", "Aujourd'hui"], ["hier", "Hier"], ["7", "7 derniers jours"], ["30", "30 derniers jours"], ["mois", "Ce mois-ci"], ["moisp", "Le mois dernier"], ["an", "Cette année"], ["libre", "Dates libres…"]].map(function (o) { return h("option", { value: o[0], texte: o[1] }); }));
    var du = h("input", { classe: "champ", type: "date", style: "display:none" }), au = h("input", { classe: "champ", type: "date", style: "display:none" });
    var metrique = "ca", graphe = h("div", { classe: "bloc", style: "padding:18px" });
    function bornes() {
      var d = new Date(), j0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(), v = periode.value;
      if (v === "jour") return [j0, Infinity]; if (v === "hier") return [j0 - 864e5, j0];
      if (v === "7" || v === "30") return [j0 - (Number(v) - 1) * 864e5, Infinity];
      if (v === "mois") return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), Infinity];
      if (v === "moisp") return [new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(), new Date(d.getFullYear(), d.getMonth(), 1).getTime()];
      if (v === "an") return [new Date(d.getFullYear(), 0, 1).getTime(), Infinity];
      if (v === "libre") return [du.value ? new Date(du.value).getTime() : 0, au.value ? new Date(au.value).getTime() + 864e5 : Infinity];
      return [0, Infinity];
    }
    function courbe(ls) {
      var payees = ls.filter(function (c) { return c.statut === "payee"; });
      vider(graphe);
      var onglets = h("div", { style: "display:flex;gap:8px;margin-bottom:12px" }, [["ca", "Chiffre d'affaires"], ["nb", "Ventes"]].map(function (m) {
        return h("button", { classe: "btn petit" + (metrique === m[0] ? "" : " clair"), type: "button", texte: m[1], onclick: function () { metrique = m[0]; dessiner(); } });
      }));
      graphe.appendChild(onglets);
      if (!payees.length) { graphe.appendChild(h("p", { classe: "vide", texte: "Aucune vente payée sur la période." })); return; }
      var t = payees.map(function (c) { return new Date(String(c.created).replace(" ", "T")); });
      var etendue = (Math.max.apply(null, t) - Math.min.apply(null, t)) / 864e5;
      var parJour = etendue <= 62, cles = {}, ordre = [];
      payees.forEach(function (c, i) {
        var d = t[i], k = parJour ? d.toISOString().slice(0, 10) : d.toISOString().slice(0, 7);
        if (!cles[k]) { cles[k] = 0; ordre.push(k); } cles[k] += metrique === "ca" ? (c.total_paye || c.montant) : 1;
      });
      ordre.sort();
      var max = Math.max.apply(null, ordre.map(function (k) { return cles[k]; })) || 1, W = 760, H = 160, bw = Math.max(4, Math.min(40, W / ordre.length - 4));
      var NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", "0 0 " + W + " " + (H + 22)); svg.setAttribute("style", "width:100%;height:auto;display:block");
      ordre.forEach(function (k, i) {
        var x = i * (W / ordre.length) + 2, hgt = Math.max(2, Math.round(cles[k] / max * H));
        var b = document.createElementNS(NS, "rect"); b.setAttribute("x", x); b.setAttribute("y", H - hgt); b.setAttribute("width", bw); b.setAttribute("height", hgt); b.setAttribute("rx", 3); b.setAttribute("fill", "#C9A24A");
        var ti = document.createElementNS(NS, "title"); ti.textContent = k + " : " + (metrique === "ca" ? eur(cles[k]) : cles[k] + " vente" + (cles[k] > 1 ? "s" : "")); b.appendChild(ti); svg.appendChild(b);
        if (ordre.length <= 14 || i % Math.ceil(ordre.length / 12) === 0) { var tx = document.createElementNS(NS, "text"); tx.setAttribute("x", x); tx.setAttribute("y", H + 16); tx.setAttribute("font-size", "11"); tx.setAttribute("fill", "#6B665E"); tx.textContent = parJour ? k.slice(8) + "/" + k.slice(5, 7) : k.slice(5) + "/" + k.slice(2, 4); svg.appendChild(tx); }
      });
      graphe.appendChild(svg);
    }
    var resume = h("div", { classe: "cartes" });
    var zone = h("div", { classe: "bloc" });
    corps.appendChild(h("div", { classe: "outils" }, [periode, du, au, statut, prod, rech])); corps.appendChild(resume); corps.appendChild(graphe); corps.appendChild(zone);
    var tout = [], affs = {};
    function dessiner() {
      var q = rech.value.trim().toLowerCase();
      var bo = bornes();
      du.style.display = au.style.display = periode.value === "libre" ? "" : "none";
      var ls = tout.filter(function (c) { var tt = new Date(String(c.created).replace(" ", "T")).getTime(); return tt >= bo[0] && tt < bo[1] && (!statut.value || c.statut === statut.value) && (!prod.value || c.produit === prod.value) && (!q || c.email.toLowerCase().indexOf(q) >= 0); });
      courbe(ls);
      var total = ls.reduce(function (s, c) { return s + (c.statut === "payee" ? (c.total_paye || c.montant) : 0); }, 0);
      vider(resume);
      resume.appendChild(carte("Commandes", ls.length)); resume.appendChild(carte("Encaissé", eur(total)));
      resume.appendChild(carte("Panier moyen", eur(ls.filter(function (c) { return c.statut === "payee"; }).length ? Math.round(total / ls.filter(function (c) { return c.statut === "payee"; }).length) : 0)));
      vider(zone);
      zone.appendChild(tableau(["Date", "Client", "Produit", "Mode", "Payé", "Statut", "Source", "Code", "Affilié", ""], ls.map(function (c) {
        return { donnee: c, cellules: [dateHeure(c.created), c.email, nomProduit(c.produit), c.mode === "trois_fois" ? (c.nb_echeances || 3) + " fois (" + c.echeances_payees + "/" + (c.nb_echeances || 3) + ")" : c.mode === "manuel" ? "manuel" : "1 fois",
          eur(c.total_paye || (c.statut === "payee" ? c.montant : 0)), pastilleStatut(c.statut), (c.upsell ? "upsell · " : "") + (c.source || "—"), c.campagne ? c.campagne : (c.code_promo || "—"), affs[c.affilie] || "—", boutonRembourser(c, vueVentes)] };
      }), function (c) { if (c.membre) location.hash = "eleve/" + c.membre; }));
    }
    [statut, prod, periode, du, au].forEach(function (s) { s.addEventListener("change", dessiner); }); rech.addEventListener("input", dessiner);
    Promise.all([produits(), liste("commandes", { tri: "-created", par: 5000 }), liste("affilies", { par: 500 })]).then(function (r) {
      r[0].forEach(function (p) { prod.appendChild(h("option", { value: p.id, texte: p.nom })); });
      tout = r[1].items; r[2].items.forEach(function (a) { affs[a.id] = a.nom; }); dessiner();
    }).catch(erreur);
  }

  // Remboursement depuis le back-office (paiement en une fois). Le reste passe par Stripe.
  function boutonRembourser(c, apres) {
    if (c.statut !== "payee" || !c.id) return "";
    if (c.mode !== "une_fois" || c.stripe === false || (c.stripe === undefined && !c.stripe_paiement)) return "";
    return h("button", { classe: "btn clair petit", type: "button", texte: "Rembourser", onclick: function (ev) {
      ev.stopPropagation();
      confirmer("Rembourser " + eur(c.total_paye || c.montant) + " à " + (c.email || "ce client") + " ? Stripe rend l'argent sur sa carte (5 à 10 jours) et ses accès se ferment. Si la commande faisait partie d'un panier, tout le panier est remboursé.", "Rembourser").then(function (ok) {
        if (!ok) return;
        api("POST", "/api/ml/admin/rembourser/" + c.id).then(function () { toast("Remboursement demandé à Stripe"); setTimeout(apres, 2500); }).catch(erreur);
      });
    } });
  }

  // ---------------- échéanciers (paiements en plusieurs fois) ----------------
  function vueEcheanciers() {
    var corps = page("Échéanciers", "Les paiements en plusieurs fois : ce qui est payé, ce qui reste, ce qui bloque.");
    var filtre = h("select", { classe: "champ" }, [["cours", "En cours"], ["echec", "En échec"], ["solde", "Soldés"], ["", "Tous"]].map(function (o) { return h("option", { value: o[0], texte: o[1] }); }));
    var cartes = h("div", { classe: "cartes" }), zone = h("div", { classe: "bloc" });
    corps.appendChild(h("div", { classe: "outils" }, [filtre])); corps.appendChild(cartes); corps.appendChild(zone);
    var tout = [];
    function etat(c) {
      var n = c.nb_echeances || 3;
      if (c.statut === "remboursee") return "rembourse";
      if (c.echeance_en_echec) return "echec";
      return c.echeances_payees >= n ? "solde" : "cours";
    }
    function prochaine(c) {
      var base = c.echeance_derniere || c.created; if (!base) return "—";
      var d = new Date(String(base).replace(" ", "T")); d.setMonth(d.getMonth() + 1);
      return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
    }
    function dessiner() {
      var ls = tout.filter(function (c) { return !filtre.value || etat(c) === filtre.value; });
      var enCours = tout.filter(function (c) { return etat(c) === "cours" || etat(c) === "echec"; });
      var reste = enCours.reduce(function (s, c) { return s + Math.max(0, (c.nb_echeances || 3) - c.echeances_payees) * c.montant; }, 0);
      vider(cartes);
      cartes.appendChild(carte("En cours", enCours.length));
      cartes.appendChild(carte("Reste à encaisser", eur(reste)));
      cartes.appendChild(carte("En échec", tout.filter(function (c) { return etat(c) === "echec"; }).length, "Stripe réessaie de lui-même"));
      cartes.appendChild(carte("Soldés", tout.filter(function (c) { return etat(c) === "solde"; }).length));
      vider(zone);
      if (!ls.length) { zone.appendChild(h("p", { classe: "vide", texte: "Aucun échéancier ici." })); return; }
      zone.appendChild(tableau(["Client", "Produit", "Échéances", "Encaissé", "Reste", "Prochaine", "État", ""], ls.map(function (c) {
        var n = c.nb_echeances || 3, e = etat(c);
        var barre = h("div", { style: "display:flex;align-items:center;gap:8px" }, [h("div", { style: "width:90px;height:6px;border-radius:9px;background:#EFEBE3;overflow:hidden" }, [h("i", { style: "display:block;height:100%;background:" + (e === "echec" ? "#B3261E" : "#2E6B3F") + ";width:" + Math.round(100 * c.echeances_payees / n) + "%" })]), c.echeances_payees + " / " + n]);
        return { donnee: c, cellules: [h("strong", { texte: c.email }), nomProduit(c.produit), barre, eur(c.total_paye || 0), eur(Math.max(0, n - c.echeances_payees) * c.montant),
          e === "cours" || e === "echec" ? prochaine(c) : "—",
          { cours: h("span", { classe: "pastille", texte: "En cours" }), echec: h("span", { classe: "pastille rouge", texte: "En échec" }), solde: h("span", { classe: "pastille vert", texte: "Soldé" }), rembourse: h("span", { classe: "pastille", texte: "Remboursé" }) }[e],
          c.stripe_abonnement ? h("a", { classe: "btn clair petit", href: "https://dashboard.stripe.com/subscriptions/" + encodeURIComponent(c.stripe_abonnement), target: "_blank", rel: "noopener", texte: "Stripe" }) : ""] };
      }), detail));
      zone.appendChild(h("p", { classe: "sous", texte: "« Prochaine » est estimée à un mois après la dernière échéance payée. En échec : la banque a refusé la dernière échéance ; tu reçois un mail, et Stripe réessaie." }));
    }
    function detail(c) {
      var n = c.nb_echeances || 3, e = etat(c), hist = Array.isArray(c.echeancier) ? c.echeancier : [];
      var tete = e === "cours" || e === "echec"
        ? "Prochain paiement : " + eur(c.montant) + " vers le " + prochaine(c) + " (paiement " + (c.echeances_payees + 1) + " sur " + n + ")" + (e === "echec" ? ". La dernière échéance a été refusée, Stripe réessaie." : ".")
        : e === "solde" ? "Soldé : les " + n + " échéances sont payées." : "Remboursé.";
      var lignes = hist.length ? hist.map(function (x, i) { return { donnee: x, cellules: ["Paiement " + (i + 1) + " sur " + n, dateCourte(x.date), h("span", { classe: "pastille vert", texte: "Payé" }), eur(x.montant)] }; })
        : [{ donnee: {}, cellules: [c.echeances_payees + " paiement" + (c.echeances_payees > 1 ? "s" : "") + " sur " + n, "—", h("span", { classe: "pastille vert", texte: "Payé" }), eur(c.total_paye || 0)] }];
      for (var k = Math.max(hist.length, c.echeances_payees); k < n && e !== "rembourse"; k++) lignes.push({ donnee: {}, cellules: ["Paiement " + (k + 1) + " sur " + n, "—", h("span", { classe: "pastille", texte: "À venir" }), eur(c.montant)] });
      fenetre("Échéancier : " + nomProduit(c.produit), h("div", {}, [
        h("p", { style: "margin:0 0 14px;padding:12px 14px;border-radius:10px;background:" + (e === "echec" ? "#FBEAEA" : "#F4F1EA"), texte: tete }),
        h("p", { classe: "sous", texte: c.email + " · commencé le " + dateCourte(c.created) + " · total " + eur(c.montant * n) }),
        tableau(["Échéance", "Date", "Statut", "Montant"], lignes),
        h("div", { classe: "pied" }, [c.membre ? h("a", { classe: "btn clair", href: "#eleve/" + c.membre, texte: "Fiche de l'élève" }) : null,
          c.stripe_abonnement ? h("a", { classe: "btn clair", href: "https://dashboard.stripe.com/subscriptions/" + encodeURIComponent(c.stripe_abonnement), target: "_blank", rel: "noopener", texte: "Ouvrir dans Stripe" }) : null])]));
    }
    filtre.addEventListener("change", dessiner);
    Promise.all([produits(), liste("commandes", { filtre: "mode = 'trois_fois' && (statut = 'payee' || statut = 'remboursee')", tri: "-created", par: 2000 })]).then(function (r) { tout = r[1].items; dessiner(); }).catch(erreur);
  }

  // ---------------- paniers abandonnés ----------------
  function vuePaniers() {
    var corps = page("Paniers abandonnés", "Les commandes commencées et pas payées (la page de paiement se ferme après 1 h).");
    var periode = h("select", { classe: "champ" }, [["30", "30 derniers jours"], ["7", "7 derniers jours"], ["90", "90 derniers jours"], ["365", "12 derniers mois"], ["0", "Depuis le début"]].map(function (o) { return h("option", { value: o[0], texte: o[1] }); }));
    var cartes = h("div", { classe: "cartes" }), zone = h("div", { classe: "bloc" }), reglage = h("div", { classe: "bloc" });
    corps.appendChild(h("div", { classe: "outils" }, [periode])); corps.appendChild(cartes); corps.appendChild(zone); corps.appendChild(reglage);
    var cmds = [];
    function dessiner() {
      var j = parseInt(periode.value, 10), depuis = j ? Date.now() - j * 86400000 : 0;
      var t = function (c) { return new Date(String(c.created).replace(" ", "T")).getTime(); };
      var payees = cmds.filter(function (c) { return c.statut === "payee"; });
      // un panier = un e-mail + un produit ; récupéré si la même personne a payé ce produit ensuite
      var vus = {}, paniers = [];
      cmds.filter(function (c) { return (c.statut === "annulee" || c.statut === "echouee") && c.email && t(c) >= depuis; }).forEach(function (c) {
        var k = c.email + "|" + c.produit;
        if (vus[k]) { if (c.relance_panier && !vus[k].c.relance_panier) vus[k].relance = c.relance_panier; vus[k].fois++; return; }
        var achat = payees.filter(function (x) { return x.email === c.email && x.produit === c.produit && t(x) >= t(c); })[0];
        vus[k] = { c: c, achat: achat, relance: c.relance_panier, fois: 1 }; paniers.push(vus[k]);
      });
      var recup = paniers.filter(function (x) { return x.achat; });
      var ca = recup.reduce(function (s, x) { return s + (x.achat.total_paye || x.achat.montant); }, 0);
      var perdu = paniers.filter(function (x) { return !x.achat; }).reduce(function (s, x) { return s + (x.c.prix_catalogue || x.c.montant) ; }, 0);
      vider(cartes);
      cartes.appendChild(carte("Paniers abandonnés", paniers.length));
      cartes.appendChild(carte("Récupérés", recup.length, paniers.length ? Math.round(100 * recup.length / paniers.length) + " %" : ""));
      cartes.appendChild(carte("CA récupéré", eur(ca)));
      cartes.appendChild(carte("Mails de relance", paniers.filter(function (x) { return x.relance; }).length));
      cartes.appendChild(carte("Encore en suspens", eur(perdu)));
      vider(zone);
      if (!paniers.length) { zone.appendChild(h("p", { classe: "vide", texte: "Aucun panier abandonné sur la période." })); return; }
      zone.appendChild(tableau(["Date", "Client", "Produit", "Montant", "Relance", "Résultat"], paniers.map(function (x) {
        return { donnee: x.c, cellules: [dateHeure(x.c.created), h("span", {}, [h("strong", { texte: x.c.email }), x.fois > 1 ? h("span", { classe: "pastille", texte: x.fois + " essais", style: "margin-left:8px" }) : null]), nomProduit(x.c.produit), eur(x.c.prix_catalogue || x.c.montant),
          x.relance ? dateCourte(x.relance) : "—",
          x.achat ? h("span", { classe: "pastille vert", texte: "Acheté le " + dateCourte(x.achat.created) }) : h("span", { classe: "pastille", texte: x.c.statut === "echouee" ? "Paiement échoué" : "Pas encore" })] };
      }), function (c) { if (c.membre) location.hash = "eleve/" + c.membre; }));
    }
    periode.addEventListener("change", dessiner);
    Promise.all([produits(), liste("commandes", { filtre: "statut = 'annulee' || statut = 'echouee' || statut = 'payee'", tri: "-created", par: 5000 }), lireReglages()]).then(function (r) {
      cmds = r[1].items; dessiner();
      var rg = r[2];
      if (rg.panier_relance) {
        var i = h("input", { type: "checkbox" }); i.checked = rg.panier_relance.valeur === true;
        i.addEventListener("change", function () { api("PATCH", "/api/collections/reglages/records/" + rg.panier_relance.id, { valeur: i.checked }).then(function () { toast(i.checked ? "Relance allumée" : "Relance éteinte"); }).catch(erreur); });
        reglage.appendChild(h("h2", { texte: "Mail de relance" }));
        reglage.appendChild(h("div", { classe: "interrupteur" }, [h("div", {}, [h("strong", { texte: "Envoyer un mail à la personne qui n'a pas fini sa commande" }),
          h("p", { texte: "1 h après, comme Podia. Un seul mail par semaine et par personne, jamais si elle a acheté entre-temps. Le lien ramène sur sa commande." })]), i]));
        reglage.appendChild(h("pre", { style: "white-space:pre-wrap;background:#F7F4EC;border-radius:10px;padding:14px;font:13px/1.6 Archivo,sans-serif;margin:12px 0 0",
          texte: "Objet : Ta commande t'attend\n\nSalam alaykoum,\n\nTu as commencé une commande sans aller au bout : OUSSOUL.\n\nSi c'est un souci de paiement ou une question, réponds à ce mail, je te réponds.\n\nSi tu veux la reprendre, elle est ici :\n(lien vers sa commande)\n\nIbn Jawad\nMuslim Life" }));
      }
    }).catch(erreur);
  }

  // ---------------- codes promo ----------------
  function lireReglages() { return liste("reglages").then(function (r) { var o = {}; r.items.forEach(function (x) { o[x.cle] = x; }); return o; }); }
  function vueCodes() {
    var corps = page("Codes promo", "Gérés ici, jamais dans Stripe : le site calcule la remise lui-même.", [
      h("button", { classe: "btn clair", type: "button", texte: "Exporter (CSV)", onclick: function () {
        Promise.all([produits(), liste("codes", { tri: "-created", par: 1000 })]).then(function (r) {
          var cel = function (x) { x = String(x == null ? "" : x); return /[;"\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
          var lignes = [["code", "type", "valeur", "utilisations", "max", "une_fois_par_client", "premiere_echeance", "debut", "fin", "produits", "actif"]].concat(r[1].items.map(function (c) {
            return [c.code, c.type, c.type === "montant" ? (c.valeur / 100).toFixed(2).replace(".", ",") : c.valeur, c.utilisations || 0, c.max_utilisations || "", c.un_par_client ? "oui" : "non", c.premiere_echeance ? "oui" : "non", String(c.debut || "").slice(0, 10), String(c.fin || "").slice(0, 10), (c.produits || []).map(nomProduit).join(" | ") || "tous", c.actif ? "oui" : "non"];
          }));
          var b = new Blob(["\ufeff" + lignes.map(function (l) { return l.map(cel).join(";"); }).join("\n")], { type: "text/csv;charset=utf-8" });
          var a = h("a", { href: URL.createObjectURL(b), download: "codes-promo-" + new Date().toISOString().slice(0, 10) + ".csv" }); document.body.appendChild(a); a.click(); a.remove();
        }).catch(erreur);
      } }),
      h("button", { classe: "btn", type: "button", texte: "Nouveau code", onclick: function () { editerCode(null); } })]);
    Promise.all([produits(), liste("codes", { tri: "-created" }), lireReglages()]).then(function (r) {
      var rg = r[2].codes_actifs;
      var interr = h("input", { type: "checkbox" }); interr.checked = rg && rg.valeur === true;
      interr.addEventListener("change", function () { api("PATCH", "/api/collections/reglages/records/" + rg.id, { valeur: interr.checked }).then(function () { toast(interr.checked ? "Codes allumés sur le site" : "Codes éteints"); }).catch(erreur); });
      corps.appendChild(h("div", { classe: "bloc", style: "border-color:#E3C77E;background:#FFFBEF" }, [h("div", { classe: "interrupteur" }, [
        h("div", {}, [h("strong", { texte: "Codes promo actifs sur le site" }), h("p", { texte: "Allumé : un champ « Code promo » apparaît au moment du paiement. La remise est calculée par le site." })]), interr])]));
      corps.appendChild(h("div", { classe: "bloc" }, [tableau(["Code", "Remise", "Produits", "Validité", "Utilisations", "Statut"], r[1].items.map(function (c) {
        return { donnee: c, cellules: [h("strong", { texte: c.code }), c.type === "pourcentage" ? c.valeur + " %" : eur(c.valeur), (c.produits || []).length ? c.produits.map(nomProduit).join(", ") : "Tous",
          (c.debut ? "du " + dateCourte(c.debut) + " " : "") + (c.fin ? "au " + dateCourte(c.fin) : (c.debut ? "" : "sans fin")), c.utilisations + (c.max_utilisations ? " / " + c.max_utilisations : ""),
          c.actif ? h("span", { classe: "pastille vert", texte: "Actif" }) : h("span", { classe: "pastille", texte: "Inactif" })] };
      }), editerCode)]));
    }).catch(erreur);
  }
  function editerCode(c) {
    produits().then(function (ps) {
      var v0 = c ? Object.assign({}, c) : { type: "pourcentage", actif: true };
      if (c && c.type === "montant") v0.valeur_e = c.valeur;
      formulaire(c ? "Code " + c.code : "Nouveau code", [
        { cle: "code", lib: "Code", aide: "majuscules, chiffres, - et _ · laisse vide pour en générer un" },
        { cle: "type", lib: "Type de remise", type: "select", options: [["pourcentage", "Pourcentage"], ["montant", "Montant fixe"]] },
        { cle: "valeur", lib: "Valeur", type: "nombre", aide: "en % ou en euros selon le type" },
        { cle: "max_utilisations", lib: "Utilisations max", type: "nombre", aide: "0 = illimité" },
        { cle: "un_par_client", lib: "Une seule fois par client", type: "case", aide: "une même adresse ne peut pas l'utiliser deux fois" },
        { cle: "premiere_echeance", lib: "Paiement en plusieurs fois : remise sur la 1re échéance seulement", type: "case", aide: "décoché : la remise est répartie sur toutes les échéances" },
        { cle: "debut", lib: "Début", type: "date" },
        { cle: "fin", lib: "Fin", type: "date" },
        { cle: "produits", lib: "Produits concernés", type: "multi", options: ps.filter(function (p) { return p.vente_en_ligne; }).map(function (p) { return [p.id, p.nom]; }), plein: true, aide: "aucun choisi = tous les produits" },
        { cle: "actif", lib: "Actif", type: "case" },
      ], Object.assign(v0, c && c.type === "montant" ? { valeur: c.valeur / 100 } : {}), function (v) {
        v.code = (v.code || "").trim().toUpperCase();
        if (!v.code) { var al = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", c8 = ""; var rnd = new Uint32Array(8); crypto.getRandomValues(rnd); for (var k = 0; k < 8; k++) c8 += al[rnd[k] % al.length]; v.code = "ML-" + c8; }
        if (!/^[A-Z0-9_-]{2,40}$/.test(v.code)) throw new Error("Code : 2 à 40 signes, lettres, chiffres, - ou _.");
        if (v.type === "montant") v.valeur = Math.round(v.valeur * 100);
        if (v.type === "pourcentage" && (v.valeur <= 0 || v.valeur > 100)) throw new Error("Pourcentage entre 1 et 100.");
        if (v.fin) v.fin = v.fin.replace("00:00:00", "23:59:59");
        return (c ? api("PATCH", "/api/collections/codes/records/" + c.id, v) : api("POST", "/api/collections/codes/records", v)).then(vueCodes);
      });
    });
  }

  // ---------------- affiliés ----------------
  function vueAffilies() {
    var corps = page("Affiliés", "Un lien par affilié ; la commission se calcule à chaque paiement.", [h("button", { classe: "btn", type: "button", texte: "Nouvel affilié", onclick: function () { editerAffilie(null); } })]);
    api("GET", "/api/ml/admin/affilies").then(function (r) {
      var reste = r.affilies.reduce(function (s, a) { return s + a.reste; }, 0);
      corps.appendChild(h("div", { classe: "cartes" }, [carte("Affiliés actifs", r.affilies.filter(function (a) { return a.actif; }).length), carte("Ventes apportées", r.affilies.reduce(function (s, a) { return s + a.ventes; }, 0)), carte("À verser", eur(reste)), carte("Lien valable", r.jours + " jours")]));
      corps.appendChild(h("div", { classe: "bloc" }, [tableau(["Affilié", "Lien", "Commission", "Ventes", "CA apporté", "Dû", "Versé", "Reste", ""], r.affilies.map(function (a) {
        var lien = SITE + "/?ref=" + a.code;
        return { donnee: a, cellules: [h("div", {}, [h("strong", { texte: a.nom }), h("div", { texte: a.email || "", style: "font-size:12px;color:#6B665E" })]),
          h("button", { classe: "btn clair petit", type: "button", texte: "Copier le lien", title: lien, onclick: function () { navigator.clipboard.writeText(lien).then(function () { toast("Lien copié : " + lien); }); } }),
          a.commission + " %", String(a.ventes), eur(a.ca), eur(a.du), eur(a.verse), h("strong", { texte: eur(a.reste) }),
          h("button", { classe: "btn petit", type: "button", texte: "Versement", disabled: !a.reste, onclick: function () { versement(a); } })] };
      }), editerAffilie)]));
    }).catch(erreur);
  }
  function editerAffilie(a) {
    formulaire(a ? a.nom : "Nouvel affilié", [
      { cle: "nom", lib: "Nom", plein: true }, { cle: "email", lib: "Adresse e-mail", type: "email" },
      { cle: "code", lib: "Code du lien", aide: "minuscules et tirets : site/?ref=code" }, { cle: "commission", lib: "Commission (%)", type: "nombre" },
      { cle: "note", lib: "Note", type: "texte", plein: true, lignes: 3 }, { cle: "actif", lib: "Actif", type: "case" },
    ], a || { actif: true, commission: 20 }, function (v) {
      v.code = v.code.toLowerCase();
      if (!/^[a-z0-9-]{2,40}$/.test(v.code)) throw new Error("Code : minuscules, chiffres et tirets.");
      return (a ? api("PATCH", "/api/collections/affilies/records/" + a.id, v) : api("POST", "/api/collections/affilies/records", v)).then(vueAffilies);
    });
  }
  function versement(a) {
    formulaire("Versement à " + a.nom, [{ cle: "montant", lib: "Montant versé", euros: true, aide: "Reste dû : " + eur(a.reste) }, { cle: "note", lib: "Note (moyen, date…)", plein: true }], { montant: a.reste }, function (v) {
      if (v.montant <= 0) throw new Error("Montant invalide.");
      return api("POST", "/api/collections/versements/records", { affilie: a.id, montant: v.montant, note: v.note }).then(vueAffilies);
    });
  }

  // ---------------- statistiques ----------------
  function vueStats(jours) {
    jours = parseInt(jours || "30", 10);
    var choix = h("select", { classe: "champ" }, [[7, "7 jours"], [30, "30 jours"], [90, "90 jours"], [365, "12 mois"]].map(function (o) { var op = h("option", { value: o[0], texte: o[1] }); if (o[0] === jours) op.selected = true; return op; }));
    choix.addEventListener("change", function () { location.hash = "stats/" + choix.value; });
    var corps = page("Statistiques", "Visites mesurées par le site lui-même, sans cookie ni adresse IP.", [choix]);
    api("GET", "/api/ml/admin/stats?jours=" + jours).then(function (r) {
      var ventes = r.serie.reduce(function (s, x) { return s + x.ventes; }, 0);
      corps.appendChild(h("div", { classe: "cartes" }, [carte("Visites", r.total), carte("Sur téléphone", r.total ? Math.round(100 * r.mobile / r.total) + " %" : "—"), carte("Ventes", ventes), carte("Taux d'achat", r.total ? (100 * ventes / r.total).toFixed(1).replace(".", ",") + " %" : "—")]));
      var pas = r.serie.length > 60 ? 7 : 1, groupes = [];
      for (var i = 0; i < r.serie.length; i += pas) { var g = r.serie.slice(i, i + pas); groupes.push({ jour: g[0].jour, visites: g.reduce(function (s, x) { return s + x.visites; }, 0), ventes: g.reduce(function (s, x) { return s + x.ventes; }, 0) }); }
      var max = Math.max.apply(null, groupes.map(function (g) { return g.visites; }).concat([1]));
      corps.appendChild(h("div", { classe: "bloc" }, [h("h2", { texte: "Visites " + (pas > 1 ? "par semaine" : "par jour") }), h("div", { classe: "barres", style: "gap:3px" }, groupes.map(function (g, k) {
        return h("div", { classe: "b", title: g.jour + " : " + g.visites + " visites, " + g.ventes + " ventes" }, [h("span", { texte: g.ventes ? g.ventes + "€" : "" }), h("i", { style: "height:" + Math.max(2, Math.round(130 * g.visites / max)) + "px" }), h("span", { texte: (k % Math.ceil(groupes.length / 8) === 0) ? new Date(g.jour + "T00:00:00Z").toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }) : "" })]);
      }))]));
      corps.appendChild(h("div", { classe: "grille2" }, [
        h("div", { classe: "bloc" }, [h("h2", { texte: "Pages les plus vues" }), tableau(["Page", "Visites"], r.pages.map(function (p) { return { donnee: p, cellules: [p.cle, String(p.n)] }; }))]),
        h("div", { classe: "bloc" }, [h("h2", { texte: "D'où viennent les visiteurs" }), tableau(["Source", "Visites"], r.sources.map(function (p) { return { donnee: p, cellules: [p.cle, String(p.n)] }; }))]),
      ]));
      corps.appendChild(h("div", { classe: "bloc" }, [h("h2", { texte: "Pages de vente : visites et achats" }), tableau(["Page", "Visites", "Ventes", "Taux"], r.conversion.map(function (c) { return { donnee: c, cellules: [c.page, String(c.visites), String(c.ventes), c.visites ? (100 * c.ventes / c.visites).toFixed(1).replace(".", ",") + " %" : "—"] }; }))]));
    }).catch(erreur);
  }

  // ---------------- réglages ----------------
  function nombreReglage(rg, cle, titre, texte, euros) {
    if (!rg[cle]) return null;
    var i = h("input", { classe: "champ", type: "number", min: "0", value: euros ? Math.round((rg[cle].valeur || 0) / 100) : rg[cle].valeur, style: "width:120px" });
    i.addEventListener("change", function () { var v = Math.max(0, parseInt(i.value, 10) || 0); api("PATCH", "/api/collections/reglages/records/" + rg[cle].id, { valeur: euros ? v * 100 : v }).then(function () { toast("Réglage enregistré"); }).catch(erreur); });
    return h("div", { classe: "interrupteur" }, [h("div", {}, [h("strong", { texte: titre }), h("p", { texte: texte })]), i]);
  }
  function vueReglages() {
    var corps = page("Réglages", "Ce qui change le fonctionnement du site.");
    lireReglages().then(function (rg) {
      function interr(cle, titre, texte) {
        var i = h("input", { type: "checkbox" }); i.checked = rg[cle] && rg[cle].valeur === true;
        i.addEventListener("change", function () { api("PATCH", "/api/collections/reglages/records/" + rg[cle].id, { valeur: i.checked }).then(function () { toast("Réglage enregistré"); }).catch(erreur); });
        return h("div", { classe: "interrupteur" }, [h("div", {}, [h("strong", { texte: titre }), h("p", { texte: texte })]), i]);
      }
      var jours = h("input", { classe: "champ", type: "number", min: "1", max: "365", value: rg.affiliation_jours ? rg.affiliation_jours.valeur : 30, style: "width:90px" });
      jours.addEventListener("change", function () { api("PATCH", "/api/collections/reglages/records/" + rg.affiliation_jours.id, { valeur: Math.max(1, Math.min(365, parseInt(jours.value, 10) || 30)) }).then(function () { toast("Réglage enregistré"); }).catch(erreur); });
      corps.appendChild(h("div", { classe: "bloc" }, [h("h2", { texte: "Ventes" }),
        interr("alerte_ventes", "Mail à chaque vente", "Un mail part vers les admins à chaque paiement reçu."),
        interr("cadeaux", "Offrir un produit", "Sur la page de commande : « C'est un cadeau ». L'accès s'ouvre au compte de la personne, qui reçoit un mail."),
        interr("codes_actifs", "Codes promo actifs sur le site", "Allumé : un champ « Code promo » apparaît au moment du paiement."),
        interr("avis_demandes", "Mails de demande d'avis", "Formations : quelques jours après l'achat. Coachings : à la fin du coaching. Un seul mail par commande."),
        interr("achats_recents", "Notifications d'achats sur le site", "Sur les pages de vente : visiteurs en ce moment, achats, renouvellements et inscriptions aux mails privés récents. Vrais chiffres seulement."),
        nombreReglage(rg, "achats_recents_jours", "Achats montrés : ceux des derniers jours", "Au-delà, aucune notification.", false),
        interr("achats_prenom", "Prénom de l'acheteur dans les notifications", "« Youssef a rejoint OUSSOUL ». Prénom seul, jamais le nom ni la ville. Éteint : « Un nouvel élève »."),
        nombreReglage(rg, "presence_seuil", "Présence : afficher à partir de", "« X personnes visitent le site en ce moment » n'apparaît qu'au-dessus de ce nombre de visiteurs réels (20 dernières minutes).", false),
        nombreReglage(rg, "avis_jours", "Jours avant la demande d'avis (formations)", "Le mail part ce nombre de jours après l'achat, à 9 h UTC.", false),
        nombreReglage(rg, "objectif_mois", "Objectif de chiffre d'affaires par mois (€)", "Jauge du Pilotage.", true),
        nombreReglage(rg, "places_premium", "Places Premium", "Élèves Premium au maximum (jauge du Pilotage).", false),
        h("div", { classe: "interrupteur" }, [h("div", {}, [h("strong", { texte: "Durée d'un lien d'affilié" }), h("p", { texte: "Jours pendant lesquels un visiteur venu par un lien reste attribué à l'affilié." })]), jours]),
      ]));
      // Espace membre : message d'accueil et liens utiles (Podia : « Accueil des membres », « Liens »)
      var bv = h("textarea", { classe: "champ", rows: 4, placeholder: "Ex. Salam alaykoum, bienvenue dans ton espace. Commence par la leçon 1…" }); bv.value = (rg.bienvenue && rg.bienvenue.valeur) || "";
      var li = h("textarea", { classe: "champ", rows: 3, placeholder: "YouTube | https://youtube.com/@…\nInstagram | https://instagram.com/…" });
      li.value = ((rg.liens_espace && rg.liens_espace.valeur) || []).map(function (x) { return x.titre + " | " + x.url; }).join("\n");
      corps.appendChild(h("div", { classe: "bloc" }, [h("h2", { texte: "Espace membre" }), h("div", { classe: "formulaire" }, [
        h("label", { classe: "plein" }, [h("span", { texte: "Message d'accueil (en haut de l'espace, vide = rien)" }), bv]),
        h("label", { classe: "plein" }, [h("span", { texte: "Liens utiles (un par ligne : titre | adresse https)" }), li]),
      ]), h("div", { classe: "pied" }, [h("button", { classe: "btn", type: "button", texte: "Enregistrer", onclick: function () {
        var liens = li.value.split("\n").map(function (l) { var p = l.split("|"); return { titre: (p[0] || "").trim(), url: (p[1] || "").trim() }; }).filter(function (x) { return x.titre && /^https:\/\//.test(x.url); });
        Promise.all([api("PATCH", "/api/collections/reglages/records/" + rg.bienvenue.id, { valeur: bv.value.trim() }), api("PATCH", "/api/collections/reglages/records/" + rg.liens_espace.id, { valeur: liens })]).then(function () { toast("Espace membre enregistré"); }).catch(erreur);
      } })])]));
      corps.appendChild(h("div", { classe: "bloc" }, [h("h2", { texte: "Outils" }),
        h("p", {}, ["Paiements, remboursements, factures : ", h("a", { href: "https://dashboard.stripe.com/", target: "_blank", rel: "noopener", texte: "tableau de bord Stripe" }), "."]),
        h("p", {}, ["Base de données complète (réglages des mails, sauvegardes) : par le tunnel SSH, ", h("code", { texte: "ssh -L 8095:127.0.0.1:8095 ubuntu@51.79.223.238" }), " puis http://localhost:8095/_/"]),
      ]));
    }).catch(erreur);
  }


  // ================= MLCORP (tableau de bord business, repris de l'app MLCORP) =================
  var APP_MLCORP = "https://claude.ai/artifact/WEHduUu7dviVuKa4AhdAvQ";
  var cacheMl = null;
  function mlcorp(force) { if (cacheMl && !force) return Promise.resolve(cacheMl); return api("GET", "/api/ml/admin/mlcorp").then(function (r) { cacheMl = r; return r; }); }
  function majDe(d) { return d && d.maj ? "Données du " + dateHeure(d.maj) : "Aucune donnée importée"; }
  function boutonsMl() {
    var imp = h("input", { type: "file", accept: "application/json", style: "display:none" });
    imp.addEventListener("change", function () {
      var f = imp.files[0]; if (!f) return;
      f.text().then(function (t) { return api("POST", "/api/ml/admin/mlcorp/import", JSON.parse(t)); })
        .then(function (r) { toast(r.docs + " documents et " + r.prospects + " prospects importés"); cacheMl = null; route(); }).catch(erreur);
    });
    return [imp, h("button", { classe: "btn clair", type: "button", texte: "Importer (JSON)", onclick: function () { imp.click(); } }),
      h("a", { classe: "btn clair", href: APP_MLCORP, target: "_blank", rel: "noopener", texte: "Ouvrir l'app MLCORP" })];
  }
  // L'app MLCORP elle-même (mlcorp.html) : importation du fichier préparé par Claude, par morceaux
  // (chaque envoi reste sous 1 Mo, la limite posée par Caddy).
  function vueImportMlcorp() {
    var corps = page("MLCORP", "L'app MLCORP complète, telle qu'elle tourne dans claude.ai : même page, mêmes données, mêmes écrans.",
      [h("a", { classe: "btn", href: "mlcorp.html", texte: "Ouvrir MLCORP" })]);
    var etat = h("p", { classe: "sous", texte: "" });
    var imp = h("input", { type: "file", accept: "application/json", style: "display:none" });
    function lots(items, max) {
      var out = [], cur = [], taille = 0;
      items.forEach(function (x) { var t = JSON.stringify(x).length; if (cur.length && taille + t > max) { out.push(cur); cur = []; taille = 0; } cur.push(x); taille += t; });
      if (cur.length) out.push(cur); return out;
    }
    imp.addEventListener("change", function () {
      var f = imp.files[0]; if (!f) return;
      etat.textContent = "Lecture du fichier…";
      f.text().then(function (t) {
        var b = JSON.parse(t);
        if (b.format !== "mlcorp-app-1" || typeof b.page !== "string") throw new Error("Ce fichier n'est pas une importation MLCORP.");
        var envois = [{ page: b.page }];
        lots(b.db || [], 600000).forEach(function (l) { envois.push({ db: l }); });
        lots(b.mcp || [], 600000).forEach(function (l) { envois.push({ mcp: l }); });
        var n = 0, tot = { db: 0, mcp: 0 };
        function suivant() {
          if (n >= envois.length) return tot;
          etat.textContent = "Envoi " + (n + 1) + " sur " + envois.length + "…";
          return api("POST", "/api/ml/admin/mlcorp/app-import", envois[n++]).then(function (r) { tot.db += r.db; tot.mcp += r.mcp; return suivant(); });
        }
        return suivant();
      }).then(function (tot) { etat.textContent = "Importé : la page, " + tot.db + " documents, " + tot.mcp + " réponses de connecteurs."; toast("MLCORP à jour"); })
        .catch(function (e) { etat.textContent = ""; erreur(e); });
      imp.value = "";
    });
    corps.appendChild(h("div", { classe: "carte" }, [
      h("p", { texte: "1. Claude te prépare le fichier « MLCORP import » (la page et ses données du jour)." }),
      h("p", { texte: "2. Tu l'importes ici. Rien n'est effacé : chaque document et chaque réponse est remplacé par sa version la plus récente." }),
      h("p", { texte: "3. Tu ouvres MLCORP. Ce que tu y écris (notes, météo, ordre des blocs) est enregistré sur le site." }),
      h("div", { classe: "outils" }, [imp, h("button", { classe: "btn", type: "button", texte: "Importer le fichier", onclick: function () { imp.click(); } })]),
      etat,
    ]));
  }
  function parMois(paires) { var o = {}; paires.forEach(function (p) { var k = String(p[0]).slice(0, 7); o[k] = (o[k] || 0) + (p[1] || 0); }); return Object.keys(o).sort().map(function (k) { return { mois: k, v: o[k] }; }); }
  function barresSimples(serie, fmt, etiquette) {
    var max = Math.max.apply(null, serie.map(function (x) { return x.v; }).concat([1]));
    return h("div", { classe: "barres" }, serie.map(function (x, k) {
      return h("div", { classe: "b", title: x.lib + " : " + fmt(x.v) }, [h("span", { texte: x.v ? fmt(x.v) : "" }), h("i", { style: "height:" + Math.max(2, Math.round(120 * x.v / max)) + "px" }), h("span", { texte: etiquette(x, k) })]);
    }));
  }
  function moisCourt(m) { return new Date(m + "-01T00:00:00Z").toLocaleDateString("fr-FR", { month: "short" }); }
  function jauge(lib, val, cible, fmt) {
    var pct = cible ? Math.min(100, Math.round(100 * val / cible)) : 0;
    return h("div", { classe: "carte" }, [h("div", { classe: "lib", texte: lib }), h("div", { classe: "val", texte: fmt(val) }),
      h("div", { style: "height:8px;border-radius:99px;background:#EFEBE3;margin:10px 0 6px;overflow:hidden" }, [h("div", { style: "height:100%;width:" + pct + "%;background:linear-gradient(90deg,#E3C77E,#BFA35A)" })]),
      h("div", { classe: "pt", texte: pct + " % de l'objectif (" + fmt(cible) + ")" })]);
  }

  function vuePilotage() {
    var corps = page("Pilotage", "Le tableau de bord de MLCORP : argent, objectif, canaux, prospects.", boutonsMl());
    mlcorp(true).then(function (r) {
      var d = r.docs, st = d.stats && d.stats.donnees, ct = d.compta && d.compta.donnees;
      var yt = st && st.youtube || {}, ig = st && st.instagram || {};
      var prospects = r.prospects;
      var chauds = prospects.filter(function (p) { return p.statut === "chaud"; }).length;
      var eleves = prospects.filter(function (p) { return p.statut === "eleve"; }).length;
      corps.appendChild(h("div", { classe: "cartes" }, [
        jauge("Objectif du mois (site)", r.site.ca_mois, r.site.objectif_mois, eur),
        jauge("Élèves Premium actifs", r.site.premium_actifs, r.site.places_premium, function (v) { return String(v); }),
        carte("Prospects chauds", chauds, eleves + " élèves suivis · " + prospects.length + " fiches"),
        carte("YouTube", yt.subscriberCount !== undefined ? yt.subscriberCount : "—", "abonnés · " + (yt.videoCount || 0) + " vidéos"),
        carte("Instagram", ig.profil ? ig.profil.followers_count : "—", "abonnés · " + (ig.profil ? ig.profil.media_count : 0) + " publications"),
      ]));
      corps.appendChild(h("p", { classe: "sous", texte: "L'objectif du mois et les élèves Premium viennent des ventes du site (Podia et les échéances en cours n'y sont pas encore). Relevé YouTube et Instagram : " + majDe(d.stats) + "." }));
      var blocs = [];
      if (yt.daily && yt.daily.length) {
        var vm = parMois(yt.daily.map(function (x) { return [x.day, x.views]; })).slice(-6);
        var am = parMois(yt.daily.map(function (x) { return [x.day, x.subscribersGained]; })).slice(-6);
        blocs.push(h("div", { classe: "bloc" }, [h("h2", { texte: "YouTube : vues par mois" }), barresSimples(vm.map(function (x) { return { lib: x.mois, v: x.v }; }), function (v) { return String(v); }, function (x) { return moisCourt(x.lib); }),
          h("p", { classe: "sous", style: "margin:12px 0 0", texte: "Abonnés gagnés : " + am.map(function (x) { return moisCourt(x.mois) + " +" + x.v; }).join(" · ") })]));
      }
      var reach = ig.insights && ig.insights.reach && ig.insights.reach.data && ig.insights.reach.data[0] ? ig.insights.reach.data[0].values : [];
      if (reach.length) {
        blocs.push(h("div", { classe: "bloc" }, [h("h2", { texte: "Instagram : comptes touchés par jour" }), barresSimples(reach.slice(-30).map(function (x) { return { lib: x.end_time.slice(0, 10), v: x.value }; }), function (v) { return String(v); }, function (x, k) { return k % 7 === 0 ? x.lib.slice(8, 10) + "/" + x.lib.slice(5, 7) : ""; })]));
      }
      if (blocs.length) corps.appendChild(h("div", { classe: "grille2" }, blocs));
      var cont = d.contenu && d.contenu.donnees;
      if (cont && cont.youtube && cont.youtube.top_videos_28d) {
        corps.appendChild(h("div", { classe: "bloc" }, [h("h2", { texte: "Vidéos YouTube les plus vues (28 jours)" }), tableau(["Vidéo", "Vues", "Minutes", "Abonnés"], (cont.youtube.top_videos_28d.videos || []).map(function (v) {
          return { donnee: v, cellules: [h("a", { href: "https://www.youtube.com/watch?v=" + encodeURIComponent(v.video), target: "_blank", rel: "noopener", texte: v.title || v.video }), String(v.views), String(v.estimatedMinutesWatched), "+" + (v.subscribersGained || 0)] };
        }))]));
      }
      if (ct && ct.profit_first) {
        var pf = ct.profit_first;
        corps.appendChild(h("div", { classe: "bloc" }, [h("h2", { texte: "Profit First (" + (pf.periode || "") + ")" }), h("div", { classe: "cartes", style: "margin:0" }, (pf.comptes || []).map(function (c) {
          return carte(c.nom, c.actuel + " %", "cible " + c.cible + " % · " + (c.montant || 0).toLocaleString("fr-FR") + " €");
        }))]));
      }
      if (!st && !ct && !prospects.length) corps.appendChild(h("div", { classe: "bloc" }, [h("p", { classe: "vide", texte: "Rien d'importé pour le moment." })]));
    }).catch(erreur);
  }

  var STATUTS = [["chaud", "Chauds", "rouge"], ["froid", "Froids", "bleu"], ["eleve", "Élèves", "vert"], ["out", "Out", ""]];
  function vueProspects() {
    var corps = page("Prospects", "Tes fiches, comme dans MLCORP. Ton statut et ta note font foi : une importation ne les écrase jamais.", boutonsMl().concat([h("button", { classe: "btn", type: "button", texte: "Nouveau prospect", onclick: function () { editerProspect(null); } })]));
    var rech = h("input", { classe: "champ", type: "search", placeholder: "Rechercher un nom", style: "min-width:240px" });
    var zone = h("div", { style: "display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px;align-items:start" });
    corps.appendChild(h("div", { classe: "outils" }, [rech])); corps.appendChild(zone);
    var tous = [];
    function dessiner() {
      var q = rech.value.trim().toLowerCase(); vider(zone);
      STATUTS.forEach(function (s) {
        var ls = tous.filter(function (p) { return (p.statut || "froid") === s[0] && (!q || p.nom.toLowerCase().indexOf(q) >= 0); });
        zone.appendChild(h("div", { classe: "bloc", style: "padding:16px;margin:0" }, [h("h2", {}, [s[1] + " ", h("span", { classe: "pastille " + s[2], texte: String(ls.length) })])].concat(ls.map(function (p) {
          var c = h("div", { style: "border:1px solid #E9E4DA;border-radius:12px;padding:12px 14px;margin-bottom:10px;cursor:pointer;background:#FDFCFA" }, [
            h("strong", { texte: p.nom }), p.statut_fixe ? h("span", { classe: "pastille or", texte: "ton statut", style: "margin-left:6px;font-size:11px" }) : null,
            h("div", { texte: (p.resume || p.origine || "").slice(0, 140), style: "font-size:13px;color:#6B665E;margin-top:4px" }),
            p.note ? h("div", { texte: "Ta note : " + p.note.slice(0, 120), style: "font-size:13px;margin-top:6px" }) : null,
          ]);
          c.addEventListener("click", function () { ficheProspect(p); });
          return c;
        }))));
      });
    }
    rech.addEventListener("input", dessiner);
    mlcorp(true).then(function (r) { tous = r.prospects; dessiner(); }).catch(erreur);
  }
  function ficheProspect(p) {
    var statut = h("select", { classe: "champ" }, STATUTS.map(function (s) { var o = h("option", { value: s[0], texte: s[1].replace(/s$/, "") }); if (s[0] === p.statut) o.selected = true; return o; }));
    var note = h("textarea", { classe: "champ", rows: 5, style: "font-family:Archivo,sans-serif;font-size:14px" }); note.value = p.note || "";
    var tel = h("input", { classe: "champ", value: p.tel || "" });
    var fermer;
    var wa = (p.tel || "").replace(/[^0-9]/g, "");
    var c = h("div", {}, [
      h("div", { classe: "formulaire" }, [
        h("label", {}, [h("span", { texte: "Statut" }), statut]),
        h("label", {}, [h("span", { texte: "Téléphone" }), tel]),
        h("label", { classe: "plein" }, [h("span", { texte: "Ta note" }), note]),
      ]),
      h("div", { style: "margin-top:16px;font-size:14px;line-height:1.6" }, [
        p.mail ? h("p", {}, ["E-mail : ", h("a", { href: "mailto:" + p.mail, texte: p.mail })]) : null,
        wa ? h("p", {}, [h("a", { href: "https://wa.me/" + wa, target: "_blank", rel: "noopener", texte: "Écrire sur WhatsApp" })]) : null,
        p.origine ? h("p", {}, [h("strong", { texte: "Origine : " }), p.origine]) : null,
        p.appel ? h("p", {}, [h("strong", { texte: "Appel Bilan : " }), p.appel]) : null,
        p.paiement ? h("p", {}, [h("strong", { texte: "Paiement : " }), p.paiement]) : null,
        p.resume ? h("p", {}, [h("strong", { texte: "Résumé : " }), p.resume]) : null,
        p.notes ? h("details", {}, [h("summary", { texte: "Historique (prospects_ml.md)" }), h("p", { texte: p.notes, style: "white-space:pre-wrap;color:#3A3733" })]) : null,
      ]),
      h("div", { classe: "pied" }, [
        h("button", { classe: "btn danger", type: "button", texte: "Supprimer", onclick: function () { confirmer("Supprimer la fiche de " + p.nom + " ?").then(function (ok) { if (ok) api("DELETE", "/api/collections/prospects/records/" + p.id).then(function () { fermer(); vueProspects(); }).catch(erreur); }); } }),
        h("button", { classe: "btn clair", type: "button", texte: "Fermer", onclick: function () { fermer(); } }),
        h("button", { classe: "btn", type: "button", texte: "Enregistrer", onclick: function () {
          var corpsMaj = { note: note.value, tel: tel.value.trim() };
          if (statut.value !== p.statut) { corpsMaj.statut = statut.value; corpsMaj.statut_fixe = true; }
          api("PATCH", "/api/collections/prospects/records/" + p.id, corpsMaj).then(function () { fermer(); toast("Fiche enregistrée"); vueProspects(); }).catch(erreur);
        } }),
      ]),
    ]);
    fermer = fenetre(p.nom, c, true);
  }
  function editerProspect() {
    formulaire("Nouveau prospect", [
      { cle: "nom", lib: "Nom", plein: true }, { cle: "statut", lib: "Statut", type: "select", options: STATUTS.map(function (s) { return [s[0], s[1]]; }) },
      { cle: "tel", lib: "Téléphone" }, { cle: "mail", lib: "E-mail", type: "email" }, { cle: "origine", lib: "D'où il vient", plein: true }, { cle: "note", lib: "Ta note", type: "texte", plein: true },
    ], { statut: "chaud" }, function (v) {
      if (!v.nom) throw new Error("Le nom est obligatoire.");
      v.ident = v.nom.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString(36);
      v.statut_fixe = true;
      return api("POST", "/api/collections/prospects/records", v).then(vueProspects);
    });
  }

  function vueRegistre(onglet) {
    onglet = onglet || "semaines";
    var corps = page("Registre", "Les semaines (météo du lundi) et les bilans du mois, comme dans MLCORP.", boutonsMl());
    var b1 = h("a", { classe: "btn petit" + (onglet === "semaines" ? "" : " clair"), href: "#registre/semaines", texte: "Semaines" });
    var b2 = h("a", { classe: "btn petit" + (onglet === "bilans" ? "" : " clair"), href: "#registre/bilans", texte: "Bilans du mois" });
    corps.appendChild(h("div", { classe: "outils" }, [b1, b2]));
    mlcorp(true).then(function (r) {
      var pref = onglet === "bilans" ? "bilan:" : "semaine:";
      var cles = Object.keys(r.docs).filter(function (k) { return k.indexOf(pref) === 0; }).sort().reverse();
      if (!cles.length) return corps.appendChild(h("div", { classe: "bloc" }, [h("p", { classe: "vide", texte: "Rien d'importé pour le moment." })]));
      cles.forEach(function (k) {
        var x = r.docs[k].donnees || {};
        if (onglet === "bilans") {
          var parties = [["resume", "En bref"], ["ventes", "Ventes"], ["prospects", "Prospects"], ["appels", "Appels Bilan"], ["audience", "Audience"], ["business", "Business"], ["sami", "Toi"]];
          corps.appendChild(h("div", { classe: "bloc" }, [h("h2", { texte: x.titre || k }), h("p", { classe: "sous", texte: "Écrit le " + (x.maj || "—") })].concat(parties.filter(function (p) { return x[p[0]]; }).map(function (p) {
            return h("div", { style: "margin-bottom:12px" }, [h("strong", { texte: p[1] }), h("p", { texte: x[p[0]], style: "margin:4px 0 0;line-height:1.6" })]);
          })).concat(x.decisions && x.decisions.length ? [h("strong", { texte: "Décisions" }), h("ol", {}, x.decisions.map(function (d) { return h("li", { texte: d, style: "margin:4px 0" }); }))] : [])));
        } else {
          corps.appendChild(h("details", { classe: "bloc", style: "padding:0" }, [
            h("summary", { style: "padding:18px 22px;cursor:pointer;list-style:none" }, [h("div", { texte: x.semaine || k, style: "font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:#6B665E;font-weight:600" }), h("div", { texte: x.titre || "", style: "font:24px/1.15 'Bebas Neue',sans-serif;letter-spacing:.03em;margin-top:4px" })]),
            h("div", { style: "padding:0 22px 20px" }, [
              h("p", { texte: x.texte || "", style: "white-space:pre-wrap;line-height:1.65" }),
              x.faits && x.faits.length ? tableau(["Fait", "Chiffre"], x.faits.map(function (f) { return { donnee: f, cellules: [f.k, f.v] }; })) : null,
              x.priorite ? h("p", {}, [h("strong", { texte: "Priorité : " }), x.priorite]) : null,
              h("p", { classe: "sous", texte: "Écrit le " + (x.ecrit_le || "—"), style: "margin:12px 0 0" }),
            ]),
          ]));
        }
      });
    }).catch(erreur);
  }

  function vueCompta() {
    var corps = page("Compta", "Charges fixes, postes et Profit First (fichier compta.json de MLCORP).", boutonsMl());
    mlcorp(true).then(function (r) {
      var c = r.docs.compta && r.docs.compta.donnees;
      if (!c) return corps.appendChild(h("div", { classe: "bloc" }, [h("p", { classe: "vide", texte: "Rien d'importé pour le moment." })]));
      var postes = {}; (c.postes || []).forEach(function (p) { postes[p.id] = p.nom; });
      var actifs = (c.fixes || []).filter(function (f) { return !f.fin || f.fin >= new Date().toISOString().slice(0, 7); });
      var total = actifs.reduce(function (s, f) { return s + (f.montant || 0); }, 0);
      corps.appendChild(h("p", { classe: "sous", texte: "Mis à jour le " + (c.maj || "—") + " · " + majDe(r.docs.compta) }));
      corps.appendChild(h("div", { classe: "cartes" }, [carte("Charges fixes / mois", total.toLocaleString("fr-FR") + " €", actifs.length + " lignes"),
        c.profit_first ? carte("Chiffre d'affaires", (c.profit_first.ca || 0).toLocaleString("fr-FR") + " €", c.profit_first.periode || "") : null,
        c.profit_first ? carte("Revenu réel / mois", (c.profit_first.revenu_reel_mois || 0).toLocaleString("fr-FR") + " €", "après coûts directs") : null]));
      corps.appendChild(h("div", { classe: "bloc" }, [h("h2", { texte: "Charges fixes" }), tableau(["Libellé", "Montant", "Poste", "Depuis", "Jusqu'à"], (c.fixes || []).map(function (f) {
        return { donnee: f, cellules: [f.libelle, (f.montant || 0).toLocaleString("fr-FR") + " €", postes[f.poste] || f.poste || "—", f.debut || "—", f.fin || "—"] };
      }))]));
      if (c.operations && c.operations.length) corps.appendChild(h("div", { classe: "bloc" }, [h("h2", { texte: "Opérations" }), tableau(["Date", "Libellé", "Montant", "Poste"], c.operations.map(function (o) { return { donnee: o, cellules: [o.date || "—", o.libelle || "—", (o.montant || 0).toLocaleString("fr-FR") + " €", postes[o.poste] || o.poste || "—"] }; }))]));
      if (c.profit_first) {
        var pf = c.profit_first;
        corps.appendChild(h("div", { classe: "bloc" }, [h("h2", { texte: "Profit First" }), tableau(["Compte", "Actuel", "Cible", "Montant"], (pf.comptes || []).map(function (x) { return { donnee: x, cellules: [x.nom, x.actuel + " %", x.cible + " %", (x.montant || 0).toLocaleString("fr-FR") + " €"] }; })),
          pf.regles && pf.regles.length ? h("ul", { style: "margin:16px 0 0;line-height:1.7" }, pf.regles.map(function (r2) { return h("li", { texte: r2 }); })) : null]));
      }
    }).catch(erreur);
  }

  // ---------------- démarrage ----------------
  // ---------------- compteurs du menu ----------------
  function majCompteurs() {
    api("GET", "/api/ml/admin/a-traiter").then(function (n) { poserCompteurs([["avis", n.avis], ["retractations", n.retractations], ["questions", n.questions]]); }).catch(function () {});
    api("POST", "/api/ml/admin/carnet", { action: "hf-liste" }).then(function (r) { poserCompteurs([["carnet", r.attente.length]]); }).catch(function () {});
  }
  function poserCompteurs(l) {
      l.forEach(function (x) {
        var a = cote && cote.querySelector('a[data-r="' + x[0] + '"]'); if (!a) return;
        var b = a.querySelector(".ml-n"); if (b) b.remove();
        if (x[1]) a.appendChild(h("span", { classe: "ml-n", texte: String(x[1]), style: "margin-left:auto;background:#B3261E;color:#fff;border-radius:99px;font:700 11px/18px Archivo,sans-serif;min-width:18px;text-align:center;padding:0 5px" }));
      });
  }

  // ---------------- Carnet de Suivi : qui a accès (21/12/2026) ----------------
  function vueCarnet() {
    var mail = h("input", { classe: "champ", type: "email", required: true, placeholder: "Adresse mail de l'élève", autocomplete: "off", style: "flex:2 1 240px" });
    var note = h("input", { classe: "champ", type: "text", maxlength: "200", placeholder: "Prénom (facultatif)", autocomplete: "off", style: "flex:1 1 150px" });
    var btn = h("button", { classe: "btn", type: "submit", texte: "Donner l'accès" });
    var copier = function (lib, url) { return h("button", { classe: "btn clair petit", type: "button", texte: lib, title: url, onclick: function () { navigator.clipboard.writeText(url).then(function () { toast("Lien copié"); }).catch(erreur); } }); };
    var corps = page("Carnet de Suivi", "Les élèves qui ont accès à l'app.");
    var form = h("form", { classe: "outils", style: "margin:0" }, [mail, note, btn]);
    corps.appendChild(h("div", { classe: "bloc" }, [form, h("div", { classe: "outils", style: "margin:14px 0 0" }, [
      copier("Copier le lien du Carnet", "https://carnet.muslimlifefitness.com")])]));
    var zone = h("div", { classe: "bloc" }, [h("p", { classe: "vide", texte: "Chargement…" })]);
    corps.appendChild(zone);
    // Hauts faits proposés par les élèves : valider (niveau modifiable) ou refuser.
    var zoneHf = h("div", {}); corps.insertBefore(zoneHf, zone);
    var NIV = { 1: "Niveau 1 (+1 000)", 2: "Niveau 2 (+10 000)", 3: "Niveau 3 (+100 000)" };
    function decider(a, decision, niveau, btns) {
      btns.forEach(function (b) { b.disabled = true; });
      api("POST", "/api/ml/admin/carnet", { action: "hf-decider", id: a.id, decision: decision, niveau: niveau })
        .then(function () { toast({ valider: "Haut fait validé", refuser: "Haut fait refusé", annuler: "Remis en attente" }[decision]); majCompteurs(); return chargerHf(); })
        .catch(function (e) { btns.forEach(function (b) { b.disabled = false; }); erreur(e); });
    }
    function qui(a) { return h("div", {}, [h("strong", { texte: a.pseudo || a.email }), a.pseudo ? h("div", { texte: a.email, style: "font-size:12px;color:#6B665E" }) : null]); }
    function chargerHf() {
      return api("POST", "/api/ml/admin/carnet", { action: "hf-liste" }).then(function (r) {
        vider(zoneHf);
        zoneHf.appendChild(h("div", { classe: "bloc" }, [h("h2", { texte: "Hauts faits à valider" }), tableau(["Élève", "Haut fait", "Niveau", "Proposé le", ""], r.attente.map(function (a) {
          var niv = h("select", { classe: "champ", "aria-label": "Niveau" }, [1, 2, 3].map(function (n) { var o = h("option", { value: String(n), texte: NIV[n] }); if (n === a.niveau) o.selected = true; return o; }));
          var ok = h("button", { classe: "btn petit", type: "button", texte: "Valider" }), non = h("button", { classe: "btn danger petit", type: "button", texte: "Refuser" });
          ok.addEventListener("click", function () { decider(a, "valider", +niv.value, [ok, non]); });
          non.addEventListener("click", function () { decider(a, "refuser", +niv.value, [ok, non]); });
          return { donnee: a, cellules: [qui(a), a.nom, niv, dateCourte(a.ajoute), h("div", { classe: "mini" }, [ok, non])] };
        }))]));
        if (r.traites.length) zoneHf.appendChild(h("div", { classe: "bloc" }, [h("h2", { texte: "Derniers hauts faits traités" }), tableau(["Élève", "Haut fait", "Niveau", "Décision", ""], r.traites.map(function (a) {
          var an = h("button", { classe: "btn clair petit", type: "button", texte: "Annuler" }); an.addEventListener("click", function () { decider(a, "annuler", a.niveau, [an]); });
          return { donnee: a, cellules: [qui(a), a.nom, NIV[a.niveau] || "", h("span", { classe: "pastille " + (a.etat === "valide" ? "vert" : "rouge"), texte: a.etat === "valide" ? "Validé" : "Refusé" }), an] };
        }))]));
      });
    }
    chargerHf().catch(erreur);
    // Clashs de clans : création seulement pour l'instant (21/12/2026).
    var zoneEv = h("div", { classe: "bloc" }); corps.insertBefore(zoneEv, zone);
    function carnet(o) { return api("POST", "/api/ml/admin/carnet", o); }
    function editerClash(c) {
      formulaire(c ? c.nom : "Nouveau clash", [
        { cle: "nom", lib: "Nom", plein: true },
        { cle: "genre", lib: "Clans", type: "select", options: [["frere", "Frères"], ["soeur", "Sœurs"]] },
        { cle: "points", lib: "Points du clan gagnant", type: "nombre" },
        { cle: "debut", lib: "Début", type: "date" },
        { cle: "fin", lib: "Fin (incluse)", type: "date" },
      ], c || {}, function (v) {
        v.debut = v.debut.slice(0, 10); v.fin = v.fin.slice(0, 10);
        return carnet({ action: "ev-enregistrer", id: c ? c.id : "", evenement: v }).then(chargerEv);
      });
    }
    function chargerEv() {
      return carnet({ action: "ev-liste" }).then(function (r) {
        var n = new Date(), auj = new Date(n - n.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
        vider(zoneEv);
        zoneEv.appendChild(h("div", { classe: "entete", style: "align-items:center;margin-bottom:8px" }, [h("h2", { texte: "Clashs de clans", style: "margin:0" }),
          h("button", { classe: "btn petit", type: "button", texte: "Créer un clash", onclick: function () { editerClash(null); } })]));
        zoneEv.appendChild(tableau(["Clash", "Clans", "Période", "Points", "Statut", ""], r.items.map(function (c) {
          var st = c.fin < auj ? ["Terminé", ""] : c.debut > auj ? ["À venir", "or"] : ["En cours", "vert"];
          return { donnee: c, cellules: [h("strong", { texte: c.nom }), c.genre === "soeur" ? "Sœurs" : "Frères",
            dateCourte(c.debut + "T12:00:00") + " → " + dateCourte(c.fin + "T12:00:00"), "+" + c.points.toLocaleString("fr-FR"),
            h("span", { classe: "pastille " + st[1], texte: st[0] }),
            h("div", { classe: "mini" }, [
              h("button", { classe: "btn clair petit", type: "button", texte: "Modifier", onclick: function () { editerClash(c); } }),
              h("button", { classe: "btn danger petit", type: "button", texte: "Supprimer", onclick: function () {
                confirmer("Supprimer le clash « " + c.nom + " » ?").then(function (ok) { if (ok) return carnet({ action: "ev-supprimer", id: c.id }).then(chargerEv); }).catch(erreur);
              } })])] };
        })));
      });
    }
    chargerEv().catch(erreur);
    function charger() {
      return api("POST", "/api/ml/admin/carnet", { action: "liste" }).then(function (r) {
        vider(zone).appendChild(tableau(["Élève", "Ajouté le", "Statut", ""], r.items.map(function (a) {
          return { donnee: a, cellules: [
            h("div", {}, [h("strong", { texte: a.note || a.email }), a.note ? h("div", { texte: a.email, style: "font-size:12px;color:#6B665E" }) : null]),
            dateCourte(a.ajoute),
            h("span", { classe: "pastille " + (a.connecte ? "vert" : "or"), texte: a.connecte ? "Connecté" : "Pas encore connecté" }),
            a.connecte ? "" : h("button", { classe: "btn danger petit", type: "button", texte: "Retirer", onclick: function () {
              confirmer("Retirer l'accès de " + a.email + " ?", "Retirer").then(function (ok) { if (ok) return api("POST", "/api/ml/admin/carnet", { action: "retirer", email: a.email }).then(charger); }).catch(erreur);
            } })] };
        })));
      });
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault(); btn.disabled = true;
      api("POST", "/api/ml/admin/carnet", { action: "ajouter", email: mail.value.trim(), note: note.value.trim() })
        .then(function () { toast("Accès donné à " + mail.value.trim()); form.reset(); return charger(); })
        .catch(erreur).then(function () { btn.disabled = false; });
    });
    charger().catch(function (e) { vider(zone).appendChild(h("p", { classe: "vide", texte: e.message })); });
  }

  // ---------------- campagnes ----------------
  function vueCampagnes() {
    var corps = page("Campagnes", "Une remise sur une période : bandeau sur tout le site, prix barrés, prix de référence des 30 jours calculé seul.", [h("button", { classe: "btn", type: "button", texte: "Nouvelle campagne", onclick: function () { editerCampagne(null); } })]);
    Promise.all([produits(), liste("campagnes", { tri: "-debut" })]).then(function (r) {
      corps.appendChild(h("div", { classe: "bloc", style: "border-color:#E3C77E;background:#FFFBEF" }, [h("p", { style: "margin:0", texte: "Règle des annonces de réduction : le prix barré affiché à côté de la remise est le prix le plus bas pratiqué pendant les 30 jours avant la campagne. Le site le calcule depuis l'historique des prix, rien à faire. Sans produit choisi, la campagne vaut pour toutes les formations." })]));
      var now = new Date();
      corps.appendChild(h("div", { classe: "bloc" }, [tableau(["Campagne", "Remise", "Produits", "Période", "Statut"], r[1].items.map(function (c) {
        var d = new Date(String(c.debut).replace(" ", "T")), f = new Date(String(c.fin).replace(" ", "T"));
        var enCours = c.actif && d <= now && f >= now;
        return { donnee: c, cellules: [h("strong", { texte: c.titre }), "-" + c.pourcentage + " %", (c.produits || []).length ? c.produits.map(nomProduit).join(", ") : "Toutes les formations",
          dateCourte(c.debut) + " → " + dateCourte(c.fin), enCours ? h("span", { classe: "pastille vert", texte: "En cours" }) : (c.actif && d > now ? h("span", { classe: "pastille or", texte: "Programmée" }) : h("span", { classe: "pastille", texte: c.actif ? "Terminée" : "Éteinte" }))] };
      }), editerCampagne)]));
    }).catch(erreur);
  }
  function editerCampagne(c) {
    produits().then(function (ps) {
      formulaire(c ? c.titre : "Nouvelle campagne", [
        { cle: "titre", lib: "Nom (affiché aux clients)", ph: "Offre de lancement" },
        { cle: "badge", lib: "Badge", ph: "-30 %" },
        { cle: "pourcentage", lib: "Remise (%)", type: "nombre" },
        { cle: "message", lib: "Message du bandeau", plein: true, ph: "MUNDABIT à prix de lancement" },
        { cle: "debut", lib: "Début", type: "date" },
        { cle: "fin", lib: "Fin (incluse)", type: "date" },
        { cle: "produits", lib: "Produits concernés", type: "multi", options: ps.filter(function (p) { return p.vente_en_ligne && p.prix > 0; }).map(function (p) { return [p.id, p.nom]; }), plein: true, aide: "aucun choisi = toutes les formations" },
        { cle: "actif", lib: "Allumée", type: "case" },
      ], c || { actif: true }, function (v) {
        if (!(v.pourcentage >= 1 && v.pourcentage <= 90)) throw new Error("Remise entre 1 et 90 %.");
        if (!v.debut || !v.fin) throw new Error("Début et fin obligatoires.");
        v.fin = v.fin.replace("00:00:00", "23:59:59");
        return (c ? api("PATCH", "/api/collections/campagnes/records/" + c.id, v) : api("POST", "/api/collections/campagnes/records", v)).then(vueCampagnes);
      });
    });
  }

  // ---------------- upsells ----------------
  function vueUpsells() {
    var corps = page("Upsells", "Au moment de payer un produit, le client peut cocher un autre produit à un prix réservé à cette commande.", [h("button", { classe: "btn", type: "button", texte: "Nouvel upsell", onclick: function () { editerUpsell(null); } })]);
    Promise.all([produits(), liste("upsells", { tri: "ordre,created" }), liste("commandes", { filtre: "upsell = true && statut = 'payee'", par: 5000 })]).then(function (r) {
      var ventes = {}, ca = {};
      r[2].items.forEach(function (c) { ventes[c.produit] = (ventes[c.produit] || 0) + 1; ca[c.produit] = (ca[c.produit] || 0) + (c.total_paye || c.montant); });
      corps.appendChild(h("div", { classe: "cartes" }, [carte("Upsells actifs", r[1].items.filter(function (u) { return u.actif; }).length), carte("Ventes en upsell", r[2].items.length), carte("CA des upsells", eur(r[2].items.reduce(function (s, c) { return s + (c.total_paye || c.montant); }, 0)))]));
      corps.appendChild(h("div", { classe: "bloc" }, [tableau(["Quand on achète", "On propose", "Prix réservé", "Prix normal", "Ventes", "Statut"], r[1].items.map(function (u) {
        var pr = (cacheProduits || []).filter(function (x) { return x.id === u.propose; })[0];
        return { donnee: u, cellules: [h("strong", { texte: nomProduit(u.declencheur) }), nomProduit(u.propose), eur(u.prix), pr ? eur(pr.prix) : "—",
          String(ventes[u.propose] || 0), u.actif ? h("span", { classe: "pastille vert", texte: "Actif" }) : h("span", { classe: "pastille", texte: "Éteint" })] };
      }), editerUpsell)]));
      corps.appendChild(h("p", { classe: "sous", texte: "Les upsells se paient en une fois, avec le produit principal. Un produit que le client a déjà n'est jamais proposé." }));
    }).catch(erreur);
  }
  function editerUpsell(u) {
    produits().then(function (ps) {
      var vendus = ps.filter(function (p) { return p.vente_en_ligne && p.prix > 0; }).map(function (p) { return [p.id, p.nom + " (" + eur(p.prix) + ")"]; });
      formulaire(u ? "Modifier l'upsell" : "Nouvel upsell", [
        { cle: "declencheur", lib: "Quand le client achète", type: "select", options: vendus },
        { cle: "propose", lib: "On lui propose", type: "select", options: vendus },
        { cle: "prix", lib: "Prix réservé (€)", euros: true, aide: "Plus bas que le prix normal : le site affiche la remise en %." },
        { cle: "ordre", lib: "Ordre", type: "nombre" },
        { cle: "texte", lib: "Phrase sous le titre", type: "texte", lignes: 2, plein: true, aide: "Ex. Le complément parfait pour passer à l'action." },
        { cle: "actif", lib: "Actif", type: "case" },
      ], u || { actif: true, ordre: 10, declencheur: vendus[0] && vendus[0][0], propose: vendus[1] && vendus[1][0] }, function (v) {
        if (v.declencheur === v.propose) throw new Error("Choisis deux produits différents.");
        if (v.prix < 100) throw new Error("Prix réservé : 1 € minimum.");
        return (u ? api("PATCH", "/api/collections/upsells/records/" + u.id, v) : api("POST", "/api/collections/upsells/records", v)).then(vueUpsells);
      });
    });
  }

  // ---------------- e-mails : mails groupés + séquence de bienvenue (18/12/2026) ----------------
  // Envoyés par le site lui-même (serveur mail des réglages), au rythme « envoi_par_heure ». Pas de pixel de suivi : site sans traceur.
  function vueEmails() {
    var corps = page("E-mails", "Mails privés envoyés par le site, par Brevo. Chaque mail porte un lien de désinscription en un clic.", [h("button", { classe: "btn", type: "button", texte: "Nouveau mail", onclick: function () { editerEnvoi(null); } })]);
    Promise.all([liste("envois", { tri: "-created", par: 200 }), lireReglages(), liste("abonnes", { filtre: "desabonne != true", par: 1 })]).then(function (r) {
      var envs = r[0].items, rg = r[1];
      var parHeure = (rg.envoi_par_heure && rg.envoi_par_heure.valeur) || 150;
      corps.appendChild(h("div", { classe: "cartes" }, [carte("Abonnés actifs", r[2].totalItems), carte("Mails envoyés", envs.reduce(function (s, x) { return s + (x.envoyes || 0); }, 0)), carte("Rythme", parHeure + " / heure", "envoyés par Brevo")]));
      corps.appendChild(h("div", { classe: "bloc" }, [h("h2", { texte: "Mails groupés" }), tableau(["Objet", "Cible", "Statut", "Envoyés", "Date", ""], envs.map(function (x) {
        var st = x.statut === "en_cours" ? "En cours" : x.statut === "fini" ? "Envoyé" : "Brouillon";
        return { donnee: x, cellules: [h("strong", { texte: x.objet }), libelleCible(x.cible), st, (x.envoyes || 0) + " / " + (x.total || "—") + (x.erreurs ? " · " + x.erreurs + " erreur(s)" : ""), dateCourte(x.lance_le || x.created),
          x.statut === "en_cours" ? h("button", { classe: "btn clair petit", type: "button", texte: "Arrêter", onclick: function (ev) { ev.stopPropagation(); if (confirm("Arrêter l'envoi ? Ceux qui n'ont pas encore reçu le mail ne le recevront pas.")) api("POST", "/api/ml/admin/envois/" + x.id + "/arreter").then(vueEmails).catch(erreur); } }) : null] };
      }), function (x) { editerEnvoi(x); })]));
      corps.appendChild(blocBienvenue(rg));
      if (envs.some(function (x) { return x.statut === "en_cours"; })) setTimeout(function () { if (location.hash === "#emails") vueEmails(); }, 30000);
    }).catch(erreur);
  }
  var cacheEtiquettes = null;
  function libelleCible(c) {
    c = c || {}; var t = [];
    var nom = function (id) { var p = (cacheProduits || []).filter(function (x) { return x.id === id; })[0]; return p ? p.nom : "un produit"; };
    if (c.produit) t.push("élèves de " + nom(c.produit));
    if (c.sans_produit) t.push("sans " + nom(c.sans_produit));
    if (c.etiquette) t.push("étiquette « " + c.etiquette + " »");
    return t.length ? "Abonnés : " + t.join(", ") : "Tous les abonnés";
  }
  function editerEnvoi(x) {
    produits().then(function (ps) {
      var opts = [["", "—"]].concat(ps.map(function (p) { return [p.id, p.nom]; }));
      var c = (x && x.cible) || {};
      var dejaParti = x && x.statut && x.statut !== "brouillon";
      var objet = h("input", { classe: "champ", maxlength: "200" }); objet.value = x ? x.objet : "";
      var texte = h("textarea", { classe: "champ", rows: 14, style: "font-family:Archivo,sans-serif;font-size:14px" }); texte.value = x ? x.texte : "";
      var selP = h("select", { classe: "champ" }, opts.map(function (o) { var op = h("option", { value: o[0], texte: o[1] }); if (o[0] === (c.produit || "")) op.selected = true; return op; }));
      var selS = h("select", { classe: "champ" }, opts.map(function (o) { var op = h("option", { value: o[0], texte: o[1] }); if (o[0] === (c.sans_produit || "")) op.selected = true; return op; }));
      var etiq = h("input", { classe: "champ", placeholder: "facultatif" }); etiq.value = c.etiquette || "";
      var compte = h("p", { classe: "sous" });
      var cible = function () { var o = {}; if (selP.value) o.produit = selP.value; if (selS.value) o.sans_produit = selS.value; if (etiq.value.trim()) o.etiquette = etiq.value.trim(); return o; };
      var recompter = function () { compte.textContent = "…"; api("POST", "/api/ml/admin/envois/compte", { cible: cible() }).then(function (r) { compte.textContent = r.total + " abonné" + (r.total > 1 ? "s" : "") + " recevront ce mail."; }).catch(function (e) { compte.textContent = e.message; }); };
      [selP, selS].forEach(function (i) { i.addEventListener("change", recompter); }); etiq.addEventListener("change", recompter);
      if (dejaParti) [objet, texte, selP, selS, etiq].forEach(function (i) { i.disabled = true; });
      var fermer;
      var enregistrer = function () {
        if (!objet.value.trim() || !texte.value.trim()) return Promise.reject(new Error("Objet et texte obligatoires."));
        var v = { objet: objet.value.trim(), texte: texte.value.replace(/\s+$/, ""), cible: cible(), statut: "brouillon" };
        return (x ? api("PATCH", "/api/collections/envois/records/" + x.id, v) : api("POST", "/api/collections/envois/records", v)).then(function (r) { x = r; return r; });
      };
      var bTest = h("button", { classe: "btn clair", type: "button", texte: "M'envoyer un test", onclick: function () { (dejaParti ? Promise.resolve(x) : enregistrer()).then(function (r) { return api("POST", "/api/ml/admin/envois/" + r.id + "/test"); }).then(function (r) { toast("Test envoyé à " + r.a); }).catch(erreur); } });
      var bSave = h("button", { classe: "btn clair", type: "button", texte: "Enregistrer le brouillon", onclick: function () { enregistrer().then(function () { toast("Brouillon enregistré"); fermer(); vueEmails(); }).catch(erreur); } });
      var bGo = h("button", { classe: "btn", type: "button", texte: "Envoyer", onclick: function () {
        enregistrer().then(function (r) { return api("POST", "/api/ml/admin/envois/compte", { cible: r.cible }).then(function (n) { return [r, n.total]; }); }).then(function (a) {
          if (!a[1]) throw new Error("Personne ne correspond à cette cible.");
          if (!confirm("Envoyer « " + a[0].objet + " » à " + a[1] + " abonné" + (a[1] > 1 ? "s" : "") + " ? Ça ne s'annule pas une fois parti.")) return;
          return api("POST", "/api/ml/admin/envois/" + a[0].id + "/lancer").then(function (r) { toast("C'est parti : " + r.total + " mails, environ " + r.minutes + " min"); fermer(); vueEmails(); });
        }).catch(erreur);
      } });
      var contenu = h("div", {}, [
        h("div", { classe: "formulaire" }, [
          h("label", { classe: "plein" }, [h("span", { texte: "Objet" }), objet]),
          h("label", { classe: "plein" }, [h("span", { texte: "Texte" }), texte, h("span", { classe: "aide", texte: "Texte simple : les sauts de ligne sont gardés, les liens deviennent cliquables. {site} devient l'adresse du site. Le lien de désinscription s'ajoute tout seul en bas." })]),
          h("label", {}, [h("span", { texte: "Seulement les élèves de" }), selP]),
          h("label", {}, [h("span", { texte: "Sauf ceux qui ont" }), selS]),
          h("label", {}, [h("span", { texte: "Étiquette d'élève" }), etiq]),
        ]), compte,
        h("div", { classe: "pied" }, dejaParti ? [bTest] : [bTest, bSave, bGo]),
      ]);
      fermer = fenetre(x ? (dejaParti ? "Mail envoyé" : "Modifier le mail") : "Nouveau mail", contenu, true);
      recompter();
    });
  }
  function blocBienvenue(rg) {
    var mails = (rg.bienvenue_mails && Array.isArray(rg.bienvenue_mails.valeur)) ? rg.bienvenue_mails.valeur.slice() : [];
    var actif = !!(rg.bienvenue_active && rg.bienvenue_active.valeur === true);
    var b = h("div", { classe: "bloc" });
    var dessiner = function () {
      vider(b);
      var interr = h("input", { type: "checkbox" }); interr.checked = actif;
      interr.addEventListener("change", function () {
        var maj = [api("PATCH", "/api/collections/reglages/records/" + rg.bienvenue_active.id, { valeur: interr.checked })];
        if (interr.checked && !(rg.bienvenue_depuis && rg.bienvenue_depuis.valeur)) { var d = new Date().toISOString().replace("T", " "); rg.bienvenue_depuis.valeur = d; maj.push(api("PATCH", "/api/collections/reglages/records/" + rg.bienvenue_depuis.id, { valeur: d })); }
        Promise.all(maj).then(function () { actif = interr.checked; toast(actif ? "Séquence allumée : seuls les nouveaux inscrits la reçoivent" : "Séquence éteinte"); }).catch(erreur);
      });
      b.appendChild(h("h2", { texte: "Séquence de bienvenue" }));
      b.appendChild(h("p", { classe: "sous", texte: "Envoyée aux nouveaux inscrits aux mails privés, à partir du jour où elle est allumée. Les abonnés déjà inscrits et les contacts importés ne la reçoivent pas." }));
      b.appendChild(h("label", { classe: "case" }, [interr, h("span", { texte: "Séquence allumée" })]));
      b.appendChild(tableau(["Jour", "Objet", ""], mails.map(function (m, i) {
        return { donnee: i, cellules: ["J+" + (m.jours || 0), h("strong", { texte: m.objet }), h("button", { classe: "btn clair petit", type: "button", texte: "Retirer", onclick: function (ev) { ev.stopPropagation(); if (!confirm("Retirer ce mail de la séquence ?")) return; mails.splice(i, 1); sauver(); } })] };
      }), function (i) { editerMailBienvenue(i); }));
      b.appendChild(h("div", { classe: "pied" }, [h("button", { classe: "btn clair", type: "button", texte: "Ajouter un mail", onclick: function () { editerMailBienvenue(-1); } })]));
    };
    var sauver = function () { mails.sort(function (a, c) { return (a.jours || 0) - (c.jours || 0); }); return api("PATCH", "/api/collections/reglages/records/" + rg.bienvenue_mails.id, { valeur: mails }).then(function () { toast("Séquence enregistrée"); dessiner(); }); };
    var editerMailBienvenue = function (i) {
      formulaire(i < 0 ? "Nouveau mail de bienvenue" : "Mail de bienvenue", [
        { cle: "jours", lib: "Envoyé au jour (J+)", type: "nombre", aide: "0 = dans l'heure qui suit l'inscription" },
        { cle: "objet", lib: "Objet", plein: true },
        { cle: "texte", lib: "Texte", type: "texte", lignes: 12, plein: true },
      ], i < 0 ? { jours: mails.length ? (mails[mails.length - 1].jours || 0) + 2 : 0 } : mails[i], function (v) {
        if (!v.objet || !v.texte) throw new Error("Objet et texte obligatoires.");
        var m = { jours: Math.max(0, Math.round(v.jours || 0)), objet: v.objet, texte: v.texte };
        if (i < 0) mails.push(m); else mails[i] = m;
        return sauver();
      }, true);
    };
    dessiner();
    return b;
  }

  // ---------------- questions des élèves (sous les leçons, réponses privées) ----------------
  function vueQuestions() {
    var corps = page("Questions", "Les questions posées sous les leçons. Ta réponse part par mail et reste visible sous la leçon, pour cet élève seulement.");
    var filtre = h("select", { classe: "champ" }, [["attente", "Sans réponse"], ["", "Toutes"]].map(function (o) { return h("option", { value: o[0], texte: o[1] }); }));
    var zone = h("div", { classe: "bloc" }); corps.appendChild(h("div", { classe: "outils" }, [filtre])); corps.appendChild(zone);
    function charger() {
      Promise.all([produits(), liste("questions", { filtre: filtre.value ? "reponse = ''" : "", tri: "-created", par: 500, expand: "lecon,membre" })]).then(function (r) {
        vider(zone);
        if (!r[1].items.length) { zone.appendChild(h("p", { classe: "vide", texte: filtre.value ? "Aucune question en attente." : "Aucune question." })); return; }
        r[1].items.forEach(function (q) {
          var x = q.expand || {}, rep = h("textarea", { classe: "champ", rows: 3, placeholder: "Ta réponse…", style: "font-family:Archivo,sans-serif;font-size:14px" }); rep.value = q.reponse || "";
          zone.appendChild(h("div", { style: "padding:14px 0;border-bottom:1px solid #EFEBE3;display:grid;gap:8px" }, [
            h("div", { style: "font-size:13px;color:#6B665E" }, [dateHeure(q.created), " · ", nomProduit(q.produit), " · ", (x.lecon && x.lecon.titre) || "", " · ",
              x.membre ? h("a", { href: "#eleve/" + x.membre.id, texte: x.membre.nom || x.membre.email }) : ""]),
            h("p", { texte: q.texte, style: "margin:0;white-space:pre-line;font-weight:600" }), rep,
            h("div", { classe: "mini" }, [q.repondue_le ? h("span", { classe: "pastille vert", texte: "Répondu le " + dateCourte(q.repondue_le) }) : null,
              h("button", { classe: "btn petit", type: "button", texte: q.reponse ? "Modifier et renvoyer" : "Répondre", onclick: function () {
                api("POST", "/api/ml/admin/questions/" + q.id + "/repondre", { reponse: rep.value }).then(function () { toast("Réponse envoyée"); majCompteurs(); charger(); }).catch(erreur);
              } }),
              h("button", { classe: "btn danger petit", type: "button", texte: "Supprimer", onclick: function () { confirmer("Supprimer cette question ?").then(function (ok) { if (ok) api("DELETE", "/api/collections/questions/records/" + q.id).then(function () { majCompteurs(); charger(); }).catch(erreur); }); } })])]));
        });
      }).catch(erreur);
    }
    filtre.addEventListener("change", charger); charger();
  }

  // ---------------- avis ----------------
  function vueAvis() {
    var corps = page("Avis", "Les avis des élèves, publiés sur la page de vente seulement si tu les valides.");
    Promise.all([produits(), liste("avis", { tri: "-created", expand: "membre" })]).then(function (r) {
      var maj = function (a, statut) { api("PATCH", "/api/collections/avis/records/" + a.id, { statut: statut }).then(function () { toast(statut === "publie" ? "Avis publié" : "Avis retiré"); majCompteurs(); vueAvis(); }).catch(erreur); };
      corps.appendChild(h("div", { classe: "bloc" }, [tableau(["Date", "Produit", "Note", "Avis", "De", "Statut", ""], r[1].items.map(function (a) {
        return { donnee: a, cellules: [dateCourte(a.created), nomProduit(a.produit), "★".repeat(a.note || 0), h("span", { texte: a.texte, style: "white-space:normal;display:block;max-width:420px" }),
          (a.prenom || "") + (a.expand && a.expand.membre ? " · " + a.expand.membre.email : ""),
          a.statut === "publie" ? h("span", { classe: "pastille vert", texte: "Publié" }) : a.statut === "refuse" ? h("span", { classe: "pastille", texte: "Refusé" }) : h("span", { classe: "pastille or", texte: "À valider" }),
          h("div", { classe: "mini" }, [
            a.statut !== "publie" ? h("button", { classe: "btn petit", type: "button", texte: "Publier", onclick: function () { maj(a, "publie"); } }) : null,
            a.statut !== "refuse" ? h("button", { classe: "btn clair petit", type: "button", texte: a.statut === "publie" ? "Retirer" : "Refuser", onclick: function () { maj(a, "refuse"); } }) : null,
          ])] };
      }))]));
    }).catch(erreur);
  }

  // ---------------- rétractations ----------------
  function vueRetractations() {
    var corps = page("Rétractations", "Les demandes faites par la fonction de rétractation en ligne du site. Le client a reçu un accusé de réception.", [h("a", { classe: "btn clair", href: SITE + "/retractation.html", target: "_blank", rel: "noopener", texte: "Voir la page" })]);
    var noms = { retractation: "Rétractation légale", garantie: "Garantie", resiliation: "Résiliation", autre: "Autre" };
    var st = { recue: ["Reçue", "or"], en_cours: ["En cours", "bleu"], traitee: ["Traitée", "vert"], refusee: ["Refusée", ""] };
    liste("retractations", { tri: "-created", expand: "commande" }).then(function (r) {
      corps.appendChild(h("div", { classe: "bloc" }, [tableau(["Reçue le", "Numéro", "Client", "Produit", "Demande", "Commande", "Statut"], r.items.map(function (x) {
        var c = x.expand && x.expand.commande;
        return { donnee: x, cellules: [dateHeure(x.created), h("strong", { texte: x.numero }), h("div", {}, [h("div", { texte: x.nom }), h("div", { texte: x.email, style: "font-size:12px;color:#6B665E" })]),
          x.produit, noms[x.nature] || x.nature, c ? dateCourte(c.created) + " · " + eur(c.total_paye || c.montant) : "non trouvée",
          h("span", { classe: "pastille " + (st[x.statut] || ["", ""])[1], texte: (st[x.statut] || [x.statut])[0] })] };
      }), function (x) {
        formulaire("Demande " + x.numero, [
          { cle: "statut", lib: "Statut", type: "select", options: [["recue", "Reçue"], ["en_cours", "En cours"], ["traitee", "Traitée"], ["refusee", "Refusée"]] },
          { cle: "note", lib: "Note interne", type: "texte", plein: true, aide: "Précisions du client : " + (x.precisions || "aucune") + (x.reference ? " · Référence donnée : " + x.reference : "") },
        ], x, function (v) { return api("PATCH", "/api/collections/retractations/records/" + x.id, v).then(function () { majCompteurs(); vueRetractations(); }); });
      })]));
      corps.appendChild(h("p", { classe: "sous", texte: "Un remboursement se fait dans Stripe ; l'accès se ferme tout seul quand Stripe confirme le remboursement total." }));
    }).catch(erreur);
  }

  function demarrer() {
    if (!session()) return ecranConnexion();
    api("GET", "/api/ml/admin/moi").then(function (moi) {
      if (location.hash.indexOf("#otp=") === 0) history.replaceState(null, "", location.pathname);
      if (moi.site && /^https:\/\//.test(moi.site)) SITE = moi.site;
      squelette(moi);
      // Recherche globale (Ctrl K ou /) : élèves, produits, commandes, écrans.
      document.addEventListener("keydown", function (ev) {
        if ((ev.key === "k" && (ev.ctrlKey || ev.metaKey)) || (ev.key === "/" && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || ""))) { ev.preventDefault(); chercherPartout(); }
      });
      window.onhashchange = function () { document.querySelectorAll(".voile").forEach(function (v) { v.remove(); }); route(); };
      route();
    }).catch(function (e) {
      if (e.statut === 403) return ecranConnexion("Tu es connecté avec un compte élève. Entre l'adresse de l'admin pour ouvrir le back-office.");
      if (e.statut === 401) { try { localStorage.removeItem(CLE); } catch (_) {} return ecranConnexion(); }
      vider(racine).appendChild(h("p", { texte: e.message, style: "padding:40px" }));
    });
  }
  demarrer();
})();
