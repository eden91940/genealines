#!/usr/bin/env python3
"""
Trie un lot de photos : page locale pour recadrer, nommer et légender, puis placement sur les fiches.

Usage :
    python outils/trier_photos.py prive/photos/2026-12-29              # ouvre la page sur http://localhost:8766/
    python outils/trier_photos.py prive/photos/2026-12-29 --placer     # place sur les fiches les photos validées
    … --arbre santoro-bellini   pour un autre arbre que valmont-keller
    … --port 8767

Les réponses sont gardées dans <dossier>/tri.json ; les originaux ne sont jamais modifiés. Le placement passe par
ajouter_photo.py (800 px, sans données cachées, refus des vivants sans accord) et ne place jamais deux fois un même cadre.
Un cadre : rotation « rot » en degrés (sens des aiguilles d'une montre) autour du centre de l'image, puis rectangle w × h
centré en (cx, cy), en pixels de l'original comptés depuis ce centre. Prérequis : Pillow.
"""
import argparse
import io
import json
import math
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageOps

from ajouter_photo import ARBRES, ajouter
from servir import PREMIER

PAGE = Path(__file__).with_name('trier_photos.html')
EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp'}


def ouvrir(chemin):
    with Image.open(chemin) as im:
        icc = im.info.get('icc_profile')
        return ImageOps.exif_transpose(im).convert('RGB'), icc


def decouper(chemin, c):
    """Le cadre « c » de l'image, redressé, en PNG (objet fichier)."""
    im, icc = ouvrir(chemin)
    w, h = max(1, round(c['w'])), max(1, round(c['h']))
    a = math.radians(c['rot'])
    co, si = math.cos(a), math.sin(a)
    x0, y0 = c['cx'] - w / 2, c['cy'] - h / 2
    # Pixel (u, v) du résultat -> pixel de l'original : rotation inverse, puis retour à l'origine de l'image
    coef = (co, si, co * x0 + si * y0 + im.width / 2, -si, co, -si * x0 + co * y0 + im.height / 2)
    im = im.transform((w, h), Image.Transform.AFFINE, coef, Image.Resampling.BICUBIC, fillcolor='white')
    if c.get('gris'):
        im = im.convert('L').convert('RGB')
    sortie = io.BytesIO()
    im.save(sortie, 'PNG', icc_profile=icc)
    sortie.seek(0)
    return sortie


def lire(dossier):
    """Le tri en cours, complété par les images nouvelles du dossier."""
    f = dossier / 'tri.json'
    tri = json.loads(f.read_text('utf-8')) if f.exists() else {'photos': [], 'accords': []}
    connues = {p['fichier'] for p in tri['photos']}
    for i in sorted(dossier.iterdir()):
        if i.suffix.lower() in EXTENSIONS and i.name not in connues:
            im, _ = ouvrir(i)
            tri['photos'].append({'fichier': i.name, 'w': im.width, 'h': im.height, 'cadres': [
                {'nom': 'Photo entière', 'rot': 0, 'cx': 0, 'cy': 0, 'w': im.width, 'h': im.height, 'personnes': []}]})
    return tri


def ecrire(dossier, tri):
    prov = dossier / 'tri.json.tmp'
    prov.write_text(json.dumps(tri, ensure_ascii=False, indent=1), 'utf-8')
    os.replace(prov, dossier / 'tri.json')


def noms(personnes):
    p = [x.get('prenom') or x.get('nom', '') for x in personnes]
    return ' et '.join([', '.join(p[:-1]), p[-1]] if len(p) > 1 else p)


def placer(dossier, arbre=PREMIER, arbres=ARBRES):
    """Place les cadres des photos validées ; renvoie (placés, erreurs)."""
    tri = lire(dossier)
    base = arbres / arbre / f'famille-{arbre}.json'
    brut = base.read_bytes().decode('utf-8')
    data = json.loads(brut)
    P = {p['id']: p for p in data['personnes']}
    a_faire = [(p, c) for p in tri['photos'] if p.get('statut') == 'validee' for c in p['cadres'] if c['personnes'] and not c.get('fait')]
    a_faire.sort(key=lambda x: len(x[1]['personnes']) > 1)  # portraits seuls d'abord : le premier illustre la fiche
    accordes = {i for _, c in a_faire for i in c['personnes']} & set(tri.get('accords', []))
    nouveaux = [i for i in sorted(accordes) if P.get(i, {}).get('vivant') and P[i].get('accordPhotos') is not True]
    if nouveaux:
        for i in nouveaux:
            P[i]['accordPhotos'] = True
        texte = json.dumps(data, ensure_ascii=False, indent=2) + '\n'
        base.write_bytes((texte.replace('\n', '\r\n') if '\r\n' in brut else texte).encode('utf-8'))
        print('Accord photos noté :', ', '.join(nouveaux))
    places, erreurs = [], []
    for p, c in a_faire:
        try:
            c['fait'] = ajouter(decouper(dossier / p['fichier'], c), c['personnes'], c.get('legende') or noms([P[i] for i in c['personnes'] if i in P]),
                                c.get('date', ''), c.get('source', ''), bool(c.get('principale')), arbre, arbres, bool(c.get('mariage')))
            ecrire(dossier, tri)  # aussitôt : une interruption ne fait rien placer deux fois
            places.append(c['fait'])
        except (ValueError, OSError) as e:
            erreurs.append(f'{p["fichier"]}, « {c["nom"]} » : {e}')
    return places, erreurs


