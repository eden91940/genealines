#!/usr/bin/env python3
"""Test de la complétude calculée par outils/verifier.py : python outils/tester_verifier.py"""
import sys

from verifier import completude, faits, filtrer

ko = 0


def egal(quoi, a, b):
    global ko
    if a != b:
        ko += 1
        print(f'ERREUR : {quoi} : {a!r} au lieu de {b!r}')


ACTE = {'source': 'AD99, naissances 1850', 'url': 'https://exemple.fr/1'}
pere = {'id': 'x-jean-1850', 'prenom': 'Jean', 'nom': 'X', 'sexe': 'M', 'profession': 'Meunier',
        'naissance': {'date': '1850', 'acte': ACTE}, 'deces': {'date': '1910'},
        'evenements': [{'type': 'recensement', 'date': '1906', 'acte': {'source': 'AD99, 1906'}}, {'type': 'autre', 'note': 'sans date ni lieu'}],
        'details': {'Signature': 'Signe'}}
mere = {'id': 'y-anne', 'prenom': 'Anne', 'nom': 'Y', 'sexe': 'F'}
bebe = {'id': 'x-paul-1880', 'prenom': 'Paul', 'nom': 'X', 'sexe': 'M', 'naissance': {'date': '1880-01'}, 'deces': {'date': '1881'}}
vivant = {'id': 'x-lea', 'prenom': 'Léa', 'nom': 'X', 'vivant': True}
union = {'id': 'u', 'conjoints': ['x-jean-1850', 'y-anne'], 'mariage': {'date': '1875', 'temoins': ['Z']}, 'enfants': ['x-paul-1880']}
D = {'personnes': [pere, mere, bebe, vivant], 'unions': [union]}
C = {c['id']: c for c in completude(D)}

egal('vivants exclus', 'x-lea' in C, False)
egal('faits datés ou situés', [q for q, _ in faits(pere, [union])], ['naissance', 'deces', 'recensement 1906', 'mariage 1875'])
egal('sans acte', C['x-jean-1850']['sans_acte'], ['deces', 'mariage 1875'])
egal('acte sans lien', C['x-jean-1850']['sans_lien'], ['recensement 1906'])
egal('manquants du père', C['x-jean-1850']['manquants'], ['baptême', 'inhumation', 'résidence', 'militaire', 'anecdote'])
egal('témoins remplis', 'témoins' in C['x-jean-1850']['remplis'], True)
egal('militaire sans objet pour une femme', 'militaire' in C['y-anne']['manquants'], False)
egal('mort en bas âge', C['x-paul-1880']['manquants'], ['baptême', 'inhumation', 'anecdote'])
egal('parrains attendus si baptême connu', 'parrains' in completude({'personnes': [{**mere, 'bapteme': {'date': '1850'}}]})[0]['manquants'], True)
egal('filtre par famille', [c['id'] for c in filtrer(completude(D), 'x')], ['x-jean-1850', 'x-paul-1880'])
egal('filtre par id', [c['id'] for c in filtrer(completude(D), 'y-anne')], ['y-anne'])
egal('filtre inconnu', filtrer(completude(D), 'zzz'), [])

print(f'=> {ko} erreur(s).')
sys.exit(1 if ko else 0)
