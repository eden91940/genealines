#!/usr/bin/env python3
"""
Checks a data file before publishing (see DATA.md).

Usage:
    python tools/check.py public/trees/valmont-keller/family-valmont-keller.json
    python tools/check.py public/trees/valmont-keller/family-valmont-keller.json --completeness            # everyone
    python tools/check.py public/trees/valmont-keller/family-valmont-keller.json --completeness KELLER   # one family, or one id

Errors   : prevent a correct display (missing id, broken reference, invalid JSON…).
Warnings : probable inconsistencies to read again (impossible dates, place without coordinates, living person not marked…).
           The estimated years of the chart are checked by tools/test_years.mjs (same computing as the site, through node).
Completeness: for each person not living, the sections filled in and missing, the facts without "record" and the records without a link
           (see AGENTS.md). Only a working aid: never changes the exit code.
Exit code 1 if there are errors.
"""
import argparse
import json
import re
import shutil
import subprocess
import sys
from collections import Counter
from pathlib import Path

DATE = re.compile(r'^[~<>]?\d{4}(-\d{2}(-\d{2})?)?$')
TYPES = {'residence', 'census', 'occupation', 'military', 'emigration', 'naturalisation', 'other'}
ID = re.compile(r'[a-z0-9-]+')
COLOR = re.compile(r'#[0-9a-fA-F]{6}')
PHOTO = re.compile(r'img/people/[a-z0-9-]+\.jpg')
PHOTO_WEIGHT = 500_000  # bytes
CITED_PEOPLE = ('godfather', 'godmother', 'informant', 'officiant', 'notary')


def year(d):
    m = re.search(r'\d{4}', str(d or ''))
    return int(m.group()) if m else None


def facts(p, unions=()):
    """Dated or located facts of a person, unions included: [(label, event)]."""
    out = [(k, p[k]) for k in ('birth', 'baptism', 'death', 'burial') if p.get(k)]
    out += [(f"{e.get('type', 'other')} {e.get('date', '')}".strip(), e) for e in p.get('events', [])]
    out += [(f"{k} {u[k].get('date', '')}".strip(), u[k]) for u in unions for k in ('contract', 'marriage', 'divorce') if u.get(k)]
    return [(what, e) for what, e in out if e.get('date') or e.get('place')]


def completeness(data):
    """For each person not living: sections filled in and missing, facts without a record, records without a link.

    A section that does not apply is not counted: military for a woman, occupation or census of a child who died
    before 13, witnesses without a known marriage, godparents without a known baptism.
    """
    out = []
    for p in data.get('people', []):
        if p.get('living'):
            continue
        us = [u for u in data.get('unions', []) if p.get('id') in u.get('partners', [])]
        wedOnes = [u['marriage'] for u in us if u.get('marriage')]
        baptism, types = p.get('baptism') or {}, {e.get('type') for e in p.get('events', [])}
        n, d = year((p.get('birth') or baptism).get('date')), year((p.get('death') or {}).get('date'))
        r = {'birth': p.get('birth'), 'baptism': baptism, 'death': p.get('death'), 'burial': p.get('burial')}
        if baptism:
            r['godparents'] = baptism.get('godfather') or baptism.get('godmother')
        if not (n and d and d - n < 13):
            r['occupation'] = p.get('occupation') or 'occupation' in types
            r['residence'] = 'residence' in types
            r['census'] = 'census' in types
            if p.get('sex') != 'F':
                r['military'] = 'military' in types
            r['signature'] = (p.get('details') or {}).get('Signature')
        if any(not u.get('unmarried') for u in us):
            r['marriage'] = wedOnes
        if wedOnes:
            r['witnesses'] = any(m.get('witnesses') for m in wedOnes)
        r['story'] = p.get('stories')
        fs = facts(p, us)
        out.append({
            'id': p.get('id'), 'family': p.get('family') or p.get('surname') or '',
            'name': f"{p.get('firstName', '')} {p.get('surname', '')}",
            'filled': [k for k, v in r.items() if v], 'missing': [k for k, v in r.items() if not v],
            'no_record': [q for q, e in fs if not e.get('record')],
            'no_link': [q for q, e in fs if e.get('record') and not e['record'].get('url')],
        })
    return out


def filter_people(profiles, filter):
    f = (filter or '').casefold()
    return [c for c in profiles if not f or f in (c['id'], c['family'].casefold())]


