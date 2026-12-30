#!/usr/bin/env python3
"""Test of the photo sorting (Pillow needed): python tools/test_sort_photos.py"""
import json
import sys
import tempfile
from pathlib import Path

from PIL import Image

from sort_photos import crop, write, read, place_approved

ko = 0


def same(what, a, b):
    global ko
    if a != b:
        ko += 1
        print(f'ERROR: {what}: {a!r} instead of {b!r}')


with tempfile.TemporaryDirectory() as t:
    lot, tree = Path(t) / 'lot', Path(t) / 'trial'
    lot.mkdir()
    tree.mkdir()
    # Blue background, red square at the top left, green at the top right
    im = Image.new('RGB', (400, 200), 'blue')
    im.paste('red', (0, 0, 100, 100))
    im.paste('lime', (300, 0, 400, 100))
    im.save(lot / 'a.png')
    base = tree / 'family-trial.json'
    base.write_text(json.dumps({'people': [{'id': 'jean'}, {'id': 'anne', 'firstName': 'Anne'}, {'id': 'lea', 'firstName': 'Léa', 'living': True}, {'id': 'tom', 'living': True}],
                                'unions': [{'id': 'u1', 'partners': ['jean', 'anne']}]}), 'utf-8')

    state = read(lot)
    p = state['photos'][0]
    same('new image, whole frame', (p['w'], p['h'], p['frames'][0]['w']), (400, 200, 400))

    frame = lambda **k: {'name': 'x', 'rot': 0, 'cx': 0, 'cy': 0, 'w': 80, 'h': 80, 'people': [], **k}
    centre = lambda c: (lambda i: (i.size, i.getpixel((i.width // 2, i.height // 2))))(Image.open(crop(lot / 'a.png', c)))
    same('without rotation', centre(frame(cx=-150, cy=-50)), ((80, 80), (255, 0, 0)))
    same('quarter turn right: the red goes to the top right', centre(frame(rot=90, cx=50, cy=-150, w=60)), ((60, 80), (255, 0, 0)))
    same('quarter turn left: the green goes to the top left', centre(frame(rot=-90, cx=-50, cy=-150)), ((80, 80), (0, 255, 0)))
    same('black and white', centre(frame(cx=-150, cy=-50, grey=True))[1], (76, 76, 76))

    p['frames'] = [frame(name='couple', people=['jean', 'anne'], marriage=True, caption='Wedding', date='1950'), frame(name='group', people=['anne', 'lea']),
                   frame(name='aloneF', people=['anne']), frame(name='without consent', people=['tom']), frame(name='empty')]
    state['consents'] = ['lea']
    write(lot, state)
    same('nothing before approval', place_approved(lot, 'trial', Path(t)), ([], []))
    state['photos'][0]['status'] = 'approved'
    write(lot, state)
    places, errors = place_approved(lot, 'trial', Path(t))
    same('three placed, one refused', (len(places), len(errors), 'tom' in errors[0]), (3, 1, True))
    d = json.loads(base.read_text('utf-8'))
    P = {x['id']: x for x in d['people']}
    same('single portrait first, then group', [f['caption'] for f in P['anne']['photos']], ['Anne', 'Anne and Léa'])
    same('couple with the marriage', ([f['caption'] for f in d['unions'][0]['photos']], 'photos' in P['jean']), (['Wedding'], False))
    same('consents', (P['lea'].get('photoConsent'), P['tom'].get('photoConsent')), (True, None))
    same('second run: nothing more', place_approved(lot, 'trial', Path(t))[0], [])

print('FAILED' if ko else 'OK')
sys.exit(1 if ko else 0)
