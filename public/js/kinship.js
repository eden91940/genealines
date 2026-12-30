// Kinship between two people, in everyday words. Module shared by the site
// and by tools/test_kinship.mjs (node).
//
// Principle: find the closest common ancestor (a generations above "me", b above
// the person looked at). Everyday vocabulary stops at one "great-" (great-grandfather, great-grandson,
// great-uncle, second cousin); beyond that, it leans on a known ancestor of "me"
// (preferably a grandparent): "the grandfather of your grandfather Lucien".
// Without a blood tie: partner of a relative ("wife of your great-grandfather Joseph"), then blood relative
// of a relative's partner ("father of Hugo, husband of your aunt Colette").
//
// Usage: const L = createKinship(D); L.link(me, target, { you: true }) → { phrase, stages } or null.
//   you: second person ("your grandfather"); otherwise third ("grandfather of Camille").
//   phrase: without a final full stop; stages: the path from me to the target, [{ id, role, withRest? }],
//   role = "your father", "his son"…; withRest = the other member of the couple at the top, if also a common ancestor.

// The words and their agreements, in the language of the site, come from kinship-grammars.js: here, only the computing of the link.
import { language } from './language.js';
import { GRAMMARS, grammar } from './kinship-grammars.js';

// Role of a partner according to the union: husband, partner ("unmarried"), former partner ("separation"), ex-wife…
// Shared with site.js (profile, Couples view).
export function unionRole(u, sx, G = grammar(language)) {
  const wed = !!(u?.marriage || u?.divorce);
  if (u?.separation || u?.divorce) return G.union(wed ? 'exHusbandOrWife' : u.unmarried ? 'exPartner' : 'exSpouse', sx);
  return G.union(u?.unmarried ? 'partner' : 'husbandOrWife', sx);
}
// "of" before a first name: "of Lucien", "d'Alma", "von Lucien"
export const of = firstName => grammar(language).of(firstName);
// English word for (a, b): also used to measure how simple a wording is, the same in every language
export const linkName = GRAMMARS.en.linkName;
// Complexity of a kinship word, to choose the simplest wording
const cost = n => (n.match(/grand|great|second/g) || []).length + (/uncle|aunt|nephew|niece/.test(n) ? 2 : /cousin/.test(n) ? 3 : 1);
const refresh = s => s.charAt(0).toUpperCase() + s.slice(1);

