// Test of the reliability flags: node tools/test_certainty.mjs [-v] [file]
// Checks the rules of public/js/certainty.js, then counts the "?" and the facts taken from online trees (-v: lists them).
// Some phrases are in French on purpose: a tree may be written in any language of the site.
import { readFileSync } from 'node:fs';
import { FIRST } from '../server/trees.js';
import { readNote, flagged, life } from '../public/js/certainty.js';
let ko = 0; const same = (what, a, b) => { if (a !== b) { ko++; console.log(`ERROR: ${what}: "${a}" instead of "${b}"`); } };
const lvl = t => readNote(t)?.level || null;
same('neutral note', lvl('Lu sur l\'acte.'), null);
same('doubt', lvl('Rattachement à vérifier sur l\'acte.'), 'doubt');
same('tree', lvl('D\'après l\'arbre de M. X (Geneanet), à vérifier sur l\'acte.'), 'tree');
same('isolated phrase', lvl('Remariages d\'après l\'arbre X : 1879. À vérifier.'), 'tree');
same('filiation', lvl('Ascendance d\'après l\'arbre de X ; René est sans doute son père, non prouvé.'), 'doubt');
same('doubt priority', lvl('Mort en 1912 d\'après l\'arbre de Martin. Prénom à relire.'), 'doubt');
same('Spanish doubt', lvl('Lectura por releer; véase el n.º 14.'), 'doubt');
same('Spanish tree', lvl('Según el árbol de X, por comprobar.'), 'tree');
same('Spanish filiation', lvl('Hija de X según el árbol de Y, filiación no probada.'), 'doubt');
same('living', flagged({ living: true, notes: 'à vérifier' }).length, 0);
same('full life', life({ sex: 'F' }, '1830', '1890', 'Hall'), '1830 – 1890, born in Hall');
same('no death', life({ sex: 'F' }, '1830', ''), 'born in 1830');
same('no death, place', life({ sex: 'M' }, 'c. 1850', '', 'Colmar'), 'born c. 1850 in Colmar');
same('estimated', life({ sex: 'M' }, '≈1792', ''), 'born ≈1792');
same('no birth', life({ sex: 'F' }, '', '1877'), 'died in 1877');
same('nothing', life({ sex: 'M' }, '', ''), '');
const D = JSON.parse(readFileSync(process.argv.slice(2).find(a => !a.startsWith('-')) || `public/trees/${FIRST}/family-${FIRST}.json`, 'utf8'));
for (const n of ['doubt', 'tree']) {
  const xs = D.people.map(p => [p, flagged(p).filter(s => s.level === n)]).filter(([, s]) => s.length);
  console.log(`${n === 'doubt' ? '"?"' : 'Online tree'}: ${xs.length} person(s), ${xs.reduce((a, [, s]) => a + s.length, 0)} point(s)`);
  if (process.argv.includes('-v')) for (const [p, s] of xs) for (const x of s) console.log(`  ${p.id} ${x.what}: ${x.text}`);
}
console.log(`=> ${ko} error(s).`); process.exit(ko ? 1 : 0);
