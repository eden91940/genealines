// From the occupations as written in the records (free text) to trades that can be counted. Pure functions, without the page: node tools/test_trades.mjs
// The original text is read (occupationSource, js/translate.js), so that the counts are the same in each language of the site.
import { COLUMNS, NONE, TRADES } from './trades-list.js';
import { isHidden } from './living.js';
import { noAccent } from './search.js';
import { language } from './language.js';
import { estimateYears, readDate } from './years.js';

export const upperFirst = t => t.charAt(0).toUpperCase() + t.slice(1);
// Occupations (free text) → stages { text, yr }: ";" and "then" separate; a comma only after a year
// ("Jockey (1931-1943), caretaker…"), otherwise it continues the occupation ("Farmer in Mils, farm beim Tischler").
export function occupations(prof) {
  const out = String(prof || '').split(/\s*;\s*|,?\s+(?:puis|then|poi|dann)\s+|(?<=\([^()]*\d{4}[^()]*\))\s*,\s*|(?<=\b(?:en|in|nel|im Jahr) \d{4})\s*,\s*(?![^(]*\))/)
    .map(x => x.trim()).filter(Boolean).map((x, i) => {
      let yr = ''; const by = x.match(/\s*\(([^)]*\d{4}[^)]*)\)/), en = x.match(/\s+(?:en|in|nel|im Jahr)\s+(\d{4})\b(?![^(]*\))/);
      if (by && /^[\d\s,–-]+$/.test(by[1])) { yr = by[1].replace(/\s*-\s*/g, '–'); x = x.replace(by[0], ''); }
      else if (en) { yr = en[1]; x = x.replace(en[0], ''); }
      const y = (yr.match(/\d{4}/) || [])[0];
      return { text: /^(à|au|aux|chez|in|at|with|a|ad|al|alla|presso|bei|beim|im|zu|zur)\s/i.test(x) ? x : upperFirst(x), yr, y: y ? +y : null, i };
    });
  if (out.length > 1 && out.every(e => e.y)) out.sort((a, b) => a.y - b.y || a.i - b.i);
  return out;
}

export const GROUPS = ['land', 'vines', 'herds', 'craft', 'trade', 'home', 'transport', 'factory', 'state', 'learning', 'property', 'other'];
const LIST = TRADES.map(([group, re, ...names]) => ({ key: noAccent(names[0].split('|')[0]).replace(/[^a-z]+/g, '-'), group, re, names }));
const plain = t => noAccent(t).replace(/œ/g, 'oe').replace(/ß/g, 'ss').replace(/’/g, '\'');
const withoutNotes = t => t.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
// "Baker in Lyon", "farmer « beim Huber »": the trade alone
const alone = t => t.split(/ (?:à|au|aux|chez|en|at|with|presso|bei|beim|im|in|zu) | «| :|,/)[0].trim();
// Neither "in Lyon" nor "like his father" is a trade
const NOT_FIRST = /^(a|au|aux|chez|en|comme|in|at|with|like|as|ad|al|alla|presso|come|bei|beim|im|zu|wie) /;
const own = t => { const x = alone(withoutNotes(t)); return x.length > 2 && !NONE.test(plain(x)) && !NOT_FIRST.test(plain(x)) ? { key: plain(x).replace(/[^a-z0-9]+/g, '-'), group: 'other', text: upperFirst(x) } : null; };
// The parts of a stage: "Servant, farmer" → "Servant", ", ", "farmer" (the separators are kept, for display). A comma in brackets does not separate.
export const parts = t => t.split(/(\s*,\s*|\s+(?:et|and|e|ed|und)\s+|\/)(?![^(]*\))/);
// The trades of a stage. The word of the record in brackets does not count twice: "Farmer (contadino)".
// "Farmer and landowner" is a farmer: landowner or burgher only if there is nothing else. A trade the site does not know keeps its own words.
export function read(text) {
  const found = new Map();
  for (const x of parts(withoutNotes(text)).filter((_, i) => i % 2 === 0)) { const t = plain(x), m = !NONE.test(t) && LIST.find(l => l.re.test(t)); if (m) found.set(m.key, m); }
  const all = [...found.values()], real = all.filter(m => m.group !== 'property');
  if (real.length) return real; if (all.length) return all.slice(0, 1);
  const o = own(text); return o ? [o] : [];
}
// Name in the language of the visitor: feminine if all the people of the trade are women
export function tradeName(m, woman) {
  if (!m.names) return m.shown || m.text;
  const [him, her] = (m.names[COLUMNS.indexOf(language)] || m.names[0]).split('|'); return woman ? her || him : him;
}

