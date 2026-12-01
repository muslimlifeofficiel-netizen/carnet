/// <reference path="../pb_data/types.d.ts" />
// Mail du code de connexion en français, au nom de Muslim Life (Sami, 01/12/2026 : « change ça par un truc genre ton code »)
migrate((app) => {
  const c = app.findCollectionByNameOrId("users");
  c.otp.emailTemplate.subject = "Ton code Muslim Life : {OTP}";
  c.otp.emailTemplate.body =
    '<p>Salam aleykoum,</p>' +
    '<p>Voici ton code pour ouvrir ton Carnet :</p>' +
    '<p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:18px 0">{OTP}</p>' +
    '<p>Il reste valable quelques minutes.</p>' +
    '<p style="color:#6E6B64">Tu n\'as rien demandé ? Ignore ce mail.</p>' +
    '<p>Muslim Life</p>';
  app.save(c);
  const s = app.settings();
  s.meta.appName = "Muslim Life";
  app.save(s);
}, (app) => {});
