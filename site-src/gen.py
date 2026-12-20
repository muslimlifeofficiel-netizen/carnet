#!/usr/bin/env python3
"""Générateur des pages du site Muslim Life (site test).

Les pages produits et les pages simples sont écrites dans site-src/pages/*.txt
(format décrit dans site-src/LISEZ-MOI.md), les articles du blog dans
site-src/blog/*.md. Le script produit les fichiers HTML dans site/.
L'en-tête (styles) vient de site/oussoul.html, page validée par Sami,
avec les couleurs de chaque produit substituées.
"""
import html, json, os, re, sys

# Adresse du site. Le jour de la bascule, une seule ligne change ici (puis python3 site-src/gen.py).
BASE = 'https://test.muslimlifefitness.com'


ICI = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(ICI, '..', 'site')


def hex2rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def rgb2hex(t):
    return '#%02X%02X%02X' % tuple(max(0, min(255, round(v))) for v in t)


def mix(a, b, t):
    a, b = hex2rgb(a), hex2rgb(b)
    return rgb2hex(tuple(a[i] + (b[i] - a[i]) * t for i in range(3)))


def lire(chemin):
    with open(chemin, encoding='utf-8') as f:
        return f.read()


OUSS = lire(os.path.join(SITE, 'oussoul.html'))
TETE = OUSS[:OUSS.index('</head>')]
# la description et l'aperçu de partage d'OUSSOUL ne doivent pas passer aux autres pages (meta_partage les refait)
TETE = re.sub(r'<meta (?:name="description"|property="og:[^"]+"|name="twitter:card")[^>]*>\n?', '', TETE)
CORPS_DEBUT = OUSS[OUSS.index('<body>'):OUSS.index('<section class="halo-ouss">')]
PIED = OUSS[OUSS.index('<section class="halo-sombre"'):]


def halo_blog(rgbs):
    """Halo du haut de page : toujours trois couleurs (3 du logo, ou 3 variantes d'une même couleur).
    Chaque entrée : "r,g,b" ou "r,g,b,alpha"."""
    if len(rgbs) == 1:
        rgbs = CAT_VARIANTES.get(rgbs[0], rgbs * 3)
    pos = ['18% 20%', '50% 10%', '82% 20%']
    g = []
    for p, c in zip(pos, rgbs):
        parts = c.split(',')
        rgb, al = ','.join(parts[:3]), (parts[3] if len(parts) > 3 else '.24')
        g.append('radial-gradient(38%% 56%% at %s,rgba(%s,%s),rgba(%s,0) 70%%)' % (p, rgb, al, rgb))
    return '<style>.halo-ouss::before{background:%s !important}</style>\n' % ','.join(g)


CAT_VARIANTES = {
    '16,140,90': ['16,140,90', '40,165,110', '96,190,140'],     # Santé : vert, vert foncé, vert clair
    '22,109,215': ['22,109,215', '55,135,230', '110,170,240'],  # Sport : bleu, bleu nuit, bleu ciel
    '217,34,38': ['217,34,38', '232,70,66', '240,110,100'],    # Nutrition : rouge, bordeaux, rouge corail
}


def tete(meta):
    c2 = meta['couleur']            # couleur exacte du visuel
    c1 = meta.get('fonce') or mix(c2, '#000000', .28)
    txt = meta.get('texte') or c2   # couleur des textes d'accent (lisible sur blanc)
    c0 = mix(c1, '#000000', .3)
    h2 = meta.get('halo2') or mix(c2, '#FFFFFF', .35)
    r2 = '%d,%d,%d' % hex2rgb(c2)
    rh = '%d,%d,%d' % hex2rgb(h2)
    t = TETE.replace('<title>OUSSOUL : Muslim Life</title>', '<title>%s</title>' % html.escape(meta['titre']))
    t = t.replace('.p-ouss{--c1:#355412;--c2:#487018;--g:72,112,24}', '.p-ouss{--c1:%s;--c2:%s;--g:%s}' % (c1, c2, r2))
    rep = {
        '#487018': txt, '#355412': c1, '#26400C': c0, '72,112,24': r2,
        '110,72,50': rh, '90,64,56': rh, '#1E2E0A': mix(txt, '#000000', .55),
        '#DCE6CF': mix(c2, '#FFFFFF', .8), '#CFDDBC': mix(c2, '#FFFFFF', .7),
        '#D5E2C4': mix(c2, '#FFFFFF', .75), '#E6F0DA': mix(c2, '#FFFFFF', .85),
        '#CFE3B8': mix(c2, '#FFFFFF', .7),
    }
    for a, b in rep.items():
        t = t.replace(a, b)
    if len(meta.get('titre_1', '') + meta.get('titre_2', '')) > 9:
        t += '<style>.titre-ouss{font-size:clamp(46px,6.2vw,92px)}@media (max-width:640px){.titre-ouss{font-size:clamp(40px,12.5vw,70px)}}</style>\n'
    if meta.get('texte_bouton_noir'):
        t += '<style>.p-ouss .btn-produit:hover,.p-ouss:hover .btn-produit{color:#111111 !important}</style>\n'
    t += '<style>.sans-visuel{grid-template-columns:minmax(0,1fr) !important;max-width:900px !important;text-align:center}.sans-visuel .faits,.sans-visuel .achat{justify-content:center}.sans-visuel .promesse,.sans-visuel .promesse-2{margin-left:auto;margin-right:auto}</style>\n'
    t += '<style>.cartes2{grid-template-columns:repeat(2,minmax(0,1fr)) !important;margin-top:24px}@media (max-width:640px){.cartes2{grid-template-columns:minmax(0,1fr) !important}}</style>\n'
    t += '<style>.hero-centre{grid-template-columns:minmax(0,1fr) !important;max-width:920px !important;text-align:center;gap:24px !important;padding-top:110px !important}.hero-centre .visuel-ouss{order:0 !important;max-width:360px !important;margin:0 auto}.hero-centre .faits,.hero-centre .achat,.hero-centre .garantie-mini{justify-content:center}.hero-centre .promesse,.hero-centre .promesse-2{margin-left:auto;margin-right:auto}@media (max-width:640px){.hero-centre{padding-top:72px !important}.hero-centre .visuel-ouss{max-width:min(400px,88vw) !important}}</style>\n'
    if meta.get('halos'):
        t += halo_blog([x.strip() for x in meta['halos'].split('|')])
    return t + '</head>\n'


