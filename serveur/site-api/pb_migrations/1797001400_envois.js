/// <reference path="../pb_data/types.d.ts" />
// 18/12/2026 : mails groupés envoyés par le site (sans outil payant), séquence de bienvenue,
// lien de paiement privé (Coaching Premium vendu après l'Appel Bilan).
migrate((app) => {
  const ADMIN = "@request.auth.collectionName = 'membres' && @request.auth.admin = true";
  const p = app.findCollectionByNameOrId("produits");
  if (!p.fields.getByName("cle_privee")) p.fields.add(new TextField({ name: "cle_privee", max: 64, hidden: true }));
  app.save(p);

  const ab = app.findCollectionByNameOrId("abonnes");
  if (!ab.fields.getByName("bienvenue_etape")) ab.fields.add(new NumberField({ name: "bienvenue_etape", onlyInt: true, min: 0 }));
  app.save(ab);

  let ev; try { ev = app.findCollectionByNameOrId("envois"); } catch (_) { ev = null; }
  if (!ev) {
    ev = new Collection({
      type: "base", name: "envois",
      listRule: ADMIN, viewRule: ADMIN, createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN,
      fields: [
        { type: "text", name: "objet", max: 200, required: true },
        { type: "text", name: "texte", max: 30000, required: true },
        { type: "json", name: "cible", maxSize: 2000 },           // { produit, sans_produit, etiquette }
        { type: "select", name: "statut", values: ["brouillon", "en_cours", "fini"], maxSelect: 1 },
        { type: "number", name: "total", onlyInt: true },
        { type: "number", name: "envoyes", onlyInt: true },
        { type: "number", name: "erreurs", onlyInt: true },
        { type: "date", name: "lance_le" },
        { type: "date", name: "fini_le" },
        { type: "autodate", name: "created", onCreate: true },
        { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
      ],
    });
    app.save(ev);
  }
  let dq; try { dq = app.findCollectionByNameOrId("envois_dest"); } catch (_) { dq = null; }
  if (!dq) {
    dq = new Collection({
      type: "base", name: "envois_dest",
      listRule: ADMIN, viewRule: ADMIN, createRule: null, updateRule: null, deleteRule: null,
      fields: [
        { type: "relation", name: "envoi", collectionId: ev.id, maxSelect: 1, required: true, cascadeDelete: true },
        { type: "email", name: "email", required: true },
        { type: "text", name: "jeton", max: 64 },
        { type: "select", name: "statut", values: ["attente", "envoye", "erreur"], maxSelect: 1 },
        { type: "date", name: "envoye_le" },
        { type: "autodate", name: "created", onCreate: true },
      ],
      indexes: ["CREATE UNIQUE INDEX idx_envois_dest ON envois_dest (envoi, email)", "CREATE INDEX idx_envois_dest_statut ON envois_dest (statut)"],
    });
    app.save(dq);
  }

  const rg = app.findCollectionByNameOrId("reglages");
  const pose = (cle, valeur) => {
    try { app.findFirstRecordByFilter("reglages", "cle = {:c}", { c: cle }); return; } catch (_) {}
    const r = new Record(rg); r.set("cle", cle); r.set("valeur", valeur); app.save(r);
  };
  pose("envoi_par_heure", 150);    // plafond d'envoi (le serveur mail d'OVH limite autour de 200 par heure)
  pose("bienvenue_mails", []);     // séquence : [{ jours, objet, texte }]
  pose("bienvenue_active", false);
  pose("bienvenue_depuis", "");    // seuls les inscrits après l'allumage la reçoivent
}, (app) => {});
