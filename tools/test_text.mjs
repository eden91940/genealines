// Shared text functions: node tools/test_text.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cap, colorOf, esc, fam, nonBreaking, name, drawPath } from '../public/js/text.js';

test('escaping', () => {
  assert.equal(esc('<img src=x onerror="a()">&'), '&lt;img src=x onerror=&quot;a()&quot;&gt;&amp;');
  assert.equal(esc(null), ''); assert.equal(esc(0), '0');
  assert.equal(nonBreaking('à dix-neuf <b>'), 'à <span class="word">dix-neuf</span> &lt;b&gt;');
});
test('names', () => {
  for (const [t, r] of [['DI MONTE', 'Di Monte'], ["D'ARCO", "D'Arco"], ['BLIN-DUVAL', 'Blin-Duval'], ['LEFÈVRE', 'Lefèvre'], ['ÉTIENNE', 'Étienne'], ['', ''], [undefined, '']]) assert.equal(cap(t), r);
  assert.equal(name({ firstName: 'Zoé', surname: 'DE ROCCA' }), 'Zoé De Rocca'); assert.equal(name({ firstName: 'Zoé' }), 'Zoé'); assert.equal(name({ surname: 'AUBRAC' }), 'Aubrac');
  assert.equal(fam({ surname: 'A', family: 'B' }), 'B'); assert.equal(fam({}), '');
});
test('colours and shapes', () => {
  const c = colorOf({ meta: { families: { A: { color: '#8c2f39' } } } });
  assert.equal(c('A'), '#8c2f39'); assert.equal(c('B'), c('B')); assert.match(c('B'), /^hsl\(\d+ 38% 42%\)$/); assert.match(colorOf({ meta: {} })('B'), /^hsl/);
  assert.notEqual(drawPath('F'), drawPath('M')); assert.equal(drawPath(undefined), drawPath('X'));
});
