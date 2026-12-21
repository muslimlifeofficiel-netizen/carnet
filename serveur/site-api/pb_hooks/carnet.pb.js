/// <reference path="../pb_data/types.d.ts" />
// Accès au Carnet de Suivi depuis le back-office (21/12/2026). Le site transmet la demande au Carnet, sur la même
// machine, avec la session de l'admin ; le Carnet la revérifie avant d'agir (serveur/deploy/pb_hooks/acces_admin.pb.js).
routerAdd("POST", "/api/ml/admin/carnet", (e) => {
  const L = require(`${__hooks}/site_lib.js`);
  if (!L.admin(e)) return L.erreur(e, 403, "Réservé à l'admin.");
  const b = e.requestInfo().body || {};
  let r;
  try {
    r = $http.send({ url: "http://127.0.0.1:8090/api/carnet/acces-admin", method: "POST", timeout: 20,
      headers: { "content-type": "application/json", "X-Site-Admin": String(e.request.header.get("Authorization") || "").replace(/^Bearer\s+/i, "") },
      body: JSON.stringify({ action: String(b.action || "liste"), email: String(b.email || ""), note: String(b.note || ""),
        id: String(b.id || ""), niveau: Number(b.niveau) || 0, decision: String(b.decision || ""), evenement: b.evenement || null }) });
  } catch (_) { return L.erreur(e, 502, "Le Carnet ne répond pas. Réessaie dans une minute."); }
  const j = r.json || {};
  if (r.statusCode !== 200) return L.erreur(e, r.statusCode === 400 || r.statusCode === 404 ? 400 : 502, j.erreur || "Le Carnet a refusé la demande.");
  return e.json(200, j);
});
