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
      titre: "Version 1.0 of the MUSLIM LIFE app is here!",
      intro: "It shows you how far you have come since your first day, it keeps everything that concerns you in one place, and it is much smoother. Here is what changes for you, one thing at a time.",
      points: [
        { t: "Where you started, where you are now", img: [["nouveautes/en/211-parcours.webp", "Before / after"]], ou: "Dashboard, then Journey",
          p: ["When you see yourself in the mirror every day, you hardly notice anything. Your body changes slowly, week after week, and you end up thinking you are stuck.",
            "So we put your first check-in and your latest one side by side. Your front photo from the start, the one from now, and right below, your starting weight, your weight today and the time it took you.",
            "Only one check-in so far? It becomes your starting point, and the next one will sit next to it."],
          n: "The photos are for the brothers. Sisters see the weight." },
        { t: "Your 3 best performances", img: [["nouveautes/en/211-performances.webp", "Performance", 1]], ou: "Dashboard, then Journey",
          p: ["The scale only tells part of the story. You are also getting stronger and building endurance, and that can be measured.",
            "The app takes every session in your workout log, compares your first session with your best one, and keeps the three exercises where you have improved the most.",
            "For each one, you see your record in large, what you have gained since the start, and the curve of your sessions. The list updates by itself as you move forward."],
          n: "An exercise shows up after two sessions. Log everything you do." },
        { t: "One letter for everything that concerns you", img: [["nouveautes/en/211-lettre.webp", "The letter, at the top right"], ["nouveautes/en/211-liste.webp", "Your notifications"]], ou: "The letter, at the top right",
          p: ["Look at the top right of your screen. The letter is there, and the red number tells you how many things you have not read yet.",
            "When someone invites you to a clan or a pact, you see it here and answer in one tap. Someone new in your clan, a pact kept to the end, a broken pact, an achievement your coach has just approved: it all arrives in the same place.",
            "Next to it is the What's new tab. That is where you are right now. With every major update, we explain what has changed."] },
        { t: "Reload the app with one gesture", img: [["nouveautes/en/211-recharger.webp", "Pull the screen down"]], ou: "The dashboard, at the very top",
          p: ["Something is not showing, or you want the latest version? Go to the dashboard, put your finger on the screen and pull down. The wheel follows your finger. Let go, and the app reloads.",
            "If there is an update, it installs right then."],
          n: "The gesture only works on the dashboard. During a workout or a check-in, you cannot reload by accident." },
        { t: "Smoother, faster", img: [["nouveautes/en/10-fluide.webp", "Mind and energy, in Journey"]], ou: "Everywhere in the app",
          p: ["We looked for everything that was slowing the app down, and removed it. The brain, the fire, the badges on your ladder: the animations run together without stuttering.",
            "The whole app is stored on your phone, so it does not download again every time you open it. Small updates install by themselves, without making you wait. The download screen only comes back for the big ones, like this one.",
            "You also stay signed in much longer, without having to sign in again."],
          n: "This goes for the Android app and for those who use their browser." },
        { t: "100 points when you do both", img: [["nouveautes/en/10-repas.webp", "All my meals are done"]], ou: "Dashboard, then Calories",
          p: ["Training without nutrition: you know how that ends. So on a day when you save your workout and confirm all your meals, you earn 100 extra points.",
            "The button is at the very bottom of your day, in Calories. You do not have to log everything: you are the one who says whether you kept to your meals. Be honest with yourself."] },
        { t: "Your training and your meals, your way", img: [["nouveautes/en/10-jours.webp", "Change my days"], ["nouveautes/en/10-portion.webp", "Serving or grams"]], ou: "Workout log and Calories",
          p: ["Has your week changed? In the workout log, tap “Change my days” and move your workouts as you like. You can also save a workout without logging anything.",
            "For your meals, you choose between serving and grams for each food, and the amount converts by itself."] },
        { t: "Your app in French or in English", img: [["nouveautes/en/10-langue.webp", "Choose your language"]], ou: "Menu, then Settings",
          p: ["You can now use the whole app in English: the menus, the exercises, the foods. You switch languages whenever you want, and your data stays the same."] }
      ] }
  ];
  window.__nouveautesML = { ids: LISTE.map(function (x) { return x.id; }), une: function (id) { return LISTE.filter(function (x) { return x.id === id; })[0]; } };
})();
