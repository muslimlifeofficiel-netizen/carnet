#!/usr/bin/env bash
# Règle la mémoire de l'IA du Carnet pour que chaque Résumé ML ne relise que ce qui a changé (01/12/2026).
# Même modèle, même résumé : seul le réglage de llama.cpp change (points de reprise plus fréquents).
# Sûr : si l'IA ne redémarre pas avec le nouveau réglage, l'ancien est remis tout seul.
# Usage : sudo bash /opt/carnet-depot/serveur/regler-ia.sh
set -euo pipefail
UNITE=/etc/systemd/system/carnet-ia.service
LLAMA=/opt/carnet-ia/llama-server
[ -f "$UNITE" ] || { echo "Service carnet-ia introuvable."; exit 1; }
AIDE=$("$LLAMA" --help 2>&1 || true)
a() { echo "$AIDE" | grep -q -- "$1"; }

OPTS=""
a "--ctx-checkpoints" && OPTS="$OPTS --ctx-checkpoints 64"
# Nom de l'option selon la version : --checkpoint-min-step (depuis mai 2026, défaut 8192 jetons), avant --checkpoint-every-nb
if a "--checkpoint-min-step"; then OPTS="$OPTS --checkpoint-min-step 256 -b 256 -ub 256"
elif a "--checkpoint-every-nb"; then OPTS="$OPTS --checkpoint-every-nb 1 -b 256 -ub 256"; fi
[ -n "$OPTS" ] || { echo "Cette version de llama.cpp n'a aucune option de points de reprise : rien à régler."; exit 0; }

cp "$UNITE" "$UNITE.avant-reglage"
# on retire un éventuel ancien réglage, puis on ajoute le nouveau en fin de ligne de commande
sed -i -E 's/ --ctx-checkpoints [0-9]+//; s/ --checkpoint-every-nb [0-9]+//; s/ --checkpoint-min-step [0-9]+//; s/ -b 256 -ub 256//; s/ -b 128 -ub 128//' "$UNITE"
sed -i -E "s#(--no-webui --metrics)#\1$OPTS#" "$UNITE"
grep -q -- "--metrics$OPTS" "$UNITE" || { echo "Ligne de commande non trouvée : rien changé."; cp "$UNITE.avant-reglage" "$UNITE"; exit 1; }
echo "Nouveau réglage :$OPTS"
systemctl daemon-reload
systemctl restart carnet-ia
for _ in $(seq 1 90); do curl -fs http://127.0.0.1:8091/health >/dev/null 2>&1 && break; sleep 1; done
if ! curl -fs http://127.0.0.1:8091/health >/dev/null 2>&1; then
  echo "L'IA ne redémarre pas avec ce réglage : l'ancien est remis."
  cp "$UNITE.avant-reglage" "$UNITE"; systemctl daemon-reload; systemctl restart carnet-ia
  exit 1
fi
echo "L'IA tourne avec le nouveau réglage. Mesure rapide (données fictives) :"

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
    return time.time() - t0, tm
demande(["AUJOURD'HUI ET TOTAUX", "Points au total : 2 950."])
for titre, v in (("point après un pointage", ["- 2026-11-30 : Santé bien, Sport bien, Nutrition moyen", "AUJOURD'HUI ET TOTAUX", "Points au total : 3 100."]),
                 ("point suivant", ["- 2026-11-30 : Santé bien, Sport bien, Nutrition moyen", "- 2026-12-01 : Santé bien, Sport moyen, Nutrition bien", "AUJOURD'HUI ET TOTAUX", "Points au total : 3 400."])):
    s, tm = demande(v)
    print("  %-26s %5.1f s | relu %4d (gardé en mémoire %4d) en %5.1f s | écrit %3d en %5.1f s" % (titre, s, tm.get("prompt_n",0), tm.get("cache_n",0), tm.get("prompt_ms",0)/1000, tm.get("predicted_n",0), tm.get("predicted_ms",0)/1000))
PY
echo "Fini. Envoie ces lignes à Claude."