def print_completeness(data, filter):
    profiles = filter_people(completeness(data), filter)
    if not profiles:
        print(f'Completeness: no person not living for "{filter}" (expected: an id or a family name).')
        return
    for c in sorted(profiles, key=lambda c: (-len(c['no_record']), -len(c['missing']), c['id'])):
        print(f"{c['name']} [{c['id']}]: {len(c['filled'])}/{len(c['filled']) + len(c['missing'])} sections")
        for title, key in (('lacks', 'missing'), ('without record', 'no_record'), ('record without link', 'no_link')):
            if c[key]:
                print(f"    {title}: {', '.join(c[key])}")


def source_summary(data):
    """One line for the whole file; here each union is counted only once."""
    fs = [f for p in data.get('people', []) if not p.get('living') for f in facts(p)]
    livingPeople = {p.get('id') for p in data.get('people', []) if p.get('living')}
    fs += [f for u in data.get('unions', []) if not livingPeople & set(u.get('partners', [])) for f in facts({}, [u])]
    no_record = sum(not e.get('record') for _, e in fs)
    no_link = sum(bool(e.get('record')) and not e['record'].get('url') for _, e in fs)
    return f'{len(fs)} dated or located facts: {no_record} without a cited record, {no_link} with a record but no link (detail: --completeness).'


def hidden_data(content):
    """True if a JPEG carries metadata (Exif, XMP, IPTC, comment): GPS position, device, author…"""
    i = 2
    while i + 4 <= len(content) and content[i] == 0xFF:
        mark = content[i + 1]
        if mark == 0xDA:  # start of the image: no more metadata after that
            return False
        if mark in (0xE1, 0xED, 0xFE):
            return True
        i += 2 + int.from_bytes(content[i + 2:i + 4], 'big')
    return False


def check_photos(people, public, unions=()):
    """(errors, warnings) on the photos cited (people and unions) and on the img/people folder, published as a whole."""
    errors, warnings, cited = [], [], set()
    by_id = {p.get('id'): p for p in people}
    for u in unions:
        without = [c for c in u.get('partners', []) if (by_id.get(c) or {}).get('living') and by_id[c].get('photoConsent') is not True]
        if u.get('photos') and without:
            errors.append(f'{u.get("id")}: photo of a couple, but {", ".join(without)} (living) has no recorded consent ("photoConsent"), to be removed (file included).')
    for p in [*people, *unions]:
        i = p.get('id')
        if 'photo' in p:
            errors.append(f'{i}: the "photo" field is no longer used, use the "photos" list (tools/add_photo.py).')
        if 'photoConsent' in p and p['photoConsent'] is not True:
            errors.append(f'{i}: "photoConsent" is true, or is left out.')
        if p.get('photos') and p.get('living') and p.get('photoConsent') is not True:
            errors.append(f'{i}: photo of a living person without recorded consent ("photoConsent"), to be removed (file included).')
        for f in p.get('photos', []):
            name = str(f.get('file', ''))
            if not PHOTO.fullmatch(name):
                errors.append(f'{i}: photo "{name}": expected path img/people/<id>-<n>.jpg.')
                continue
            if f.get('date') and not DATE.match(str(f['date'])):
                errors.append(f'{i}: date "{f["date"]}" (photo {name}) in the wrong format.')
            if not f.get('caption'):
                warnings.append(f'{i}: photo {name} without a caption.')
            if name not in cited and not (public / name).is_file():
                errors.append(f'{i}: photo {name} not found.')
            cited.add(name)
    folder = public / 'img' / 'people'
    for f in sorted(folder.iterdir()) if folder.is_dir() else []:
        name, content = f'img/people/{f.name}', f.read_bytes()
        if name not in cited:
            warnings.append(f'{name}: published but cited by no profile or union.')
        if content[:2] != b'\xff\xd8':
            errors.append(f'{name}: this is not a JPEG image.')
        elif hidden_data(content):
            errors.append(f'{name}: hidden data (GPS position, device…), to go through tools/add_photo.py again.')
        if len(content) > PHOTO_WEIGHT:
            errors.append(f'{name}: {len(content) // 1000} KB, {PHOTO_WEIGHT // 1000} at most.')
    return errors, warnings


