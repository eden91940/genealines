// Les textes de l'interface, tels qu'ils servent de clés dans public/langues/<langue>.json. Partagé par tester_langues.mjs et traductions.mjs.
import fs from 'node:fs';
const lire = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const CH = String.raw`(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")`, dec = s => s.replace(/\\u([0-9a-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\(.)/g, '$1');
const HORS = new Set(['langue.js', 'langues.js']);
const PAGES = fs.readdirSync(new URL('../public/', import.meta.url)).filter(f => f.endsWith('.html'));
const PROPRES = new Set(['OpenFreeMap', 'OpenMapTiles', 'OpenStreetMap', 'Diaporama – Arbre généalogique', 'Ne pas remplir', 'XXXX-XXXX-XXXX', 'Arbres généalogiques familiaux. Accès sur invitation.']);   // noms propres ; titre refait par diaporama.js ; piège à robots
export function clesInterface() {
  const cles = new Set(), tout = (s, motif, f) => { for (const m of s.matchAll(new RegExp(motif, 'g'))) f(m.slice(1).filter(x => x !== undefined).map(dec)); };
  for (const f of fs.readdirSync(new URL('../public/js/', import.meta.url))) { if (HORS.has(f)) continue; const s = lire('public/js/' + f);
    tout(s, String.raw`\btrad\(${CH}`, ([a]) => cles.add(a));
    tout(s, String.raw`\btrad\([^()'"]*\? ${CH} : ${CH}\)`, l => l.forEach(a => cles.add(a)));
    tout(s, String.raw`\btradN\([^'"]*?, ${CH}, ${CH}`, ([a, b]) => cles.add(`${a}|${b}`));
    tout(s, String.raw`\bpluriel\((?:[^'"]|'pays')*?, ${CH}(?:, ${CH})?\)`, ([a, b]) => cles.add(`${a}|${b ?? a + 's'}`));
  }
  // Page d'entrée : phrases passées à phrase(…) et listes ; refus du serveur, traduits à l'affichage
  const e = lire('public/js/entree.js'); tout(e.replace(/\/\/.*$/gm, ''), String.raw`(?<![=\w])${CH}`, ([a]) => { if (/^\p{Lu}.*[ '’].*\p{L}/u.test(a) && !/[<>=]/.test(a)) cles.add(a); });
  tout(lire('serveur/acces.js'), String.raw`\brefus\([^()'"]*${CH}`, ([a]) => cles.add(a));
  for (const m of 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split(' ')) cles.add(m);
  for (const f of PAGES) { const h = lire('public/' + f).replace(/<!--[\s\S]*?-->|<(script|style)[\s\S]*?<\/\1>/g, '');
    for (const m of h.matchAll(/(?:title|aria-label|placeholder|alt)="([^"]+)"/g)) cles.add(m[1]);
    for (const t of h.replace(/<[^>]+>/g, '\n').split('\n')) if (/\p{L}{2}/u.test(t)) cles.add(t.trim()); }
  for (const x of PROPRES) cles.delete(x);
  return [...cles];
}
export const dicoInterface = l => { try { return JSON.parse(lire(`public/langues/${l}.json`)); } catch (e) { if (e.code === 'ENOENT') return {}; throw e; } };
