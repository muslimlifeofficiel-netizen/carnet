#!/usr/bin/env bash
# Essai, sans rien changer au Carnet (port 8092, quelques minutes) (01/12/2026) :
#  A. l'IA actuelle avec des points de reprise plus serrés (128 au lieu de 256) ;
#  B. la version MTP du même modèle (Qwen3.5 4B, mêmes poids + une tête qui écrit plusieurs mots d'un coup).
# Usage : sudo bash /opt/carnet-depot/serveur/essai-mtp.sh
set -euo pipefail
LLAMA=/opt/carnet-ia/llama-server
ACTUEL=/opt/carnet-ia/modeles/modele.gguf
DOSSIER=/opt/carnet-ia/essais; mkdir -p "$DOSSIER"
NC=$(nproc); TG=$(( NC > 2 ? NC - 1 : 1 ))
AIDE=$("$LLAMA" --help 2>&1 || true)
COMMUN="--host 127.0.0.1 --port 8092 --jinja --reasoning-budget 0 --parallel 1 --ctx-size 16384 --threads $TG --threads-batch $NC --flash-attn on --cache-type-k q8_0 --cache-type-v q8_0 --ctx-checkpoints 64"

mesure() { # $1 titre ; le serveur d'essai tourne déjà sur 8092
  for _ in $(seq 1 120); do curl -fs http://127.0.0.1:8092/health >/dev/null 2>&1 && break; sleep 1; done
  python3 - "$1" <<'PY'
import json, re, sys, time, urllib.request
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
             "max_tokens": 400, "temperature": 0.4, "top_p": 0.9, "cache_prompt": True, "chat_template_kwargs": {"enable_thinking": False},
             "response_format": {"type": "json_object"}}
    t0 = time.time()
    j = json.load(urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:8092/v1/chat/completions", json.dumps(corps).encode(), {"content-type": "application/json"}), timeout=900))
    return time.time() - t0, j.get("timings", {}), j["choices"][0]["message"]["content"]
demande(["AUJOURD'HUI ET TOTAUX", "Points au total : 2 950."])
for titre, v in (("point après un pointage", ["- 2026-11-30 : Santé bien, Sport bien, Nutrition moyen", "AUJOURD'HUI ET TOTAUX", "Points au total : 3 100."]),
                 ("point suivant", ["- 2026-11-30 : Santé bien, Sport bien, Nutrition moyen", "- 2026-12-01 : Santé bien, Sport moyen, Nutrition bien", "AUJOURD'HUI ET TOTAUX", "Points au total : 3 400."])):
    s, tm, rep = demande(v)
    print("  %-26s %5.1f s | relu %4d (gardé %4d) en %5.1f s | écrit %3d en %5.1f s" % (titre, s, tm.get("prompt_n",0), tm.get("cache_n",0), tm.get("prompt_ms",0)/1000, tm.get("predicted_n",0), tm.get("predicted_ms",0)/1000))
print("  réponse : " + rep.replace("\n", " ")[:400])
PY
}
arrete() { kill "$1" 2>/dev/null; wait "$1" 2>/dev/null || true; }

echo "Essais sur le port 8092 ($NC processeurs). Le Carnet continue de tourner."
echo; echo "== A. IA actuelle, points de reprise tous les 128"
"$LLAMA" -m "$ACTUEL" $COMMUN --checkpoint-min-step 128 -b 128 -ub 128 >/tmp/essai-a.log 2>&1 & P=$!
mesure "A"; arrete $P

echo; echo "== B. Même modèle, version MTP (écriture accélérée)"
F=Qwen3.5-4B-Q4_K_M.gguf; DEPOT=unsloth/Qwen3.5-4B-MTP-GGUF
if [ ! -s "$DOSSIER/mtp-$F" ]; then
  SHA=$(curl -fsSL "https://huggingface.co/api/models/$DEPOT?blobs=true" | python3 -c '
import json,sys
for s in json.load(sys.stdin).get("siblings",[]):
    if s.get("rfilename")==sys.argv[1]: print((s.get("lfs") or {}).get("sha256",""))' "$F")
  echo "  téléchargement (environ 3 Go)…"
  curl -fsSL -o "$DOSSIER/mtp-$F.part" "https://huggingface.co/$DEPOT/resolve/main/$F"
  echo "$SHA  $DOSSIER/mtp-$F.part" | sha256sum -c --quiet - && mv "$DOSSIER/mtp-$F.part" "$DOSSIER/mtp-$F"
fi
SPEC=""
if echo "$AIDE" | grep -q "draft-mtp"; then SPEC="--spec-type draft-mtp"; elif echo "$AIDE" | grep -q -- "--spec-type"; then SPEC="--spec-type mtp"; fi
[ -n "$SPEC" ] || { echo "  Cette version de llama.cpp ne connaît pas le MTP : essai B impossible."; echo; echo "Fini. Envoie tout à Claude."; exit 0; }
for N in 2 3; do
  OPTN=""; echo "$AIDE" | grep -q -- "--spec-draft-n-max" && OPTN="--spec-draft-n-max $N"
  [ -z "$OPTN" ] && echo "$AIDE" | grep -q -- "--draft-max" && OPTN="--draft-max $N"
  echo "  -- $SPEC $OPTN"
  "$LLAMA" -m "$DOSSIER/mtp-$F" $COMMUN --checkpoint-min-step 256 -b 256 -ub 256 $SPEC $OPTN >/tmp/essai-b.log 2>&1 & P=$!
  sleep 3
  if ! kill -0 $P 2>/dev/null; then echo "  le serveur MTP ne démarre pas :"; tail -3 /tmp/essai-b.log; continue; fi
  mesure "B$N"; arrete $P
done
echo; echo "Fini. Envoie tout à Claude."
