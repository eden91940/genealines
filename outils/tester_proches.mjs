// Test des prénoms proposés par « Qui es-tu ? » : node outils/tester_proches.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { ARBRES } from '../serveur/arbres.js';
import { generationsProches, proposable } from '../public/js/proches.js';
const JOUR = new Date(2026, 11, 29);

test('vivants d\'au moins 12 ans, ou sans date de naissance', () => {
  const ne = date => proposable({ vivant: true, naissance: { date } }, JOUR);
  assert.deepEqual(['2014-12-29', '2014-12-30', '2014-12', '2014', '2013', '~1942'].map(ne), [true, false, false, false, true, true]);
  assert.equal(proposable({ vivant: true }, JOUR), true); assert.equal(proposable({ naissance: { date: '1950' } }, JOUR), false); assert.equal(proposable(undefined, JOUR), false);
});

test('chaque arbre ne propose que des personnes à qui poser la question, sans doublon', () => {
  for (const a of Object.keys(ARBRES)) {
    const D = JSON.parse(readFileSync(new URL(`../public/arbres/${a}/famille-${a}.json`, import.meta.url), 'utf8')), P = new Map(D.personnes.map(p => [p.id, p]));
    const l = generationsProches(D, JOUR), ids = l.flatMap(([, x]) => x);
    assert.ok(ids.length > 4 || D.personnes.length < 12, a); assert.equal(new Set(ids).size, ids.length, a); assert.ok(l.every(([, x]) => x.length), a);
    for (const id of ids) assert.ok(proposable(P.get(id), JOUR), id);
    for (const id of D.meta.conjoints || []) assert.ok(ids.includes(id), id);
    console.log(a, l.map(([t, x]) => `${t} : ${x.map(i => P.get(i).prenom).join(', ')}`).join(' | '));
  }
});
