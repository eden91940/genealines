#!/usr/bin/env python3
"""
Converts a GEDCOM export (Geneanet, Heredis, Ancestris, Gramps, MyHeritage…) to
family-<tree>.json, the format read by the site.

Usage:
    python tools/gedcom2json.py my-tree.ged -o public/trees/valmont-keller/family-valmont-keller.json
    python tools/gedcom2json.py my-tree.ged -o public/trees/valmont-keller/family-valmont-keller.json --merge public/trees/valmont-keller/family-valmont-keller.json
    python tools/gedcom2json.py my-tree.ged -o public/trees/valmont-keller/family-valmont-keller.json --geocode

--merge      keeps what was added by hand in the existing JSON
             (stories, heir, house, photos, family, nickname, coordinates of the places, meta).
--geocode    looks up the coordinates of places without latitude/longitude through OpenStreetMap
             Nominatim (1 request per second, results cached in tools/geocache.json).

No dependency: Python 3.9+ is enough.
"""
import argparse
import json
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

from serve import FIRST

MONTHS = {m: i + 1 for i, m in enumerate(
    ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'])}
EVENTS = {'BIRT': 'birth', 'CHR': 'baptism', 'BAPM': 'baptism', 'DEAT': 'death', 'BURI': 'burial'}
OTHERS = {'RESI': 'residence', 'EMIG': 'emigration', 'IMMI': 'emigration', 'EVEN': 'other',
          'CENS': 'residence', 'GRAD': 'other', 'MILI': 'other'}


# ---------- Reading GEDCOM ----------

class Node:
    __slots__ = ('level', 'xref', 'tag', 'value', 'children')

    def __init__(self, level, xref, tag, value):
        self.level, self.xref, self.tag, self.value, self.children = level, xref, tag, value, []

    def firstOne(self, tag):
        return next((e for e in self.children if e.tag == tag), None)

    def allOf(self, tag):
        return [e for e in self.children if e.tag == tag]

    def text(self):
        """Value with its CONC/CONT lines joined."""
        s = self.value or ''
        for e in self.children:
            if e.tag == 'CONC':
                s += e.value or ''
            elif e.tag == 'CONT':
                s += '\n' + (e.value or '')
        return s


def read_gedcom(path):
    raw = Path(path).read_bytes()
    for enc in ('utf-8-sig', 'cp1252', 'latin-1'):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    roots, stack = [], []
    motive = re.compile(r'^\s*(\d+)\s+(@[^@]+@\s+)?(\S+)\s?(.*)$')
    for line in text.splitlines():
        m = motive.match(line)
        if not m:
            continue
        level = int(m.group(1))
        xref = m.group(2).strip().strip('@') if m.group(2) else None
        n = Node(level, xref, m.group(3).upper(), m.group(4))
        while stack and stack[-1].level >= level:
            stack.pop()
        (stack[-1].children if stack else roots).append(n)
        stack.append(n)
    return roots


# ---------- Conversions ----------

def ref(v):
    return (v or '').strip().strip('@')


def iso_date(d):
    """'12 MAR 1802' -> '1802-03-12' ; 'ABT 1750' -> '~1750' ; 'BEF 1750' -> '<1750'."""
    if not d:
        return None
    d = re.sub(r'@#D[^@]*@', '', d).strip().upper()
    prefix = ''
    if re.match(r'^(ABT|EST|CAL|BET)\b', d):
        prefix = '~'
    elif d.startswith('BEF'):
        prefix = '<'
    elif d.startswith('AFT'):
        prefix = '>'
    m = re.search(r'(?:(\d{1,2})\s+)?(?:([A-Z]{3})\s+)?(\d{4})', d)
    if not m:
        return d.title() or None
    day, month, yr = m.group(1), MONTHS.get(m.group(2) or ''), m.group(3)
    if month and day:
        return f'{prefix}{yr}-{month:02d}-{int(day):02d}'
    if month:
        return f'{prefix}{yr}-{month:02d}'
    return prefix + yr


def slug(s):
    s = unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')[:60] or 'place'


def coord(v):
    """'N43.32' / 'W0.75' -> 43.32 / -0.75"""
    if not v:
        return None
    v = v.strip().upper()
    sign = -1 if v[:1] in ('S', 'W') else 1
    try:
        return sign * float(v.lstrip('NSEW+'))
    except ValueError:
        return None


class Converter:
    def __init__(self, roots):
        self.indis = {n.xref: n for n in roots if n.tag == 'INDI'}
        self.fams = {n.xref: n for n in roots if n.tag == 'FAM'}
        self.notes = {n.xref: n.text() for n in roots if n.tag == 'NOTE' and n.xref}
        self.places = {}

    def place(self, evt):
        plac = evt.firstOne('PLAC')
        if not plac or not plac.value.strip():
            return None
        full_name = plac.value.strip()
        pieces = [x.strip() for x in full_name.split(',') if x.strip()]
        key = slug(full_name)
        if key not in self.places:
            l = {'name': pieces[0] if pieces else full_name,
                 'detail': ', '.join(pieces[1:]), 'complete': full_name}
            m = plac.firstOne('MAP')
            if m:
                lat, lon = coord(getattr(m.firstOne('LATI'), 'value', None)), coord(getattr(m.firstOne('LONG'), 'value', None))
                if lat is not None and lon is not None:
                    l['lat'], l['lon'] = lat, lon
            self.places[key] = l
        return key

    def event(self, evt):
        e = {}
        dt = iso_date(getattr(evt.firstOne('DATE'), 'value', None))
        if dt:
            e['date'] = dt
        place = self.place(evt)
        if place:
            e['place'] = place
        note = self.note(evt)
        if note:
            e['note'] = note
        return e or None

    def note(self, n):
        pieces = []
        for nt in n.allOf('NOTE'):
            if nt.value and nt.value.startswith('@'):
                pieces.append(self.notes.get(ref(nt.value), ''))
            else:
                pieces.append(nt.text())
        return '\n'.join(x for x in pieces if x).strip()

    def person(self, xref, n):
        name_n = n.firstOne('NAME')
        raw = name_n.value if name_n else ''
        m = re.match(r'^(.*?)/(.*?)/(.*)$', raw)
        firstName = (m.group(1) + m.group(3)).strip() if m else raw.strip()
        name = m.group(2).strip() if m else ''
        if name_n:
            firstName = getattr(name_n.firstOne('GIVN'), 'value', '') or firstName
            name = getattr(name_n.firstOne('SURN'), 'value', '') or name
            nickname = getattr(name_n.firstOne('NICK'), 'value', '')
        else:
            nickname = ''
        p = {'id': xref, 'firstName': firstName.strip(), 'surname': name.strip().upper(),
             'sex': (getattr(n.firstOne('SEX'), 'value', '') or 'X').strip()[:1].upper(),
             'family': name.strip().upper() or 'UNKNOWN'}
        if nickname:
            p['nickname'] = nickname
        occu = n.firstOne('OCCU')
        if occu and occu.value:
            p['occupation'] = occu.value.strip()
        for tag, key in EVENTS.items():
            if key in p:
                continue
            ev = n.firstOne(tag)
            if ev:
                e = self.event(ev)
                if e:
                    p[key] = e
        others = []
        for tag, typ in OTHERS.items():
            for ev in n.allOf(tag):
                e = self.event(ev)
                if e:
                    e['type'] = typ
                    title = getattr(ev.firstOne('TYPE'), 'value', '') or ev.value
                    if title and 'note' not in e:
                        e['note'] = title.strip()
                    others.append(e)
        if others:
            p['events'] = others
        note = self.note(n)
        if note:
            p['stories'] = [{'title': 'Notes', 'text': note}]
        sources = []
        for s in n.allOf('SOUR'):
            title = s.value if not (s.value or '').startswith('@') else ''
            page = getattr(s.firstOne('PAGE'), 'value', '')
            if title or page:
                sources.append({'title': ' — '.join(x for x in (title, page) if x)})
        if sources:
            p['sources'] = sources
        if not n.firstOne('DEAT') and p.get('birth', {}).get('date', '0')[:4].isdigit() \
                and int(p['birth']['date'][:4]) > 1925:
            p['living'] = True
        return p

    def union(self, xref, f):
        u = {'id': xref,
             'partners': [ref(x.value) for x in (f.firstOne('HUSB'), f.firstOne('WIFE')) if x is not None],
             'children': [ref(c.value) for c in f.allOf('CHIL')]}
        marr = f.firstOne('MARR')
        if marr:
            e = self.event(marr)
            if e:
                u['marriage'] = e
        return u

    def convert_all(self):
        people = [self.person(x, n) for x, n in self.indis.items()]
        unions = [self.union(x, f) for x, f in self.fams.items()]
        unions = [u for u in unions if u['partners'] or u['children']]
        return people, unions


# ---------- Geocoding (optional) ----------

def geocode(places, cache_path):
    cache = json.loads(cache_path.read_text('utf-8')) if cache_path.exists() else {}
    missing = [l for l in places.values() if 'lat' not in l]
    print(f'Geocoding {len(missing)} places through Nominatim…', file=sys.stderr)
    for l in missing:
        q = l.get('complete') or l['name']
        if q not in cache:
            url = 'https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode({'q': q, 'format': 'json', 'limit': 1})
            req = urllib.request.Request(url, headers={'User-Agent': 'genealines-converter/2.0'})
            try:
                with urllib.request.urlopen(req, timeout=20) as r:
                    res = json.load(r)
                cache[q] = [float(res[0]['lat']), float(res[0]['lon'])] if res else None
            except Exception as exc:  # network, quota…
                print(f'  ! {q}: {exc}', file=sys.stderr)
                cache[q] = None
            time.sleep(1.1)
        if cache.get(q):
            l['lat'], l['lon'] = cache[q]
        else:
            print(f'  ? not found: {q}', file=sys.stderr)
    cache_path.write_text(json.dumps(cache, ensure_ascii=False, indent=1), 'utf-8')


# ---------- Main program ----------

KEEP = ('stories', 'heir', 'house', 'photos', 'family', 'nickname', 'living')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('gedcom')
    ap.add_argument('-o', '--output', default=f'public/trees/{FIRST}/family-{FIRST}.json')
    ap.add_argument('--merge', help='existing JSON whose manual additions are kept')
    ap.add_argument('--geocode', action='store_true', help='complete the coordinates through OpenStreetMap')
    ap.add_argument('--title', default='Our family tree')
    args = ap.parse_args()

    conv = Converter(read_gedcom(args.gedcom))
    people, unions = conv.convert_all()
    meta = {'title': args.title, 'subtitle': '', 'root': people[0]['id'] if people else None,
            'hideLiving': True, 'families': {}}

    if args.merge and Path(args.merge).exists():
        old = json.loads(Path(args.merge).read_text('utf-8'))
        meta = {**meta, **old.get('meta', {})}
        olds = {p['id']: p for p in old.get('people', [])}
        for p in people:
            a = olds.get(p['id'], {})
            for key in KEEP:
                if key in a:
                    if key == 'stories':
                        seen = {x.get('text') for x in p.get('stories', [])}
                        p['stories'] = p.get('stories', []) + [x for x in a['stories'] if x.get('text') not in seen]
                    else:
                        p[key] = a[key]
        for key, l in old.get('places', {}).items():
            if key in conv.places and 'lat' in l:
                conv.places[key].update(lat=l['lat'], lon=l['lon'])

    if args.geocode:
        geocode(conv.places, Path(__file__).with_name('geocache.json'))

    result = {'meta': meta, 'places': conv.places, 'people': people, 'unions': unions}
    Path(args.output).parent.mkdir(parents=True, exist_ok=True)
    Path(args.output).write_text(json.dumps(result, ensure_ascii=False, indent=1), 'utf-8')
    without = sum(1 for l in conv.places.values() if 'lat' not in l)
    print(f'{len(people)} people, {len(unions)} unions, {len(conv.places)} places '
          f'({without} without coordinates) -> {args.output}', file=sys.stderr)


if __name__ == '__main__':
    main()
