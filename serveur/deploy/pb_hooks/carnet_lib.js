// Carnet de Suivi : fonctions du serveur (chargées par carnet.pb.js avec require).
// Moteur de l'IA : "natif" (modèle libre sur ce serveur, par défaut, décision du 30/11/2026)
// ou "claude" (API Claude Haiku 5.5, gardée en réserve : IA_MOTEUR=claude + ANTHROPIC_API_KEY dans /etc/carnet/env).
const PRIX_ENTREE = 0.10 / 1e6, PRIX_SORTIE = 0.50 / 1e6; // Claude Haiku 5.5, requêtes < 100 000 jetons
const MODELE = "claude-haiku-5-5";
const QUOTA_MOIS = { coaching: Infinity, infos: Infinity, phrases: Infinity, seances: Infinity, point: 1, photo: 10 }; // coaching et séances : aucune limite (Sami, 26/12 : deux coachings peuvent tomber le même mois) ; // phrases : l'IA réécrit les phrases du résumé du coaching écrites par le code (08/12) // seances : une lecture = 2 demandes (lecture puis vérification), 08/12 // point : un résumé par jour, écrit après minuit (Sami, 02/12) // photo : 10 par jour (08/12)

// Photo du plat lue par l'IA du Carnet (Sami, 08/12 : « par défaut c'est l'IA du Carnet »). Consigne fixée ici, jamais par l'app.
// Aucun poids deviné (Sami, 03/12). La photo n'est pas gardée : effacée dès la réponse.
const CONSIGNE_PHOTO = "Tu identifies les aliments d'un repas sur une photo pour les chercher dans une table d'aliments française (Ciqual).\n" +
  "Règles :\n- Une entrée par aliment distinct. Un plat composé qu'on note en une fois (tajine, couscous, lasagnes) est une seule entrée.\n" +
  "- \"nom\" : le nom de l'aliment en français, simple (« riz blanc cuit », « poulet rôti », « œuf dur »), sans quantité.\n" +
  "- \"nombre\" : seulement si on peut compter des pièces (2 œufs, 1 banane, 3 dattes), sinon null.\n" +
  "- \"grammes\" : toujours null. Ne devine jamais un poids.\n" +
  "- N'invente rien : si tu ne reconnais pas un aliment, décris-le simplement. Pas d'aliment : liste vide.\n" +
  "Réponds UNIQUEMENT avec un objet JSON valide : {\"aliments\":[{\"nom\":\"\",\"nombre\":null,\"grammes\":null}]}";
function appelPhoto(image, en) {
  const consignePhoto = en ? CONSIGNE_PHOTO.replace("le nom de l'aliment en français, simple (« riz blanc cuit », « poulet rôti », « œuf dur »)", "le nom de l'aliment en anglais, simple (« white rice, cooked », « roast chicken », « hard-boiled egg »)") : CONSIGNE_PHOTO;
  if (!/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(image)) throw new Error("photo invalide");
  const t0 = Date.now();
  const res = $http.send({ url: IA_NATIF_URL, method: "POST", timeout: 600, headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "system", content: consignePhoto },
      { role: "user", content: [{ type: "text", text: "Quels aliments vois-tu sur cette photo ?" }, { type: "image_url", image_url: { url: image } }] }],
      max_tokens: 300, temperature: 0.1, response_format: { type: "json_object" }, chat_template_kwargs: { enable_thinking: false } }) }); // 300 : la liste d'aliments est courte (08/12)
  if (res.statusCode !== 200) throw new Error("IA native " + res.statusCode + " " + toString(res.body, 300));
  const j = res.json || {};
  const t = String((((j.choices || [])[0] || {}).message || {}).content || "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  if (!t) throw new Error("réponse vide");
  return { texte: t, entree: (j.usage || {}).prompt_tokens || 0, sortie: (j.usage || {}).completion_tokens || 0, moteur: "natif", secondes: Math.round((Date.now() - t0) / 1000),
    mesure: { total_s: Math.round((Date.now() - t0) / 100) / 10 } };
}
function moteur() { return ($os.getenv("IA_MOTEUR") || "natif") === "claude" ? "claude" : "natif"; }
const IA_NATIF_URL = "http://127.0.0.1:8091/v1/chat/completions";

