// Lignées de la vue Carte sur les données réelles : node outils/tester_lignee.mjs [id-depart]
import { readFileSync } from 'node:fs';
import { PREMIER } from '../serveur/arbres.js';
import { creerLignee } from '../public/js/lignee.js';
const D = JSON.parse(readFileSync(`public/arbres/${PREMIER}/famille-${PREMIER}.json`, 'utf8'));
const depuis = process.argv[2] || D.meta.racine;
const P = new Map(D.personnes.map(p => [p.id, p])), parents = new Map();
for (const u of D.unions) for (const e of u.enfants || []) parents.set(e, u.conjoints.filter(x => P.has(x)));
const G = creerLignee({ parents, vivant: id => !!P.get(id).vivant, famille: id => P.get(id).famille || P.get(id).nom });
let erreurs = 0; const verifier = (ok, m) => { if (!ok) { erreurs++; console.log('ERREUR ' + m); } };

const tous = G.lignees(depuis), defunts = new Set(), vus = new Set();
(function monter(id) { for (const q of parents.get(id) || []) { if (!P.get(q).vivant) defunts.add(q); monter(q); } })(depuis);
verifier(tous.length, 'aucune lignée');
for (const l of tous) {
  verifier(l.familles[0].membres[0].id === l.id, `${l.id} : la lignée ne commence pas par son premier ancêtre`);
  for (const f of l.familles) f.membres.forEach(({ id, ch }, i) => {
    vus.add(id);
    verifier(!P.get(id).vivant, `${id} : vivant proposé`);
    verifier(ch[0] === depuis && ch.at(-1) === id, `${id} : mauvais bouts de chemin`);
    verifier(ch.every((x, n) => !n || parents.get(ch[n - 1]).includes(x)), `${id} : chaîne parent-enfant rompue`);
    verifier(!i || f.membres[i - 1].ch.length <= ch.length, `${id} : génération mal classée`);
    verifier(G.chemin(depuis, id)?.at(-1) === id, `${id} : chemin introuvable`);
  });
}
verifier([...defunts].every(id => vus.has(id)), 'un ancêtre manque dans la liste');
verifier(G.chemin(depuis, 'personne-inconnue') === null, 'chemin vers un inconnu');

// Moments : cas fictif (A naît à x, est recensé à x, s'installe à y, meurt ; B n'a aucun lieu ; C naît à y, meurt à x)
const faits = { a: [{ t: 'n', cle: 1, lieu: 'x' }, { t: 'r', lieu: 'x' }, { t: 's' }, { t: 'd', lieu: 'y' }, { t: 'm', cle: 1, lieu: null }], b: [], c: [{ t: 'n', cle: 1, lieu: 'y' }, { t: 'm', cle: 1, lieu: 'x' }] };
const lu = G.moments(['a', 'b', 'c'], id => faits[id]).map(m => [m.id, m.t || '-', m.k, m.de || '-', m.passage ? 'passage' : m.demenage ? 'demenage' : ''].join(' ').trim());
const attendu = ['a n 0 -', 'a d 1 x demenage', 'a m 2 y', 'b - 0 y', 'c n 0 y passage', 'c m 1 y demenage'];
verifier(JSON.stringify(lu) === JSON.stringify(attendu), 'moments : ' + JSON.stringify(lu));
console.log(`=> ${tous.length} lignées depuis ${depuis} (${tous.map(l => `${l.familles[0].nom} ${l.familles[0].membres.length}`).join(', ')}), ${vus.size} personnes, ${erreurs} erreur(s).`);
process.exit(erreurs ? 1 : 0);
