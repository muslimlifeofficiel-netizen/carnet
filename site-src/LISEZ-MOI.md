# Sources du site Muslim Life (site test)

`python3 site-src/gen.py` régénère les pages dans `site/` :

- `pages/*.txt` : une page produit ou une page simple. En-tête `clé: valeur` (fichier, titre, couleur du visuel, visuel, titres, promesse, faits, prix, cta, lien, final), puis `---`, puis les rubriques `== FILIGRANE | TITRE`. Dans une rubrique : `### sous-titre`, `> citation`, `**gras**`, `- liste`, et les blocs `@besoins`, `@programme`, `@cartes`, `@etapes`, `@garantie`, `@faq`, `@liste`, `@html` fermés par `@fin`. `@@temoignages` insère le carrousel de témoignages (`blocs/temoignages.html`).
- `blog/*.md` : un article par fichier (`title:`, `cat:`, `---`, puis le texte en markdown simple). L'ordre du blog est dans `ORDRE_BLOG` de `gen.py`.
- Les styles viennent de `site/oussoul.html` (page faite à la main, validée par Sami), couleurs substituées par produit.
- `index.html`, `catalogue.html` et `oussoul.html` sont faits à la main ; `gen.py` ne fait qu'y relier les liens.

Règles de design et de texte : `claude/projet_site_ml.md` § 3 quater (projet ML CORP).