// Droits d'un chemin : seuls ces chemins existent. Calculés ici, jamais par l'app.
function analyseChemin(path, auth) {
  if (typeof path !== "string" || !/^[A-Za-z0-9_\-.~:@+]+(\/[A-Za-z0-9_\-.~:@+]+)*$/.test(path)) return { err: "chemin invalide" };
  const s = path.split("/");
  if (s.length % 2 !== 0 || s.length > 16) return { err: "chemin de document invalide" };
  const coll = s.slice(0, -1).join("/");
  const genre = auth.getString("genre");
  if (s[0] === "data" && s[1] === "users") {
    if (s[2] !== auth.id) return { err: "interdit" };
    return { coll, prive: true, ecriture: "owner", owner: auth.id, genre };
  }
  if (!genre) return { err: "choisis frère ou sœur d'abord" };
  if (s[0] === "classement") {
    if (s.length !== 2 || s[1] !== auth.id) return { err: "interdit" };
    return { coll, prive: false, ecriture: "owner", owner: auth.id, genre };
  }
  if (s[0] === "pactes" || s[0] === "clans") return { coll, prive: false, ecriture: "tous", owner: auth.id, genre };
  return { err: "chemin non autorisé" };
}

function moisDe(d) { return d.toISOString().slice(0, 7); }

function compteMois(app, ownerId, type) {
  const recs = app.findRecordsByFilter("ia_journal", "owner = {:o} && type = {:t} && mois = {:m} && echec = false", "", 100, 0,
    { o: ownerId, t: type, m: moisDe(new Date()) });
  return recs.length;
}

function journalIA(app, ownerId, type, entree, sortie, echec, rep) {
  const col = app.findCollectionByNameOrId("ia_journal");
  const r = new Record(col);
  const m = (rep && rep.moteur) || moteur();
  r.set("owner", ownerId); r.set("type", type); r.set("mois", moisDe(new Date()));
  r.set("entree", entree || 0); r.set("sortie", sortie || 0);
  r.set("cout", m === "claude" ? Math.round(((entree || 0) * PRIX_ENTREE + (sortie || 0) * PRIX_SORTIE) * 1e6) / 1e6 : 0);
  r.set("echec", !!echec); r.set("moteur", m); r.set("secondes", (rep && rep.secondes) || 0);
  try { app.save(r); } catch (x) { console.log("journal de l'IA non écrit : " + x); } // le journal ne bloque jamais une demande
}

// Appel au modèle libre du serveur (llama.cpp). Une demande à la fois, réflexion coupée pour aller vite.
function appelNatif(systeme, texte, maxSortie, json) {
  const t0 = Date.now();
  const corps = {
    // JSON sur une seule ligne : l'indentation coûte des jetons, et chaque jeton coûte du temps sur ce serveur (08/12/2026)
    messages: [{ role: "system", content: systeme + (json ? "\nÉcris le JSON sur une seule ligne, sans retours à la ligne ni indentation." : "") }, { role: "user", content: texte }],
    max_tokens: maxSortie || 800,
    temperature: json ? 0.1 : 0.4,
    top_p: 0.9,
    cache_prompt: true, // la consigne, identique d'un élève à l'autre, n'est lue qu'une fois
    chat_template_kwargs: { enable_thinking: false },
  };
  if (json) corps.response_format = { type: "json_object" }; // le modèle ne peut écrire que du JSON valide
  const res = $http.send({
    url: IA_NATIF_URL, method: "POST", timeout: 1800,
    headers: { "content-type": "application/json" }, body: JSON.stringify(corps),
  });
  if (res.statusCode !== 200) throw new Error("IA native " + res.statusCode + " " + toString(res.body, 300));
  const j = res.json || {};
  let t = (((j.choices || [])[0] || {}).message || {}).content || "";
  t = String(t).replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  if (!t) throw new Error("réponse vide");
  const tm = j.timings || {};
  return { texte: t, entree: (j.usage || {}).prompt_tokens || 0, sortie: (j.usage || {}).completion_tokens || 0,
    moteur: "natif", secondes: Math.round((Date.now() - t0) / 1000),
    mesure: { total_s: Math.round((Date.now() - t0) / 100) / 10, lu: tm.prompt_n || 0, deja_lu: tm.cache_n || 0, lecture_s: Math.round((tm.prompt_ms || 0) / 100) / 10,
      ecrit: tm.predicted_n || 0, ecriture_s: Math.round((tm.predicted_ms || 0) / 100) / 10 } };
}

