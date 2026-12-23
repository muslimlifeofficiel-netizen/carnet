/// <reference path="../pb_data/types.d.ts" />
// Carnet de Suivi : règles et tâches du serveur.

// ---- Documents : droits calculés à partir du chemin ----
onRecordCreateRequest((e) => {
  const L = require(`${__hooks}/carnet_lib.js`);
  if (!e.auth || e.auth.collection().name !== "users") { e.next(); return; } // Sami (administrateur) passe
  const a = L.analyseChemin(e.record.getString("path"), e.auth);
  if (a.err) throw new ForbiddenError(a.err);
  e.record.set("coll", a.coll); e.record.set("prive", a.prive); e.record.set("ecriture", a.ecriture);
  e.record.set("owner", a.owner); e.record.set("genre", a.genre);
  e.next();
}, "docs");

onRecordUpdateRequest((e) => {
  if (!e.auth || e.auth.collection().name !== "users") { e.next(); return; }
  const avant = e.record.original();
  for (const f of ["path", "coll", "owner", "prive", "ecriture", "genre"]) e.record.set(f, avant.get(f)); // non modifiables
  e.next();
}, "docs");

// ---- Fichiers : propriétaire et genre posés par le serveur ; aucune photo publique pour une sœur ----
onRecordCreateRequest((e) => {
  if (!e.auth || e.auth.collection().name !== "users") { e.next(); return; }
  e.record.set("owner", e.auth.id);
  const g = e.auth.getString("genre");
  e.record.set("genre", g);
  if (g !== "frere") e.record.set("public", false);
  e.next();
}, "fichiers");

// ---- Élève : le genre se choisit une fois ; seul Sami le change ----
onRecordUpdateRequest((e) => {
  if (!e.auth || e.auth.collection().name !== "users") { e.next(); return; }
  const avant = e.record.original().getString("genre");
  if (avant && e.record.getString("genre") !== avant) throw new ForbiddenError("Le genre ne se change pas. Écris à ton coach.");
  e.next();
}, "users");

// ---- Résumé du jour : chaque heure, pour les élèves dont il est minuit (version calculée tout de suite) ----
// Le résumé du jour est le « Point ML » de l'app elle-même (consigne et format du Carnet v0.199),
// fait à la première ouverture du jour et traité par la file ci-dessous. L'ancien résumé de nuit est coupé.
// cronAdd("carnet_resume_du_jour", "2 * * * *", () => { require(`${__hooks}/carnet_lib.js`).genererResumes($app); });

// ---- File de l'IA native : une demande à la fois ; la boucle lancée chaque minute regarde la file toutes les 1,5 s ----
cronAdd("carnet_ia_file", "* * * * *", () => {
  require(`${__hooks}/carnet_lib.js`).boucleFile($app);
});

// ---- Démarrage : les demandes coupées par un redémarrage repartent tout de suite (08/12/2026) ----
onBootstrap((e) => {
  e.next();
  try { require(`${__hooks}/carnet_lib.js`).relanceCoupees(e.app); } catch (x) { console.log("relance de la file : " + x); }
});

// ---- Un seul mail le matin si des résumés sont restés sans IA ----
cronAdd("carnet_ia_bilan", "0 7 * * *", () => {
  require(`${__hooks}/carnet_lib.js`).bilanNuit($app);
});

// Lancement à la main par Sami (administrateur seulement), pour tester.
routerAdd("POST", "/api/carnet/resumes-maintenant", (e) => {
  const L = require(`${__hooks}/carnet_lib.js`);
  L.genererResumes(e.app);
  return e.json(200, { ok: true });
}, $apis.requireSuperuserAuth());

// Test côte à côte (Sami seulement) : un texte et une consigne, la réponse du moteur choisi et son temps.
routerAdd("POST", "/api/carnet/ia-essai", (e) => {
  const L = require(`${__hooks}/carnet_lib.js`);
  const b = e.requestInfo().body || {};
  const rep = L.appelIA(String(b.consigne || L.SYSTEME_RESUME), String(b.texte || ""), Number(b.max) || 300, !!b.json);
  return e.json(200, rep);
}, $apis.requireSuperuserAuth());

