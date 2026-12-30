// Test des années du plan : node outils/tester_annees.mjs [fichier]
// Échoue (code 1) si un parent et son enfant ont des années incompatibles (écart < 15 ans, trop grand,
// ou naissance après la mort d'un parent). Affiche aussi chaque année estimée et sa raison.
import { readFileSync } from 'node:fs';
import { PREMIER } from '../serveur/arbres.js';
import { estimerAnnees, incoherences } from '../public/js/annees.js';
const chemin = process.argv.slice(2).find(a => !a.startsWith('-')) || `public/arbres/${PREMIER}/famille-${PREMIER}.json`;
const D = JSON.parse(readFileSync(chemin, 'utf8'));
const A = estimerAnnees(D), P = new Map(D.personnes.map(p => [p.id, p]));
const nom = id => `${P.get(id)?.prenom || ''} ${P.get(id)?.nom || ''} [${id}]`;
const est = [...A].filter(([, a]) => a.niveau === 'estime');
const parNiveau = {}; for (const [, a] of A) parNiveau[a.niveau] = (parNiveau[a.niveau] || 0) + 1;
console.log(`Années : ${JSON.stringify(parNiveau)}`);
if (process.argv.includes('-v')) for (const [id, a] of est) console.log(`  ≈${a.annee}  ${nom(id)} : d'après ${a.raison}${a.conflit ? ' (bornes contradictoires)' : ''}`);
const sansAnnee = D.personnes.filter(p => !p.vivant && !A.has(p.id));
if (sansAnnee.length) console.log(`Sans année (aucun repère) : ${sansAnnee.map(p => p.id).join(', ')}`);
const conflits = est.filter(([, a]) => a.conflit);
for (const [id] of conflits) console.log(`ALERTE : bornes contradictoires pour ${nom(id)}`);
const inc = incoherences(D, A);
for (const i of inc) console.log(`ERREUR : ${nom(i.parent)} → ${nom(i.enfant)} : ${i.motif || `écart de ${i.ecart} ans`} (${i.niveaux || 'dates lues'})`);
console.log(`=> ${inc.length} incohérence(s), ${conflits.length} alerte(s).`);
process.exit(inc.length ? 1 : 0);