// « Mon IA » (03/12) : l'élève peut mettre sa propre clé (Anthropic, OpenAI, OpenRouter ou son serveur compatible OpenAI).
// Lue dans son carnet (data/users/<id>/monia) ; si elle échoue, l'IA du Carnet prend le relais.
function iaPerso(app, owner) {
  if (!owner) return null;
  let rec = null; try { rec = app.findFirstRecordByData("docs", "path", "data/users/" + owner + "/monia"); } catch (_) { return null; }
  let c = {}; try { c = JSON.parse(toString(rec.get("data"))) || {}; } catch (_) { return null; }
  const def = { anthropic: "claude-haiku-5-5", openai: "", openrouter: "", serveur: "" };
  if (!(c.fournisseur in def) || c.pause) return null;
  c.modele = c.modele || def[c.fournisseur];
  if (!c.modele) return null;
  if (c.fournisseur === "serveur" ? !/^https:\/\//.test(c.adresse || "") : !c.cle) return null;
  return c;
}
function appelPerso(c, systeme, texte, maxSortie, json) {
  const t0 = Date.now();
  let res, t = "", entree = 0, sortie = 0;
  if (c.fournisseur === "anthropic") {
    res = $http.send({ url: "https://api.anthropic.com/v1/messages", method: "POST", timeout: 120,
      headers: { "content-type": "application/json", "x-api-key": c.cle, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: c.modele, max_tokens: maxSortie || 800, system: systeme + (json ? "\nRéponds uniquement par un objet JSON valide." : ""), messages: [{ role: "user", content: texte }] }) });
    if (res.statusCode !== 200) throw new Error("IA de l'élève " + res.statusCode + " " + toString(res.body, 200));
    const j = res.json || {};
    t = (j.content || []).filter((x) => x.type === "text").map((x) => x.text).join("\n").trim();
    entree = (j.usage || {}).input_tokens || 0; sortie = (j.usage || {}).output_tokens || 0;
  } else {
    const url = c.fournisseur === "openai" ? "https://api.openai.com/v1/chat/completions" : c.fournisseur === "openrouter" ? "https://openrouter.ai/api/v1/chat/completions" : String(c.adresse).replace(/\/+$/, "") + "/v1/chat/completions";
    const h = { "content-type": "application/json" }; if (c.cle) h.authorization = "Bearer " + c.cle;
    res = $http.send({ url, method: "POST", timeout: 180, headers: h,
      body: JSON.stringify({ model: c.modele, max_tokens: maxSortie || 800, messages: [{ role: "system", content: systeme + (json ? "\nRéponds uniquement par un objet JSON valide." : "") }, { role: "user", content: texte }] }) });
    if (res.statusCode !== 200) throw new Error("IA de l'élève " + res.statusCode + " " + toString(res.body, 200));
    const j = res.json || {};
    t = String((((j.choices || [])[0] || {}).message || {}).content || "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    entree = (j.usage || {}).prompt_tokens || 0; sortie = (j.usage || {}).completion_tokens || 0;
  }
  if (!t) throw new Error("réponse vide");
  return { texte: t, entree, sortie, moteur: "eleve:" + c.fournisseur, secondes: Math.round((Date.now() - t0) / 1000) };
}
// Avec l'élève : sa propre IA d'abord, l'IA du Carnet si elle échoue.
function appelIAPour(app, owner, systeme, texte, maxSortie, json) {
  const c = iaPerso(app, owner);
  if (c) { try { return appelPerso(c, systeme, texte, maxSortie, json); } catch (e) { console.log("IA de l'élève en échec, relais par l'IA du Carnet : " + e); } }
  return appelIA(systeme, texte, maxSortie, json);
}

// Point d'entrée unique : choisit le moteur.
function appelIA(systeme, texte, maxSortie, json) {
  if (moteur() === "claude") {
    const t0 = Date.now();
    const r = appelClaude(systeme + (json ? "\nRéponds uniquement par un objet JSON valide." : ""), texte, maxSortie);
    r.moteur = "claude"; r.secondes = Math.round((Date.now() - t0) / 1000);
    return r;
  }
  return appelNatif(systeme, texte, maxSortie, json);
}

// Garde-fou du résumé : un petit modèle peut se tromper de chiffre. Tout nombre écrit doit exister dans les données.
function nombresDe(o, acc) {
  acc = acc || new Set();
  if (typeof o === "number") { acc.add(o); acc.add(Math.round(o)); acc.add(Math.round(o * 10) / 10); acc.add(Math.abs(Math.round(o * 10) / 10)); }
  else if (o && typeof o === "object") for (const k in o) nombresDe(o[k], acc);
  return acc;
}
function resumeSur(texte, d) {
  let t = String(texte).replace(/—|–/g, ",").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").replace(/\s+/g, " ").trim();
  if (!t || t.split(" ").length > 90) return null;
  const permis = nombresDe(d);
  permis.add(d.jours.length); for (let i = 0; i <= 7; i++) permis.add(i); // compter les jours de la semaine
  // différences de poids calculées par le serveur
  const pesees = d.corps.map((c) => (c.balance && c.balance.kg) || c.poids).filter((x) => typeof x === "number");
  if (pesees.length >= 2) { const e = Math.round((pesees[pesees.length - 1] - pesees[0]) * 10) / 10; permis.add(e); permis.add(Math.abs(e)); }
  const vus = t.replace(/(\d),(\d)/g, "$1.$2").match(/\d+(\.\d+)?/g) || [];
  for (const v of vus) if (!permis.has(Number(v))) return null;
  return t;
}

// Appel à Claude. Lance une erreur si la clé manque ou si l'appel échoue (l'appelant prévoit le repli).
function appelClaude(systeme, texte, maxSortie) {
  const cle = $os.getenv("ANTHROPIC_API_KEY");
  if (!cle) throw new Error("clé API absente");
  const res = $http.send({
    url: "https://api.anthropic.com/v1/messages",
    method: "POST",
    timeout: 90,
    headers: { "content-type": "application/json", "x-api-key": cle, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: MODELE, max_tokens: maxSortie || 800, system: systeme, messages: [{ role: "user", content: texte }] }),
  });
  if (res.statusCode !== 200) throw new Error("API " + res.statusCode + " " + toString(res.body, 300));
  const j = res.json || {};
  const t = (j.content || []).filter((c) => c.type === "text").map((c) => c.text).join("\n").trim();
  if (!t) throw new Error("réponse vide");
  return { texte: t, entree: (j.usage || {}).input_tokens || 0, sortie: (j.usage || {}).output_tokens || 0 };
}