def inline(s):
    s = html.escape(s, quote=False)
    s = re.sub(r'\[([^\]]+)\]\(([^)\s]+(?:\([^)]*\))?[^)\s]*)\)', lambda m: '<a href="%s" class="lien-texte">%s</a>' % (m.group(2).replace('&amp;', '&'), m.group(1)), s)
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])', r'<em>\1</em>', s)
    return s


def bloc_texte(lignes):
    """Convertit des lignes simples en HTML (###, >, -, **, texte)."""
    out, liste = [], []

    def ferme():
        if liste:
            out.append('<ul class="liste">' + ''.join('<li>%s</li>' % inline(x) for x in liste) + '</ul>')
            liste.clear()
    for l in lignes:
        l = l.rstrip()
        if not l.strip():
            ferme(); continue
        if l.startswith('- '):
            liste.append(l[2:]); continue
        ferme()
        if l.startswith('### '):
            out.append('<h3>%s</h3>' % inline(l[4:]))
        elif l.startswith('> '):
            out.append('<blockquote class="citation-ouss">%s</blockquote>' % inline(l[2:]))
        else:
            out.append('<p>%s</p>' % inline(l))
    ferme()
    return out


def page_produit(src):
    meta_txt, corps = src.split('\n---\n', 1)
    meta = {}
    for l in meta_txt.splitlines():
        if ':' in l:
            k, v = l.split(':', 1)
            meta[k.strip()] = v.strip()
    h = [tete(meta), CORPS_DEBUT]
    faits = ''.join('<li>%s</li>' % f for f in meta.get('faits', '').split('|') if f)
    prix = ''
    if meta.get('prix'):
        detail = '<span class="prix-detail">%s</span>' % meta['prix_detail'] if meta.get('prix_detail') else ''
        prix = '<span class="prix">%s%s</span>' % (meta['prix'], detail)
    h.append('''<section class="halo-ouss">
<div class="hero-ouss%(sv)s">
%(vis)s
<div class="hero-texte">
<p class="sur-titre">%(sur)s</p>
<h1 class="titre-ouss">%(t1)s<span>%(t2)s</span>%(tm)s</h1>
<p class="promesse">%(prom)s</p>
%(prom2)s
<ul class="faits">%(faits)s</ul>
%(achat)s
%(gar)s
</div>
</div>
</section>
''' % dict(sv=('' if meta.get('visuel') else ' sans-visuel') + (' hero-centre' if meta.get('hero') == 'centre' else ''),
           vis=('<div class="visuel-ouss"><img src="%s" alt="%s"></div>' % (meta['visuel'], html.escape(meta.get('alt', '')))) if meta.get('visuel') else '', sur=meta.get('sur_titre', ''),
           t1=meta.get('titre_1', ''), t2=meta.get('titre_2', ''), tm=meta.get('tm', ''),
           prom=inline(meta.get('promesse', '')),
           prom2=('<p class="promesse-2">%s</p>' % inline(meta['promesse_2'])) if meta.get('promesse_2') else '',
           faits=faits,
           achat=('<div class="achat p-ouss">%s<a href="%s" class="btn-produit" style="color: #FFFFFF; padding: 17px 34px; font-weight: 700; text-decoration: none; border-radius: 10px">%s</a></div>' % (prix, meta.get('lien', '#'), meta['cta'])) if meta.get('cta') else '',
           gar=('<p class="garantie-mini">%s</p>' % meta['garantie']) if meta.get('garantie') else ''))
    # rubriques
    fond = ['#FFFFFF', '#F7F7F7']
    n = 0
    for rub in re.split(r'\n(?===|@@)', '\n' + corps.strip()):
        rub = rub.strip()
        if not rub:
            continue
        if rub.startswith('@@'):
            h.append(lire(os.path.join(ICI, 'blocs', rub[2:].split()[0] + '.html')))
            continue
        tete_r, *reste = rub.split('\n')
        morceaux = [x.strip() for x in tete_r.lstrip('=').split('|')]
        fil, titre = morceaux[0], morceaux[1]
        ancre = (' id="%s"' % morceaux[2]) if len(morceaux) > 2 and morceaux[2] else ''
        lignes = reste
        n += 1
        large = any(l.startswith('@programme') for l in lignes)
        h.append('<section class="bloc-ouss"%s style="background: %s">\n<div class="%s">' % (ancre, fond[(n + 1) % 2], 'large' if large else 'colonne'))
        h.append('<div class="entete-rubrique"><span class="filigrane fil-ouss" aria-hidden="true">%s</span><span class="numero n-ouss">%02d —</span><h2 class="h2-ouss">%s</h2></div>' % (fil, n, titre))
        h.extend(rendu_lignes(lignes))
        h.append('</div>\n</section>')
    if meta.get('final') and meta.get('cta'):
        ft, fs = (meta['final'].split('|') + [''])[:2]
        h.append('''<section class="final-ouss">
<div style="max-width: 860px; margin: 0 auto; padding: 80px 32px; text-align: center">
<h2 class="titre-final">%s</h2>
<p style="margin: 16px auto 0; max-width: 600px; font-size: 18px; line-height: 1.6; color: rgba(255,255,255,.82)">%s</p>
<div class="achat achat-final p-ouss"><a href="%s" class="btn-final">%s</a></div>
</div>
</section>''' % (ft, inline(fs), meta.get('lien', '#'), meta.get('cta', 'Acheter maintenant')))
    h.append(PIED)
    return meta['fichier'], '\n'.join(h)