// ---- IA à la demande : lecture du coaching et import des séances (1 fois par mois chacun) ----
// La demande part en file ; l'app suit son état. Si l'élève ferme l'app, le résultat l'attend :
// redemander le même mois rend le résultat déjà prêt, sans compter une seconde fois.
routerAdd("POST", "/api/carnet/ia", (e) => {
  const L = require(`${__hooks}/carnet_lib.js`);
  const b = e.requestInfo().body || {};
  const type = String(b.type || "");
  if (!L.QUOTA_MOIS[type]) throw new BadRequestError("type inconnu");
  let consent = {};
  try { consent = JSON.parse(toString(e.auth.get("consentement"))) || {}; } catch (_) {}
  if (consent.ia !== true) throw new ForbiddenError("L'IA est désactivée dans ton profil.");
  // Période : le jour de l'élève pour le Point ML (1 par jour, pas relançable), le mois pour le coaching.
  let periode = new Date().toISOString().slice(0, 7);
  if (type === "point" || type === "photo") { // photo : quota par jour (08/12)
    const j = String(b.jour || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(j) || Math.abs(new Date(j + "T12:00:00Z").getTime() - Date.now()) > 2 * 86400000) throw new BadRequestError("jour invalide");
    periode = j;
  }
  if (type === "photo" && (String(b.texte || "").length > 300000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(String(b.texte || "")))) throw new BadRequestError("photo invalide");
  const texte = type === "photo" ? String(b.texte) : String(b.texte || "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").slice(0, 300000);
  if (!texte.trim()) throw new BadRequestError("texte vide");
  const cle = $security.sha256(texte);
  // langue de l'app (23/12) : en anglais, l'IA répond en anglais ; en français, rien ne change
  const en = String((e.requestInfo().headers || {})["x_carnet_langue"] || "") === "en";
  const consigne = String(b.consigne || (en ? "You help the Carnet app. Answer in English." : "")).slice(0, 20000);
  // Résumé du jour (Sami, 02/12 : « jour par jour à 00 h, pas de refaire le point ») : l'app dépose les données du jour
  // après chaque pointage ou bilan ; une seule demande par jour, remplacée tant qu'elle attend ; écrite après minuit.
  if (type === "point") {
    const att = e.app.findRecordsByFilter("ia_taches", "owner = {:o} && type = 'point' && mois = {:m} && etat = 'attente'", "-created", 1, 0, { o: e.auth.id, m: periode })[0];
    const t = att || new Record(e.app.findCollectionByNameOrId("ia_taches"));
    if (!att) { t.set("owner", e.auth.id); t.set("type", "point"); t.set("mois", periode); t.set("etat", "attente"); t.set("essais", 0); }
    t.set("cle", cle); t.set("consigne", consigne); t.set("texte", texte);
    t.set("max", Math.min(Number(b.max) || 400, 6000)); t.set("json", !!b.json);
    e.app.save(t);
    return e.json(202, L.tacheVue(t));
  }
  const memes = e.app.findRecordsByFilter("ia_taches", "owner = {:o} && type = {:t} && mois = {:m} && etat != 'echec'", "-created", 50, 0,
    { o: e.auth.id, t: type, m: periode });
  // Même texte : on rend le même point. Texte changé (nouveau pointage, nouveau bilan) : nouveau point (Sami, 01/12 : bouton pour rafraîchir).
  const deja = b.nouveau === true ? null : memes.filter((x) => x.getString("cle") === cle)[0]; // « Refaire le point » à la main : toujours un nouveau point
  if (deja) return e.json(200, L.tacheVue(deja));
  if (memes.length >= L.QUOTA_MOIS[type]) throw new TooManyRequestsError(type === "point" ? "Assez de points pour aujourd'hui. Reviens demain." : type === "photo" ? "Assez de photos lues pour aujourd'hui. Ajoute la suite à la main ou avec Décrire." : "Déjà fait ce mois-ci. Prochain le mois prochain.");
  const t = new Record(e.app.findCollectionByNameOrId("ia_taches"));
  t.set("owner", e.auth.id); t.set("type", type); t.set("mois", periode); t.set("cle", cle);
  // détail du coaching (02/12) : écrit après le résumé, dans la fiche de l'élève ; jamais en direct
  if (type === "infos" || type === "phrases") {
    const cible = String(b.doc || "");
    if (cible.indexOf("data/users/" + e.auth.id + "/") !== 0) throw new BadRequestError("fiche invalide");
    t.set("cible", cible);
  }
  t.set("consigne", consigne); t.set("texte", texte);
  t.set("max", Math.min(Number(b.max) || 3000, 6000)); t.set("json", !!b.json);
  t.set("etat", "attente"); t.set("essais", 0);
  e.app.save(t);
  // La demande part en file et la réponse revient tout de suite (08/12/2026) : la boucle de la file la prend en moins de 2 s.
  // Avant, le calcul se faisait dans cette requête : la connexion restait ouverte plusieurs minutes et pouvait couper.
  return e.json(202, L.tacheVue(t));
}, $apis.requireAuth("users"));

