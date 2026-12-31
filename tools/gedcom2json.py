#!/usr/bin/env python3
"""
Converts a GEDCOM export (Geneanet, Heredis, Ancestris, Gramps, MyHeritage…) to
family-<tree>.json, the format read by the site.

Usage:
    python tools/gedcom2json.py my-tree.ged -o public/trees/valmont-keller/family-valmont-keller.json
    python tools/gedcom2json.py my-tree.ged -o public/trees/valmont-keller/family-valmont-keller.json --merge public/trees/valmont-keller/family-valmont-keller.json
    python tools/gedcom2json.py my-tree.ged -o public/trees/valmont-keller/family-valmont-keller.json --geocode

--merge      keeps what was added by hand in the existing JSON
             (stories, heir, house, photos, family, nickname, coordinates of the places, meta), and the ids.
--geocode    looks up the coordinates of places without latitude/longitude through OpenStreetMap
             Nominatim (1 request per second, results cached in tools/geocache.json).

Anyone without a known death who may have been born less than 100 years ago is marked "living", and so is
anyone of whom nothing says when they lived. What the site has no field for is listed at the end, never dropped in silence.

No dependency: Python 3.9+ is enough. Test: python tools/test_gedcom.py
"""
import argparse
import json
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
from collections import Counter
from datetime import date, timedelta
from pathlib import Path

from serve import FIRST

