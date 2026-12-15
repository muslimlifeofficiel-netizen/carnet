// L'app MLCORP dans le back-office : clés des réponses de connecteurs et dépôt (14/12/2026).

// Clé stable d'un appel : serveur|outil|arguments, sans ce qui change chaque jour
// (dates, horodatages, identifiant de conversation tiré au hasard).
function cleAppel(serveur, outil, args) {
  const srv = /drive/i.test(serveur) ? "Drive" : String(serveur);
  const nettoie = (v) => {
    if (Array.isArray(v)) return v.map(nettoie);
    if (v && typeof v === "object") {
      const o = {};
      for (const k of Object.keys(v).sort()) {
        if (k === "client_conversation_id" || k === "client_model") continue;
        o[k === "file_id" ? "fileId" : k] = nettoie(v[k]);
      }
      return o;
    }
    if (typeof v === "string") return v.replace(/\d{4}-\d{2}-\d{2}(T[0-9:.Z+-]*)?/g, "D");
    if (typeof v === "number" && v > 1000000000) return "T";
    return v;
  };
  return srv + "|" + outil + "|" + JSON.stringify(nettoie(args || {}));
}

function poserReponse(cle, payload, source) {
  const col = $app.findCollectionByNameOrId("mlcorp_mcp");
  let r;
  try { r = $app.findFirstRecordByFilter("mlcorp_mcp", "cle = {:c}", { c: cle }); } catch (_) { r = new Record(col); r.set("cle", cle); }
  r.set("payload", payload === undefined ? null : payload);
  r.set("source", source || "");
  $app.save(r);
}

// maj (facultatif) : date de la version envoyée. Si le site a une version plus récente
// (écrite par Sami dans MLCORP sur le site), elle est gardée.
function poserDoc(chemin, data, maj) {
  chemin = String(chemin || "").replace(/^\/+|\/+$/g, "");
  const parts = chemin.split("/");
  if (parts.length < 2 || parts.some((p) => !p)) return false;
  const col = $app.findCollectionByNameOrId("mlcorp_db");
  let r;
  try { r = $app.findFirstRecordByFilter("mlcorp_db", "chemin = {:c}", { c: chemin }); } catch (_) { r = new Record(col); r.set("chemin", chemin); }
  if (maj && r.id) {
    const ici = Date.parse(String(r.getString("updated")).replace(" ", "T")), la = Date.parse(String(maj));
    if (!isNaN(ici) && !isNaN(la) && ici > la) return false;
  }
  r.set("coll", parts.slice(0, -1).join("/"));
  r.set("data", data === undefined ? null : data);
  $app.save(r);
  return true;
}

// Dépôt : { db: [{chemin, data}], mcp: [{serveur, outil, args, payload} | {cle, payload}], page: "<html>" }
function deposer(b, source) {
  const res = { db: 0, mcp: 0, page: false };
  for (const d of (Array.isArray(b.db) ? b.db : [])) if (poserDoc(d.chemin, d.data, d.maj)) res.db++;
  for (const m of (Array.isArray(b.mcp) ? b.mcp : [])) {
    const cle = m.cle ? String(m.cle) : cleAppel(m.serveur, m.outil, m.args);
    if (!cle || cle.length > 2000) continue;
    poserReponse(cle, m.payload, source); res.mcp++;
  }
  if (typeof b.page === "string" && b.page.length > 1000) { poserReponse("page", { html: b.page }, source); res.page = true; }
  return res;
}

module.exports = { cleAppel, poserReponse, poserDoc, deposer };
