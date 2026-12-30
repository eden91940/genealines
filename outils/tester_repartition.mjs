// Répartition des origines (frise de la vue Carte) : node outils/tester_repartition.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { repartir, detailler, ascendants } from '../public/js/repartition.js';

const somme = xs => xs.reduce((a, x) => a + x.n, 0);
// Cas simple : ordre, regroupement des petites parts
const lieux = { a: { pays: 'FR', region: 'Gard' }, b: { pays: 'FR', region: 'Var' }, c: { pays: 'FR', region: 'Ain' }, d: { pays: 'IT', region: 'Sicile' }, e: { pays: 'MC' }, f: { pays: 'ES', region: 'Aragon' } };
const nes = Object.entries({ a: 100, b: 1, c: 1, d: 196, e: 1, f: 1 }).flatMap(([l, n]) => Array.from({ length: n }, (_, i) => ({ id: l + i, l })));
const r = repartir(nes, lieux);
assert.deepEqual(r.map(p => [p.codes.join(), p.n]), [['IT', 196], ['FR', 102], ['MC,ES', 2]]);
assert.deepEqual(r[1].regions.map(x => [x.n, x.autres]), [[100, 0], [2, 2]]);
assert.deepEqual(repartir([], lieux), []);
assert.equal(repartir([{ id: 1, l: 'e' }], lieux).length, 1, 'un seul petit pays reste seul');
assert.deepEqual([...ascendants('x', new Map([['x', ['y', 'z']], ['y', ['z']]]))], ['x', 'y', 'z']);

// Arbres réels : personne n'est perdu en route, à chaque niveau
for (const a of fs.readdirSync('public/arbres')) {
  const D = JSON.parse(fs.readFileSync(`public/arbres/${a}/famille-${a}.json`, 'utf8')), geo = l => D.lieux[l]?.pays && Number.isFinite(D.lieux[l].lat);
  const parents = new Map(D.unions.flatMap(u => (u.enfants || []).map(e => [e, u.conjoints]))), asc = ascendants(D.meta.racine, parents);
  const tous = D.personnes.map(p => ({ id: p.id, l: [p.naissance?.lieu, p.bapteme?.lieu].find(geo) })).filter(x => x.l);
  for (const [nom, xs] of [['ancêtres', tous.filter(x => asc.has(x.id))], ['famille', tous]]) {
    const ps = repartir(xs, D.lieux);
    assert.equal(somme(ps), xs.length);
    for (const p of ps) { assert.equal(somme(p.regions), p.n); assert.equal(somme(detailler(p)), p.n); }
    console.log(`${a}, ${nom} : ${xs.length} naissances, ${ps.map(p => `${p.codes.join('+')} ${Math.round(100 * p.n / xs.length)} %`).join(', ')}`);
  }
}
console.log('OK');