function alerte(app, sujet, texte) {
  const a = $os.getenv("COACH_EMAIL");
  if (!a) return;
  try {
    const s = app.settings();
    app.newMailClient().send(new MailerMessage({
      from: { address: s.meta.senderAddress, name: s.meta.senderName || "Carnet de Suivi" },
      to: [{ address: a }], subject: "[Carnet] " + sujet, text: texte,
    }));
  } catch (e) { console.log("alerte non envoyée : " + e); }
}

// Données d'un élève, sans rien qui l'identifie : seulement des chiffres et des états.
function donneesAnonymes(app, ownerId, jourISO) {
  const debut = new Date(new Date(jourISO + "T00:00:00Z").getTime() - 6 * 86400000).toISOString().slice(0, 10);
  const recs = app.findRecordsByFilter("docs", "owner = {:o} && prive = true", "-updated", 400, 0, { o: ownerId });
  const jours = [], corps = [], bilans = [];
  let coaching = null;
  for (const r of recs) {
    const cle = r.getString("path").split("/").pop();
    let d = {};
    try { d = JSON.parse(toString(r.get("data"))); } catch (_) {}
    if (/^\d{4}-\d{2}-\d{2}$/.test(cle) && cle >= debut && cle <= jourISO) jours.push({ jour: cle, ...nettoie(d) });
    else if (/^corps-\d{4}-\d{2}-\d{2}$/.test(cle) && cle.slice(6) >= debut) corps.push({ jour: cle.slice(6), ...nettoie(d) });
    else if (/^bilan-/.test(cle) && bilans.length < 2) bilans.push({ cle, ...nettoie(d) });
    else if (/^coaching-ia/.test(cle) && !coaching) coaching = nettoie(d);
  }
  jours.sort((a, b) => (a.jour < b.jour ? -1 : 1));
  corps.sort((a, b) => (a.jour < b.jour ? -1 : 1)); // du plus ancien au plus récent (sinon l'écart de poids est inversé)
  return { periode: { du: debut, au: jourISO }, jours, corps, bilans, coaching };
}

// Garde chiffres, booléens et textes courts (états) ; retire les textes libres, ids de photos et adresses.
function nettoie(o, prof) {
  prof = prof || 0;
  if (o === null || o === undefined || prof > 4) return undefined;
  if (typeof o === "number" || typeof o === "boolean") return o;
  if (typeof o === "string") return o.length <= 24 && !/@|https?:/.test(o) ? o : undefined;
  if (Array.isArray(o)) return o.slice(0, 40).map((x) => nettoie(x, prof + 1)).filter((x) => x !== undefined);
  const r = {};
  for (const k in o) {
    if (/photo|avatar|image|pdf|mail|nom|pseudo|perso|note|texte|description|id$/i.test(k)) continue;
    const v = nettoie(o[k], prof + 1);
    if (v !== undefined) r[k] = v;
  }
  return r;
}

