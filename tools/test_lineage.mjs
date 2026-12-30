// Lineages of the Map view on real data: node tools/test_lineage.mjs [starting-id]
import { readFileSync } from 'node:fs';
import { FIRST } from '../server/trees.js';
import { createLineage } from '../public/js/lineage.js';
const D = JSON.parse(readFileSync(`public/trees/${FIRST}/family-${FIRST}.json`, 'utf8'));
const from = process.argv[2] || D.meta.root;
const P = new Map(D.people.map(p => [p.id, p])), parents = new Map();
for (const u of D.unions) for (const e of u.children || []) parents.set(e, u.partners.filter(x => P.has(x)));
const G = createLineage({ parents, living: id => !!P.get(id).living, family: id => P.get(id).family || P.get(id).surname });
let errors = 0; const check = (ok, m) => { if (!ok) { errors++; console.log('ERROR ' + m); } };

const allOf = G.lineages(from), deceased = new Set(), seen = new Set();
(function climb(id) { for (const q of parents.get(id) || []) { if (!P.get(q).living) deceased.add(q); climb(q); } })(from);
check(allOf.length, 'no lineage');
for (const l of allOf) {
  check(l.families[0].members[0].id === l.id, `${l.id}: the lineage does not start with its first ancestor`);
  for (const f of l.families) f.members.forEach(({ id, ch }, i) => {
    seen.add(id);
    check(!P.get(id).living, `${id}: living person offered`);
    check(ch[0] === from && ch.at(-1) === id, `${id}: wrong ends of path`);
    check(ch.every((x, n) => !n || parents.get(ch[n - 1]).includes(x)), `${id}: parent-child chain broken`);
    check(!i || f.members[i - 1].ch.length <= ch.length, `${id}: generation in the wrong order`);
    check(G.path(from, id)?.at(-1) === id, `${id} : path notFound`);
  });
}
check([...deceased].every(id => seen.has(id)), 'an ancestor is missing from the list');
check(G.path(from, 'person-inconnue') === null, 'path to a stranger');

// Moments: invented case (A is born in x, is in the census in x, moves to y, dies; B has no place; C is born in y, dies in x)
const facts = { a: [{ t: 'n', key: 1, place: 'x' }, { t: 'r', place: 'x' }, { t: 's' }, { t: 'd', place: 'y' }, { t: 'm', key: 1, place: null }], b: [], c: [{ t: 'n', key: 1, place: 'y' }, { t: 'm', key: 1, place: 'x' }] };
const lu = G.moments(['a', 'b', 'c'], id => facts[id]).map(m => [m.id, m.t || '-', m.k, m.from || '-', m.crossing ? 'crossing' : m.moves ? 'moves' : ''].join(' ').trim());
const want = ['a n 0 -', 'a d 1 x moves', 'a m 2 y', 'b - 0 y', 'c n 0 y crossing', 'c m 1 y moves'];
check(JSON.stringify(lu) === JSON.stringify(want), 'moments : ' + JSON.stringify(lu));
console.log(`=> ${allOf.length} lineages from ${from} (${allOf.map(l => `${l.families[0].name} ${l.families[0].members.length}`).join(', ')}), ${seen.size} people, ${errors} error(s).`);
process.exit(errors ? 1 : 0);
