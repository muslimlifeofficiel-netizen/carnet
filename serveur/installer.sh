#!/usr/bin/env bash
# Carnet de Suivi : installation sécurisée du serveur (Ubuntu, VPS OVH).
# Usage : sudo bash installer.sh carnet.muslimlifefitness.com "ssh-ed25519 AAAA... sami-carnet"
# Ne contient aucun secret. Peut être relancé sans danger.
set -euo pipefail
DOMAINE="${1:?Donne le nom de domaine, ex. carnet.muslimlifefitness.com}"
CLE="${2:?Donne ta clé publique SSH (ligne qui commence par ssh-ed25519)}"
PB_VERSION="0.40.6"
PB_SHA256="0e1f609158ed945f809f8a02ae012aa0427129c66ebb63c1aee76f2c0309373f"
# IA native (Sami, 30/11/2026) : llama.cpp figé sur une version et vérifié par son empreinte git,
# compilé sur le serveur pour son processeur ; modèle libre Qwen3.5 4B (Apache 2.0), quantifié Q4_K_M.
LLAMA_TAG="b11716"
LLAMA_COMMIT="797de63b2fa7396dcc8caca76834c699ac84e1c3"
MODELE_DEPOT="bartowski/Qwen_Qwen3.5-4B-GGUF"
MODELE_QUANT="Q4_K_M"
UTIL="${SUDO_USER:-ubuntu}"

echo "== 1/7 Mises à jour du système"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get -y -q upgrade
apt-get -y -q install ufw fail2ban unattended-upgrades unzip curl caddy sqlite3 git rsync poppler-utils build-essential cmake python3

echo "== 2/7 Clé SSH de Sami (la connexion par mot de passe sera coupée à l'étape suivante, après ton test)"
install -d -m 700 -o "$UTIL" -g "$UTIL" "/home/$UTIL/.ssh"
touch "/home/$UTIL/.ssh/authorized_keys"
grep -qxF "$CLE" "/home/$UTIL/.ssh/authorized_keys" || echo "$CLE" >> "/home/$UTIL/.ssh/authorized_keys"
chown "$UTIL:$UTIL" "/home/$UTIL/.ssh/authorized_keys"; chmod 600 "/home/$UTIL/.ssh/authorized_keys"

echo "== 3/7 Pare-feu : seulement SSH, HTTP et HTTPS"
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "== 4/7 Anti-intrusion (fail2ban) et mises à jour de sécurité automatiques"
cat > /etc/fail2ban/jail.d/carnet.conf <<CONF
[sshd]
enabled = true
maxretry = 4
findtime = 10m
bantime = 24h
CONF
systemctl enable --now fail2ban
systemctl restart fail2ban
cat > /etc/apt/apt.conf.d/20auto-upgrades <<CONF
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
CONF
cat > /etc/apt/apt.conf.d/52carnet-reboot <<CONF
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:00";
CONF

echo "== 5/7 PocketBase $PB_VERSION (version figée, empreinte vérifiée)"
id carnet >/dev/null 2>&1 || useradd --system --home /opt/carnet --shell /usr/sbin/nologin carnet
install -d -m 750 -o carnet -g carnet /opt/carnet /opt/carnet/pb_data /opt/carnet/pb_hooks /opt/carnet/pb_public /opt/carnet/pb_migrations
install -d -m 700 /etc/carnet
[ -f /etc/carnet/env ] || { touch /etc/carnet/env; chmod 600 /etc/carnet/env; }
TMP=$(mktemp -d)
curl -fsSL -o "$TMP/pb.zip" "https://github.com/pocketbase/pocketbase/releases/download/v$PB_VERSION/pocketbase_${PB_VERSION}_linux_amd64.zip"
echo "$PB_SHA256  $TMP/pb.zip" | sha256sum -c -
unzip -o -q "$TMP/pb.zip" pocketbase -d /opt/carnet
chown carnet:carnet /opt/carnet/pocketbase; chmod 750 /opt/carnet/pocketbase
rm -rf "$TMP"
cat > /etc/systemd/system/carnet.service <<CONF
[Unit]
Description=Carnet de Suivi (PocketBase)
After=network-online.target
Wants=network-online.target

[Service]
User=carnet
Group=carnet
EnvironmentFile=/etc/carnet/env
ExecStart=/opt/carnet/pocketbase serve --http=127.0.0.1:8090 --dir=/opt/carnet/pb_data --hooksDir=/opt/carnet/pb_hooks --publicDir=/opt/carnet/pb_public --migrationsDir=/opt/carnet/pb_migrations
Restart=always
RestartSec=3
LimitNOFILE=4096
NoNewPrivileges=true
PrivateTmp=true
PrivateDevices=true
ProtectSystem=strict
ProtectHome=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictSUIDSGID=true
LockPersonality=true
ReadWritePaths=/opt/carnet

[Install]
WantedBy=multi-user.target
CONF
systemctl daemon-reload
systemctl enable --now carnet
systemctl restart carnet

