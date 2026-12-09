/// <reference path="../pb_data/types.d.ts" />
// 09/12/2026 : sauvegarde automatique de pb_data chaque nuit à 3 h (UTC), 7 gardées.
migrate((app) => {
  const s = app.settings();
  s.backups.cron = "0 3 * * *";
  s.backups.cronMaxKeep = 7;
  app.save(s);
}, (app) => {
  const s = app.settings();
  s.backups.cron = "";
  app.save(s);
});