def serveur(dossier, arbre, port):
    base = ARBRES / arbre / f'famille-{arbre}.json'
    hotes = {f'localhost:{port}', f'127.0.0.1:{port}'}

    class Tri(BaseHTTPRequestHandler):
        def repondre(self, corps, type_='application/json; charset=utf-8', code=200):
            self.send_response(code)
            self.send_header('Content-Type', type_)
            self.send_header('Content-Length', str(len(corps)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(corps)

        def do_GET(self):
            c = urlsplit(self.path).path
            if self.headers.get('Host') not in hotes:
                return self.repondre(b'{}', code=403)
            if c == '/':
                return self.repondre(PAGE.read_bytes(), 'text/html; charset=utf-8')
            if c == '/donnees':
                data = json.loads(base.read_text('utf-8'))
                gens = [{'id': p['id'], 'prenom': p.get('prenom', ''), 'autres': p.get('autresPrenoms', ''), 'nom': p.get('nom', ''),
                         'ne': (p.get('naissance') or {}).get('date', ''), 'mort': (p.get('deces') or {}).get('date', ''), 'vivant': bool(p.get('vivant')),
                         'accord': p.get('accordPhotos') is True, 'photos': len(p.get('photos', []))} for p in data['personnes']]
                rep = {'tri': lire(dossier), 'personnes': gens, 'unions': [u['conjoints'] for u in data.get('unions', []) if len(u.get('conjoints', [])) == 2]}
                return self.repondre(json.dumps(rep, ensure_ascii=False).encode())
            if c.startswith('/image/'):
                photos = lire(dossier)['photos']
                n = c.removeprefix('/image/')
                if n.isdecimal() and int(n) < len(photos):
                    im, icc = ouvrir(dossier / photos[int(n)]['fichier'])
                    im.thumbnail((2200, 2200))
                    b = io.BytesIO()
                    im.save(b, 'JPEG', quality=88, icc_profile=icc)
                    return self.repondre(b.getvalue(), 'image/jpeg')
            self.repondre(b'{}', code=404)

        def do_POST(self):
            # Hôte et type vérifiés : une autre page ouverte dans le navigateur ne peut rien écrire ici
            if self.headers.get('Host') not in hotes or self.headers.get('Content-Type') != 'application/json' or self.path != '/tri':
                return self.repondre(b'{}', code=403)
            tri = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
            if [p['fichier'] for p in tri['photos']] != [p['fichier'] for p in lire(dossier)['photos']]:
                return self.repondre(b'{}', code=409)
            ecrire(dossier, tri)
            self.repondre(b'{"ok":true}')

        def log_message(self, *a):
            pass

    print(f'http://localhost:{port}/ : tri de {dossier}', flush=True)
    ThreadingHTTPServer(('127.0.0.1', port), Tri).serve_forever()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('dossier', type=Path)
    ap.add_argument('--placer', action='store_true', help='placer sur les fiches les photos validées')
    ap.add_argument('--arbre', default=PREMIER, choices=sorted(d.name for d in ARBRES.iterdir() if d.is_dir()))
    ap.add_argument('--port', type=int, default=8766)
    a = ap.parse_args()
    if not a.dossier.is_dir():
        ap.error(f'dossier introuvable : {a.dossier}')
    if not a.placer:
        return serveur(a.dossier, a.arbre, a.port)
    places, erreurs = placer(a.dossier, a.arbre)
    for f in places:
        print('Placée :', f)
    for e in erreurs:
        print('ERREUR :', e)
    print(f'{len(places)} photo(s) placée(s), {len(erreurs)} erreur(s)')
    return 1 if erreurs else 0


if __name__ == '__main__':
    sys.exit(main())
