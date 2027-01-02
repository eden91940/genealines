// Layout of the Couples view: node tools/test_layout.mjs [tree]
// An extra share ("1/4" to "4/4") takes only a part of the lines to "Who are you?", the rest going with share 1.
// With the name of a tree (folder of public/trees), the long walks are limited to it: launching one process per tree is faster.
// 1. Each person of the tree taken as centre, everything unfolded or not: duplicate person, overlapping tiles,
//    crossing lines, lost tile and link, marriages between relatives linked to the same ancestors. 2. Invented cases of pedigree collapse.
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createLayout } from '../public/js/layout.js';
import { CROSS_REFS, checkFamilies } from './specifics.mjs';
import { createKinship } from '../public/js/kinship.js';
import { cohortOf, medians } from '../public/js/cohorts.js';
import { prepare } from '../public/js/living.js';
import { estimateYears } from '../public/js/years.js';
const year = id => +(id.match(/-(\d{4})$/)?.[1] || 9999), byAge = (a, b) => year(a) - year(b);
// Years as the site gives them: read, estimated, otherwise that of the id for a living person
const yearsOf = D => { const Y = estimateYears(D), P = new Map(D.people.map(p => [p.id, p])); return id => { const a = Y.get(id), y = a?.year ?? (+(id.match(/-(\d{4})$/)?.[1] || 0) || null); return y && { y, sure: a ? a.level !== 'estimated' : !!P.get(id)?.living }; }; };

function verify(L, whereAt) {
  const ranks = Map.groupBy(L.nodes, n => n.g);
  for (const r of ranks.values()) { r.sort((a, b) => a.s - b.s);
    for (let i = 1; i < r.length; i++) assert(r[i].s - r[i - 1].s >= 1 - 1e-6, `${whereAt}: ${r[i - 1].id} and ${r[i].id} overlap`); }
  // In the same interval between two rows, the sibling lines do not overlap
  const strokes = Map.groupBy(L.links.filter(l => l.kids.length), l => l.by[0].g + 1), bars = new Map();
  for (const [g, t] of strokes) { const e = t.map(l => { const xs = [(l.by[0].s + l.by.at(-1).s) / 2, ...l.kids.map(k => k.s)]; return [Math.min(...xs), Math.max(...xs), l.u.id]; }).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < e.length; i++) assert(e[i][0] > e[i - 1][1] - 1e-6, `${whereAt}: lines of ${e[i - 1][2]} and ${e[i][2]} crossed`); bars.set(g, e); }
  // A child placed lower than their siblings: their long line touches no tile, couple bracket or sibling line
  for (const l of L.links) { assert(l.by.every(p => p.g === l.by[0].g), `${whereAt}: ${l.u.id} on two rows`);
    for (const k of l.kids) { assert(k.g > l.by[0].g, `${whereAt}: ${k.id} above their parents`);
      for (let g = l.by[0].g + 1; g < k.g; g++) {
        for (const n of ranks.get(g) || []) assert(Math.abs(n.s - k.s) > .59, `${whereAt}: the line of ${k.id} runs over ${n.id}`);
        for (const [a, b, u] of bars.get(g + 1) || []) assert(k.s < a || k.s > b, `${whereAt}: the line of ${k.id} cuts that of ${u}`);
        for (const m of L.links) if (m.by[0].g === g) assert(k.s < m.by[0].s || k.s > m.by.at(-1).s, `${whereAt}: the line of ${k.id} cuts the couple ${m.u.id}`);
      } } }
  for (const l of L.links) for (const n of [...l.by, ...l.kids]) assert(L.nodes[n.k] === n, `${whereAt}: link to a missing tile`);
  for (const n of L.nodes) if (n.crossRef) assert(L.nodes[n.crossRef.k] === n.crossRef, `${whereAt}: cross-reference from ${n.id} to nothing`);
}
const duplicates = L => [...Map.groupBy(L.nodes, n => n.id)].filter(x => x[1].length > 1).map(x => x[0]);
const link = (L, u) => L.links.filter(l => l.u.id === u);

