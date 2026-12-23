/// <reference path="../pb_data/types.d.ts" />
// 23/12/2026 (Sami : « je veux pas être déco pour rien ») : une connexion dure un an au lieu de 7 jours, prolongée à chaque ouverture.
// Changer son mot de passe coupe toujours les autres appareils.
migrate((app) => {
  const c = app.findCollectionByNameOrId("users");
  c.authToken.duration = 31536000;
  app.save(c);
}, (app) => {
  const c = app.findCollectionByNameOrId("users");
  c.authToken.duration = 604800;
  app.save(c);
});
