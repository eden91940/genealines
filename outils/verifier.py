#!/usr/bin/env python3
"""
Vérifie un fichier famille.json avant publication (voir DATA.md).

Usage :
    python outils/verifier.py public/arbres/valmont-keller/famille-valmont-keller.json
    python outils/verifier.py public/arbres/valmont-keller/famille-valmont-keller.json --completude            # toutes les personnes
    python outils/verifier.py public/arbres/valmont-keller/famille-valmont-keller.json --completude KELLER   # une famille, ou un id

Erreurs  : empêchent un affichage correct (identifiant manquant, référence cassée, JSON invalide…).
Alertes  : incohérences probables à relire (dates impossibles, lieu sans coordonnées, vivant non marqué…).
           Les années estimées du plan sont contrôlées par outils/tester_annees.mjs (même calcul que le site, via node).
Complétude : par personne non vivante, les rubriques remplies et manquantes, les faits sans « acte » et les actes sans lien
           (voir AGENTS.md). Simple aide au travail : ne change jamais le code de sortie.
Code de sortie 1 s'il y a des erreurs.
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
TYPES = {'residence', 'recensement', 'profession', 'militaire', 'emigration', 'naturalisation', 'autre'}
ID = re.compile(r'[a-z0-9-]+')
COULEUR = re.compile(r'#[0-9a-fA-F]{6}')
PHOTO = re.compile(r'img/personnes/[a-z0-9-]+\.jpg')
POIDS_PHOTO = 500_000  # octets
PERSONNES_CITEES = ('parrain', 'marraine', 'declarant', 'officiant', 'notaire')


def annee(d):
    m = re.search(r'\d{4}', str(d or ''))
    return int(m.group()) if m else None


def faits(p, unions=()):
    """Faits datés ou situés d'une personne, unions comprises : [(intitulé, événement)]."""
    out = [(k, p[k]) for k in ('naissance', 'bapteme', 'deces', 'inhumation') if p.get(k)]
    out += [(f"{e.get('type', 'autre')} {e.get('date', '')}".strip(), e) for e in p.get('evenements', [])]
    out += [(f"{k} {u[k].get('date', '')}".strip(), u[k]) for u in unions for k in ('contrat', 'mariage', 'divorce') if u.get(k)]
    return [(quoi, e) for quoi, e in out if e.get('date') or e.get('lieu')]


def completude(data):
    """Pour chaque personne non vivante : rubriques remplies et manquantes, faits sans acte, actes sans lien.

    Une rubrique sans objet n'est pas comptée : militaire pour une femme, métier ou recensement d'un enfant mort
    avant 13 ans, témoins sans mariage connu, parrains sans baptême connu.
    """
    out = []
    for p in data.get('personnes', []):
        if p.get('vivant'):
            continue
        us = [u for u in data.get('unions', []) if p.get('id') in u.get('conjoints', [])]
        maries = [u['mariage'] for u in us if u.get('mariage')]
        bapteme, types = p.get('bapteme') or {}, {e.get('type') for e in p.get('evenements', [])}
        n, d = annee((p.get('naissance') or bapteme).get('date')), annee((p.get('deces') or {}).get('date'))
        r = {'naissance': p.get('naissance'), 'baptême': bapteme, 'décès': p.get('deces'), 'inhumation': p.get('inhumation')}
        if bapteme:
            r['parrains'] = bapteme.get('parrain') or bapteme.get('marraine')
        if not (n and d and d - n < 13):
            r['profession'] = p.get('profession') or 'profession' in types
            r['résidence'] = 'residence' in types
            r['recensement'] = 'recensement' in types
            if p.get('sexe') != 'F':
                r['militaire'] = 'militaire' in types
            r['signature'] = (p.get('details') or {}).get('Signature')
        if any(not u.get('nonMaries') for u in us):
            r['mariage'] = maries
        if maries:
            r['témoins'] = any(m.get('temoins') for m in maries)
        r['anecdote'] = p.get('anecdotes')
        fs = faits(p, us)
        out.append({
            'id': p.get('id'), 'famille': p.get('famille') or p.get('nom') or '',
            'nom': f"{p.get('prenom', '')} {p.get('nom', '')}",
            'remplis': [k for k, v in r.items() if v], 'manquants': [k for k, v in r.items() if not v],
            'sans_acte': [q for q, e in fs if not e.get('acte')],
            'sans_lien': [q for q, e in fs if e.get('acte') and not e['acte'].get('url')],
        })
    return out


