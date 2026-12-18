#!/usr/bin/env bash
# Ajoute à Caddy les sites du dossier serveur/sites (page d'essai du site Muslim Life, 09/12/2026).
# Lancé à la main par Sami : ssh ubuntu@IP "sudo bash /opt/carnet-depot/serveur/ajouter-site.sh"
# Sûr : la nouvelle config est vérifiée avant d'être appliquée. Si elle est fausse, rien ne change
# et le Carnet continue de tourner comme avant. Le bloc du Carnet n'est pas modifié.
set -euo pipefail
D=/opt/carnet-depot/serveur/sites
CF=/etc/caddy/Caddyfile
LIGNE='import /etc/caddy/sites/*.caddy'
[ -d "$D" ] || { echo "Le dépôt n'est pas encore à jour sur le serveur. Réessaie dans 5 minutes."; exit 1; }
TMP=$(mktemp -d)
mkdir -p "$TMP/sites"; cp "$D"/*.caddy "$TMP/sites/"
{ grep -vxF "$LIGNE" "$CF"; echo "import $TMP/sites/*.caddy"; } > "$TMP/Caddyfile"
if caddy validate --config "$TMP/Caddyfile" --adapter caddyfile >/dev/null 2>&1; then
  install -d -m 755 /etc/caddy/sites
  rm -f /etc/caddy/sites/*.caddy; cp "$TMP/sites/"*.caddy /etc/caddy/sites/
  grep -qxF "$LIGNE" "$CF" || printf '\n%s\n' "$LIGNE" >> "$CF"
  systemctl reload caddy
  echo "OK : sites ajoutés. Site : https://test.muslimlifefitness.com · Back-office : https://admin.muslimlifefitness.com (le certificat peut prendre 1 à 2 minutes)."
else
  echo "Config refusée par Caddy, rien n'a changé :"; caddy validate --config "$TMP/Caddyfile" --adapter caddyfile 2>&1 | tail -5
fi
rm -rf "$TMP"
