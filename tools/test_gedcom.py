#!/usr/bin/env python3
"""Test of the GEDCOM import: python tools/test_gedcom.py. Everyone here is invented."""
import json
import os
import subprocess
import sys
import tempfile
from datetime import date
from pathlib import Path

from gedcom2json import convert, read_date

ko, TODAY, TOOLS = 0, date(2026, 12, 31), Path(__file__).parent


def same(what, a, b):
    global ko
    if a != b:
        ko += 1
        print(f'ERROR: {what}: {a!r} instead of {b!r}')


def load(body, old=None, encoding='utf-8', char='UTF-8'):
    with tempfile.TemporaryDirectory() as d:
        f = Path(d) / 'x.ged'
        text = f'0 HEAD\n1 CHAR {char}\n{body.strip()}\n0 TRLR\n'
        f.write_bytes(text.encode(encoding))
        data, conv = convert(f, old, today=TODAY)
        return data, {p['gedcom']: p for p in data['people']}, conv


# Dates
for raw, expected in {
    '12 MAR 1802': ('1802-03-12', ''), 'mar 1802': ('1802-03', ''), 'ABT 1750': ('~1750', ''), 'BEF 1750': ('<1750', ''), 'AFT 1750': ('>1750', ''), '800': ('0800', ''),
    'BET 1800 AND 1810': ('~1800', 'BET 1800 AND 1810'), 'FROM 1900 TO 1910': ('1900', 'FROM 1900 TO 1910'),
    '@#DFRENCH R@ 12 VEND 8': ('1799-10-04', '@#DFRENCH R@ 12 VEND 8'), '@#DFRENCH R@ 3 COMP 2': ('1794-09-19', '@#DFRENCH R@ 3 COMP 2'), 'FRENCH_R 18 BRUM 8': ('1799-11-09', 'FRENCH_R 18 BRUM 8'),
    '@#DJULIAN@ 25 OCT 1917': ('1917-11-07', '@#DJULIAN@ 25 OCT 1917'), '11 FEB 1699/00': ('1700-02-11', '11 FEB 1699/00'),
    '31 FEB 1800': ('~1800', '31 FEB 1800'), '12/03/1802': ('~1802', '12/03/1802'), '(unknown)': (None, '(unknown)'), '@#DHEBREW@ 1 TSH 5700': (None, '@#DHEBREW@ 1 TSH 5700'), '': (None, ''),
}.items():
    same(f'date {raw}', read_date(raw)[:2], expected)

FAMILY = '''
0 @I1@ INDI
1 NAME Élise Anne /Béral/
2 SOUR @S1@
3 PAGE p. 5
1 NAME Lisette /Béral/
1 SEX F
1 BIRT
2 DATE BET 1850 AND 1852
2 PLAC Lyon, Rhône, France
3 MAP
4 LATI N45.76
4 LONG E4.83
2 SOUR @S1@
3 PAGE no. 12, https://example.org/1
3 DATA
4 TEXT Copied text
1 DEAT Y
1 OCCU Baker
1 OCCU Mayor
2 DATE 1890
1 CENS
2 DATE 1886
1 EDUC Convent school
1 _ODD thing
1 NOTE One
2 CONT two
2 CONC  three
1 FAMS @F1@
0 @I2@ INDI
1 NAME Jean /Morel/
1 SEX M
1 FAMS @F1@
0 @I3@ INDI
1 NAME Paul /Morel/
1 BIRT
2 PLAC Lyon, Rhône, France
1 FAMC @F1@
0 @F1@ FAM
1 HUSB @I2@
1 WIFE @I1@
1 CHIL @I3@
1 CHIL @I99@
1 MARR
2 DATE 1 JAN 1870
2 SOUR Town hall
1 DIV Y
0 @S1@ SOUR
1 TITL Parish register
'''
data, P, conv = load(FAMILY)
e = P['I1']
same('ids', [p['id'] for p in data['people']], ['beral-elise-1850', 'morel-jean', 'morel-paul'])
same('root', data['meta']['root'], 'beral-elise-1850')
same('birth', e['birth'], {'date': '~1850', 'place': 'lyon-rhone-france', 'note': 'GEDCOM: BET 1850 AND 1852', 'transcription': 'Copied text',
                          'record': {'source': 'Parish register', 'reference': 'no. 12, https://example.org/1', 'url': 'https://example.org/1'}})
