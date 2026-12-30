// Recherche de l'arbre (noms, lieux, personnes d'un lieu, années) : node outils/tester_recherche.mjs
import { trouverTout } from '../public/js/recherche.js';
const pers = (prenom, nom, ne, mort) => ({ prenom, nom, ne, mort });
const P = [pers('Simone', 'DELORME', 'Annecy', 'Lyon'), pers('Félix', 'DELORME', 'Saint-Éloi', 'Annecy'), pers('Lucien', 'ANNECY', 'Paris'), pers('Camille', 'VALMONT')];
const lieux = [{ id: 'j', nom: 'Annecy', nb: 2 }, { id: 'h', nom: 'Saint-Éloi', nb: 1 }, { id: 'v', nom: 'Annecyville', nb: 0 }];
const cherche = (s, gens = P, ls = lieux) => trouverTout(gens, ls, s, p => [p.prenom, p.nom], p => [{ nom: p.ne }, { nom: p.mort, mort: true }].filter(l => l.nom));
const texte = r => r.map(x => x.lieu ? `[${x.lieu.nom}]` : x.p.prenom + (x.par ? `/${x.par.mort ? 'mort' : 'né'}` : '')).join(' ');
let erreurs = 0; const verifier = (s, attendu, r = cherche(s)) => { if (texte(r) !== attendu) { erreurs++; console.log(`ERREUR « ${s} » : ${texte(r)} (attendu : ${attendu})`); } };
verifier('', '');
verifier('annecy', 'Lucien [Annecy] Simone/né Félix/mort');   // nom, lieu, puis personnes du lieu ; lieu vide ignoré
verifier('delorme annecy', 'Simone/né Félix/mort');           // nom et lieu mêlés
verifier('saint eloi', '[Saint-Éloi] Félix/né');          // accents et tiret
verifier('valmont', 'Camille');
const foule = Array.from({ length: 30 }, () => pers('X', 'ANNECY'));
verifier('annecy', 'X '.repeat(11) + '[Annecy]', cherche('annecy', foule));   // les homonymes ne cachent pas le lieu
// Années : une ligne par personne, avec son fait le plus important ; le nom ou le lieu du fait précise
const F = new Map([[P[0], [[1921, 0, 'Annecy'], [1921, 6, 'Dole'], [2020, 3, 'Lyon']]], [P[1], [[1921, 6, 'Annecy'], [1888, 0, 'Saint-Éloi']]], [P[2], [[1885, 2, 'Paris']]]]);
const an = s => trouverTout(P, lieux, s, p => [p.prenom, p.nom], p => [{ nom: p.ne }].filter(l => l.nom), p => (F.get(p) || []).map(([annee, rang, lieu]) => ({ annee, rang, lieu })))
  .map(x => x.fait ? { p: { prenom: `${x.p.prenom}:${x.fait.annee}/${x.fait.rang}${x.ici ? '@' : ''}` } } : x);
const verifierAn = (s, attendu) => verifier(s, attendu, an(s));
verifierAn('1921', 'Simone:1921/0 Félix:1921/6');
verifierAn('188', 'Félix:1888/0 Lucien:1885/2');
verifierAn('delorme 1921', 'Simone:1921/0 Félix:1921/6');
verifierAn('annecy 1921', 'Simone:1921/0@ Félix:1921/6@');
verifierAn('dole 1921', 'Simone:1921/6@');
verifierAn('1888 1921', 'Félix:1888/0');
verifierAn('1700', ''); verifierAn('19', '');
verifierAn('valmont 19', 'Camille');                              // année en cours de frappe
console.log(erreurs ? `${erreurs} erreur(s)` : 'Recherche : tout est bon'); process.exit(erreurs ? 1 : 0);
