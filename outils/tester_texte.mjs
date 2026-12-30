// Fonctions de texte communes : node outils/tester_texte.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cap, couleurDe, esc, fam, insecable, nom, tracer } from '../public/js/texte.js';

test('échappement', () => {
  assert.equal(esc('<img src=x onerror="a()">&'), '&lt;img src=x onerror=&quot;a()&quot;&gt;&amp;');
  assert.equal(esc(null), ''); assert.equal(esc(0), '0');
  assert.equal(insecable('à dix-neuf <b>'), 'à <span class="mot">dix-neuf</span> &lt;b&gt;');
});
test('noms', () => {
  for (const [t, r] of [['DI MONTE', 'Di Monte'], ["D'ARCO", "D'Arco"], ['BLIN-DUVAL', 'Blin-Duval'], ['LEFÈVRE', 'Lefèvre'], ['ÉTIENNE', 'Étienne'], ['', ''], [undefined, '']]) assert.equal(cap(t), r);
  assert.equal(nom({ prenom: 'Zoé', nom: 'DE ROCCA' }), 'Zoé De Rocca'); assert.equal(nom({ prenom: 'Zoé' }), 'Zoé'); assert.equal(nom({ nom: 'AUBRAC' }), 'Aubrac');
  assert.equal(fam({ nom: 'A', famille: 'B' }), 'B'); assert.equal(fam({}), '');
});
test('couleurs et formes', () => {
  const c = couleurDe({ meta: { familles: { A: { couleur: '#8c2f39' } } } });
  assert.equal(c('A'), '#8c2f39'); assert.equal(c('B'), c('B')); assert.match(c('B'), /^hsl\(\d+ 38% 42%\)$/); assert.match(couleurDe({ meta: {} })('B'), /^hsl/);
  assert.notEqual(tracer('F'), tracer('M')); assert.equal(tracer(undefined), tracer('X'));
});
