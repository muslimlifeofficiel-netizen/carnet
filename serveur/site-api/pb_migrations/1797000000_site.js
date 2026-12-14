/// <reference path="../pb_data/types.d.ts" />
// Site Muslim Life : schéma de la base (14/12/2026).
// Modèle repris de Podia : produits, sections, leçons, accès (inscriptions), commandes, audience.
// Principe de sécurité : aucune collection n'est lisible ou modifiable directement par le public.
// Tout passe par les routes /api/ml/* (pb_hooks/site.pb.js), qui vérifient les droits côté serveur.
// Les fichiers des leçons passent par la règle de lecture des leçons (accès vérifié par la base).
migrate((app) => {
  // ---- Membres (connexion par code e-mail, sans mot de passe ; comptes créés par un achat ou par Sami) ----
  const m = new Collection({ type: "auth", name: "membres" });
  m.fields.add(new TextField({ name: "nom", max: 80 }));
  m.fields.add(new SelectField({ name: "genre", values: ["frere", "soeur"], maxSelect: 1 }));
  m.fields.add(new SelectField({ name: "source", values: ["achat", "podia", "manuel"], maxSelect: 1 }));
  m.fields.add(new AutodateField({ name: "created", onCreate: true }));
  m.fields.add(new AutodateField({ name: "updated", onCreate: true, onUpdate: true }));
  m.otp.enabled = true;
  m.otp.duration = 600;
  m.otp.length = 6;
  // Mail de connexion : un lien en un clic (décision 14 du 09/12) et le code à taper si le lien ne s'ouvre pas.
  m.otp.emailTemplate.subject = "Ton code de connexion Muslim Life";
  m.otp.emailTemplate.body =
    '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#111">' +
    "<p>Salam alaykoum,</p>" +
    '<p><a href="{APP_URL}/connexion.html#otp={OTP_ID}.{OTP}" style="display:inline-block;padding:14px 26px;background:#111;color:#fff;border-radius:10px;text-decoration:none;font-weight:700">Entrer dans mon espace</a></p>' +
    "<p>Ou tape ce code : <strong style=\"font-size:20px;letter-spacing:3px\">{OTP}</strong></p>" +
    "<p>Il marche 10 minutes. Si tu n'as rien demandé, ignore ce mail.</p>" +
    "<p>Muslim Life</p></div>";
  m.passwordAuth.enabled = false;
  m.authToken.duration = 1209600; // 14 jours
  m.listRule = null;
  m.viewRule = "id = @request.auth.id";
  m.createRule = null; // pas d'inscription libre : un compte naît d'un achat ou de Sami
  m.updateRule = null; // le nom se change par la route /api/ml/moi
  m.deleteRule = null;
  app.save(m);

  // ---- Produits ----
  const p = new Collection({
    type: "base", name: "produits",
    fields: [
      { type: "text", name: "slug", required: true, max: 60, pattern: "^[a-z0-9-]+$" },
      { type: "text", name: "nom", required: true, max: 120 },
      { type: "select", name: "type", values: ["formation", "coaching", "rendez-vous", "pack", "guide"], maxSelect: 1, required: true },
      { type: "number", name: "prix", onlyInt: true, min: 0 },     // centimes ; 0 = pas vendu en ligne
      { type: "number", name: "prix_3x", onlyInt: true, min: 0 },  // centimes par échéance ; 0 = pas de 3 fois
      { type: "bool", name: "vente_en_ligne" },
      { type: "number", name: "duree_jours", onlyInt: true, min: 0 }, // 0 = à vie
      { type: "text", name: "page", max: 120 },                      // page de vente, ex. oussoul.html
      { type: "url", name: "lien_reservation" },                      // rendez-vous : lien donné après l'achat
      { type: "number", name: "ordre", onlyInt: true },
      { type: "bool", name: "actif" },
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_produits_slug ON produits (slug)"],
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
  });
  app.save(p);
  // un pack ou le Premium contient d'autres produits
  p.fields.add(new RelationField({ name: "contient", collectionId: p.id, maxSelect: 20 }));
  app.save(p);

  // ---- Sections et leçons (comme dans Podia) ----
  const s = new Collection({
    type: "base", name: "sections",
    fields: [
      { type: "relation", name: "produit", collectionId: p.id, maxSelect: 1, required: true, cascadeDelete: true },
      { type: "text", name: "titre", required: true, max: 160 },
      { type: "number", name: "ordre", onlyInt: true },
      { type: "autodate", name: "created", onCreate: true },
    ],
    indexes: ["CREATE INDEX idx_sections_produit ON sections (produit, ordre)"],
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
  });
  app.save(s);

  const l = new Collection({
    type: "base", name: "lecons",
    fields: [
      { type: "relation", name: "section", collectionId: s.id, maxSelect: 1, required: true, cascadeDelete: true },
      { type: "relation", name: "produit", collectionId: p.id, maxSelect: 1, required: true, cascadeDelete: true },
      { type: "text", name: "titre", required: true, max: 200 },
      { type: "number", name: "ordre", onlyInt: true },
      { type: "url", name: "video" },          // lien du lecteur (Bunny Stream ou YouTube non répertorié)
      { type: "editor", name: "contenu", maxSize: 500000 },
      { type: "file", name: "fichiers", maxSelect: 20, maxSize: 104857600, protected: true },
      { type: "bool", name: "apercu" },        // leçon visible sans achat
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE INDEX idx_lecons_section ON lecons (section, ordre)"],
    listRule: null, viewRule: null, // règle de lecture posée plus bas, une fois la collection des accès créée
    createRule: null, updateRule: null, deleteRule: null,
  });
  app.save(l);

  // ---- Commandes ----
  const c = new Collection({
    type: "base", name: "commandes",
    fields: [
      { type: "email", name: "email", required: true },
      { type: "relation", name: "membre", collectionId: m.id, maxSelect: 1 },
      { type: "relation", name: "produit", collectionId: p.id, maxSelect: 1, required: true },
      { type: "number", name: "montant", onlyInt: true },   // centimes, par paiement
      { type: "select", name: "mode", values: ["une_fois", "trois_fois", "manuel"], maxSelect: 1 },
      { type: "select", name: "statut", values: ["en_attente", "payee", "echouee", "remboursee", "annulee"], maxSelect: 1 },
      { type: "number", name: "echeances_payees", onlyInt: true },
      { type: "text", name: "stripe_session", max: 255 },
      { type: "text", name: "stripe_paiement", max: 255 },
      { type: "text", name: "stripe_abonnement", max: 255 },
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE INDEX idx_commandes_session ON commandes (stripe_session)",
      "CREATE INDEX idx_commandes_abonnement ON commandes (stripe_abonnement)",
      "CREATE INDEX idx_commandes_paiement ON commandes (stripe_paiement)",
    ],
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
  });
  app.save(c);

  // ---- Accès (inscriptions) ----
  const a = new Collection({
    type: "base", name: "acces",
    fields: [
      { type: "relation", name: "membre", collectionId: m.id, maxSelect: 1, required: true, cascadeDelete: true },
      { type: "relation", name: "produit", collectionId: p.id, maxSelect: 1, required: true, cascadeDelete: true },
      { type: "select", name: "source", values: ["achat", "pack", "podia", "manuel"], maxSelect: 1 },
      { type: "relation", name: "commande", collectionId: c.id, maxSelect: 1 },
      { type: "date", name: "fin" },          // vide = à vie
      { type: "bool", name: "actif" },
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_acces_membre_produit ON acces (membre, produit)"],
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
  });
  app.save(a);

  // Lecture d'une leçon (et de ses fichiers protégés) : membre avec un accès valide au produit.
  l.viewRule = "@request.auth.collectionName = 'membres' && (apercu = true || (@collection.acces:x.membre ?= @request.auth.id && @collection.acces:x.produit ?= produit && @collection.acces:x.actif ?= true && (@collection.acces:x.fin ?= '' || @collection.acces:x.fin ?> @now)))";
  app.save(l);

  // ---- Progression (chaque membre la sienne) ----
  const g = new Collection({
    type: "base", name: "progression",
    fields: [
      { type: "relation", name: "membre", collectionId: m.id, maxSelect: 1, required: true, cascadeDelete: true },
      { type: "relation", name: "lecon", collectionId: l.id, maxSelect: 1, required: true, cascadeDelete: true },
      { type: "autodate", name: "created", onCreate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_progression ON progression (membre, lecon)"],
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
  });
  app.save(g);

  // ---- Audience (newsletter) ----
  const ab = new Collection({
    type: "base", name: "abonnes",
    fields: [
      { type: "email", name: "email", required: true },
      { type: "text", name: "source", max: 60 },
      { type: "bool", name: "desabonne" },
      { type: "text", name: "jeton", max: 64 },   // lien de désinscription
      { type: "autodate", name: "created", onCreate: true },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_abonnes_email ON abonnes (email)"],
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
  });
  app.save(ab);

  // ---- Événements Stripe déjà traités (un paiement n'ouvre jamais deux fois) ----
  const ev = new Collection({
    type: "base", name: "stripe_evenements",
    fields: [
      { type: "text", name: "evt", required: true, max: 255 },
      { type: "text", name: "type", max: 120 },
      { type: "autodate", name: "created", onCreate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_stripe_evt ON stripe_evenements (evt)"],
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
  });
  app.save(ev);

  // ---- Produits de départ (prix affichés sur les pages de vente du 10/12/2026 ; modifiables dans l'admin) ----
  const ajoute = (d) => { const r = new Record(p); for (const k in d) r.set(k, d[k]); app.save(r); return r; };
  const ouss = ajoute({ slug: "oussoul", nom: "OUSSOUL", type: "formation", prix: 19900, vente_en_ligne: true, duree_jours: 0, page: "oussoul.html", ordre: 1, actif: true });
  const mund = ajoute({ slug: "mundabit", nom: "MUNDABIT", type: "formation", prix: 19900, vente_en_ligne: true, duree_jours: 0, page: "mundabit.html", ordre: 2, actif: true });
  const oukh = ajoute({ slug: "oukhty", nom: "OUKHTY", type: "formation", prix: 19900, vente_en_ligne: true, duree_jours: 0, page: "oukhty.html", ordre: 3, actif: true });
  ajoute({ slug: "coaching-pro", nom: "COACHING PRO", type: "coaching", prix: 35700, prix_3x: 11900, vente_en_ligne: true, duree_jours: 90, page: "coaching-pro.html", ordre: 4, actif: true });
  ajoute({ slug: "phone-coaching", nom: "PHONE COACHING", type: "rendez-vous", prix: 7900, vente_en_ligne: true, duree_jours: 0, page: "phone-coaching.html", ordre: 5, actif: true });
  // Premium : jamais vendu en ligne, jamais de prix public (Appel Bilan d'abord). Accès donné par Sami.
  ajoute({ slug: "coaching-premium", nom: "COACHING PREMIUM", type: "coaching", prix: 0, vente_en_ligne: false, duree_jours: 250, page: "coaching-premium.html", ordre: 6, actif: true });
  void ouss; void mund; void oukh;

  // ---- Réglages de sécurité ----
  const st = app.settings();
  st.meta.appName = "Muslim Life";
  st.meta.senderName = "Muslim Life";
  st.meta.appURL = "https://test.muslimlifefitness.com"; // à changer dans l'admin à la bascule du domaine
  st.meta.hideControls = true;          // pas de modification du schéma depuis l'admin en production
  st.batch.enabled = false;
  st.trustedProxy.headers = ["X-Forwarded-For"];
  st.trustedProxy.useLeftmostIP = false;
  st.rateLimits.enabled = true;
  st.rateLimits.rules = [
    { label: "*:requestOTP", maxRequests: 3, duration: 300 },
    { label: "*:authWithOTP", maxRequests: 8, duration: 300 },
    { label: "*:auth", maxRequests: 10, duration: 60 },
    { label: "POST /api/ml/paiement", maxRequests: 6, duration: 60 },
    { label: "POST /api/ml/newsletter", maxRequests: 3, duration: 300 },
    { label: "/api/ml/", maxRequests: 120, duration: 60 },
    { label: "/api/", maxRequests: 300, duration: 60 },
  ];
  st.backups.cron = "30 3 * * *";      // sauvegarde chaque nuit, 7 gardées
  st.backups.cronMaxKeep = 7;
  st.logs.maxDays = 14;
  st.logs.logIP = true;
  app.save(st);
}, (app) => {
  for (const n of ["stripe_evenements", "abonnes", "progression", "acces", "commandes", "lecons", "sections", "produits", "membres"]) {
    try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {}
  }
});
