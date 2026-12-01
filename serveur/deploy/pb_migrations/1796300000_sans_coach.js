/// <reference path="../pb_data/types.d.ts" />
// Plus de marquage « coach » dans les accès : Sami ne l'a jamais demandé (01/12/2026).
migrate((app) => {
  const recs = app.findRecordsByFilter("acces", "coach = true", "", 0, 0);
  recs.forEach((r) => { r.set("coach", false); r.set("note", ""); app.save(r); });
}, (app) => {});
