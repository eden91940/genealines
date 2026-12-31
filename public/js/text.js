// Small text functions shared by all the pages: HTML escaping, names of people and families, shapes and colours.
// Test: node tools/test_text.mjs
import { tr } from './language.js';

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
// All text coming from the data goes through here before innerHTML, including in Leaflet tooltips and icons, which are HTML
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ENTITIES[c]);
// A hyphenated word ("great-grandfather") is never cut at the end of a line
export const nonBreaking = t => esc(t).replace(/[^\s]+-[^\s]+/g, m => m.length < 24 ? `<span class="word">${m}</span>` : m);

// Family name, in capitals in the data: "DI MONTE" → "Di Monte", "D'ARCO" → "D'Arco"
export const cap = t => (t || '').toLowerCase().replace(/(^|[\s'’(-])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase());
// Dot between two texts, drawn in CSS: the "·" of the Overpass font has no width, and sticks to the next word
export const SEP = '<span class="f-sep">·</span>';
export const fam = p => p.family || p.surname || '';
export const name = p => `${p.firstName || ''} ${cap(p.surname)}`.trim();

// Approximate date, before, after: "c. 1850", "bef. 1926", "aft. 1900"
export const QUAL = { '~': tr('c.') + '\u00a0', '<': tr('bef.') + '\u00a0', '>': tr('aft.') + '\u00a0' };

// Colour of a family: the one in the data, otherwise a stable hue taken from the name
export const hue = f => { let h = 0; for (const c of f) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
export const colorOf = D => f => D.meta.families?.[f]?.color || `hsl(${hue(f)} 38% 42%)`;
// Shape = sex, like the stations of the chart: circle = woman, rounded square = man, diamond = unknown
const SHAPES = { F: 'M-6,0a6,6 0 1,0 12,0a6,6 0 1,0 -12,0Z', M: 'M-3.6-5.6H3.6Q5.6-5.6 5.6-3.6V3.6Q5.6 5.6 3.6 5.6H-3.6Q-5.6 5.6-5.6 3.6V-3.6Q-5.6-5.6-3.6-5.6Z' };
export const drawPath = sex => SHAPES[sex] || 'M0-7L7 0 0 7-7 0Z';