same('sources', e['sources'], [{'title': 'Parish register — p. 5'}])
same('occupation', (e['occupation'], [(x['type'], x.get('note')) for x in e['events']]), ('Baker', [('occupation', 'Mayor'), ('census', None)]))
same('details', e['details'], {'Education': 'Convent school', 'Also known as': 'Lisette Béral'})
same('note', e['stories'][0]['text'], 'One\ntwo three')
same('left out, but said', dict(conv.left_out), {'_ODD': 1})
u = data['unions'][0]
same('union', (u['id'], u['partners'], u['children']), ('u-morel-jean--beral-elise-1850', ['morel-jean', 'beral-elise-1850'], ['morel-paul']))
same('marriage and divorce', (u['marriage'], u['divorce']), ({'date': '1870-01-01', 'record': {'source': 'Town hall'}}, {}))
same('coordinates', data['places']['lyon-rhone-france']['lat'], 45.76)
same('nobody living: the relatives are too old', [i for i, p in P.items() if p.get('living')], [])

# The living: when in doubt, living
for what, facts, expected in [
    ('no birth at all', '', True), ('birth without a date', '1 BIRT\n2 PLAC Lyon', True), ('about 1990', '1 BIRT\n2 DATE ABT 1990', True), ('exactly 1990', '1 BIRT\n2 DATE 3 MAR 1990', True),
    ('between 1920 and 1940', '1 BIRT\n2 DATE BET 1920 AND 1940', True), ('after 1900', '1 BIRT\n2 DATE AFT 1900', True), ('unreadable', '1 BIRT\n2 DATE (in the war)', True), ('100 years old', '1 BIRT\n2 DATE 1926', True),
    ('baptised in 1980', '1 CHR\n2 DATE 1980', True), ('1870', '1 BIRT\n2 DATE 1870', False), ('before 1800', '1 BIRT\n2 DATE BEF 1800', False), ('census of 1900', '1 CENS\n2 DATE 1900', False),
    ('dead, without a date', '1 BIRT\n2 DATE 1990\n1 DEAT Y', False), ('buried', '1 BURI\n2 PLAC Lyon', False),
]:
    same(f'living: {what}', load(f'0 @I1@ INDI\n1 NAME A /B/\n{facts}')[1]['I1'].get('living', False), expected)
same('no birth year in the id of someone living', load('0 @I1@ INDI\n1 NAME Zoé /Bœuf/\n1 BIRT\n2 DATE 1990')[1]['I1']['id'], 'boeuf-zoe')
wrong = load('0 @I1@ INDI\n1 NAME A /B/\n1 BIRT\n2 DATE 1950\n0 @I2@ INDI\n1 NAME C /B/\n1 BIRT\n2 DATE 1890\n0 @F1@ FAM\n1 HUSB @I1@\n1 CHIL @I2@')[1]
same('a wrong date in a child does not reveal a living parent', wrong['I1'].get('living'), True)

# Several couples for one child: the one given as birth
two = '0 @I1@ INDI\n1 NAME A /B/\n1 FAMC @F1@\n2 PEDI adopted\n1 FAMC @F2@\n2 PEDI birth\n0 @I2@ INDI\n1 NAME C /D/\n0 @I3@ INDI\n1 NAME E /F/\n0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@\n0 @F2@ FAM\n1 HUSB @I3@\n1 CHIL @I1@'
d, _, c = load(two)
same('one filiation', ([u['children'] for u in d['unions']], len(c.dropped)), ([[], ['b-a']], 1))