routerAdd("GET", "/api/carnet/ia/{id}", (e) => {
  const L = require(`${__hooks}/carnet_lib.js`);
  const t = e.app.findRecordById("ia_taches", e.request.pathValue("id"));
  if (t.getString("owner") !== e.auth.id) throw new ForbiddenError("interdit");
  return e.json(200, L.tacheVue(t));
}, $apis.requireAuth("users"));

// ---- Texte d'un PDF de l'élève (extrait sur le serveur, rien n'est envoyé ailleurs) ----
routerAdd("POST", "/api/carnet/pdf-texte", (e) => {
  const b = e.requestInfo().body || {};
  const rec = e.app.findRecordById("fichiers", String(b.fichier || ""));
  if (rec.getString("owner") !== e.auth.id) throw new ForbiddenError("interdit");
  const nom = rec.getString("fichier");
  if (!/\.pdf$/i.test(nom)) throw new BadRequestError("ce n'est pas un PDF");
  const chemin = e.app.dataDir() + "/storage/" + rec.baseFilesPath() + "/" + nom;
  const sortie = $os.cmd("pdftotext", "-layout", "-enc", "UTF-8", chemin, "-").output();
  return e.json(200, { texte: toString(sortie).slice(0, 300000) });
}, $apis.requireAuth("users"));

// ---- Fiche du bilan envoyée au coach (adresse fixée sur le serveur, jamais choisie par l'app) ----
// 15/12/2026 : l'envoi ne marchait plus depuis la migration (l'app appelait encore le Gmail de claude.ai).
// Le serveur envoie maintenant le mail complet : texte (bloc ML-FICHE lu par le brief), page HTML,
// image récap affichée dans le mail (cid:recap.jpg) et photos jointes. Rien n'est gardé sur le serveur.
routerAdd("POST", "/api/carnet/fiche", (e) => {
  // Adresse lue par le Brief du samedi ; COACH_EMAIL (/etc/carnet/env) la remplace si elle est réglée.
  const coach = $os.getenv("COACH_EMAIL") || "muslimlifeofficiel@gmail.com";
  const b = e.requestInfo().body || {};
  const s = e.app.settings();
  const pieces = Array.isArray(b.pieces) ? b.pieces.slice(0, 6) : [];
  const dir = $os.tempDir() + "/carnet-fiche-" + $security.randomString(12);
  $os.mkdirAll(dir, 0o700);
  try {
    const jointes = {}, dansMail = {};
    pieces.forEach((p, i) => {
      const contenu = String((p && p.content) || "");
      if (!contenu || contenu.length > 16000000 || !/^[A-Za-z0-9+\/=\s]+$/.test(contenu)) return;
      let nom = String((p && p.filename) || ("piece-" + i + ".jpg")).replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 60);
      if (!/\.(jpe?g|png)$/i.test(nom)) nom += ".jpg";
      if (jointes[nom] || dansMail[nom]) nom = i + "-" + nom;
      $os.writeFile(dir + "/" + nom + ".b64", contenu, 0o600);
      $os.writeFile(dir + "/" + nom, $os.cmd("base64", "-d", "-i", dir + "/" + nom + ".b64").output(), 0o600);
      const lecteur = $os.openInRoot(dir, nom);
      if (p.inline) dansMail[nom] = lecteur; else jointes[nom] = lecteur;
    });
    const msg = {
      from: { address: s.meta.senderAddress, name: s.meta.senderName || "Carnet de Suivi" },
      to: [{ address: coach }],
      subject: String(b.sujet || "Bilan du vendredi").slice(0, 200),
      text: String(b.texte || "").slice(0, 50000) + "\n\nid: " + e.auth.id,
      attachments: jointes,
      inlineAttachments: dansMail,
    };
    if (b.html) msg.html = String(b.html).slice(0, 100000);
    e.app.newMailClient().send(new MailerMessage(msg));
  } finally {
    try { $os.removeAll(dir); } catch (_) {}
  }
  return e.json(200, { ok: true });
}, $apis.requireAuth("users"));

