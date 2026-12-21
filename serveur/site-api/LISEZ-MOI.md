# Back-end du site Muslim Life (14/12/2026)

Service `ml-site` : PocketBase (même version figée que le Carnet), données à part dans `/opt/ml-site`.
Installé une fois par Sami : `ssh -t ubuntu@IP "sudo bash /opt/carnet-depot/serveur/installer-site.sh"`.
Ensuite, chaque changement de `pb_hooks/` ou `pb_migrations/` est appliqué par `carnet-deploie` (toutes les 1 à 5 minutes).

## Modèle (repris de Podia)

| Podia | Ici | Rôle |
|---|---|---|
| Produit (cours, coaching, pack, téléchargement) | `produits` | nom, type, prix en centimes, prix en 3 fois, durée d'accès, produits contenus (packs, Premium) |
| Section, leçon | `sections`, `lecons` | vidéo (Bunny Stream ou YouTube non répertorié), texte, fichiers protégés, leçon d'aperçu |
| Inscription | `acces` | membre × produit, fin d'accès (vide = à vie), source (achat, pack, podia, manuel) |
| Vente | `commandes` | une fois / trois fois, statut, échéances payées, références Stripe |
| Audience | `membres`, `abonnes` | comptes (connexion par code e-mail) ; newsletter |
| Paiement | Stripe Checkout | comme Podia : page de paiement Stripe, prix fixé par le serveur |

## Routes (`/api/ml/…`)

`GET moi`, `POST moi` · `GET formation/{slug}` · `GET lecon/{id}` · `POST progression` · `GET produit/{slug}` · `POST paiement` · `POST stripe` (webhook) · `GET commande/{id}` · `POST newsletter` · `POST desinscription`.

