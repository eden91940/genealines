// Chart view: where the vertical line of unfolded siblings runs (no access to the DOM; checked by tools/test_lanes.mjs).
// Generations of the same family share their column: two sets of siblings unfolded side by side in time
// (a father and his daughter) would lie on top of each other. So each set takes the freest lane.
const CLOSE_KIN = 20;   // two lines closer than this merge
const NAME = 90;      // room for a name beside its line, on the outer side
const MARGIN_Y = 14;  // half height of a name

// f: { x, topY, bottom, side } station carrying the siblings, vertical extent of the line, preferred side (-1 or 1)
// lanes: lines already placed { x, topY, bottom, direction }; stations: points of the chart { x, y }; u: width of a column
// → { x, direction }: abscissa of the line, and side on which to write the names
export function pickLane(f, lanes, stations, u) {
  let better = null;
  for (const [rank, step] of [0.62, 1.5, 2.5].entries()) for (const direction of [f.side, -f.side]) {
    const x = f.x + direction * step * u, zone = (a, s) => s > 0 ? [a, a + NAME] : [a - NAME, a], [g, d] = zone(x, direction);
    let cost = rank * 6 + (direction === f.side ? 0 : 2);
    for (const v of lanes) {
      if (v.topY - MARGIN_Y >= f.bottom + MARGIN_Y || v.bottom + MARGIN_Y <= f.topY - MARGIN_Y) continue;
      const [vg, vd] = zone(v.x, v.direction);
      if (Math.abs(v.x - x) < CLOSE_KIN) cost += 1000; else if (g < vd && d > vg) cost += 40;
    }
    for (const p of stations) {
      if (p.y < f.topY - MARGIN_Y || p.y > f.bottom + MARGIN_Y) continue;
      if (Math.abs(p.x - x) < CLOSE_KIN / 2) cost += 100; else if (p.x > g && p.x < d) cost += 1;
    }
    if (!better || cost < better.cost) better = { x, direction, cost };
  }
  return { x: better.x, direction: better.direction };
}
