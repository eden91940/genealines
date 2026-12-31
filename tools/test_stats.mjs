// Test of the figures of a tree (ages, first names, families, travels): node tools/test_stats.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { TREES } from '../server/trees.js';
import { LANGUAGES } from '../public/js/languages.js';
import { prepare } from '../public/js/living.js';
import { translateData } from '../public/js/translate.js';
import { FIRST_NAMES } from '../public/js/first-names.js';
import { ageAtDeath, distance, figures, nameKey, ranks } from '../public/js/stats.js';
const read = f => JSON.parse(readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'));
const dead = (birth, death, age) => ({ birth: { date: birth }, death: { date: death, age } });

test('age at death: the birthday counts, a missing day makes it approximate', () => {
  assert.deepEqual(ageAtDeath(dead('1800-05-10', '1870-05-09')), { n: 69, approx: false });
  assert.deepEqual(ageAtDeath(dead('1800-05-10', '1870-05-10')), { n: 70, approx: false });
  assert.deepEqual(ageAtDeath(dead('1800', '1870-05-10')), { n: 70, approx: true });
  assert.equal(ageAtDeath(dead('<1800', '1870')), null);
  assert.equal(ageAtDeath({ ...dead('1950', '2000'), living: true }), null);
});
test('age stated in the record, in four languages', () => {
  for (const a of ['78 years', '78 ans', '78 anni', '78 Jahre']) assert.equal(ageAtDeath({ death: { age: a } }).n, 78, a);
  for (const a of ['3 days', '3 mois', '3 settimane', '3 Tage']) assert.equal(ageAtDeath({ death: { age: a } }).n, 0, a);
  assert.equal(ageAtDeath({ death: { age: 'unknown' } }), null);
});
test('a first name in several languages', () => {
  const k = (firstName, sex = 'M', gather) => nameKey({ firstName, sex }, gather);
  assert.equal(k('Giovanni Battista'), k('Jean-Baptiste')); assert.equal(k('Élisabeth', 'F'), k('Elisabetta', 'F'));
  assert.equal(k('Andrea', 'M'), k('André')); assert.notEqual(k('Andrea', 'F'), k('André')); assert.notEqual(k('Giovanni', 'M', false), k('Jean', 'M', false));
  assert.equal(k('(girl without a first name)', 'F'), '');
  for (const x of FIRST_NAMES.keys()) assert.match(x, /^[a-z]+(\/[FM])?$/);
});
test('distance between two places', () => { assert.ok(Math.abs(distance({ lat: 48.8566, lon: 2.3522 }, { lat: 45.764, lon: 4.8357 }) - 392) < 3); assert.equal(distance({ lat: 1, lon: 1 }, {}), null); });

const place = (name, lat, lon) => ({ name, lat, lon });
const TREE = () => ({ meta: { hideLiving: false }, places: { a: place('A', 45, 5), b: place('B', 45, 5.05), c: place('C', 48, 5) }, people: [
  { id: 'dad', firstName: 'Jean', sex: 'M', birth: { date: '1800-01-01', place: 'a' }, death: { date: '1880-02-01', place: 'a' } },
  { id: 'mum', firstName: 'Maria', sex: 'F', birth: { date: '1810-01-01', place: 'b' }, death: { date: '1850-01-01', place: 'c' } },
  { id: 'x', firstName: 'Johann', sex: 'M', birth: { date: '1830-06-02' }, death: { date: '1900-07-01' } }, { id: 'y', firstName: 'Marie', sex: 'F', birth: { date: '1830-06-02' }, death: { date: '1832-07-01' } },
  { id: 'z', firstName: 'Rose', sex: 'F', birth: { date: '~1855' } }, { id: 'me', firstName: 'John', sex: 'M', living: true, birth: { date: '1990-06-01', place: 'c' } },
], unions: [{ id: 'u', partners: ['dad', 'mum'], marriage: { date: '1829-02-10' }, children: ['x', 'y', 'z'] }, { id: 'v', partners: ['x'], children: ['me'] }] });
test('ages, generations and marriages', () => {
  const r = figures(prepare(TREE()), 'me');
  assert.deepEqual(r.ages.map(x => [x.p.id, x.age.n]), [['dad', 80], ['x', 70], ['mum', 40], ['y', 2]]);
  assert.equal(Math.round(r.mean), 63); assert.equal(r.young, 1);
  assert.deepEqual(r.generations.map(g => [g.rank, g.all.length, g.young]), [[1, 2, 1], [2, 2, 0]]);
  assert.deepEqual([r.brides, r.grooms, r.marriages[0].age.n], [19, 29, 20]);
  assert.deepEqual([...ranks(TREE(), 'me')].sort(), [['dad', 2], ['me', 0], ['mum', 2], ['x', 1], ['y', 1], ['z', 1]]);
});
test('first names: the form most used in the tree, and the line from parent to child', () => {
  const r = figures(prepare(TREE()), 'me'), john = r.names.find(t => t.key === 'john');
  assert.deepEqual([john.n, john.line, john.handed], [3, ['dad', 'x', 'me'], 2]);
  assert.deepEqual(figures(prepare(TREE()), 'me', null, false).names.find(t => t.key === 'jean').n, 1);
});
test('families: siblings, twins, first child, months', () => {
  const r = figures(prepare(TREE()), 'me');
  assert.deepEqual(r.groups.get('siblings-u').people.map(p => p.id), ['dad', 'mum', 'x', 'y', 'z']); assert.equal(r.groups.get('siblings-u').union, 'u');
  assert.deepEqual(r.twins.map(t => [t.year, t.es.length]), [[1830, 2]]);
  assert.deepEqual([r.mothers, r.fathers], [20, 30]); assert.equal(r.late('F')[0].age.n, 20);   // the birth in "about 1855" gives no record
  assert.equal(r.wedIn[1].length, 1); assert.equal(r.bornIn[5].length, 2);                       // not the living person, born in June too
});
test('travels', () => {
  const r = figures(prepare(TREE()), 'me');
  assert.deepEqual(r.lifeBands.map(x => x.length), [1, 0, 0, 1, 0]); assert.deepEqual(r.pairBands.map(x => x.length), [0, 1, 0, 0, 0]);
  assert.deepEqual(r.places.map(x => [x.id, x.n]), [['a', 1], ['b', 1]]);
});
test('only some people, and hidden living people', () => {
  assert.deepEqual(figures(prepare(TREE()), 'me', new Set(['me', 'x', 'dad', 'mum'])).ages.map(x => x.p.id), ['dad', 'x', 'mum']);
  const D = TREE(); D.meta.hideLiving = true; const r = figures(prepare(D), 'me'); assert.equal(r.names.find(t => t.key === 'john').n, 2);
  assert.doesNotThrow(() => figures(prepare({ meta: {}, places: {}, people: [{ id: 'a', firstName: 'A', living: true }], unions: [] }), 'a'));
});
test('the trees of the site: same figures in each language', () => {
  for (const a of Object.keys(TREES)) {
    const D = prepare(read(`trees/${a}/family-${a}.json`)), of = X => { const r = figures(X, X.meta.root); return [r.ages.map(x => [x.p.id, x.age.n]), r.names.map(t => [t.key, t.n]), r.siblings.map(x => x.key)]; }, before = of(D);
    assert.ok(before[0].every(([, n]) => n >= 0 && n < 123), a);
    for (const l of Object.keys(LANGUAGES)) { let dict; try { dict = read(`trees/${a}/translations/${l}.json`); } catch { continue; } assert.deepEqual(of(translateData(structuredClone(D), dict, l)), before, `${a}, ${l}`); }
  }
});
