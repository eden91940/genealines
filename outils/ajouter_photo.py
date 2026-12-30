#!/usr/bin/env python3
"""
Ajoute une photo à une ou plusieurs personnes : décédées, ou vivantes marquées « accordPhotos » (voir DATA.md, « Photos »).

Usage :
    python outils/ajouter_photo.py "C:/Photos/lucien.jpg" valmont-lucien-1922 --legende "Lucien à Lyon" --date "~1936" --source "Album de famille"
    python outils/ajouter_photo.py mariage.jpg id-du-mari id-de-la-femme --legende "Leur mariage"   # une photo, deux fiches
    … --mariage       photo du couple formé par les deux personnes données : rangée à leur mariage, pas dans leurs fiches
    … --arbre santoro-bellini   pour un autre arbre que valmont-keller
    … --principale    met la photo en tête : c'est elle qui illustre la fiche et le Diaporama

L'image est redressée, réduite à 800 px au plus, et réécrite sans aucune donnée cachée (position GPS, appareil, commentaires).
Elle est enregistrée dans public/arbres/<arbre>/img/personnes/<id>-<n>.jpg et ajoutée à « photos » dans famille-<arbre>.json.
L'original n'est jamais modifié. Prérequis, une seule fois : python -m pip install --user Pillow
"""
import argparse
import io
import json
import re
import sys
from pathlib import Path

from servir import PREMIER
from verifier import DATE

COTE = 800
ARBRES = Path(__file__).resolve().parent.parent / 'public' / 'arbres'


def preparer(source):
    """Octets JPEG de l'image redressée, réduite, en sRGB et sans métadonnées."""
    from PIL import Image, ImageCms, ImageOps
    with Image.open(source) as brute:
        im = ImageOps.exif_transpose(brute)
        icc = im.info.get('icc_profile')
        if icc and im.mode == 'RGB':
            try:
                im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(icc)), ImageCms.createProfile('sRGB'))
            except ImageCms.PyCMSError:
                pass  # profil illisible : couleurs laissées telles quelles
        if im.mode in ('RGBA', 'LA', 'PA') or 'transparency' in im.info:
            fond = Image.new('RGBA', im.size, 'white')
            fond.alpha_composite(im.convert('RGBA'))
            im = fond
        im = im.convert('RGB')
        im.thumbnail((COTE, COTE), Image.Resampling.LANCZOS)
        im.info.clear()  # sinon le commentaire JPEG d'origine serait recopié
        sortie = io.BytesIO()
        im.save(sortie, 'JPEG', quality=85, optimize=True, progressive=True)
    return sortie.getvalue()


def ajouter(source, ids, legende='', date='', origine='', principale=False, arbre=PREMIER, arbres=ARBRES, mariage=False):
    """Enregistre la photo et complète le JSON ; renvoie son chemin dans le dossier de l'arbre. ValueError si la demande est refusée."""
    public = arbres / arbre
    chemin = public / f'famille-{arbre}.json'
    texte = chemin.read_bytes().decode('utf-8')
    data = json.loads(texte)
    P = {p['id']: p for p in data['personnes']}
    ids = list(dict.fromkeys(ids))
    for i in ids:
        if i not in P:
            proches = [k for k in P if i.casefold() in k][:5]
            raise ValueError(f'personne « {i} » inconnue.' + (f' Peut-être : {", ".join(proches)}' if proches else ''))
        if P[i].get('vivant') and P[i].get('accordPhotos') is not True:
            raise ValueError(f'« {i} » est une personne vivante sans accord noté : aucune photo n\'est publiée (« accordPhotos », voir DATA.md).')
    unions = data.get('unions', [])
    couple = [u for u in unions if set(u.get('conjoints', [])) == set(ids)] if mariage else []
    if mariage and (len(ids) != 2 or len(couple) != 1):
        raise ValueError(f'« --mariage » attend les deux conjoints d\'une union : {", ".join(ids)} n\'en forment pas une.')
    if date and not DATE.match(date):
        raise ValueError(f'date « {date} » au mauvais format (AAAA, AAAA-MM ou AAAA-MM-JJ, préfixe ~ < >).')
    octets = preparer(source)

    dossier = public / 'img' / 'personnes'
    dossier.mkdir(parents=True, exist_ok=True)
    noms = [f.name for f in dossier.iterdir()] + [Path(f.get('fichier', '')).name for p in [*P.values(), *unions] for f in p.get('photos', [])]
    motif = re.compile(re.escape(ids[0]) + r'-(\d+)\.jpg')
    n = 1 + max((int(m[1]) for m in map(motif.fullmatch, noms) if m), default=0)
    fichier = f'img/personnes/{ids[0]}-{n}.jpg'
    photo = {'fichier': fichier, **{k: v for k, v in (('legende', legende), ('date', date), ('source', origine)) if v}}
    for fiche in couple or [P[i] for i in ids]:
        photos = fiche.setdefault('photos', [])
        photos.insert(0 if principale else len(photos), dict(photo))
    (public / fichier).write_bytes(octets)
    json_final = json.dumps(data, ensure_ascii=False, indent=2) + '\n'
    if '\r\n' in texte:
        json_final = json_final.replace('\n', '\r\n')
    chemin.write_bytes(json_final.encode('utf-8'))
    return fichier


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('image')
    ap.add_argument('ids', nargs='+', metavar='id', help='id de la personne ; plusieurs si elles sont ensemble sur la photo')
    ap.add_argument('--legende', required=True)
    ap.add_argument('--date', default='', help='AAAA, AAAA-MM ou AAAA-MM-JJ, préfixe ~ < > possible')
    ap.add_argument('--source', default='', help='d\'où vient la photo')
    ap.add_argument('--principale', action='store_true', help='mettre la photo en tête')
    ap.add_argument('--mariage', action='store_true', help='photo de couple : la ranger au mariage des deux personnes données')
    ap.add_argument('--arbre', default=PREMIER, choices=sorted(d.name for d in ARBRES.iterdir() if d.is_dir()), help='arbre de la personne (par défaut : PREMIER de serveur/arbres.js)')
    a = ap.parse_args()
    try:
        fichier = ajouter(a.image, a.ids, a.legende, a.date, a.source, a.principale, a.arbre, mariage=a.mariage)
    except ModuleNotFoundError:
        print('ERREUR : Pillow manque. Lancer une fois : python -m pip install --user Pillow')
        return 1
    except (ValueError, OSError) as e:  # image illisible comprise (UnidentifiedImageError est un OSError)
        print(f'ERREUR : {e}')
        if Path(a.image).suffix.lower() in ('.heic', '.heif'):
            print('Les photos HEIC (iPhone) ne sont pas lues : les exporter d\'abord en JPEG.')
        return 1
    print(f'Photo ajoutée : public/arbres/{a.arbre}/{fichier}')
    print('À vérifier avant de publier : aucune personne vivante ne doit être reconnaissable sur la photo sans son accord,')
    print(f'car le site et l\'historique du dépôt la garderaient. Puis : python outils/verifier.py public/arbres/{a.arbre}/famille-{a.arbre}.json')
    return 0


if __name__ == '__main__':
    sys.exit(main())