// ---- Connexion : seul un e-mail autorisé par Sami reçoit un code (Sami, 01/12/2026) ----
// Adresse inconnue : 404 « aucun compte ». Adresse autorisée sans compte : le compte se crée ici, vide ;
// l'élève remplit lui-même son profil dans l'inscription de l'app. L'app demande ensuite le code (request-otp).
routerAdd("POST", "/api/carnet/connexion", (e) => {
  const b = e.requestInfo().body || {};
  const email = String(b.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new BadRequestError("Adresse e-mail invalide.");
  try { e.app.findAuthRecordByEmail("users", email); return e.json(200, { ok: true }); } catch (_) {}
  let autorise = null;
  try { autorise = e.app.findFirstRecordByFilter("acces", "email = {:m}", { m: email }); } catch (_) {}
  if (!autorise) throw new NotFoundError("Aucun compte ne correspond à cette adresse.");
  const u = new Record(e.app.findCollectionByNameOrId("users"));
  u.set("email", email);
  u.setPassword($security.randomString(40));
  u.set("verified", true);
  e.app.save(u);
  return e.json(200, { ok: true, cree: true });
});

// Le compte connecté est-il un coach ? (bouton « Supprimer mon compte » réservé au coach, pour retester de zéro ; Sami, 01/12/2026)
routerAdd("GET", "/api/carnet/moi", (e) => {
  if (!e.auth) throw new UnauthorizedError("Connexion requise.");
  let coach = false;
  try { const a = e.app.findFirstRecordByFilter("acces", "email = {:m}", { m: String(e.auth.email() || "").toLowerCase() }); coach = !!a.get("coach"); } catch (_) {}
  return e.json(200, { coach: coach });
}, $apis.requireAuth("users"));

// Suppression du compte par l'élève lui-même (un seul bouton pour tous ; le coach garde son accès) : tout part du serveur (Sami, 01/12/2026).
// Journées, bilans, photos, PDF et résumés suivent par cascade (relation owner). L'adresse est retirée des accès :
// pour revenir, l'élève doit être autorisé à nouveau par le coach.
routerAdd("POST", "/api/carnet/supprimer", (e) => {
  if (!e.auth) throw new UnauthorizedError("Connexion requise.");
  const email = String(e.auth.email() || "").toLowerCase();
  let a = null;
  try { a = e.app.findFirstRecordByFilter("acces", "email = {:m}", { m: email }); } catch (_) {}
  const coach = !!(a && a.get("coach")); // le coach garde son accès pour pouvoir se réinscrire
  e.app.runInTransaction((tx) => {
    const u = tx.findRecordById("users", e.auth.id);
    tx.delete(u);
    if (a && !coach) { try { tx.delete(tx.findRecordById("acces", a.id)); } catch (_) {} }
  });
  return e.json(200, { ok: true });
}, $apis.requireAuth("users"));

// Au démarrage du serveur, aucune demande d'IA ne peut être en cours : celles restées « en cours »
// (serveur relancé pendant une lecture, par exemple à une mise à jour) repartent dans la file (01/12/2026).
onBootstrap((e) => {
  e.next();
  try {
    for (const c of ["ia_taches", "resumes"]) {
      for (const r of e.app.findRecordsByFilter(c, "etat = 'en_cours'", "", 200, 0)) { r.set("etat", "attente"); e.app.save(r); }
    }
  } catch (err) { console.log("remise en file IA : " + err); }
});

// Annuler ses lectures d'IA en attente ou en cours (coaching, séances) : l'élève a quitté l'app (Sami, 01/12/2026).
// Une lecture déjà commencée finit son calcul sur le processeur, mais son résultat est jeté et elle n'est jamais relancée.
routerAdd("POST", "/api/carnet/ia/annuler", (e) => {
  if (!e.auth) throw new UnauthorizedError("Connexion requise.");
  let n = 0;
  for (const t of e.app.findRecordsByFilter("ia_taches", "owner = {:o} && type != 'point' && type != 'infos' && (etat = 'attente' || etat = 'en_cours')", "", 50, 0, { o: e.auth.id })) {
    t.set("etat", "echec"); t.set("resultat", "annulé : l'élève a quitté l'app"); t.set("texte", ""); e.app.save(t); n++;
  }
  return e.json(200, { annulees: n });
}, $apis.requireAuth("users"));