def filtrer(fiches, filtre):
    f = (filtre or '').casefold()
    return [c for c in fiches if not f or f in (c['id'], c['famille'].casefold())]


def afficher_completude(data, filtre):
    fiches = filtrer(completude(data), filtre)
    if not fiches:
        print(f'Complétude : aucune personne non vivante pour « {filtre} » (attendu : un id ou un nom de famille).')
        return
    for c in sorted(fiches, key=lambda c: (-len(c['sans_acte']), -len(c['manquants']), c['id'])):
        print(f"{c['nom']} [{c['id']}] : {len(c['remplis'])}/{len(c['remplis']) + len(c['manquants'])} rubriques")
        for titre, cle in (('manque', 'manquants'), ('sans acte', 'sans_acte'), ('acte sans lien', 'sans_lien')):
            if c[cle]:
                print(f"    {titre} : {', '.join(c[cle])}")


def bilan_sources(data):
    """Une ligne pour tout le fichier ; ici chaque union n'est comptée qu'une fois."""
    fs = [f for p in data.get('personnes', []) if not p.get('vivant') for f in faits(p)]
    vivants = {p.get('id') for p in data.get('personnes', []) if p.get('vivant')}
    fs += [f for u in data.get('unions', []) if not vivants & set(u.get('conjoints', [])) for f in faits({}, [u])]
    sans_acte = sum(not e.get('acte') for _, e in fs)
    sans_lien = sum(bool(e.get('acte')) and not e['acte'].get('url') for _, e in fs)
    return f'{len(fs)} faits datés ou situés : {sans_acte} sans acte cité, {sans_lien} avec acte mais sans lien (détail : --completude).'


def donnees_cachees(octets):
    """True si un JPEG porte des métadonnées (Exif, XMP, IPTC, commentaire) : position GPS, appareil, auteur…"""
    i = 2
    while i + 4 <= len(octets) and octets[i] == 0xFF:
        marque = octets[i + 1]
        if marque == 0xDA:  # début de l'image : plus de métadonnées ensuite
            return False
        if marque in (0xE1, 0xED, 0xFE):
            return True
        i += 2 + int.from_bytes(octets[i + 2:i + 4], 'big')
    return False


