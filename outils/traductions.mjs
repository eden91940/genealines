// Suivi des traductions, pour chaque langue de public/js/langues.js. Aucune dépendance : node outils/traductions.mjs
//   (sans option)                    bilan par arbre et par langue : textes sans traduction, traductions devenues inutiles
//   --a-traduire <langue> [arbre]    écrit la liste JSON des textes de famille.json à traduire (arbre : valmont-keller par défaut)
//   --integrer <langue> <f> [arbre]  ajoute les traductions du fichier JSON f ({ "français": "traduction" })
//   --interface <langue>             écrit la liste JSON des textes de l'interface à traduire, pour public/langues/<langue>.json
//   --nettoyer                       retire les traductions dont le texte français n'existe plus
import fs from 'node:fs';
import { ARBRES, PREMIER } from '../serveur/arbres.js';
import { LANGUES as TOUTES } from '../public/js/langues.js';
import { parcourir, regulier } from '../public/js/traduire.js';
import { clesInterface, dicoInterface } from './textes_interface.mjs';
const ici = p => new URL('../public/' + p, import.meta.url), lire = p => { try { return JSON.parse(fs.readFileSync(ici(p), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return {}; throw e; } };
export const LANGUES = Object.keys(TOUTES).filter(l => l !== 'fr');
export const arbres = Object.keys(ARBRES);
export function textes(a = PREMIER) { const s = new Set(); parcourir(lire(`arbres/${a}/famille-${a}.json`), x => (s.add(x), x)); return [...s]; }
export const dico = (l, a = PREMIER) => lire(`arbres/${a}/traductions/${l}.json`);
// Même ordre que famille.json : les différences git restent lisibles
const ecrire = (l, d, a) => { fs.mkdirSync(ici(`arbres/${a}/traductions/`), { recursive: true }); fs.writeFileSync(ici(`arbres/${a}/traductions/${l}.json`), JSON.stringify(d, null, 1) + '\n'); };
export const manquants = (l, a = PREMIER) => { const d = dico(l, a); return textes(a).filter(x => !(x in d) && regulier(x, l) == null); };
const ranger = (d, a) => Object.fromEntries(textes(a).filter(x => x in d).map(x => [x, d[x]]));

if (process.argv[1]?.endsWith('traductions.mjs')) {
  const [opt, l, ...reste] = process.argv.slice(2), a = (opt === '--integrer' ? reste[1] : reste[0]) || PREMIER;
  if (!arbres.includes(a)) throw new Error(`Arbre inconnu : ${a} (${arbres.join(', ')})`);
  if (opt && opt !== '--nettoyer' && !LANGUES.includes(l)) throw new Error(`Langue attendue : ${LANGUES.join(', ')}`);
  if (opt === '--interface') { const d = dicoInterface(l); console.log(JSON.stringify(clesInterface().filter(c => !(c in d)), null, 1)); }
  else if (opt === '--a-traduire') console.log(JSON.stringify(manquants(l, a), null, 1));
  else if (opt === '--integrer') { ecrire(l, ranger({ ...dico(l, a), ...JSON.parse(fs.readFileSync(reste[0], 'utf8')) }, a), a); console.log(`${l} : reste ${manquants(l, a).length} texte(s) à traduire`); }
  else if (opt === '--nettoyer') for (const a of arbres) for (const x of LANGUES) ecrire(x, ranger(dico(x, a), a), a);
  else for (const a of arbres) for (const x of LANGUES) { const t = new Set(textes(a)), d = dico(x, a); console.log(`${a}, ${x} : ${Object.keys(d).length} traductions, ${manquants(x, a).length} texte(s) sans traduction, ${Object.keys(d).filter(y => !t.has(y)).length} inutile(s)`); }
}
