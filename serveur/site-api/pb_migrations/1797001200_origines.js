/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  // Origines possibles d'un membre et d'un accès : import (bascule Podia) et cadeau.
  for (const nom of ["membres", "acces"]) {
    const col = app.findCollectionByNameOrId(nom), f = col.fields.getByName("source");
    if (f && f.values) { for (const v of ["import", "cadeau"]) if (f.values.indexOf(v) < 0) f.values = f.values.concat([v]); app.save(col); }
  }
}, (app) => {});
