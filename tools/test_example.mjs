// The example family of the help page, in each tree: node tools/test_example.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { exampleFamily } from '../public/js/example.js';
for (const a of fs.readdirSync('public/trees')) {
  const D = JSON.parse(fs.readFileSync(`public/trees/${a}/family-${a}.json`, 'utf8')), F = exampleFamily(D);
  if (!F && D.people.filter(p => !p.living).length < 12) { console.log(`${a}: too small for an example family`); continue; }
  assert.ok(F, `${a}: no example family`);
  assert.ok(F.folk.every(g => !g.p.living), `${a}: a living person in the help page`);
  assert.equal(new Set(F.folk.map(g => `${g.rank},${g.col}`)).size, F.folk.length, `${a}: two people in the same place`);
  for (const c of F.couples) if (c.to) { assert.ok(c.u.children.includes(c.to)); assert.deepEqual([...c.from].sort(), [...c.u.partners].sort()); }
  console.log(a, ':', F.folk.map(g => g.p.firstName).join(', '));
}
assert.equal(exampleFamily({ meta: { root: 'x' }, people: [], unions: [], places: {} }), null);
console.log('OK');
