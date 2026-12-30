#!/usr/bin/env python3
"""
Adds a photo to one or more people: deceased, or living and marked "photoConsent" (see DATA.md, "Photos").

Usage:
    python tools/add_photo.py "C:/Photos/lucien.jpg" valmont-lucien-1922 --caption "Lucien in Lyon" --date "~1936" --source "Family album"
    python tools/add_photo.py wedding.jpg husband-id wife-id --caption "Their wedding"   # one photo, two profiles
    … --marriage     photo of the couple formed by the two people given: filed with their marriage, not in their profiles
    … --tree santoro-bellini   for another tree than the first one
    … --main         puts the photo first: it is the one shown in the profile and the Slideshow

The image is straightened, reduced to 800 px at most, and rewritten without any hidden data (GPS position, device, comments).
It is saved as public/trees/<tree>/img/people/<id>-<n>.jpg and added to "photos" in family-<tree>.json.
The original is never changed. Needed once: python -m pip install --user Pillow
"""
import argparse
import io
import json
import re
import sys
from pathlib import Path

from serve import FIRST
from check import DATE

SIDE = 800
TREES = Path(__file__).resolve().parent.parent / 'public' / 'trees'


def prepare(source):
    """JPEG bytes of the image straightened, reduced, in sRGB and without metadata."""
    from PIL import Image, ImageCms, ImageOps
    with Image.open(source) as brute:
        im = ImageOps.exif_transpose(brute)
        icc = im.info.get('icc_profile')
        if icc and im.mode == 'RGB':
            try:
                im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(icc)), ImageCms.createProfile('sRGB'))
            except ImageCms.PyCMSError:
                pass  # unreadable profile: colours left as they are
        if im.mode in ('RGBA', 'LA', 'PA') or 'transparency' in im.info:
            backdrop = Image.new('RGBA', im.size, 'white')
            backdrop.alpha_composite(im.convert('RGBA'))
            im = backdrop
        im = im.convert('RGB')
        im.thumbnail((SIDE, SIDE), Image.Resampling.LANCZOS)
        im.info.clear()  # otherwise the original JPEG comment would be copied
        out = io.BytesIO()
        im.save(out, 'JPEG', quality=85, optimize=True, progressive=True)
    return out.getvalue()


def add(source, ids, caption='', date='', origin='', is_main=False, tree=FIRST, trees=TREES, marriage=False):
    """Saves the photo and completes the JSON; returns its path in the folder of the tree. ValueError if the request is refused."""
    public = trees / tree
    path = public / f'family-{tree}.json'
    text = path.read_bytes().decode('utf-8')
    data = json.loads(text)
    P = {p['id']: p for p in data['people']}
    ids = list(dict.fromkeys(ids))
    for i in ids:
        if i not in P:
            nearest = [k for k in P if i.casefold() in k][:5]
            raise ValueError(f'unknown person "{i}".' + (f' Perhaps: {", ".join(nearest)}' if nearest else ''))
        if P[i].get('living') and P[i].get('photoConsent') is not True:
            raise ValueError(f'"{i}" is a living person without recorded consent: no photo is published ("photoConsent", see DATA.md).')
    unions = data.get('unions', [])
    couple = [u for u in unions if set(u.get('partners', [])) == set(ids)] if marriage else []
    if marriage and (len(ids) != 2 or len(couple) != 1):
        raise ValueError(f'"--marriage" expects the two partners of a union: {", ".join(ids)} do not form one.')
    if date and not DATE.match(date):
        raise ValueError(f'date "{date}" in the wrong format (YYYY, YYYY-MM or YYYY-MM-DD, prefix ~ < >).')
    content = prepare(source)

    folder = public / 'img' / 'people'
    folder.mkdir(parents=True, exist_ok=True)
    names = [f.name for f in folder.iterdir()] + [Path(f.get('file', '')).name for p in [*P.values(), *unions] for f in p.get('photos', [])]
    motive = re.compile(re.escape(ids[0]) + r'-(\d+)\.jpg')
    n = 1 + max((int(m[1]) for m in map(motive.fullmatch, names) if m), default=0)
    file = f'img/people/{ids[0]}-{n}.jpg'
    photo = {'file': file, **{k: v for k, v in (('caption', caption), ('date', date), ('source', origin)) if v}}
    for profile in couple or [P[i] for i in ids]:
        photos = profile.setdefault('photos', [])
        photos.insert(0 if is_main else len(photos), dict(photo))
    (public / file).write_bytes(content)
    final_json = json.dumps(data, ensure_ascii=False, indent=2) + '\n'
    if '\r\n' in text:
        final_json = final_json.replace('\n', '\r\n')
    path.write_bytes(final_json.encode('utf-8'))
    return file


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('image')
    ap.add_argument('ids', nargs='+', metavar='id', help='id of the person; several if they are together in the photo')
    ap.add_argument('--caption', required=True)
    ap.add_argument('--date', default='', help='YYYY, YYYY-MM or YYYY-MM-DD, prefix ~ < > allowed')
    ap.add_argument('--source', default='', help='where the photo comes from')
    ap.add_argument('--main', action='store_true', help='put the photo first')
    ap.add_argument('--marriage', action='store_true', help='photo of a couple: file it with the marriage of the two people given')
    ap.add_argument('--tree', default=FIRST, choices=sorted(d.name for d in TREES.iterdir() if d.is_dir()), help='tree of the person (default: FIRST in server/trees.js)')
    a = ap.parse_args()
    try:
        file = add(a.image, a.ids, a.caption, a.date, a.source, a.main, a.tree, marriage=a.marriage)
    except ModuleNotFoundError:
        print('ERROR: Pillow is missing. Run once: python -m pip install --user Pillow')
        return 1
    except (ValueError, OSError) as e:  # unreadable image included (UnidentifiedImageError is an OSError)
        print(f'ERROR: {e}')
        if Path(a.image).suffix.lower() in ('.heic', '.heif'):
            print('HEIC photos (iPhone) cannot be read: export them as JPEG first.')
        return 1
    print(f'Photo added: public/trees/{a.tree}/{file}')
    print('Check before publishing: no living person may be recognisable in the photo without their consent,')
    print(f'because the site and the history of the repository would keep it. Then: python tools/check.py public/trees/{a.tree}/family-{a.tree}.json')
    return 0


if __name__ == '__main__':
    sys.exit(main())