// Résumé sans IA : toujours disponible.
function resumeCalcule(d) {
  const n = d.jours.length;
  const p = [];
  p.push(n === 0 ? "Aucun pointage ces 7 derniers jours. On reprend aujourd'hui." :
    n + (n > 1 ? " jours pointés" : " jour pointé") + " sur les 7 derniers jours.");
  const pesees = d.corps.map((c) => (c.balance && c.balance.kg) || c.poids).filter((x) => typeof x === "number");
  if (pesees.length >= 2) {
    const e = Math.round((pesees[pesees.length - 1] - pesees[0]) * 10) / 10;
    p.push("Poids sur la semaine : " + (e > 0 ? "+" : "") + String(e).replace(".", ",") + " kg.");
  }
  if (n >= 6) p.push("Belle régularité. Continue comme ça.");
  else if (n > 0 && n <= 3) p.push("Vise un pointage chaque jour, même court.");
  return p.join(" ");
}

const SYSTEME_RESUME = [
  "Tu écris le résumé du jour d'un élève du coaching Muslim Life, en français, en le tutoyant.",
  "Style : phrases courtes, direct, sobre, fraternel, jamais vendeur. Pas d'emoji, pas de tiret cadratin.",
  "3 ou 4 phrases, 60 mots au plus, deux chiffres au plus.",
  "Tu n'inventes rien. Une donnée absente n'est pas un échec : ne dis jamais qu'une chose non notée n'a pas été faite.",
  "Ne nomme aucun trouble ni maladie. Face à un signal de santé inquiétant, conseille d'en parler à son coach.",
  "Aucune citation religieuse. Termine par un conseil concret pour aujourd'hui.",
  "Tu reçois seulement des chiffres et des états, au format JSON.",
  "Les chiffres utiles sont dans « calculs » : recopie-les tels quels, n'en calcule aucun toi-même.",
  "Écris seulement le résumé, sans titre ni introduction.",
].join("\n");

// Chiffres préparés par le serveur : l'IA n'a rien à calculer, seulement à écrire.
function calculs(d) {
  const pesees = d.corps.map((c) => (c.balance && c.balance.kg) || c.poids).filter((x) => typeof x === "number");
  const c = { jours_pointes_sur_7: d.jours.length };
  if (pesees.length >= 2) c.ecart_poids_kg_semaine = Math.round((pesees[pesees.length - 1] - pesees[0]) * 10) / 10;
  if (pesees.length) c.dernier_poids_kg = pesees[pesees.length - 1];
  return c;
}

// À minuit (heure de l'élève) : le résumé calculé est posé tout de suite, l'élève a toujours quelque chose.
// S'il a accepté l'IA, la version IA est mise en file et remplace le texte dans la nuit (traiterFile).
function genererResumes(app) {
  const maintenant = Date.now();
  for (const u of app.findAllRecords("users")) {
    const decalage = u.getInt("decalage"); // getTimezoneOffset() de l'élève : minutes
    const local = new Date(maintenant - decalage * 60000);
    if (local.getUTCHours() !== 0) continue;
    const jour = local.toISOString().slice(0, 10);
    const veille = new Date(local.getTime() - 86400000).toISOString().slice(0, 10);
    try { app.findFirstRecordByFilter("resumes", "owner = {:o} && jour = {:j}", { o: u.id, j: jour }); continue; } catch (_) {}

    const col = app.findCollectionByNameOrId("resumes");
    const r = new Record(col);
    r.set("owner", u.id); r.set("jour", jour);

    // Rien de nouveau depuis le dernier résumé : on le garde, sans appel à l'IA.
    let dernier = null;
    try { dernier = app.findRecordsByFilter("resumes", "owner = {:o}", "-jour", 1, 0, { o: u.id })[0] || null; } catch (_) {}
    if (dernier) {
      const neufs = app.findRecordsByFilter("docs", "owner = {:o} && updated > {:t}", "", 1, 0, { o: u.id, t: dernier.getString("created") });
      if (neufs.length === 0) {
        r.set("texte", dernier.getString("texte")); r.set("source", "repris"); r.set("etat", "fait");
        app.save(r); continue;
      }
    }

    r.set("texte", resumeCalcule(donneesAnonymes(app, u.id, veille))); r.set("source", "calcul");
    let consent = {};
    try { consent = JSON.parse(toString(u.get("consentement"))) || {}; } catch (_) {}
    r.set("etat", consent.ia === true ? "attente" : "fait");
    app.save(r);
  }
}