MONTHS = {m: i + 1 for i, m in enumerate(
    ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'])}
REPUBLICAN = {m: i for i, m in enumerate(
    ['VEND', 'BRUM', 'FRIM', 'NIVO', 'PLUV', 'VENT', 'GERM', 'FLOR', 'PRAI', 'MESS', 'THER', 'FRUC', 'COMP'])}
NEW_YEAR = [22, 22, 22, 23, 22, 22, 22, 23, 23, 23, 23, 24, 23, 23]  # 1 Vendémiaire, in September, years 1 to 14
EVENTS = {'BIRT': 'birth', 'CHR': 'baptism', 'BAPM': 'baptism', 'DEAT': 'death', 'BURI': 'burial', 'CREM': 'burial'}
OTHERS = {'OCCU': 'occupation', 'RESI': 'residence', 'CENS': 'census', 'MILI': 'military', '_MILT': 'military', 'EMIG': 'emigration',
          'IMMI': 'emigration', 'NATU': 'naturalisation', 'GRAD': 'other', 'RETI': 'other', 'EVEN': 'other', 'FACT': 'other'}
DETAILS = {'TITL': 'Title', 'EDUC': 'Education', 'RELI': 'Religion', 'DSCR': 'Description', 'NATI': 'Nationality'}
COUPLE = {'MARR': 'marriage', 'DIV': 'divorce', 'MARC': 'contract'}
# Links and technical data: nothing to report when they are left out
SILENT = set('NAME SEX FAMS FAMC HUSB WIFE CHIL NCHI CHAN CREA RIN REFN UID _UID EXID AFN RFN RESN SUBM NOTE SNOTE SOUR'.split())
LIFETIME = 100  # years: the same limit as in DATA.md, "living"


# ---------- Reading GEDCOM ----------

class Node:
    __slots__ = ('level', 'xref', 'tag', 'value', 'children')

    def __init__(self, level, xref, tag, value):
        self.level, self.xref, self.tag, self.value, self.children = level, xref, tag, value, []

    def firstOne(self, *tags):
        return next((e for e in self.children if e.tag in tags), None)

    def allOf(self, *tags):
        return [e for e in self.children if e.tag in tags]

    def of(self, *tags):
        """Text of the first child with this tag, or an empty string."""
        e = self.firstOne(*tags)
        return e.text().strip() if e else ''

    def text(self):
        """Value with its CONC/CONT lines joined."""
        s = self.value or ''
        for e in self.children:
            if e.tag == 'CONC':
                s += e.value or ''
            elif e.tag == 'CONT':
                s += '\n' + (e.value or '')
        return s.replace('@@', '@')


# ANSEL, the character set of older GEDCOM files: accents are written before their letter
ANSEL = dict(zip(b'\xa1\xa2\xa3\xa4\xa5\xa6\xa8\xaa\xac\xad\xb1\xb2\xb3\xb4\xb5\xb6\xb8\xb9\xba\xbc\xbd\xc3\xc5\xc6\xcf', 'ŁØĐÞÆŒ·®ƠƯłøđþæœı£ðơư©¿¡ß'))
ACCENTS = dict(zip(range(0xE0, 0xF9), '\u0309\u0300\u0301\u0302\u0303\u0304\u0306\u0307\u0308\u030c\u030a\ufe20\ufe21\u0315\u030b\u0310\u0327\u0328\u0323\u0324\u0325\u0333\u0332\u0326\u031c'))


def decode_ansel(raw):
    out, waiting = [], ''
    for b in raw:
        if b in ACCENTS:
            waiting += ACCENTS[b]
        else:
            out.append((chr(b) if b < 0x80 else ANSEL.get(b, '\ufffd')) + waiting)
            waiting = ''
    return unicodedata.normalize('NFC', ''.join(out))


def decode(raw):
    if raw[:2] in (b'\xff\xfe', b'\xfe\xff'):
        return raw.decode('utf-16')
    if raw[:4] in (b'0\0 \0', b'\x000\0 '):  # UTF-16 without its mark
        return raw.decode('utf-16-le' if raw[1] == 0 else 'utf-16-be')
    try:  # many programs write UTF-8 whatever they announce
        return raw.decode('utf-8-sig')
    except UnicodeDecodeError:
        m = re.search(rb'^\s*1\s+CHAR\s+(\S+)', raw, re.M)
        said = m[1].decode('ascii', 'replace').upper() if m else ''
    if said == 'ANSEL':
        return decode_ansel(raw)
    return raw.decode({'MACINTOSH': 'mac_roman', 'IBMPC': 'cp850', 'MSDOS': 'cp850'}.get(said, 'cp1252'), 'replace')


def read_gedcom(path):
    roots, stack = [], []
    motive = re.compile(r'^\s*(\d+)\s+(@[^@]+@\s+)?(\S+)\s?(.*)$')
    for line in re.split(r'\r\n|\n|\r', decode(Path(path).read_bytes())):
        m = motive.match(line)
        if not m:
            # A note cut in the middle by a careless program: the end belongs to the line above
            if stack and line.strip():
                stack[-1].value += '\n' + line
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


def is_ref(v):
    return bool(re.fullmatch(r'\s*@[^@#]+@\s*', v or ''))


def republican(day, month, yr):
    """Gregorian date of a day of the French Republican calendar."""
    return date(1791 + yr, 9, NEW_YEAR[yr - 1]) + timedelta(days=30 * month + day - 1)


def julian(day, month, yr):
    """Gregorian date of a day of the Julian calendar."""
    a = (14 - month) // 12
    y, m = yr + 4800 - a, month + 12 * a - 3
    return date.fromordinal(day + (153 * m + 2) // 5 + 365 * y + y // 4 - 32083 - 1721425)


def one_date(d, calendar=''):
    """'12 MAR 1802' → ('1802-03-12', True). False: something was left out, or worked out from another calendar. (None, False): unreadable."""
    try:
        if 'FRENCH' in calendar:
            m = re.fullmatch(r'(?:(\d{1,2}) )?(?:([A-Z]{4}) )?(\d{1,2})', d)
            yr = int(m[3])
            if m[2] and m[1]:
                return republican(int(m[1]), REPUBLICAN[m[2]], yr).isoformat(), False
            if m[2]:
                return republican(1, REPUBLICAN[m[2]], yr).isoformat()[:7], False
            return str(1791 + yr), False
        if calendar and 'GREGORIAN' not in calendar and 'JULIAN' not in calendar:
            return None, False
        m = re.fullmatch(r'(?:(\d{1,2}) )?(?:([A-Z]{3}) )?(\d{3,4})(/\d{2,4})?', d)
        if m and (not m[2] or m[2] in MONTHS) and (m[2] or not m[1]):
            yr, month, day = int(m[3]) + bool(m[4]), MONTHS.get(m[2]), int(m[1] or 0)  # 1699/00: the year began in March
            if day and 'JULIAN' in calendar:
                return julian(day, month, yr).isoformat(), False
            if day:
                date(yr, month, day)
            return f'{yr:04d}' + (f'-{month:02d}' if month else '') + (f'-{day:02d}' if day else ''), not m[4]
    except (TypeError, ValueError, KeyError, IndexError):
        pass
    m = re.search(r'(?<!\d)(\d{4})(?!\d)', d)
    return (None if not m or calendar or 'B.C' in d or 'BCE' in d else m[1]), False


def read_date(raw):
    """(date for the site, remark, latest year it can mean).

    '12 MAR 1802' → '1802-03-12'; 'ABT 1750' → '~1750'; 'BEF 1750' → '<1750'. The remark quotes the file when the date says less than it.
    """
    raw = (raw or '').strip()
    if not raw:
        return None, '', None
    d = re.sub(r'\([^)]*\)', '', raw.upper())
    calendar = (re.search(r'@#D([^@]*)@', d) or ['', ''])[1] or (re.search(r'\b(FRENCH_R|JULIAN|HEBREW)\b', d) or ['', ''])[1]
    d = re.sub(r'@#D[^@]*@|\b(FRENCH_R|JULIAN|HEBREW|GREGORIAN)\b', '', d)
    d = re.sub(r'\s+', ' ', d).strip()
    m = re.match(r'(ABT|EST|CAL|INT|BEF|AFT|BET|FROM|TO)\b\.?\s?', d)
    word, d = (m[1], d[m.end():]) if m else ('', d)
    prefix = {'ABT': '~', 'EST': '~', 'CAL': '~', 'BET': '~', 'INT': '~', 'BEF': '<', 'TO': '<', 'AFT': '>'}.get(word, '')
    start, *end = re.split(r' (?:AND|TO) ', d) if word in ('BET', 'FROM') else [d]
    iso, exact = one_date(start.strip(), calendar)
    if not iso:
        return None, raw, None
    last = one_date(end[0].strip(), calendar)[0] if end else None
    latest = None if word in ('AFT', 'FROM') and not last else int((last or iso)[:4]) + (10 if prefix == '~' else 0)
    if not exact and not calendar and not prefix and not re.fullmatch(r'(\d{1,2} )?([A-Z]{3} )?\d{3,4}/\d{2,4}', start):
        prefix = '~'
    faithful = exact and not end and word != 'INT' and '(' not in raw
    return prefix + iso, '' if faithful else raw, latest


# Letters that lose their accent, or their whole self, without this
LETTERS = str.maketrans({'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'ø': 'o', 'ł': 'l', 'đ': 'd', 'ð': 'd', 'þ': 'th', 'ı': 'i'})


def slug(s):
    s = s.lower().translate(LETTERS)
    s = unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')[:60].strip('-')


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
    def __init__(self, roots, places=(), today=None):
        """places: those of an existing file, whose keys are kept."""
        self.indis = {n.xref: n for n in roots if n.tag == 'INDI'}
        self.fams = {n.xref: n for n in roots if n.tag == 'FAM'}
        self.notes = {n.xref: n.text() for n in roots if n.tag in ('NOTE', 'SNOTE') and n.xref}
        self.sources = {n.xref: n for n in roots if n.tag == 'SOUR' and n.xref}
        self.places, self.keys = {}, {l.get('complete'): k for k, l in dict(places).items()}
        self.year = (today or date.today()).year
        self.latest, self.ids, self.left_out, self.unknown = {}, {}, Counter(), 0
        self.found = {}

    def unique(self, base, used):
        key, n = base, 1
        while key in used:
            n += 1
            key = f'{base}-{n}'
        return key

    def place(self, evt):
        full_name = evt.of('PLAC')
        if not full_name:
            return None
        pieces = [x.strip() for x in full_name.split(',') if x.strip()]
        key = self.keys.get(full_name)
        if not key:
            # Same place written "Saint-Jean" and "Saint Jean": one entry. Names in another alphabet leave nothing to compare.
            key = slug(full_name)
            if not key or key in self.places and len(key) > 55:
                key = self.unique(key or 'place', {*self.places, *self.keys.values()})
            self.keys[full_name] = key
        l = self.places.setdefault(key, {'name': pieces[0] if pieces else full_name, 'detail': ', '.join(pieces[1:]), 'complete': full_name})
        m = evt.firstOne('PLAC').firstOne('MAP')
        if m and 'lat' not in l:
            lat, lon = coord(m.of('LATI')), coord(m.of('LONG'))
            if lat is not None and lon is not None:
                l['lat'], l['lon'] = lat, lon
        return key

    def source(self, s):
        """Citation → (title, page, link, text copied from the record)."""
        cited = self.sources.get(ref(s.value)) if is_ref(s.value) else None
        title = (cited.of('TITL') or cited.of('ABBR') or cited.of('TEXT')) if cited else '' if is_ref(s.value) else s.text().strip()
        page, data = s.of('PAGE'), s.firstOne('DATA')
        everywhere = ' '.join([page, title, s.of('WWW', '_LINK', '_URL'), cited.of('WWW', '_LINK', '_URL') if cited else ''])
        url = re.search(r'https?://[^\s<>"]+', everywhere)
        return title, page, url[0] if url else '', (data.of('TEXT') if data else '') or s.of('TEXT')

    def source_list(self, nodes):
        out = []
        for s in nodes:
            title, page, url, _ = self.source(s)
            e = {'title': ' — '.join(x for x in (title, page) if x) or url, **({'url': url} if url else {})}
            if e['title'] and e not in out:
                out.append(e)
        return out

    def event(self, evt, more):
        """An event of the site. Sources after the first one go to the list more."""
        dt, remark, latest = read_date(evt.of('DATE'))
        e = {}
        if dt:
            e['date'] = dt
        place = self.place(evt)
        if place:
            e['place'] = place
        for tag, key in (('AGE', 'age'), ('CAUS', 'cause')):
            if evt.of(tag):
                e[key] = evt.of(tag)
        note = '\n'.join(x for x in (self.note(evt), remark and f'GEDCOM: {remark}') if x)
        if note:
            e['note'] = note
        first, *others = evt.allOf('SOUR') or [None]
        if first:
            title, page, url, copied = self.source(first)
            if title or page or url:
                e['record'] = {'source': title or page or url, **({'reference': page} if title and page else {}), **({'url': url} if url else {})}
            if copied:
                e['transcription'] = copied
        more += others
        return e, latest

    def note(self, n):
        pieces = [self.notes.get(ref(x.value), '') if is_ref(x.value) else x.text() for x in n.allOf('NOTE', 'SNOTE')]
        return '\n'.join(x for x in pieces if x).strip()

    def report(self, n, *known):
        self.left_out.update(x.tag for x in n.children if x.tag not in SILENT and not any(x.tag in k for k in known))

    def person(self, xref, n):
        names = n.allOf('NAME')
        married = next((x for x in names[1:] if x.of('TYPE').lower() == 'married'), None)

        def split(x):
            m = re.match(r'^(.*?)/(.*?)/(.*)$', x.value or '')
            first, last = ((m[1] + m[3]).strip(), m[2].strip()) if m else ((x.value or '').strip(), '')
            return re.sub(r'\s+', ' ', x.of('GIVN') or first), x.of('SURN') or last

        firstName, name = split(names[0]) if names else ('', '')
        sex = n.of('SEX')[:1].upper()
        p = {'id': xref, 'gedcom': xref, 'firstName': firstName, 'surname': name.upper(),
             'sex': sex if sex in ('M', 'F') else 'X', 'family': name.upper() or 'UNKNOWN'}
        if names and names[0].of('NICK'):
            p['nickname'] = names[0].of('NICK')
        marriedName = (split(married)[1] if married else '') or (names[0].of('_MARNM') if names else '')
        if marriedName:
            p['marriedName'] = marriedName.upper()
        details = {DETAILS[x.tag]: x.text().strip() for x in n.children if x.tag in DETAILS and x.value}
        aliases = [' '.join(split(x)).strip() for x in names[1:] if x is not married]
        if aliases:
            details['Also known as'] = ', '.join(aliases)
        if details:
            p['details'] = details

        sources, bounds = n.allOf('SOUR') + [s for x in names for s in x.allOf('SOUR')], []
        for tag, key in EVENTS.items():
            for ev in n.allOf(tag):
                e, latest = self.event(ev, sources)
                if key in ('birth', 'baptism') or latest:
                    bounds.append(latest)
                if e and key not in p:
                    p[key] = e
                elif e:  # a second version of the same event: kept, as a remark
                    p.setdefault('events', []).append({'type': 'other', **e, 'note': f'{key} (2)' + (f": {e['note']}" if e.get('note') else '')})
        for ev in n.children:
            if ev.tag not in OTHERS:
                continue
            e, latest = self.event(ev, sources)
            bounds.append(latest)
            what = ' '.join(x for x in (ev.of('TYPE'), (ev.value or '').strip()) if x and x != 'Y')
            if ev.tag == 'OCCU' and what and 'occupation' not in p:
                p['occupation'] = what
                if not e:
                    continue
            if what:
                e['note'] = '\n'.join(x for x in (what, e.get('note')) if x)
            if e:
                p.setdefault('events', []).append({'type': OTHERS[ev.tag], **e})
        note = self.note(n)
        if note:
            p['stories'] = [{'title': 'Notes', 'text': note}]
        sources = self.source_list(sources)
        if sources:
            p['sources'] = sources
        self.report(n, EVENTS, OTHERS, DETAILS)
        self.latest[xref] = min((b for b in bounds if b), default=None)
        return p

    def union(self, xref, f):
        u, sources = {'id': xref, 'partners': [], 'children': []}, []
        for x in f.allOf('HUSB', 'WIFE', 'CHIL'):
            who, where = ref(x.value), u['children' if x.tag == 'CHIL' else 'partners']
            if who in self.indis and who not in where:
                where.append(who)
        for tag, key in COUPLE.items():
            ev = f.firstOne(tag)
            if ev:
                e, latest = self.event(ev, sources)
                if e or tag != 'MARC':
                    u[key] = e   # "1 DIV Y": divorced, without a date
                for c in u['partners'] if latest else []:
                    self.latest[c] = min(self.latest[c] or latest, latest)
        note = '\n'.join(x for x in (self.note(f), *(s['title'] for s in self.source_list(f.allOf('SOUR') + sources))) if x)
        if note:
            u['note'] = note
        self.report(f, COUPLE)
        return u

    def one_filiation(self, unions):
        """A child belongs to one union: the one given as "birth", otherwise the first. Returns the links left out."""
        by_child, out = {}, []
        for u in unions:
            for c in u['children']:
                by_child.setdefault(c, []).append(u)
        for c, us in by_child.items():
            if len(us) < 2:
                continue
            said = {ref(x.value): x.of('PEDI').lower() for x in self.indis[c].allOf('FAMC')}
            kept = next((u for u in us if said.get(u['id']) == 'birth'), None) or next((u for u in us if not said.get(u['id'])), us[0])
            for u in us:
                if u is not kept:
                    u['children'].remove(c)
                    out.append((c, u['partners']))
        return out

    def mark_living(self, people, unions):
        """Marks as living whoever has no known death and may have been born less than LIFETIME years ago.

        Without a date, the relatives tell: a parent is at least 12 years older than a child, a child at most 55 years younger than the mother, 70 than the father.
        """
        # A birth date in the file is never overruled by the relatives: one wrong date there must not reveal someone living
        last, known = self.latest, {p['id'] for p in people if re.match(r'[~<]?\d{4}', (p.get('birth') or {}).get('date', ''))}
        dead = {p['id'] for p in people if self.indis[p['id']].firstOne('DEAT', 'BURI', 'CREM')}
        changed = True
        while changed:
            changed = False
            for u in unions:
                limits = [(c, last[e], -12) for c in u['partners'] for e in u['children']] + [(e, last[c], 55 if self.indis[c].of('SEX')[:1].upper() == 'F' else 70) for c in u['partners'] for e in u['children']]
                for who, other, gap in limits:
                    if who not in known and other is not None and (last[who] is None or other + gap < last[who]):
                        last[who], changed = other + gap, True
        for p in people:
            if p['id'] not in dead and (last[p['id']] is None or last[p['id']] >= self.year - LIFETIME):
                p['living'] = True
                self.unknown += last[p['id']] is None

    def give_ids(self, people, unions, old=()):
        """Ids as in DATA.md. Someone already in the existing file keeps theirs, even if their name or birth was corrected since."""
        same = lambda a, b: slug(a.get('surname', '')) == slug(b.get('surname', '')) or slug(a.get('firstName', '')) == slug(b.get('firstName', ''))
        before = {p.get('gedcom') or p.get('id'): p for p in old}
        found = {p['gedcom']: before[p['gedcom']] for p in people if p['gedcom'] in before and same(p, before[p['gedcom']])}
        kept = {g: a['id'] for g, a in found.items() if re.fullmatch(r'[a-z0-9-]+', a['id'])}
        used = {*kept.values(), *(p.get('id') for p in old)}
        for p in people:
            if p['gedcom'] not in kept:
                yr = '' if p.get('living') else (re.search(r'\d{4}', (p.get('birth') or p.get('baptism') or {}).get('date', '')) or [''])[0]
                base = slug(' '.join(x for x in (p['surname'], *p['firstName'].split()[:1], yr) if x)) or 'person'
                kept[p['gedcom']] = self.unique(base, used)
                used.add(kept[p['gedcom']])
            p['id'] = kept[p['gedcom']]
        used = set()
        for u in unions:
            for key in ('partners', 'children'):
                u[key] = [kept[x] for x in u[key]]
            u['id'] = self.unique('u-' + '--'.join(u['partners'] or u['children'][:1]), used)
            used.add(u['id'])
        self.ids, self.found = kept, found

    def convert_all(self, old=()):
        people = [self.person(x, n) for x, n in self.indis.items()]
        unions = [self.union(x, f) for x, f in self.fams.items()]
        unions = [u for u in unions if u['partners'] or u['children']]
        self.mark_living(people, unions)      # with every link, before one filiation is chosen
        self.dropped = self.one_filiation(unions)
        unions = [u for u in unions if u['partners'] or u['children']]
        self.give_ids(people, unions, old)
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

KEEP = ('stories', 'heir', 'house', 'photos', 'photoConsent', 'otherTree', 'family', 'nickname', 'living')


def convert(path, old=None, title='Our family tree', today=None):
    """(data of the tree, converter). old: existing data whose manual additions are kept."""
    old = old or {}
    conv = Converter(read_gedcom(path), old.get('places', {}), today)
    if not conv.indis:
        raise ValueError(f'{path}: nobody in this file. Is it a GEDCOM export (.ged)?')
    people, unions = conv.convert_all(old.get('people', []))
    meta = {'title': title, 'subtitle': '', 'root': people[0]['id'], 'hideLiving': True, 'families': {}, **old.get('meta', {})}
    # Before 2.5.0, ids were the numbers of the GEDCOM file
    renamed = {a['id']: conv.ids[g] for g, a in conv.found.items()}
    meta['root'] = renamed.get(meta['root'], meta['root'])
    for field in ('unclesAunts', 'partners'):
        if field in meta:
            meta[field] = [renamed.get(x, x) for x in meta[field]]
    for p in people:
        a = conv.found.get(p['gedcom'], {})
        for key in KEEP:
            if key == 'stories' and a.get(key):
                seen = {x.get('text') for x in p.get('stories', [])}
                p['stories'] = p.get('stories', []) + [x for x in a['stories'] if x.get('text') not in seen]
            elif key == 'living' and conv.indis[p['gedcom']].firstOne('DEAT', 'BURI', 'CREM'):
                continue                      # died since
            elif key in a:
                p[key] = a[key]
    for key, l in old.get('places', {}).items():
        if key in conv.places:
            conv.places[key] = {**conv.places[key], **{k: v for k, v in l.items() if k in ('lat', 'lon', 'country', 'region')}}
    return {'meta': meta, 'places': conv.places, 'people': people, 'unions': unions}, conv


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('gedcom')
    ap.add_argument('-o', '--output', default=f'public/trees/{FIRST}/family-{FIRST}.json')
    ap.add_argument('--merge', help='existing JSON whose manual additions are kept')
    ap.add_argument('--geocode', action='store_true', help='complete the coordinates through OpenStreetMap')
    ap.add_argument('--title', default='Our family tree')
    args = ap.parse_args()

    old = json.loads(Path(args.merge).read_text('utf-8')) if args.merge and Path(args.merge).exists() else None
    try:
        result, conv = convert(args.gedcom, old, args.title)
    except (ValueError, OSError) as e:
        sys.exit(f'ERROR: {e}')
    if args.geocode:
        geocode(conv.places, Path(__file__).with_name('geocache.json'))
    Path(args.output).parent.mkdir(parents=True, exist_ok=True)
    Path(args.output).write_text(json.dumps(result, ensure_ascii=False, indent=1), 'utf-8')

    people, say = result['people'], lambda t: print(t, file=sys.stderr)
    without, name = sum(1 for l in conv.places.values() if 'lat' not in l), {p['id']: f"{p['firstName']} {p['surname']}" for p in people}
    say(f"{len(people)} people, {len(result['unions'])} unions, {len(conv.places)} places ({without} without coordinates) -> {args.output}")
    say(f"{sum(1 for p in people if p.get('living'))} marked living, {conv.unknown} of them because nothing says when they lived. Read this list again: python tools/check.py {args.output}")
    say(f"The tree starts from {name.get(result['meta']['root'], result['meta']['root'])}: to change it, meta.root in the file.")
    for c, partners in conv.dropped:
        say(f"warning: {name[conv.ids[c]]} is a child of several couples; the link to {' and '.join(name[conv.ids[x]] for x in partners) or 'one of them'} was left out.")
    if conv.left_out:
        say('Not imported, no field for it: ' + ', '.join(f'{t} ({n})' for t, n in conv.left_out.most_common()))


if __name__ == '__main__':
    main()
