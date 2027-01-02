// Layout of the "Couples" view: who is shown, on which row, in which place. Depends only on cohorts.js,
// shared by the site and by tools/test_layout.mjs (node).
//
// g = row (0 = centre, negative = ancestors), s = position across, in cells.
// One link = one union: parents in row g, children shown in row g + 1.
//
// Rows by year of birth: children born a generation later than the others of their row go down to the row of their time, with a longer line
// (lateChildren, js/cohorts.js): the drawing is made once by rank of descent, then again with these children lower.
//
// Pedigree collapse (cousins married: same ancestors by two paths): a branch is drawn only once.
// - Ancestors: the shared couple is placed in the middle, above the brothers and sisters whose parents they are.
// - Descendants: the couple of cousins has only one place, each linked to their own parents, with their children only once.
// - Partners of different generations (uncle and niece, 2nd and 3rd degrees): both on the lowest row, with a longer line;
//   on the ancestors' side, the shared couple goes above the longer of the two branches.
// - The centre married a relative: the ancestors of both are drawn, up to the common ancestors.
// - A descendant of the centre married a nephew or a great-niece of the centre: the branch of that partner is drawn too ("bridge").
// - A partner married to two children of the same couple (widower remarried to his wife's sister) has only one tile, between the two.
// - When merging would make lines cross,
//   the second place carries a cross-reference (node.crossRef = tile where the branch is drawn) instead of a copy.
//
// Siblings (siblingGroups option): the brothers and sisters of each ancestor shown, on the side away from their partner.
// - The branch of one of them opens ("d:id") on the edge of the tree, the only place where it crosses nothing: the couples leading to it
//   turn towards that edge. There are only two edges: the branch opened last wins, the others are returned in refused.
// - While their branch is closed, their partners are beside them if one of the two is living (mates): the first on the left, the next ones on the right.
// - So are the other partners of an ancestor (a parent's new partner), on the side away from the one the tree descends from.
// - branches() chooses those that "All siblings" opens by itself (the cousins, nephews and nieces of recent generations).

import { lateChildren } from './cohorts.js';

const GAP = 1.25, SIBLING_GAP = 1.5, EDGE_GAP = 1.15, DESC_DEPTH = 2, BETWEEN = 4, EPS = 1e-6;

// Line (line option: [centre, …, person of "Who are you?"], the path of js/kinship.js): all the people between the two.
// - What goes straight up or down from the centre extends its ancestors or descendants, beyond the depth shown.
// - The rest (going down to a cousin, through a marriage) leaves from the right edge, where the tree of the centre turns, and always goes right:
//   extend(). Its tiles carry "line"; a person already shown elsewhere has a cross-reference there.
// - If the tree of the centre cannot turn towards that edge (marriages between relatives), its shared branches are no longer joined (cross-references);
//   if that is not enough, the line is drawn alone ("aloneF").

