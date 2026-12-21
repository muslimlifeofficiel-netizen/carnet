/// <reference path="../pb_data/types.d.ts" />
// Hauts faits : un élève ne peut pas se valider lui-même (règles dans haut_fait_lib.js).
onRecordCreateRequest((e) => {
  const H = require(`${__hooks}/haut_fait_lib.js`);
  if (e.auth && e.auth.collection().name === "users") {
    const d = H.lire(e.record);
    if (d.type === "hautfait") e.record.set("data", H.propre(d, {}));
  }
  e.next();
}, "docs");

onRecordUpdateRequest((e) => {
  const H = require(`${__hooks}/haut_fait_lib.js`);
  if (e.auth && e.auth.collection().name === "users") {
    const d = H.lire(e.record);
    if (d.type === "hautfait") e.record.set("data", H.propre(d, H.lire(e.record.original())));
  }
  e.next();
}, "docs");
