// MLCORP : écriture des documents et des fiches prospects (partagé par les routes de mlcorp.pb.js).
function deposerMlcorp(b, source) {
  const res = { docs: 0, prospects: 0 };
  const col = $app.findCollectionByNameOrId("mlcorp");
  for (const d of (Array.isArray(b.docs) ? b.docs : [])) {
    const cle = String(d.cle || "");
    if (!/^(stats|contenu|compta|semaine:\d{4}-\d{2}-\d{2}|bilan:\d{4}-\d{2})$/.test(cle)) continue;
    let r;
    try { r = $app.findFirstRecordByFilter("mlcorp", "cle = {:c}", { c: cle }); } catch (_) { r = new Record(col); r.set("cle", cle); }
    r.set("donnees", d.donnees === undefined ? null : d.donnees);
    r.set("source", source);
    $app.save(r); res.docs++;
  }
  const pc = $app.findCollectionByNameOrId("prospects");
  const txt = (v, n) => String(v === undefined || v === null ? "" : v).slice(0, n);
  for (const p of (Array.isArray(b.prospects) ? b.prospects : [])) {
    const id = txt(p.id, 80).toLowerCase();
    if (!/^[a-z0-9-]+$/.test(id) || !p.nom) continue;
    let r;
    try { r = $app.findFirstRecordByFilter("prospects", "ident = {:i}", { i: id }); } catch (_) { r = new Record(pc); r.set("ident", id); }
    r.set("nom", txt(p.nom, 120));
    const st = { paye: "eleve", eleve: "eleve", chaud: "chaud", froid: "froid", out: "out" }[String(p.st || "")] || "";
    if (st && !r.getBool("statut_fixe")) r.set("statut", st);
    if (p.st_sami && st) { r.set("statut", st); r.set("statut_fixe", true); } // statut saisi par Sami dans MLCORP : il fait foi
    r.set("tel", txt(p.tel, 40)); r.set("mail", txt(p.mail, 200)); r.set("origine", txt(p.origine, 2000));
    r.set("resume", txt(p.resume, 5000)); r.set("notes", txt(Array.isArray(p.notes) ? p.notes.join("\n") : p.notes, 10000));
    r.set("appel", txt(p.appel, 40)); r.set("paiement", txt(p.paiement, 500)); r.set("org", txt(p.org, 40));
    if (typeof p.ordre === "number") r.set("ordre", p.ordre);
    $app.save(r); res.prospects++;
  }
  return res;
}

module.exports = { deposerMlcorp };
