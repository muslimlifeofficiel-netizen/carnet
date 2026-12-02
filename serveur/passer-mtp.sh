#!/usr/bin/env bash
# Passe l'IA du Carnet à la version MTP du même modèle (Qwen3.5 4B : mêmes poids + une tête qui écrit plusieurs mots d'un coup) (02/12/2026).
# 1. mesure l'IA actuelle ; 2. compile la dernière version de llama.cpp (celle du serveur ne connaît pas le MTP) ;
# 3. télécharge le modèle MTP (empreinte vérifiée) ; 4. bascule ; 5. mesure.
# Sûr : si la nouvelle IA ne démarre pas, rend un résumé invalide ou n'écrit pas plus vite, l'ancienne est remise toute seule.
# Usage : sudo bash /opt/carnet-depot/serveur/passer-mtp.sh   (environ 20 minutes)
set -euo pipefail
UNITE=/etc/systemd/system/carnet-ia.service
ANCIEN_BIN=/opt/carnet-ia/llama-server; NOUVEAU_BIN=/opt/carnet-ia/llama-server-mtp
ANCIEN=/opt/carnet-ia/modeles/modele.gguf
F=Qwen3.5-4B-Q4_K_M.gguf; DEPOT=unsloth/Qwen3.5-4B-MTP-GGUF
NOUVEAU=/opt/carnet-ia/modeles/mtp-$F
[ -f "$UNITE" ] || { echo "Service carnet-ia introuvable."; exit 1; }
[ -f "$UNITE.avant-mtp" ] && grep -q "$NOUVEAU_BIN" "$UNITE" && { echo "La nouvelle IA est déjà en place."; exit 0; }
mesure() { python3 - <<'PY'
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
vit = []
demande(["AUJOURD'HUI ET TOTAUX", "Points au total : 2 950."])
for titre, v in (("point après un pointage", ["- 2026-11-30 : Santé bien, Sport bien, Nutrition moyen", "AUJOURD'HUI ET TOTAUX", "Points au total : 3 100."]),
                 ("point suivant", ["- 2026-11-30 : Santé bien, Sport bien, Nutrition moyen", "- 2026-12-01 : Santé bien, Sport moyen, Nutrition bien", "AUJOURD'HUI ET TOTAUX", "Points au total : 3 400."])):
    s, tm = demande(v)
    vit.append(tm.get("predicted_n",0) / max(tm.get("predicted_ms",1)/1000, 0.001))
    print("  %-26s %5.1f s | relu %4d (gardé en mémoire %4d) en %5.1f s | écrit %3d en %5.1f s" % (titre, s, tm.get("prompt_n",0), tm.get("cache_n",0), tm.get("prompt_ms",0)/1000, tm.get("predicted_n",0), tm.get("predicted_ms",0)/1000))
open("/tmp/carnet-vitesse","w").write("%.2f" % (sum(vit)/len(vit)))
print("  vitesse d'écriture : %.1f mots par seconde" % (sum(vit)/len(vit)))

PY
}
attend() { for _ in $(seq 1 180); do curl -fs http://127.0.0.1:8091/health >/dev/null 2>&1 && return 0; sleep 1; done; return 1; }

echo "== 1/5 Mesure de l'IA actuelle"
attend || { echo "L'IA actuelle ne répond pas : rien changé."; exit 1; }
mesure; AVANT=$(cat /tmp/carnet-vitesse)

echo "== 2/5 Compilation de la dernière version de llama.cpp (10 à 15 minutes)"
if [ ! -x "$NOUVEAU_BIN" ]; then
  TAG=$(curl -fsSL https://api.github.com/repos/ggml-org/llama.cpp/releases/latest | python3 -c 'import json,sys;print(json.load(sys.stdin)["tag_name"])')
  echo "  version $TAG"
  SRC=$(mktemp -d)
  git clone -q --depth 1 --branch "$TAG" https://github.com/ggml-org/llama.cpp "$SRC/llama.cpp"
  cmake -S "$SRC/llama.cpp" -B "$SRC/build" -DCMAKE_BUILD_TYPE=Release -DGGML_NATIVE=ON -DLLAMA_OPENSSL=OFF \
    -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF -DLLAMA_BUILD_TOOLS=ON -DLLAMA_BUILD_SERVER=ON -DBUILD_SHARED_LIBS=OFF \
    -DLLAMA_BUILD_UI=OFF -DLLAMA_USE_PREBUILT_UI=OFF >/dev/null
  nice -n 10 cmake --build "$SRC/build" --target llama-server -j "$(nproc)" >/dev/null
  install -m 755 "$SRC/build/bin/llama-server" "$NOUVEAU_BIN"; echo "$TAG" > /opt/carnet-ia/VERSION-MTP
  rm -rf "$SRC"
fi
AIDE=$("$NOUVEAU_BIN" --help 2>&1 || true)
if ! grep -q "draft-mtp" <<<"$AIDE"; then
  echo "draft-mtp introuvable dans l'aide de $NOUVEAU_BIN (version $(cat /opt/carnet-ia/VERSION-MTP 2>/dev/null)) : rien changé. Lignes utiles :"
  grep -i -A2 "spec-type" <<<"$AIDE" | head -8 || true; grep -c "" <<<"$AIDE" | sed 's/^/  lignes d aide : /'
  exit 1
fi
SPEC="--spec-type draft-mtp --spec-draft-n-max 3"
grep -q -- "--spec-draft-p-min" <<<"$AIDE" && SPEC="$SPEC --spec-draft-p-min 0.75"

echo "== 3/5 Modèle MTP (environ 3 Go)"
if [ ! -s "$NOUVEAU" ]; then
  if [ -s "/opt/carnet-ia/essais/mtp-$F" ]; then cp "/opt/carnet-ia/essais/mtp-$F" "$NOUVEAU.part"
  else curl -fL --retry 3 --progress-bar -o "$NOUVEAU.part" "https://huggingface.co/$DEPOT/resolve/main/$F"; fi
  SHA=$(curl -fsSL "https://huggingface.co/api/models/$DEPOT?blobs=true" | python3 -c '
import json,sys
for s in json.load(sys.stdin).get("siblings",[]):
    if s.get("rfilename")==sys.argv[1]: print((s.get("lfs") or {}).get("sha256",""))' "$F")
  [ -n "$SHA" ] || { echo "Empreinte introuvable : rien changé."; rm -f "$NOUVEAU.part"; exit 1; }
  echo "$SHA  $NOUVEAU.part" | sha256sum -c --quiet - || { echo "Fichier abîmé : rien changé."; rm -f "$NOUVEAU.part"; exit 1; }
  mv "$NOUVEAU.part" "$NOUVEAU"
fi
chown --reference="$ANCIEN" "$NOUVEAU"; chmod 640 "$NOUVEAU"

echo "== 4/5 Bascule"
retour() { echo "$1 : l'ancienne IA est remise."; cp "$UNITE.avant-mtp" "$UNITE"; systemctl daemon-reload; systemctl restart carnet-ia; attend || true; exit 1; }
cp "$UNITE" "$UNITE.avant-mtp"
sed -i "s#$ANCIEN_BIN #$NOUVEAU_BIN #; s#$ANCIEN#$NOUVEAU#" "$UNITE"
sed -i -E "s#(--no-webui --metrics)#\1 $SPEC#" "$UNITE"
grep -q "$NOUVEAU_BIN" "$UNITE" && grep -q "$NOUVEAU" "$UNITE" && grep -q -- "draft-mtp" "$UNITE" || retour "Ligne de commande non trouvée"
systemctl daemon-reload; systemctl restart carnet-ia
attend || { journalctl -u carnet-ia -n 5 --no-pager || true; retour "La nouvelle IA ne démarre pas"; }

echo "== 5/5 Mesure de la nouvelle IA"
set +e; mesure; OK=$?; set -e
[ $OK -eq 0 ] || retour "Résumé invalide ou erreur"
APRES=$(cat /tmp/carnet-vitesse)
python3 -c "import sys; sys.exit(0 if float(sys.argv[2]) > float(sys.argv[1])*1.1 else 1)" "$AVANT" "$APRES" || retour "Pas plus rapide ($AVANT → $APRES mots par seconde)"
echo "Fini : nouvelle IA en place, écriture $AVANT → $APRES mots par seconde. Envoie ces lignes à Claude."
