// Test of the occupations read, grouped and counted: node tools/test_trades.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { TREES as SITES } from '../server/trees.js';
import { LANGUAGES } from '../public/js/languages.js';
import { prepare } from '../public/js/living.js';
import { translateData } from '../public/js/translate.js';
import { COLUMNS, TRADES } from '../public/js/trades-list.js';
import { GROUPS, census, occupations, read } from '../public/js/trades.js';
const keys = t => read(t).map(m => m.key);

test('the same trade in four languages, feminine included', () => {
  for (const xs of [['Farmer', 'Cultivatrice', 'Paysan', 'Contadina', 'Bäuerin'], ['Baker', 'Boulangère', 'Fornaio', 'Bäcker'], ['Teacher', 'Institutrice', 'Insegnante', 'Lehrerin']])
    assert.deepEqual([...new Set(xs.flatMap(keys))], [keys(xs[0])[0]], xs.join());
});
test('several trades in one text, and what is not one', () => {
  assert.deepEqual(keys('Servant, farmer'), ['servant', 'farmer']);
  assert.deepEqual(keys('Paysan (contadino, bracciante) à Lyon'), ['farmer']);      // the brackets explain, they do not add
  assert.deepEqual(keys('Cultivateur propriétaire'), ['farmer']); assert.deepEqual(keys('Propriétaire'), ['landowner']);
  assert.deepEqual(keys('Violin maker'), ['violin-maker']); assert.deepEqual(keys('Weinbauer'), ['winegrower']); assert.deepEqual(keys('Tierarzt'), ['vet']);
  for (const t of ['Sans profession', 'No occupation', 'History student', 'à Lyon', 'comme son père', '']) assert.deepEqual(keys(t), [], t);
});
test('a trade the site does not know keeps its own words', () => {
  assert.deepEqual(read('Lighthouse keeper in Brest'), [{ key: 'lighthouse-keeper', group: 'other', text: 'Lighthouse keeper' }]);
});
test('stages of an occupation: a year inside brackets does not cut them', () => {
  assert.deepEqual(occupations('Jockey (1931-1943), caretaker (1950); baker in 1960').map(x => [x.text, x.yr]), [['Jockey', '1931–1943'], ['Caretaker', '1950'], ['Baker', '1960']]);
  assert.deepEqual(occupations('Paysan (colono en 1843, villico en 1847)').map(x => x.text), ['Paysan (colono en 1843, villico en 1847)']);
});

const TREE = () => ({ meta: { hideLiving: false }, places: {}, people: [
  { id: 'a', sex: 'M', occupation: 'Winegrower in 1801', birth: { date: '1770' } }, { id: 'b', sex: 'F', occupation: 'Winegrower, servant', birth: { date: '1800' }, death: { date: '1820' } },
  { id: 'c', sex: 'F', occupation: 'Vigneronne (Winzerin)', birth: { date: '1819' } }, { id: 'd', sex: 'F', occupation: 'Winegrower', living: true, birth: { date: '1990' } }, { id: 'e', sex: 'M' },
], unions: [{ id: 'u', partners: ['a'], children: ['b'] }, { id: 'v', partners: ['b'], children: ['c'] }] });
test('count, years and line from parent to child', () => {
  const r = census(prepare(TREE())), w = r.trades[0];
  assert.deepEqual([w.key, w.n, w.women, w.line], ['winegrower', 4, 3, ['a', 'b', 'c']]);
  // Year of the record; otherwise around thirty, never after the death; none supposed for a living person
  assert.deepEqual(w.people.map(x => [x.p.id, x.year, x.read]), [['a', 1801, true], ['b', 1820, false], ['c', 1849, false], ['d', null, false]]);
  assert.ok(w.words.includes('vigneronne') && w.words.includes('winzerin'));
  assert.deepEqual([r.ids.size, r.total, r.groups.map(g => g.key).sort()], [4, 5, ['home', 'vines']]);
  assert.equal(census(prepare(TREE()), new Set(['a', 'e'])).trades[0].n, 1);
});
test('hidden living people are not counted', () => { const D = TREE(); D.meta.hideLiving = true; assert.equal(census(prepare(D)).trades[0].n, 3); });
test('each trade: known group, own key, a name in each language', () => {
  assert.deepEqual(COLUMNS, ['en', ...COLUMNS.slice(1)]);
  for (const [group, re, ...names] of TRADES) { assert.ok(GROUPS.includes(group), names[0]); assert.equal(names.length, COLUMNS.length, names[0]); assert.ok(re instanceof RegExp && !re.global); }
  assert.equal(new Set(TRADES.map(t => t[2])).size, TRADES.length);
});
test('every occupation of the trees counts, and as many in translation', () => {
  for (const a of Object.keys(SITES)) {
    const D = prepare(JSON.parse(readFileSync(new URL(`../public/trees/${a}/family-${a}.json`, import.meta.url), 'utf8'))), of = X => census(X).trades.map(t => [t.key, t.n]).sort();
    const before = of(D); for (const l of Object.keys(LANGUAGES)) { let dict; try { dict = JSON.parse(readFileSync(new URL(`../public/trees/${a}/translations/${l}.json`, import.meta.url), 'utf8')); } catch { continue; }
      assert.deepEqual(of(translateData(structuredClone(D), dict, l)), before, `${a}, ${l}`); }
  }
});
test('an occupation with two translations: a man, a woman', () => {
  const people = ['M', 'F', undefined].map((sex, i) => ({ id: 'p' + i, sex, occupation: 'Weaver' }));
  assert.deepEqual(translateData({ people }, { Weaver: 'Tejedor|Tejedora' }, 'es').people.map(p => p.occupation), ['Tejedor', 'Tejedora', 'Tejedor']);
});