// File de l'IA : une seule demande à la fois, appelée chaque minute.
// Priorité aux demandes de l'élève (coaching, séances), puis aux résumés de la nuit.
// Une demande bloquée plus de 40 minutes (serveur redémarré) est remise en file.
function traiterFile(app) {
  const bloque = new Date(Date.now() - 40 * 60000).toISOString().replace("T", " ");
  for (const c of ["ia_taches", "resumes"]) {
    for (const r of app.findRecordsByFilter(c, "etat = 'en_cours' && updated < {:t}", "", 20, 0, { t: bloque })) { r.set("etat", "attente"); app.save(r); }
  }
  if (app.findRecordsByFilter("ia_taches", "etat = 'en_cours'", "", 1, 0).length) return false;
  if (app.findRecordsByFilter("resumes", "etat = 'en_cours'", "", 1, 0).length) return false;

  // demandes de l'élève d'abord ; les résumés du jour seulement une fois le jour fini (après minuit UTC)
  const auj = new Date().toISOString().slice(0, 10);
  const t = app.findRecordsByFilter("ia_taches", "etat = 'attente' && type != 'point'", "created", 1, 0)[0]
    || app.findRecordsByFilter("ia_taches", "etat = 'attente' && type = 'point' && mois < {:j}", "created", 1, 0, { j: auj })[0];
  if (t) { traiterTache(app, t); return true; }
  const r = app.findRecordsByFilter("resumes", "etat = 'attente'", "created", 1, 0)[0];
  if (r) { traiterResume(app, r); return true; }
  return false;
}

// Boucle de la file (08/12/2026, chantier vitesse) : lancée chaque minute, elle regarde la file toutes les 1,5 s
// pendant 55 s. Une demande démarre donc en 2 s au lieu d'attendre la minute suivante, et la demande de l'élève
// ne garde plus sa connexion ouverte pendant tout le calcul. Un bail en mémoire empêche deux boucles en même temps.
function boucleFile(app) {
  const st = app.store();
  const bail = st.get("ia_boucle");
  if (bail && bail.jusqua > Date.now()) return;
  const moi = $security.randomString(10);
  const prends = (ms) => st.set("ia_boucle", { id: moi, jusqua: Date.now() + ms });
  const fin = Date.now() + 55000;
  prends(5000);
  try {
    while (Date.now() < fin) {
      const b = st.get("ia_boucle");
      if (!b || b.id !== moi) return;
      prends(45 * 60000); // pendant un calcul (au plus 30 min par demande)
      let fait = false;
      try { fait = traiterFile(app); } catch (x) { console.log("file de l'IA : " + x); }
      prends(5000);
      if (!fait) sleep(1500);
    }
  } finally {
    const b = st.get("ia_boucle");
    if (b && b.id === moi) st.remove("ia_boucle");
  }
}

// Au démarrage du serveur, aucune demande n'est en cours : celles marquées « en_cours » ont été coupées (mise à jour,
// redémarrage). Remises en file tout de suite, au lieu d'attendre 40 minutes (08/12/2026).
function relanceCoupees(app) {
  for (const c of ["ia_taches", "resumes"]) {
    for (const r of app.findRecordsByFilter(c, "etat = 'en_cours'", "", 200, 0)) { r.set("etat", "attente"); app.save(r); }
  }
}

function traiterTache(app, t) {
  const texteTache = t.getString("texte"); // gardé pour contrôler le résumé réécrit (10/12)
  t.set("etat", "en_cours"); t.set("essais", t.getInt("essais") + 1); app.save(t);
  const type = t.getString("type");
  try {
    const rep = type === "photo" ? appelPhoto(t.getString("texte"), /English/.test(t.getString("consigne"))) : appelIAPour(app, t.getString("owner"), t.getString("consigne") || "Tu aides le Carnet de Suivi. Réponds en français.",
      t.getString("texte"), Math.min(t.getInt("max") || 3000, 6000), t.getBool("json"));
    if (t.getBool("json")) JSON.parse(rep.texte.replace(/^```(json)?|```$/g, "").trim()); // JSON vérifié avant d'être rendu
    try { if (app.findRecordById("ia_taches", t.id).getString("etat") !== "en_cours") return; } catch (_) { return; } // annulée pendant le calcul (l'élève a quitté l'app)
    journalIA(app, t.getString("owner"), type, rep.entree, rep.sortie, false, rep);
    try { t.set("mesure", rep.mesure || null); } catch (_) {}
    t.set("resultat", rep.texte); t.set("etat", "fait"); t.set("texte", ""); app.save(t); // le texte du PDF n'est pas gardé
    if (type === "phrases") { try { poserPhrases(app, t.getString("owner"), t.getString("cible"), rep.texte); } catch (x) { console.log("phrases du coaching non posées : " + x); } }
    if (type === "infos") { try { poserInfos(app, t.getString("owner"), t.getString("cible"), rep.texte); } catch (x) { console.log("détail du coaching non posé : " + x); } }
    if (type === "point") { try { poserResume(app, t.getString("owner"), t.getString("mois"), pointFidele(texteTache, rep.texte)); } catch (x) { console.log("résumé du jour non posé : " + x); } }
  } catch (err) {
    try { if (app.findRecordById("ia_taches", t.id).getString("etat") !== "en_cours") return; } catch (_) { return; }
    journalIA(app, t.getString("owner"), type, 0, 0, true);
    if (type === "photo") { t.set("etat", "echec"); t.set("texte", ""); t.set("resultat", String(err).slice(0, 300)); app.save(t); return; } // l'élève attend : pas de seconde chance, photo effacée
    if (t.getInt("essais") < 2) { t.set("etat", "attente"); app.save(t); return; } // une seconde chance
    t.set("etat", "echec"); t.set("texte", ""); app.save(t);
    alerte(app, "IA indisponible", "Une demande « " + type + " » a échoué deux fois : " + err);
  }
}

