/// <reference path="../pb_data/types.d.ts" />
// Mail du code dans la langue choisie dans l'app (23/12/2026). Sans indication : le modèle français, inchangé.
onRecordRequestOTPRequest((e) => {
  const l = String((e.requestInfo().headers || {})["x_carnet_langue"] || "");
  if (e.record) { if (l === "en") e.app.store().set("langue_code_" + e.record.id, "en"); else e.app.store().remove("langue_code_" + e.record.id); }
  e.next();
}, "users");

onMailerRecordOTPSend((e) => {
  if (e.record && e.app.store().get("langue_code_" + e.record.id) === "en") {
    const code = String((e.meta || {}).password || "");
    if (code) {
      e.message.subject = "Your Muslim Life code: " + code;
      e.message.html = '<p>Salam alaykum,</p><p>Here is your code to open your Carnet:</p>' +
        '<p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:18px 0">' + code + '</p>' +
        "<p>It stays valid for a few minutes.</p><p style=\"color:#6E6B64\">Didn't ask for this? Ignore this email.</p><p>Muslim Life</p>";
      e.message.text = "";
    }
  }
  e.next();
}, "users");
