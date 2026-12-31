// The figures of a tree: ages, first names, families, travels. Pure functions, without the page: node tools/test_stats.mjs
// Occupations are counted in js/trades.js. A person whose facts are hidden never counts; of a living person, only the first name and the place among the siblings count.
import { FIRST_NAMES } from './first-names.js';
import { isHidden } from './living.js';
import { noAccent } from './search.js';
import { language } from './language.js';

export const ADULT = 15;                      // the average ages leave out those who died younger
export const FAR = [1, 10, 100, 1000];        // bounds, in km, of the five distances: same place, less than 10 km…

// First date read among several facts: { y, m, d, approx }; "before" and "after" do not give an age
function when(...facts) {
  for (const f of facts) { const m = String(f?.date || '').match(/^(~?)\s*(\d{4})(?:-(\d\d))?(?:-(\d\d))?/); if (m) return { y: +m[2], m: +m[3] || 0, d: +m[4] || 0, approx: !!m[1] }; }
  return null;
}
const birthOf = p => when(p.birth, p.baptism), deathOf = p => when(p.death, p.burial);
// Full years between two dates; approx: within a year (day or month unknown, approximate date)
function span(a, b) {
  if (!a || !b) return null;
  let n = b.y - a.y, approx = a.approx || b.approx;
  if (a.m && b.m && (a.m !== b.m || (a.d && b.d))) { if (b.m < a.m || (b.m === a.m && b.d < a.d)) n--; } else if (n) approx = true;
  return n < 0 ? null : { n, approx };
}
// Age at death: from both dates, otherwise the age stated in the record. Never for a living person.
export function ageAtDeath(p) {
  if (p.living || isHidden(p) || (!p.death && !p.burial)) return null;
  const s = span(birthOf(p), deathOf(p)); if (s) return s;
  const said = String(p.death?.age || ''), y = said.match(/(\d+)\s*(?:years?|ans?|ann[oi]|Jahre?n?)(?!\p{L})/iu);
  if (y) return { n: +y[1], approx: true };
  return /\d+\s*(?:months?|weeks?|days?|hours?|mois|semaines?|jours?|heures?|mes[ei]|settiman[ae]|giorn[oi]|or[ae]|Monate?|Wochen?|Tage?|Stunden?)(?!\p{L})/iu.test(said) ? { n: 0, approx: false } : null;
}
export const firstWord = p => { const x = String(p.firstName || '').trim().split(/[\s-]/)[0]; return /^\p{L}/u.test(x) ? x : ''; };
// Key of a first name: that of its group if the languages are gathered, otherwise the name itself
export function nameKey(p, gather = true) {
  const x = firstWord(p), plain = noAccent(x); if (!x) return '';
  return gather && (FIRST_NAMES.get(`${plain}/${p.sex}`) || FIRST_NAMES.get(plain)) || x.toLowerCase();
}
export function distance(a, b) {
  if (a?.lat == null || b?.lat == null) return null;
  const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
const band = km => { const i = FAR.findIndex(x => km < x); return i < 0 ? FAR.length : i; };
const mean = xs => xs.length ? xs.reduce((s, x) => s + x.age.n, 0) / xs.length : null;
const bySex = (xs, s) => mean(xs.filter(x => x.p.sex === s));
const put = (map, k, x) => { if (!map.has(k)) map.set(k, []); map.get(k).push(x); };

// Generation of each person seen from one of them: parents 1, children -1, spouse and siblings 0 (by the shortest path)
export function ranks(D, from) {
  const near = new Map(), P = new Set(D.people.map(p => p.id));
  for (const u of D.unions) { const cs = u.partners.filter(x => P.has(x)); if (cs.length === 2) { put(near, cs[0], [cs[1], 0]); put(near, cs[1], [cs[0], 0]); }
    for (const e of u.children || []) for (const c of cs) { put(near, e, [c, 1]); put(near, c, [e, -1]); } }
  const r = new Map([[from, 0]]), file = [from];
  for (const x of file) for (const [y, n] of near.get(x) || []) if (!r.has(y)) { r.set(y, r.get(x) + n); file.push(y); }
  return r;
}

// All the figures, for the tree or some of its people (only: ids), seen from a person (generations).
// groups: what can be opened as a list of people, by key: siblings-<union>, born-<month>, wed-<month>, life-<band>, couple-<band>, place-<id>
export function figures(D, from, only = null, gather = true) {
  const P = new Map(D.people.map(p => [p.id, p])), rank = ranks(D, from), parents = new Map(), groups = new Map();
  for (const u of D.unions) for (const e of u.children || []) parents.set(e, u.partners.filter(x => P.has(x)));
  const people = D.people.filter(p => !isHidden(p) && (!only || only.has(p.id))), dead = people.filter(p => !p.living);
  const couples = D.unions.map(u => ({ u, cs: u.partners.map(x => P.get(x)).filter(Boolean) })).filter(x => x.cs.length && x.cs.every(p => !p.living && !isHidden(p)) && (!only || x.cs.some(p => only.has(p.id))));

  // --- Ages ---
  const ages = people.map(p => ({ p, age: ageAtDeath(p), rank: rank.get(p.id), born: birthOf(p)?.y ?? null })).filter(x => x.age).sort((a, b) => b.age.n - a.age.n);
  const adults = ages.filter(x => x.age.n >= ADULT), byRank = new Map(); for (const x of ages) if (x.rank != null) put(byRank, x.rank, x);
  const generations = [...byRank].sort((a, b) => a[0] - b[0]).map(([n, all]) => { const g = all.filter(x => x.age.n >= ADULT), ys = all.map(x => x.born).filter(Boolean);
    return { rank: n, all, adults: g, young: all.length - g.length, mean: mean(g), oldest: g[0], from: ys.length ? Math.min(...ys) : null, to: ys.length ? Math.max(...ys) : null }; }).filter(g => g.adults.length);
  // Age of the spouses, and longest marriages: until the first death
  const weddings = [], marriages = [];
  for (const { u, cs } of couples) { const m = when(u.marriage); if (!m) continue;
    for (const p of cs) { const age = span(birthOf(p), m); if (age && age.n >= 12) weddings.push({ p, age }); }
    const ends = cs.map(deathOf); if (cs.length < 2 || u.divorce || u.separation || !ends.every(Boolean)) continue;
    const end = ends.sort((a, b) => a.y - b.y || a.m - b.m || a.d - b.d)[0], age = span(m, end); if (age) marriages.push({ u, cs, age, from: m.y, to: end.y }); }
  weddings.sort((a, b) => a.age.n - b.age.n); marriages.sort((a, b) => b.age.n - a.age.n);

  // --- First names: the first one of each person ---
  const T = new Map(); for (const p of people) { const k = nameKey(p, gather); if (k) put(T, k, p); }
  const run = id => { const k = nameKey(P.get(id), gather); return [...(parents.get(id) || []).filter(q => (!only || only.has(q)) && !isHidden(P.get(q)) && nameKey(P.get(q), gather) === k).map(run).sort((a, b) => b.length - a.length)[0] || [], id]; };
  const names = [...T].map(([key, ps]) => {
    const words = new Map(); for (const p of ps) words.set(firstWord(p), (words.get(firstWord(p)) || 0) + 1);
    const forms = [...words].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], language)), line = ps.map(p => run(p.id)).sort((a, b) => b.length - a.length)[0];
    const elders = p => { const xs = parents.get(p.id) || []; return [...xs, ...xs.flatMap(q => parents.get(q) || [])]; };
    return { key, name: forms[0][0], forms, people: [...ps].sort((a, b) => (birthOf(a)?.y ?? 9e3) - (birthOf(b)?.y ?? 9e3)), n: ps.length, women: ps.filter(p => p.sex === 'F').length,
      line: line.length > 1 ? line : [], handed: ps.filter(p => elders(p).some(q => !isHidden(P.get(q)) && nameKey(P.get(q), gather) === key)).length };
  }).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, language));
  const namesByRank = new Map(); for (const t of names) for (const p of t.people) { const n = rank.get(p.id); if (n == null) continue; if (!namesByRank.has(n)) namesByRank.set(n, new Map()); put(namesByRank.get(n), t, p); }

  // --- Families ---
  const siblings = couples.map(x => ({ ...x, children: (x.u.children || []).map(i => P.get(i)).filter(p => p && !isHidden(p)) })).filter(x => x.children.length > 1).map(x => ({ ...x, n: x.children.length, key: `siblings-${x.u.id}` })).sort((a, b) => b.n - a.n);
  for (const x of siblings) groups.set(x.key, { people: [...x.cs, ...x.children], cs: x.cs, n: x.n, union: x.u.id });
  // Age of the parents at each birth, from the children known and dated; sure: neither date is approximate
  const births = new Map(); for (const { u, cs } of couples) for (const p of cs) for (const i of u.children || []) { const e = P.get(i), a = birthOf(p), b = e && !e.living && !isHidden(e) && birthOf(e), age = b && span(a, b); if (age && age.n >= 12) put(births, p, { p, child: e, age, sure: !a.approx && !b.approx }); }
  const first = [], last = []; for (const xs of births.values()) { xs.sort((a, b) => a.age.n - b.age.n); first.push(xs[0]); const s = xs.filter(x => x.sure).at(-1); if (s) last.push(s); }
  last.sort((a, b) => b.age.n - a.age.n);
  const twins = siblings.flatMap(x => { const days = new Map(); for (const e of x.children) if (!e.living && /^\d{4}-\d\d-\d\d$/.test(e.birth?.date || '')) put(days, e.birth.date, e); return [...days].filter(([, es]) => es.length > 1).map(([day, es]) => ({ year: +day.slice(0, 4), es, cs: x.cs })); });
  const months = () => Array.from({ length: 12 }, () => []), bornIn = months(), wedIn = months();
  for (const p of dead) { const d = birthOf(p); if (d?.m && !d.approx) bornIn[d.m - 1].push(p); }
  for (const { u, cs } of couples) { const d = when(u.marriage); if (d?.m && !d.approx) wedIn[d.m - 1].push(cs); }
  bornIn.forEach((ps, i) => groups.set(`born-${i}`, { people: ps, n: ps.length })); wedIn.forEach((xs, i) => groups.set(`wed-${i}`, { people: [...new Set(xs.flat())], n: xs.length }));

  // --- Travels ---
  const L = D.places || {}, birthPlace = p => p.birth?.place || p.baptism?.place, far = xs => xs.filter(x => x.km != null).sort((a, b) => b.km - a.km), bands = xs => Array.from({ length: FAR.length + 1 }, (_, i) => xs.filter(x => band(x.km) === i));
  const lives = far(dead.map(p => ({ p, from: birthPlace(p), to: p.death?.place || p.burial?.place })).map(x => ({ ...x, km: distance(L[x.from], L[x.to]) })));
  const pairs = far(couples.filter(x => x.cs.length === 2).map(x => { const [from, to] = x.cs.map(birthPlace); return { ...x, from, to, km: distance(L[from], L[to]) }; }));
  const lifeBands = bands(lives), pairBands = bands(pairs), cradle = new Map(); for (const p of dead) if (L[birthPlace(p)]) put(cradle, birthPlace(p), p);
  lifeBands.forEach((xs, i) => groups.set(`life-${i}`, { people: xs.map(x => x.p), n: xs.length })); pairBands.forEach((xs, i) => groups.set(`couple-${i}`, { people: [...new Set(xs.flatMap(x => x.cs))], n: xs.length }));
  const places = [...cradle].map(([id, ps]) => ({ id, name: L[id].name, n: ps.length, key: `place-${id}` })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, language));
  for (const x of places) groups.set(x.key, { people: cradle.get(x.id), n: x.n, name: x.name });

  return { people, ages, adults, young: ages.length - adults.length, mean: mean(adults), meanAll: mean(ages), women: bySex(adults, 'F'), men: bySex(adults, 'M'), generations,
    weddings, marriages, brides: bySex(weddings, 'F'), grooms: bySex(weddings, 'M'), names, named: names.reduce((s, t) => s + t.n, 0), namesByRank,
    siblings, mothers: bySex(first, 'F'), fathers: bySex(first, 'M'), parents: first.length, late: s => last.filter(x => x.p.sex === s).slice(0, 3), twins, bornIn, wedIn,
    lives, pairs, lifeBands, pairBands, places, groups };
}