// Résumé du jour (10/12/2026, Sami : « le résumé voit tous les jours comme pointés alors que j'en ai raté plein ») :
// l'IA ne fait que rendre fluide le brouillon de l'app. Si elle perd un chiffre du brouillon, en ajoute un,
// ou parle de « tous les jours » alors que le brouillon ne le dit pas, on garde le brouillon tel quel.
function pointFidele(texteTache, texteIA) {
  const i = String(texteTache || "").indexOf("BROUILLON");
  if (i < 0) return texteIA;
  let b = null;
  try { b = JSON.parse(String(texteTache).slice(String(texteTache).indexOf("{", i))); } catch (_) { return texteIA; }
  if (!b || !b.apercu) return texteIA;
  const brouillon = JSON.stringify({ apercu: b.apercu, resume: b.resume || "", conseil: b.conseil || "" });
  let r = null;
  try { r = JSON.parse(String(texteIA).replace(/^```(json)?|```$/g, "").trim()); } catch (_) { return brouillon; }
  if (!r || typeof r.apercu !== "string") return brouillon;
  const src = [b.apercu, b.resume, b.conseil].join(" "), ia = [r.apercu, r.resume, r.conseil].join(" ");
  const MOTS = { deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, two: 2, three: 3, four: 4, five: 5, seven: 7, eight: 8, nine: 9, ten: 10 };
  const chiffres = (x) => String(x).replace(/\b(deux|trois|quatre|cinq|six|sept|huit|neuf|dix|two|three|four|five|seven|eight|nine|ten)\b/gi, (m) => MOTS[m.toLowerCase()]);
  const nombres = (x) => (chiffres(x).match(/\d+(?:[.,]\d+)?/g) || []).map((n) => n.replace(".", ",")).sort().join("|");
  if (nombres(src) !== nombres(ia)) return brouillon;
  const tous = /tous les jours|chaque jour de la semaine|sans (en )?(rater|manquer)|aucun jour (raté|manqué)|7 jours sur 7|7 sur 7|semaine (complète|parfaite)|every (single )?day|without (missing|skipping)|7 (days )?out of 7|(full|perfect) week/i;
  if (tous.test(ia) && !tous.test(src) && !/7 jours pointés sur 7|7 days checked in out of 7/.test(src)) return brouillon;
  return texteIA;
}

// Le résumé du jour écrit dans le carnet de l'élève (document ia-AAAA-MM-JJ), comme le faisait l'app.
function poserResume(app, owner, jour, texte) {
  const r = JSON.parse(texte.replace(/^```(json)?|```$/g, "").trim());
  if (!r || typeof r.apercu !== "string" || !r.apercu) throw new Error("résumé sans aperçu");
  const doc = { type: "ia", jour, apercu: r.apercu, conseil: typeof r.conseil === "string" ? r.conseil : "",
    resumeGlobal: r.resume && (typeof r.resume === "string" || typeof r.resume === "object") ? r.resume : null, maj: new Date().toISOString() };
  const path = "data/users/" + owner + "/ia-" + jour;
  let rec = null;
  try { rec = app.findFirstRecordByData("docs", "path", path); } catch (_) {}
  if (!rec) {
    const u = app.findRecordById("users", owner);
    rec = new Record(app.findCollectionByNameOrId("docs"));
    rec.set("path", path); rec.set("coll", "data/users/" + owner); rec.set("owner", owner);
    rec.set("prive", true); rec.set("ecriture", "owner"); rec.set("genre", u.getString("genre"));
  }
  rec.set("data", doc); app.save(rec);
}

