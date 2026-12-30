#!/usr/bin/env python3
"""Test du tri des photos (Pillow requis) : python outils/tester_trier_photos.py"""
import json
import sys
import tempfile
from pathlib import Path

from PIL import Image

from trier_photos import decouper, ecrire, lire, placer

ko = 0


def egal(quoi, a, b):
    global ko
    if a != b:
        ko += 1
        print(f'ERREUR : {quoi} : {a!r} au lieu de {b!r}')


with tempfile.TemporaryDirectory() as t:
    lot, arbre = Path(t) / 'lot', Path(t) / 'essai'
    lot.mkdir()
    arbre.mkdir()
    # Fond bleu, carré rouge en haut à gauche, vert en haut à droite
    im = Image.new('RGB', (400, 200), 'blue')
    im.paste('red', (0, 0, 100, 100))
    im.paste('lime', (300, 0, 400, 100))
    im.save(lot / 'a.png')
    base = arbre / 'famille-essai.json'
    base.write_text(json.dumps({'personnes': [{'id': 'jean'}, {'id': 'anne', 'prenom': 'Anne'}, {'id': 'lea', 'prenom': 'Léa', 'vivant': True}, {'id': 'tom', 'vivant': True}],
                                'unions': [{'id': 'u1', 'conjoints': ['jean', 'anne']}]}), 'utf-8')

    tri = lire(lot)
    p = tri['photos'][0]
    egal('image nouvelle, cadre entier', (p['w'], p['h'], p['cadres'][0]['w']), (400, 200, 400))

    cadre = lambda **k: {'nom': 'x', 'rot': 0, 'cx': 0, 'cy': 0, 'w': 80, 'h': 80, 'personnes': [], **k}
    centre = lambda c: (lambda i: (i.size, i.getpixel((i.width // 2, i.height // 2))))(Image.open(decouper(lot / 'a.png', c)))
    egal('sans rotation', centre(cadre(cx=-150, cy=-50)), ((80, 80), (255, 0, 0)))
    egal('quart de tour à droite : le rouge passe en haut à droite', centre(cadre(rot=90, cx=50, cy=-150, w=60)), ((60, 80), (255, 0, 0)))
    egal('quart de tour à gauche : le vert passe en haut à gauche', centre(cadre(rot=-90, cx=-50, cy=-150)), ((80, 80), (0, 255, 0)))
    egal('noir et blanc', centre(cadre(cx=-150, cy=-50, gris=True))[1], (76, 76, 76))

    p['cadres'] = [cadre(nom='couple', personnes=['jean', 'anne'], mariage=True, legende='Noces', date='1950'), cadre(nom='groupe', personnes=['anne', 'lea']),
                   cadre(nom='seule', personnes=['anne']), cadre(nom='sans accord', personnes=['tom']), cadre(nom='vide')]
    tri['accords'] = ['lea']
    ecrire(lot, tri)
    egal('rien avant validation', placer(lot, 'essai', Path(t)), ([], []))
    tri['photos'][0]['statut'] = 'validee'
    ecrire(lot, tri)
    places, erreurs = placer(lot, 'essai', Path(t))
    egal('trois placées, une refusée', (len(places), len(erreurs), 'tom' in erreurs[0]), (3, 1, True))
    d = json.loads(base.read_text('utf-8'))
    P = {x['id']: x for x in d['personnes']}
    egal('portrait seul en tête, puis groupe', [f['legende'] for f in P['anne']['photos']], ['Anne', 'Anne et Léa'])
    egal('couple au mariage', ([f['legende'] for f in d['unions'][0]['photos']], 'photos' in P['jean']), (['Noces'], False))
    egal('accords', (P['lea'].get('accordPhotos'), P['tom'].get('accordPhotos')), (True, None))
    egal('second passage : rien de plus', placer(lot, 'essai', Path(t))[0], [])

print('ÉCHEC' if ko else 'OK')
sys.exit(1 if ko else 0)
