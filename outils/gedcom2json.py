#!/usr/bin/env python3
"""
Convertit un export GEDCOM (Geneanet, Heredis, Ancestris, Gramps, MyHeritage…) vers
data/famille.json, le format lu par le site.

Usage :
    python outils/gedcom2json.py mon-arbre.ged -o public/arbres/valmont-keller/famille-valmont-keller.json
    python outils/gedcom2json.py mon-arbre.ged -o public/arbres/valmont-keller/famille-valmont-keller.json --fusionner public/arbres/valmont-keller/famille-valmont-keller.json
    python outils/gedcom2json.py mon-arbre.ged -o public/arbres/valmont-keller/famille-valmont-keller.json --geocoder

--fusionner  conserve ce qui a été ajouté à la main dans le JSON existant
             (anecdotes, héritier, maison, photos, famille, surnom, coordonnées des lieux, meta).
--geocoder   cherche les coordonnées des lieux sans latitude/longitude via OpenStreetMap
             Nominatim (1 requête par seconde, résultats mis en cache dans outils/geocache.json).

Aucune dépendance : Python 3.9+ suffit.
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

from servir import PREMIER

MOIS = {m: i + 1 for i, m in enumerate(
    ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'])}
EVENEMENTS = {'BIRT': 'naissance', 'CHR': 'bapteme', 'BAPM': 'bapteme', 'DEAT': 'deces', 'BURI': 'inhumation'}
AUTRES = {'RESI': 'residence', 'EMIG': 'emigration', 'IMMI': 'emigration', 'EVEN': 'autre',
          'CENS': 'residence', 'GRAD': 'autre', 'MILI': 'autre'}


# ---------- Lecture GEDCOM ----------

class Noeud:
    __slots__ = ('niveau', 'xref', 'tag', 'valeur', 'enfants')

    def __init__(self, niveau, xref, tag, valeur):
        self.niveau, self.xref, self.tag, self.valeur, self.enfants = niveau, xref, tag, valeur, []

    def premier(self, tag):
        return next((e for e in self.enfants if e.tag == tag), None)

    def tous(self, tag):
        return [e for e in self.enfants if e.tag == tag]

    def texte(self):
        """Valeur avec ses lignes CONC/CONT recollées."""
        s = self.valeur or ''
        for e in self.enfants:
            if e.tag == 'CONC':
                s += e.valeur or ''
            elif e.tag == 'CONT':
                s += '\n' + (e.valeur or '')
        return s


def lire_gedcom(chemin):
    brut = Path(chemin).read_bytes()
    for enc in ('utf-8-sig', 'cp1252', 'latin-1'):
        try:
            texte = brut.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    racines, pile = [], []
    motif = re.compile(r'^\s*(\d+)\s+(@[^@]+@\s+)?(\S+)\s?(.*)$')
    for ligne in texte.splitlines():
        m = motif.match(ligne)
        if not m:
            continue
        niveau = int(m.group(1))
        xref = m.group(2).strip().strip('@') if m.group(2) else None
        n = Noeud(niveau, xref, m.group(3).upper(), m.group(4))
        while pile and pile[-1].niveau >= niveau:
            pile.pop()
        (pile[-1].enfants if pile else racines).append(n)
        pile.append(n)
    return racines


# ---------- Conversions ----------

def ref(v):
    return (v or '').strip().strip('@')


def date_iso(d):
    """'12 MAR 1802' -> '1802-03-12' ; 'ABT 1750' -> '~1750' ; 'BEF 1750' -> '<1750'."""
    if not d:
        return None
    d = re.sub(r'@#D[^@]*@', '', d).strip().upper()
    prefixe = ''
    if re.match(r'^(ABT|EST|CAL|BET)\b', d):
        prefixe = '~'
    elif d.startswith('BEF'):
        prefixe = '<'
    elif d.startswith('AFT'):
        prefixe = '>'
    m = re.search(r'(?:(\d{1,2})\s+)?(?:([A-Z]{3})\s+)?(\d{4})', d)
    if not m:
        return d.title() or None
    jour, mois, an = m.group(1), MOIS.get(m.group(2) or ''), m.group(3)
    if mois and jour:
        return f'{prefixe}{an}-{mois:02d}-{int(jour):02d}'
    if mois:
        return f'{prefixe}{an}-{mois:02d}'
    return prefixe + an


def slug(s):
    s = unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')[:60] or 'lieu'


def coord(v):
    """'N43.32' / 'W0.75' -> 43.32 / -0.75"""
    if not v:
        return None
    v = v.strip().upper()
    signe = -1 if v[:1] in ('S', 'W') else 1
    try:
        return signe * float(v.lstrip('NSEW+'))
    except ValueError:
        return None


class Convertisseur:
    def __init__(self, racines):
        self.indis = {n.xref: n for n in racines if n.tag == 'INDI'}
        self.fams = {n.xref: n for n in racines if n.tag == 'FAM'}
        self.notes = {n.xref: n.texte() for n in racines if n.tag == 'NOTE' and n.xref}
        self.lieux = {}

    def lieu(self, evt):
        plac = evt.premier('PLAC')
        if not plac or not plac.valeur.strip():
            return None
        nom_complet = plac.valeur.strip()
        morceaux = [x.strip() for x in nom_complet.split(',') if x.strip()]
        cle = slug(nom_complet)
        if cle not in self.lieux:
            l = {'nom': morceaux[0] if morceaux else nom_complet,
                 'detail': ', '.join(morceaux[1:]), 'complet': nom_complet}
            carte = plac.premier('MAP')
            if carte:
                lat, lon = coord(getattr(carte.premier('LATI'), 'valeur', None)), coord(getattr(carte.premier('LONG'), 'valeur', None))
                if lat is not None and lon is not None:
                    l['lat'], l['lon'] = lat, lon
            self.lieux[cle] = l
        return cle

    def evenement(self, evt):
        e = {}
        dt = date_iso(getattr(evt.premier('DATE'), 'valeur', None))
        if dt:
            e['date'] = dt
        lieu = self.lieu(evt)
        if lieu:
            e['lieu'] = lieu
        note = self.note(evt)
        if note:
            e['note'] = note
        return e or None

    def note(self, n):
        morceaux = []
        for nt in n.tous('NOTE'):
            if nt.valeur and nt.valeur.startswith('@'):
                morceaux.append(self.notes.get(ref(nt.valeur), ''))
            else:
                morceaux.append(nt.texte())
        return '\n'.join(x for x in morceaux if x).strip()

    def personne(self, xref, n):
        nom_n = n.premier('NAME')
        brut = nom_n.valeur if nom_n else ''
        m = re.match(r'^(.*?)/(.*?)/(.*)$', brut)
        prenom = (m.group(1) + m.group(3)).strip() if m else brut.strip()
        nom = m.group(2).strip() if m else ''
        if nom_n:
            prenom = getattr(nom_n.premier('GIVN'), 'valeur', '') or prenom
            nom = getattr(nom_n.premier('SURN'), 'valeur', '') or nom
            surnom = getattr(nom_n.premier('NICK'), 'valeur', '')
        else:
            surnom = ''
        p = {'id': xref, 'prenom': prenom.strip(), 'nom': nom.strip().upper(),
             'sexe': (getattr(n.premier('SEX'), 'valeur', '') or 'X').strip()[:1].upper(),
             'famille': nom.strip().upper() or 'INCONNUE'}
        if surnom:
            p['surnom'] = surnom
        occu = n.premier('OCCU')
        if occu and occu.valeur:
            p['profession'] = occu.valeur.strip()
        for tag, cle in EVENEMENTS.items():
            if cle in p:
                continue
            ev = n.premier(tag)
            if ev:
                e = self.evenement(ev)
                if e:
                    p[cle] = e
        autres = []
        for tag, typ in AUTRES.items():
            for ev in n.tous(tag):
                e = self.evenement(ev)
                if e:
                    e['type'] = typ
                    titre = getattr(ev.premier('TYPE'), 'valeur', '') or ev.valeur
                    if titre and 'note' not in e:
                        e['note'] = titre.strip()
                    autres.append(e)
        if autres:
            p['evenements'] = autres
        note = self.note(n)
        if note:
            p['anecdotes'] = [{'titre': 'Notes', 'texte': note}]
        sources = []
        for s in n.tous('SOUR'):
            titre = s.valeur if not (s.valeur or '').startswith('@') else ''
            page = getattr(s.premier('PAGE'), 'valeur', '')
            if titre or page:
                sources.append({'titre': ' — '.join(x for x in (titre, page) if x)})
        if sources:
            p['sources'] = sources
        if not n.premier('DEAT') and p.get('naissance', {}).get('date', '0')[:4].isdigit() \
                and int(p['naissance']['date'][:4]) > 1925:
            p['vivant'] = True
        return p

    def union(self, xref, f):
        u = {'id': xref,
             'conjoints': [ref(x.valeur) for x in (f.premier('HUSB'), f.premier('WIFE')) if x is not None],
             'enfants': [ref(c.valeur) for c in f.tous('CHIL')]}
        marr = f.premier('MARR')
        if marr:
            e = self.evenement(marr)
            if e:
                u['mariage'] = e
        return u

    def convertir(self):
        personnes = [self.personne(x, n) for x, n in self.indis.items()]
        unions = [self.union(x, f) for x, f in self.fams.items()]
        unions = [u for u in unions if u['conjoints'] or u['enfants']]
        return personnes, unions


# ---------- Géocodage (optionnel) ----------

def geocoder(lieux, cache_chemin):
    cache = json.loads(cache_chemin.read_text('utf-8')) if cache_chemin.exists() else {}
    manquants = [l for l in lieux.values() if 'lat' not in l]
    print(f'Géocodage de {len(manquants)} lieux via Nominatim…', file=sys.stderr)
    for l in manquants:
        q = l.get('complet') or l['nom']
        if q not in cache:
            url = 'https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode({'q': q, 'format': 'json', 'limit': 1})
            req = urllib.request.Request(url, headers={'User-Agent': 'arbre-genealogique-convertisseur/1.0'})
            try:
                with urllib.request.urlopen(req, timeout=20) as r:
                    res = json.load(r)
                cache[q] = [float(res[0]['lat']), float(res[0]['lon'])] if res else None
            except Exception as exc:  # réseau, quota…
                print(f'  ! {q} : {exc}', file=sys.stderr)
                cache[q] = None
            time.sleep(1.1)
        if cache.get(q):
            l['lat'], l['lon'] = cache[q]
        else:
            print(f'  ? introuvable : {q}', file=sys.stderr)
    cache_chemin.write_text(json.dumps(cache, ensure_ascii=False, indent=1), 'utf-8')


# ---------- Programme principal ----------

GARDER = ('anecdotes', 'heritier', 'maison', 'photos', 'famille', 'surnom', 'vivant')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('gedcom')
    ap.add_argument('-o', '--sortie', default=f'public/arbres/{PREMIER}/famille-{PREMIER}.json')
    ap.add_argument('--fusionner', help='JSON existant dont on garde les ajouts manuels')
    ap.add_argument('--geocoder', action='store_true', help='compléter les coordonnées via OpenStreetMap')
    ap.add_argument('--titre', default='Notre arbre généalogique')
    args = ap.parse_args()

    conv = Convertisseur(lire_gedcom(args.gedcom))
    personnes, unions = conv.convertir()
    meta = {'titre': args.titre, 'sousTitre': '', 'racine': personnes[0]['id'] if personnes else None,
            'masquerVivants': True, 'familles': {}}

    if args.fusionner and Path(args.fusionner).exists():
        ancien = json.loads(Path(args.fusionner).read_text('utf-8'))
        meta = {**meta, **ancien.get('meta', {})}
        anciens = {p['id']: p for p in ancien.get('personnes', [])}
        for p in personnes:
            a = anciens.get(p['id'], {})
            for cle in GARDER:
                if cle in a:
                    if cle == 'anecdotes':
                        vus = {x.get('texte') for x in p.get('anecdotes', [])}
                        p['anecdotes'] = p.get('anecdotes', []) + [x for x in a['anecdotes'] if x.get('texte') not in vus]
                    else:
                        p[cle] = a[cle]
        for cle, l in ancien.get('lieux', {}).items():
            if cle in conv.lieux and 'lat' in l:
                conv.lieux[cle].update(lat=l['lat'], lon=l['lon'])

    if args.geocoder:
        geocoder(conv.lieux, Path(__file__).with_name('geocache.json'))

    sortie = {'meta': meta, 'lieux': conv.lieux, 'personnes': personnes, 'unions': unions}
    Path(args.sortie).parent.mkdir(parents=True, exist_ok=True)
    Path(args.sortie).write_text(json.dumps(sortie, ensure_ascii=False, indent=1), 'utf-8')
    sans = sum(1 for l in conv.lieux.values() if 'lat' not in l)
    print(f'{len(personnes)} personnes, {len(unions)} unions, {len(conv.lieux)} lieux '
          f'({sans} sans coordonnées) -> {args.sortie}', file=sys.stderr)


if __name__ == '__main__':
    main()
