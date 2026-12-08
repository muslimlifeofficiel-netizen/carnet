/// <reference path="../pb_data/types.d.ts" />
// Mot de passe du Carnet (08/12/2026). Premier accès et oubli : code par e-mail, puis l'élève choisit son mot de passe.

// Connexion par mot de passe : 5 essais ratés pour une adresse, puis 15 minutes d'attente (le code reste possible).
onRecordAuthWithPasswordRequest((e) => {
  const k = "mdp_essais_" + String(e.identity || "").trim().toLowerCase();
  const now = Date.now();
  let s = e.app.store().get(k);
  if (!s || now - s.t > 15 * 60000) s = { n: 0, t: now };
  if (s.n >= 5) throw new TooManyRequestsError("Trop d'essais. Réessaie dans 15 minutes, ou reçois un code par e-mail.");
  // compte sans mot de passe choisi : même réponse qu'un mauvais mot de passe (on ne dit pas quelles adresses existent)
  try { if (e.record && !e.record.getBool("mdp")) throw new BadRequestError("Failed to authenticate."); e.next(); } catch (x) { s.n++; e.app.store().set(k, s); throw x; }
  e.app.store().remove(k);
}, "users");

// Connexion par code : retenue 15 minutes, elle permet de choisir un nouveau mot de passe sans l'ancien (mot de passe oublié).
onRecordAuthWithOTPRequest((e) => {
  e.next();
  if (e.record) e.app.store().set("otp_recent_" + e.record.id, Date.now());
}, "users");

routerAdd("POST", "/api/carnet/mot-de-passe", (e) => {
  const b = e.requestInfo().body || {};
  const p = String(b.motDePasse || "");
  if (p.length < 8) throw new BadRequestError("8 caractères au moins.");
  if (p.length > 72) throw new BadRequestError("72 caractères au plus.");
  const u = e.app.findRecordById("users", e.auth.id);
  const otp = e.app.store().get("otp_recent_" + u.id);
  const recent = otp && Date.now() - otp < 15 * 60000;
  if (u.getBool("mdp") && !recent && !u.validatePassword(String(b.ancien || ""))) throw new BadRequestError("Ton mot de passe actuel n'est pas le bon.");
  u.setPassword(p);
  u.set("mdp", true);
  e.app.save(u);
  e.app.store().remove("otp_recent_" + u.id);
  return $apis.recordAuthResponse(e, u, "password", null);
}, $apis.requireAuth("users"));
