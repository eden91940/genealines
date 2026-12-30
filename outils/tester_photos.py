#!/usr/bin/env python3
"""Test de l'ajout et du contrôle des photos (Pillow requis) : python outils/tester_photos.py"""
import io
import json
import sys
import tempfile
from pathlib import Path

from PIL import Image

from ajouter_photo import ajouter
from verifier import controler_photos, donnees_cachees

ko = 0


def egal(quoi, a, b):
    global ko
    if a != b:
        ko += 1
        print(f'ERREUR : {quoi} : {a!r} au lieu de {b!r}')


def refus(quoi, *args, **kw):
    try:
        ajouter(*args, **kw)
        egal(quoi, 'accepté', 'refusé')
    except (ValueError, OSError):
        pass


with tempfile.TemporaryDirectory() as t:
    public = Path(t) / 'essai'
    public.mkdir()
    base = public / 'famille-essai.json'
    base.write_text(json.dumps({'personnes': [{'id': 'x-jean-1850'}, {'id': 'y-anne'}, {'id': 'x-lea', 'vivant': True}, {'id': 'x-tom', 'vivant': True, 'accordPhotos': True}], 'unions': [{'id': 'u1', 'conjoints': ['x-jean-1850', 'y-anne']}, {'id': 'u2', 'conjoints': ['y-anne', 'x-lea']}]}), 'utf-8')
    lire = lambda: json.loads(base.read_text('utf-8'))['personnes']

    # Original tourné (orientation 6), avec position GPS et commentaire
    exif = Image.Exif()
    exif[0x0112] = 6
    exif.get_ifd(0x8825).update({1: 'N', 2: (48.0, 57.0, 0.0)})
    original = Path(t) / 'original.jpg'
    Image.new('RGB', (1600, 1200), 'teal').save(original, exif=exif, comment=b'secret')
    avant = original.read_bytes()
    egal('original avec données cachées', donnees_cachees(avant), True)

    f = ajouter(original, ['x-jean-1850', 'y-anne'], 'Jean et Anne', '~1880', 'Album', arbre='essai', arbres=Path(t))
    octets = (public / f).read_bytes()
    im = Image.open(io.BytesIO(octets))
    egal('nom du fichier', f, 'img/personnes/x-jean-1850-1.jpg')
    egal('redressée et réduite', im.size, (600, 800))
    egal('données cachées effacées', (donnees_cachees(octets), dict(im.getexif()), 'comment' in im.info, b'secret' in octets), (False, {}, False, False))
    egal('original intact', original.read_bytes() == avant, True)
    egal('ajoutée aux deux fiches', [p.get('photos', [{}])[0].get('legende') for p in lire()[:2]], ['Jean et Anne'] * 2)

    png = Path(t) / 'transparent.png'
    Image.new('RGBA', (50, 40), (0, 0, 0, 0)).save(png)
    g = ajouter(png, ['x-jean-1850'], 'Portrait', principale=True, arbre='essai', arbres=Path(t))
    egal('numéro suivant', g, 'img/personnes/x-jean-1850-2.jpg')
    egal('photo principale en tête', [x['fichier'] for x in lire()[0]['photos']], [g, f])
    egal('transparence sur fond blanc, sans agrandir', (Image.open(public / g).size, Image.open(public / g).getpixel((5, 5))), ((50, 40), (255, 255, 255)))
    egal('tout est conforme', controler_photos(lire(), public), ([], []))

    etat = base.read_bytes()
    refus('personne vivante', original, ['x-lea'], arbre='essai', arbres=Path(t))
    refus('vivant parmi plusieurs', original, ['y-anne', 'x-lea'], arbre='essai', arbres=Path(t))
    refus('vivant sans accord à côté d\'un vivant avec accord', original, ['x-tom', 'x-lea'], arbre='essai', arbres=Path(t))
    refus('id inconnu', original, ['zzz'], arbre='essai', arbres=Path(t))
    refus('date invalide', original, ['y-anne'], date='vers 1880', arbre='essai', arbres=Path(t))
    refus('fichier qui n\'est pas une image', base, ['y-anne'], arbre='essai', arbres=Path(t))
    egal('refus sans effet', (base.read_bytes() == etat, len(list((public / 'img/personnes').iterdir()))), (True, 2))

    # Photo de couple : sur l'union, pas sur les fiches
    refus('mariage de deux personnes sans union', original, ['x-jean-1850', 'x-tom'], arbre='essai', arbres=Path(t), mariage=True)
    refus('mariage avec un vivant sans accord', original, ['y-anne', 'x-lea'], arbre='essai', arbres=Path(t), mariage=True)
    c = ajouter(original, ['y-anne', 'x-jean-1850'], 'Leur mariage', arbre='essai', arbres=Path(t), mariage=True)
    unions = json.loads(base.read_text('utf-8'))['unions']
    egal('photo rangée au mariage', ([x['fichier'] for x in unions[0]['photos']], 'photos' in unions[1], len(lire()[1]['photos'])), ([c], False, 1))
    egal('photo d\'union conforme', controler_photos(lire(), public, unions), ([], []))
    egal('photo d\'union oubliée', len(controler_photos(lire(), public)[1]), 1)
    egal('union avec un vivant sans accord', len(controler_photos(lire(), public, [{**unions[1], 'photos': unions[0]['photos']}])[0]), 1)
    (public / c).unlink()

    h = ajouter(original, ['x-tom'], 'Tom', arbre='essai', arbres=Path(t))
    egal('vivant avec accord : photo ajoutée', h, 'img/personnes/x-tom-1.jpg')
    (public / h).unlink()

    erreurs = lambda ps: controler_photos(ps, public)[0]
    ref = lambda n, **k: [{'id': 'a', 'photos': [{'fichier': n, 'legende': 'L'}], **k}]
    egal('vivant signalé', len(erreurs(ref(f, vivant=True))), 1)
    egal('vivant avec accord admis', erreurs(ref(f, vivant=True, accordPhotos=True)), [])
    egal('accord mal écrit signalé', len(erreurs(ref(f, vivant=True, accordPhotos='oui'))), 2)
    egal('fichier manquant', len(erreurs(ref('img/personnes/absent-1.jpg'))), 1)
    egal('chemin hors du dossier', len(erreurs(ref('img/personnes/../../x.jpg'))), 1)
    egal('ancien champ photo', len(erreurs([{'id': 'a', 'photo': 'img/a.jpg'}])), 1)
    egal('fichiers non cités', len(controler_photos([], public)[1]), 2)
    (public / 'img/personnes/x-jean-1850-3.jpg').write_bytes(avant)
    egal('GPS signalé', len(erreurs([])), 1)
    (public / 'img/personnes/x-jean-1850-3.jpg').write_bytes(octets + bytes(600_000))
    egal('trop lourd', len(erreurs([])), 1)

print(f'=> {ko} erreur(s).')
sys.exit(1 if ko else 0)
