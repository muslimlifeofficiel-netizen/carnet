/// <reference path="../pb_data/types.d.ts" />
// Accès au Carnet gérés depuis le back-office du site (21/12/2026, Sami : « rapide, sur le back-office »).
// Appelé seulement par le service du site, sur la même machine. Aucun secret partagé : le Carnet demande
// lui-même au site (127.0.0.1:8095) si la session reçue est bien celle d'un admin.
// Une requête venue d'Internet passe par Caddy, qui ajoute X-Forwarded-For : elle est refusée d'office.
routerAdd("POST", "/api/carnet/acces-admin", (e) => {
  const q = e.request.header;
  const jeton = String(q.get("X-Site-Admin") || "");
  if (q.get("X-Forwarded-For") || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(jeton) || jeton.length > 3000) throw new NotFoundError("");
  let ok = false;
  try { ok = $http.send({ url: "http://127.0.0.1:8095/api/ml/admin/moi", method: "GET", timeout: 10, headers: { Authorization: jeton } }).statusCode === 200; } catch (_) {}
  if (!ok) throw new ForbiddenError("Réservé à l'admin.");

  const b = e.requestInfo().body || {};
  const compte = (m) => { try { return e.app.findAuthRecordByEmail("users", m); } catch (_) { return null; } };
  const trouve = (m) => { try { return e.app.findFirstRecordByFilter("acces", "email = {:m}", { m }); } catch (_) { return null; } };
  const email = String(b.email || "").trim().toLowerCase();

  if (b.action === "ajouter") {
    if (email.length > 200 || !/^[^\s@<>()",;:]+@[^\s@]+\.[^\s@]+$/.test(email)) return e.json(400, { erreur: "Adresse e-mail invalide." });
    if (trouve(email)) return e.json(400, { erreur: "Cette adresse a déjà accès au Carnet." });
    const r = new Record(e.app.findCollectionByNameOrId("acces"));
    r.set("email", email);
    r.set("note", String(b.note || "").trim().slice(0, 200));
    e.app.save(r);
    return e.json(200, { ok: true });
  }
  if (b.action === "retirer") {
    const r = trouve(email);
    if (!r) return e.json(404, { erreur: "Adresse introuvable." });
    // Un compte déjà créé continuerait de marcher : on ne laisse pas croire que l'accès est coupé.
    if (compte(email)) return e.json(400, { erreur: "Il s'est déjà connecté : retirer l'adresse ne fermerait pas son compte." });
    e.app.delete(r);
    return e.json(200, { ok: true });
  }
  const items = e.app.findRecordsByFilter("acces", "id != ''", "-created", 1000, 0).map((r) => ({
    email: r.getString("email"), note: r.getString("note"), ajoute: r.getString("created"), connecte: !!compte(r.getString("email")),
  }));
  return e.json(200, { items });
});
