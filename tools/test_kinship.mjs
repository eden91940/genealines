// Kinship seen from the root (or from another person): node tools/test_kinship.mjs [my-id] [--you]
// Shows, for each person of the tree, the phrase and the path; reports the people without a link.
import { readFileSync } from 'node:fs';
import { FIRST } from '../server/trees.js';
import { createKinship } from '../public/js/kinship.js';
const D = JSON.parse(readFileSync(`public/trees/${FIRST}/family-${FIRST}.json`, 'utf8'));
const args = process.argv.slice(2), you = args.includes('--you');
const me = args.find(a => !a.startsWith('-')) || D.meta.root;
const L = createKinship(D);
let without = 0;
for (const p of D.people) {
  if (p.id === me) continue;
  const r = L.link(me, p.id, { you });
  if (!r) { without++; console.log(`  —  ${p.id}: no link found`); continue; }
  console.log(`${p.id.padEnd(34)} ${r.phrase.replace(/<[^>]+>/g, '')}`);
  console.log(`${''.padEnd(34)}   ${r.stages.map(e => `${e.role ? e.role + ' ' : ''}${L.firstName(e.id)}${e.withRest ? ' and ' + L.firstName(e.withRest) : ''}`).join(' › ')}`);
}
console.log(`=> ${D.people.length - 1 - without} links, ${without} without a link.`);
