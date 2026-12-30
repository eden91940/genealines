#!/usr/bin/env python3
"""
Sert le site en local, sans le contrôle d'accès : http://localhost:8765/ (tous les arbres sont ouverts).

Usage : python outils/servir.py [port]

Même correspondance d'adresses que serveur/acces.js : /<arbre>/… sert le code commun de public/ et les données de l'arbre.
"""
import json
import re
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

PUBLIC = Path(__file__).resolve().parent.parent / 'public'
ARBRES = sorted(d.name for d in (PUBLIC / 'arbres').iterdir() if d.is_dir())
SERVEUR = PUBLIC.parent / 'serveur'
PREMIER = re.search(r"PREMIER = '([^']+)'", (SERVEUR / 'arbres.js').read_text('utf-8'))[1]
# Même politique de sécurité qu'en ligne : un fichier ou un service qu'elle bloque se voit dès l'essai local
CSP = '; '.join(re.findall(r'^  "([^"]+)",', (SERVEUR / 'securite.js').read_text('utf-8'), re.M))

# Adresses en français d'avant la 1.3.0, comme dans serveur/acces.js
ANCIENNES = {'arbre': 'tree', 'diaporama': 'slideshow', 'aide': 'help', 'noel': 'slideshow', 'veillee': 'slideshow'}


class Site(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(PUBLIC), **k)

    def do_GET(self):
        c = urlsplit(self.path).path
        if c == '/acces/arbres':
            titres = {a: json.loads((PUBLIC / 'arbres' / a / f'famille-{a}.json').read_text('utf-8'))['meta']['titre'] for a in ARBRES}
            corps = json.dumps({'premier': PREMIER, 'arbres': [{'id': a, 'titre': t} for a, t in titres.items()]}).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(corps)))
            self.end_headers()
            self.wfile.write(corps)
            return
        if c == '/acces/version':  # pas de mise en ligne en local : l'aide n'écrit que la version de Genealines
            corps = b'{"id":null,"date":null}'
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(corps)))
            self.end_headers()
            self.wfile.write(corps)
            return
        m = re.fullmatch(r'/([a-z0-9-]+)(?:/(.*))?', c)
        if c == '/':
            self.path = '/choose.html'
        elif m and m[1] in ARBRES:
            if m[2] is None:
                self.send_response(302)
                self.send_header('Location', c + '/')
                self.end_headers()
                return
            ancienne = ANCIENNES.get(m[2].removesuffix('.html'))
            if ancienne:
                q = urlsplit(self.path).query
                self.send_response(302)
                self.send_header('Location', f'/{m[1]}/{ancienne}' + (f'?{q}' if q else ''))
                self.end_headers()
                return
            if m[2] == 'data/famille.json':
                self.path = f'/arbres/{m[1]}/famille-{m[1]}.json'
            elif m[2].startswith(('img/', 'data/traductions/')):
                self.path = f'/arbres/{m[1]}/' + m[2].removeprefix('data/')
            else:
                self.path = '/' + m[2]
            if self.path in ('/tree', '/slideshow', '/help'):
                self.path += '.html'
        super().do_GET()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('Content-Security-Policy', CSP)
        super().end_headers()


class Serveur(ThreadingHTTPServer):
    request_queue_size = 128  # 5 par défaut : connexions refusées quand plusieurs navigateurs chargent la page ensemble
    allow_reuse_address = False  # sous Windows, deux programmes pourraient sinon se partager le port sans erreur


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    print(f'http://localhost:{port}/ : {", ".join(ARBRES)}', flush=True)
    Serveur(('127.0.0.1', port), Site).serve_forever()