echo "== 5 bis/7 IA native : rien ne quitte le serveur"
id carnetia >/dev/null 2>&1 || useradd --system --home /opt/carnet-ia --shell /usr/sbin/nologin carnetia
install -d -m 750 -o carnetia -g carnetia /opt/carnet-ia /opt/carnet-ia/modeles
if [ ! -x /opt/carnet-ia/llama-server ] || [ "$(cat /opt/carnet-ia/VERSION 2>/dev/null)" != "$LLAMA_TAG" ]; then
  SRC=$(mktemp -d)
  git clone -q --depth 1 --branch "$LLAMA_TAG" https://github.com/ggml-org/llama.cpp "$SRC/llama.cpp"
  [ "$(git -C "$SRC/llama.cpp" rev-parse HEAD)" = "$LLAMA_COMMIT" ] || { echo "Empreinte de llama.cpp inattendue : arrêt."; exit 1; }
  # GGML_NATIVE : compilé pour le processeur exact du VPS (AVX2/AVX-512), le plus rapide possible.
  cmake -S "$SRC/llama.cpp" -B "$SRC/build" -DCMAKE_BUILD_TYPE=Release -DGGML_NATIVE=ON -DLLAMA_OPENSSL=OFF \
    -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF -DLLAMA_BUILD_TOOLS=ON -DLLAMA_BUILD_SERVER=ON -DBUILD_SHARED_LIBS=OFF \
    -DLLAMA_BUILD_UI=OFF -DLLAMA_USE_PREBUILT_UI=OFF >/dev/null  # sans interface web : rien d'autre à télécharger
  cmake --build "$SRC/build" --target llama-server -j "$(nproc)" >/dev/null
  install -m 755 "$SRC/build/bin/llama-server" /opt/carnet-ia/llama-server
  echo "$LLAMA_TAG" > /opt/carnet-ia/VERSION
  rm -rf "$SRC"
