#!/usr/bin/env python3
"""
Serves the site locally, without the access control: http://localhost:8765/ (every tree is open).

Usage: python tools/serve.py [port]

Same mapping of addresses as server/access.js: /<tree>/… serves the shared code of public/ and the data of the tree.
"""
import json
import re
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

PUBLIC = Path(__file__).resolve().parent.parent / 'public'
TREES = sorted(d.name for d in (PUBLIC / 'trees').iterdir() if d.is_dir())
SERVER = PUBLIC.parent / 'server'
FIRST = re.search(r"FIRST = '([^']+)'", (SERVER / 'trees.js').read_text('utf-8'))[1]
# Same security policy as online: a file or service it blocks shows up in local tests
CSP = '; '.join(re.findall(r'^  "([^"]+)",', (SERVER / 'security.js').read_text('utf-8'), re.M))

# French addresses from before 1.3.0, as in server/access.js
OLD_PAGES = {'arbre': 'tree', 'diaporama': 'slideshow', 'aide': 'help', 'noel': 'slideshow', 'veillee': 'slideshow'}


class Site(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(PUBLIC), **k)

    def do_GET(self):
        c = urlsplit(self.path).path
        if c == '/access/trees':
            titles = {a: json.loads((PUBLIC / 'trees' / a / f'family-{a}.json').read_text('utf-8'))['meta']['title'] for a in TREES}
            body = json.dumps({'first': FIRST, 'trees': [{'id': a, 'title': t} for a, t in titles.items()]}).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if c == '/access/version':  # no deployment locally: the help page only shows the version of Genealines
            body = b'{"id":null,"date":null}'
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        m = re.fullmatch(r'/([a-z0-9-]+)(?:/(.*))?', c)
        if c == '/':
            self.path = '/choose.html'
        elif m and m[1] in TREES:
            if m[2] is None:
                self.send_response(302)
                self.send_header('Location', c + '/')
                self.end_headers()
                return
            former = OLD_PAGES.get(m[2].removesuffix('.html'))
            if former:
                q = urlsplit(self.path).query
                self.send_response(302)
                self.send_header('Location', f'/{m[1]}/{former}' + (f'?{q}' if q else ''))
                self.end_headers()
                return
            if m[2] == 'data/family.json':
                self.path = f'/trees/{m[1]}/family-{m[1]}.json'
            elif m[2].startswith(('img/', 'data/translations/')):
                self.path = f'/trees/{m[1]}/' + m[2].removeprefix('data/')
            else:
                self.path = '/' + m[2]
            if self.path in ('/tree', '/slideshow', '/help'):
                self.path += '.html'
        super().do_GET()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('Content-Security-Policy', CSP)
        super().end_headers()


class Server(ThreadingHTTPServer):
    request_queue_size = 128  # 5 by default: connections refused when several browsers load the page together
    allow_reuse_address = False  # on Windows, two programs could otherwise share the port without an error


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    print(f'http://localhost:{port}/ : {", ".join(TREES)}', flush=True)
    Server(('127.0.0.1', port), Site).serve_forever()