// D: data; byAge(a, b): order of the children; yearOf(id): { y, sure } or null, for the rows (without it, they follow the rank of descent alone)
export function createLayout(D, byAge, yearOf = null) {
  const P = new Map(D.people.map(p => [p.id, p])), unionParents = new Map(), unionsOf = new Map();
  for (const u of D.unions) {
    for (const e of u.children || []) if (P.has(e)) unionParents.set(e, u);
    for (const c of u.partners) if (P.has(c)) { if (!unionsOf.has(c)) unionsOf.set(c, []); unionsOf.get(c).push(u); }
  }
  const unionChildren = u => (u.children || []).filter(x => P.has(x));
  const unionYear = u => +(u.marriage?.date || '').match(/\d{4}/)?.[0] || 9999;
  const sortedUnions = id => (unionsOf.get(id) || []).slice().sort((a, b) => unionYear(a) - unionYear(b));
  const other = (u, id) => u.partners.find(x => x !== id && P.has(x));
  const partnersOf = id => (unionsOf.get(id) || []).map(u => other(u, id)).filter(Boolean);
  function fatherMother(u) {
    const cs = u.partners.map(x => P.get(x)).filter(Boolean);
    let fa = cs.find(p => p.sex === 'M'), mo = cs.find(p => p.sex === 'F');
    for (const p of cs) if (p !== fa && p !== mo) { if (!fa) fa = p; else if (!mo) mo = p; }
    return [fa, mo].filter(Boolean);
  }
  const ancestorsOf = id => { const seen = new Set(); (function m(x) { const u = unionParents.get(x); u && u.partners.forEach(p => { if (P.has(p) && !seen.has(p)) { seen.add(p); m(p); } }); })(id); return seen; };
  const descendants = id => { const seen = new Set(); (function d(x) { (unionsOf.get(x) || []).forEach(u => unionChildren(u).forEach(e => { if (!seen.has(e)) { seen.add(e); d(e); } })); })(id); return seen; };

  // Path down from s to x ([s, …, x]), through filiations; null if x does not descend from s
  const climb = (x, s) => { if (x === s) return [s]; for (const p of unionParents.get(x)?.partners || []) { const m = P.has(p) && climb(p, s); if (m) return [...m, x]; } return null; };
  // Kinship of two people: [degree of x, degree of y, closest common ancestors]; null without a common ancestor
  const degrees = id => { const m = new Map([[id, 0]]); for (const [x, d] of m) for (const p of unionParents.get(x)?.partners || []) if (P.has(p) && !m.has(p)) m.set(p, d + 1); return m; };
  function kinship(x, y) {
    const A = degrees(x), B = degrees(y); let r = null;
    for (const [z, a] of A) { const b = B.get(z); if (b === undefined) continue;
      if (!r || a + b < r[0] + r[1]) r = [a, b, [z]]; else if (a === r[0] && b === r[1]) r[2].push(z); }
    return r;
  }
  const parentSpouse = id => sortedUnions(id).map(u => other(u, id)).find(x => { const k = x && unionsOf.get(x).length === 1 && kinship(id, x); return k && k[0] && k[1] && k[0] <= 4 && k[1] <= 4; });

  // Each person of the line is shown and linked to the next
  const linkedOne = (L, line) => { const setOf = L.links.map(l => new Set([...l.by, ...l.kids].map(n => n.id))); return line.every((x, i) => !i || setOf.some(t => t.has(x) && t.has(line[i - 1]))); };
  // The line cut into steps: 'h' to a parent, 'b' to a child, 'm' to a partner, each with its union.
  // i0: end of the straight climb or descent from the centre; remaining: the line goes on after it.
  function drawLane(ids) {
    const step = [], unions = [];
    ids.slice(1).forEach((y, i) => { const x = ids[i], ux = unionParents.get(x), uy = unionParents.get(y);
      const [t, u] = ux?.partners.includes(y) ? ['h', ux] : uy?.partners.includes(x) ? ['b', uy] : ['m', unionsOf.get(x).find(u => u.partners.includes(y))];
      step.push(t); unions.push(u); });
    let i0 = 0; while (step[0] !== 'm' && step[i0] === step[0]) i0++;
    return { ids, step, unions, i0, remaining: i0 < step.length };
  }

  // The drawing by rank of descent, then with the late children on the row of their time, if it stays readable: otherwise, those that allow it
  function layOut(c, options = {}) {
    const L = drawTree(c, options); if (!yearOf) return L;
    // Who stays just below their parents: the centre, what it descends from (and its partners, when they are relatives), and the children from whom the line goes up
    const above = new Set([c, ...partnersOf(c)].flatMap(x => [x, ...ancestorsOf(x)]));
    (L.line || []).forEach((x, i, t) => { if (unionParents.get(x)?.partners.includes(t[i + 1])) above.add(x); });
    const down = lateChildren(L, yearOf, l => l.kids.some(k => above.has(k.id)));
    if (!down.size) return L;
    const people = M => M.nodes.map(n => n.id).sort().join(), all = people(L), crossed = L.nodes.filter(n => n.crossRef).length;
    const trial = d => { const M = drawTree(c, { ...options, down: d }); return people(M) === all && !M.aloneF === !L.aloneF && M.nodes.filter(n => n.crossRef).length <= crossed && readable(M.nodes, M.links) ? M : null; };
    let best = trial(down); if (best) return best;
    const kept = new Map();
    for (const [u, d] of down) { kept.set(u, d); const M = trial(kept); if (M) best = M; else kept.delete(u); }
    return best || L;
  }

  // Beyond the default depth, an open branch ("a:id" ancestors, "d:id" descendants) goes on
  // alreadyThere: the branch of c alone (its descendants), beside a tree where these people are already shown
  function drawTree(c, options = {}, alreadyThere = null) {
    const { opened = new Set(), allUnfolded = false, siblingGroups = false, line = null, lane: V = null, junction = null, down = new Map() } = options;
    const below = (u, g) => g + 1 + (down.get(u) || 0); // row of the children of u, whose parents are on row g
    if (line) {
      const without = { opened, allUnfolded, siblingGroups, down };
      if (line[0] !== c || line.length < 2) return drawTree(c, without);
      // The whole path is already there: nothing to change, except the siblings at the junction if they are missing
      const lane = drawLane(line), L = drawTree(c, without);
      if (linkedOne(L, line)) {
        const us = new Set(lane.step.flatMap((t, i) => t === 'b' && lane.step[i - 1] === 'h' ? [lane.unions[i - 1], lane.unions[i]] : []));
        const complete = M => [...us].every(u => unionChildren(u).every(e => M.nodes.some(n => n.id === e)));
        if (complete(L)) return { ...L, line };
        const M = drawTree(c, { ...without, junction: us }); return { ...(complete(M) && linkedOne(M, line) && readable(M.nodes, M.links) ? M : L), line };
      }
      for (const trial of ['joined', 'separatedF', 'aloneF']) { const aloneF = trial === 'aloneF', M = drawTree(c, { ...without, lane: { ...lane, aloneF, separatedF: trial === 'separatedF' } }); if (aloneF || (M.ok && linkedOne(M, line))) return { ...M, line, aloneF }; }
    }
    const exitLine = V && V.remaining ? V.i0 : -1; // rank, in the line, of the person from whom the rest leaves to the right
    const toExit = id => exitLine >= 0 && V.step[0] !== 'h' && V.ids.indexOf(id) <= exitLine ? V.unions[V.ids.indexOf(id)] : null;
    // On the line, the union that leads to the rest is the last one, therefore on the right
    const unionsL = id => { const u = toExit(id), l = sortedUnions(id); return u ? [...l.filter(x => x !== u), u] : l; };
    const exitSpouse = exitLine >= 0 && V.step[exitLine] === 'm' ? V.ids[exitLine + 1] : null;
    const outside = new Set(exitLine >= 0 ? V.ids.slice(exitLine + 1) : []); // placed by extend()
    // Partners beside a sibling whose branch is closed, among those that free(partner) leaves: s, their place from the sibling
    const mates = (id, free) => !siblingGroups ? [] : sortedUnions(id).map(u => ({ u, id: other(u, id) }))
      .filter((m, i, l) => m.id && l.findIndex(x => x.id === m.id) === i && (P.get(id).living || P.get(m.id).living) && !outside.has(m.id) && free(m.id)).map((m, i) => ({ ...m, s: i || -1 }));
    const copy = id => id !== c && !!alreadyThere?.has(id), elsewhere = (u, id, e) => copy(e) && copy(other(u, id));
    const remaining = (key, r, prof) => allUnfolded ? Infinity : opened.has(key) ? Math.max(r, prof) : r;
    let nodes = [], links = [];
    const add = (id, g, s) => { const n = { k: nodes.length, id, g, s }; nodes.push(n); return n; };

    const beside = (n, ms) => { for (const m of ms) links.push({ u: m.u, by: [n, add(m.id, n.g, n.s + m.s)].sort((a, b) => a.s - b.s), kids: [] }); };

    if (V?.aloneF) {
      const n = add(c, 0, 0), u = unionParents.get(c), ps = u && V.step[0] !== 'h' ? fatherMother(u) : [];
      if (ps.length) links.push({ u, by: ps.map((p, i) => { const x = add(p.id, -1, i - (ps.length - 1) / 2); x.line = true; x.moreA = 1; return x; }), kids: [n] }); // their parents, for want of better
      extend(0); return finish([]);
    }

    // --- Descendants ---
    // Tracking: the path of each descendant shown; all the siblings of the centre count as descendants of a fictitious root ('')
    const paths = new Map(), leftovers = new Map(), bridge = new Set(), fulls = new Set();
    function visit(id, ch, r) {
      r = copy(id) ? 0 : remaining('d:' + id, r, DESC_DEPTH); const here = [...ch, id]; fulls.add(id);
      if (!paths.has(id)) paths.set(id, here); leftovers.set(id, Math.max(r, leftovers.get(id) ?? 0));
      if (r > 0) for (const u of sortedUnions(id)) for (const e of unionChildren(u).sort(byAge)) if (!elsewhere(u, id, e)) visit(e, here, r - 1);
    }
    visit(c, [''], DESC_DEPTH);
    const up = alreadyThere ? null : unionParents.get(c), fr = up ? unionChildren(up).filter(x => !outside.has(x)).sort(byAge) : [], husbandOrWife = alreadyThere || V ? null : parentSpouse(c);
    // The line descends from the centre: its path is shown, reduced to itself beyond the default depth
    if (V?.step[0] === 'b') V.ids.slice(0, V.i0 + 1).forEach((z, i, m) => { bridge.add(z); if (!paths.has(z)) paths.set(z, ['', ...m.slice(0, i + 1)]); leftovers.set(z, Math.max(leftovers.get(z) ?? 0, DESC_DEPTH - i)); });
    // A descendant shown married someone who also descends from the centre, but lower than what is shown, or from one of its
    // brothers and sisters: the branch leading to that partner is drawn (bridge), reduced to that path; its "+" flap opens it in full.
    const sources = [c, ...(husbandOrWife ? [] : fr.filter(s => s !== c))];
    for (const [x, ch] of [...paths]) for (const u of unionsOf.get(x) || []) {
      const y = other(u, x), m = y && !paths.has(y) && sources.reduce((m, s) => m || (s !== y && climb(y, s)), null);
      if (!m || Math.abs(m.length - (ch.length - 1)) > 1) continue;
      m.forEach((z, i) => { bridge.add(z); if (!paths.has(z)) paths.set(z, ['', ...m.slice(0, i + 1)]); leftovers.set(z, Math.max(leftovers.get(z) ?? 0, DESC_DEPTH - i)); });
    }
    for (const z of [...bridge]) if (allUnfolded ? m1(z) : opened.has('d:' + z)) visit(z, paths.get(z).slice(0, -1), leftovers.get(z));
    function m1(z) { return paths.get(z).length > 2 && !unionsOf.get(z).some(u => unionChildren(u).some(e => bridge.has(e))); } // end of the bridge

    const withBridge = fr.some(x => bridge.has(x) && x !== c);
    if (withBridge) for (const s of fr) if (!paths.has(s) && opened.has('d:' + s)) visit(s, [''], DESC_DEPTH);

    // The couples whose two partners have their place: { u, a, b, pa, pb }
    // (children seen from one are also seen from the other: a loop over a Map sees what is added to it)
    const couples = new Map();
    for (const [a, pa] of paths) for (const u of unionsOf.get(a) || []) {
      const b = other(u, a), pb = paths.get(b);
      if (!pb || couples.has(u) || pa.includes(b) || pb.includes(a)) continue;
      couples.set(u, { u, a, b, pa, pb });
      const n = Math.max(leftovers.get(a), leftovers.get(b)); for (const [x, p] of [[a, pa], [b, pb]]) visit(x, p.slice(0, -1), n);
    }
    // Each couple of cousins can be read either way (who is on the left): combinations are tried
    // until no line crosses another
    const goDown = refuse => {
      const l = [...couples.values()].filter(x => !refuse.has(x.u)), n = Math.min(l.length, 8); let d;
      for (let m = 0; m < 1 << n; m++) { d = drawDesc(refuse, l.map((x, i) => m >> i & 1 ? { ...x, a: x.b, b: x.a, pa: x.pb, pb: x.pa } : x)); if (d.ok) return d; }
      return d;
    };
    function drawDesc(refuse, listEl) {
      nodes = []; links = [];
      const cousins = new Map(listEl.map(x => [x.u, x])), edge = new Map(), neighbours = [];
      // The two branches move closer: neighbours under the common ancestor, then each link on the side of the other
      for (const { pa, pb } of listEl) {
        const i = pa.findIndex((x, j) => x !== pb[j]);
        neighbours.push([pa[i], pb[i]]);
        for (const [p, v] of [[pa, 1], [pb, -1]]) for (let j = i + 1; j < p.length; j++) {
          if ((edge.get(p[j]) ?? v) !== v) return { ok: false, gathered: [...cousins.keys()] };
          edge.set(p[j], v);
        }
      }
      if (exitLine > 0 && V.step[0] === 'b') for (const z of V.ids.slice(1, exitLine + 1)) { if (edge.get(z) === -1) return { ok: false, gathered: [...cousins.keys()] }; edge.set(z, 1); }
      // Row of each person: under their parents; partners of different generations both go on the lowest row
      const row = new Map();
      for (let moved = true, t = 0; moved && t < 50; t++) { moved = false;
        const lay = (id, g) => { if (g > (row.get(id) ?? -1)) { row.set(id, g); moved = true; } };
        for (const [id, ch] of paths) lay(id, ch.length === 2 ? 0 : below(unionParents.get(id), row.get(ch.at(-2))));
        for (const { a, b } of listEl) { const g = Math.max(row.get(a), row.get(b)); lay(a, g); lay(b, g); }
      }
      // Shared partner: tile shared by two brothers or sisters, neighbours among their siblings (first husband or wife → partner, and second)
      const sharedOnes = new Map(), common = new Set();
      for (const a of fulls) for (const u of sortedUnions(a)) {
        const x = other(u, a); if (!x || paths.has(x) || sharedOnes.has(x)) continue;
        const v = sortedUnions(x).find(w => w !== u && other(w, x) !== a && unionParents.get(a) && unionParents.get(other(w, x)) === unionParents.get(a) && fulls.has(other(w, x)));
        if (!v || refuse.has(u) || refuse.has(v) || cousins.has(u) || cousins.has(v)) continue;
        sharedOnes.set(x, [a, other(v, x)].sort(byAge)); common.add(u); neighbours.push(sharedOnes.get(x));
      }
      // Siblings by age; imposed neighbours form runs, those that touch another branch go to that edge
      const sortOut = l => {
        const nextParts = l.map(x => [x]);
        for (const [a, b] of neighbours) { const i = nextParts.findIndex(t => t.at(-1) === a), j = nextParts.findIndex(t => t[0] === b);
          if (i >= 0 && j >= 0 && i !== j) { const t = [...nextParts[i], ...nextParts[j]]; nextParts[Math.min(i, j)] = t; nextParts.splice(Math.max(i, j), 1); } }
        const key = t => t.some(x => edge.get(x) === -1) ? -1 : t.some(x => edge.get(x) === 1) ? 1 : 0;
        return nextParts.sort((a, b) => key(a) - key(b)).flat();
      };
      const places = new Map(), made = new Map(), walls = []; // partner already placed with their cousin; union → its first tile; long lines
      const frames = []; // the ancestors being placed: { id, g, start, len }
      let cur = 0;
      function desc(id, r) {
        if (places.has(id)) return places.get(id);
        const g = row.get(id), start = cur, us = copy(id) ? [] : unionsL(id);
        for (const u of us) if (cousins.has(u)) r = Math.max(r, leftovers.get(other(u, id)) ?? 0);
        r = copy(id) ? 0 : remaining('d:' + id, r, DESC_DEPTH);
        const full = fulls.has(id), see = r > 0 || us.some(u => unionChildren(u).some(e => bridge.has(e)));
        const mateOf = us.map(u => other(u, id));
        // First partner on the left, the next ones on the right; if there are two, the person is between them.
        // A cousin partner goes on the right, on the side of their own branch; so does that of the centre, if their ancestors are drawn.
        const isCousin = (x, i) => (cousins.has(us[i]) || (id === c && x === husbandOrWife)) && unionsOf.get(x).length === 1 || (x === exitSpouse && id === V.ids[exitLine]);
        const shared = x => sharedOnes.get(x)?.includes(id), alreadyThere = x => shared(x) && places.has(x);
        const side = mateOf.filter((x, i) => x && !alreadyThere(x) && (isCousin(x, i) || shared(x))), singles = mateOf.filter((x, i) => x && !isCousin(x, i) && !shared(x));
        const stack = [...singles.slice(0, 1), id, ...singles.slice(1), ...side];
        frames.push({ id, g, start, len: stack.length });
        let crossRef = null, hiddenTiles = 0;
        const enf = us.map(u => {
          if (!see) return [];
          if (made.has(u)) { if (unionChildren(u).length) crossRef = u; return []; }
          made.set(u, null);
          const l = sortOut(unionChildren(u).sort(byAge)).filter(e => ((full && r > 0) || paths.has(e)) && !elsewhere(u, id, e)); hiddenTiles += unionChildren(u).length - l.length;
          return l.map((e, i) => { if (i) cur += .3; return desc(e, r - 1); });
        });
        frames.pop();
        const allOf = enf.flat();
        let top = allOf.length ? (Math.min(...allOf.map(n => n.s)) + Math.max(...allOf.map(n => n.s))) / 2 - (stack.length - 1) / 2 : start;
        // Children of several marriages: the person stands near the boundary between two of them, otherwise their lines overlap
        const im = stack.indexOf(id), gap = i => mateOf[i] && !alreadyThere(mateOf[i]) ? (stack.indexOf(mateOf[i]) - im) / 2 : 0, lits = us.map((_, i) => i).filter(i => enf[i].length);
        for (let i = 1; i < lits.length; i++) { const [p, q] = [lits[i - 1], lits[i]], bottom = Math.max(...enf[p].map(n => n.s)) - gap(q) + .1, topY = Math.min(...enf[q].map(n => n.s)) - gap(p) - .1;
          if (bottom <= topY) top = Math.min(topY, Math.max(bottom, top + im)) - im; }
        if (top < start) top = start;
        // A long line crossing this row: to its left if possible, otherwise to its right
        for (const m of walls) if (m.g === g && top < m.s + 1 && top + stack.length - 1 > m.s - 1) top = m.s - stack.length >= start ? m.s - stack.length : m.s + 1;
        // The cousin partner from another row moves away enough for their line to pass beside the ancestors of their other half
        let x0 = top - 1;
        const pl = stack.map(x => {
          let s = x0 + 1; const ch = x !== id && side.includes(x) && paths.get(x);
          if (ch && cousins.size) { const nat = ch.length === 2 ? 0 : row.get(ch.at(-2)) + 1;
            for (const f of frames) if (!ch.includes(f.id)) s = Math.max(s, f.start + (f.g >= nat ? f.len : (f.len - 1) / 2 + .25)); }
          x0 = s; return add(x, g, s); });
        const me = pl[im];
        for (const n of pl) { const ch = paths.get(n.id); if (ch && (n === me || side.includes(n.id))) for (let q = ch.length === 2 ? 0 : row.get(ch.at(-2)) + 1; q < g; q++) walls.push({ g: q, s: n.s }); }
        side.forEach(x => places.set(x, pl[stack.indexOf(x)]));
        if ((!see && us.some(u => unionChildren(u).length)) || hiddenTiles) me.moreD = 1;
        if (crossRef) me.crossRefU = crossRef;
        us.forEach((u, i) => { if (made.get(u) === null && enf[i].length) made.set(u, enf[i][0]); });
        cur = Math.max(cur, x0 + 1);
        us.forEach((u, i) => links.push({ u, by: [me, mateOf[i] && (alreadyThere(mateOf[i]) ? places.get(mateOf[i]) : pl[stack.indexOf(mateOf[i])])].filter(Boolean).sort((a, b) => a.s - b.s), kids: enf[i] }));
        return me;
      }
      let me, brothers = null;
      if (withBridge) {
        const l = sortOut([...fr]).map((e, i) => { if (i) cur += .15; if (paths.has(e)) return desc(e, DESC_DEPTH); const ms = mates(e, x => !paths.has(x) && !fr.includes(x) && !nodes.some(n => n.id === x) && !partnersOf(x).some(y => paths.has(y)));
          if (ms.length) cur++; const n = add(e, 0, cur++); n.moreD = 1; beside(n, ms); cur += Math.max(0, ms.length - 1); return n; });
        me = l.find(n => n.id === c); brothers = l.filter(n => n !== me);
      } else me = desc(c, DESC_DEPTH);
      for (const n of nodes) if (n.crossRefU) { n.crossRef = made.get(n.crossRefU); n.direction = 'd'; delete n.crossRefU; if (!n.crossRef) delete n.direction; }
      const gathered = [...cousins.keys(), ...common];
      // With a bridge, the line of the centre's siblings counts too
      const ls = brothers ? [...links, { by: [{ g: -1, s: me.s }], kids: [me, ...brothers] }] : links;
      const singles = new Set(nodes.map(n => n.id)).size === nodes.length;
      return { me, brothers, gathered, ok: !gathered.length || ((refuse.size || singles) && readable(nodes, ls)) };
    }
    let { me, brothers } = bestFit(goDown);
    if (alreadyThere) return { nodes, links };

    // --- Ancestors: two generations above if the person has children (four rows in all), three otherwise ---
    // Partner related to the centre: their ancestors are drawn too, up to those the two have in common
    const prof = (unionsOf.get(c) || []).some(u => unionChildren(u).length) ? 2 : 3;
    let a = null, two = null;
    if (husbandOrWife) { a = bestFit(refuse => ancestors(c, prof, refuse, husbandOrWife)); two = nodes.find(n => n.id === husbandOrWife);
      if (!a.ok || !a.ls.some(l => l.kids.length > 1)) a = two = null; }
    if (!a && up && fatherMother(up).length) a = V?.separatedF ? ancestors(c, prof, { has: () => true }) : bestFit(refuse => ancestors(c, prof, refuse));
    if (two) { // the ancestors of the couple may push it apart: each on their own side, the children stay in the middle
      const [x, y] = a.start, e = y.s - x.s - (two.s - me.s);
      if (unionsOf.get(c).length === 1) me.s -= e / 2, two.s += e / 2; else two.s += e;
    }
    const shown = new Set([...nodes.map(n => n.id), ...fr, ...(a ? a.ns.map(n => n.id) : []), ...(a ? a.edges.flatMap(b => b.ids) : [])]);
    // --- Brothers and sisters of the centre: the elder ones left, the younger ones right of its row (all left if the partner has parents on the right;
    // all right of the root of the tree if it has a single partner, placed on its left: they do not separate it from them, as on the Chart) ---
    if (!brothers) {
      const alone = c === D.meta?.root && partnersOf(c).length === 1, i0 = two || (exitSpouse && !exitLine) ? fr.length : alone ? 0 : fr.indexOf(c), there = new Set(a ? a.ns.map(n => n.id) : []), freeOnes = l => l.filter(x => x !== c && !there.has(x));
      brothers = [...arrange(freeOnes(fr.slice(0, Math.max(0, i0))), 0, -1), ...arrange(freeOnes(fr.slice(alone && !two && i0 === 0 ? 0 : i0 + 1)), 0, 1)];
    }
    if (a) {
      const n0 = a.start[0], d = me.s - n0.s, real = new Map([[n0, me]]); if (two) real.set(a.start[1], two);
      for (const n of a.ns) if (!real.has(n) && !n.mate) { const v = add(n.id, n.g, n.s + d); if (n.brother) v.moreD = 1; real.set(n, v); }
      for (const n of a.ns) if (n.mates) beside(real.get(n), n.mates);
      for (const n of a.ns) { const v = real.get(n); if (n.more) v.moreA = 1; if (n.crossRef) { v.crossRef = real.get(n.crossRef); v.direction = 'a'; } }
      const byUnion = new Map();
      for (const l of a.ls) { const m = { u: l.u, by: l.by.map(x => real.get(x)).sort((x, y) => x.s - y.s),
        kids: [...[...l.kids, ...l.brothers].map(x => real.get(x)), ...(l.kids.includes(n0) ? brothers : [])] }; links.push(m); byUnion.set(l.u, m); }
      // From the bottom up: the open branch of a sibling comes down along what is already placed
      for (const { u, ids, g, side } of a.edges) byUnion.get(u).kids.push(...arrange(side < 0 ? ids.slice().reverse() : ids, g, side));
      for (const l of links) l.kids.sort((x, y) => x.s - y.s);
    }
    if (exitLine >= 0) extend(exitLine);
    return finish(a ? a.refused : [], a?.blocked);

    // --- Finally: cross-references of the copies, number of people hidden under each "+", branches that can be folded again ---
    function finish(refused, blocked = false) {
    const parentLink = new Map(); links.forEach(l => l.kids.forEach(k => parentLink.set(k.k, l)));
    const place = new Map(); for (const n of nodes) if (!n.copy && !place.has(n.id)) place.set(n.id, n);
    const hiddenTiles = s => [...s].filter(x => !place.has(x)).length;
    for (const n of nodes) {
      if (n.copy) { n.crossRef = place.get(n.id); n.direction = parentLink.has(n.k) ? 'd' : 'a'; delete n.moreD; }
      if (n.moreD && !(n.moreD = hiddenTiles(descendants(n.id)))) delete n.moreD;
      if (n.moreA && !(n.moreA = hiddenTiles(ancestorsOf(n.id)))) delete n.moreA;
      if (opened.has('d:' + n.id) && (!allUnfolded || n.branch || bridge.has(n.id) || fr.includes(n.id)) && links.some(l => l.by.includes(n) && l.kids.length)) n.lessD = true;
      if (opened.has('a:' + n.id) && !allUnfolded && !n.copy && parentLink.has(n.k)) n.lessA = true;
    }
    return { nodes, links, parentLink, refused, ok: !V || (!blocked && nodes.every(n => n.crossRef || place.get(n.id) === n) && readable(nodes, links)) };
    }

    // The line from the person of rank i, already placed at the right edge of their row: each step is laid right of everything that is
    // on the rows it touches, lines included. step: 'h' to a parent, 'b' to a child, 'm' to a partner.
    function extend(i) {
      const { ids, step, unions } = V, endPart = g => extents(nodes, links).get(g)?.[1] ?? -Infinity;
      const fresh = (id, g, s) => { const there = nodes.some(n => n.id === id), n = add(id, g, s); n.line = true; if (there) n.copy = true; return n; };
      // At the junction, where the line goes down again: the other brothers and sisters, between the two who carry it.
      // More than BETWEEN, and the line ends with this descent: after it, on the right, so as not to stretch it off the screen
      const siblings = l => { const g = l.kids[0]?.g ?? below(l.u, l.by[0].g), end = () => Math.max(...Array.from({ length: g - l.by[0].g }, (_, k) => endPart(g - k))); for (const e of unionChildren(l.u).sort(byAge)) if (!ids.includes(e) && !nodes.some(x => x.id === e)) {
        const ms = mates(e, x => !ids.includes(x) && !nodes.some(n => n.id === x)), k = nodes.length;
        const m = fresh(e, g, Math.max(end() + (ms.length ? GAP + 1 : EDGE_GAP), l.by.reduce((t, p) => t + p.s, 0) / l.by.length)); m.moreD = 1; l.kids.push(m);
        beside(m, ms); for (const n of nodes.slice(k)) n.line = n.siblings = true; } };
      let n = nodes.findLast(x => x.id === ids[i]);
      while (i < step.length) {
        const u = unions[i], g = n.g;
        if (step[i] === 'm') {
          let l = links.find(l => l.u === u && l.by.includes(n));
          if (!l) links.push(l = { u, by: [n, fresh(ids[i + 1], g, endPart(g) + 1)], kids: [] });
          n = l.by.find(x => x.id === ids[i + 1]); i++;
        } else if (step[i] === 'h') {
          const ps = fatherMother(u).map(p => p.id).sort((x, y) => (x === ids[i + 1]) - (y === ids[i + 1]));
          const s = Math.max(endPart(g - 1) + GAP, n.s - (ps.length - 1) / 2), by = ps.map((x, k) => { const p = fresh(x, g - 1, s + k); p.moreA = 1; return p; });
          delete n.moreA; links.push({ u, by, kids: [n] }); n = by.at(-1); i++;
        } else {
          const junction = step[i - 1] === 'h', cameFrom = junction && links.find(l => l.by.includes(n) && l.kids.some(k => k.id === ids[i - 1]));
          const next = junction && cameFrom?.u === u && step.slice(i).every(t => t === 'b') && unionChildren(u).filter(e => !ids.includes(e) && !nodes.some(x => x.id === e)).length > BETWEEN;
          if (cameFrom && !next) siblings(cameFrom);
          let l = links.find(l => l.u === u && l.by.includes(n));
          if (!l) { // child of another union: the line of that one leaves right of the children already placed
            const y = other(u, n.id), d = endPart(g + 1) + .25;
            if (!y && n.line) n.s = Math.max(n.s, d);
            links.push(l = { u, by: y ? [n, fresh(y, g, Math.max(endPart(g) + 1, 2 * d - n.s))] : [n], kids: [] });
          }
          if (junction && l !== cameFrom) siblings(l);
          // The whole descent in one block: each under their parents, the partners in turn right and left
          const ns = [], ls = []; let s = 0, side = 1, topY = null;
          for (let r = below(u, g); step[i] === 'b'; r = below(unions[i], r)) {
            const m = { id: ids[++i], g: r, s }; ns.push(m); if (topY) topY.kids.push(m);
            if (step[i] !== 'b') break;
            const y = other(unions[i], m.id), e = y && { id: y, g: r, s: s + side }; if (e) ns.push(e);
            ls.push(topY = { u: unions[i], by: e ? [m, e] : [m], kids: [] }); if (e) { s += side / 2; side = -side; }
          }
          let dx = l.by.reduce((t, p) => t + p.s, 0) / l.by.length;
          for (const [r, [min]] of extents(ns, ls)) dx = Math.max(dx, endPart(r) + GAP - min);
          const real = new Map(ns.map(m => { const v = fresh(m.id, m.g, m.s + dx); if (ids.includes(m.id)) v.moreD = 1; return [m, v]; }));
          l.kids.push(real.get(ns[0]));
          for (const x of ls) links.push({ u: x.u, by: x.by.map(m => real.get(m)).sort((a, b) => a.s - b.s), kids: x.kids.map(m => real.get(m)) });
          if (next) siblings(l);
          n = nodes.findLast(x => x.id === ids[i]);
        }
      }
    }

    // Brothers and sisters of someone, one after another towards the edge (side: -1 left, 1 right), as close as possible to what is already placed.
    // An open branch is a rigid block: it moves away until it touches nothing, on all its rows.
    function arrange(ids, g, side) {
      let before = EDGE_GAP;
      return ids.map(id => {
        const opens = opened.has('d:' + id), ms = opens ? [] : mates(id, x => !shown.has(x) && !nodes.some(n => n.id === x)), wide = opens || ms.length > 0, b = opens ? drawTree(id, { opened, allUnfolded, down }, new Set([...shown, ...nodes.map(n => n.id)])) : { nodes: [{ id, g: 0, s: 0, moreD: 1 }, ...ms.map(m => ({ id: m.id, g: 0, s: m.s }))], links: [] };
        if (ms.length) b.links = ms.map((m, i) => ({ u: m.u, by: i ? [b.nodes[0], b.nodes[i + 1]] : [b.nodes[1], b.nodes[0]], kids: [] }));
        const here = extents(nodes, links), block = extents(b.nodes, b.links), gap = wide ? GAP : before; let s = -Infinity;
        for (const [r, [min, max]] of block) { const e = here.get(g + r); if (e) s = Math.max(s, (side > 0 ? e[1] - min : max - e[0]) + (r ? GAP : gap)); }
        before = wide ? GAP : 1;
        const real = new Map(b.nodes.map(n => { const v = add(n.id, g + n.g, n.s + side * s); if (n.moreD) v.moreD = 1; if (n.id !== id && shown.has(n.id)) v.copy = true; return [n, v]; }));
        for (const n of b.nodes) if (n.crossRef) { real.get(n).crossRef = real.get(n.crossRef); real.get(n).direction = n.direction; }
        for (const n of b.nodes) if (n.id !== id && !real.get(n).copy && nodes.some(x => x.id === n.id && x !== real.get(n) && !b.nodes.some(y => real.get(y) === x))) real.get(n).copy = true;
        for (const l of b.links) links.push({ u: l.u, by: l.by.map(n => real.get(n)), kids: l.kids.map(n => real.get(n)) });
        const me = real.get(b.nodes.find(n => n.id === id)); me.branch = true; return me;
      });
    }

    // The ancestors of c (and of their partner, if given), row by row, then their place. The couple shared by several
    // people is linked to all of them, above the highest; if it is in refuse, to the first only, the others have a cross-reference.
    function ancestors(c, prof, refuse, spouse) {
      const n0 = { id: c, g: 0, r: prof, key: '0' }, n1 = spouse && { id: spouse, g: 0, r: prof, key: '1' }, start = n1 ? [n0, n1] : [n0];
      // The two lines leading to the common ancestors of the couple go up to them, even beyond the depth shown
      const lane = V?.step[0] === 'h' ? new Set(V.ids.slice(1, V.i0)) : new Set(n1 ? kinship(c, spouse)[2].flatMap(z => start.flatMap(n => climb(n.id, z).slice(1))) : []);
      const ns = [...start], ls = [], seen = new Map(ns.map(n => [n.id, n])), facts = new Map();
      // Fictitious child of the centre and its partner: the two branches are placed like those of a father and a mother
      const bottom = n1 && { id: '', g: 1 }; if (bottom) { bottom.topY = { by: start, kids: [bottom], ids: [], brothers: [] }; start.forEach(n => n.bottom = bottom.topY); }
      for (let rank = start; rank.length;) {
        const groups = new Map(), nextPart = [];
        for (const n of rank) { const u = !n.crossRef && unionParents.get(n.id); if (u && fatherMother(u).length) groups.set(u, [...(groups.get(u) || []), n]); }
        for (const [u, allOf] of groups) {
          const already = facts.get(u);
          if (already) { if (refuse.has(u)) allOf.forEach(k => k.crossRef = already.by[0]); else allOf.forEach(k => { already.kids.push(k); k.topY = already; }); continue; }
          const r = Math.max(...allOf.map(k => k.r));
          // At the edge of what is shown, parents shared by two people are shown all the same
          if (r <= 0 && (allOf.length < 2 || refuse.has(u))) { allOf.forEach(k => k.more = true); continue; }
          const by = fatherMother(u).map((p, i) => { const n = { id: p.id, g: 0, r: Math.max(remaining('a:' + p.id, r - 1, prof), lane.has(p.id) ? 1 : 0), key: allOf[0].key + i, rank: i };
            if (seen.has(p.id)) n.crossRef = seen.get(p.id); else seen.set(p.id, n); ns.push(n); nextPart.push(n); return n; });
          const kids = refuse.has(u) ? allOf.slice(0, 1) : allOf, l = { u, by, kids };
          facts.set(u, l); allOf.slice(kids.length).forEach(k => k.crossRef = by[0]);
          kids.forEach(k => k.topY = l); by.forEach(p => p.bottom = l); ls.push(l);
        }
        rank = nextPart;
      }
      // Rows: above all their children, and the two parents together. A long line reserves its place in the rows it crosses.
      for (let moved = true; moved;) { moved = false;
        for (const l of ls) { const g = Math.min(...l.kids.map(k => k.g)) - 1; for (const p of l.by) if (p.g !== g) { p.g = g; moved = true; } } }
      for (const l of ls) l.kids.sort((a, b) => a.key < b.key ? -1 : 1);
      // Brothers and sisters of the ancestors; those of the centre are placed separately, like those already shown elsewhere in the tree
      const seenF = new Set([...nodes.map(n => n.id), ...fr, ...seen.keys()]), root = bottom || n0, refused = [], path = { '-1': [], 1: [] };
      for (const l of ls) { l.brothers = []; l.ids = [];
        if ((siblingGroups || junction?.has(l.u)) && !l.kids.includes(n0)) for (const e of unionChildren(l.u).sort(byAge)) if (!seenF.has(e) && !outside.has(e)) { seenF.add(e); l.ids.push(e); } }
      // Not between two joined siblings, nor where the line leaves towards another partner
      for (const l of ls) for (const p of l.by) { if (p.topY?.kids.length > 1 || (exitLine >= 0 && p.id === V.ids[exitLine])) continue;
        const ms = mates(p.id, x => !seenF.has(x)); ms.forEach(m => seenF.add(m.id)); if (ms.length) p.mates = ms; }
      const matesOf = new Map(ls.flatMap(l => l.ids).map(id => { const ms = mates(id, x => !seenF.has(x)); ms.forEach(m => seenF.add(m.id)); return [id, ms]; }));
      // Siblings one after another, a little more room around those who have their partners beside them: { id, x, ms }, x from 0 to width
      const inRow = ids => { let x = -1, room = 0;
        const row = ids.map(id => { const ms = matesOf.get(id), r = ms.length ? GAP - 1 : 0, at = x + 1 + Math.max(room, r) + (ms.length ? 1 : 0); x = at + Math.max(0, ms.length - 1); room = r; return { id, x: at, ms }; });
        return { row, width: x + room }; };
      // Joined siblings: on each side, the link of the chain leading to them turns towards the other (inside: 1 = to the right); where they meet, each stays on their own side (held)
      const chain = n => { const t = []; for (let x = n; x; x = x.bottom?.kids[0]) t.push(x); return t; }, strokes = [];
      for (const l of ls) for (let i = 1; i < l.kids.length; i++) {
        const a = chain(l.kids[i - 1]), b = chain(l.kids[i]);
        for (const x of a) { if (b.includes(x.bottom?.kids[0])) { x.held = -1; break; } x.inside ??= 1; }
        for (const x of b) { if (a.includes(x.bottom?.kids[0])) { x.held = 1; break; } x.inside ??= -1; }
      }
      // The line goes on to the right: those leading to it turn towards that edge. When it leaves the last one through another marriage,
      // their brothers and sisters, who would separate them from it, are not shown.
      let blocked = false;
      if (exitLine > 0 && V.step[0] === 'h') {
        const ch = V.ids.slice(1, exitLine + 1).map(x => ns.find(n => n.id === x));
        blocked = ch.some(x => !x?.topY && x !== ch.at(-1)) || ch.some(x => x.bottom.kids.length > 1 || [x.inside, x.held].includes(-1) || x.bottom.by.some(y => y !== x && [y.inside, y.held].includes(1)));
        if (!blocked) { ch.forEach(x => x.inside = 1); path[1] = ch; const der = ch.at(-1); if (V.unions[exitLine] !== der.bottom.u && der.topY) der.topY.ids = []; }
      }
      // Open branches, the last one first: their ancestors down to the centre turn towards the edge of the tree
      for (const key of [...opened].reverse()) {
        const id = key.slice(2), l = key[0] === 'd' && ls.find(l => l.ids.includes(id)); if (!l) continue;
        const ch = []; for (let x = l.kids[0]; x && x !== root; x = x.bottom?.kids[0]) ch.unshift(x);
        const side = ch[0].rank || ch[0] === n1 ? 1 : -1, taken = path[side];
        // Joined siblings (marriage between relatives) have already chosen which side their links turn to: they come first
        const step = x => x.topY.kids.length > 1 || [x.inside, x.held].includes(-side) || x.bottom.by.some(y => y !== x && [y.inside, y.held].includes(side));
        if (ch.some(step) || ch.some((x, i) => taken[i] && taken[i] !== x)) { refused.push(id); continue; }
        if (ch.length > taken.length) path[side] = ch;
        ch.forEach(x => x.inside = side);
      }
      const order = ({ by: [p, q] }) => !q ? [p] : p.inside === 1 || q.inside === -1 ? [q, p] : [p, q];
      // The two edges: from the centre upwards, always the outermost parent. Their brothers and sisters are placed at the end.
      const atEdge = new Set(), edges = [];
      if (root.topY) for (const side of [-1, 1]) {
        const endPart = l => side < 0 ? order(l)[0] : order(l).at(-1);
        for (let x = endPart(root.topY); x?.topY && x.topY.kids.length === 1 && !atEdge.has(x); x = endPart(x.topY)) { atEdge.add(x);
          if (x.topY.ids.length) edges.push({ u: x.topY.u, l: x.topY, ids: x.topY.ids, g: x.g, side }); }
      }
      edges.sort((a, b) => b.g - a.g);
      const brother = (l, id, g, s) => { const n = { id, g, brother: true }; ns.push(n); l.brothers.push(n); alone(n, s); return n; };
      const mate = (n, m) => { const v = { id: m.id, g: n.g, mate: true }; ns.push(v); alone(v, n.s + m.s); return v; };
      // Rigid blocks: each has its relative places; they are brought as close as possible, without overlapping on any row
      const alone = (n, x) => { n.s = x; n.block = { ns: [n] }; };
      const unite = (a, b, dx) => { if (a === b) return; for (const n of b.ns) { n.s += dx; n.block = a; a.ns.push(n); } };
      // The side away from their partner; the other partners of an ancestor take the first places there
      const outwards = n => order(n.bottom).at(-1) === n ? 1 : -1;
      const withMates = n => { if (n.mates) { const d = outwards(n); n.mates = n.mates.map((m, i) => ({ ...m, s: d * (i + 1) })); for (const m of n.mates) unite(n.block, mate(n, m).block, 0); } };
      function placeAt(n) {
        if (n.block) return;
        const l = n.topY; if (!l) { alone(n, 0); return withMates(n); }
        l.by.forEach(placeAt);
        const [p, q] = l.by;
        if (q && p.block !== q.block) {
          const [g, d] = order(l), right = new Map(), left = new Map();
          for (const x of g.block.ns) if (!right.has(x.g) || x.s > right.get(x.g).s) right.set(x.g, x);
          for (const x of d.block.ns) if (!left.has(x.g) || x.s < left.get(x.g).s) left.set(x.g, x);
          let dx = -Infinity;
          for (const [r, x] of right) { const y = left.get(r); if (y) dx = Math.max(dx, x.s - y.s + (x === g && y === d ? 1 : GAP)); }
          unite(g.block, d.block, dx);
        }
        const m = l.by.reduce((t, x) => t + x.s, 0) / l.by.length;
        // Siblings of an ancestor: on the side away from their partner; between the first two when several branches leave from there
        const { row, width } = inRow(atEdge.has(l.kids[0]) ? [] : l.ids), nf = row.length, large = Math.max(0, width + 2 - SIBLING_GAP), duo = l.kids.length > 1;
        const x0 = m - ((l.kids.length - 1) * SIBLING_GAP + (duo ? large : 0)) / 2, direction = duo || !nf ? 1 : outwards(l.kids[0]), others = duo || !l.kids[0].mates ? 0 : l.kids[0].mates.length + GAP - 1, step = duo ? (SIBLING_GAP + large) / (width + 2) : 1;
        for (const { id, x, ms } of row) { const n = brother(l, id, p.g + 1, x0 + direction * (others + step * (direction < 0 ? width + 1 - x : x + 1))); n.mates = ms;
          for (const m of ms) unite(p.block, mate(n, m).block, 0); unite(p.block, n.block, 0); }
        l.kids.forEach((k, i) => { alone(k, x0 + i * SIBLING_GAP + (i && large)); withMates(k); unite(p.block, k.block, 0);
          for (let g = p.g + 1; g < k.g; g++) { const t = { g, s: 0 }; alone(t, k.s); unite(p.block, t.block, 0); strokes.push(t); } });
      }
      placeAt(bottom || n0);
      const gathered = ls.filter(l => l.kids.length > 1).map(l => l.u);
      // The centre stays on the row just below its parents: its brothers and sisters are there
      const straight = !n0.topY || n0.topY.by[0].g === -1;
      // Check with the siblings, those of the edges included
      const trial = ls.map(l => ({ by: l.by, kids: [...l.kids, ...l.brothers] })), allOf = [...ns];
      for (const { l, ids, g, side } of edges) { const rank = allOf.filter(n => n.g === g).map(n => n.s), s = side < 0 ? Math.min(...rank) : Math.max(...rank);
        for (const { id, x, ms } of inRow(ids).row) { const n = { id, g, s: s + side * (x + EDGE_GAP) }; allOf.push(n, ...ms.map(m => ({ id: m.id, g, s: n.s + side * m.s }))); trial[ls.indexOf(l)].kids.push(n); } }
      return { ns, ls, start, gathered, edges, refused, blocked, ok: !gathered.length || (straight && readable(allOf, bottom ? [...trial, bottom.topY] : trial, true)) };
    }
  }
  // Brothers and sisters of the centre and its ancestors whose closed branch can open, among those that wants(tile) keeps.
  // From the furthest to the closest: in opened, the last ones come first; those that do not fit with the others are set aside.
  function branches(c, { opened = new Set(), allUnfolded = false } = {}, wants) {
    const L = layOut(c, { opened, allUnfolded, siblingGroups: true }), parents = new Set(L.links.filter(l => l.kids.length).flatMap(l => l.by));
    const ids = L.nodes.filter(n => n.id !== c && n.g <= 0 && n.moreD && L.parentLink.has(n.k) && !parents.has(n) && wants(n, L)).sort((a, b) => a.g - b.g).map(n => n.id);
    const refused = new Set(layOut(c, { opened: new Set([...ids.map(x => 'd:' + x), ...opened]), allUnfolded, siblingGroups: true }).refused);
    return ids.filter(x => !refused.has(x));
  }
  // Does centring the tree on this person show more than them and their partners? It takes parents, siblings or children
  const centrable = id => { const u = unionParents.get(id); return !!u && (fatherMother(u).length > 0 || unionChildren(u).length > 1) || (unionsOf.get(id) || []).some(v => unionChildren(v).length); };
  return { layOut, branches, centrable, unionParents, unionsOf, unionChildren, fatherMother, kinship };
}

