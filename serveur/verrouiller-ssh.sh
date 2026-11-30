#!/usr/bin/env bash
# À lancer SEULEMENT après avoir vérifié que la connexion par clé marche (sinon tu te bloques dehors ;
# la console KVM de l'espace client OVH reste alors la porte de secours).
set -euo pipefail
UTIL="${SUDO_USER:-ubuntu}"
[ -s "/home/$UTIL/.ssh/authorized_keys" ] || { echo "Aucune clé installée : arrêt."; exit 1; }
# Fichier en tête de liste : sshd garde la première valeur lue, et Ubuntu ajoute parfois
# un fichier cloud-init qui réautorise les mots de passe.
rm -f /etc/ssh/sshd_config.d/99-carnet.conf
cat > /etc/ssh/sshd_config.d/01-carnet.conf <<CONF
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
MaxAuthTries 3
LoginGraceTime 30
X11Forwarding no
AllowUsers $UTIL
CONF
sshd -t
systemctl reload ssh
sshd -T 2>/dev/null | grep -qx "passwordauthentication no" || { echo "Le mot de passe est encore accepté : vérifie /etc/ssh/sshd_config.d."; exit 1; }
echo "SSH verrouillé : clé seulement, pas de root, pas de mot de passe."
