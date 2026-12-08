#!/usr/bin/env bash
# Récupère le dossier serveur/deploy du dépôt carnet et l'applique s'il a changé (toutes les 5 minutes).
# 08/12/2026 (chantier vitesse) : un changement de pb_public (pages, images) ne redémarre plus le serveur :
# PocketBase sert ces fichiers directement. Avant, chaque mise à jour coupait les lectures d'IA en cours.
# Ce script se met lui-même à jour depuis le dépôt.
set -euo pipefail
D=/opt/carnet-depot
if [ -d "$D/.git" ]; then git -C "$D" fetch -q --depth 1 origin main && git -C "$D" reset -q --hard origin/main
else rm -rf "$D"; git clone -q --depth 1 https://github.com/muslimlifeofficiel-netizen/carnet "$D"; fi
[ -d "$D/serveur/deploy" ] || exit 0
REDEMARRE=0; PUBLIC=0
for x in pb_hooks pb_migrations pb_public; do
  [ -d "$D/serveur/deploy/$x" ] || continue
  OUT=$(rsync -a --delete --itemize-changes --chown=carnet:carnet "$D/serveur/deploy/$x/" "/opt/carnet/$x/")
  [ -z "$OUT" ] && continue
  if [ "$x" = pb_public ]; then PUBLIC=1; else REDEMARRE=1; fi
done
H=$(git -C "$D" rev-parse --short HEAD)
if [ "$REDEMARRE" = 1 ]; then systemctl restart carnet && logger -t carnet-deploie "Carnet mis à jour et redémarré ($H)"
elif [ "$PUBLIC" = 1 ]; then logger -t carnet-deploie "Pages du Carnet mises à jour sans redémarrage ($H)"; fi
# mise à jour de ce script lui-même
if ! cmp -s "$D/serveur/carnet-deploie.sh" /usr/local/sbin/carnet-deploie; then
  install -m 750 "$D/serveur/carnet-deploie.sh" /usr/local/sbin/carnet-deploie
fi
exit 0
