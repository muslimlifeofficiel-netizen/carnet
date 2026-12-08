/// <reference path="../pb_data/types.d.ts" />
// Mot de passe (Sami, 08/12/2026 : « un système de mot de passe plutôt que de recevoir tout le temps un nouveau code »).
// Le code par e-mail reste pour la première connexion et le mot de passe oublié.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.passwordAuth.enabled = true;
  users.passwordAuth.identityFields = ["email"];
  const pw = users.fields.getByName("password");
  if (pw) pw.min = 8;
  if (!users.fields.getByName("mdp")) users.fields.add(new BoolField({ name: "mdp" })); // mot de passe choisi par l'élève
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.passwordAuth.enabled = false;
  app.save(users);
});
