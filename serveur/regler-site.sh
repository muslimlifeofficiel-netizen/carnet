#!/usr/bin/env bash
# Site Muslim Life : saisir les clés Stripe sans qu'elles passent par un chat ni par le dépôt (14/12/2026).
#   ssh -t ubuntu@51.79.223.238 "sudo bash /opt/carnet-depot/serveur/regler-site.sh"
#   avec --mlcorp : crée la clé d'envoi MLCORP (Apps Script) et l'affiche une fois.
#   avec --lecture : clé Stripe en LECTURE SEULE du compte réel (rk_live_…, droit « Charges : lecture »),
#                    pour que MLCORP lise les encaissements en direct, comme dans claude.ai.
# Les clés tapées ne s'affichent pas. Elles vont dans /etc/ml-site/env (root seulement), puis le service redémarre.
# Commence en MODE TEST : clé « sk_test_… » ou clé restreinte « rk_test_… ».
set -euo pipefail
F=/etc/ml-site/env
[ -f "$F" ] || { echo "Lance d'abord installer-site.sh."; exit 1; }
poser() { # $1 nom, $2 valeur
  local t; t=$(mktemp); grep -v "^$1=" "$F" > "$t" || true; printf '%s=%s\n' "$1" "$2" >> "$t"; install -m 600 "$t" "$F"; rm -f "$t"
}
# 14/12 : clé d'envoi MLCORP (Apps Script → back-office). Affichée une seule fois, à coller dans Apps Script.
if [ "${1:-}" = "--mlcorp" ]; then
  K=$(openssl rand -hex 24)
  poser MLCORP_CLE "$K"
  systemctl restart ml-site
  echo "Clé MLCORP (à coller dans Apps Script, propriété MLCORP_CLE) : $K"
  exit 0
fi
# 15/12 : clé de lecture pour MLCORP (encaissements). Restreinte et en lecture seule, jamais une clé secrète complète.
if [ "${1:-}" = "--lecture" ]; then
  echo "Clé Stripe restreinte en lecture (rk_live_… ; Entrée pour annuler) :"
  read -rs LK; echo
  [ -n "$LK" ] || { echo "Rien n'a changé."; exit 0; }
  [[ "$LK" =~ ^rk_live_[A-Za-z0-9]+$ ]] || { echo "Il faut une clé restreinte « rk_live_… ». Rien n'a changé."; exit 1; }
  poser STRIPE_LECTURE "$LK"
  systemctl restart ml-site
  echo "OK. MLCORP lit Stripe en direct."
  exit 0
fi
echo "Clé secrète Stripe (sk_test_… ou rk_test_… pour commencer ; Entrée pour ne pas changer) :"
read -rs CLE; echo
echo "Secret de signature du webhook (whsec_… ; Entrée pour ne pas changer) :"
read -rs WH; echo
if [ -n "$CLE" ]; then
  [[ "$CLE" =~ ^(sk|rk)_(test|live)_[A-Za-z0-9]+$ ]] || { echo "Clé Stripe non reconnue, rien n'a changé."; exit 1; }
  poser STRIPE_SECRET "$CLE"
fi
if [ -n "$WH" ]; then
  [[ "$WH" =~ ^whsec_[A-Za-z0-9]+$ ]] || { echo "Secret de webhook non reconnu, rien n'a changé."; exit 1; }
  poser STRIPE_WEBHOOK_SECRET "$WH"
fi
systemctl restart ml-site
echo "OK. Mode : $(grep -q '^STRIPE_SECRET=.._live_' "$F" && echo 'RÉEL (live)' || echo 'test')."
