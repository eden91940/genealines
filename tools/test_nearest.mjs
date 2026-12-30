// Test of the first names offered by "Who are you?": node tools/test_nearest.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { TREES } from '../server/trees.js';
import { closeGenerations, offerable } from '../public/js/nearest.js';
const DAY = new Date(2026, 11, 29);

test('living people aged 12 or more, or without a birth date', () => {
  const birthOf = date => offerable({ living: true, birth: { date } }, DAY);
  assert.deepEqual(['2014-12-29', '2014-12-30', '2014-12', '2014', '2013', '~1942'].map(birthOf), [true, false, false, false, true, true]);
  assert.equal(offerable({ living: true }, DAY), true); assert.equal(offerable({ birth: { date: '1950' } }, DAY), false); assert.equal(offerable(undefined, DAY), false);
});

test('each tree offers only people who can be asked the question, without duplicates', () => {
  for (const a of Object.keys(TREES)) {
    const D = JSON.parse(readFileSync(new URL(`../public/trees/${a}/family-${a}.json`, import.meta.url), 'utf8')), P = new Map(D.people.map(p => [p.id, p]));
    const l = closeGenerations(D, DAY), ids = l.flatMap(([, x]) => x);
    assert.ok(ids.length > 4 || D.people.length < 12, a); assert.equal(new Set(ids).size, ids.length, a); assert.ok(l.every(([, x]) => x.length), a);
    for (const id of ids) assert.ok(offerable(P.get(id), DAY), id);
    for (const id of D.meta.partners || []) assert.ok(ids.includes(id), id);
    console.log(a, l.map(([t, x]) => `${t} : ${x.map(i => P.get(i).firstName).join(', ')}`).join(' | '));
  }
});
