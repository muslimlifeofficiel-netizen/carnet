/* Mon IA (03/12) : l'élève peut mettre sa propre clé d'IA, comme dans OpenNutriTracker.
   Sami : « on leur laisse le choix », « pas que pour ça la clé IA, pour tout ce qui a besoin de l'IA »,
   « pour ce qui reste on supprime tout, donc la clé aussi ».
   Sans réglage : l'IA du Carnet (sur le serveur de Muslim Life), comme avant.
   Avec une clé : le serveur l'utilise pour les lectures du coaching et le Résumé du jour (pb_hooks/carnet_lib.js, iaPerso),
   et le téléphone l'utilise pour lire la photo d'un plat (calories/calories.js).
   Données : data/users/<id>/monia {type:"monia", fournisseur, cle, modele, adresse}. Privé ; supprimé avec le compte. */
(function () {
  var FOURN = {
    anthropic: { nom: "Claude (Anthropic)", modele: "claude-haiku-5-5", cle: true, lien: "console.anthropic.com" },
    openai: { nom: "OpenAI", modele: "", cle: true, lien: "platform.openai.com" },
    openrouter: { nom: "OpenRouter", modele: "", cle: true, lien: "openrouter.ai" },
    serveur: { nom: "Mon serveur", modele: "", cle: false, lien: "" }
  };
  var conf = null, db = null, uid = null;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function coll() {
    if (db && uid) return Promise.resolve(db.collection("data/users/" + uid));
    var e = window.__etatML ? window.__etatML() : null;
    if (!window.claude || !claude.use || !e || !e.userId) return Promise.reject(new Error("Connecte-toi d'abord."));
    uid = e.userId;
    return claude.use("db").then(function (d) { db = d; if (!db) throw new Error("Carnet non connecté."); return db.collection("data/users/" + uid); });
  }
  function charge() {
    return coll().then(function (c) { return c.doc("monia").get(); }).then(function (s) { conf = s && s.exists ? (s.data() || {}) : { type: "monia", fournisseur: "" }; return conf; })
      .catch(function () { conf = conf || { type: "monia", fournisseur: "" }; return conf; });
  }
  function configuree(c) { var F = c && FOURN[c.fournisseur]; return !!(F && (c.modele || F.modele) && (F.cle ? c.cle : c.adresse)); }
  function pret() { return configuree(conf) && !conf.pause; }
  // Essai de la clé (modèle OpenNutriTracker : « probe ») : une petite demande, la réponse et le temps
  function essai(c) {
    var F = FOURN[c.fournisseur], modele = c.modele || F.modele, t0 = Date.now(), q = "Réponds seulement par le mot : ok", p;
    if (c.fournisseur === "anthropic") p = fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": c.cle, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
      body: JSON.stringify({ model: modele, max_tokens: 10, messages: [{ role: "user", content: q }] }) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j.error && j.error.message) || ("erreur " + r.status)); return j; }); });
    else { var url = c.fournisseur === "openai" ? "https://api.openai.com/v1/chat/completions" : c.fournisseur === "openrouter" ? "https://openrouter.ai/api/v1/chat/completions" : String(c.adresse || "").replace(/\/+$/, "") + "/v1/chat/completions";
      var h = { "content-type": "application/json" }; if (c.cle) h.authorization = "Bearer " + c.cle;
      p = fetch(url, { method: "POST", headers: h, body: JSON.stringify({ model: modele, max_tokens: 10, messages: [{ role: "user", content: q }] }) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j.error && (j.error.message || j.error)) || ("erreur " + r.status)); return j; }); }); }
    return p.then(function () { return (Date.now() - t0) / 1000; });
  }
  function feuille(html) {
    var f = document.createElement("div"); f.className = "kcFond";
    f.innerHTML = '<div class="kcF" role="dialog"><span class="kcPoig"></span>' + html + '</div>';
    document.body.appendChild(f); requestAnimationFrame(function () { f.classList.add("on"); });
    f.ferme = function () { f.classList.remove("on"); setTimeout(function () { f.remove(); }, 220); };
    f.addEventListener("click", function (e) { if (e.target === f || e.target.closest("[data-ferme]")) f.ferme(); });
    return f;
  }
  function ouvrirReglages(apres) {
    (conf ? Promise.resolve(conf) : charge()).then(function () {
      var c = JSON.parse(JSON.stringify(conf || { type: "monia", fournisseur: "" }));
      var f = feuille('<div class="kcFh"><b>Mon IA</b><button type="button" data-ferme aria-label="Fermer">×</button></div>' +
        '<p class="kcTxt">Par défaut, le Carnet utilise <b>l\'IA du Carnet</b>, sur le serveur de Muslim Life. Tu peux choisir une autre IA avec <b>ta propre clé</b> : elle sert alors à lire ton coaching, à écrire ton Résumé du jour et à lire la photo de tes plats. Ta clé reste dans ton carnet, n\'est jamais affichée, et disparaît si tu supprimes ton compte.</p>' +
        '<div class="kcFo">' + [["", "IA du Carnet"]].concat(Object.keys(FOURN).map(function (k) { return [k, FOURN[k].nom]; })).map(function (x) { return '<button type="button" data-fo="' + x[0] + '"' + ((c.fournisseur || "") === x[0] ? ' class="on"' : "") + '>' + esc(x[1]) + '</button>'; }).join("") + '</div>' +
        '<div data-ch></div><p class="kcEt" data-et></p><button type="button" class="kcB" data-ok>Enregistrer</button>');
      var ch = f.querySelector("[data-ch]"), et = f.querySelector("[data-et]");
      function champs() {
        var F = FOURN[c.fournisseur];
        if (!F) { ch.innerHTML = '<p class="kcTxt">L\'IA du Carnet ne lit pas encore les photos de plats.</p>'; return; }
        ch.innerHTML = (F.cle ? '<label class="kcLab"><span>Ta clé API' + (F.lien ? " (à créer sur " + esc(F.lien) + ")" : "") + '</span><input type="password" autocomplete="off" data-c="cle" value="' + esc(c.cle || "") + '" placeholder="Colle ta clé ici"></label>' :
          '<label class="kcLab"><span>Adresse de ton serveur (https, compatible OpenAI : Ollama, llama.cpp…)</span><input type="url" data-c="adresse" value="' + esc(c.adresse || "") + '" placeholder="https://mon-serveur.example"></label><label class="kcLab"><span>Clé (si ton serveur en demande une)</span><input type="password" autocomplete="off" data-c="cle" value="' + esc(c.cle || "") + '"></label>') +
          '<label class="kcLab"><span>Modèle' + (F.modele ? "" : " (il doit savoir lire les images pour les photos)") + '</span><input data-c="modele" value="' + esc(c.modele || F.modele || "") + '" placeholder="nom exact du modèle"></label>' +
          '<button type="button" class="kcB2" data-essai>Tester ma clé</button>' +
          '<label class="kcSw"><input type="checkbox" data-pause' + (c.pause ? "" : " checked") + '> Utiliser mon IA (décoche pour la mettre en pause sans effacer ta clé)</label>' +
          (conf && (conf.cle || conf.adresse) ? '<button type="button" class="kcB2 ko" data-sup>Supprimer ma clé</button>' : "");
      }
      f.addEventListener("click", function (e) {
        var fo = e.target.closest("[data-fo]");
        if (fo) { c.fournisseur = fo.dataset.fo; if (c.fournisseur !== (conf && conf.fournisseur)) { c.cle = ""; c.modele = ""; c.adresse = ""; } else c = JSON.parse(JSON.stringify(conf));
          [].forEach.call(f.querySelectorAll("[data-fo]"), function (x) { x.classList.toggle("on", x === fo); }); champs(); et.textContent = ""; return; }
        if (e.target.closest("[data-essai]")) { if (!configuree(c)) { et.innerHTML = '<span class="ko">Remplis d\'abord ta clé et le modèle.</span>'; return; } et.textContent = "Essai en cours…";
          essai(c).then(function (s) { et.innerHTML = '<span class="ok">Ça marche</span> · réponse en ' + String(Math.round(s * 10) / 10).replace(".", ",") + " s"; }).catch(function (x) { et.innerHTML = '<span class="ko">Ça ne marche pas : ' + esc(x.message) + '</span>'; }); return; }
        if (e.target.closest("[data-sup]")) { var v = { type: "monia", fournisseur: "", maj: new Date().toISOString() };
          coll().then(function (cl) { return cl.doc("monia").set(v); }).then(function () { conf = v; f.ferme(); dire("Clé supprimée. Le Carnet repasse sur l'IA du Carnet."); }); return; }
      });
      ch.addEventListener("input", function (e) { var k = e.target.dataset.c; if (k) c[k] = e.target.value.trim(); });
      ch.addEventListener("change", function (e) { if (e.target.dataset.pause != null) c.pause = !e.target.checked; });
      f.querySelector("[data-ok]").onclick = function () {
        var F = FOURN[c.fournisseur];
        if (F && c.fournisseur === "serveur" && !/^https:\/\//.test(c.adresse || "")) { et.innerHTML = '<span class="ko">L\'adresse doit commencer par https://</span>'; return; }
        if (F && F.cle && !c.cle) { et.innerHTML = '<span class="ko">Colle ta clé.</span>'; return; }
        if (F && !(c.modele || F.modele)) { et.innerHTML = '<span class="ko">Indique le modèle.</span>'; return; }
        if (!F) c = { type: "monia", fournisseur: "" };
        c.type = "monia"; c.maj = new Date().toISOString();
        coll().then(function (cl) { return cl.doc("monia").set(c); }).then(function () { conf = c; f.ferme(); dire(F ? (c.pause ? "Ton IA est en pause : le Carnet utilise l'IA du Carnet." : "Ton IA est enregistrée : " + F.nom + ".") : "Le Carnet utilise l'IA du Carnet."); if (apres && pret()) apres(); })
          .catch(function () { et.textContent = "Enregistrement impossible. Réessaie."; });
      };
      champs();
    });
  }
  var toast = null, tt = null;
  function dire(t) { if (!toast) { toast = document.createElement("div"); toast.className = "kcToast"; document.body.appendChild(toast); } toast.textContent = t; toast.classList.add("on"); clearTimeout(tt); tt = setTimeout(function () { toast.classList.remove("on"); }, 2800); }
  window.__monIA = { FOURN: FOURN, conf: function () { return conf || { fournisseur: "" }; }, pret: pret, charge: charge, ouvrirReglages: ouvrirReglages,
    nom: function () { var F = pret() && FOURN[conf.fournisseur]; return F ? F.nom : "IA du Carnet"; } };
  setTimeout(function () { charge(); }, 3000);
})();
