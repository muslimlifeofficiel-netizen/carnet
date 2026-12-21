// Hauts faits (21/12/2026, Sami) : l'élève propose, le coach valide ou refuse depuis le back-office.
// L'élève ne peut jamais écrire une validation : ce fichier réécrit ce qu'il envoie.
const NIVEAUX = [1, 2, 3];
function lire(rec) { try { return JSON.parse(toString(rec.get("data"))) || {}; } catch (_) { return {}; } }
function decide(d) { return d.valide === true || d.refuse === true; }

// Ce que le serveur garde quand un élève écrit un haut fait. avant = ce qui est déjà enregistré (ou {}).
function propre(nouveau, avant) {
  if (nouveau.supprime) return { type: "hautfait", supprime: true, maj: nouveau.maj };
  const existe = avant.type === "hautfait" && !avant.supprime;
  if (existe && decide(avant)) { // déjà validé ou refusé : rien ne change, sauf « vu » (passage de rang déjà joué)
    if (nouveau.vu === true) avant.vu = true;
    return avant;
  }
  const n = Number(nouveau.niveau);
  return { type: "hautfait", nom: String(nouveau.nom || "").trim().slice(0, 80), niveau: NIVEAUX.indexOf(n) >= 0 ? n : 1, valide: false, le: null, maj: nouveau.maj };
}
module.exports = { NIVEAUX, lire, decide, propre };
