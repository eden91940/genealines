// First names offered by "Who are you?" (home page and badge in the header of the tree):
// the parents of the root, their children, their grandchildren, and the uncles, aunts and partners chosen in `meta.unclesAunts`
// and `meta.partners` (`meta.grandchildren: false` removes the grandchildren). Only living people aged 12 or more: the others are found by searching.
import { tr } from './language.js';
const AGE_MIN = 12;
// Incomplete date: the end of the year or month, so that a child is offered only once the age is certain. Without a date: offered.
export function offerable(p, day = new Date()) {
  if (!p?.living) return false;
  const [, a, m = 12, j = 31] = String(p.birth?.date || '').match(/(\d{4})(?:-(\d\d))?(?:-(\d\d))?/) || [];
  return !a || new Date(+a + AGE_MIN, m - 1, +j) <= day;
}
export function closeGenerations(D, day) {
  const P = new Map(D.people.map(p => [p.id, p])), wantedIds = ids => ids.filter(id => offerable(P.get(id), day));
  const children = ids => [...new Set(ids.flatMap(p => D.unions.filter(u => u.partners.includes(p)).flatMap(u => u.children || [])))].filter(id => P.has(id));
  const groups = l => l.map(([t, ids]) => [t, wantedIds(ids)]).filter(([, ids]) => ids.length);
  const parents = (D.unions.find(u => (u.children || []).includes(D.meta.root))?.partners || []).filter(id => P.has(id));
  // Tree just starting: the root has no parents yet, they and their relatives are offered directly
  if (!parents.length) { const r = [D.meta.root].filter(id => P.has(id)), cs = D.unions.filter(u => u.partners.includes(r[0])).flatMap(u => u.partners);
    return groups([[tr('Family'), [...new Set([...r, ...cs])]], [tr('Children'), children(r)]]); }
  const e = children(parents), ot = wantedIds(D.meta.unclesAunts || []);
  const title = ot.every(id => P.get(id).sex === 'F') ? tr('Aunts') : tr('Uncles and aunts');
  return groups([[tr('Parents'), parents], [title, ot], [tr('Children'), e], [tr('Partners'), D.meta.partners || []], [tr('Grand&shy;children'), D.meta.grandchildren === false ? [] : children(e)]]);
}