fi
MODELE=/opt/carnet-ia/modeles/modele.gguf
if [ ! -f "$MODELE.ok" ]; then
  # Nom, taille et empreinte SHA-256 lus chez Hugging Face ; le fichier est refusé s'il ne correspond pas.
  read -r FICHIER SHA REV < <(curl -fsSL "https://huggingface.co/api/models/$MODELE_DEPOT?blobs=true" | python3 -c '
import json,sys
j=json.load(sys.stdin); q=sys.argv[1]
f=[s for s in j["siblings"] if s["rfilename"].endswith("-"+q+".gguf") and "/" not in s["rfilename"]][0]
print(f["rfilename"], f["lfs"]["sha256"], j["sha"])' "$MODELE_QUANT")
  echo "Modèle : $MODELE_DEPOT/$FICHIER (révision $REV)"
  curl -fL --retry 3 -o "$MODELE.part" "https://huggingface.co/$MODELE_DEPOT/resolve/$REV/$FICHIER"
  echo "$SHA  $MODELE.part" | sha256sum -c -
  mv "$MODELE.part" "$MODELE"; chown carnetia:carnetia "$MODELE"; chmod 640 "$MODELE"
  echo "$MODELE_DEPOT $FICHIER $REV $SHA" > "$MODELE.ok"
fi
NC=$(nproc); TG=$(( NC > 2 ? NC - 1 : 1 ))
# Vision (photos de plats, 08/12/2026) : gardée si vision-ia.sh l'a déjà installée
OPT_VISION=""; [ -f /opt/carnet-ia/modeles/vision.gguf.ok ] && OPT_VISION=" --mmproj /opt/carnet-ia/modeles/vision.gguf"
# Points de reprise fréquents : le Résumé ML ne relit que ce qui a changé (01/12/2026, voir regler-ia.sh)
AIDE_LLAMA=$(/opt/carnet-ia/llama-server --help 2>&1 || true); OPTS_MEMOIRE=""
grep -q -- "--ctx-checkpoints" <<<"$AIDE_LLAMA" && OPTS_MEMOIRE="$OPTS_MEMOIRE --ctx-checkpoints 64"
if grep -q -- "--checkpoint-min-step" <<<"$AIDE_LLAMA"; then OPTS_MEMOIRE="$OPTS_MEMOIRE --checkpoint-min-step 256 -b 256 -ub 256"
elif grep -q -- "--checkpoint-every-nb" <<<"$AIDE_LLAMA"; then OPTS_MEMOIRE="$OPTS_MEMOIRE --checkpoint-every-nb 1 -b 256 -ub 256"; fi
cat > /etc/systemd/system/carnet-ia.service <<CONF
[Unit]
Description=Carnet de Suivi : IA native (llama.cpp, local uniquement)
After=network.target

[Service]
User=carnetia
Group=carnetia
# Écoute seulement sur la machine elle-même : inaccessible depuis internet.
# Réflexion du modèle coupée, une demande à la fois, contexte de 16 000 jetons (PDF de coaching).
ExecStart=/opt/carnet-ia/llama-server -m $MODELE$OPT_VISION --host 127.0.0.1 --port 8091 --jinja --reasoning-budget 0 \\
  --parallel 1 --ctx-size 16384 --threads $TG --threads-batch $NC --flash-attn on \\
  --cache-type-k q8_0 --cache-type-v q8_0 --load-mode mlock --no-webui --metrics $OPTS_MEMOIRE
# L'app passe avant l'IA : l'IA prend ce qui reste du processeur.
Nice=10
CPUWeight=20
IOWeight=20
MemoryMax=6G
LimitMEMLOCK=infinity
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
PrivateDevices=true
ProtectSystem=strict
ProtectHome=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictSUIDSGID=true
LockPersonality=true
IPAddressDeny=any
IPAddressAllow=localhost
ReadOnlyPaths=/opt/carnet-ia

[Install]
WantedBy=multi-user.target
CONF
systemctl daemon-reload
systemctl enable --now carnet-ia
systemctl restart carnet-ia

echo "== 6/7 HTTPS automatique (Caddy) ; l'administration n'est pas accessible depuis internet"
cat > /etc/caddy/Caddyfile <<CONF
$DOMAINE {
	encode zstd gzip
	header {
		Strict-Transport-Security "max-age=31536000; includeSubDomains"
		X-Content-Type-Options "nosniff"
		X-Frame-Options "SAMEORIGIN"
		Referrer-Policy "no-referrer"
		Permissions-Policy "geolocation=(), microphone=(), camera=(self)"
		-Server
	}
	@admin path /_/* /api/collections/_superusers/*
	respond @admin 403
	reverse_proxy 127.0.0.1:8090
}
CONF
systemctl reload caddy || systemctl restart caddy

echo "== Mise à jour automatique du Carnet depuis GitHub (toutes les 5 minutes)"
cat > /usr/local/sbin/carnet-deploie <<'CONF'
#!/usr/bin/env bash
# Récupère le dossier serveur/deploy du dépôt carnet et l'applique s'il a changé.
set -euo pipefail
D=/opt/carnet-depot
if [ -d "$D/.git" ]; then git -C "$D" fetch -q --depth 1 origin main && git -C "$D" reset -q --hard origin/main
else rm -rf "$D"; git clone -q --depth 1 https://github.com/muslimlifeofficiel-netizen/carnet "$D"; fi
[ -d "$D/serveur/deploy" ] || exit 0
CHG=0
for x in pb_hooks pb_migrations pb_public; do
  [ -d "$D/serveur/deploy/$x" ] || continue
  OUT=$(rsync -a --delete --itemize-changes --chown=carnet:carnet "$D/serveur/deploy/$x/" "/opt/carnet/$x/")
  [ -n "$OUT" ] && CHG=1
done
[ "$CHG" = 1 ] && systemctl restart carnet && logger -t carnet-deploie "Carnet mis à jour ($(git -C "$D" rev-parse --short HEAD))"
exit 0
CONF
chmod 750 /usr/local/sbin/carnet-deploie
cat > /etc/systemd/system/carnet-deploie.service <<CONF
[Unit]
Description=Mise à jour du Carnet depuis GitHub
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/carnet-deploie
CONF
cat > /etc/systemd/system/carnet-deploie.timer <<CONF
[Unit]
Description=Mise à jour du Carnet toutes les 5 minutes
[Timer]
OnBootSec=2min
OnUnitActiveSec=5min
[Install]
WantedBy=timers.target
CONF
systemctl daemon-reload
systemctl enable --now carnet-deploie.timer

echo "== Compte administrateur (toi seul)"
if [ ! -f /etc/carnet/.admin ]; then
  read -r -p "Ton e-mail d'administrateur : " AMAIL
  while true; do
    echo "Rien ne s'affiche quand tu tapes : c'est normal. 12 caractères minimum."
    read -r -s -p "Choisis un mot de passe administrateur (long, rangé dans Bitwarden) : " APASS; echo
    read -r -s -p "Retape-le : " APASS2; echo
    if [ "${#APASS}" -lt 12 ]; then echo "Trop court (${#APASS} caractères). Recommence."; continue; fi
    if [ "$APASS" != "$APASS2" ]; then echo "Les deux ne sont pas pareils. Recommence."; continue; fi
    break
  done
  unset APASS2
  sudo -u carnet /opt/carnet/pocketbase superuser upsert "$AMAIL" "$APASS" --dir=/opt/carnet/pb_data
  unset APASS; touch /etc/carnet/.admin; systemctl restart carnet
fi

echo "== 7/7 Contrôle"
sleep 2
systemctl is-active carnet carnet-ia caddy fail2ban
for i in $(seq 1 30); do curl -fs http://127.0.0.1:8091/health >/dev/null && { echo "IA native : prête"; break; }; sleep 4; done
ufw status | head -8
echo
echo "FINI. Teste maintenant, depuis ton PC, dans une NOUVELLE fenêtre : ssh $UTIL@<IP>"
echo "Si tu entres SANS mot de passe : lance  sudo bash verrouiller-ssh.sh"