# Same names, other alphabets
d = load('0 @I1@ INDI\n1 NAME A /B/\n0 @I2@ INDI\n1 NAME A /B/\n0 @I3@ INDI\n1 NAME Анна /Иванова/\n1 BIRT\n2 PLAC Москва\n1 RESI\n2 PLAC Казань')[0]
same('unique ids', [p['id'] for p in d['people']], ['b-a', 'b-a-2', 'person'])
same('places in another alphabet', [l['name'] for l in d['places'].values()], ['Москва', 'Казань'])

# Character sets
for encoding, char in (('utf-8-sig', 'UTF-8'), ('utf-16', 'UNICODE'), ('utf-16-le', 'UNICODE'), ('cp1252', 'ANSI'), ('mac_roman', 'MACINTOSH'), ('cp850', 'IBMPC'), ('utf-8', 'ANSEL')):
    same(f'characters {encoding}', load('0 @I1@ INDI\n1 NAME Élise /Béral/', encoding=encoding, char=char)[1]['I1']['firstName'], 'Élise')
same('characters ANSEL', load('0 @I1@ INDI\n1 NAME \xe2Elise /Gro\xcf \xe8Uber \xa5/', encoding='latin-1', char='ANSEL')[1]['I1']['surname'], 'GROSS ÜBER Æ')
try:
    load('')
    same('empty file', 'accepted', 'refused')
except ValueError:
    pass

# A second import: ids and manual additions stay, even after a correction in the software
data['people'][0].update(photos=[{'file': 'x'}], stories=[*data['people'][0]['stories'], {'text': 'By hand'}])
data['places']['lyon-rhone-france'].update(country='FR', lat=1)
again, Q, _ = load(FAMILY.replace('BET 1850 AND 1852', '1849'), old=json.loads(json.dumps(data)))
same('id kept', Q['I1']['id'], 'beral-elise-1850')
same('additions kept', (Q['I1']['photos'], [x['text'] for x in Q['I1']['stories']]), ([{'file': 'x'}], ['One\ntwo three', 'By hand']))
same('place kept', (again['places']['lyon-rhone-france']['country'], again['places']['lyon-rhone-france']['lat']), ('FR', 1))
_, R, _ = load('0 @I1@ INDI\n1 NAME Zoe /Autre/\n1 BIRT\n2 DATE 1870', old=json.loads(json.dumps(data)))
same('numbers changed in the software: no story for a stranger', 'photos' in R['I1'], False)
before = {'meta': {'root': 'I1'}, 'people': [{'id': 'I1', 'firstName': 'Élise Anne', 'surname': 'BÉRAL', 'stories': [{'text': 'Old'}]}]}
m, S, _ = load(FAMILY, old=before)
same('file imported before 2.5.0', (m['meta']['root'], S['I1']['id'], S['I1']['stories'][-1]['text']), ('beral-elise-1850', 'beral-elise-1850', 'Old'))
died = load('0 @I1@ INDI\n1 NAME A /B/\n1 DEAT Y', old={'people': [{'id': 'b-a', 'gedcom': 'I1', 'firstName': 'A', 'surname': 'B', 'living': True}]})[1]['I1']
same('died since the first import', 'living' in died, False)

# The commands of the README, one after the other: the import passes the check
with tempfile.TemporaryDirectory() as d:
    f = Path(d) / 'my tree.ged'
    f.write_text('0 HEAD\n1 CHAR UTF-8' + FAMILY + '0 TRLR\n', 'utf-8')
    for args in (['gedcom2json.py', f, '-o', Path(d) / 'smith-jones' / 'family-smith-jones.json'], ['check.py', Path(d) / 'smith-jones' / 'family-smith-jones.json']):
        r = subprocess.run([sys.executable, TOOLS / args[0], *args[1:]], capture_output=True, text=True, encoding='utf-8', env={**os.environ, 'PYTHONIOENCODING': 'utf-8'})
        same(f'{args[0]}: {r.stdout}{r.stderr}', r.returncode, 0)

print(f'=> {ko} error(s).')
sys.exit(1 if ko else 0)