def controler_photos(personnes, public, unions=()):
    """(erreurs, alertes) sur les photos citées (personnes et unions) et sur le dossier img/personnes, publié en entier."""
    erreurs, alertes, citees = [], [], set()
    par_id = {p.get('id'): p for p in personnes}
    for u in unions:
        sans = [c for c in u.get('conjoints', []) if (par_id.get(c) or {}).get('vivant') and par_id[c].get('accordPhotos') is not True]
        if u.get('photos') and sans:
            erreurs.append(f'{u.get("id")} : photo de couple, mais {", ".join(sans)} (vivant) n\'a pas d\'accord noté (« accordPhotos »), à retirer (fichier compris).')
    for p in [*personnes, *unions]:
        i = p.get('id')
        if 'photo' in p:
            erreurs.append(f'{i} : champ « photo » abandonné, utiliser la liste « photos » (outils/ajouter_photo.py).')
        if 'accordPhotos' in p and p['accordPhotos'] is not True:
            erreurs.append(f'{i} : « accordPhotos » vaut true, ou s\'enlève.')
        if p.get('photos') and p.get('vivant') and p.get('accordPhotos') is not True:
            erreurs.append(f'{i} : photo d\'une personne vivante sans accord noté (« accordPhotos »), à retirer (fichier compris).')
        for f in p.get('photos', []):
            nom = str(f.get('fichier', ''))
            if not PHOTO.fullmatch(nom):
                erreurs.append(f'{i} : photo « {nom} » : chemin attendu img/personnes/<id>-<n>.jpg.')
                continue
            if f.get('date') and not DATE.match(str(f['date'])):
                erreurs.append(f'{i} : date « {f["date"]} » (photo {nom}) au mauvais format.')
            if not f.get('legende'):
                alertes.append(f'{i} : photo {nom} sans légende.')
            if nom not in citees and not (public / nom).is_file():
                erreurs.append(f'{i} : photo {nom} introuvable.')
            citees.add(nom)
    dossier = public / 'img' / 'personnes'
    for f in sorted(dossier.iterdir()) if dossier.is_dir() else []:
        nom, octets = f'img/personnes/{f.name}', f.read_bytes()
        if nom not in citees:
            alertes.append(f'{nom} : publié mais cité par aucune fiche ni union.')
        if octets[:2] != b'\xff\xd8':
            erreurs.append(f'{nom} : ce n\'est pas une image JPEG.')
        elif donnees_cachees(octets):
            erreurs.append(f'{nom} : données cachées (position GPS, appareil…), à repasser par outils/ajouter_photo.py.')
        if len(octets) > POIDS_PHOTO:
            erreurs.append(f'{nom} : {len(octets) // 1000} ko, {POIDS_PHOTO // 1000} au plus.')
    return erreurs, alertes