let n = 0; const layoutOf = {}, livingOf = {}, onlyTree = process.argv[2], [part, parts] = (process.argv[3] || '1/1').split('/').map(Number), trees = readdirSync('public/trees');
assert(!onlyTree || trees.includes(onlyTree), `tree unknown : ${onlyTree}`);
for (const a of trees) {
  const D = prepare(JSON.parse(readFileSync(`public/trees/${a}/family-${a}.json`, 'utf8'))), A = layoutOf[a] = createLayout(D, byAge, yearsOf(D));
  if ((onlyTree && a !== onlyTree) || part > 1) continue;
  // Couples of relatives: single tiles, each linked to their own parents as soon as these are shown
  const parents = D.unions.filter(u => u.partners.length === 2 && A.kinship(...u.partners));
  for (const p of D.people) for (const allUnfolded of [false, true]) {
    const L = A.layOut(p.id, { allUnfolded }), whereAt = `${a}, ${p.id}${allUnfolded ? ', all unfolded' : ''}`; verify(L, whereAt); n++;
    assert.deepEqual(duplicates(L), [], `${whereAt} : people en double`);
    for (const x of L.nodes) assert(!x.crossRef || CROSS_REFS.has(x.id), `${whereAt}: cross-reference from ${x.id}`);
    for (const u of parents) for (const c of u.partners) { const k = L.nodes.find(x => x.id === c), pu = A.unionParents.get(c);
      if (k && link(L, pu.id).length) assert(L.parentLink.get(k.k)?.u === pu, `${whereAt}: ${c} without a link to their parents, though shown`); }
  }
  // Centred on one of the two: the common ancestors are there, linked to both branches
  for (const u of parents) for (const c of u.partners) { const L = A.layOut(c), common = A.kinship(...u.partners)[2];
    for (const x of common) assert(L.nodes.some(m => m.id === x), `${a}, ${c}: common ancestor ${x} missing`); }
  console.log(`${a}: ${parents.length} couple(s) of parents`);
}

const toReview = Object.entries(layoutOf).filter(([a]) => !onlyTree || a === onlyTree), picked = part > 1 ? [] : toReview;
// Centring the tree is offered only if it shows more than the person and their partners
for (const [a, A] of picked) { let no = 0;
  for (const p of JSON.parse(readFileSync(`public/trees/${a}/family-${a}.json`, 'utf8')).people) {
    const nearest = new Set([p.id, ...(A.unionsOf.get(p.id) || []).flatMap(u => u.partners)]), more = A.layOut(p.id, { allUnfolded: true, siblingGroups: true }).nodes.some(n => !nearest.has(n.id));
    assert.equal(A.centrable(p.id), more, `${a}, ${p.id} : centrable`); no += !more; }
  console.log(`${a}: ${no} person(s) with nothing to show at the centre`); }