def rendu_lignes(lignes):
    """Rend le contenu d'une rubrique : texte, @besoins, @programme, @etapes, @garantie, @faq, @liste2."""
    out, tampon, mode, acc = [], [], None, []

    def vide():
        if tampon:
            out.append('<div class="texte">' + '\n'.join(bloc_texte(tampon)) + '</div>')
            tampon.clear()
    for l in lignes + ['']:
        if l.startswith('@fin'):
            out.append(rendu_special(mode, acc)); mode, acc = None, []
            continue
        if l.startswith('@') and mode is None:
            vide(); mode = l[1:].strip(); acc = []
            continue
        if mode:
            acc.append(l)
        else:
            tampon.append(l)
    vide()
    return out


def rendu_special(mode, acc):
    acc = [a for a in acc if a.strip()]
    if mode == 'besoins':
        return '<div class="besoins">' + ''.join('<div class="besoin"><span>%d</span>%s</div>' % (i + 1, inline(a)) for i, a in enumerate(acc)) + '</div>'
    if mode == 'etapes':
        return '<div class="etapes">' + ''.join('<div class="etape"><span>%d</span><p>%s</p></div>' % (i + 1, inline(a)) for i, a in enumerate(acc)) + '</div>'
    if mode == 'cartes':
        cartes = []
        for a in acc:
            t, d = a.split('|', 1)
            cartes.append('<div class="partie"><h3 style="font-size:26px">%s</h3><p style="margin:0;font-size:15px;line-height:1.55;color:#333">%s</p></div>' % (inline(t), inline(d)))
        return '<div class="parties cartes2">' + ''.join(cartes) + '</div>'
    if mode == 'programme':
        parts = []
        for a in acc:
            num, titre, items = a.split('|', 2)
            parts.append('<div class="partie"><p class="p-num">%s</p><h3>%s</h3><ul>%s</ul></div>' % (num, inline(titre), ''.join('<li>%s</li>' % inline(i) for i in items.split(';') if i)))
        return '<div class="parties">' + ''.join(parts) + '</div>'
    if mode == 'garantie':
        corps = ''.join('<p%s>%s</p>' % (' class="condition"' if a.startswith('!') else '', inline(a.lstrip('!'))) for a in acc)
        return '<div class="carte-garantie"><svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" class="ico-garantie" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"></path><path d="M9 12l2 2 4-4"></path></svg><div>' + corps + '</div></div>'
    if mode == 'faq':
        qs, cur = [], None
        for a in acc:
            if a.startswith('? '):
                cur = [a[2:], []]; qs.append(cur)
            else:
                cur[1].append(a)
        return '<div class="faq">' + ''.join('<details><summary>%s</summary><div>%s</div></details>' % (inline(q), ''.join('<p>%s</p>' % inline(r) for r in rs)) for q, rs in qs) + '</div>'
    if mode == 'liste':
        return '<div class="texte"><ul class="liste">' + ''.join('<li>%s</li>' % inline(a.lstrip('- ')) for a in acc) + '</ul></div>'
    if mode == 'html':
        return '\n'.join(acc)
    raise ValueError(mode)


