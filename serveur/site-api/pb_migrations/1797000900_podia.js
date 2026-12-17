/// <reference path="../pb_data/types.d.ts" />
// Ce que Podia fait et que le site ne faisait pas (17/12/2026) :
//  - paiement en 2 à 12 fois (Podia : Premium en 6 fois), au lieu de 3 fois figé ;
//  - suivi des échéances (dernière payée, échéance en échec) ;
//  - paniers abandonnés (relance par mail, comme Podia) ;
//  - segments d'audience enregistrés.
migrate((app) => {
  const p = app.findCollectionByNameOrId("produits");
  if (!p.fields.getByName("nb_echeances")) p.fields.add(new NumberField({ name: "nb_echeances", onlyInt: true, min: 0, max: 12 }));
  app.save(p);
  app.db().newQuery("UPDATE produits SET nb_echeances = 3 WHERE prix_3x > 0 AND (nb_echeances IS NULL OR nb_echeances = 0)").execute();

  const c = app.findCollectionByNameOrId("commandes");
  if (!c.fields.getByName("nb_echeances")) c.fields.add(new NumberField({ name: "nb_echeances", onlyInt: true, min: 0, max: 12 }));
  if (!c.fields.getByName("echeance_derniere")) c.fields.add(new DateField({ name: "echeance_derniere" }));
  if (!c.fields.getByName("echeance_en_echec")) c.fields.add(new BoolField({ name: "echeance_en_echec" }));
  if (!c.fields.getByName("relance_panier")) c.fields.add(new DateField({ name: "relance_panier" }));
  app.save(c);
  app.db().newQuery("UPDATE commandes SET nb_echeances = 3 WHERE mode = 'trois_fois' AND (nb_echeances IS NULL OR nb_echeances = 0)").execute();

  const rg = app.findCollectionByNameOrId("reglages");
  const pose = (cle, valeur) => {
    try { app.findFirstRecordByFilter("reglages", "cle = {:c}", { c: cle }); return; } catch (_) {}
    const r = new Record(rg); r.set("cle", cle); r.set("valeur", valeur); app.save(r);
  };
  pose("panier_relance", false); // mail « tu as laissé quelque chose » : éteint tant que Sami ne l'allume pas
  pose("segments", []);          // segments d'audience enregistrés depuis le back-office
}, (app) => {});