// --- Siblings of the ancestors: each person as centre, branches closed, then opened one by one and in pairs ---
// A duplicate person is allowed only if their second place carries a cross-reference to the first
const copies = (L, whereAt) => { for (const id of duplicates(L)) assert(L.nodes.filter(x => x.id === id && !x.crossRef).length <= 1, `${whereAt}: ${id} twice without a cross-reference`); };
const count = { closedOnes: 0, openOnes: 0, refusedOnes: 0, crossRefs: 0, partners: 0 };
for (const [a, A] of picked) for (const p of JSON.parse(readFileSync(`public/trees/${a}/family-${a}.json`, 'utf8')).people) for (const allUnfolded of [false, true]) {
  const whereAt = `${a}, ${p.id}, siblings${allUnfolded ? ', all unfolded' : ''}`, L = A.layOut(p.id, { allUnfolded, siblingGroups: true }), ids = new Set(L.nodes.map(n => n.id)), living = livingOf[a] ||= new Map(JSON.parse(readFileSync(`public/trees/${a}/family-${a}.json`, 'utf8')).people.map(p => [p.id, !!p.living]));
  verify(L, whereAt); assert.deepEqual(duplicates(L), [], `${whereAt} : people en double`); count.closedOnes++; count.crossRefs += L.nodes.some(n => n.crossRef && !CROSS_REFS.has(n.id));
  // All the brothers and sisters of each ancestor shown are there, and every "+" counts people who are really hidden
  for (const l of L.links) if (l.by[0].g < 0 && l.kids.length) for (const e of A.unionChildren(l.u)) assert(ids.has(e), `${whereAt} : ${e} absent`);
  for (const n of L.nodes) assert(!(n.moreD <= 0) && !(n.moreA <= 0), `${whereAt}: empty flap on ${n.id}`);
  // The partners of each brother or sister are there too, as soon as one of the two is living
  for (const l of L.links) if (l.by[0].g < 0) for (const k of l.kids) if (!L.links.some(x => x.by.includes(k) && x.kids.length)) for (const u of A.unionsOf.get(k.id) || []) for (const x of u.partners)
    if (x !== k.id && living.has(x) && (living.get(x) || living.get(k.id))) { assert(ids.has(x), `${whereAt}: ${x}, partner of ${k.id}, missing`); count.partners++; }
  // So are the other partners of an ancestor, unless two of the siblings are ancestors (relatives married)
  for (const l of L.links) if (l.by[0].g < 0 && l.kids.length) for (const k of l.by) if (!L.parentLink.get(k.k) || L.parentLink.get(k.k).kids.filter(e => L.links.some(x => x.by.includes(e) && x.kids.length)).length < 2)
    for (const u of A.unionsOf.get(k.id) || []) for (const x of u.partners) if (living.has(x) && (living.get(x) || living.get(k.id))) assert(ids.has(x), `${whereAt}: ${x}, other partner of ${k.id}, missing`);
  const col = L.nodes.filter(n => n.g <= 0 && n.moreD && L.parentLink.get(n.k) && !L.links.some(l => l.by.includes(n) && l.kids.length)).map(n => n.id);
  const step = Math.max(1, Math.floor(col.length / 3));
  for (let i = 0; i < col.length; i += step) for (const keys of [[col[i]], [col[(i + 1) % col.length], col[i]]]) {
    const M = A.layOut(p.id, { allUnfolded, siblingGroups: true, opened: new Set(keys.map(x => 'd:' + x)) }), whereM = `${whereAt}, open ${keys.join(' and ')}`;
    verify(M, whereM); copies(M, whereM); count.openOnes++;
    const n = M.nodes.find(x => x.id === col[i]);
    assert(n, `${whereM} : ${col[i]} vanished`);
    if (M.refused.includes(col[i])) count.refusedOnes++; else assert(n.lessD || M.nodes.some(x => x.crossRef), `${whereM}: ${col[i]} does not open`);
  }
}
console.log(`siblingGroups : ${JSON.stringify(count)}`);
// "All siblings" opens at once the branches of the youngest: what branches() offers fits together, without refusing anything.
// Here all siblings are wanted, then only those of the parents and the centre (the cousins, nephews and nieces)
{ const summary = { layouts: 0, branches: 0 };
  for (const [a, A] of picked) for (const p of JSON.parse(readFileSync(`public/trees/${a}/family-${a}.json`, 'utf8')).people) for (const allUnfolded of [false, true]) for (const min of [-99, -1]) {
    const ids = A.branches(p.id, { allUnfolded }, n => n.g >= min), whereAt = `${a}, ${p.id}, branches ${min}${allUnfolded ? ', all unfolded' : ''}`;
    const L = A.layOut(p.id, { allUnfolded, siblingGroups: true, opened: new Set(ids.map(x => 'd:' + x)) });
    verify(L, whereAt); copies(L, whereAt); assert.deepEqual(L.refused, [], whereAt); summary.layouts++; summary.branches += ids.length;
    for (const id of ids) assert(L.nodes.some(n => n.id === id && (n.lessD || n.crossRef)) || L.nodes.some(n => n.crossRef), `${whereAt}: ${id} does not open`);
  }
  console.log(`branches openOnes together : ${JSON.stringify(summary)}`); }
