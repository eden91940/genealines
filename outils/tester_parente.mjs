// Liens de parenté vus de la racine (ou d'une autre personne) : node outils/tester_parente.mjs [id-moi] [--tu]
// Affiche, pour chaque personne de l'arbre, la phrase et le chemin ; signale les personnes sans lien trouvé.
import { readFileSync } from 'node:fs';
import { PREMIER } from '../serveur/arbres.js';
import { creerParente } from '../public/js/parente.js';
const D = JSON.parse(readFileSync(`public/arbres/${PREMIER}/famille-${PREMIER}.json`, 'utf8'));
const args = process.argv.slice(2), tu = args.includes('--tu');
const moi = args.find(a => !a.startsWith('-')) || D.meta.racine;
const L = creerParente(D);
let sans = 0;
for (const p of D.personnes) {
  if (p.id === moi) continue;
  const r = L.lien(moi, p.id, { tu });
  if (!r) { sans++; console.log(`  —  ${p.id} : aucun lien trouvé`); continue; }
  console.log(`${p.id.padEnd(34)} ${r.phrase.replace(/<[^>]+>/g, '')}`);
  console.log(`${''.padEnd(34)}   ${r.etapes.map(e => `${e.role ? e.role + ' ' : ''}${L.prenom(e.id)}${e.avec ? ' et ' + L.prenom(e.avec) : ''}`).join(' › ')}`);
}
console.log(`=> ${D.personnes.length - 1 - sans} liens, ${sans} sans lien.`);