Espace membre v2 (17/12/2026, `espace.pb.js`, `espace_lib.js`, migration `1797000400_espace.js`, inspiré de l'étude de l'espace d'Antoine BM, rien de copié) :
`POST retractation` (deux étapes : `verifier` puis `envoyer`, accusé de réception par mail) · `GET paiements` · `GET recu/{id}` (reçu Stripe) · `POST adresse`, `POST adresse/confirmer` (changement d'adresse par lien, 1 h) · `GET catalogue` (prix, campagne, prix de référence 30 jours) · `GET avis/{slug}` (publiés), `POST avis` (élève inscrit, publié par l'admin) · `GET admin/a-traiter`.
- **Progression automatique** : le lecteur (YouTube par messages `enablejsapi`, Bunny par `player.js`, sans script tiers) envoie la position toutes les 30 s ; reprise à la position gardée ; date `quart` à 25 % (preuve d'usage du contenu) ; leçon faite à 90 %. Durée de la leçon saisie dans l'admin ou apprise du lecteur.
- **Panier** : formations et guides, payés ensemble en une fois (`POST paiement` avec `produits`), commandes liées par `panier`.
- **Campagnes** : remise appliquée par le serveur ; prix barré = prix le plus bas des 30 jours avant la campagne (historique `historique_prix`).
- **Contenu numérique** : case « accès immédiat et renonciation à la rétractation » obligatoire avant paiement, horodatée dans `commandes.renonciation`.
- **Ressources** : collection `ressources` (fichier protégé ou lien) par formation ou leçon. Caddy limite les envois à 2 Mo sur cette collection (210 Mo seulement pour `lecons`).
- **Source des ventes** : `commandes.source` (première source de la visite, sans cookie).
- **Demandes d'avis par mail** (migration `1797000500_avis_mails.js`) : chaque jour à 9 h UTC, un mail par commande payée (formations : `avis_jours` jours après l'achat, 10 par défaut ; coachings : à la fin de l'accès), avec un lien privé `avis.html?t=<jeton>` qui permet de noter sans se connecter. Rien si l'élève a déjà donné son avis. Réglage `avis_demandes` dans le back-office ; `POST /api/ml/admin/avis-demandes` lance tout de suite.
- **Codes promo du site** allumés (`codes_actifs`) : le site remplace Podia.

## Sécurité

- Aucune collection lisible ni modifiable en direct par le public ; tout passe par les routes, qui vérifient l'accès.
- Pas d'inscription libre : un compte naît d'un achat payé (webhook Stripe signé) ou de Sami.
- Connexion sans mot de passe (code à 6 chiffres, 10 minutes), limitée à 3 demandes par 5 minutes et par adresse IP.
- Webhook Stripe : signature vérifiée, plus de 5 minutes = refusé, chaque événement traité une seule fois.
- Le prix vient toujours de la base, jamais de la page. Le Premium n'est jamais vendable en ligne.
- Caddy ne laisse passer que les adresses utiles ; l'admin (`/_/`) et l'API d'admin répondent 404 depuis Internet.
  Admin : `ssh -L 8095:127.0.0.1:8095 ubuntu@IP`, puis `http://localhost:8095/_/`.
- Service systemd durci (utilisateur dédié, système en lecture seule, mémoire plafonnée), secrets dans `/etc/ml-site/env` (root, 600), réglages chiffrés (`PB_ENC`).
- Sauvegarde de la base chaque nuit (7 gardées).

## Stripe (événements à cocher dans le webhook)

URL : `https://test.muslimlifefitness.com/api/ml/stripe`
`checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `invoice.paid`, `invoice.payment_failed` (échéance refusée, ajouté le 17/12), `customer.subscription.updated`, `charge.refunded`.
Clés : `sudo bash /opt/carnet-depot/serveur/regler-site.sh` (saisie masquée, mode test d'abord).

## Back-office (`admin.html`, 14/12/2026)

Entrée (depuis le 18/12/2026) : **https://test.muslimlifefitness.com/admin** (à la bascule : muslimlifefitness.com/admin), avec l'adresse du compte superuser (admin@muslimlifefitness.com) : un code part par mail (son lien mène au back-office), le compte admin se crée tout seul. Fichiers dans `site/admin/` ; session à part de celle du site (`ml_admin_session`) ; aucun lien vers le back-office depuis le site.

| Podia | Back-office | Ce qu'on y fait |
|---|---|---|
| Overview | Vue d'ensemble | contacts, ventes, chiffre d'affaires (mois, 30 jours, total), échéances à venir, visites, CA sur 12 mois, activité récente |
| Products | Produits, Contenu | créer et modifier un produit (prix, 3 fois, durée d'accès, statut, caché, packs) ; sections et leçons (vidéo, texte, fichiers, aperçu gratuit, ordre) |
| Audience | Audience, fiche élève | élèves et abonnés, recherche, export CSV ; fiche : accès (ouvrir, fermer, date de fin), commandes, progression, note, étiquettes |
| Sales | Ventes | toutes les commandes, filtres, encaissé, panier moyen, export CSV |
| Coupons | Codes promo | pourcentage ou montant, produits, dates, limite d'usage ; **interrupteur éteint par défaut** (codes sur Podia jusqu'à la bascule) |
| Affiliates | Affiliés | lien `?ref=code`, commission %, ventes, dû, versé, reste ; versements notés |
| Analytics | Statistiques | visites par jour, pages, sources, téléphone, taux d'achat par page de vente (sans cookie ni IP) |
| Settings | Réglages | mail à chaque vente, codes promo, durée des liens d'affiliés |

Droits : chaque collection du site n'est lisible et modifiable que par un membre `admin` (règles de la base). Caddy laisse passer `/api/collections/<collection>/records` (jamais les collections internes `_…`) ; les fichiers de leçon jusqu'à 200 Mo.

## Ajouts du 17/12/2026 (au niveau de Podia)

- Paiement en 2 à 12 fois : `produits.nb_echeances` (Premium : 6). Le mode interne reste `trois_fois` (« en plusieurs fois »).
- Échéanciers (back-office) : `commandes.echeance_derniere`, `commandes.echeance_en_echec` (posé par `invoice.payment_failed`, mail à l'admin).
- Paniers abandonnés : la page Stripe expire après 1 h ; `checkout.session.expired` marque la commande `annulee` et, si le réglage `panier_relance` est allumé, envoie un mail (un par semaine et par personne, jamais après achat). `commandes.relance_panier`.
- Segments d'audience : réglage `segments` (liste de filtres enregistrés).
- Remboursement depuis le back-office : `POST /api/ml/admin/rembourser/{id}` (paiement en une fois ; le reste depuis Stripe).

## Ajouts du 18/12/2026
- **E-mails** (back-office) : mails groupés envoyés par le site lui-même, par le serveur mail réglé dans PocketBase (OVH), au rythme du réglage `envoi_par_heure` (150 par défaut ; OVH bloque autour de 200 par heure et par compte). Cible : tous les abonnés, élèves d'un produit, sauf un produit, étiquette. Mail de test, arrêt, lien de désinscription en un clic (`desinscription.html`, en-tête `List-Unsubscribe`). Pas de pixel de suivi.
- **Séquence de bienvenue** : réglages `bienvenue_mails`, `bienvenue_active`, `bienvenue_depuis` ; seuls les inscrits après l'allumage la reçoivent ; les contacts importés jamais.
- **Lien de paiement privé** : `produits.cle_privee` (champ caché). Un produit hors vente en ligne (Premium) se paie seulement par `commande.html?produit=…&cle=…`, lien donné par le bouton « Lien privé » de la liste des produits.
- `{site}` dans un mail devient l'adresse du site (utile avant et après la bascule).

## Ajouts du 21/12/2026
- **Carnet de Suivi** (back-office, `/admin#carnet`) : donner l'accès au Carnet à une adresse, voir qui s'est connecté, retirer une adresse jamais utilisée. Route `/api/ml/admin/carnet` → Carnet (`127.0.0.1:8090/api/carnet/acces-admin`), qui revérifie la session admin auprès du site. Aucun secret partagé, route du Carnet refusée depuis Internet. Essai local : la page se lit sur `127.0.0.1:8095`, le Carnet doit tourner sur `8090`.
- **Hauts faits du Carnet** (21/12) : l'élève propose, le coach valide, refuse ou annule dans `/admin#carnet` (actions `hf-liste` et `hf-decider` de la même route). Côté Carnet, `haut_fait.pb.js` réécrit tout ce qu'un élève envoie : il ne peut ni se valider, ni modifier un haut fait déjà traité.
- **Clashs de clans** (21/12) : créer, modifier, supprimer dans `/admin#carnet` (actions `ev-liste`, `ev-enregistrer`, `ev-supprimer` de la même route ; collection `evenements` du Carnet : nom, frères ou sœurs, début, fin incluse, points du clan gagnant). Pas encore affiché dans l'app, vainqueur non calculé, aucun point donné.