// All the trades of a tree, or of some of its people (only: ids). Living people whose facts are hidden do not count.
// → { trades, groups, ids, total }; a trade: { key, group, name, n, women, people: [{ p, year, read, text }], words, from, to, line }
export function census(D, only, YEARS = estimateYears(D)) {
  const P = new Map(D.people.map(p => [p.id, p])), T = new Map(), parentsOf = new Map();
  for (const u of D.unions) for (const e of u.children || []) parentsOf.set(e, u.partners.filter(x => P.has(x)));
  for (const p of D.people) {
    if (!p.occupation || isHidden(p) || (only && !only.has(p.id))) continue;
    const said = occupations(p.occupation), stages = occupations(p.occupationSource ?? p.occupation);
    // Year of the trade: that of the record, otherwise around the age of thirty; never supposed for a living person
    const born = p.living ? null : readDate(p.birth)?.y ?? readDate(p.baptism)?.y ?? YEARS.get(p.id)?.year, end = readDate(p.death)?.y ?? Infinity;
    for (const [i, s] of stages.entries()) for (const m of read(s.text)) {
      const shown = (said.length === stages.length ? said[i] : s).text, y = s.y ?? (+(s.text.match(/\b1[5-9]\d\d\b|\b20\d\d\b/) || [])[0] || null);
      if (!T.has(m.key)) T.set(m.key, { ...m, shown: m.names ? null : upperFirst(alone(withoutNotes(shown))), people: new Map(), words: new Map() });
      const t = T.get(m.key); if (!t.people.has(p.id)) t.people.set(p.id, { p, year: y ?? (born ? Math.min(born + 30, end) : null), read: !!y, text: shown + (s.yr ? ` (${s.yr})` : '') });
      // Words of the record: the one that was recognised, and those in brackets, often in the original language ("contadino")
      const inside = [...s.text.matchAll(/\(([^)]*)\)/g)].flatMap(x => x[1].split(/\s*,\s*/)), before = parts(withoutNotes(s.text)).find((x, j) => j % 2 === 0 && m.re?.test(plain(x)));
      for (const x of [before, ...inside]) if (x && m.re?.test(plain(x))) { const w = alone(x.replace(/[«»?\d]/g, '').trim()).toLowerCase(); t.words.set(w, (t.words.get(w) || 0) + 1); }
    }
  }
  const trades = [...T.values()].map(t => {
    const people = [...t.people.values()].sort((a, b) => (a.year ?? 9e3) - (b.year ?? 9e3)), dated = people.filter(x => x.year), women = people.filter(x => x.p.sex === 'F').length;
    // From parent to child: the longest run of people of this trade
    const run = id => [...(parentsOf.get(id) || []).filter(q => t.people.has(q)).map(run).sort((a, b) => b.length - a.length)[0] || [], id];
    const line = people.map(x => run(x.p.id)).sort((a, b) => b.length - a.length)[0];
    return { ...t, people, women, n: people.length, name: tradeName(t, women === people.length), words: [...t.words].sort((a, b) => b[1] - a[1]).map(([w]) => w), from: dated[0] || null, to: dated.at(-1) || null, line: line.length > 1 ? line : [] };
  }).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, language));
  const idsOf = ts => new Set(ts.flatMap(t => t.people.map(x => x.p.id)));
  const groups = GROUPS.map(key => { const ts = trades.filter(t => t.group === key); return { key, trades: ts, n: idsOf(ts).size }; }).filter(g => g.n).sort((a, b) => (a.key === 'other') - (b.key === 'other') || b.n - a.n);
  return { trades, groups, ids: idsOf(trades), total: only ? only.size : D.people.length };
}