export function createKinship(D, G = grammar(language)) {
  const linkName = G.linkName, simple = (a, b, sx, half) => cost(GRAMMARS.en.linkName(a, b, sx, half));
  const P = new Map(D.people.map(p => [p.id, p]));
  const parentsOf = new Map(), unionOf = new Map(), unionsOf = new Map();
  for (const u of D.unions) {
    for (const c of u.partners) { if (!unionsOf.has(c)) unionsOf.set(c, []); unionsOf.get(c).push(u); }
    for (const e of u.children || []) { parentsOf.set(e, u.partners.filter(x => P.has(x))); unionOf.set(e, u.id); }
  }
  const sex = id => P.get(id)?.sex;
  const firstName = id => { const p = P.get(id); return p?.nickname || (p?.firstName || '').split(/\s+/)[0] || p?.name || '?'; };

  // Ancestors with their distance (breadth-first: the shortest in case of pedigree collapse) and the path
  const ancestorCache = new Map();
  function ancestorsOf(id) {
    if (ancestorCache.has(id)) return ancestorCache.get(id);
    const dist = new Map([[id, 0]]), child = new Map(), file = [id];
    while (file.length) { const x = file.shift(); for (const pa of parentsOf.get(x) || []) if (!dist.has(pa)) { dist.set(pa, dist.get(x) + 1); child.set(pa, x); file.push(pa); } }
    const r = { dist, child }; ancestorCache.set(id, r); return r;
  }
  // [id, parent, …, anc]
  const climb = (id, anc) => { const { child } = ancestorsOf(id), ch = [anc]; let x = anc; while (x !== id) { x = child.get(x); ch.unshift(x); } return ch; };

  // Blood tie: closest common ancestor → { a, b, demi, withRest, path: [me, …, ancestor, …, target] }
  function blood(me, target) {
    if (me === target) return { a: 0, b: 0, path: [me] };
    const A = ancestorsOf(me).dist, B = ancestorsOf(target).dist;
    let best = null;
    for (const [x, b] of B) { const a = A.get(x); if (a === undefined) continue;
      if (!best || a + b < best.a + best.b || (a + b === best.a + best.b && a < best.a)) best = { anc: x, a, b }; }
    if (!best) return null;
    const topY = climb(me, best.anc), bottom = climb(target, best.anc).reverse();
    // Half: the two branches descend from two different unions of the common ancestor
    const x = topY[topY.length - 2], y = bottom[1];
    best.half = !!(x && y && unionOf.get(x) !== unionOf.get(y));
    if (!best.half && x && y) best.withRest = (parentsOf.get(x) || []).find(c => c !== best.anc && A.get(c) === best.a && B.get(c) === best.b);
    best.path = [...topY, ...bottom.slice(1)];
    return best;
  }

  // Noun phrase for the target (end of path s) seen from me. withName: adds the first name of the target.
  //   you: "your grandfather Lucien", "the grandfather of your grandfather Lucien"
  //   third person: "Lucien, grandfather of Camille", "the grandfather of Lucien, grandfather of Camille"
  //   gen: the phrase completes another noun ("wife of your great-grandfather Joseph")
  function group(me, s, o, withName = false, gen = false) {
    const target = s.path[s.path.length - 1], sx = sex(target);
    const direct = linkName(s.a, s.b, sx, s.half);
    // Half-brother of an ancestor: "half-brother of your grandfather Lucien" rather than "half-great-uncle"
    if (direct && !(s.half && s.a > 1)) return o.you ? G.your(direct, sx, gen) + (withName ? ' ' + firstName(target) : '')
      : withName ? `${gen ? G.of(firstName(target)) : firstName(target)}, ${direct} ${G.of(firstName(me))}` : `${direct} ${G.of(firstName(me))}`;
    // Leaning on a person of the path: an ancestor of mine ("the grandfather of your grandfather Lucien")
    // or a relative of the target ("the daughter of your first cousin Camille"). The simplest wording is kept.
    const cands = [];
    const side = (k, n2) => { const pivot = s.path[k], n1 = linkName(k, 0, sex(pivot));
      return o.you ? `${G.the(n2, sx, gen)} ${G.your(n1, sex(pivot), true)} ${firstName(pivot)}` : `${G.the(n2, sx, gen)} ${G.of(firstName(pivot))}, ${n1} ${G.of(firstName(me))}`; };
    const targetSide = (j, nP, nC) => { const pivot = s.path[s.path.length - 1 - j];
      return o.you ? `${G.the(nC, sx, gen)} ${G.your(nP, sex(pivot), true)} ${firstName(pivot)}` : `${G.the(nC, sx, gen)} ${G.of(firstName(pivot))}, ${nP} ${G.of(firstName(me))}`; };
    // Half-brother of an ancestor: leaning on that ancestor
    if (s.half && s.b === 1 && s.a - 1 <= 3) return side(s.a - 1, linkName(1, 1, sx, true));
    const order = s.b === 0 ? [['m', 2], ['m', 1], ['m', 3]] : [['c', 1], ['m', 1], ['m', 2], ['m', 3], ['c', 2]];
    for (const [t, k] of order) {
      if (t === 'm') { if (k > s.a) continue; const n2 = linkName(s.a - k, s.b, sx, s.half); if (n2) cands.push({ cost: simple(s.a - k, s.b, sx, s.half) + k, txt: side(k, n2) }); }
      else { if (k >= s.b) continue; const pivot = s.path[s.path.length - 1 - k], nP = linkName(s.a, s.b - k, sex(pivot), s.half), nC = linkName(0, k, sx);
        if (nP && nC) cands.push({ cost: simple(s.a, s.b - k, sex(pivot), s.half) + simple(0, k, sx), txt: targetSide(k, nP, nC) }); }
    }
    if (cands.length) return cands.reduce((m, c) => c.cost < m.cost ? c : m).txt;
    // Too far for a sentence: say on which side, the path does the rest
    const pivot = s.a >= 2 ? s.path[2] : s.a === 1 ? s.path[1] : null;
    const pivotSide = pivot ? G.by(linkName(Math.min(s.a, 2), 0, sex(pivot)), sex(pivot), o.you, firstName(pivot), sex(me)) : '', ofMe = G.of(firstName(me));
    if (s.b === 0) return G.far('ancestor', sx, o.you, ofMe, s.a, gen) + pivotSide;
    if (s.a === 0) return G.far('descendant', sx, o.you, ofMe, s.b, gen);
    return G.far('parent', sx, o.you, ofMe, 0, gen) + pivotSide;
  }

  // Role of each stage of the path: going up "your father" then "his father", going down "his son"
  function roles(path, a, o, startId = true) {
    return path.map((id, i) => {
      const sx = sex(id), before = sex(path[i - 1]);
      if (i === 0) return { id, role: startId ? (o.you ? G.you : '') : '' };
      if (i <= a) { const n = linkName(i, 0, sx); return { id, role: startId && i <= 3 ? (o.you ? G.your(n, sx) : n) : G.possessive(linkName(1, 0, sx), sx, before) }; }
      return { id, role: G.possessive(linkName(0, 1, sx), sx, before) };
    });
  }

  function link(me, target, o = {}) {
    if (!P.has(me) || !P.has(target) || me === target) return null;
    const sx = sex(target);
    const s = blood(me, target);
    if (s) {
      const stages = roles(s.path, s.a, o);
      if (s.withRest) { const e = stages[s.a];
        e.withRest = s.withRest; e.role = s.a === 0 ? e.role : s.a <= 3 ? G.groups(s.a, o.you) : G.theirParents;
        const following = stages[s.a + 1]; if (following) following.role = G.their(linkName(0, 1, sex(following.id)), sex(following.id)); }
      return { phrase: refresh(group(me, s, o)), stages, blood: true, a: s.a, b: s.b };
    }
    const mateOf = (id, u) => unionRole(u, sex(id), G);
    // Stage of the partner of a person x: "your wife" if x is you, otherwise "his wife"
    const spouseRole = (id, u, x) => x === me && o.you ? G.your(mateOf(id, u), sex(id)) : G.possessive(mateOf(id, u), sex(id), sex(x));
    // Partner of a blood relative (or of me)
    let best = null;
    for (const u of unionsOf.get(target) || []) for (const c of u.partners) {
      if (c === target || !P.has(c)) continue;
      const t = blood(me, c);
      if (t && (!best || t.a + t.b < best.t.a + best.t.b)) best = { c, t, u };
    }
    if (best) {
      const { c, t, u } = best;
      const phrase = c === me ? (o.you ? G.your(mateOf(target, u), sx) : `${mateOf(target, u)} ${G.of(firstName(me))}`)
        : `${mateOf(target, u)} ${group(me, t, o, true, true)}`;
      const stages = [...roles(t.path, t.a, o), { id: target, role: spouseRole(target, u, c) }];
      return { phrase: refresh(phrase), stages, blood: false };
    }
    // Blood relative of the partner of a blood relative
    for (const u of D.unions) {
      const [c1, c2] = u.partners; if (!P.has(c1) || !P.has(c2)) continue;
      for (const [r, s2] of [[c1, c2], [c2, c1]]) {
        const t = blood(me, r); if (!t || blood(me, s2)) continue;
        const v = blood(s2, target); if (!v) continue;
        const score = t.a + t.b + v.a + v.b + 1;
        if (!best || score < best.score) best = { r, s2, t, v, score, u };
      }
    }
    if (best) {
      const { r, s2, t, v, u } = best;
      const nv = linkName(v.a, v.b, sx, v.half);
      // My own partner: "ancestor of your wife Hélène"; otherwise "father of Hugo, husband of your aunt Colette"
      const press = r === me && o.you ? `${G.your(mateOf(s2, u), sex(s2), true)} ${firstName(s2)}`
        : `${G.of(firstName(s2))}, ${mateOf(s2, u)} ${r === me ? G.of(firstName(me)) : group(me, t, o, true, true)}`;
      const phrase = `${nv || G.vague(v.b === 0 ? 'ancestor' : v.a === 0 ? 'descendant' : 'parent', sx)} ${press}`;
      const stages = [...roles(t.path, t.a, o), { id: s2, role: spouseRole(s2, u, r) }, ...roles(v.path, v.a, o, false).slice(1)];
      return { phrase: refresh(phrase), stages, blood: false };
    }
    return null;
  }
  return { link, firstName, short: G.short };
}
