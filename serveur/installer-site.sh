#!/usr/bin/env bash
# Site Muslim Life : installation du back-end (14/12/2026). Lancé une seule fois par Sami :
#   ssh -t ubuntu@IP "sudo bash /opt/carnet-depot/serveur/installer-site.sh"
# Ce que fait ce script :
#  - crée un service à part, « ml-site », isolé du Carnet (son propre utilisateur, ses propres données) ;
#  - le service écoute seulement sur la machine (127.0.0.1:8095) : Caddy est la seule porte d'entrée ;
#  - génère un mot de passe d'admin, affiché une seule fois, à ranger dans ton gestionnaire de mots de passe ;
#  - recharge Caddy (bloc du site test) avec la vérification habituelle.
# Ne contient aucun secret. Peut être relancé sans danger (rien n'est effacé).
set -euo pipefail
D=/opt/carnet-depot
S=/opt/ml-site
[ -d "$D/serveur/site-api" ] || { echo "Le dépôt n'est pas encore à jour sur le serveur. Réessaie dans 2 minutes."; exit 1; }
[ -x /opt/carnet/pocketbase ] || { echo "PocketBase introuvable (/opt/carnet/pocketbase)."; exit 1; }

echo "== 1/5 Utilisateur et dossiers"
id ml-site >/dev/null 2>&1 || useradd --system --home "$S" --shell /usr/sbin/nologin ml-site
install -d -m 750 -o ml-site -g ml-site "$S" "$S/pb_data" "$S/pb_hooks" "$S/pb_migrations" "$S/pb_public"
install -m 750 -o ml-site -g ml-site /opt/carnet/pocketbase "$S/pocketbase"   # même version figée et vérifiée que le Carnet

echo "== 2/5 Fichier des secrets (/etc/ml-site/env, lisible par root seulement)"
install -d -m 700 /etc/ml-site
if [ ! -f /etc/ml-site/env ]; then
  umask 077
  cat > /etc/ml-site/env <<CONF
SITE_URL=https://test.muslimlifefitness.com
# Clé qui chiffre les réglages enregistrés dans la base (mot de passe du serveur d'e-mails). Ne pas la perdre.
PB_ENC=$(openssl rand -hex 16)
# Stripe : rempli par « sudo bash /opt/carnet-depot/serveur/regler-site.sh »
STRIPE_SECRET=
STRIPE_WEBHOOK_SECRET=
CONF
  chmod 600 /etc/ml-site/env
fi
# Réparation du 14/12 : la 1re version de ce script pouvait écrire une clé PB_ENC trop courte (moins de 32 signes).
# Si la clé n'a pas 32 signes et que l'installation n'est jamais allée au bout, on repart d'une base vide (rien à perdre).
CLE_ACT=$(grep '^PB_ENC=' /etc/ml-site/env | cut -d= -f2- || true)
if [ "${#CLE_ACT}" -ne 32 ]; then
  if [ -f "$S/.admin-cree" ]; then echo "Clé PB_ENC invalide alors que le site est installé : arrêt, rien n'a changé. Préviens Claude."; exit 1; fi
  systemctl stop ml-site 2>/dev/null || true
  find /opt/ml-site/pb_data -mindepth 1 -delete
  T=$(mktemp); grep -v '^PB_ENC=' /etc/ml-site/env > "$T" || true; echo "PB_ENC=$(openssl rand -hex 16)" >> "$T"; install -m 600 "$T" /etc/ml-site/env; rm -f "$T"
  echo "Clé de chiffrement refaite (base encore vide, repartie de zéro)."
fi

echo "== 3/5 Code du site (règles et routes)"
rsync -a --delete --chown=ml-site:ml-site "$D/serveur/site-api/pb_hooks/" "$S/pb_hooks/"
rsync -a --delete --chown=ml-site:ml-site "$D/serveur/site-api/pb_migrations/" "$S/pb_migrations/"

echo "== 4/5 Service ml-site (durci)"
cat > /etc/systemd/system/ml-site.service <<CONF
[Unit]
Description=Site Muslim Life (PocketBase)
After=network-online.target
Wants=network-online.target

[Service]
User=ml-site
Group=ml-site
EnvironmentFile=/etc/ml-site/env
ExecStart=$S/pocketbase serve --http=127.0.0.1:8095 --dir=$S/pb_data --hooksDir=$S/pb_hooks --migrationsDir=$S/pb_migrations --publicDir=$S/pb_public --hooksWatch=false --encryptionEnv=PB_ENC --origins=https://test.muslimlifefitness.com,https://muslimlifefitness.com,https://www.muslimlifefitness.com
Restart=always
RestartSec=3
LimitNOFILE=4096
MemoryMax=600M
NoNewPrivileges=true
PrivateTmp=true
PrivateDevices=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=$S/pb_data
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectKernelLogs=true
ProtectControlGroups=true
ProtectClock=true
ProtectHostname=true
RestrictSUIDSGID=true
RestrictRealtime=true
RestrictNamespaces=true
LockPersonality=true
MemoryDenyWriteExecute=false
SystemCallArchitectures=native
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
CapabilityBoundingSet=
UMask=0077

[Install]
WantedBy=multi-user.target
CONF
systemctl daemon-reload
systemctl enable ml-site >/dev/null 2>&1
systemctl restart ml-site   # au démarrage, PocketBase applique lui-même le schéma (pb_migrations)
for i in $(seq 1 20); do curl -fs http://127.0.0.1:8095/api/health >/dev/null && break; sleep 1; done
if [ ! -f "$S/.admin-cree" ]; then
  ADMIN_EMAIL="${ADMIN_EMAIL:-}"
  while :; do
    [ -n "$ADMIN_EMAIL" ] || read -rp "Adresse e-mail de l'admin du site : " ADMIN_EMAIL
    ADMIN_EMAIL=$(printf '%s' "$ADMIN_EMAIL" | tr -d '[:space:]'); ADMIN_EMAIL="${ADMIN_EMAIL%.}"
    [[ "$ADMIN_EMAIL" =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$ ]] && break
    echo "Adresse non valide, recommence."; ADMIN_EMAIL=""
  done
  MDP=$(openssl rand -hex 16)
  ( set -a; . /etc/ml-site/env; set +a
    sudo -u ml-site --preserve-env=PB_ENC "$S/pocketbase" superuser upsert "$ADMIN_EMAIL" "$MDP" --dir="$S/pb_data" --encryptionEnv=PB_ENC >/dev/null )
  touch "$S/.admin-cree"; chown ml-site:ml-site "$S/.admin-cree"
fi
systemctl restart ml-site
for i in $(seq 1 20); do curl -fs http://127.0.0.1:8095/api/health >/dev/null && break; sleep 1; done
curl -fs http://127.0.0.1:8095/api/health >/dev/null && echo "Back-end : prêt" || { echo "Back-end : ne répond pas. journalctl -u ml-site -n 50"; exit 1; }

echo "== 5/5 Caddy (seules les adresses utiles au site passent)"
bash "$D/serveur/ajouter-site.sh"

echo
echo "Installation finie."
if [ -n "${MDP:-}" ]; then
  echo "Admin : $ADMIN_EMAIL"
  echo "Mot de passe (affiché UNE seule fois, range-le maintenant) : $MDP"
fi
echo "L'admin s'ouvre seulement depuis ton PC, par un tunnel :"
echo "  ssh -L 8095:127.0.0.1:8095 ubuntu@IP   puis   http://localhost:8095/_/"
echo "Étape suivante : sudo bash /opt/carnet-depot/serveur/regler-site.sh (clés Stripe)."
