// Unfolded siblings of the chart: node tools/test_lanes.mjs
import assert from 'node:assert/strict';
import { pickLane } from '../public/js/lanes.js';
const U = 46, lay = (f, lanes, stations = []) => { const v = { ...f, ...pickLane(f, lanes, stations, U) }; lanes.push(v); return v; };
// Alone: close by, on the preferred side
assert.deepEqual(pickLane({ x: 500, topY: 0, bottom: 100, side: -1 }, [], [], U), { x: 500 - 0.62 * U, direction: -1 });
// Same column, same years (Otto then Greta, and the reverse): each on its own side
{ const v = [], r = lay({ x: 500, topY: 500, bottom: 760, side: -1 }, v), g = lay({ x: 500, topY: 580, bottom: 610, side: -1 }, v); assert.equal(r.direction, -1); assert.equal(g.direction, 1); }
{ const v = [], g = lay({ x: 500, topY: 580, bottom: 610, side: -1 }, v), r = lay({ x: 500, topY: 500, bottom: 760, side: -1 }, v); assert.equal(g.direction, -1); assert.equal(r.direction, 1); }
// Same column, separate years: the preferred side for both
{ const v = []; lay({ x: 500, topY: 0, bottom: 100, side: 1 }, v); assert.equal(lay({ x: 500, topY: 200, bottom: 300, side: 1 }, v).direction, 1); }
// Three sets of siblings in the same years: never two lines merged
{ const v = []; for (let i = 0; i < 3; i++) lay({ x: 500, topY: i * 10, bottom: 200, side: 1 }, v);
  for (const a of v) for (const b of v) assert(a === b || Math.abs(a.x - b.x) >= 20); }
console.log('Sibling lanes: all good');
