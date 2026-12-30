// The interface texts, as they serve as keys in public/languages/<language>.json. Shared by test_languages.mjs and translations.mjs.
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const CH = String.raw`(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")`, dec = s => s.replace(/\\u([0-9a-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\(.)/g, '$1');
const OUTSIDE = new Set(['language.js', 'languages.js']);
const PAGES = fs.readdirSync(new URL('../public/', import.meta.url)).filter(f => f.endsWith('.html'));
const OWN = new Set(['OpenFreeMap', 'OpenMapTiles', 'OpenStreetMap', 'Slideshow – Family tree', 'XXXX-XXXX-XXXX', 'Family trees. Access by invitation.']);   // proper names; title redone by slideshow.js; robot trap
export function interfaceKeys() {
  const keys = new Set(), everything = (s, motive, f) => { for (const m of s.matchAll(new RegExp(motive, 'g'))) f(m.slice(1).filter(x => x !== undefined).map(dec)); };
  for (const f of fs.readdirSync(new URL('../public/js/', import.meta.url))) { if (OUTSIDE.has(f)) continue; const s = read('public/js/' + f);
    everything(s, String.raw`\btr\(${CH}`, ([a]) => keys.add(a));
    everything(s, String.raw`\btr\([^()'"]*\? ${CH} : ${CH}\)`, l => l.forEach(a => keys.add(a)));
    everything(s, String.raw`\btrN\([^'"]*?, ${CH}, ${CH}`, ([a, b]) => keys.add(`${a}|${b}`));
    everything(s, String.raw`\bplural\((?:[^'"]|'country')*?, ${CH}(?:, ${CH})?\)`, ([a, b]) => keys.add(`${a}|${b ?? a + 's'}`));
  }
  // Entry page: sentences passed to phrase(…) and lists; refusals of the server, translated when shown
  const e = read('public/js/entry.js'); everything(e.replace(/\/\/.*$/gm, ''), String.raw`(?<![=\w])${CH}`, ([a]) => { if (/^\p{Lu}.*[ '’].*\p{L}/u.test(a) && !/[<>=]/.test(a)) keys.add(a); });
  everything(read('server/access.js'), String.raw`\brefuse\([^()'"]*${CH}`, ([a]) => keys.add(a));
  everything(read('server/access.js'), String.raw`\bsay\(${CH}`, ([a]) => keys.add(a));   // alert email
  for (const m of 'January February March April May June July August September October November December'.split(' ')) keys.add(m);
  for (const f of PAGES) { const h = read('public/' + f).replace(/<!--[\s\S]*?-->|<(script|style)[\s\S]*?<\/\1>/g, '');
    for (const m of h.matchAll(/(?:title|aria-label|placeholder|alt)="([^"]+)"/g)) keys.add(m[1]);
    for (const t of h.replace(/<[^>]+>/g, '\n').split('\n')) if (/\p{L}{2}/u.test(t)) keys.add(t.trim()); }
  for (const x of OWN) keys.delete(x);
  return [...keys];
}
export const interfaceDict = l => { try { return JSON.parse(read(`public/languages/${l}.json`)); } catch (e) { if (e.code === 'ENOENT') return {}; throw e; } };
