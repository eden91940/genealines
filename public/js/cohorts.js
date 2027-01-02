// Generations by year of birth (Baby boomers, X, Y, Z…): which one a year belongs to, the year of each row of the Couples view,
// and the sets of children that row would misplace. Module without dependencies, shared by the site and tools/test_layout.mjs (node).
// yearOf(id): { y, sure } (sure: read or approximate, not estimated), or null.

// First year of each, from the youngest; before the last one, no name: "Born around 1850"
export const STARTS = [2013, 1997, 1981, 1965, 1946, 1928, 1901, 1883];
const HALF = 15; // half the usual gap between two rows
// Rank in STARTS (0: Generation Alpha), -1 before all of them
export const cohortOf = y => STARTS.findIndex(x => y >= x);

const middle = ys => ys.sort((a, b) => a - b)[ys.length >> 1];
// Median year of birth of each row, from the sure years, failing that the estimated ones: row → { y, is } (is: estimated)
export function medians(nodes, yearOf) {
  const med = new Map();
  for (const g of new Set(nodes.map(n => n.g))) {
    const all = nodes.filter(n => n.g === g).map(n => yearOf(n.id)).filter(Boolean), sure = all.filter(a => a.sure), ys = (sure.length ? sure : all).map(a => a.y);
    if (ys.length) med.set(g, { y: middle(ys), is: !sure.length });
  }
  return med;
}

// A row is a rank of descent: a child born late, or from the youngest of a large family, lands among people a generation older.
// Here, the unions whose children belong to a lower row: union → number of rows to go down. Their descendants follow them.
// Brothers and sisters stay side by side: they go down together, by their median year. fixed(link): children who cannot move
// (the centre, its ancestors and their brothers and sisters, who are just above their own child).
export function lateChildren({ nodes, links, parentLink }, yearOf, fixed) {
  const med = medians(nodes, yearOf), down = new Map(), shift = new Map();
  const at = g => med.get(g)?.y ?? (med.has(g - 1) ? med.get(g - 1).y + 2 * HALF : null);
  // Is y better on row b than on row a? Closer in years, and closer in name as soon as the generations have one
  const better = (y, a, b) => { const [p, q] = [at(a), at(b)]; if (p === null || q === null || Math.abs(y - q) >= Math.abs(y - p)) return false;
    const c = cohortOf(y); return c < 0 || Math.abs(cohortOf(q) - c) < Math.abs(cohortOf(p) - c); };
  for (const l of [...links].filter(l => l.kids.length && l.by.length).sort((a, b) => a.by[0].g - b.by[0].g)) {
    if (fixed(l)) continue;
    const from = Math.max(...l.by.map(n => shift.get(parentLink.get(n.k)) || 0)), ys = l.kids.map(k => yearOf(k.id)).filter(a => a?.sure).map(a => a.y);
    let d = 0; if (ys.length) { const y = middle(ys), g = l.by[0].g + 1 + from; while (better(y, g + d, g + d + 1)) d++; }
    if (d) down.set(l.u, d);
    shift.set(l, from + d);
  }
  return down;
}
