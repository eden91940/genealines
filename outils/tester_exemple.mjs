// La famille d'exemple de l'aide, dans chaque arbre : node outils/tester_exemple.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { familleExemple } from '../public/js/exemple.js';
for (const a of fs.readdirSync('public/arbres')) {
  const D = JSON.parse(fs.readFileSync(`public/arbres/${a}/famille-${a}.json`, 'utf8')), F = familleExemple(D);
  if (!F && D.personnes.filter(p => !p.vivant).length < 12) { console.log(`${a} : trop petit pour une famille d'exemple`); continue; }
  assert.ok(F, `${a} : aucune famille d'exemple`);
  assert.ok(F.gens.every(g => !g.p.vivant), `${a} : un vivant dans l'aide`);
  assert.equal(new Set(F.gens.map(g => `${g.rang},${g.col}`)).size, F.gens.length, `${a} : deux personnes à la même place`);
  for (const c of F.couples) if (c.vers) { assert.ok(c.u.enfants.includes(c.vers)); assert.deepEqual([...c.de].sort(), [...c.u.conjoints].sort()); }
  console.log(a, ':', F.gens.map(g => g.p.prenom).join(', '));
}
assert.equal(familleExemple({ meta: { racine: 'x' }, personnes: [], unions: [], lieux: {} }), null);
console.log('OK');
