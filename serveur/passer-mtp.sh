#!/usr/bin/env bash
# Passe l'IA du Carnet à la version MTP du même modèle (Qwen3.5 4B, mêmes poids + tête MTP : écrit plusieurs mots d'un coup) (01/12/2026).
# Sûr : si l'IA ne redémarre pas, ou ne rend pas un résumé valide, l'ancien réglage est remis tout seul.
# Usage : sudo bash /opt/carnet-depot/serveur/passer-mtp.sh
set -euo pipefail
UNITE=/etc/systemd/system/carnet-ia.service
LLAMA=/opt/carnet-ia/llama-server
ANCIEN=/opt/carnet-ia/modeles/modele.gguf
F=Qwen3.5-4B-Q4_K_M.gguf; DEPOT=unsloth/Qwen3.5-4B-MTP-GGUF
NOUVEAU=/opt/carnet-ia/modeles/mtp-$F
[ -f "$UNITE" ] || { echo "Service carnet-ia introuvable."; exit 1; }
AIDE=$("$LLAMA" --help 2>&1 || true)
SPEC=""
if echo "$AIDE" | grep -q "draft-mtp"; then SPEC="--spec-type draft-mtp"; elif echo "$AIDE" | grep -q -- "--spec-type"; then SPEC="--spec-type mtp"; fi
[ -n "$SPEC" ] || { echo "Cette version de llama.cpp ne connaît pas le MTP : rien changé."; exit 1; }
if echo "$AIDE" | grep -q -- "--spec-draft-n-max"; then SPEC="$SPEC --spec-draft-n-max 3"; elif echo "$AIDE" | grep -q -- "--draft-max"; then SPEC="$SPEC --draft-max 3"; fi

if [ ! -s "$NOUVEAU" ]; then
  [ -s "/opt/carnet-ia/essais/mtp-$F" ] && cp "/opt/carnet-ia/essais/mtp-$F" "$NOUVEAU.part" || {
    echo "Téléchargement du modèle MTP (environ 3 Go)…"
    curl -fL --progress-bar -o "$NOUVEAU.part" "https://huggingface.co/$DEPOT/resolve/main/$F"; }
  SHA=$(curl -fsSL "https://huggingface.co/api/models/$DEPOT?blobs=true" | python3 -c '
import json,sys
for s in json.load(sys.stdin).get("siblings",[]):
    if s.get("rfilename")==sys.argv[1]: print((s.get("lfs") or {}).get("sha256",""))' "$F")
  [ -n "$SHA" ] || { echo "Empreinte introuvable : rien changé."; rm -f "$NOUVEAU.part"; exit 1; }
  echo "$SHA  $NOUVEAU.part" | sha256sum -c --quiet - || { echo "Fichier abîmé : rien changé."; rm -f "$NOUVEAU.part"; exit 1; }
  mv "$NOUVEAU.part" "$NOUVEAU"
fi
chown --reference="$ANCIEN" "$NOUVEAU" 2>/dev/null || true; chmod 644 "$NOUVEAU"

retour() { echo "$1 : l'ancienne IA est remise."; cp "$UNITE.avant-mtp" "$UNITE"; systemctl daemon-reload; systemctl restart carnet-ia; exit 1; }
cp "$UNITE" "$UNITE.avant-mtp"
sed -i -E "s# --spec-type [a-z-]+##; s# --spec-draft-n-max [0-9]+##; s# --draft-max [0-9]+##" "$UNITE"
sed -i "s#$ANCIEN#$NOUVEAU#" "$UNITE"
sed -i -E "s#(--no-webui --metrics)#\1 $SPEC#" "$UNITE"
grep -q "$NOUVEAU" "$UNITE" && grep -q -- "$SPEC" "$UNITE" || retour "Ligne de commande non trouvée"
echo "Nouvelle IA : même modèle, version MTP ($SPEC)."
systemctl daemon-reload; systemctl restart carnet-ia
for _ in $(seq 1 120); do curl -fs http://127.0.0.1:8091/health >/dev/null 2>&1 && break; sleep 1; done
curl -fs http://127.0.0.1:8091/health >/dev/null 2>&1 || retour "L'IA ne redémarre pas"
echo "L'IA tourne. Mesure (données fictives) :"
set +e
python3 - <<'PY'
import json, re, time, urllib.request
html = open("/opt/carnet/pb_public/index.html", encoding="utf8").read()
m = re.search(r"var CONSIGNES_IA = \[(.*?)\]\.join", html, re.S)
def elements(corps):
    out = []
    for l in corps.split("\n"):
        l = l.strip().rstrip(",").strip()
        if l.startswith('"'): out.append(json.loads(l))
        elif l.startswith("'") and l.endswith("'"): out.append(l[1:-1])
    return out
consigne = "\n".join(elements(m.group(1)))
fixe = ["Barème : 50 points le premier jour pointé.", "COACHING EN COURS : objectif perdre 6 kg ; 3 séances par semaine ; pas de sucre après 18 h.",
        "JOURNAL DES 60 DERNIERS JOURS"] + ["- 2026-11-%02d : Santé %s, Sport %s, Nutrition %s" % (d, ["bien","moyen","bien"][d%3], ["bien","mal","moyen"][d%3], ["bien","bien","moyen"][d%3]) for d in range(1, 30)]
def demande(v):
    corps = {"messages": [{"role": "system", "content": "Tu aides le Carnet de Suivi. Réponds en français."},
                          {"role": "user", "content": consigne + "\n\nDONNÉES DE L'ÉLÈVE :\n" + "\n".join(fixe + v)}],
             "max_tokens": 400, "temperature": 0.4, "cache_prompt": True, "chat_template_kwargs": {"enable_thinking": False},
             "response_format": {"type": "json_object"}}
    t0 = time.time()
    j = json.load(urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:8091/v1/chat/completions", json.dumps(corps).encode(), {"content-type": "application/json"}), timeout=600))
    tm = j.get("timings", {})
    json.loads(j["choices"][0]["message"]["content"])  # le résumé doit rester un JSON valide
    return time.time() - t0, tm
demande(["AUJOURD'HUI ET TOTAUX", "Points au total : 2 950."])
for titre, v in (("point après un pointage", ["- 2026-11-30 : Santé bien, Sport bien, Nutrition moyen", "AUJOURD'HUI ET TOTAUX", "Points au total : 3 100."]),
                 ("point suivant", ["- 2026-11-30 : Santé bien, Sport bien, Nutrition moyen", "- 2026-12-01 : Santé bien, Sport moyen, Nutrition bien", "AUJOURD'HUI ET TOTAUX", "Points au total : 3 400."])):
    s, tm = demande(v)
    print("  %-26s %5.1f s | relu %4d (gardé en mémoire %4d) en %5.1f s | écrit %3d en %5.1f s" % (titre, s, tm.get("prompt_n",0), tm.get("cache_n",0), tm.get("prompt_ms",0)/1000, tm.get("predicted_n",0), tm.get("predicted_ms",0)/1000) + ("" if "draft_n" not in tm else " | mots d'avance acceptés %d/%d" % (tm.get("draft_n_accepted",0), tm.get("draft_n",0))))
PY
[ $? -eq 0 ] || retour "Résumé invalide ou erreur"
echo "Fini, la nouvelle IA est en place. Envoie ces lignes à Claude."
