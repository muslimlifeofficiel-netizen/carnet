#!/usr/bin/env bash
# L'IA du Carnet lit les photos de plats (08/12/2026, Sami : « par défaut c'est l'IA du Carnet »).
# Ajoute le projecteur de vision de Qwen3.5 4B (mmproj, environ 670 Mo) à llama.cpp. Même modèle, rien ne quitte le serveur.
# Sûr : fichier vérifié par son empreinte SHA-256 ; si l'IA ne redémarre pas, l'ancien réglage est remis tout seul.
# Usage : sudo bash /opt/carnet-depot/serveur/vision-ia.sh [photo.jpg]   (photo facultative : mesure le temps de lecture)
set -euo pipefail
UNITE=/etc/systemd/system/carnet-ia.service
DEPOT="bartowski/Qwen_Qwen3.5-4B-GGUF"
VISION=/opt/carnet-ia/modeles/vision.gguf
[ -f "$UNITE" ] || { echo "Service carnet-ia introuvable."; exit 1; }
"/opt/carnet-ia/llama-server" --help 2>&1 | grep -q -- "--mmproj" || { echo "Cette version de llama.cpp ne lit pas les images : rien changé."; exit 1; }

if [ ! -f "$VISION.ok" ]; then
  read -r FICHIER SHA REV < <(curl -fsSL "https://huggingface.co/api/models/$DEPOT?blobs=true" | python3 -c '
import json,sys
j=json.load(sys.stdin)
f=[s for s in j["siblings"] if s["rfilename"].startswith("mmproj-") and s["rfilename"].endswith("-f16.gguf")][0]
print(f["rfilename"], f["lfs"]["sha256"], j["sha"])')
  echo "Vision : $DEPOT/$FICHIER (révision $REV)"
  curl -fL --retry 3 -o "$VISION.part" "https://huggingface.co/$DEPOT/resolve/$REV/$FICHIER"
  echo "$SHA  $VISION.part" | sha256sum -c -
  mv "$VISION.part" "$VISION"; chown carnetia:carnetia "$VISION"; chmod 640 "$VISION"
  echo "$DEPOT $FICHIER $REV $SHA" > "$VISION.ok"
fi

if ! grep -q -- "--mmproj" "$UNITE"; then
  cp "$UNITE" "$UNITE.avant-vision"
  sed -i -E "s#(-m /opt/carnet-ia/modeles/modele.gguf)#\1 --mmproj $VISION#" "$UNITE"
  grep -q -- "--mmproj" "$UNITE" || { echo "Ligne de commande non trouvée : rien changé."; cp "$UNITE.avant-vision" "$UNITE"; exit 1; }
  systemctl daemon-reload; systemctl restart carnet-ia
  for _ in $(seq 1 120); do curl -fs http://127.0.0.1:8091/health >/dev/null 2>&1 && break; sleep 1; done
  if ! curl -fs http://127.0.0.1:8091/health >/dev/null 2>&1; then
    echo "L'IA ne redémarre pas avec la vision : l'ancien réglage est remis."
    cp "$UNITE.avant-vision" "$UNITE"; systemctl daemon-reload; systemctl restart carnet-ia
    exit 1
  fi
fi
echo "L'IA du Carnet lit les photos."

if [ -n "${1:-}" ] && [ -f "$1" ]; then
  echo "Mesure sur $1 (une photo de 768 px environ donne le temps réel de l'app) :"
  python3 - "$1" <<'PY'
import base64, json, sys, time, urllib.request
img = "data:image/jpeg;base64," + base64.b64encode(open(sys.argv[1], "rb").read()).decode()
corps = {"messages": [{"role": "system", "content": "Liste les aliments de la photo. JSON : {\"aliments\":[{\"nom\":\"\"}]}"},
  {"role": "user", "content": [{"type": "text", "text": "Quels aliments vois-tu sur cette photo ?"}, {"type": "image_url", "image_url": {"url": img}}]}],
  "max_tokens": 300, "temperature": 0.1, "response_format": {"type": "json_object"}, "chat_template_kwargs": {"enable_thinking": False}}
t0 = time.time()
j = json.load(urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:8091/v1/chat/completions", json.dumps(corps).encode(), {"content-type": "application/json"}), timeout=900))
print("  %.1f s" % (time.time() - t0), j["choices"][0]["message"]["content"][:300])
PY
fi