def main(path, detail=False, filter=''):
    errors, warnings = [], []
    err, alt = errors.append, warnings.append
    try:
        data = json.loads(Path(path).read_text('utf-8'))
    except json.JSONDecodeError as e:
        print(f'ERROR: invalid JSON line {e.lineno}, column {e.colno}: {e.msg}')
        return 1

    if 'personnes' in data:
        print('ERROR: this file has the French field names used before version 2.0.0. Convert it: node tools/convert_tree.mjs (README.md, "From version 1 to 2").')
        return 1

    places = data.get('places', {})
    people = data.get('people', [])
    unions = data.get('unions', [])
    meta = data.get('meta', {})

    ids = Counter(p.get('id') for p in people)
    for i, n in ids.items():
        if not i:
            err('A person has no "id".')
        elif n > 1:
            err(f'Duplicate id: {i} ({n} times)')
    # Ids and colours go as they are into the page and the addresses: nothing but these characters
    for i in [*ids, *(u.get('id') for u in unions), *places]:
        if i and not ID.fullmatch(str(i)):
            err(f'Id "{i}": unaccented lower case letters, digits and hyphens only.')
    families = [meta.get('families', {}), *((x or {}).get('families') or {} for x in meta.get('otherTrees', {}).values())]
    for f, x in ((f, x) for fs in families for f, x in fs.items()):
        if x.get('color') and not COLOR.fullmatch(str(x['color'])):
            err(f'Family {f}: colour "{x["color"]}" expected in the form #8c2f39.')
    if meta.get('contact') and not meta.get('contactName'):
        alt('meta.contact without "contactName": the site will show the address instead of the first name.')
    P = {p.get('id'): p for p in people}
    name = lambda i: f"{P[i].get('firstName', '')} {P[i].get('surname', '')} [{i}]" if i in P else i

    if meta.get('root') and meta['root'] not in P:
        err(f"meta.root \"{meta['root']}\" does not exist.")
    for field in ('unclesAunts', 'partners'):
        for x in meta.get(field, []):
            if x not in P:
                err(f"meta.{field}: \"{x}\" does not exist.")

    for key, l in places.items():
        if not l.get('name'):
            err(f'Place {key} without a "name".')
        lat, lon = l.get('lat'), l.get('lon')
        if lat is None or lon is None:
            alt(f'Place {key} ({l.get("name")}) without coordinates: missing from the map.')
        elif not (-90 <= lat <= 90 and -180 <= lon <= 180):
            err(f'Place {key}: coordinates out of bounds ({lat}, {lon}).')
        if not l.get('country'):
            alt(f'Place {key} ({l.get("name")}) without "country": no badge or origins bar.')
        elif not re.fullmatch(r'[A-Z]{2}', str(l['country'])):
            err(f'Place {key}: country "{l["country"]}" expected as an ISO code of two capital letters (FR, AT, IT…).')
        if not l.get('region'):
            alt(f'Place {key} ({l.get("name")}) without "region" (département, Land, province).')

    def check_event(who, what, e):
        if not isinstance(e, dict):
            err(f'{who}: "{what}" must be an object {{date, place…}}.')
            return
        if e.get('date') and not DATE.match(str(e['date'])):
            err(f'{who}: date "{e["date"]}" ({what}) in the wrong format (YYYY, YYYY-MM or YYYY-MM-DD, prefix ~ < >).')
        if e.get('place') and e['place'] not in places:
            err(f'{who}: place "{e["place"]}" ({what}) missing from "places".')
        for c in CITED_PEOPLE:
            v = e.get(c)
            if isinstance(v, str) and re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)+', v) and v not in P:
                alt(f'{who}: {c} "{v}" looks like an unknown id.')

    for p in people:
        i = p.get('id')
        who = name(i) if i else str(p.get('firstName'))
        for c in ('firstName', 'surname'):
            if not p.get(c):
                alt(f'{who}: field "{c}" is empty.')
        if p.get('sex') not in (None, 'M', 'F', 'X'):
            err(f'{who}: sex "{p.get("sex")}" (expected M, F or X).')
        for c in ('birth', 'baptism', 'death', 'burial'):
            if p.get(c):
                check_event(who, c, p[c])
        for e in p.get('events', []):
            if e.get('type') not in TYPES:
                alt(f'{who}: unknown event type "{e.get("type")}" (shown as "other").')
            check_event(who, e.get('type', 'event'), e)
        for a in p.get('stories', []):
            if not a.get('text'):
                err(f'{who}: story without "text".')
            elif not a.get('source') and not p.get('living'):  # living: story given by the family
                alt(f'{who}: story "{a.get("title", "")}" without a source.')
        n, d = year((p.get('birth') or p.get('baptism') or {}).get('date')), year((p.get('death') or {}).get('date'))
        if n and d and d < n:
            err(f'{who}: death ({d}) before birth ({n}).')
        if n and d and d - n > 110:
            alt(f'{who}: {d - n} years old at death, to be checked.')
        if p.get('living') and (p.get('death') or p.get('burial')):
            err(f'{who}: marked living with a death or burial: remove "living".')
        if n and n > 1925 and not d and not p.get('living'):
            alt(f'{who}: born in {n} without a known death: add "living": true?')

    # Links between trees: the same person, under the same id, in another tree. The other tree points back here,
    # through them or another person: each tree chooses who carries the crossing
    here = Path(path).resolve().parent
    for p in people:
        other = p.get('otherTree')
        if not other:
            continue
        who, f = name(p.get('id')), here.parent / str(other) / f'family-{other}.json'
        if not (meta.get('otherTrees', {}).get(other) or {}).get('families'):
            err(f'{who}: tree "{other}" without "families" in meta.otherTrees.')
        if other == here.name or not f.is_file():
            err(f'{who}: otherTree "{other}": no such tree.')
            continue
        there = json.loads(f.read_text('utf-8')).get('people', [])
        if not any(x.get('id') == p.get('id') for x in there):
            err(f'{who}: missing from the tree "{other}" (same id expected).')
        elif not any(x.get('otherTree') == here.name for x in there):
            err(f'{who}: nobody in the tree "{other}" points back to "{here.name}".')

    seen_children = Counter()
    uids = Counter(u.get('id') for u in unions)
    for u_id, k in uids.items():
        if not u_id:
            err('A union has no "id".')
        elif k > 1:
            err(f'Duplicate union id: {u_id}')
    for u in unions:
        who = f"Union {u.get('id')}"
        cs = u.get('partners', [])
        if not cs:
            alt(f'{who}: no partner.')
        for c in cs + u.get('children', []):
            if c not in P:
                err(f'{who}: person "{c}" does not exist.')
        for c in ('contract', 'marriage', 'divorce', 'separation'):
            if u.get(c):
                check_event(who, c, u[c])
        for e in u.get('children', []):
            seen_children[e] += 1
            birthOf = year(((P.get(e) or {}).get('birth') or {}).get('date'))
            for c in cs:
                nc = year(((P.get(c) or {}).get('birth') or {}).get('date'))
                if birthOf and nc and not (12 <= birthOf - nc <= 65):
                    alt(f'{who}: {name(c)} was {birthOf - nc} at the birth of {name(e)}.')
                dc = year(((P.get(c) or {}).get('death') or {}).get('date'))
                if birthOf and dc and birthOf > dc + 1:
                    alt(f'{who}: {name(e)} born in {birthOf}, after the death of {name(c)} ({dc}).')
    for e, k in seen_children.items():
        if k > 1:
            err(f'{name(e)} is a child in {k} unions (only one filiation possible).')

    e_photos, w_photos = check_photos(people, Path(path).resolve().parent, unions)
    errors += e_photos
    warnings += w_photos

    isolated = [i for i in P if i not in seen_children and not P[i].get('otherTree') and not any(i in u.get('partners', []) for u in unions)]
    if isolated:
        alt(f'{len(isolated)} person(s) without any link: ' + ', '.join(name(i) for i in isolated[:10]))

    # Estimated years of the chart (public/js/years.js): same computing as the site, run by node
    node, test = shutil.which('node'), Path(__file__).with_name('test_years.mjs')
    if node and test.exists():
        r = subprocess.run([node, str(test), path], capture_output=True, text=True, encoding='utf-8')
        for line in r.stdout.splitlines():
            if line.startswith(('ERROR: ', 'WARNING: ')):
                alt('years of the chart: ' + line.split(': ', 1)[1])
        if r.returncode not in (0, 1):
            alt('tools/test_years.mjs failed: ' + (r.stderr.strip().splitlines() or ['?'])[-1])
    else:
        alt('node not found: estimated years of the chart not checked (tools/test_years.mjs).')

    story_count = sum(len(p.get('stories', [])) for p in people)
    print(f'{len(people)} people, {len(unions)} unions, {len(places)} places, {story_count} stories.')
    for f, k in Counter(p.get('family') or p.get('surname') for p in people).most_common():
        print(f'  {f}: {k}')
    print(source_summary(data))
    if detail:
        print_completeness(data, filter)
    for e in errors:
        print('ERROR:', e)
    for a in warnings:
        print('warning:', a)
    print(f'=> {len(errors)} error(s), {len(warnings)} warning(s).')
    return 1 if errors else 0


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('file')
    ap.add_argument('--completeness', nargs='?', const='', metavar='FAMILY_OR_ID', help='detail per person')
    a = ap.parse_args()
    sys.exit(main(a.file, a.completeness is not None, a.completeness))
