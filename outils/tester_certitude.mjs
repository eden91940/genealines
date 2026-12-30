// Test des signalements de fiabilité : node outils/tester_certitude.mjs [-v] [fichier]
// Vérifie les règles de public/js/certitude.js, puis compte les « ? » et les faits repris d'arbres en ligne (-v : les liste).
import { readFileSync } from 'node:fs';
import { PREMIER } from '../serveur/arbres.js';
import { lireNote, signalements, vie } from '../public/js/certitude.js';
let ko = 0; const egal = (quoi, a, b) => { if (a !== b) { ko++; console.log(`ERREUR : ${quoi} : « ${a} » au lieu de « ${b} »`); } };
const niv = t => lireNote(t)?.niveau || null;
egal('note neutre', niv('Lu sur l\'acte.'), null);
egal('doute', niv('Rattachement à vérifier sur l\'acte.'), 'doute');
egal('arbre', niv('D\'après l\'arbre de M. X (Geneanet), à vérifier sur l\'acte.'), 'arbre');
egal('phrase isolée', niv('Remariages d\'après l\'arbre X : 1879. À vérifier.'), 'arbre');
egal('filiation', niv('Ascendance d\'après l\'arbre de X ; René est sans doute son père, non prouvé.'), 'doute');
egal('doute prioritaire', niv('Mort en 1912 d\'après l\'arbre de Martin. Prénom à relire.'), 'doute');
egal('vivant', signalements({ vivant: true, notes: 'à vérifier' }).length, 0);
egal('vie complète', vie({ sexe: 'F' }, '1830', '1890', 'Hall'), '1830 – 1890, née à Hall');
egal('sans mort', vie({ sexe: 'F' }, '1830', ''), 'née en 1830');
egal('sans mort, lieu', vie({ sexe: 'M' }, 'v. 1850', '', 'Colmar'), 'né v. 1850 à Colmar');
egal('estimée', vie({ sexe: 'M' }, '≈1792', ''), 'né ≈1792');
egal('sans naissance', vie({ sexe: 'F' }, '', '1877'), 'morte en 1877');
egal('rien', vie({ sexe: 'M' }, '', ''), '');
const D = JSON.parse(readFileSync(process.argv.slice(2).find(a => !a.startsWith('-')) || `public/arbres/${PREMIER}/famille-${PREMIER}.json`, 'utf8'));
for (const n of ['doute', 'arbre']) {
  const xs = D.personnes.map(p => [p, signalements(p).filter(s => s.niveau === n)]).filter(([, s]) => s.length);
  console.log(`${n === 'doute' ? '« ? »' : 'Arbre en ligne'} : ${xs.length} personne(s), ${xs.reduce((a, [, s]) => a + s.length, 0)} point(s)`);
  if (process.argv.includes('-v')) for (const [p, s] of xs) for (const x of s) console.log(`  ${p.id} ${x.quoi} : ${x.texte}`);
}
console.log(`=> ${ko} erreur(s).`); process.exit(ko ? 1 : 0);
