# Ajoute à calories/ciqual.json les plats choisis dans USDA FNDDS 2019-2020 (domaine public).
import json, re, sys
sys.path.insert(0, "/home/claude/outils")
from fndds_choix import CHOIX
SRC = "/home/claude/sukiboo/nutrition_info/data/FoodData_Central_survey_food_json_2022-10-28.json"
F = {f["description"]: f for f in json.load(open(SRC))["SurveyFoods"]}
# portion anglaise -> [singulier, pluriel] (ordre = priorité)
U = [
 (r"^1 (regular |large )?sandwich|^1 sandwich, any size|^1 regular or", ["sandwich", "sandwichs"]),
 (r"^1 (double )?(hamburger|cheeseburger)$|^1 McDonald's (Big Mac)$", ["burger", "burgers"]),
 (r"^1 nugget$", ["nugget", "nuggets"]),
 (r"^1 tender, strip", ["tender", "tenders"]),
 (r"^1 egg roll$", ["pâté impérial", "pâtés impériaux"]),
 (r"^1 enchilada", ["enchilada", "enchiladas"]),
 (r"^1 fajita$", ["fajita", "fajitas"]),
 (r"^1 shishkabob$", ["brochette", "brochettes"]),
 (r"^1 crepe", ["crêpe", "crêpes"]),
 (r"^1 doughnut$", ["donut", "donuts"]),
 (r"^1 bar$", ["barre", "barres"]),
 (r"^1 scoop, NFS", ["dose (scoop)", "doses (scoops)"]),
 (r"^1 injera", ["injera", "injeras"]),
 (r"^1 Naan", ["naan", "naans"]),
 (r"^1 patty$", ["boulette", "boulettes"]),
 (r"^1 item, any size$", ["pièce", "pièces"]),
 (r"^1 small/regular$|^1 regular$", ["pièce (taille normale)", "pièces (taille normale)"]),
 (r"^1 regular/large$", ["grande pièce", "grandes pièces"]),
 (r"^1 small/individual$", ["petite pièce", "petites pièces"]),
 (r"^1 half circle$", ["demi-galette", "demi-galettes"]),
 (r"^1 full circle$", ["galette entière", "galettes entières"]),
 (r"^1 piece$", ["pièce", "pièces"]),
 (r"^1 piece \(1/", ["part", "parts"]),
 (r"^1 roll \(", ["rouleau", "rouleaux"]),
 (r"^1 whole$", ["pièce", "pièces"]),
 (r"^1 slice$", ["part", "parts"]),
 (r"^1 small$", ["petit format", "petits formats"]),
 (r"^1 medium$", ["format moyen", "formats moyens"]),
 (r"^1 large$", ["grand format", "grands formats"]),
 (r"^1 individual container$", ["pot individuel", "pots individuels"]),
 (r"^1 tablespoon$", ["c. à soupe", "c. à soupe"]),
]
TASSE = (r"^1 cup$|^1 cup, cooked$", ["tasse (240 ml)", "tasses (240 ml)"])
def nut(f, *noms):
    for n in f["foodNutrients"]:
        nm = n["nutrient"]["name"]
        if any(nm.startswith(x) for x in noms): return n.get("amount")
    return None
def portions(f):
    out = []; vus = set()
    ps = [p for p in f["foodPortions"] if p.get("gramWeight", 0) > 0]
    for rx, lab in U:
        for p in ps:
            if len(out) >= 3: break
            if re.search(rx, p["portionDescription"]) and lab[0] not in vus:
                out.append([lab[0], lab[1], round(p["gramWeight"], 1)]); vus.add(lab[0]); break
    for p in ps:
        if len(out) < 3 and re.search(TASSE[0], p["portionDescription"]):
            out.append(TASSE[1] + [round(p["gramWeight"], 1)]); break
    return out or None
def ajoute(dest):
    d = json.load(open(dest)); noms = {a[1].lower() for a in d["aliments"]}
    if "plats du monde (USDA)" not in d["groupes"]: d["groupes"].append("plats du monde (USDA)")
    g = d["groupes"].index("plats du monde (USDA)"); n = 0
    for en, fr in CHOIX.items():
        f = F.get(en)
        if not f or fr.lower() in noms: continue
        k = nut(f, "Energy"); p = nut(f, "Protein"); gl = nut(f, "Carbohydrate"); l = nut(f, "Total lipid")
        fib = nut(f, "Fiber, total dietary"); su = nut(f, "Sugars, total"); na = nut(f, "Sodium, Na"); ags = nut(f, "Fatty acids, total saturated")
        r = lambda v, k=1: None if v is None else round(v, k)
        d["aliments"].append([900000 + f["fdcId"] % 100000, fr, round(k), r(p), r(gl), r(l), r(fib), r(su), None if na is None else round(na * 2.5 / 1000, 2), r(ags), g, portions(f)])
        noms.add(fr.lower()); n += 1
    d["note"] += " ; plats du monde : USDA FNDDS 2019-2020 (" + str(n) + ")"
    json.dump(d, open(dest, "w"), ensure_ascii=False, separators=(",", ":"))
    print("plats ajoutés", n)
if __name__ == "__main__": ajoute(sys.argv[1])
