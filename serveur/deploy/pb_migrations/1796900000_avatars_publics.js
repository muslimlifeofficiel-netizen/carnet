/// <reference path="../pb_data/types.d.ts" />
// Photos de profil invisibles au classement (Sami, 09/12/2026 : « les avatars dans classement ne fonctionnent pas ») :
// elles étaient enregistrées privées. On rend publiques (pour les élèves du même genre) les seules photos de profil
// d'un frère, celles que pointe sa fiche « profil ». Les photos des sœurs restent privées (règle du serveur).
migrate((app) => {
  const docs = app.findRecordsByFilter("docs", "path ~ '/profil'", "", 0, 0);
  for (const d of docs) {
    try {
      if (!/^data\/users\/[^/]+\/profil$/.test(d.getString("path"))) continue;
      let o = {}; try { o = JSON.parse(toString(d.get("data"))) || {}; } catch (_) { continue; }
      const id = String(o.avatar || "").replace(/^\/_blob\//, "");
      if (!id) continue;
      const f = app.findRecordById("fichiers", id);
      if (f.getString("genre") !== "frere" || f.getBool("public")) continue;
      f.set("public", true); app.save(f);
    } catch (_) {}
  }
}, (app) => {});
