// Translations: node tools/test_languages.mjs. Checks that each interface text has its translation in each language of public/js/languages.js, with the same {0} {1},
// and that doubts ("?") and occupations read the same in each language. Data texts still to be translated are counted, without an error.
import assert from 'node:assert/strict';
import { LANGUAGES, languagesOf, trees, texts, dict, missing } from './translations.mjs';
import { regular } from '../public/js/translate.js';
import { interfaceKeys, interfaceDict } from './interface_texts.mjs';
import { GRAMMARS } from '../public/js/kinship-grammars.js';
import { readNote } from '../public/js/certainty.js';
import { wantedLanguage } from '../public/js/languages.js';
import { FALLBACK } from '../public/js/settings.js';

// First visit: the first browser language that the site knows, otherwise that of settings.js; ?lang= comes first
for (const [browser, expected, requested = null] of [[['fr-CA', 'fr'], 'fr'], [['de-AT'], 'de'], [['pt-PT', 'it', 'en'], 'it'], [['es-MX', 'en'], 'es'], [['ja'], FALLBACK], [[], FALLBACK], [['fr'], 'de', 'de'], [['fr'], 'fr', 'xx']]) {
  Object.defineProperty(globalThis, 'navigator', { value: { languages: browser }, configurable: true });
  assert.equal(wantedLanguage(requested), expected, `browser ${browser}, address ${requested}`);
}

const keys = new Set(interfaceKeys());
let errors = 0; const say = (...x) => { errors++; console.log('ERROR', ...x); };
const holes = s => [...s.matchAll(/\{\d\}/g)].map(m => m[0]).sort().join();
for (const l of LANGUAGES) {
  const ui = interfaceDict(l); if (!GRAMMARS[l]) console.log(`${l}: no kinship grammar, the English one is used (public/js/kinship-grammars.js)`);
  for (const c of keys) {
    if (!(c in ui)) { say(l, 'not translated:', c); continue; }
    if (/"/.test(ui[c]) || /</.test(ui[c])) say(l, 'straight quote or tag:', ui[c]);
    for (const x of c.includes('|') ? ui[c].split('|') : [ui[c]]) if (holes(x) !== holes(c.split('|')[0])) say(l, '{0} differ:', c, '→', x);
    if (c.includes('|') !== ui[c].includes('|')) say(l, 'plural:', c);
  }
  for (const c of Object.keys(ui)) if (!keys.has(c)) say(l, 'unused text:', c);
}
for (const a of trees) for (const l of languagesOf(a)) {
  // A doubt stays a doubt in each language, and nothing else becomes one
  const d = dict(l, a);
  for (const t of texts(a)) { const x = d[t] ?? regular(t, l) ?? t, before = readNote(t)?.level, next = readNote(x)?.level; if (before !== next) say(l, `doubt ${before} → ${next}:`, t.slice(0, 160), '→', x.slice(0, 160)); }
  console.log(`${a}, ${l}: ${Object.keys(d).length} data texts, ${missing(l, a).length} still untranslated`);
}
assert.equal(errors, 0, `${errors} error(s)`);
console.log('OK');
