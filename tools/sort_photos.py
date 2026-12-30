#!/usr/bin/env python3
"""
Sorts a batch of photos: local page to crop, name and caption them, then placing on the profiles.

Usage:
    python tools/sort_photos.py private/photos/2026-12-29             # opens the page on http://localhost:8766/
    python tools/sort_photos.py private/photos/2026-12-29 --place     # places the approved photos on the profiles
    … --tree santoro-bellini   for another tree than the first one
    … --port 8767

The answers are kept in <folder>/sorted.json; the originals are never changed. Placing goes through
add_photo.py (800 px, no hidden data, refusal of the living without consent) and never places the same frame twice.
A frame: rotation "rot" in degrees (clockwise) around the centre of the image, then a rectangle w × h
centred on (cx, cy), in pixels of the original counted from that centre. Needed: Pillow.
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

from add_photo import TREES, add
from serve import FIRST

PAGE = Path(__file__).with_name('sort_photos.html')
EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp'}


def openIt(path):
    with Image.open(path) as im:
        icc = im.info.get('icc_profile')
        return ImageOps.exif_transpose(im).convert('RGB'), icc


def crop(path, c):
    """The frame "c" of the image, straightened, as PNG (file object)."""
    im, icc = openIt(path)
    w, h = max(1, round(c['w'])), max(1, round(c['h']))
    a = math.radians(c['rot'])
    co, si = math.cos(a), math.sin(a)
    x0, y0 = c['cx'] - w / 2, c['cy'] - h / 2
    # Pixel (u, v) of the result -> pixel of the original: reverse rotation, then back to the origin of the image
    coef = (co, si, co * x0 + si * y0 + im.width / 2, -si, co, -si * x0 + co * y0 + im.height / 2)
    im = im.transform((w, h), Image.Transform.AFFINE, coef, Image.Resampling.BICUBIC, fillcolor='white')
    if c.get('grey'):
        im = im.convert('L').convert('RGB')
    out = io.BytesIO()
    im.save(out, 'PNG', icc_profile=icc)
    out.seek(0)
    return out


def read(folder):
    """The sorting in progress, completed with the new images of the folder."""
    f = folder / 'sorted.json'
    state = json.loads(f.read_text('utf-8')) if f.exists() else {'photos': [], 'consents': []}
    known_ones = {p['file'] for p in state['photos']}
    for i in sorted(folder.iterdir()):
        if i.suffix.lower() in EXTENSIONS and i.name not in known_ones:
            im, _ = openIt(i)
            state['photos'].append({'file': i.name, 'w': im.width, 'h': im.height, 'frames': [
                {'name': 'Whole photo', 'rot': 0, 'cx': 0, 'cy': 0, 'w': im.width, 'h': im.height, 'people': []}]})
    return state


def write(folder, state):
    prov = folder / 'sorted.json.tmp'
    prov.write_text(json.dumps(state, ensure_ascii=False, indent=1), 'utf-8')
    os.replace(prov, folder / 'sorted.json')


def names(people):
    p = [x.get('firstName') or x.get('surname', '') for x in people]
    return ' and '.join([', '.join(p[:-1]), p[-1]] if len(p) > 1 else p)


def place_approved(folder, tree=FIRST, trees=TREES):
    """Places the frames of the approved photos; returns (placed, errors)."""
    state = read(folder)
    base = trees / tree / f'family-{tree}.json'
    raw = base.read_bytes().decode('utf-8')
    data = json.loads(raw)
    P = {p['id']: p for p in data['people']}
    todo = [(p, c) for p in state['photos'] if p.get('status') == 'approved' for c in p['frames'] if c['people'] and not c.get('done')]
    todo.sort(key=lambda x: len(x[1]['people']) > 1)  # single portraits first: the first one illustrates the profile
    consenting = {i for _, c in todo for i in c['people']} & set(state.get('consents', []))
    new_ones = [i for i in sorted(consenting) if P.get(i, {}).get('living') and P[i].get('photoConsent') is not True]
    if new_ones:
        for i in new_ones:
            P[i]['photoConsent'] = True
        text = json.dumps(data, ensure_ascii=False, indent=2) + '\n'
        base.write_bytes((text.replace('\n', '\r\n') if '\r\n' in raw else text).encode('utf-8'))
        print('Photo consent recorded:', ', '.join(new_ones))
    places, errors = [], []
    for p, c in todo:
        try:
            c['done'] = add(crop(folder / p['file'], c), c['people'], c.get('caption') or names([P[i] for i in c['people'] if i in P]),
                                c.get('date', ''), c.get('source', ''), bool(c.get('main')), tree, trees, bool(c.get('marriage')))
            write(folder, state)  # at once: an interruption never places anything twice
            places.append(c['done'])
        except (ValueError, OSError) as e:
            errors.append(f'{p["file"]}, "{c["name"]}": {e}')
    return places, errors


def server(folder, tree, port):
    base = TREES / tree / f'family-{tree}.json'
    hosts = {f'localhost:{port}', f'127.0.0.1:{port}'}

    class Tri(BaseHTTPRequestHandler):
        def respond(self, body, type_='application/json; charset=utf-8', code=200):
            self.send_response(code)
            self.send_header('Content-Type', type_)
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            c = urlsplit(self.path).path
            if self.headers.get('Host') not in hosts:
                return self.respond(b'{}', code=403)
            if c == '/':
                return self.respond(PAGE.read_bytes(), 'text/html; charset=utf-8')
            if c == '/content':
                data = json.loads(base.read_text('utf-8'))
                folk = [{'id': p['id'], 'firstName': p.get('firstName', ''), 'others': p.get('middleNames', ''), 'surname': p.get('surname', ''),
                         'birthOf': (p.get('birth') or {}).get('date', ''), 'dead': (p.get('death') or {}).get('date', ''), 'living': bool(p.get('living')),
                         'agree': p.get('photoConsent') is True, 'photos': len(p.get('photos', []))} for p in data['people']]
                rep = {'state': read(folder), 'people': folk, 'unions': [u['partners'] for u in data.get('unions', []) if len(u.get('partners', [])) == 2]}
                return self.respond(json.dumps(rep, ensure_ascii=False).encode())
            if c.startswith('/image/'):
                photos = read(folder)['photos']
                n = c.removeprefix('/image/')
                if n.isdecimal() and int(n) < len(photos):
                    im, icc = openIt(folder / photos[int(n)]['file'])
                    im.thumbnail((2200, 2200))
                    b = io.BytesIO()
                    im.save(b, 'JPEG', quality=88, icc_profile=icc)
                    return self.respond(b.getvalue(), 'image/jpeg')
            self.respond(b'{}', code=404)

        def do_POST(self):
            # Host and type checked: another page open in the browser can write nothing here
            if self.headers.get('Host') not in hosts or self.headers.get('Content-Type') != 'application/json' or self.path != '/state':
                return self.respond(b'{}', code=403)
            state = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
            if [p['file'] for p in state['photos']] != [p['file'] for p in read(folder)['photos']]:
                return self.respond(b'{}', code=409)
            write(folder, state)
            self.respond(b'{"ok":true}')

        def log_message(self, *a):
            pass

    print(f'http://localhost:{port}/ : sorting {folder}', flush=True)
    ThreadingHTTPServer(('127.0.0.1', port), Tri).serve_forever()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('folder', type=Path)
    ap.add_argument('--place', action='store_true', help='place the approved photos on the profiles')
    ap.add_argument('--tree', default=FIRST, choices=sorted(d.name for d in TREES.iterdir() if d.is_dir()))
    ap.add_argument('--port', type=int, default=8766)
    a = ap.parse_args()
    if not a.folder.is_dir():
        ap.error(f'folder not found: {a.folder}')
    if not a.place:
        return server(a.folder, a.tree, a.port)
    places, errors = place_approved(a.folder, a.tree)
    for f in places:
        print('Placed:', f)
    for e in errors:
        print('ERROR:', e)
    print(f'{len(places)} photo(s) placed, {len(errors)} error(s)')
    return 1 if errors else 0


if __name__ == '__main__':
    sys.exit(main())
