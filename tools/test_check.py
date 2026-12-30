#!/usr/bin/env python3
"""Test of the completeness computed by tools/check.py: python tools/test_check.py"""
import sys

from check import completeness, facts, filter_people

ko = 0


def same(what, a, b):
    global ko
    if a != b:
        ko += 1
        print(f'ERROR: {what}: {a!r} instead of {b!r}')


RECORD = {'source': 'AD99, births 1850', 'url': 'https://example.fr/1'}
father = {'id': 'x-jean-1850', 'firstName': 'Jean', 'surname': 'X', 'sex': 'M', 'occupation': 'Meunier',
        'birth': {'date': '1850', 'record': RECORD}, 'death': {'date': '1910'},
        'events': [{'type': 'census', 'date': '1906', 'record': {'source': 'AD99, 1906'}}, {'type': 'other', 'note': 'without date or place'}],
        'details': {'Signature': 'Signe'}}
mother = {'id': 'y-anne', 'firstName': 'Anne', 'surname': 'Y', 'sex': 'F'}
baby = {'id': 'x-paul-1880', 'firstName': 'Paul', 'surname': 'X', 'sex': 'M', 'birth': {'date': '1880-01'}, 'death': {'date': '1881'}}
living = {'id': 'x-lea', 'firstName': 'Léa', 'surname': 'X', 'living': True}
union = {'id': 'u', 'partners': ['x-jean-1850', 'y-anne'], 'marriage': {'date': '1875', 'witnesses': ['Z']}, 'children': ['x-paul-1880']}
D = {'people': [father, mother, baby, living], 'unions': [union]}
C = {c['id']: c for c in completeness(D)}

same('living people excluded', 'x-lea' in C, False)
same('dated or located facts', [q for q, _ in facts(father, [union])], ['birth', 'death', 'census 1906', 'marriage 1875'])
same('without record', C['x-jean-1850']['no_record'], ['death', 'marriage 1875'])
same('record without link', C['x-jean-1850']['no_link'], ['census 1906'])
same('missing for the father', C['x-jean-1850']['missing'], ['baptism', 'burial', 'residence', 'military', 'story'])
same('witnesses filled in', 'witnesses' in C['x-jean-1850']['filled'], True)
same('military not applicable to a woman', 'military' in C['y-anne']['missing'], False)
same('died in infancy', C['x-paul-1880']['missing'], ['baptism', 'burial', 'story'])
same('godparents expected if baptism known', 'godparents' in completeness({'people': [{**mother, 'baptism': {'date': '1850'}}]})[0]['missing'], True)
same('filter by family', [c['id'] for c in filter_people(completeness(D), 'x')], ['x-jean-1850', 'x-paul-1880'])
same('filter by id', [c['id'] for c in filter_people(completeness(D), 'y-anne')], ['y-anne'])
same('filter unknown', filter_people(completeness(D), 'zzz'), [])

print(f'=> {ko} error(s).')
sys.exit(1 if ko else 0)
