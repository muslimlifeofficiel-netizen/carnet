# Construit calories/ciqual.json à partir de Ciqual 2025 (Anses), mêmes retraits que 2020 : alcool, porc.
import json, re, sys, pandas as pd
sys.path.insert(0, '/home/claude/outils')
from portions import portions
SRC = "/home/claude/olivierfitter/ciqual_2025_complete/x/ciqual_2025_complete.json"
X20 = "/home/claude/olivierfitter/ciqual_2025_complete/Table Ciqual 2020_xls.xls"
CUR = "/home/claude/carnet/serveur/deploy/pb_public/calories/ciqual.json"
d = json.load(open(SRC)); x20 = pd.read_excel(X20, dtype=str); cur = json.load(open(CUR))
noms_ss = dict(zip(x20.alim_ssgrp_code, x20.alim_ssgrp_nom_fr))
gardes20 = set(str(a[0]) for a in cur["aliments"]); codes20 = set(x20.alim_code)
retires20 = codes20 - gardes20
# Retirés (Sami, 10/12 : « garde ce qui peut avoir une version sans ») : boissons alcoolisées, et aliments dont le nom dit le porc.
ALC = re.compile(r"^(Vins?\b|Bières?\b|Cidre|Champagne|Pastis|Whisky|Rhum|Gin\b|Vodka|Liqueur|Eau de vie|Apéritif à base de vin|Kir\b|Sangria|Panaché|Saké|Alcool|Cocktail à base de|Cocktail type punch|Marsala|Crème de cassis|Pétillant de fruits|Vanille, extrait alcoolique)", re.I)
SANS = re.compile(r"sans alcool(?!.*bière)", re.I)
PORC = re.compile(r"porc|cochon|\bjambon|\blard\b|\blardons?\b|bacon|saindoux|couenne|andouill|pancetta|coppa|fromage de tête|grattons", re.I)
VOL = re.compile(r"jambon de (dinde|volaille|poulet)|(dinde|volaille|poulet).*jambon|porc ou poulet|goût bacon", re.I)
def num(s):
    s = (s or "").replace(",", ".").strip()
    if s in ("", "-", "traces"): return 0.0 if s == "traces" else None
    s = s.replace("<", "").strip()
    try: return float(s)
    except: return None
def val(c, *cles):
    for k in c:
        for cle in cles:
            if k.startswith(cle): return num(c[k]["valeur"])
    return None
groupes = [""]; gi = {}
out = []; retires = []; nouveaux_retires = []
for a in d:
    nom = a["alim_nom_fr"].strip().replace("Ceriser,", "Cerise,"); code = a["alim_code"]; c = a["composition"]
    ss = a.get("alim_ssgrp_code", ""); gnom = noms_ss.get(ss, "")
    gnom = gnom if isinstance(gnom, str) else ""
    alc = ((gnom.startswith("boisson alcool") or ALC.search(nom)) and not SANS.search(nom))
    porc = PORC.search(nom) and not VOL.search(nom)
    eau_marque = bool(re.match(r"Eau minérale [A-ZÉ]", nom)) and "aliment moyen" not in nom
    if eau_marque: continue  # marques d'eau minérale : 0 kcal, doublons de « Eau minérale (aliment moyen) »
    if alc or porc:
        retires.append((code, nom, "alcool" if alc else "porc"))
        if code not in retires20 and code not in codes20: nouveaux_retires.append(nom)
        continue
    kcal = val(c, "Energie, Règlement UE N° 1169/2011 (kcal")
    p = val(c, "Protéines, N x facteur de Jones", "Protéines, N x 6.25", "Protéines")
    g = val(c, "Glucides"); l = val(c, "Lipides")
    if kcal is None:
        if p is None and g is None and l is None: continue
        kcal = round(4 * (p or 0) + 4 * (g or 0) + 9 * (l or 0) + 2 * (val(c, "Fibres") or 0))
    if gnom not in gi: gi[gnom] = len(groupes); groupes.append(gnom)
    r = lambda v, n=1: None if v is None else round(v, n)
    out.append([int(code), nom, round(kcal), r(p), r(g), r(l), r(val(c, "Fibres")), r(val(c, "Sucres")), r(val(c, "Sel chlorure de sodium"), 2), r(val(c, "AG saturés")), gi[gnom], portions(nom)])
res = {"source": "Anses. 2025. Ciqual French food composition table. https://ciqual.anses.fr/", "note": "kcal manquantes calculées 4/4/9/2 ; retirés : alcool et porc (" + str(len(retires)) + "), marques d'eau minérale ; portions : USDA FoodData Central (SR Legacy)", "champs": cur["champs"][:11] + ["portions"], "groupes": groupes, "aliments": out}
json.dump(res, open(sys.argv[1], "w"), ensure_ascii=False, separators=(",", ":"))
print("gardés", len(out), "retirés", len(retires), "groupes inconnus", sum(1 for a in d if not isinstance(noms_ss.get(a.get("alim_ssgrp_code","")),str)))
print("\n".join(r[2]+" | "+r[1] for r in retires))