// --- Line to the person of "Who are you?": all the people of the path are there, linked one by one, without crossing ---
{ const summary = { lines: 0, onlyOnes: 0, crossRefs: 0 };
  for (const [a, A] of toReview) {
    const D = JSON.parse(readFileSync(`public/trees/${a}/family-${a}.json`, 'utf8')), K = createKinship(D), ids = D.people.map(p => p.id);
    // The root, then people taken from all over the tree
    for (const [k, me] of [...new Set([D.meta.root, ...D.people.filter((p, i) => p.living && i % 9 === 0).map(p => p.id), ...ids.filter((_, i) => i % 97 === 0)])].entries()) for (const id of ids.filter((_, j) => (k + j) % parts === part - 1)) {
      const line = K.link(me, id)?.stages.map(e => e.id).reverse(); if (!line) continue;
      for (const o of [{}, { allUnfolded: true }, { siblingGroups: true }, ...(k ? [] : [{ siblingGroups: true, opened: new Set(A.branches(id, {}, n => n.g >= -1).map(x => 'd:' + x)) }])]) {
        const L = A.layOut(id, { ...o, line }), whereAt = `${a}, ${id}, line to ${me} ${JSON.stringify(o)}`;
        verify(L, whereAt); copies(L, whereAt); summary.lines++; summary.onlyOnes += !!L.aloneF; summary.crossRefs += L.nodes.some(n => n.copy);
        assert.deepEqual(L.line, line, `${whereAt}: line rendered`);
        for (let i = 1; i < line.length; i++) { const [x, y] = [line[i - 1], line[i]];
          assert(L.links.some(l => { const t = [...l.by, ...l.kids].map(n => n.id); return t.includes(x) && t.includes(y); }), `${whereAt}: ${x} and ${y} not linked`); }
        // At the junction, where the line goes down again: all the siblings are there
        for (let i = 1; i < line.length - 1; i++) { const u = A.unionParents.get(line[i - 1]), v = A.unionParents.get(line[i + 1]);
          if (u?.partners.includes(line[i]) && v?.partners.includes(line[i])) for (const e of [...A.unionChildren(u), ...A.unionChildren(v)]) assert(L.nodes.some(n => n.id === e), `${whereAt}: ${e} missing from the junction`); }
      }
    }
  }
  console.log(`lines: ${JSON.stringify(summary)}`); }
// What is specific to our families
checkFamilies({ layoutOf, link });

