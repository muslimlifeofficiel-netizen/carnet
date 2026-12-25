/* Nouveautés (Sami, 25/12/2026) : onglet NOUVEAUTÉS de la lettre (notifs/notifs.js, clé n:), une page par mise à jour.
   Aucun bandeau (Sami : « c'est pas une bonne idée ») ; la mise à jour se fait seule à l'ouverture (precharge.js).
   À chaque version qui apporte quelque chose : ajouter une entrée EN HAUT de LISTE (id et v = numéro du pied de page, date), et le même numéro dans menu/grande.json (écran de téléchargement).
   Un nouvel id = une nouvelle notification avec son point rouge ; ne jamais reprendre un ancien id pour un nouveau contenu,
   textes finalisés par Sami. Seules les grandes mises à jour ont leur page ; une petite correction n'annonce rien (Sami). Ne jamais retirer une entrée ni changer son id.
   Même texte pour tous ; dire « pour les frères » quand c'est le cas. */
(function () {
  // img : écrans d'exemple dans nouveautes/ (anglais dans nouveautes/en/), TOUJOURS avec un élève inventé, jamais Sami ni un vrai élève (Sami, 25/12)
  // fondu : l'écran continue plus bas ; ou : où le trouver dans l'app
  var LISTE = [
    { id: "1.0", date: "2026-12-25", v: "1.0",
      titre: "La version 1.0 de l'application MUSLIM LIFE est là !",
      intro: "Elle te montre le chemin que tu as fait depuis ton premier jour, elle range tout ce qui te concerne au même endroit, et elle est beaucoup plus fluide. Voilà ce qui change pour toi, une chose après l'autre.",
      points: [
        { t: "D'où tu es parti, où tu en es", img: [["nouveautes/211-parcours.webp", "Avant / après"]], ou: "Tableau de bord, puis Parcours",
          p: ["Quand tu te vois tous les jours dans le miroir, tu ne remarques presque rien. Ton corps change doucement, semaine après semaine, et tu finis par croire que tu stagnes.",
            "Alors on a mis ton premier bilan et ton dernier bilan côte à côte. Ta photo de face du début, celle de maintenant, et juste en dessous ton poids de départ, ton poids d'aujourd'hui et le temps qu'il t'a fallu.",
            "Tu n'as encore qu'un seul bilan ? Il devient ton point de départ, et le prochain viendra se placer à côté."],
          n: "Les photos, c'est pour les frères. Les sœurs voient le poids." },
        { t: "Tes 3 meilleures performances", img: [["nouveautes/211-performances.webp", "Performances", 1]], ou: "Tableau de bord, puis Parcours",
          p: ["La balance ne raconte qu'une partie de l'histoire. Tu deviens aussi plus fort et plus endurant, et ça se mesure.",
            "L'app reprend toutes les séances de ton carnet de sport, compare ta première séance à ta meilleure, et garde les trois exercices où tu as le plus progressé.",
            "Pour chacun, tu vois ton record en grand, ce que tu as gagné depuis le début, et la courbe de tes séances. La liste se met à jour toute seule quand tu avances."],
          n: "Un exercice apparaît à partir de deux séances. Note bien tout ce que tu fais." },
        { t: "Une lettre pour tout ce qui te concerne", img: [["nouveautes/211-lettre.webp", "La lettre, en haut à droite"], ["nouveautes/211-liste.webp", "Tes notifications"]], ou: "La lettre, en haut à droite",
          p: ["Regarde en haut à droite de ton écran. La lettre est là, et le chiffre rouge te dit combien de choses tu n'as pas encore lues.",
            "Quand on t'invite dans un clan ou dans un pacte, tu le vois ici et tu réponds en un geste. Un nouveau dans ton clan, un pacte tenu jusqu'au bout, un pacte craqué, un haut fait que ton coach vient de valider : tout arrive au même endroit.",
            "À côté, il y a l'onglet Nouveautés. C'est là que tu es en ce moment. À chaque grande mise à jour, on t'explique ce qui a changé."] },
        { t: "Recharge l'app d'un geste", img: [["nouveautes/211-recharger.webp", "Tire l'écran vers le bas"]], ou: "Le tableau de bord, tout en haut",
          p: ["Quelque chose ne s'affiche pas, ou tu veux la dernière version ? Va sur le tableau de bord, pose ton doigt sur l'écran et tire vers le bas. La roue descend avec ton doigt. Tu lâches, et l'app se recharge.",
            "S'il y a une mise à jour, elle s'installe à ce moment-là."],
          n: "Le geste marche seulement sur le tableau de bord. Pendant une séance ou un pointage, tu ne risques pas de recharger sans le vouloir." },
        { t: "Plus fluide, plus rapide", img: [["nouveautes/10-fluide.webp", "Le mental et l'énergie, dans Parcours"]], ou: "Partout dans l'app",
          p: ["On a cherché tout ce qui ralentissait l'app, et on l'a retiré. Le cerveau, le feu, les badges de ton échelle : les animations tournent en même temps sans saccader.",
            "Toute l'app est rangée sur ton téléphone, elle ne se retélécharge pas à chaque ouverture. Les petites mises à jour s'installent toutes seules, sans te faire attendre. L'écran de téléchargement ne revient que pour les grandes, comme celle-ci.",
            "Tu restes aussi connecté bien plus longtemps, sans avoir à te reconnecter."],
          n: "C'est valable pour l'app Android comme pour ceux qui passent par leur navigateur." },
        { t: "100 points quand tu fais les deux", img: [["nouveautes/10-repas.webp", "Tous mes repas sont validés"]], ou: "Tableau de bord, puis Calories",
          p: ["Le sport sans la nutrition, tu connais le résultat. Alors le jour où tu enregistres ta séance et où tu valides tous tes repas, tu gagnes 100 points de plus.",
            "Le bouton est tout en bas de ta journée, dans Calories. Tu n'es pas obligé de tout noter : c'est toi qui dis si tu as tenu tes repas. Sois honnête avec toi-même."] },
        { t: "Ton sport et tes repas, à ta façon", img: [["nouveautes/10-jours.webp", "Changer mes jours"], ["nouveautes/10-portion.webp", "Portion ou grammes"]], ou: "Carnet de sport et Calories",
          p: ["Ta semaine a changé ? Dans le carnet de sport, touche « Changer mes jours » et déplace tes séances comme tu veux. Tu peux aussi enregistrer une séance sans rien noter.",
            "Pour tes repas, tu choisis entre portion et grammes sur chaque aliment, et la quantité se convertit toute seule."] },
        { t: "Ton app en français ou en anglais", img: [["nouveautes/10-langue.webp", "Choisir sa langue"]], ou: "Menu, puis Paramètres",
          p: ["Tu peux maintenant utiliser toute l'app en anglais : les menus, les exercices, les aliments. Tu changes de langue quand tu veux, et tes données ne bougent pas."] }
      ] }
  ];
  window.__nouveautesML = { ids: LISTE.map(function (x) { return x.id; }), une: function (id) { return LISTE.filter(function (x) { return x.id === id; })[0]; } };
})();
