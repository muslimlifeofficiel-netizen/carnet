#!/usr/bin/env bash
# Compare la vitesse de plusieurs modèles pour le Résumé ML, sur le serveur lui-même (01/12/2026).
# Ne touche à aucune donnée d'élève : la consigne est celle de l'app, les données sont fictives.
# Ne change rien au Carnet : chaque modèle tourne quelques secondes sur un port à part (8092), puis s'arrête.
# Usage : sudo bash /opt/carnet-depot/serveur/comparer-ia.sh     (environ 10 minutes, téléchargements compris)
set -euo pipefail
DOSSIER=/opt/carnet-ia/essais
LLAMA=/opt/carnet-ia/llama-server
INDEX=/opt/carnet/pb_public/index.html
mkdir -p "$DOSSIER"
[ -x "$LLAMA" ] || { echo "llama-server introuvable ($LLAMA)."; exit 1; }
NC=$(nproc)

# dépôt | fichier : modèles libres, petits, en français
# 2e tour (01/12) : même famille que le modèle actuel, plus petits (le 1er tour : Qwen3 1.7B et 4B, LFM2.5 1.2B)
MODELES=(
  "bartowski/Qwen_Qwen3.5-2B-GGUF|Qwen_Qwen3.5-2B-Q4_K_M.gguf"
  "bartowski/Qwen_Qwen3.5-0.8B-GGUF|Qwen_Qwen3.5-0.8B-Q8_0.gguf"
)

telecharge() { # $1 dépôt, $2 fichier : empreinte SHA-256 lue chez Hugging Face, vérifiée
  local depot=$1 fichier=$2 cible="$DOSSIER/$2"
  [ -s "$cible" ] && return 0
  local sha
  sha=$(curl -fsSL "https://huggingface.co/api/models/$depot?blobs=true" | python3 -c '
import json,sys; f=sys.argv[1]
for s in json.load(sys.stdin).get("siblings",[]):
    if s.get("rfilename")==f: print((s.get("lfs") or {}).get("sha256","")); break' "$fichier")
  [ -n "$sha" ] || { echo "  empreinte introuvable pour $fichier"; return 1; }
  echo "  téléchargement de $fichier…"
  curl -fsSL -o "$cible.part" "https://huggingface.co/$depot/resolve/main/$fichier"
  echo "$sha  $cible.part" | sha256sum -c --quiet - && mv "$cible.part" "$cible"
}

essai() { # $1 chemin du modèle, $2 nom affiché, $3 options en plus
  "$LLAMA" -m "$1" --host 127.0.0.1 --port 8092 --jinja --reasoning-budget 0 --parallel 1 --ctx-size 8192 \
    --threads "$NC" --threads-batch "$NC" --flash-attn on ${3:-} >/tmp/essai-ia.log 2>&1 &
  local pid=$!
  for _ in $(seq 1 120); do curl -fs http://127.0.0.1:8092/health >/dev/null 2>&1 && break; sleep 1; done
  python3 - "$2" "$INDEX" <<'PY'
import json, re, sys, time, urllib.request
nom, index = sys.argv[1], sys.argv[2]
html = open(index, encoding="utf8").read()
m = re.search(r"var CONSIGNES_IA = \[(.*?)\]\.join", html, re.S)
def elements(corps):  # une chaîne JavaScript par ligne, entre "…" ou '…'
    out = []
    for l in corps.split("\n"):
        l = l.strip().rstrip(",").strip()
        if l.startswith('"'): out.append(json.loads(l))
        elif l.startswith("'") and l.endswith("'"): out.append(l[1:-1])
    return out
consigne = "\n".join(elements(m.group(1))) if m else "Tu écris le point du jour d'un élève, en JSON {apercu, resume, conseil}."
fixe = [
 "Début du parcours : 2026-10-01.",
 "COACHING EN COURS (version 2, déposé le 2026-11-15) : le plan du coach",
 "Objectif : perdre 6 kg en 3 mois, de 88 à 82 kg. Calories : 2 300 par jour, protéines 160 g.",
 "Santé : 7 h de sommeil, 2 L d'eau, marche 8 000 pas. Sport : 3 séances (haut, bas, complet) + 1 séance de kung-fu.",
 "Nutrition : petit-déjeuner salé, pas de sucre après 18 h, collation protéinée après le sport.",
] + ["- %s : santé %s, sport %s, nutrition %s" % ("2026-11-%02d" % d, ["bien","moyen","bien"][d%3], ["bien","mal","moyen"][d%3], ["bien","bien","moyen"][d%3]) for d in range(10, 29)]
def demande(variable):
    texte = consigne + "\n\nDONNÉES DE L'ÉLÈVE :\n" + "\n".join(fixe + variable)
    corps = {"messages": [{"role": "system", "content": "Tu aides le Carnet de Suivi. Réponds en français."}, {"role": "user", "content": texte}],
             "max_tokens": 400, "temperature": 0.4, "top_p": 0.9, "cache_prompt": True,
             "chat_template_kwargs": {"enable_thinking": False}, "response_format": {"type": "json_object"}}
    t0 = time.time()
    r = urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:8092/v1/chat/completions", json.dumps(corps).encode(), {"content-type": "application/json"}), timeout=600)
    j = json.load(r); tm = j.get("timings", {})
    return time.time() - t0, tm, j["choices"][0]["message"]["content"]
v1 = ["- 2026-11-29 : santé bien, sport bien, nutrition moyen", "Points au total : 2 950 · série en cours : 12 jours · grade : Wood."]
v2 = ["- 2026-11-29 : santé bien, sport bien, nutrition moyen", "- 2026-11-30 : santé bien, sport moyen, nutrition bien", "Points au total : 3 400 · série en cours : 13 jours · grade : Wood."]
demande(["(chauffe)"])  # premier passage : la consigne entre en mémoire, comme sur le serveur en marche
for titre, v in (("point après un pointage", v1), ("point suivant (consigne déjà en mémoire)", v2)):
    s, tm, rep = demande(v)
    print("  %-42s %5.1f s  | lu %4d (déjà en mémoire %4d) en %5.1f s | écrit %3d en %5.1f s" % (titre, s, tm.get("prompt_n",0), tm.get("cache_n",0), tm.get("prompt_ms",0)/1000, tm.get("predicted_n",0), tm.get("predicted_ms",0)/1000))
print("  réponse : " + rep.replace("\n", " ")[:400])
PY
  kill "$pid" 2>/dev/null; wait "$pid" 2>/dev/null || true
}

echo "Mémoire de l'IA actuelle : réglage d'usine, puis points de reprise fréquents ($NC processeurs). Le Carnet continue de tourner."
MODELE_ACTUEL=/opt/carnet-ia/modeles/modele.gguf
AIDE=$("$LLAMA" --help 2>&1 || true)
echo
echo "== Réglage actuel"
essai "$MODELE_ACTUEL" "actuel"
for opt in "--checkpoint-every-nb 1 -b 256 -ub 256 --ctx-checkpoints 32" "--checkpoint-every-nb 1 -b 128 -ub 128 --ctx-checkpoints 64"; do
  nom=$(echo "$opt" | awk '{print $1}')
  if echo "$AIDE" | grep -q -- "$nom"; then
    echo; echo "== Points de reprise : $opt"; essai "$MODELE_ACTUEL" "reprise" "$opt"
  else
    echo; echo "== Option $nom absente de cette version de llama.cpp"
  fi
done
echo
echo "Fini. Copie tout ce qui est au-dessus et envoie-le à Claude."