def main(chemin, detail=False, filtre=''):
    erreurs, alertes = [], []
    err, alt = erreurs.append, alertes.append
    try:
        data = json.loads(Path(chemin).read_text('utf-8'))
    except json.JSONDecodeError as e:
        print(f'ERREUR : JSON invalide ligne {e.lineno}, colonne {e.colno} : {e.msg}')
        return 1

    lieux = data.get('lieux', {})
    personnes = data.get('personnes', [])
    unions = data.get('unions', [])
    meta = data.get('meta', {})

    ids = Counter(p.get('id') for p in personnes)
    for i, n in ids.items():
        if not i:
            err('Une personne n\'a pas d\'« id ».')
        elif n > 1:
            err(f'Identifiant en double : {i} ({n} fois)')
    # Identifiants et couleurs entrent tels quels dans la page et les adresses : rien d'autre que ces signes
    for i in [*ids, *(u.get('id') for u in unions), *lieux]:
        if i and not ID.fullmatch(str(i)):
            err(f'Identifiant « {i} » : minuscules sans accent, chiffres et tirets seulement.')
    familles = [meta.get('familles', {}), *((x or {}).get('familles') or {} for x in meta.get('autresArbres', {}).values())]
    for f, x in ((f, x) for fs in familles for f, x in fs.items()):
        if x.get('couleur') and not COULEUR.fullmatch(str(x['couleur'])):
            err(f'Famille {f} : couleur « {x["couleur"]} » attendue sous la forme #8c2f39.')
    if meta.get('contact') and not meta.get('contactNom'):
        alt('meta.contact sans « contactNom » : le site écrira l\'adresse à la place du prénom.')
    P = {p.get('id'): p for p in personnes}
    nom = lambda i: f"{P[i].get('prenom', '')} {P[i].get('nom', '')} [{i}]" if i in P else i

    if meta.get('racine') and meta['racine'] not in P:
        err(f"meta.racine « {meta['racine']} » n'existe pas.")
    for champ in ('onclesTantes', 'conjoints'):
        for x in meta.get(champ, []):
            if x not in P:
                err(f"meta.{champ} : « {x} » n'existe pas.")

    for cle, l in lieux.items():
        if not l.get('nom'):
            err(f'Lieu {cle} sans « nom ».')
        lat, lon = l.get('lat'), l.get('lon')
        if lat is None or lon is None:
            alt(f'Lieu {cle} ({l.get("nom")}) sans coordonnées : absent de la carte.')
        elif not (-90 <= lat <= 90 and -180 <= lon <= 180):
            err(f'Lieu {cle} : coordonnées hors limites ({lat}, {lon}).')
        if not l.get('pays'):
            alt(f'Lieu {cle} ({l.get("nom")}) sans « pays » : ni pastille ni barre des origines.')
        elif not re.fullmatch(r'[A-Z]{2}', str(l['pays'])):
            err(f'Lieu {cle} : pays « {l["pays"]} » attendu en code ISO à deux lettres majuscules (FR, AT, IT…).')
        if not l.get('region'):
            alt(f'Lieu {cle} ({l.get("nom")}) sans « region » (département, Land, province).')

    def verifier_evt(qui, quoi, e):
        if not isinstance(e, dict):
            err(f'{qui} : « {quoi} » doit être un objet {{date, lieu…}}.')
            return
        if e.get('date') and not DATE.match(str(e['date'])):
            err(f'{qui} : date « {e["date"]} » ({quoi}) au mauvais format (AAAA, AAAA-MM ou AAAA-MM-JJ, préfixe ~ < >).')
        if e.get('lieu') and e['lieu'] not in lieux:
            err(f'{qui} : lieu « {e["lieu"]} » ({quoi}) absent de « lieux ».')
        for c in PERSONNES_CITEES:
            v = e.get(c)
            if isinstance(v, str) and re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)+', v) and v not in P:
                alt(f'{qui} : {c} « {v} » ressemble à un identifiant inconnu.')

    for p in personnes:
        i = p.get('id')
        qui = nom(i) if i else str(p.get('prenom'))
        for c in ('prenom', 'nom'):
            if not p.get(c):
                alt(f'{qui} : champ « {c} » vide.')
        if p.get('sexe') not in (None, 'M', 'F', 'X'):
            err(f'{qui} : sexe « {p.get("sexe")} » (attendu M, F ou X).')
        for c in ('naissance', 'bapteme', 'deces', 'inhumation'):
            if p.get(c):
                verifier_evt(qui, c, p[c])
        for e in p.get('evenements', []):
            if e.get('type') not in TYPES:
                alt(f'{qui} : type d\'événement « {e.get("type")} » inconnu (affiché comme « autre »).')
            verifier_evt(qui, e.get('type', 'evenement'), e)
        for a in p.get('anecdotes', []):
            if not a.get('texte'):
                err(f'{qui} : anecdote sans « texte ».')
            elif not a.get('source') and not p.get('vivant'):  # vivants : récit donné par la famille
                alt(f'{qui} : anecdote « {a.get("titre", "")} » sans source.')
        n, d = annee((p.get('naissance') or p.get('bapteme') or {}).get('date')), annee((p.get('deces') or {}).get('date'))
        if n and d and d < n:
            err(f'{qui} : décès ({d}) avant la naissance ({n}).')
        if n and d and d - n > 110:
            alt(f'{qui} : {d - n} ans à la mort, à vérifier.')
        if p.get('vivant') and (p.get('deces') or p.get('inhumation')):
            err(f'{qui} : marqué vivant avec un décès ou une inhumation : retirer "vivant".')
        if n and n > 1925 and not d and not p.get('vivant'):
            alt(f'{qui} : né(e) en {n} sans décès connu : ajouter "vivant": true ?')

    # Correspondances : la même personne, sous le même id, dans un autre arbre. L'autre arbre renvoie ici,
    # par elle ou par une autre personne : chaque arbre choisit qui porte le passage
    ici = Path(chemin).resolve().parent
    for p in personnes:
        autre = p.get('autreArbre')
        if not autre:
            continue
        qui, f = nom(p.get('id')), ici.parent / str(autre) / f'famille-{autre}.json'
        if not (meta.get('autresArbres', {}).get(autre) or {}).get('familles'):
            err(f'{qui} : arbre « {autre} » sans « familles » dans meta.autresArbres.')
        if autre == ici.name or not f.is_file():
            err(f'{qui} : autreArbre « {autre} » : pas de tel arbre.')
            continue
        la = json.loads(f.read_text('utf-8')).get('personnes', [])
        if not any(x.get('id') == p.get('id') for x in la):
            err(f'{qui} : absente ou absent de l\'arbre « {autre} » (même id attendu).')
        elif not any(x.get('autreArbre') == ici.name for x in la):
            err(f'{qui} : personne, dans l\'arbre « {autre} », ne renvoie à « {ici.name} ».')

    enfants_vus = Counter()
    uids = Counter(u.get('id') for u in unions)
    for u_id, k in uids.items():
        if not u_id:
            err('Une union n\'a pas d\'« id ».')
        elif k > 1:
            err(f'Identifiant d\'union en double : {u_id}')
    for u in unions:
        qui = f"Union {u.get('id')}"
        cs = u.get('conjoints', [])
        if not cs:
            alt(f'{qui} : aucun conjoint.')
        for c in cs + u.get('enfants', []):
            if c not in P:
                err(f'{qui} : personne « {c} » inexistante.')
        for c in ('contrat', 'mariage', 'divorce', 'separation'):
            if u.get(c):
                verifier_evt(qui, c, u[c])
        for e in u.get('enfants', []):
            enfants_vus[e] += 1
            ne = annee(((P.get(e) or {}).get('naissance') or {}).get('date'))
            for c in cs:
                nc = annee(((P.get(c) or {}).get('naissance') or {}).get('date'))
                if ne and nc and not (12 <= ne - nc <= 65):
                    alt(f'{qui} : {nom(c)} avait {ne - nc} ans à la naissance de {nom(e)}.')
                dc = annee(((P.get(c) or {}).get('deces') or {}).get('date'))
                if ne and dc and ne > dc + 1:
                    alt(f'{qui} : {nom(e)} né(e) en {ne}, après le décès de {nom(c)} ({dc}).')
    for e, k in enfants_vus.items():
        if k > 1:
            err(f'{nom(e)} est enfant dans {k} unions (une seule filiation possible).')

    e_photos, a_photos = controler_photos(personnes, Path(chemin).resolve().parent, unions)
    erreurs += e_photos
    alertes += a_photos

    isoles = [i for i in P if i not in enfants_vus and not P[i].get('autreArbre') and not any(i in u.get('conjoints', []) for u in unions)]
    if isoles:
        alt(f'{len(isoles)} personne(s) sans aucun lien : ' + ', '.join(nom(i) for i in isoles[:10]))

    # Années estimées du plan (public/js/annees.js) : même calcul que le site, exécuté par node
    node, test = shutil.which('node'), Path(__file__).with_name('tester_annees.mjs')
    if node and test.exists():
        r = subprocess.run([node, str(test), chemin], capture_output=True, text=True, encoding='utf-8')
        for ligne in r.stdout.splitlines():
            if ligne.startswith(('ERREUR : ', 'ALERTE : ')):
                alt('années du plan : ' + ligne.split(' : ', 1)[1])
        if r.returncode not in (0, 1):
            alt('outils/tester_annees.mjs a échoué : ' + (r.stderr.strip().splitlines() or ['?'])[-1])
    else:
        alt('node introuvable : années estimées du plan non contrôlées (outils/tester_annees.mjs).')

    nb_anec = sum(len(p.get('anecdotes', [])) for p in personnes)
    print(f'{len(personnes)} personnes, {len(unions)} unions, {len(lieux)} lieux, {nb_anec} anecdotes.')
    for f, k in Counter(p.get('famille') or p.get('nom') for p in personnes).most_common():
        print(f'  {f} : {k}')
    print(bilan_sources(data))
    if detail:
        afficher_completude(data, filtre)
    for e in erreurs:
        print('ERREUR :', e)
    for a in alertes:
        print('alerte :', a)
    print(f'=> {len(erreurs)} erreur(s), {len(alertes)} alerte(s).')
    return 1 if erreurs else 0


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('fichier')
    ap.add_argument('--completude', nargs='?', const='', metavar='FAMILLE_OU_ID', help='détail par personne')
    a = ap.parse_args()
    sys.exit(main(a.fichier, a.completude is not None, a.completude))
