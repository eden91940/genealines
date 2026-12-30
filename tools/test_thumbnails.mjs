// Test of the photos in the tiles of the Couples view: node tools/test_thumbnails.mjs
// Fails (code 1) if a photo touches the text or sticks out of the tile, or if it is not as large as possible.
import { placeThumb } from '../public/js/photos.js';
let ko = 0; const say = (ok, what) => { if (!ok) { ko++; console.log(`ERROR : ${what}`); } };
const W = 140, H = 64, m = 5, gap = 5, L = (...t) => t.map(([right, topY, bottom]) => ({ right, topY, bottom }));

const short = placeThumb(L([50, 10, 26], [60, 26, 40], [70, 40, 55]), W, H);
say(short.h === H - 2 * m && short.l === H - 2 * m, `short text: square of the full height expected, got ${JSON.stringify(short)}`);
const narrow = placeThumb(L([50, 10, 26], [60, 26, 40], [95, 40, 55]), W, H);
say(narrow.l === 35 && narrow.h === 43.75, `beside the dates: 4:5 portrait of 35 px expected, got ${JSON.stringify(narrow)}`);
const above = placeThumb(L([40, 10, 26], [130, 40, 55]), W, H);
say(above.h === 34 && above.l === 34, `bottom line too long: photo above expected, got ${JSON.stringify(above)}`);
say(!placeThumb(L([134, 4, 60]), W, H), 'full tile: no photo expected');

// Print sizes: never outside the tile, nor over the text; proportions between square and 4:5
let g = 7; const alea = (a, b) => a + (g = g * 16807 % 2147483647) / 2147483647 * (b - a);
for (let i = 0; i < 5000; i++) {
  const w = alea(80, 210), h = alea(50, 100), n = 1 + Math.floor(alea(0, 4)), step = (h - 16) / n;
  const ls = Array.from({ length: n }, (_, j) => ({ right: alea(20, w - 8), topY: 8 + j * step, bottom: 8 + (j + 1) * step })), r = placeThumb(ls, w, h);
  if (!r) continue;
  say(m + r.h <= h - m + 1e-6 && w - m - r.l >= m - 1e-6, `size ${i}: photo outside the tile`);
  say(!ls.some(l => l.topY < m + r.h && l.bottom > m && l.right + gap > w - m - r.l + 1e-6), `size ${i}: photo over the text`);
  say(r.h <= r.l * 1.25 + 1e-6, `printSize ${i} : photo tooBig haute`);
}
console.log(ko ? `=> ${ko} error(s).` : '=> all good.');
process.exit(ko ? 1 : 0);
