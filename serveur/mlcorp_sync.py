#!/usr/bin/env python3
"""MLCORP claude.ai -> site (15/12/2026). Lancé par la tâche planifiée « MLCORP vers le site ».

La tâche rassemble dans un dossier ce que la page MLCORP lit, puis lance :
    MLCORP_TACHE=<clé> python3 mlcorp_sync.py <dossier>
Aucune clé dans ce fichier : elle arrive par la variable d'environnement.

Contenu attendu du dossier (tout est facultatif, ce qui manque est simplement sauté) :
  db/<collection>.jsonl    sortie de db_list (as_file) de l'artefact MLCORP, une ligne JSON par document
  mcp/*.json               une réponse par fichier : {"serveur", "outil", "args", "payload"}
                           (args exactement comme la page MLCORP les envoie)
  drive/<fileId>.txt       contenu d'un fichier Drive ; drive/<fileId>.meta.json : {"title","parentId","modifiedTime"}
"""
import json, os, sys, glob, urllib.request

SITE = os.environ.get("MLCORP_SITE", "https://test.muslimlifefitness.com/api/ml/mlcorp/app-depot")
LOT = 700_000  # octets par envoi (limite du site : 1 Mo)


def lire_db(dossier):
    docs = []
    for f in sorted(glob.glob(os.path.join(dossier, "db", "*.jsonl"))):
        coll = os.path.basename(f)[:-6]
        for ligne in open(f, encoding="utf-8"):
            ligne = ligne.strip()
            if not ligne:
                continue
            try:
                d = json.loads(ligne)
            except ValueError:
                continue
            if "id" not in d or "data" not in d:
                continue
            data = d["data"]
            if coll == "eleves" and isinstance(data, dict):
                data = dict(data); data.pop("imageUrl", None)  # image lue par Gmail sur le site
            docs.append({"chemin": f"{coll}/{d['id']}", "data": data, "maj": d.get("updatedAt")})
    return docs


def lire_mcp(dossier):
    out = []
    for f in sorted(glob.glob(os.path.join(dossier, "mcp", "*.json"))):
        try:
            m = json.load(open(f, encoding="utf-8"))
        except ValueError:
            print("ignoré (JSON invalide) :", f); continue
        if m.get("serveur") and m.get("outil") and "payload" in m:
            out.append({"serveur": m["serveur"], "outil": m["outil"], "args": m.get("args") or {}, "payload": m["payload"]})
    for f in sorted(glob.glob(os.path.join(dossier, "drive", "*.txt"))):
        fid = os.path.basename(f)[:-4]
        texte = open(f, encoding="utf-8").read()
        if fid.endswith(".json") or texte.lstrip().startswith(("{", "[")):
            try:
                json.loads(texte)
            except ValueError:
                print("ignoré (JSON Drive invalide) :", f); continue
        meta = {}
        mf = os.path.join(dossier, "drive", fid + ".meta.json")
        if os.path.exists(mf):
            meta = json.load(open(mf, encoding="utf-8"))
        out.append({"cle": "Drive|meta|" + fid, "payload": dict(meta, id=fid)})
        out.append({"cle": "Drive|fichier|" + fid, "payload": {"texte": texte}})
    return out


def lots(items):
    cur, taille = [], 0
    for x in items:
        t = len(json.dumps(x, ensure_ascii=False).encode())
        if cur and taille + t > LOT:
            yield cur; cur, taille = [], 0
        cur.append(x); taille += t
    if cur:
        yield cur


def envoyer(corps, cle):
    req = urllib.request.Request(SITE, data=json.dumps(corps, ensure_ascii=False).encode(), method="POST",
                                 headers={"content-type": "application/json", "X-MLCORP-Cle": cle})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())


def main():
    cle = os.environ.get("MLCORP_TACHE", "")
    if len(cle) < 32:
        sys.exit("MLCORP_TACHE absente.")
    dossier = sys.argv[1]
    db, mcp = lire_db(dossier), lire_mcp(dossier)
    tot = {"db": 0, "mcp": 0}
    for l in lots(db):
        r = envoyer({"db": l}, cle); tot["db"] += r.get("db", 0)
    for l in lots(mcp):
        r = envoyer({"mcp": l}, cle); tot["mcp"] += r.get("mcp", 0)
    print(f"Envoyé : {len(db)} documents ({tot['db']} écrits, les autres plus récents sur le site), {tot['mcp']} réponses.")


if __name__ == "__main__":
    main()
