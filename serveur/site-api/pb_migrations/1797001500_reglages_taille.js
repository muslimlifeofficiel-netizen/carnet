/// <reference path="../pb_data/types.d.ts" />
// 18/12/2026 : la séquence de bienvenue (3 mails) dépasse 5 000 octets ; un réglage peut maintenant faire 200 Ko.
migrate((app) => {
  const c = app.findCollectionByNameOrId("reglages");
  const f = c.fields.getByName("valeur");
  if (f) { f.maxSize = 200000; app.save(c); }
}, (app) => {});
