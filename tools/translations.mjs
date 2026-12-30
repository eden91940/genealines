// Tracking of translations, for each language of public/js/languages.js. No dependency: node tools/translations.mjs
//   (no option)                        summary per tree and language: texts without a translation, translations no longer used
//   --to-translate <language> [tree]   writes the JSON list of the data texts to translate (tree: the first one by default)
//   --merge <language> <f> [tree]      adds the translations of the JSON file f ({ "original": "translation" })
//   --interface <language>             writes the JSON list of the interface texts to translate, for public/languages/<language>.json
//   --clean                            removes the translations whose original text no longer exists
import fs from 'node:fs';
import { TREES, FIRST } from '../server/trees.js';
import { LANGUAGES as ALL } from '../public/js/languages.js';
import { regular, sourceLanguage, walk } from '../public/js/translate.js';
import { interfaceKeys, interfaceDict } from './interface_texts.mjs';
const here = p => new URL('../public/' + p, import.meta.url), read = p => { try { return JSON.parse(fs.readFileSync(here(p), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return {}; throw e; } };
export const LANGUAGES = Object.keys(ALL).filter(l => l !== 'en');   // of the interface: English is its source
export const trees = Object.keys(TREES);
// Of the data: every language except the one the tree is written in (meta.language)
export const languagesOf = a => Object.keys(ALL).filter(l => l !== sourceLanguage(read(`trees/${a}/family-${a}.json`)));
export function texts(a = FIRST) { const s = new Set(); walk(read(`trees/${a}/family-${a}.json`), x => (s.add(x), x)); return [...s]; }
export const dict = (l, a = FIRST) => read(`trees/${a}/translations/${l}.json`);
// Same order as the data file: git differences stay readable
const write = (l, d, a) => { fs.mkdirSync(here(`trees/${a}/translations/`), { recursive: true }); fs.writeFileSync(here(`trees/${a}/translations/${l}.json`), JSON.stringify(d, null, 1) + '\n'); };
export const missing = (l, a = FIRST) => { const d = dict(l, a); return texts(a).filter(x => !(x in d) && regular(x, l) == null); };
const arrange = (d, a) => Object.fromEntries(texts(a).filter(x => x in d).map(x => [x, d[x]]));

if (process.argv[1]?.endsWith('translations.mjs')) {
  const [opt, l, ...remaining] = process.argv.slice(2), a = (opt === '--merge' ? remaining[1] : remaining[0]) || FIRST;
  if (!trees.includes(a)) throw new Error(`Unknown tree: ${a} (${trees.join(', ')})`);
  const expected = opt === '--interface' ? LANGUAGES : languagesOf(a);
  if (opt && opt !== '--clean' && !expected.includes(l)) throw new Error(`Language expected: ${expected.join(', ')}`);
  if (opt === '--interface') { const d = interfaceDict(l); console.log(JSON.stringify(interfaceKeys().filter(c => !(c in d)), null, 1)); }
  else if (opt === '--to-translate') console.log(JSON.stringify(missing(l, a), null, 1));
  else if (opt === '--merge') { write(l, arrange({ ...dict(l, a), ...JSON.parse(fs.readFileSync(remaining[0], 'utf8')) }, a), a); console.log(`${l}: ${missing(l, a).length} text(s) left to translate`); }
  else if (opt === '--clean') for (const a of trees) for (const x of languagesOf(a)) write(x, arrange(dict(x, a), a), a);
  else for (const a of trees) for (const x of languagesOf(a)) { const t = new Set(texts(a)), d = dict(x, a); console.log(`${a}, ${x}: ${Object.keys(d).length} translations, ${missing(x, a).length} text(s) without a translation, ${Object.keys(d).filter(y => !t.has(y)).length} unused`); }
}
