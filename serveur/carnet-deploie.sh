#!/usr/bin/env bash
# Récupère le dossier serveur/deploy du dépôt carnet et l'applique s'il a changé (toutes les minutes depuis le 10/12/2026).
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
# Back-end du site Muslim Life (14/12/2026) : seulement une fois installé par Sami (serveur/installer-site.sh).
if [ -d /opt/ml-site ] && [ -d "$D/serveur/site-api" ]; then
  SITE=0
  for x in pb_hooks pb_migrations; do
    OUT=$(rsync -a --delete --itemize-changes --chown=ml-site:ml-site "$D/serveur/site-api/$x/" "/opt/ml-site/$x/")
    [ -n "$OUT" ] && SITE=1
  done
  [ "$SITE" = 1 ] && systemctl restart ml-site && logger -t carnet-deploie "Site : back-end mis à jour et redémarré ($H)"
fi
if [ "$REDEMARRE" = 1 ]; then systemctl restart carnet && logger -t carnet-deploie "Carnet mis à jour et redémarré ($H)"
elif [ "$PUBLIC" = 1 ]; then logger -t carnet-deploie "Pages du Carnet mises à jour sans redémarrage ($H)"; fi
# Copie chiffrée de la sauvegarde de la nuit, pour le PC de Sami (09/12/2026, règle 3-2-1).
# Chiffrée avec la clé publique de Sami (serveur/sauvegarde-cle.pub) : seule sa clé privée l'ouvre.
CLE="$D/serveur/sauvegarde-cle.pub"; S=/opt/carnet/sauvegarde-chiffree
if [ -s "$CLE" ]; then
  if ! command -v age >/dev/null; then
    DEBIAN_FRONTEND=noninteractive apt-get install -y -qq age >/dev/null 2>&1 || {
      T=$(mktemp -d); curl -fsSL https://github.com/FiloSottile/age/releases/download/v1.2.1/age-v1.2.1-linux-amd64.tar.gz | tar -xz -C "$T" \
        && install -m 755 "$T/age/age" /usr/local/bin/age; rm -rf "$T"; }
  fi
  B=$(ls -t /opt/carnet/pb_data/backups/@auto*.zip 2>/dev/null | head -1 || true)
  if [ -n "$B" ] && command -v age >/dev/null; then
    install -d -m 750 -o carnet -g carnet "$S"
    if [ ! -f "$S/source.txt" ] || [ "$(cat "$S/source.txt")" != "$(basename "$B")" ] || ! cmp -s "$CLE" "$S/cle.pub"; then
      if age -R "$CLE" -o "$S/.tmp.age" "$B"; then
        mv -f "$S/.tmp.age" "$S/derniere.zip.age"; basename "$B" > "$S/source.txt"; cp "$CLE" "$S/cle.pub"
        date -u -r "$B" +%Y-%m-%d_%H%M > "$S/date.txt"; chown carnet:carnet "$S"/*
        logger -t carnet-deploie "Sauvegarde chiffrée prête ($(basename "$B"))"
      fi
    fi
  fi
fi
# mise à jour de ce script lui-même
if ! cmp -s "$D/serveur/carnet-deploie.sh" /usr/local/sbin/carnet-deploie; then
  install -m 750 "$D/serveur/carnet-deploie.sh" /usr/local/sbin/carnet-deploie
fi
exit 0
