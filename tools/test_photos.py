#!/usr/bin/env python3
"""Test of adding and checking photos (Pillow needed): python tools/test_photos.py"""
import io
import json
import sys
import tempfile
from pathlib import Path

from PIL import Image

from add_photo import add
from check import check_photos, hidden_data

ko = 0


def same(what, a, b):
    global ko
    if a != b:
        ko += 1
        print(f'ERROR: {what}: {a!r} instead of {b!r}')


def refuse(what, *args, **kw):
    try:
        add(*args, **kw)
        same(what, 'accepted', 'refused')
    except (ValueError, OSError):
        pass


with tempfile.TemporaryDirectory() as t:
    public = Path(t) / 'trial'
    public.mkdir()
    base = public / 'family-trial.json'
    base.write_text(json.dumps({'people': [{'id': 'x-jean-1850'}, {'id': 'y-anne'}, {'id': 'x-lea', 'living': True}, {'id': 'x-tom', 'living': True, 'photoConsent': True}], 'unions': [{'id': 'u1', 'partners': ['x-jean-1850', 'y-anne']}, {'id': 'u2', 'partners': ['y-anne', 'x-lea']}]}), 'utf-8')
    read = lambda: json.loads(base.read_text('utf-8'))['people']

    # Rotated original (orientation 6), with GPS position and comment
    exif = Image.Exif()
    exif[0x0112] = 6
    exif.get_ifd(0x8825).update({1: 'N', 2: (48.0, 57.0, 0.0)})
    original = Path(t) / 'original.jpg'
    Image.new('RGB', (1600, 1200), 'teal').save(original, exif=exif, comment=b'secret')
    before = original.read_bytes()
    same('original with hidden data', hidden_data(before), True)

    f = add(original, ['x-jean-1850', 'y-anne'], 'Jean and Anne', '~1880', 'Album', tree='trial', trees=Path(t))
    content = (public / f).read_bytes()
    im = Image.open(io.BytesIO(content))
    same('name of the file', f, 'img/people/x-jean-1850-1.jpg')
    same('straightened and reduced', im.size, (600, 800))
    same('hidden data erased', (hidden_data(content), dict(im.getexif()), 'comment' in im.info, b'secret' in content), (False, {}, False, False))
    same('original intact', original.read_bytes() == before, True)
    same('added to both profiles', [p.get('photos', [{}])[0].get('caption') for p in read()[:2]], ['Jean and Anne'] * 2)

    png = Path(t) / 'transparent.png'
    Image.new('RGBA', (50, 40), (0, 0, 0, 0)).save(png)
    g = add(png, ['x-jean-1850'], 'Portrait', is_main=True, tree='trial', trees=Path(t))
    same('next number', g, 'img/people/x-jean-1850-2.jpg')
    same('main photo first', [x['file'] for x in read()[0]['photos']], [g, f])
    same('transparency on a white background, without enlarging', (Image.open(public / g).size, Image.open(public / g).getpixel((5, 5))), ((50, 40), (255, 255, 255)))
    same('everything complies', check_photos(read(), public), ([], []))

    state = base.read_bytes()
    refuse('person livingF', original, ['x-lea'], tree='trial', trees=Path(t))
    refuse('living among several', original, ['y-anne', 'x-lea'], tree='trial', trees=Path(t))
    refuse('living without consent beside a living person with consent', original, ['x-tom', 'x-lea'], tree='trial', trees=Path(t))
    refuse('id unknown', original, ['zzz'], tree='trial', trees=Path(t))
    refuse('date invalid', original, ['y-anne'], date='to 1880', tree='trial', trees=Path(t))
    refuse('file that is not an image', base, ['y-anne'], tree='trial', trees=Path(t))
    same('refusals without effect', (base.read_bytes() == state, len(list((public / 'img/people').iterdir()))), (True, 2))

    # Photo of a couple: on the union, not on the profiles
    refuse('marriage of two people without a union', original, ['x-jean-1850', 'x-tom'], tree='trial', trees=Path(t), marriage=True)
    refuse('marriage with a living person without consent', original, ['y-anne', 'x-lea'], tree='trial', trees=Path(t), marriage=True)
    c = add(original, ['y-anne', 'x-jean-1850'], 'Their marriage', tree='trial', trees=Path(t), marriage=True)
    unions = json.loads(base.read_text('utf-8'))['unions']
    same('photo filed with the marriage', ([x['file'] for x in unions[0]['photos']], 'photos' in unions[1], len(read()[1]['photos'])), ([c], False, 1))
    same('valid union photo', check_photos(read(), public, unions), ([], []))
    same('union photo forgotten', len(check_photos(read(), public)[1]), 1)
    same('union with a living person without consent', len(check_photos(read(), public, [{**unions[1], 'photos': unions[0]['photos']}])[0]), 1)
    (public / c).unlink()

    h = add(original, ['x-tom'], 'Tom', tree='trial', trees=Path(t))
    same('living with consent: photo added', h, 'img/people/x-tom-1.jpg')
    (public / h).unlink()

    errors = lambda ps: check_photos(ps, public)[0]
    ref = lambda n, **k: [{'id': 'a', 'photos': [{'file': n, 'caption': 'L'}], **k}]
    same('living person reported', len(errors(ref(f, living=True))), 1)
    same('living with consent allowed', errors(ref(f, living=True, photoConsent=True)), [])
    same('badly written consent reported', len(errors(ref(f, living=True, photoConsent='yes'))), 2)
    same('missing file', len(errors(ref('img/people/absent-1.jpg'))), 1)
    same('path outside the folder', len(errors(ref('img/people/../../x.jpg'))), 1)
    same('former photo field', len(errors([{'id': 'a', 'photo': 'img/a.jpg'}])), 1)
    same('files not cited', len(check_photos([], public)[1]), 2)
    (public / 'img/people/x-jean-1850-3.jpg').write_bytes(before)
    same('GPS reported', len(errors([])), 1)
    (public / 'img/people/x-jean-1850-3.jpg').write_bytes(content + bytes(600_000))
    same('too heavy', len(errors([])), 1)

print(f'=> {ko} error(s).')
sys.exit(1 if ko else 0)
