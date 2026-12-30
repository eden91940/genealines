// Fratries dépliées du plan : node outils/tester_voies.mjs
import assert from 'node:assert/strict';
import { choisirVoie } from '../public/js/voies.js';
const U = 46, poser = (f, voies, gares = []) => { const v = { ...f, ...choisirVoie(f, voies, gares, U) }; voies.push(v); return v; };
// Seule : tout près, du côté préféré
assert.deepEqual(choisirVoie({ x: 500, haut: 0, bas: 100, cote: -1 }, [], [], U), { x: 500 - 0.62 * U, sens: -1 });
// Même colonne, mêmes années (Otto puis Greta, et l'inverse) : chacune de son côté
{ const v = [], r = poser({ x: 500, haut: 500, bas: 760, cote: -1 }, v), g = poser({ x: 500, haut: 580, bas: 610, cote: -1 }, v); assert.equal(r.sens, -1); assert.equal(g.sens, 1); }
{ const v = [], g = poser({ x: 500, haut: 580, bas: 610, cote: -1 }, v), r = poser({ x: 500, haut: 500, bas: 760, cote: -1 }, v); assert.equal(g.sens, -1); assert.equal(r.sens, 1); }
// Même colonne, années disjointes : le côté préféré pour les deux
{ const v = []; poser({ x: 500, haut: 0, bas: 100, cote: 1 }, v); assert.equal(poser({ x: 500, haut: 200, bas: 300, cote: 1 }, v).sens, 1); }
// Trois fratries aux mêmes années : jamais deux lignes confondues
{ const v = []; for (let i = 0; i < 3; i++) poser({ x: 500, haut: i * 10, bas: 200, cote: 1 }, v);
  for (const a of v) for (const b of v) assert(a === b || Math.abs(a.x - b.x) >= 20); }
console.log('Voies des fratries : tout est bon');
