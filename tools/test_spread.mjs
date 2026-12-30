// Spread of origins (timeline of the Map view): node tools/test_spread.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { restart, elaborate, ancestorsOf } from '../public/js/spread.js';

const sumOf = xs => xs.reduce((a, x) => a + x.n, 0);
// Simple case: order, joining of the small shares
const places = { a: { country: 'FR', region: 'Gard' }, b: { country: 'FR', region: 'Var' }, c: { country: 'FR', region: 'Ain' }, d: { country: 'IT', region: 'Sicile' }, e: { country: 'MC' }, f: { country: 'ES', region: 'Aragon' } };
const born = Object.entries({ a: 100, b: 1, c: 1, d: 196, e: 1, f: 1 }).flatMap(([l, n]) => Array.from({ length: n }, (_, i) => ({ id: l + i, l })));
const r = restart(born, places);
assert.deepEqual(r.map(p => [p.codes.join(), p.n]), [['IT', 196], ['FR', 102], ['MC,ES', 2]]);
assert.deepEqual(r[1].regions.map(x => [x.n, x.others]), [[100, 0], [2, 2]]);
assert.deepEqual(restart([], places), []);
assert.equal(restart([{ id: 1, l: 'e' }], places).length, 1, 'a single small country stays alone');
assert.deepEqual([...ancestorsOf('x', new Map([['x', ['y', 'z']], ['y', ['z']]]))], ['x', 'y', 'z']);

// Real trees: nobody is lost on the way, at each level
for (const a of fs.readdirSync('public/trees')) {
  const D = JSON.parse(fs.readFileSync(`public/trees/${a}/family-${a}.json`, 'utf8')), geo = l => D.places[l]?.country && Number.isFinite(D.places[l].lat);
  const parents = new Map(D.unions.flatMap(u => (u.children || []).map(e => [e, u.partners]))), asc = ancestorsOf(D.meta.root, parents);
  const allOf = D.people.map(p => ({ id: p.id, l: [p.birth?.place, p.baptism?.place].find(geo) })).filter(x => x.l);
  for (const [name, xs] of [['ancestors', allOf.filter(x => asc.has(x.id))], ['family', allOf]]) {
    const ps = restart(xs, D.places);
    assert.equal(sumOf(ps), xs.length);
    for (const p of ps) { assert.equal(sumOf(p.regions), p.n); assert.equal(sumOf(elaborate(p)), p.n); }
    console.log(`${a}, ${name} : ${xs.length} births, ${ps.map(p => `${p.codes.join('+')} ${Math.round(100 * p.n / xs.length)} %`).join(', ')}`);
  }
}
console.log('OK');
