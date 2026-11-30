#!/usr/bin/env bash
# Donne un lien de connexion au Carnet, en attendant l'envoi des codes par e-mail.
# Usage, sur le serveur : sudo bash lien-connexion.sh adresse@mail.com
# Le lien vaut 30 jours. C'est une clé : ne le donne qu'à la personne concernée.
set -euo pipefail
MAIL="${1:?Donne l'e-mail de l'élève}"
read -r -p "E-mail administrateur : " AMAIL
read -r -s -p "Mot de passe administrateur (rien ne s'affiche) : " APASS; echo
python3 - "$MAIL" "$AMAIL" "$APASS" <<'PY'
import json, sys, secrets, urllib.request, urllib.parse
mail, amail, apass = sys.argv[1:4]
B = "http://127.0.0.1:8090"
def req(m, p, corps=None, tok=None):
    h = {"content-type": "application/json"}
    if tok: h["Authorization"] = tok
    r = urllib.request.Request(B + p, json.dumps(corps).encode() if corps is not None else None, h, method=m)
    try: return json.load(urllib.request.urlopen(r))
    except urllib.error.HTTPError as e: sys.exit(f"Refusé ({e.code}) : {e.read().decode()[:200]}")
tok = req("POST", "/api/collections/_superusers/auth-with-password", {"identity": amail, "password": apass})["token"]
f = urllib.parse.quote(f'email="{mail}"')
u = req("GET", f"/api/collections/users/records?filter={f}", tok=tok)["items"]
if u: uid = u[0]["id"]
else:
    pw = secrets.token_urlsafe(24)
    uid = req("POST", "/api/collections/users/records", {"email": mail, "password": pw, "passwordConfirm": pw}, tok)["id"]
    print("Compte créé pour", mail)
j = req("POST", f"/api/collections/users/impersonate/{uid}", {"duration": 2592000}, tok)["token"]
print("\nLien de connexion (30 jours) :\nhttps://carnet.muslimlifefitness.com/#jeton=" + j)
PY