// Détail du coaching : ajouté à la fiche déjà enregistrée par l'app (le résumé y est déjà).
function poserInfos(app, owner, path, texte) {
  if (path.indexOf("data/users/" + owner + "/") !== 0) throw new Error("fiche d'un autre élève");
  const o = JSON.parse(texte.slice(texte.indexOf("{"), texte.lastIndexOf("}") + 1));
  const infos = o.infos || o;
  const rec = app.findFirstRecordByData("docs", "path", path);
  let d = {}; try { d = JSON.parse(toString(rec.get("data"))) || {}; } catch (_) {}
  d.infos = Object.assign({}, d.infos || {}, infos);
  rec.set("data", d); app.save(rec);
}

// Phrases du résumé du coaching réécrites par l'IA (08/12/2026) : remplacent celles du code, seulement si elles sont là.
function poserPhrases(app, owner, path, texte) {
  if (path.indexOf("data/users/" + owner + "/") !== 0) throw new Error("fiche d'un autre élève");
  const o = JSON.parse(texte.slice(texte.indexOf("{"), texte.lastIndexOf("}") + 1));
  const rec = app.findFirstRecordByData("docs", "path", path);
  let d = {}; try { d = JSON.parse(toString(rec.get("data"))) || {}; } catch (_) {}
  const r = d.resume; if (!r) return;
  const ok = (x) => typeof x === "string" && x.trim().length > 0 ? x.trim().slice(0, 900) : null;
  if (r.ou_tu_en_es) { if (ok(o.phrase)) r.ou_tu_en_es.phrase = ok(o.phrase); if (ok(o.a_retenir)) r.ou_tu_en_es.a_retenir = ok(o.a_retenir); }
  for (const k of ["sante", "sport", "nutrition"]) if (r[k] && ok(o[k])) r[k].resume = ok(o[k]);
  d.resume = r; d.phrases_ia = new Date().toISOString();
  rec.set("data", d); app.save(rec);
}

function traiterResume(app, r) {
  r.set("etat", "en_cours"); app.save(r);
  const veille = new Date(new Date(r.getString("jour") + "T00:00:00Z").getTime() - 86400000).toISOString().slice(0, 10);
  const d = donneesAnonymes(app, r.getString("owner"), veille);
  d.calculs = calculs(d);
  try {
    const rep = appelIAPour(app, r.getString("owner"), SYSTEME_RESUME, JSON.stringify(d), 220, false);
    const sur = resumeSur(rep.texte, d);
    journalIA(app, r.getString("owner"), "resume", rep.entree, rep.sortie, !sur, rep);
    if (sur) { r.set("texte", sur); r.set("source", "ia"); }
    r.set("etat", sur ? "fait" : "echec"); // échec : le résumé calculé reste, rien de faux n'est montré
    app.save(r);
  } catch (err) {
    journalIA(app, r.getString("owner"), "resume", 0, 0, true);
    r.set("etat", "echec"); app.save(r);
    console.log("résumé IA en échec : " + err);
  }
}

// Chaque matin à 7 h (heure du serveur) : un seul mail si des résumés sont restés sans IA.
function bilanNuit(app) {
  const hier = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const n = app.findRecordsByFilter("resumes", "etat = 'echec' && jour >= {:j}", "", 500, 0, { j: hier }).length;
  const reste = app.findRecordsByFilter("resumes", "etat = 'attente' && jour < {:j}", "", 500, 0, { j: hier }).length;
  if (n + reste > 0) alerte(app, "IA de la nuit", n + " résumé(s) gardé(s) en version calculée, " + reste + " encore en attente. Rien de faux n'a été montré aux élèves.");
}

// Ce que l'app voit d'une demande : son état, et le résultat quand il est prêt.
function tacheVue(t) {
  let mesure = null; try { mesure = JSON.parse(toString(t.get("mesure"))); } catch (_) {}
  const v = { id: t.id, etat: t.getString("etat"), text: t.getString("etat") === "fait" ? t.getString("resultat") : "", mesure: mesure };
  // photo en échec : l'app dit si c'est la lecture d'image qui manque au serveur (projecteur de vision pas encore installé)
  if (t.getString("type") === "photo" && v.etat === "echec") v.raison = /image|mmproj|multimodal|vision/i.test(t.getString("resultat")) ? "vision" : "autre";
  return v;
}

module.exports = { iaPerso, appelIAPour, tacheVue, genererResumes, traiterFile, traiterTache, boucleFile, relanceCoupees, bilanNuit, appelIA, moteur, resumeSur, calculs, analyseChemin, compteMois, journalIA, appelClaude, alerte, donneesAnonymes, resumeCalcule, SYSTEME_RESUME, QUOTA_MOIS };
