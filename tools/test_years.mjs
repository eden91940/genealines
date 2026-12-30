// Test of the years of the chart: node tools/test_years.mjs [file]
// Fails (code 1) if a parent and child have incompatible years (gap < 15 years, too large,
// or birth after a parent's death). Also shows each estimated year and its reason.
import { readFileSync } from 'node:fs';
import { FIRST } from '../server/trees.js';
import { estimateYears, inconsistencies } from '../public/js/years.js';
const path = process.argv.slice(2).find(a => !a.startsWith('-')) || `public/trees/${FIRST}/family-${FIRST}.json`;
const D = JSON.parse(readFileSync(path, 'utf8'));
const A = estimateYears(D), P = new Map(D.people.map(p => [p.id, p]));
const name = id => `${P.get(id)?.firstName || ''} ${P.get(id)?.surname || ''} [${id}]`;
const is = [...A].filter(([, a]) => a.level === 'estimated');
const byLevel = {}; for (const [, a] of A) byLevel[a.level] = (byLevel[a.level] || 0) + 1;
console.log(`Years: ${JSON.stringify(byLevel)}`);
if (process.argv.includes('-v')) for (const [id, a] of is) console.log(`  ≈${a.year}  ${name(id)}: from ${a.reason}${a.conflict ? ' (bounds contradictoires)' : ''}`);
const withoutYear = D.people.filter(p => !p.living && !A.has(p.id));
if (withoutYear.length) console.log(`No year (nothing to go by): ${withoutYear.map(p => p.id).join(', ')}`);
const conflicts = is.filter(([, a]) => a.conflict);
for (const [id] of conflicts) console.log(`WARNING: contradictory bounds for ${name(id)}`);
const inc = inconsistencies(D, A);
for (const i of inc) console.log(`ERROR : ${name(i.parent)} → ${name(i.child)} : ${i.motive || `gap of ${i.gap} years`} (${i.levels || 'dates readOnes'})`);
console.log(`=> ${inc.length} inconsistency(ies), ${conflicts.length} warning(s).`);
process.exit(inc.length ? 1 : 0);
