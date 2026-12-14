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
`checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `invoice.paid`, `customer.subscription.updated`, `charge.refunded`.
Clés : `sudo bash /opt/carnet-depot/serveur/regler-site.sh` (saisie masquée, mode test d'abord).
