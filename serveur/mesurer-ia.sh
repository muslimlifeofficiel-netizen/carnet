#!/usr/bin/env bash
# Mesure de l'IA native du Carnet, sur le serveur lui-même. Ne touche à aucune donnée d'élève.
# Usage : bash mesurer-ia.sh
set -euo pipefail
URL=http://127.0.0.1:8091/v1/chat/completions
curl -fs http://127.0.0.1:8091/health >/dev/null || { echo "L'IA ne répond pas (service carnet-ia)."; exit 1; }

python3 - "$URL" <<'PY'
import json, sys, time, urllib.request
url = sys.argv[1]

SYSTEME = "\n".join([
  "Tu écris le résumé du jour d'un élève du coaching Muslim Life, en français, en le tutoyant.",
  "Style : phrases courtes, direct, sobre, fraternel, jamais vendeur. Pas d'emoji, pas de tiret cadratin.",
  "3 ou 4 phrases, 60 mots au plus, deux chiffres au plus.",
  "Tu n'inventes rien. Une donnée absente n'est pas un échec : ne dis jamais qu'une chose non notée n'a pas été faite.",
  "Ne nomme aucun trouble ni maladie. Face à un signal de santé inquiétant, conseille d'en parler à son coach.",
  "Aucune citation religieuse. Termine par un conseil concret pour aujourd'hui.",
  "Tu reçois seulement des chiffres et des états, au format JSON.",
  "Les chiffres utiles sont dans « calculs » : recopie-les tels quels, n'en calcule aucun toi-même.",
  "Écris seulement le résumé, sans titre ni introduction.",
])

# Élève fictif : 5 jours pointés, une pesée en baisse.
jours = [{"jour": "2026-11-%02d" % d, "sport": d % 2 == 0, "eau": 2, "sommeil": 7, "energie": 3 + d % 2, "mental": 4} for d in (24, 25, 26, 28, 29)]
donnees = {"periode": {"du": "2026-11-23", "au": "2026-11-29"}, "jours": jours,
           "corps": [{"jour": "2026-11-24", "poids": 82.4}, {"jour": "2026-11-29", "poids": 81.9}],
           "bilans": [], "coaching": None,
           "calculs": {"jours_pointes_sur_7": 5, "ecart_poids_kg_semaine": -0.5, "dernier_poids_kg": 81.9}}

def appel(systeme, texte, max_tokens, json_mode=False):
    corps = {"messages": [{"role": "system", "content": systeme}, {"role": "user", "content": texte}],
             "max_tokens": max_tokens, "temperature": 0.1 if json_mode else 0.4, "top_p": 0.9,
             "cache_prompt": True, "chat_template_kwargs": {"enable_thinking": False}}
    if json_mode: corps["response_format"] = {"type": "json_object"}
    req = urllib.request.Request(url, json.dumps(corps).encode(), {"content-type": "application/json"})
    t0 = time.time()
    r = json.load(urllib.request.urlopen(req, timeout=3600))
    return r, time.time() - t0

def bilan(nom, r, dt):
    t = r.get("timings", {})
    u = r.get("usage", {})
    print(f"\n=== {nom}")
    print(f"Durée totale : {dt:.1f} s")
    print(f"Lecture : {u.get('prompt_tokens', '?')} jetons à {t.get('prompt_per_second', 0):.1f} jetons/s")
    print(f"Écriture : {u.get('completion_tokens', '?')} jetons à {t.get('predicted_per_second', 0):.1f} jetons/s")
    print("Texte :")
    print(r["choices"][0]["message"]["content"].strip())

r, dt = appel(SYSTEME, json.dumps(donnees, ensure_ascii=False), 220)
bilan("1. Résumé du jour (premier élève de la nuit)", r, dt)
r, dt = appel(SYSTEME, json.dumps(donnees, ensure_ascii=False), 220)
bilan("2. Résumé du jour (élève suivant : consigne déjà en mémoire)", r, dt)

# Faux PDF de coaching d'environ 6 pages, pour mesurer la lecture d'un long texte.
seance = ("Séance {n} : échauffement 10 minutes. Squat 4 séries de 8 répétitions, repos 2 minutes. "
          "Développé couché 4 séries de 8, repos 2 minutes. Rowing barre 3 séries de 10. "
          "Gainage 3 fois 45 secondes. Retour au calme 5 minutes. ")
pdf = "Programme de coaching, 4 semaines.\n" + "\n".join(seance.format(n=i) for i in range(1, 25))
consigne = ("Tu lis un programme de coaching. Extrais chaque séance en JSON : "
            "{\"seances\": [{\"nom\": texte, \"exercices\": [{\"nom\": texte, \"series\": nombre, \"repetitions\": texte}]}]}. "
            "N'invente rien.")
r, dt = appel(consigne, pdf, 3000, json_mode=True)
bilan("3. Lecture d'un programme (6 pages environ, 24 séances)", r, dt)
try:
    n = len(json.loads(r["choices"][0]["message"]["content"])["seances"])
    print(f"\nSéances trouvées : {n} sur 24")
except Exception as e:
    print(f"\nJSON illisible : {e}")
PY
