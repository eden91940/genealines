// Traductions : node outils/tester_langues.mjs. Vérifie que chaque texte de l'interface a sa traduction dans chaque langue de public/js/langues.js, avec les mêmes {0} {1},
// et que les doutes (« ? ») et les métiers se lisent pareil dans chaque langue. Les textes de famille.json encore à traduire sont comptés, sans erreur.
import assert from 'node:assert/strict';
import { LANGUES, arbres, textes, dico, manquants } from './traductions.mjs';
import { regulier } from '../public/js/traduire.js';
import { clesInterface, dicoInterface } from './textes_interface.mjs';
import { GRAMMAIRES } from '../public/js/parente-grammaires.js';
import { lireNote } from '../public/js/certitude.js';
import { langueVoulue } from '../public/js/langues.js';
import { SECOURS } from '../public/js/reglages.js';

// Première visite : la première langue du navigateur que le site connaît, sinon celle de reglages.js ; ?lang= passe avant
for (const [navigateur, attendue, demandee = null] of [[['fr-CA', 'fr'], 'fr'], [['de-AT'], 'de'], [['es-ES', 'it', 'en'], 'it'], [['ja'], SECOURS], [[], SECOURS], [['fr'], 'de', 'de'], [['fr'], 'fr', 'xx']]) {
  Object.defineProperty(globalThis, 'navigator', { value: { languages: navigateur }, configurable: true });
  assert.equal(langueVoulue(demandee), attendue, `navigateur ${navigateur}, adresse ${demandee}`);
}

const cles = new Set(clesInterface());
let erreurs = 0; const dire = (...x) => { erreurs++; console.log('ERREUR', ...x); };
const trous = s => [...s.matchAll(/\{\d\}/g)].map(m => m[0]).sort().join();
for (const l of LANGUES) {
  const ui = dicoInterface(l); if (!GRAMMAIRES[l]) console.log(`${l} : pas de grammaire de la parenté, celle de l'anglais sert (public/js/parente-grammaires.js)`);
  for (const c of cles) {
    if (!(c in ui)) { dire(l, 'sans traduction :', c); continue; }
    if (/"/.test(ui[c]) || /</.test(ui[c])) dire(l, 'guillemet droit ou balise :', ui[c]);
    for (const x of c.includes('|') ? ui[c].split('|') : [ui[c]]) if (trous(x) !== trous(c.split('|')[0])) dire(l, '{0} différents :', c, '→', x);
    if (c.includes('|') !== ui[c].includes('|')) dire(l, 'pluriel :', c);
  }
  for (const c of Object.keys(ui)) if (!cles.has(c)) dire(l, 'texte inutilisé :', c);
  // Un doute reste un doute dans chaque langue, et rien d'autre n'en devient un
  for (const a of arbres) { const d = dico(l, a);
  for (const t of textes(a)) { const x = d[t] ?? regulier(t, l) ?? t, avant = lireNote(t)?.niveau, apres = lireNote(x)?.niveau; if (avant !== apres) dire(l, `doute ${avant} → ${apres} :`, t.slice(0, 160), '→', x.slice(0, 160)); }
  console.log(`${a}, ${l} : ${Object.keys(ui).length} textes d'interface, ${Object.keys(d).length} textes de données, ${manquants(l, a).length} encore en français`); }
}
assert.equal(erreurs, 0, `${erreurs} erreur(s)`);
console.log('OK');
