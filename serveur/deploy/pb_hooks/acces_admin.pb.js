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
  // Hauts faits proposés par les élèves (21/12/2026) : à valider, puis les derniers traités.
  if (b.action === "hf-liste") {
    const H = require(`${__hooks}/haut_fait_lib.js`), attente = [], traites = [], eleves = {};
    e.app.findRecordsByFilter("docs", "data.type = 'hautfait'", "-updated", 5000, 0).forEach((r) => {
      const d = H.lire(r), o = r.getString("owner");
      if (d.supprime || r.getString("path").indexOf("data/users/" + o + "/") !== 0) return;
      if (!eleves[o]) { try { const u = e.app.findRecordById("users", o); eleves[o] = { pseudo: u.getString("pseudo"), email: u.email() }; } catch (_) { eleves[o] = { pseudo: "", email: "" }; } }
      const x = { id: r.id, pseudo: eleves[o].pseudo, email: eleves[o].email, nom: d.nom || "", niveau: d.niveau || 1, etat: d.valide ? "valide" : d.refuse ? "refuse" : "attente", ajoute: r.getString("created"), le: d.le || "" };
      (x.etat === "attente" ? attente : traites).push(x);
    });
    attente.reverse();
    return e.json(200, { attente, traites: traites.slice(0, 20) });
  }
  if (b.action === "hf-decider") {
    const H = require(`${__hooks}/haut_fait_lib.js`);
    let r = null; try { r = e.app.findRecordById("docs", String(b.id || "")); } catch (_) {}
    const d = r ? H.lire(r) : {};
    if (d.type !== "hautfait" || d.supprime) return e.json(404, { erreur: "Ce haut fait n'existe plus." });
    const n = Number(b.niveau), quand = new Date().toISOString();
    const f = { type: "hautfait", nom: d.nom, niveau: H.NIVEAUX.indexOf(n) >= 0 ? n : d.niveau, valide: false, le: null, maj: quand };
    if (b.decision === "valider") { f.valide = true; f.le = quand; f.vu = false; } // vu : passe à true quand l'app a joué le passage de rang
    else if (b.decision === "refuser") { f.refuse = true; f.le = quand; }
    else if (b.decision !== "annuler") return e.json(400, { erreur: "Décision inconnue." });
    r.set("data", f);
    e.app.save(r);
    // Les autres voient ses points tout de suite, même si son app est fermée ; à l'ouverture, elle republie le total exact.
    try {
      const P = { 1: 1000, 2: 10000, 3: 100000 }, ecart = (f.valide ? P[f.niveau] || 0 : 0) - (d.valide ? P[d.niveau] || 0 : 0);
      const c = ecart ? e.app.findFirstRecordByFilter("docs", "path = {:p}", { p: "classement/" + r.getString("owner") }) : null;
      const t = c ? H.lire(c) : {};
      if (t.total > 0) { t.total = Math.max(0, t.total + ecart); c.set("data", t); e.app.save(c); }
    } catch (_) {}
    return e.json(200, { ok: true });
  }
  // Clashs de clans (21/12/2026) : créer, modifier, supprimer. L'app et les points viendront ensuite.
  if (b.action === "ev-liste") {
    const items = e.app.findRecordsByFilter("evenements", "id != ''", "-debut,-created", 200, 0).map((r) => ({
      id: r.id, nom: r.getString("nom"), genre: r.getString("genre"), debut: r.getString("debut"), fin: r.getString("fin"), points: r.getInt("points"),
    }));
    return e.json(200, { items });
  }
  if (b.action === "ev-enregistrer" || b.action === "ev-supprimer") {
    const v = b.evenement || {}, id = String(b.id || "");
    let r = null;
    if (id) { try { r = e.app.findRecordById("evenements", id); } catch (_) { return e.json(404, { erreur: "Ce clash n'existe plus." }); } }
    if (b.action === "ev-supprimer") {
      if (!r) return e.json(400, { erreur: "Clash introuvable." });
      e.app.delete(r);
      return e.json(200, { ok: true });
    }
    const jour = (x) => { const s = String(x || ""), d = new Date(s + "T00:00:00Z"); return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s ? s : ""; };
    const nom = String(v.nom || "").trim(), debut = jour(v.debut), fin = jour(v.fin), points = Number(v.points);
    if (!nom || nom.length > 60) return e.json(400, { erreur: "Donne un nom au clash (60 caractères au plus)." });
    if (v.genre !== "frere" && v.genre !== "soeur") return e.json(400, { erreur: "Choisis les clans des frères ou des sœurs." });
    if (!debut || !fin) return e.json(400, { erreur: "Début et fin obligatoires." });
    if (fin < debut) return e.json(400, { erreur: "La fin est avant le début." });
    if (!(points >= 1 && points <= 1000000 && Math.floor(points) === points)) return e.json(400, { erreur: "Points : un nombre entier entre 1 et 1 000 000." });
    if (!r) r = new Record(e.app.findCollectionByNameOrId("evenements"));
    r.set("nom", nom); r.set("genre", v.genre); r.set("debut", debut); r.set("fin", fin); r.set("points", points);
    e.app.save(r);
    return e.json(200, { ok: true, id: r.id });
  }
  const items = e.app.findRecordsByFilter("acces", "id != ''", "-created", 1000, 0).map((r) => ({
    email: r.getString("email"), note: r.getString("note"), ajoute: r.getString("created"), connecte: !!compte(r.getString("email")),
  }));
  return e.json(200, { items });
});