// Invented cases: "child: father mother" per line
function tree(txt, living = false, years = null) {
  const unions = new Map(), pers = new Map();
  const pers1 = (id, sex) => { if (!pers.has(id)) pers.set(id, { id, sex, living }); else if (sex) pers.get(id).sex = sex; };
  for (const x of txt.trim().split('\n')) { const [e, ps] = x.trim().split(': '), [a, b] = ps.split(' '), k = `${a}-${b}`;
    pers1(a, 'M'); pers1(b, 'F'); pers1(e); if (!unions.has(k)) unions.set(k, { id: k, partners: [a, b], children: [] }); unions.get(k).children.push(e); }
  return createLayout({ people: [...pers.values()], unions: [...unions.values()] }, () => 0, years);
}
const scenario = {
  // first cousins; the shared brothers and sisters are at the outer edges (father's father, mother's mother)
  'first cousins': ['e: p m\np: a b\nm: c d\na: X Y\nd: X Y\nb: b1 b2\nc: c1 c2', { asc: 1, desc: 1 }],
  'uncle and niece': ['e: o n\no: X Y\nn: f g\nf: X Y', { asc: 1, desc: 1 }],
  'two brothers, two sisters': ['e: p m\np: a b\nm: c d\na: X Y\nc: X Y\nb: V W\nd: V W', { crossRef: true }],
  'half-brothers': ['e: p m\np: a b\nm: c d\na: X Y\nc: X Z\nX: X1 X2', { crossRef: true }],
  'three branches': ['e: p m\np: a b\nm: c d\na: a1 a2\nb: b1 b2\nc: c1 c2\na2: X Y\nb1: X Y\nc2: X Y', {}],
  // widower remarried to his wife's sister: a single tile, between the two sisters, even if age separates them
  'husband of two sisters': ['A: X Y\nk: X Y\nB: X Y\nf: Z A\nh: Z B\ni: Z B', { desc: 1 }],
  // the partner from a higher generation goes down to the row of the other; the child is drawn only once
  'cousins of 2nd and 3rd degree': ['e: p m\np: a b\nm: c d\nc: f g\na: X Y\nf: X Y\nz: X Y\nk: a b\nl: c d', { asc: 1, desc: 1 }],
  // the same person has two daughters married to two cousins, sons of two different brothers
  'two sisters, two cousins': ['p: a b\nq: c d\nm: f g\nn: f g\na: X Y\nc: X Y\ng: X Y\ne: p m\nh: q n', { desc: 1 }],
  // two marriages with children, beside a marriage of cousins
  'two marriages': ['a: X Y\nd: X Y\nw: X Y\np: a b\nm: c d\ne: p m\ni: w v\nj: w v\nk: w v\nl: w v\no: w t', { desc: 1 }],
  'many siblings': ['e: p m\nf: p m\np: a b\nm: c d\na: X Y\nz: X Y\nw: X Y\nd: X Y\nk: z q\nl: w v', { desc: 1 }],
};
for (const [name, [txt, att]] of Object.entries(scenario)) {
  const A = tree(txt);
  for (const [direction, c] of [['asc', 'e'], ['desc', 'X']]) {
    const L = A.layOut(c, { allUnfolded: true }); verify(L, `${name}, ${direction}`);
    if (att[direction]) assert.deepEqual(duplicates(L), [], `${name}, ${direction}`);
    if (att.crossRef && direction === 'asc') assert(L.nodes.some(x => x.crossRef), `${name}: no cross-reference`);
    console.log(`${name}, ${direction}: ${L.nodes.length} tiles, ${L.nodes.filter(x => x.crossRef).length} cross-reference(s), duplicates: ${duplicates(L).join(' ') || 'nobody'}`);
  }
}
// Parents each with another partner: beside them, on the outer side, before their brothers and sisters; only with the siblings, and if someone is living
for (const living of [true, false]) {
  const A = tree('e: p m\nh: p x\ni: y m\np: a b\nq: a b\nm: c d\nn: c d', living);
  assert(!A.layOut('e').nodes.some(n => 'xy'.includes(n.id)), 'other partners without the siblings');
  const L = A.layOut('e', { siblingGroups: true }), at = new Map(L.nodes.map(n => [n.id, n.s])); verify(L, 'parents with other partners');
  assert.deepEqual(duplicates(L), []); assert.equal(at.has('x') && at.has('y'), living);
  if (living) assert.deepEqual(['q', 'x', 'p', 'm', 'y', 'n'].sort((a, b) => at.get(a) - at.get(b)).join(''), 'qxpmyn');
}
// Rows by year of birth: "child: father mother" per line, years apart. x is a late child: closer to the row of the grandchildren than to that of the cousins
{ const born = { X: 1940, Y: 1942, a: 1962, d: 1980, b: 1964, v: 1982, e: 1988, f: 1990, k: 1992, g: 2014, h: 2016, x: 2024, z: 2026 };
  const txt = 'a: X Y\nd: X Y\ne: a b\nf: a b\nk: a b\ng: e w\nh: f t\nx: d v', years = id => born[id] ? { y: born[id], sure: true } : null;
  const at = (A, c, o = { allUnfolded: true }) => { const L = A.layOut(c, o); verify(L, `late child, ${c}`); assert.deepEqual(duplicates(L), []); return [new Map(L.nodes.map(n => [n.id, n.g])), L]; };
  const [before] = at(tree(txt), 'X'), [after, L] = at(tree(txt, false, years), 'X');
  assert.equal(before.get('x'), before.get('e'), 'without years, the row is the rank of descent');
  assert.equal(after.get('x'), after.get('g'), 'the late child is on the row of their own time'); assert.equal(after.get('e'), before.get('e'), 'the cousins do not move');
  const m = medians(L.nodes, years); assert.equal(cohortOf(m.get(after.get('x')).y), cohortOf(2024), 'row of Generation Alpha');
  // The same from a cousin, in an open branch of the parents' siblings, and on the line to "Who are you?"
  const from = at(tree(txt, false, years), 'e', { siblingGroups: true, opened: new Set(['d:d']) })[0]; assert.equal(from.get('x'), from.get('g'), 'open branch');
  const line = at(tree(txt, false, years), 'e', { line: ['e', 'a', 'X', 'd', 'x'] })[0]; assert.equal(line.get('x'), line.get('g'), 'line');
  // No row of their time yet: it is created. Their own children follow. Brothers and sisters stay side by side, and a small gap moves nobody
  born.g = born.h = 1999; assert.equal(at(tree('e: a b\nf: a b\na: X Y\nd: X Y\nk: a b\nx: d v', false, years), 'X')[0].get('x'), 3, 'row created');
  born.x = 1975; born.d = 1950; assert.equal(at(tree(txt + '\nz: x u', false, years), 'X')[0].get('x'), 2, 'an early child stays');
  born.g = born.h = 2014; born.x = 2012; born.d = 1980; born.z = 2040; const two = at(tree(txt + '\ny: d v\nz: x u', false, years), 'X')[0];
  assert.equal(two.get('x'), two.get('y'), 'brothers and sisters together'); assert.equal(two.get('z'), two.get('x') + 1, 'their children follow'); }
console.log(`=> ${n} layouts of the trees and ${Object.keys(scenario).length} invented cases: good.`);