def main():
    pages = os.path.join(ICI, 'pages')
    for nom in sorted(os.listdir(pages)):
        if nom.endswith('.txt'):
            fichier, contenu = page_produit(lire(os.path.join(pages, nom)))
            with open(os.path.join(SITE, fichier), 'w', encoding='utf-8') as f:
                f.write(contenu)
            print('écrit', fichier)
    themes()


# Couleurs de chaque produit, reprises par l'espace membre (Sami, 17/12 : « la DA de l'espace membre
# doit être la même que le produit »). OUSSOUL est fait à la main : ses couleurs sont celles de oussoul.html.
PRODUITS_THEMES = {'oussoul', 'mundabit', 'oukhty', 'coaching-pro', 'coaching-premium', 'phone-coaching'}


def themes():
    out = {'oussoul': {'couleur': '#487018', 'fonce': '#355412', 'halo2': '#6E4832', 'visuel': 'img/oussoul.webp',
                       'halos': ['72,112,24,.3', '110,72,50,.24', '128,170,60,.24']}}
    pages = os.path.join(ICI, 'pages')
    for nom in sorted(os.listdir(pages)):
        slug = nom[:-4]
        if not nom.endswith('.txt') or slug not in PRODUITS_THEMES:
            continue
        meta = {}
        for l in lire(os.path.join(pages, nom)).split('\n---\n', 1)[0].splitlines():
            if ':' in l:
                k, v = l.split(':', 1)
                meta[k.strip()] = v.strip()
        hs = [x.strip() for x in meta.get('halos', '').split('|') if x.strip()]
        if len(hs) == 1:
            hs = CAT_VARIANTES.get(hs[0], hs * 3)
        hs = [h if len(h.split(',')) > 3 else h + ',.24' for h in hs]
        t = {k: meta[k] for k in ('couleur', 'fonce', 'halo2', 'texte') if meta.get(k)}
        t['halos'] = hs
        if meta.get('visuel', '').startswith('img/'):
            t['visuel'] = meta['visuel']
        out[slug] = t
    with open(os.path.join(SITE, 'themes.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print('écrit themes.json')


if __name__ == '__main__':
    main()


# ---------------------------------------------------------------- blog
BLOG_META = {'couleur': '#111111', 'fonce': '#000000', 'texte': '#111111', 'halo2': '#C9A24A'}
CATS_BLOG = {'Santé': '16,140,90', 'Sport': '22,109,215', 'Nutrition': '217,34,38'}


V_JS = "{'Santé':['16,140,90','40,165,110','96,190,140'],'Sport':['22,109,215','55,135,230','110,170,240'],'Nutrition':['217,34,38','232,70,66','240,110,100']}"
ORDRE_BLOG = ['citron-eau-chaude', 'le-regard-des-autres', 'perdre-du-gras', 'le-muscle-n-est-pas-une-parure',
              'pourquoi-les-gens-abandonnent', 'bienfaits-du-sport', 'manger-bio', 'importance-de-la-sante-en-islam',
              'le-meilleur-exercice-en-musculation', 'le-cafe']


def md_article(corps):
    out, para, liste = [], [], []

    def ferme_para():
        if para:
            out.append('<p>%s</p>' % '<br>'.join(inline(x) for x in para)); para.clear()

    def ferme_liste():
        if liste:
            out.append('<ul class="liste">' + ''.join('<li>%s</li>' % inline(x) for x in liste) + '</ul>'); liste.clear()
    for l in corps.splitlines():
        if not l.strip():
            ferme_para(); ferme_liste(); continue
        if l.startswith('## '):
            ferme_para(); ferme_liste(); out.append('<h2 class="h2-art">%s</h2>' % inline(l[3:])); continue
        if l.startswith('### '):
            ferme_para(); ferme_liste(); out.append('<h3>%s</h3>' % inline(l[4:])); continue
        if l.startswith('> '):
            ferme_para(); ferme_liste()
            q = l[2:]
            arabe = re.search(r'[؀-ۿ]', q)
            out.append('<blockquote class="citation-ouss"%s>%s</blockquote>' % (' lang="ar" dir="rtl" style="font-size:26px"' if arabe else '', inline(q)))
            continue
        if l.startswith('- '):
            ferme_para(); liste.append(l[2:]); continue
        if l.startswith('— '):
            ferme_para(); ferme_liste(); out.append('<p class="source">%s</p>' % inline(l[2:].replace(' — ', ' · '))); continue
        ferme_liste(); para.append(l)
    ferme_para(); ferme_liste()
    return '\n'.join(out)


def lire_article(nom):
    src = lire(os.path.join(ICI, 'blog', nom + '.md'))
    entete, corps = src.split('\n---\n', 1)
    meta = dict(l.split(':', 1) for l in entete.splitlines() if ':' in l)
    meta = {k.strip(): v.strip() for k, v in meta.items()}
    texte = re.sub(r'<[^>]+>', '', md_article(corps))
    intro = next((p for p in corps.split('\n\n') if p.strip() and not p.startswith('#')), '')
    intro = re.sub(r'\*\*|\*', '', intro).strip()
    return meta, corps, intro


CSS_BLOG = '''<style>
.article{max-width:740px;margin:0 auto;padding:56px 32px 88px}
.article p{margin:0 0 14px;font-size:18px;line-height:1.7;color:#2A2A2A}
.article h3{margin:30px 0 12px;font-size:21px;line-height:1.3;color:#111}
.h2-art{margin:46px 0 16px;font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:40px;line-height:1.05;color:#111}
.article .source{font-size:14px;line-height:1.55;color:#666;margin:0 0 10px}
.article .liste li{font-size:18px}
.retour{display:inline-block;margin-bottom:18px;font-weight:700;font-size:14px;color:#111;text-decoration:none}
.retour:hover{color:#C9A24A}
.categorie{display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#111}
.categorie::before{content:"";width:9px;height:9px;border-radius:50%;background:rgb(var(--cat,201,162,74))}
.titre-art{margin:16px 0 0;font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:clamp(40px,6vw,72px);line-height:1}
.image-art{display:block;width:100%;max-width:380px;margin:28px auto 0;mix-blend-mode:multiply}
.liste-articles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px}
@media (max-width:980px){.liste-articles{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:640px){.liste-articles{grid-template-columns:minmax(0,1fr)}.article{padding-left:20px !important;padding-right:20px !important}}
.carte-art{display:flex;flex-direction:column;gap:10px;padding:0 0 26px;border-radius:18px;background:#FFF;text-decoration:none;color:#111;box-shadow:0 8px 24px rgba(0,0,0,.05);overflow:hidden;transition:transform .35s ease,box-shadow .35s ease}
.carte-art:hover{transform:translateY(-6px);box-shadow:0 0 46px rgba(var(--cat),.22),0 24px 50px rgba(0,0,0,.06);opacity:1}
.carte-art .vignette{display:block;width:100%;aspect-ratio:1/1;object-fit:cover;background:#FFF;mix-blend-mode:multiply;transition:transform .6s ease}
.carte-art:hover .vignette{transform:scale(1.04)}
.carte-art .categorie,.carte-art h3,.carte-art p,.carte-art .lire{margin-left:24px;margin-right:24px}
.carte-art h3{margin-top:0;margin-bottom:0;font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:28px;line-height:1.05}
.carte-art p{margin-top:0;margin-bottom:0;color:#555;font-size:15px;line-height:1.55}
.carte-art .lire{margin-top:auto;font-weight:700;color:#111}
.carte-art .lire span{color:#C9A24A}
.filtres{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin:28px 0 0}
.filtres button{display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:999px;border:1px solid #E2E2E2;background:#FFF;font:600 14px Inter,sans-serif;color:#111;cursor:pointer;transition:background .35s,color .35s,border-color .35s,box-shadow .35s}
.filtres button[data-c]{color:rgb(var(--cat));border-color:rgba(var(--cat),.35)}
.filtres button[data-c]:hover{border-color:rgb(var(--cat));box-shadow:0 0 18px rgba(var(--cat),.3)}
.filtres button[data-c].actif{background:rgb(var(--cat));color:#FFF;border-color:rgb(var(--cat));box-shadow:0 6px 20px rgba(var(--cat),.35)}
.filtres button[data-c].actif::before{background:#FFF}
.filtres button[data-c]::before{content:"";width:8px;height:8px;border-radius:50%;background:rgb(var(--cat))}
.filtres button:not([data-c]):hover{border-color:#EBD49A;box-shadow:0 0 18px rgba(201,162,74,.3)}
.titre-blog{white-space:nowrap}@media (max-width:640px){.titre-blog{font-size:22vw !important}}
.filtres button.actif{background:#111;color:#FFF;border-color:#111}
</style>
'''


def tete_blog(titre, halo):
    return tete(dict(BLOG_META, titre=titre)).replace('</head>\n', CSS_BLOG + halo + '</head>\n')


def blog():
    cartes = []
    for nom in ORDRE_BLOG:
        meta, corps, intro = lire_article(nom)
        fichier = 'blog-%s.html' % nom
        c = meta.get('cat', '')
        rgb = CATS_BLOG.get(c, '201,162,74')
        cat = ('<span class="categorie" style="--cat:%s">%s</span>' % (rgb, c)) if c else ''
        img = meta.get('img', '')
        visuel = ('<img class="image-art" src="%s" alt="%s">' % (img, html.escape(meta['title']))) if img else ''
        page = [tete_blog(meta['title'] + ' : Muslim Life', halo_blog([rgb])), CORPS_DEBUT,
                '<section class="halo-ouss"><div class="article" style="padding-bottom:0;padding-top:clamp(100px,13vw,160px)"><a class="retour" href="blog.html">← Le blog</a><br>%s<h1 class="titre-art">%s</h1>%s</div></section>' % (cat, html.escape(meta['title']), visuel),
                '<article class="article">%s</article>' % md_article(corps),
                '''<section class="final-ouss"><div style="max-width: 860px; margin: 0 auto; padding: 64px 32px; text-align: center"><h2 class="titre-final">PASSE DE LA LECTURE À L'ACTION</h2><p style="margin: 14px auto 0; max-width: 600px; font-size: 18px; line-height: 1.6; color: rgba(255,255,255,.85)">Voyons ensemble comment atteindre ton objectif, en accord avec ta foi.</p><div class="achat achat-final"><a href="appel-bilan.html" class="btn-final">Réserver un Appel Bilan</a></div></div></section>''',
                PIED]
        with open(os.path.join(SITE, fichier), 'w', encoding='utf-8') as f:
            f.write('\n'.join(page))
        court = intro if len(intro) < 150 else intro[:145].rsplit(' ', 1)[0] + '…'
        vign = ('<img class="vignette" src="%s" alt="" loading="lazy">' % img) if img else ''
        cartes.append('<a class="carte-art" data-cat="%s" style="--cat:%s" href="%s">%s%s<h3>%s</h3><p>%s</p><span class="lire">Lire <span>→</span></span></a>' % (c, rgb, fichier, vign, cat, html.escape(meta['title']), html.escape(court)))
        print('écrit', fichier)
    filtres = '<div class="filtres"><button class="actif" data-f="">Tout</button>' + ''.join('<button data-f="%s" data-c style="--cat:%s">%s</button>' % (k, v, k) for k, v in CATS_BLOG.items()) + '</div>'
    script = """<script>(function(){
var V=%s,T=['16,140,90','22,109,215','217,34,38'];
function grad(c,a){return 'radial-gradient(closest-side,rgba('+c+','+a+'),rgba('+c+','+(a*.45).toFixed(3)+') 55%%,rgba('+c+',0))'}
function teinte(cs){if(window.mlHaloTeinte)return window.mlHaloTeinte(cs);var h=document.querySelector('.ml-halo');if(!h)return;
h.style.background='linear-gradient(90deg,rgba('+cs[0]+',.11),rgba('+cs[1]+',.11) 50%%,rgba('+cs[2]+',.11))';
[].slice.call(h.querySelectorAll('.ml-blob:not(.part)')).forEach(function(b,i){var n=b.cloneNode(false);n.style.background=grad(cs[i%%3],.31);
h.appendChild(n);b.classList.add('part');var a=b.animate([{opacity:getComputedStyle(b).opacity},{opacity:0}],{duration:1400,easing:'ease',fill:'forwards'});a.onfinish=function(){b.remove()}})}
document.querySelectorAll('.filtres button').forEach(function(b){b.addEventListener('click',function(){
document.querySelectorAll('.filtres button').forEach(function(x){x.classList.toggle('actif',x===b)});
var f=b.getAttribute('data-f');document.querySelectorAll('.carte-art').forEach(function(c){c.style.display=(!f||c.getAttribute('data-cat')===f)?'':'none'});
teinte(f?V[f]:T)})})})();</script>""" % V_JS
    index = [tete_blog('Le blog : Muslim Life', halo_blog(list(CATS_BLOG.values()))), CORPS_DEBUT,
             '<section class="halo-ouss" style="text-align:center"><div style="max-width:860px;margin:0 auto;padding:clamp(100px,13vw,160px) 32px 40px"><h1 class="titre-ouss titre-blog" style="font-size:clamp(64px,12vw,150px)"><span>LE BLOG</span></h1><p class="promesse" style="margin-left:auto;margin-right:auto">Des articles de fond, clairs et sourcés, pour comprendre ta santé, ton entraînement et ton alimentation.</p>%s</div></section>' % filtres,
             '<section class="bloc-ouss" style="background:#F7F7F7"><div class="large"><div class="liste-articles">%s</div></div></section>' % ''.join(cartes),
             script, PIED]
    with open(os.path.join(SITE, 'blog.html'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(index))
    print('écrit blog.html')
    # Flux RSS du blog (Podia : « RSS Feed ») : lecteurs de flux, agrégateurs.
    items = []
    for nom in ORDRE_BLOG:
        meta, corps, intro = lire_article(nom)
        texte = re.sub(r'<[^>]+>', '', intro or '').strip()
        items.append('<item><title>%s</title><link>%s/blog-%s.html</link><guid>%s/blog-%s.html</guid>%s<description>%s</description></item>' % (
            html.escape(meta['title']), BASE, nom, BASE, nom, ('<category>%s</category>' % html.escape(meta['cat'])) if meta.get('cat') else '', html.escape(texte[:400])))
    rss = ('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Le blog Muslim Life</title><link>%s/blog.html</link>'
           '<description>Santé, sport et nutrition pour les musulmans pratiquants.</description><language>fr</language>%s</channel></rss>\n') % (BASE, ''.join(items))
    with open(os.path.join(SITE, 'blog.xml'), 'w', encoding='utf-8') as f:
        f.write(rss)
    print('écrit blog.xml (%d articles)' % len(items))


if __name__ == '__main__':
    blog()


# ---------------------------------------------------------------- liens
PIED_LIENS = ('<span style="display: flex; flex-wrap: wrap; gap: 18px">'
              '<a href="qui-suis-je.html" style="text-decoration: none">Qui suis-je ?</a>'
              '<a href="newsletter.html" style="text-decoration: none">Newsletter</a>'
              '<a href="affiliation.html" style="text-decoration: none">Affiliation</a>'
              '<a href="cgv.html" style="text-decoration: none">CGV</a></span>')
# Pied allégé le 20/12/2026 (Sami) : remboursement, confidentialité, mentions légales et rétractation
# sont dans la page CGV ; les anciennes adresses renvoient vers leur rubrique (pages ci-dessous).
ANCIENNES_PAGES = {'remboursement.html': 'cgv.html#remboursement', 'confidentialite.html': 'cgv.html#confidentialite',
                   'mentions-legales.html': 'cgv.html#mentions-legales'}
CARTES = {'premium.webp': 'appel-bilan.html', 'pro.webp': 'coaching-pro.html', 'oussoul.webp': 'oussoul.html',
          'mundabit2.webp': 'mundabit.html', 'oukhty.webp': 'oukhty.html'}


DESC_FIXES = {
    'index.html': "Le fitness sans fitnah. La santé, le sport et la nutrition pour les musulmans pratiquants francophones.",
    'catalogue.html': "Tout mon savoir-faire et mon expertise pour t'aider à prendre soin de ton corps, de ton mental et de ta santé.",
}


def meta_partage(nom, s):
    """Description et aperçu de partage (Google, WhatsApp, réseaux), tirés du texte déjà sur la page."""
    if 'name="description"' in s:
        return s
    d = DESC_FIXES.get(nom)
    if not d:
        m = re.search(r'<p class="promesse"[^>]*>(.*?)</p>', s, re.S) or re.search(r'<article class="article">.*?<p>(.*?)</p>', s, re.S)
        d = re.sub(r'<[^>]+>', '', m.group(1)) if m else ''
        d = html.unescape(re.sub(r'\s+', ' ', d)).strip()
    if len(d) > 158:
        d = d[:155].rsplit(' ', 1)[0] + '…'
    t = re.search(r'<title>(.*?)</title>', s, re.S)
    t = html.unescape(t.group(1)) if t else 'Muslim Life'
    im = re.search(r'<img[^>]+class="(?:image-art|vignette)"[^>]+src="([^"]+)"', s) or re.search(r'class="visuel-ouss"[^>]*>\s*<img[^>]+src="([^"]+)"', s)
    img = im.group(1) if im else 'img/logo-ml-noir.png?v=2'
    if not img.startswith('http'):
        img = BASE + '/' + img
    e = lambda x: html.escape(x, quote=True)
    tags = ('<meta name="description" content="%s">\n<meta property="og:type" content="website">\n<meta property="og:site_name" content="Muslim Life">\n'
            '<meta property="og:title" content="%s">\n<meta property="og:description" content="%s">\n<meta property="og:image" content="%s">\n'
            '<meta name="twitter:card" content="summary_large_image">\n') % (e(d), e(t), e(d), e(img))
    return s.replace('</title>', '</title>\n' + tags.rstrip('\n'), 1)


ACHAT = {'oussoul.html': 'oussoul', 'mundabit.html': 'mundabit', 'oukhty.html': 'oukhty',
         'coaching-pro.html': 'coaching-pro', 'phone-coaching.html': 'phone-coaching',
         'coaching-premium.html': 'coaching-premium'}  # page cachée : Sami seul en a le lien (18/12)
PAGES_MEMBRE = {'connexion.html', 'espace.html', 'formation.html', 'merci.html', 'avis.html', 'commande.html', 'attestation.html', 'desinscription.html'}
PAGES_A_PART = {'admin.html', 'mlcorp.html'}  # déplacées dans site/admin/ le 18/12/2026  # back-office : ni menu du site, ni ml.js, ni aperçu de partage


def relier():
    for nom in os.listdir(SITE):
        if not nom.endswith('.html') or nom in PAGES_A_PART:
            continue
        p = os.path.join(SITE, nom)
        s = lire(p)
        s = meta_partage(nom, s)
        # Adresse officielle de la page, pour Google (évite les doublons avec ?ref=, ?utm=…).
        if nom not in PAGES_MEMBRE and 'rel="canonical"' not in s:
            url = BASE + '/' + ('' if nom == 'index.html' else nom)
            s = s.replace('</title>', '</title>\n\n<meta property="og:url" content="%s">' % (url, url), 1)
        if (nom == 'blog.html' or nom.startswith('blog-')) and 'application/rss+xml' not in s:
            s = s.replace('</title>', '</title>\n<link rel="alternate" type="application/rss+xml" title="Le blog Muslim Life" href="blog.xml">', 1)
        s = s.replace('<a href="#" style="text-decoration: none">Blog</a>', '<a href="blog.html" style="text-decoration: none">Blog</a>')
        s = s.replace('<a href="#" class="vert-degrade"', '<a href="guide-de-la-sante.html" class="vert-degrade"')
        s = re.sub(r'<span style="display: flex; flex-wrap: wrap; gap: 18px">.*?</span>(?=\s*</div>\s*</footer>)', PIED_LIENS, s, flags=re.S)
        s = s.replace('<a href="#" class="lien-or"', '<a href="qui-suis-je.html" class="lien-or"')
        s = s.replace('<a href="#" class="carte c-vert"', '<a href="blog.html" class="carte c-vert"')
        s = s.replace('<a href="#" class="carte c-rouge"', '<a href="https://www.youtube.com/channel/UCESsrWLmfUaQ_TT_M8N4xkw" class="carte c-rouge"')
        s = s.replace('<a href="#" class="btn-guide"', '<a href="guide-de-la-sante.html" class="btn-guide"')
        # cartes produits : le premier bouton après le visuel
        def carte(m):
            bloc = m.group(0)
            for img, cible in CARTES.items():
                if 'img/' + img in bloc:
                    bloc = re.sub(r'<a href="[^"]*" class="btn-produit"', '<a href="%s" class="btn-produit"' % cible, bloc, count=1)
                    if img in ('mundabit2.webp', 'oussoul.webp', 'oukhty.webp'):
                        bloc = bloc.replace('>Voir le coaching</a>', '>Voir la formation</a>')
            return bloc
        s = re.sub(r'<div class="carte produit.*?</a>', carte, s, flags=re.S)
        s = re.sub(r'<section class="vedette p-prem".*?</section>', lambda m: m.group(0).replace('href="#" class="btn-produit"', 'href="appel-bilan.html" class="btn-produit"').replace('href="coaching-premium.html" class="btn-produit"', 'href="appel-bilan.html" class="btn-produit"'), s, flags=re.S)
        s = s.replace('<a href="#" style="text-decoration: none">Espace membre</a>', '<a href="espace.html" style="text-decoration: none">Espace membre</a>')
        s = s.replace('<a href="#" aria-label="Panier"', '<a href="catalogue.html" aria-label="Panier"')
        # boutons d'achat : le prix vient du serveur (/api/ml/paiement), jamais de la page
        if nom in ACHAT:
            s = re.sub(r'<a href="[^"]*" class="(btn-produit|btn-final)"', lambda m: '<a href="#acheter" data-achat="%s" class="%s"' % (ACHAT[nom], m.group(1)), s)
        if nom in PAGES_MEMBRE and 'name="robots"' not in s:
            s = s.replace('<head>', '<head>\n<meta name="robots" content="noindex, nofollow">', 1)
        if 'src="ml.js"' not in s:
            s = s.replace('</body>', '<script src="ml.js" defer></script>\n</body>', 1)
        if 'src="anim.js"' not in s:
            s = s.replace('</body>', '<script src="anim.js" defer></script>\n</body>', 1)
        # sous-banderole, bouton « Appel bilan gratuit », bouton WhatsApp (Sami, 19/12/2026)
        if 'src="bandeau.js"' not in s and 'class="entete"' in s:
            s = s.replace('</body>', '<script src="bandeau.js" defer></script>\n</body>', 1)
        with open(p, 'w', encoding='utf-8') as f:
            f.write(s)
    print('liens reliés')
    renvois()
    plan_du_site()


def renvois():
    """Anciennes adresses des pages légales : renvoi vers leur rubrique de la page CGV."""
    for nom, cible in ANCIENNES_PAGES.items():
        with open(os.path.join(SITE, nom), 'w', encoding='utf-8') as f:
            f.write('<!DOCTYPE html>\n<html lang="fr"><head><meta charset="utf-8"><meta name="robots" content="noindex">'
                    '<meta http-equiv="refresh" content="0; url=%s"><title>Muslim Life</title>'
                    '</head><body><p><a href="%s">Conditions de vente : Muslim Life</a></p>'
                    '<script>location.replace("%s")</script></body></html>\n' % (cible, cible, cible))


def plan_du_site():
    """sitemap.xml : les pages publiques seulement (ni espace membre, ni back-office)."""
    import datetime
    urls = []
    for nom in sorted(os.listdir(SITE)):
        if not nom.endswith('.html') or nom in PAGES_MEMBRE or nom in PAGES_A_PART or nom in ANCIENNES_PAGES or nom in ('retractation.html', 'coaching-premium.html', 'temoignages-soeurs.html', 'temoignages-freres.html'):
            continue
        jour = datetime.date.fromtimestamp(os.path.getmtime(os.path.join(SITE, nom))).isoformat()
        urls.append('<url><loc>%s/%s</loc><lastmod>%s</lastmod></url>' % (BASE, '' if nom == 'index.html' else nom, jour))
    with open(os.path.join(SITE, 'sitemap.xml'), 'w', encoding='utf-8') as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + '\n'.join(urls) + '\n</urlset>\n')
    print('écrit sitemap.xml (%d pages)' % len(urls))


if __name__ == '__main__':
    relier()
