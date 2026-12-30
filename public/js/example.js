// The small family of the help page (help.html), taken from the tree shown: a couple, their parents, and the parents of one of them.
// Eight deceased people at most, never a living one; preferably short first names (everything fits on a phone), places
// on the map and ancestors close to the root. Test: node tools/test_example.mjs
const SHORT_LABEL = 9;
export function exampleFamily(D, firstName = p => p.firstName || '') {
  const P = new Map(D.people.map(p => [p.id, p])), dead = id => P.has(id) && !P.get(id).living && !!firstName(P.get(id));
  const place = p => [p.birth?.place, p.baptism?.place].find(l => Number.isFinite(D.places[l]?.lat)) || null;
  const bornF = new Map(); for (const u of D.unions) if (u.partners.length === 2) for (const e of u.children || []) if (!bornF.has(e)) bornF.set(e, u);
  const rank = new Map(); { const f = [[D.meta.root, 0]]; while (f.length) { const [x, n] = f.shift(); if (rank.has(x)) continue; rank.set(x, n); for (const y of bornF.get(x)?.partners || []) f.push([y, n + 1]); } }
  let better = null;
  for (const u of D.unions) {
    if (u.partners.length !== 2 || !u.partners.every(dead)) continue;
    const [a, b] = u.partners.map(x => bornF.get(x)); if (!a || !b || ![...a.partners, ...b.partners].every(dead)) continue;
    for (const [c1, c2, e1, e2] of [[a, b, ...u.partners], [b, a, u.partners[1], u.partners[0]]]) for (const child of [...c1.partners, null]) {
      const g = child && bornF.get(child); if (child && !g?.partners.every(dead)) continue;
      const ids = [...new Set([e1, e2, ...c1.partners, ...c2.partners, ...(g?.partners || [])])]; if (ids.length !== (g ? 8 : 6)) continue;
      const ps = ids.map(x => P.get(x)), far = Math.min(...u.partners.map(x => rank.get(x) ?? 50));
      const note = (g ? 0 : 1000) + 300 * ps.filter(p => !place(p)).length + 100 * ps.reduce((s, p) => s + Math.max(0, firstName(p).length - SHORT_LABEL), 0)
        + 10 * far + 3 * (8 - new Set(ps.map(firstName)).size) - new Set(ps.map(place)).size;
      if (!better || note < better.note) better = { note, bottom: u, e1, e2, left: c1, right: c2, child, topY: g || null, ids };
    }
  }
  if (!better) return null;
  // Columns, from left to right: the child of the oldest ones first, then their partner, then the other couple. Rows: 0 at the top.
  const { e1, e2, left, right, child, topY, ids, bottom } = better, pair = (u, x) => x ? [x, u.partners.find(y => y !== x)] : u.partners;
  const fam = x => P.get(x).family || P.get(x).surname, sameLine = (x, xs) => xs.find(y => fam(y) === fam(x)) || xs[0];
  const [p0, p1] = pair(left, child), q = pair(right, sameLine(e2, right.partners)), h = topY ? pair(topY, sameLine(child, topY.partners)) : [];
  const col = { [p0]: 0, [p1]: 1, [q[0]]: 2, [q[1]]: 3 }; col[e1] = col[sameLine(e1, [p0, p1])]; col[e2] = 2;
  if (topY) { col[h[0]] = 0; col[h[1]] = 1; }
  const row = x => h.includes(x) ? 0 : x === e1 || x === e2 ? 2 : 1;
  return { folk: ids.map(id => ({ id, p: P.get(id), col: col[id], rank: row(id), place: place(P.get(id)) })), couples: [
    ...(topY ? [{ u: topY, from: h, to: child }] : []), { u: left, from: [p0, p1], to: e1 }, { u: right, from: q, to: e2 }, { u: bottom, from: [e1, e2], to: null }] };
}
