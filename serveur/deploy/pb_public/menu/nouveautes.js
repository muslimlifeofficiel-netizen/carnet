/* Nouveautés (Sami, 25/12/2026) : onglet NOUVEAUTÉS de la lettre (notifs/notifs.js, clé n:), une page par mise à jour.
   Aucun bandeau (Sami : « c'est pas une bonne idée ») ; la mise à jour se fait seule à l'ouverture (precharge.js).
   À chaque version qui apporte quelque chose : ajouter une entrée EN HAUT de LISTE (id = date, v = numéro du pied de page),
   textes finalisés par Sami. Une simple correction n'annonce rien. Ne jamais retirer une entrée ni changer son id.
   Même texte pour tous ; dire « pour les frères » quand c'est le cas. */
(function () {
  var LISTE = [
    { id: "2026-12-25", v: "0.211", points: [
      ["Ton parcours.", "Ta photo (pour les frères) et ton poids du début, à côté de ceux de maintenant. Et tes 3 meilleures performances."],
      ["Tes notifications.", "Touche la lettre en haut à droite : tes invitations, tes pactes et tes hauts faits sont là."],
      ["Recharger l'app.", "Sur le tableau de bord, tire l'écran vers le bas."]
    ] }
  ];
  window.__nouveautesML = { ids: LISTE.map(function (x) { return x.id; }), une: function (id) { return LISTE.filter(function (x) { return x.id === id; })[0]; } };
})();