// Extent of each row: tiles, sibling lines just above, long lines crossing it (row → [min, max])
function extents(ns, ls) {
  const m = new Map(), put = (g, s) => { const e = m.get(g); if (!e) m.set(g, [s, s]); else { if (s < e[0]) e[0] = s; if (s > e[1]) e[1] = s; } };
  for (const n of ns) put(n.g, n.s);
  for (const l of ls) if (l.kids.length) { const g = l.by[0].g + 1; put(g, l.by.reduce((t, p) => t + p.s, 0) / l.by.length);
    for (const k of l.kids) for (let r = g; r <= k.g; r++) put(r, k.s); }
  return m;
}
// All the shared branches joined if the drawing stays readable; otherwise one by one, those that allow it
function bestFit(draw) {
  const everything = draw(new Set()); if (everything.ok) return everything;
  const refuse = new Set(everything.gathered);
  // Refusing one joining may bring up others
  for (let d = draw(refuse); d.gathered.length; d = draw(refuse)) d.gathered.forEach(u => refuse.add(u));
  for (const u of [...refuse]) { refuse.delete(u); if (!draw(refuse).ok) refuse.add(u); }
  return draw(refuse);
}
// No tile over another, no sibling line over another one, no long line (child placed lower than their siblings)
// over a tile or another line; sideCouples: partners always neighbours
export function readable(ns, ls, sideCouples) {
  const byRank = (l, g) => { const m = new Map(); for (const x of l) { if (!m.has(g(x))) m.set(g(x), []); m.get(g(x)).push(x); } return m; };
  const ranks = byRank(ns, n => n.g);
  for (const r of ranks.values()) { r.sort((a, b) => a.s - b.s); for (let i = 1; i < r.length; i++) if (!(r[i].s - r[i - 1].s >= 1 - EPS)) return false; }
  const bars = new Map(), within = ([a, b], s) => s > a - EPS && s < b + EPS;
  for (const [g, t] of byRank(ls.filter(l => l.kids.length), l => l.by[0].g + 1)) {
    const e = t.map(l => { const xs = [l.by.reduce((a, p) => a + p.s, 0) / l.by.length, ...l.kids.map(k => k.s)]; return [Math.min(...xs), Math.max(...xs)]; }).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < e.length; i++) if (e[i][0] <= e[i - 1][1] + EPS) return false;
    bars.set(g, e);
  }
  for (const l of ls) for (const k of l.kids) for (let g = l.by[0].g + 1; g < k.g; g++) {
    if ((ranks.get(g) || []).some(n => Math.abs(n.s - k.s) < .6)) return false;
    if ((bars.get(g + 1) || []).some(e => within(e, k.s))) return false;
    if (ls.some(m => m.by[0].g === g && m.by.length > 1 && within([m.by[0].s, m.by[1].s].sort((a, b) => a - b), k.s))) return false;
  }
  return !sideCouples || ls.every(({ by: [p, q] }) => !q || Math.abs(ranks.get(p.g).indexOf(p) - ranks.get(p.g).indexOf(q)) === 1);
}
