/// <reference path="../pb_data/types.d.ts" />
// L'app MLCORP dans le back-office (14/12/2026) : la page, les connecteurs, le dépôt.

// La page MLCORP (avec ses données intégrées) : admins seulement.
routerAdd("GET", "/api/ml/admin/mlcorp/page", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  try {
    const r = $app.findFirstRecordByFilter("mlcorp_mcp", "cle = 'page'");
    const p = JSON.parse(r.getString("payload") || "{}");
    return e.json(200, { html: p.html || "", maj: r.getString("updated") });
  } catch (_) { return L.erreur(e, 404, "La page MLCORP n'est pas encore importée."); }
});

// Les connecteurs de l'app, vus depuis le site.
routerAdd("POST", "/api/ml/admin/mcp", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  const M = require(`${__hooks}/mlcorp_app_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  const b = e.requestInfo().body || {};
  const serveur = String(b.serveur || ""), outil = String(b.outil || ""), args = b.args || {};
  const stocke = (cle) => { try { const r = $app.findFirstRecordByFilter("mlcorp_mcp", "cle = {:c}", { c: cle }); return { payload: JSON.parse(r.getString("payload") || "null"), maj: r.getString("updated") }; } catch (_) { return null; } };
  const repond = (x) => e.json(200, x);
  const absent = (code) => e.json(404, { code: code || "indisponible", erreur: "Pas de données pour " + serveur + " · " + outil });

  // Stripe : lecture en direct avec une clé de lecture seule (STRIPE_LECTURE), sinon la dernière copie.
  if (serveur === "Stripe") {
    if (outil === "list_available_accounts_or_orgs") return repond({ payload: { accounts: [{ stripe_context: "acct_1Nn0bFHktBHhq6DX", livemode: true }] } });
    if (outil === "stripe_api_read" && args.stripe_api_operation_id === "GetCharges") {
      const k = $os.getenv("STRIPE_LECTURE");
      if (k) {
        const p = args.parameters || {};
        const gte = p.created && p.created.gte ? parseInt(p.created.gte, 10) : Math.floor(Date.now() / 1000) - 400 * 86400;
        const res = $http.send({ url: "https://api.stripe.com/v1/charges?limit=100&created[gte]=" + gte, method: "GET", timeout: 30,
          headers: { authorization: "Bearer " + k, "stripe-version": "2024-06-20" } });
        if (res.statusCode === 200) { M.poserReponse(M.cleAppel(serveur, outil, args), res.json, "stripe"); return repond({ payload: res.json }); }
      }
    }
  }
  // Drive : recherche parmi les fichiers déposés.
  if (/drive/i.test(serveur) && outil === "search_files") {
    const q = String(args.query || "");
    const titre = (q.match(/title\s*=\s*'([^']+)'/) || [])[1] || "";
    const parent = (q.match(/parentId\s*=\s*'([^']+)'/) || [])[1] || "";
    const files = [];
    for (const r of $app.findRecordsByFilter("mlcorp_mcp", "cle ~ 'Drive|meta|'", "", 500, 0)) {
      let f = null; try { f = JSON.parse(r.getString("payload") || "null"); } catch (_) {}
      if (!f) continue;
      if (titre && f.title !== titre) continue;
      if (parent && f.parentId !== parent) continue;
      files.push(f);
    }
    return repond({ payload: { files } });
  }
  if (/drive/i.test(serveur) && (outil === "download_file_content" || outil === "read_file_content")) {
    const id = String(args.fileId || args.file_id || "");
    const s = stocke("Drive|fichier|" + id);
    if (!s || typeof s.payload !== "object" || s.payload === null || typeof s.payload.texte !== "string") return absent();
    if (outil === "read_file_content") return repond({ payload: { fileContent: s.payload.texte } });
    // base64 d'un texte UTF-8
    const octets = unescape(encodeURIComponent(s.payload.texte));
    const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let out = "";
    for (let i = 0; i < octets.length; i += 3) {
      const a = octets.charCodeAt(i), b2 = i + 1 < octets.length ? octets.charCodeAt(i + 1) : NaN, c = i + 2 < octets.length ? octets.charCodeAt(i + 2) : NaN;
      const n = (a << 16) | ((b2 || 0) << 8) | (c || 0);
      out += B[(n >> 18) & 63] + B[(n >> 12) & 63] + (isNaN(b2) ? "=" : B[(n >> 6) & 63]) + (isNaN(c) ? "=" : B[n & 63]);
    }
    return repond({ payload: { content: out } });
  }
  // Tout le reste (Gmail, Podia, pub Meta, Stripe sans clé) : la dernière réponse déposée.
  const s = stocke(M.cleAppel(serveur, outil, args));
  if (s) return repond({ payload: s.payload, maj: s.maj });
  return absent();
});

// Importation par un admin (par morceaux, pour rester sous la limite d'envoi).
routerAdd("POST", "/api/ml/admin/mlcorp/app-import", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  return e.json(200, require(`${__hooks}/mlcorp_app_lib.js`).deposer(e.requestInfo().body || {}, "import"));
});

// Dépôt automatique (Apps Script) : même clé que le dépôt MLCORP.
routerAdd("POST", "/api/ml/mlcorp/app-depot", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  // Deux clés possibles : MLCORP_CLE (Apps Script, posée sur le serveur) ou la clé de la tâche Claude,
  // dont seule l'empreinte SHA-256 est ici (la clé elle-même n'est ni dans le dépôt ni sur le serveur).
  const recue = String(e.request.header.get("X-MLCORP-Cle") || "");
  const cle = $os.getenv("MLCORP_CLE") || "";
  const okEnv = cle.length >= 32 && $security.equal(cle, recue);
  const okTache = recue.length >= 32 && $security.equal($security.sha256(recue), "e9e10a29a3e0fc6a6a7a66974f96ea4350a5aa73f506df6fcbd8cb35d420a2bb");
  if (!okEnv && !okTache) return L.erreur(e, 401, "Clé refusée.");
  const b = e.requestInfo().body || {};
  delete b.page; // la page ne se remplace que par un admin
  return e.json(200, require(`${__hooks}/mlcorp_app_lib.js`).deposer(b, "apps-script"));
});
