// Starting point of the site. Data: data/family.json of the tree shown (js/tree.js, format described in DATA.md).
import { dateInWords, language, min1, tr, trN } from './language.js';
import { QUAL, SEP, cap, esc, fam, name, hue } from './text.js';
import { setUpLanguageChoice } from './language-choice.js';
import { setUpBackdrop } from './basemap.js';
import { loadTree, saveMe, findMe } from './tree.js';
import { isHidden } from './living.js';
import { estimateYears, readDate } from './years.js';
import { doubtful, readNote, flagged, life } from './certainty.js';
import { closeGenerations } from './nearest.js';
import { counting, familiesTitle } from './families.js';
import { createKinship, of as ofName, unionRole } from './kinship.js';
import { ancestorsOf, elaborate, restart } from './spread.js';
import { createLayout } from './layout.js';
import { STARTS, cohortOf, medians as mediansBy } from './cohorts.js';
import { pickLane } from './lanes.js';
import { createLineage } from './lineage.js';
import { noAccent, find, findAll } from './search.js';
import { wireContact, recipient, contactLink } from './contact.js';
import { arriveAt, createInterchange } from './interchange.js';
import { openViewer, photosOf, unionPhotos, placeThumb } from './photos.js';
import { wheelStep, renderPage } from './zoom.js';
import { createTour } from './tour.js';
import { upperFirst } from './trades.js';
import { ALL } from './trades-view.js';
import { HOME, createStatsView } from './stats-view.js';
import { keepFresh } from './fresh.js';
keepFresh();
const D = await loadTree();
const CORR = createInterchange(D);
document.title = D.meta?.title || document.title;
const P = new Map(D.people.map(p => [p.id, p]));
const UNIONS = new Map(D.unions.map(u => [u.id, u]));
const AND = ` ${tr('and')} `; // between two people
const PLACE = id => (id && D.places[id]?.name) || '';
const yr = e => { const m = (e?.date || '').match(/\d{4}/); return m ? +m[0] : null; };
// Dates and years: fixed-width font (digits line up from one line to the next)
const md = v => v || v === 0 ? `<span class="date">${v}</span>` : '';
const safeUrl = u => /^https?:\/\//i.test(u || '') ? esc(u) : '';
// Source of a fact ("record" field of DATA.md): register, reference, image and link to the image
const sourceHtml = a => { if (!a?.source && !a?.url) return '';
  const t = [esc(a.source), a.reference ? `${tr('ref.')} ` + esc(a.reference) : '', a.image ? `${tr('image')} ` + esc(a.image) : ''].filter(Boolean).join(', ');
  const u = safeUrl(a.url);
  return `<span class="fact-src">${tr('Source: {0}', t)}${u ? `, <a href="${u}" target="_blank" rel="noopener">${tr('view')}</a>` : ''}</span>`; };
// --- Countries and regions ("country" and "region" fields of the places) ---
// The detail follows the room: subtle code outside the family's country on the chart and in Couples, badge + region + country in the profile.
const NAMES_PLACE = D.meta.country || 'FR'; // country of the family: its code is not repeated on the chart
const COUNTRIES = {
  FR: { name: tr('France'), flag: 'linear-gradient(90deg,#002654 33.4%,#fff 0 66.6%,#ce1126 0)', c: '#3b5b8c' },
  AT: { name: tr('Austria'), flag: 'linear-gradient(#c8102e 33.4%,#fff 0 66.6%,#c8102e 0)', c: '#b8323f' },
  IT: { name: tr('Italy'), flag: 'linear-gradient(90deg,#009246 33.4%,#fff 0 66.6%,#ce2b37 0)', c: '#3d8a5c' },
  BE: { name: tr('Belgium'), flag: 'linear-gradient(90deg,#000 33.4%,#fdda24 0 66.6%,#ef3340 0)', c: '#a8862a' },
  DE: { name: tr('Germany'), flag: 'linear-gradient(#000 33.4%,#dd0000 0 66.6%,#ffce00 0)', c: '#5b6570' },
  ES: { name: tr('Spain'), flag: 'linear-gradient(#aa151b 25%,#f1bf00 0 75%,#aa151b 0)', c: '#b07a1e' },
  MC: { name: tr('Monaco'), flag: 'linear-gradient(#ce1126 50%,#fff 0)', c: '#a84a5e' },
  RU: { name: tr('Russia'), flag: 'linear-gradient(#fff 33.4%,#0039a6 0 66.6%,#d52b1e 0)', c: '#4a6fa5' },
  DZ: { name: tr('Algeria'), flag: 'linear-gradient(90deg,#006233 50%,#fff 0)', c: '#4d7c5a' },
  US: { name: tr('United States'), flag: `url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 16%22%3E%3Cpath fill=%22%23fff%22 d=%22M0 0h24v16H0z%22/%3E%3Cpath stroke=%22%23b22234%22 stroke-width=%222.3%22 d=%22M0 1.14h24M0 5.71h24M0 10.29h24M0 14.86h24%22/%3E%3Cpath fill=%22%233c3b6e%22 d=%22M0 0h10.6v9.14H0z%22/%3E%3Cpath fill=%22%23fff%22 d=%22M1.2 1.3h.9v.9h-.9zM3.6 1.3h.9v.9h-.9zM6 1.3h.9v.9h-.9zM8.4 1.3h.9v.9h-.9zM1.2 3.7h.9v.9h-.9zM3.6 3.7h.9v.9h-.9zM6 3.7h.9v.9h-.9zM8.4 3.7h.9v.9h-.9zM1.2 6.1h.9v.9h-.9zM3.6 6.1h.9v.9h-.9zM6 6.1h.9v.9h-.9zM8.4 6.1h.9v.9h-.9z%22/%3E%3C/svg%3E')`, c: '#4f5d8a' },
  CH: { name: tr('Switzerland'), flag: `url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%22-16 -16 32 32%22%3E%3Cpath fill=%22%23da291c%22 d=%22M-60-40H60v80H-60z%22/%3E%3Cpath fill=%22%23fff%22 d=%22M-3-10h6v7h7v6h-7v7h-6v-7h-7v-6h7z%22/%3E%3C/svg%3E') center/cover`, c: '#b5473c' },
  GB: { flag: 'linear-gradient(90deg,#012169 33.4%,#fff 0 66.6%,#c8102e 0)', c: '#46588f' },
  IE: { flag: 'linear-gradient(90deg,#169b62 33.4%,#fff 0 66.6%,#ff883e 0)', c: '#3f8463' },
  PT: { flag: 'linear-gradient(90deg,#046a38 40%,#da291c 0)', c: '#8a5a3c' },
  NL: { flag: 'linear-gradient(#ae1c28 33.4%,#fff 0 66.6%,#21468b 0)', c: '#a5603a' },
  PL: { flag: 'linear-gradient(#fff 50%,#dc143c 0)', c: '#a84a5e' },
  SE: { flag: 'linear-gradient(90deg,transparent 30%,#fecc02 0 50%,transparent 0),linear-gradient(#006aa7 40%,#fecc02 0 60%,#006aa7 0)', c: '#3f7196' },
  // Crescent and star: a drawing, where stripes are enough for the others
  TN: { name: tr('Tunisia'), flag: `url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%22-60 -40 120 80%22%3E%3Cpath fill=%22%23e70013%22 d=%22M-60-40H60v80H-60z%22/%3E%3Ccircle fill=%22%23fff%22 r=%2220%22/%3E%3Ccircle fill=%22%23e70013%22 r=%2215%22/%3E%3Ccircle fill=%22%23fff%22 cx=%224%22 r=%2212%22/%3E%3Cpath fill=%22%23e70013%22 d=%22M-5 0l16.281-5.29L1.22 8.56V-8.56L11.281 5.29z%22/%3E%3C/svg%3E') center/cover`, c: '#c4573a' },
};
// Country without a name above: the one the browser knows, in the visitor's language
const knownCountries = new Intl.DisplayNames([language], { type: 'region', fallback: 'code' });
const countryName = c => { if (!c) return ''; try { return COUNTRIES[c]?.name || knownCountries.of(c); } catch { return c; } };
const badge = c => c ? `<i class="badge" style="--flag:${COUNTRIES[c]?.flag || '#c3c9c3'}" title="${countryName(c)}"></i>` : '';
const countriesOf = l => D.places[l]?.country || '';
const codeElsewhere = l => countriesOf(l) && countriesOf(l) !== NAMES_PLACE ? countriesOf(l) : '';
// "badge Saône-et-Loire, France"; short: without the country
const whereHtml = (l, short) => { const x = D.places[l]; if (!x?.country && !x?.region) return '';
  return `<span class="loc">${badge(x.country)}${[x.region, short ? '' : countryName(x.country)].filter(Boolean).join(', ')}</span>`; };
// Large families: label and thick line on the chart; a "subtle" family keeps only its colour
const LARGE = new Set(Object.entries(D.meta.families || {}).filter(([, v]) => !v.subtle).map(([k]) => k));
function color(f) {
  const c = D.meta.families?.[f]?.color; if (c) return c;
  return d3.hcl(hue(f), 45, 52).formatHex();
}

// --- Filiation ---
const parentsOf = new Map(), childrenOf = new Map(), siblingsOf = new Map();
for (const u of D.unions) {
  const cs = u.partners.filter(id => P.has(id));
  for (const e of u.children || []) {
    parentsOf.set(e, cs);
    siblingsOf.set(e, (u.children || []).filter(x => x !== e));
    for (const c of cs) { if (!childrenOf.has(c)) childrenOf.set(c, []); childrenOf.get(c).push(e); }
  }
}
const root = D.meta.root;
// Person highlighted with a black outline on the chart: nobody. Since the siblings are on the chart, the root is no longer "the starting point".
const PIVOT = null;
// --- Kinship (js/kinship.js), seen from the anchor ---
// The anchor is the person chosen on the home page ("Who are you?"), kept on the device (localStorage, nothing is sent):
//   { id, you: true }   a living person of the tree: spoken to directly ("your grandfather Lucien");
//   { id, you: false }  someone who is not in the tree and connects to this person: "the father of Agathe";
//   { tour: true }      just visiting: links are given in relation to the root ("grandfather of Camille").
setUpLanguageChoice(document.querySelector('.b-home'), 'afterend');
// Height of the top bar (two lines on a phone)
const HEIGHT = () => document.querySelector('.bar').offsetHeight;
// … and of the bottom banner: guided tour on a phone, or its invitation (js/tour.js)
const LOW = () => document.querySelector('.guide.bottom')?.offsetHeight || 0;
const KINSHIP = createKinship(D);
let PARENTS_OF_UNION = new Map(); // marriages between relatives, filled in by the Couples view
let me = await findMe(D);
let anchor = root, informal = false;
function applyMe() { const ok = !!(me?.id && P.has(me.id)); anchor = ok ? me.id : root; informal = ok && !!me.you; }
applyMe();
// "You are here" marker on the chart: { station, text, detail } (computed by placeMarker, drawn by labels)
let landmark = null, linePts = null;
function kinshipHtml(id) {
  if (id === anchor && informal) return `<div class="kinship"><p>${tr('This is you.')}</p><small class="kinship-help">${tr('Each profile tells you how you are related to that person. To change, tap your first name at the top of the screen.')}</small></div>`;
  const r = KINSHIP.link(anchor, id, { you: informal }); if (!r) return '';
  const station = (e, i) => { const p = P.get(e.id), c = e.id === PIVOT ? '#18212b' : color(fam(p));
    const link = x => i === 0 ? `<b>${esc(KINSHIP.firstName(x))}</b>` : `<a href="#" data-id="${x}">${esc(KINSHIP.firstName(x))}</a>`;
    return `<li${i === r.stages.length - 1 ? ' class="here"' : ''}>${glyph(p.sex, c, 10, i === r.stages.length - 1)}<span>${e.role ? `<small>${esc(e.role)}</small>` : ''}${link(e.id)}${e.withRest ? ` ${tr('and')} ` + link(e.withRest) : ''}</span></li>`; };
  // Long path: the start (up to the grandparents) and the end are kept, the middle unfolds
  const n = r.stages.length, folded = n > 6 ? [3, n - 2] : null;
  const readIt = r.stages.map((e, i) => folded && i >= folded[0] && i < folded[1] ? station(e, i).replace('<li', '<li data-folded hidden') : station(e, i));
  if (folded) readIt.splice(folded[0], 0, `<li class="foldedView"><button type="button">${tr('+ {0} generations', folded[1] - folded[0])}</button></li>`);
  return `<div class="kinship"><p>${esc(r.phrase)}</p><ol class="breadcrumb">${readIt.join('')}</ol></div>`;
}
const anc = new Set();
(function climb(id) { if (anc.has(id)) return; anc.add(id); (parentsOf.get(id) || []).forEach(climb); })(root);

// --- Years and certainty (computed in js/years.js; never an estimated year for a living person) ---
// The same code everywhere: "1822" read on a record, "c. 1850" approximate (stated age, "before", "after"),
// "≈1792" estimated by the site from the family (dotted station on the chart), "?" real doubt (js/certainty.js).
const YEARS = estimateYears(D);
const year = new Map([...anc].filter(id => YEARS.has(id)).map(id => [id, YEARS.get(id).year]));
const estimatedOne = id => YEARS.get(id)?.level === 'estimated';
// Year of an event with its qualifier: "1877", "bef. 1877"
const yearQ = e => { const d = readDate(e); return d ? (QUAL[d.q] || '') + d.y : ''; };
// Year of birth shown: read, approximate, otherwise estimated
const birthText = p => isHidden(p) ? '' : yearQ(p.birth) || yearQ(p.baptism) || (estimatedOne(p.id) ? '≈' + YEARS.get(p.id).year : '');
const deathText = p => isHidden(p) ? '' : yearQ(p.death) || yearQ(p.burial);
// Life in one line: "1830 – 1890", or "born in 1830" if the death is unknown; HTML version with the place of birth
const lifeText = p => life(p, birthText(p), deathText(p));
const lifeHtml = (p, place) => life(p, birthText(p), deathText(p), place ? esc(PLACE(place)) : '', md);
// Same line for a living person, or "living person" if hidden or without date or place
const lifeOrLiving = (p, place) => (isHidden(p) ? '' : lifeHtml(p, place)) || (p.living ? tr('living person') : '');
const yearOrDash = p => md(birthText(p)) || (p.living ? '' : '—');
const DOUBTFUL = new Set(D.people.filter(doubtful).map(p => p.id));
const gen = new Map([[root, 0]]);
(function g(id) { for (const x of parentsOf.get(id) || []) if (!gen.has(x)) { gen.set(x, gen.get(id) + 1); g(x); } })(root);

// --- Time scale compressed before 1800 ---
const Y = yr => yr < 1800 ? (yr - 1590) * 0.9 : 210 * 0.9 + (yr - 1800) * 3.2;
const yToday = Y(1940);
const genVivMax = Math.max(0, ...[...anc].filter(id => P.get(id).living).map(id => gen.get(id)));
// Rows of the living: the generations of living ancestors every 62, then the siblings and their children every 96
// (room for a couple node and a rail of children between two rows)
const yLiving = g => g >= 1 ? yToday + (genVivMax - g + 1) * 62 : yToday + genVivMax * 62 + (1 - g) * 96;
// A dead ancestor whose partner is living goes on the row of that partner: their marriage node is halfway between the two
const livingPartner = id => D.unions.some(u => u.partners.includes(id) && (u.children || []).some(e => anc.has(e)) && u.partners.some(x => x !== id && anc.has(x) && P.get(x).living));
const yOf = id => P.get(id).living || desc.has(id) || livingPartner(id) ? yLiving(gen.get(id)) : Y(year.get(id) ?? 1900);

// --- Columns: each line (same family from parent to child) keeps its column;
//     the other parent opens a neighbouring column, on the outer side. ---
const col = new Map(); let cur = 0; const visited = new Set();
function lay(id, side) {
  visited.add(id);
  const ps = (parentsOf.get(id) || []).filter(x => anc.has(x) && !visited.has(x));
  const A = ps.find(x => fam(P.get(x)) === fam(P.get(id)));
  const Bs = ps.filter(x => x !== A);
  let seq;
  if (A) seq = side === 'g' ? [...Bs.map(b => ['b', b]), ['a', A]] : [['a', A], ...Bs.map(b => ['b', b])];
  else if (Bs.length === 2) seq = [['b', Bs[0]], ['self'], ['b', Bs[1]]];
  else seq = side === 'g' ? [...Bs.map(b => ['b', b]), ['self']] : [['self'], ...Bs.map(b => ['b', b])];
  for (const [t, x] of seq) {
    if (t === 'self') col.set(id, cur++);
    else if (!visited.has(x)) { lay(x, side); if (t === 'a') col.set(id, col.get(x)); }
  }
  if (!col.has(id)) col.set(id, cur++);
}
{ visited.add(root); const [father, mother] = (parentsOf.get(root) || []);
  if (father) lay(father, 'g'); cur += 0.6; col.set(root, cur); cur += 0.6; if (mother) lay(mother, 'd'); }

// --- The living at the bottom: the siblings of the root, their partners and children, stations in their own right ---
// Like the Couples view: a couple = a line between the partners, a neutral node in the middle; from the node a line goes down
// to a rail from which the children hang, from the eldest (left) to the youngest (order of the union). The parents of the root
// likewise join a neutral node below them, from which all the siblings leave: no line crosses another.
const desc = new Set();
const ESP_C = 4.4, ESP_E = 5, MARGIN = 3; // in columns: partner, neighbouring children, neighbouring blocks
// Row of blocks: anchors from left to right (minimal gap, blocks without overlap), all centred on m
function arrange(blocks, m) {
  const a = []; blocks.forEach((b, j) => a.push(j ? Math.max(a[j - 1] + ESP_E, a[j - 1] + blocks[j - 1].hi + MARGIN - b.lo) : 0));
  const d = m - (a[0] + a[a.length - 1]) / 2; return a.map(x => x + d);
}
// Block of a person, in relative positions (dx in columns, g generation): the person, their partners, their children.
// First partner on side "side", the next one on the other side; the children of each union centred under its node.
function block(id, g, side, taken) {
  taken.add(id); const pos = new Map([[id, { dx: 0, g }]]); let lo = 0, hi = 0;
  const nodeList = [], n = { '-1': 0, '1': 0 };
  D.unions.filter(u => u.partners.includes(id)).forEach((u, i) => {
    const other = u.partners.find(x => x !== id && P.has(x) && !anc.has(x) && !taken.has(x)); let m = 0;
    if (other) { const sd = i % 2 ? -side : side, dx = sd * ESP_C * ++n[sd]; taken.add(other); pos.set(other, { dx, g }); lo = Math.min(lo, dx); hi = Math.max(hi, dx); m = dx / 2; }
    nodeList.push({ u, m });
  });
  let free = -Infinity;
  for (const { u, m } of nodeList.sort((x, y) => x.m - y.m)) {
    const kids = (u.children || []).filter(e => P.has(e) && !taken.has(e)); if (!kids.length) continue;
    const bs = kids.map(e => block(e, g - 1, side, taken));
    let as = arrange(bs, m); const left = as[0] + bs[0].lo;
    if (left < free) as = as.map(x => x + free - left);
    bs.forEach((b, j) => { for (const [k, v] of b.pos) pos.set(k, { dx: v.dx + as[j], g: v.g }); lo = Math.min(lo, as[j] + b.lo); hi = Math.max(hi, as[j] + b.hi); });
    free = as[as.length - 1] + bs[bs.length - 1].hi + MARGIN;
  }
  return { pos, lo, hi };
}
{ const u0 = D.unions.find(u => (u.children || []).includes(root));
  const byBirth = u0 ? u0.children.filter(e => P.has(e)) : [root], i0 = byBirth.indexOf(root), taken = new Set();
  // A single partner, therefore left of the root: the elder ones go to its right, otherwise the partner would separate it from them (likewise in layout.js)
  const alone = D.unions.filter(u => u.partners.includes(root) && u.partners.some(x => x !== root && P.has(x))).length === 1;
  const fr = alone ? [root, ...byBirth.filter(e => e !== root)] : byBirth;
  // Partner on the left for the root's elders, on the right for the younger ones; the root: first one on the left
  const bs = fr.map(e => block(e, 0, byBirth.indexOf(e) > i0 ? 1 : -1, taken));
  const ps = (parentsOf.get(root) || []).filter(x => col.has(x));
  const m = ps.length ? d3.mean(ps, x => col.get(x)) : col.get(root);
  // The root at the head of its siblings: just below the node of its parents, as in the Couples view; otherwise the row is centred under it
  const as0 = arrange(bs, m), as = alone && ps.length ? as0.map(x => x + m - as0[0]) : as0;
  bs.forEach((b, j) => { for (const [k, v] of b.pos) { col.set(k, as[j] + v.dx); gen.set(k, v.g); if (!anc.has(k)) desc.add(k); } });
}
const U = 46;
const st = [...anc, ...desc].map(id => { const p = P.get(id); const f = fam(p);
  return { id, p, f, x: 60 + col.get(id) * U, y: yOf(id), large: LARGE.has(f) || id === PIVOT, c: id === PIVOT ? '#18212b' : color(f) }; });
const S = new Map(st.map(s => [s.id, s]));

// Parent -> child edges (colour of the parent), octilinear path
function pathD(a, b) {
  if (a.x === b.x) return `M${a.x},${a.y} V${b.y}`;
  const dx = Math.abs(b.x - a.x), dy = b.y - a.y, sg = Math.sign(b.x - a.x);
  if (dy >= dx) return `M${a.x},${a.y} V${b.y - dx} L${b.x},${b.y}`;
  return `M${a.x},${a.y} L${a.x + sg * dy},${b.y} H${b.x}`;
}
// Unions with a child among the living at the bottom: drawn as a couple (neutral node, line, rail of the children)
const families = D.unions.filter(u => (u.children || []).some(e => e === root || desc.has(e))).map(u => {
  const cs = u.partners.map(x => S.get(x)).filter(Boolean), ks = (u.children || []).map(x => S.get(x)).filter(Boolean);
  if (!cs.length || !ks.length) return null;
  const n = cs.length === 1 ? { x: cs[0].x, y: cs[0].y }
    : { x: (cs[0].x + cs[1].x) / 2, y: cs.every(c => anc.has(c.id)) ? Math.max(cs[0].y, cs[1].y) + 34 : cs[0].y };
  const ry = Math.min(...ks.map(k => k.y)) - 34;
  return { id: u.id, cs, ks, n, children: ks.map(k => k.id), topY: cs.length === 2 && cs.every(c => anc.has(c.id)),
    // From the node to the rail, then for each child their piece of rail (from the foot of the stem to them) and their drop:
    // only the shortest path to the chosen person stays highlighted
    stem: `M${n.x},${n.y} V${ry}`, drops: ks.map(k => ({ id: k.id, c: k.c, rail: `M${n.x},${ry} H${k.x}`, d: `M${k.x},${ry} V${k.y}` })) };
}).filter(Boolean);
// Partner placed under the rail of a set of siblings, between two children: the family name goes left of their station, otherwise below, not on the rail
const underRail = s => families.some(({ n, ks }) => ks.some(k => k.y === s.y) && !ks.includes(s) && s.x > Math.min(n.x, ...ks.map(k => k.x)) && s.x < Math.max(n.x, ...ks.map(k => k.x)));
const byFamily = new Set(families.flatMap(f => f.children));
const edgeList = [];
for (const s of st) if (!byFamily.has(s.id)) for (const pid of parentsOf.get(s.id) || []) if (S.has(pid)) {
  const a = S.get(pid); edgeList.push({ a, b: s, f: a.f, c: a.c, large: a.large && a.f === s.f, d: pathD(a, s) });
}
// Ancestor parents (Marc and Hélène): each joins the neutral node below them, in their own colour
for (const fm of families) if (fm.topY) for (const a of fm.cs) {
  const b = { id: fm.id, x: fm.n.x, y: fm.n.y, children: fm.children };
  edgeList.push({ a, b, f: a.f, c: a.c, large: a.large && fm.ks.some(k => k.f === a.f), d: pathD(a, b) });
}
// An edge stays highlighted if both its ends are (towards a node: the parent and one of the children)
const keep = (d, ps) => ps.has(d.a.id) && (d.b.children ? d.b.children.some(e => ps.has(e)) : ps.has(d.b.id));
// Couples among the siblings: a horizontal line between the partners (they do not always have a child together), in two halves,
// from each partner to the node: from an ancestor, only that of their descendant leads to the grandchildren
const marriages = D.unions.filter(u => u.partners.length === 2 && u.partners.every(x => S.has(x)) && u.partners.some(x => desc.has(x)))
  .flatMap(u => { const [a, b] = u.partners.map(x => S.get(x)), m = (a.x + b.x) / 2;
    return [[a, b], [b, a]].map(([from, other]) => ({ id: u.id, from, other, children: u.children || [], d: `M${from.x},${from.y} H${m}` })); });
// Thick lines below, thin ones above: at a crossing, the thin line goes over
edgeList.sort((x, y) => y.large - x.large);
// Heads of line: station with no parent of the same family
const allHeads = st.filter(s => s.id !== root && !(parentsOf.get(s.id) || []).some(x => S.has(x) && S.get(x).f === s.f));
const lineSize = s => { let n = 1, c = s; for (;;) { const e = (childrenOf.get(c.id) || []).map(x => S.get(x)).find(x => x && x.f === c.f); if (!e) return n; n++; c = e; } };
const heads = allHeads.filter(s => s.large || lineSize(s) >= 2);

// --- Drawing ---
const svg = d3.select('#chart');
const world = svg.append('g');
const gAxis = world.append('g'), gLines = world.append('g'), gSibs = world.append('g'), gStations = world.append('g');
// Shape of the stations by sex: circle = woman, rounded square = man, diamond = unknown
function shape(sex, r) {
  if (sex === 'F') return `M${-r},0a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0Z`;
  if (sex === 'M') { const h = r * 0.9, q = r * 0.32; return `M${-h + q},${-h}H${h - q}Q${h},${-h} ${h},${-h + q}V${h - q}Q${h},${h} ${h - q},${h}H${-h + q}Q${-h},${h} ${-h},${h - q}V${-h + q}Q${-h},${-h} ${-h + q},${-h}Z`; }
  const d = r * 1.15; return `M0,${-d}L${d},0L0,${d}L${-d},0Z`;
}
const glyph = (sex, c, t = 14, full = false) => `<svg width="${t}" height="${t}" viewBox="-8 -8 16 16" style="vertical-align:-2px"><path d="${shape(sex, 6)}" style="fill:${full ? c : '#fff'};stroke:${c}" stroke-width="2.6"/></svg>`;
const agree = (p, m, f, x) => p?.sex === 'F' ? f : p?.sex === 'M' ? m : x;
const gLab = svg.append('g');
const xMax = d3.max(st, s => s.x) + 140;
// Grid of the years: one line per marker
const LANDMARKS = [...[1600, 1700, 1800, 1850, 1900].map(yr => ({ y: Y(yr), txt: String(yr) })), { y: yToday - 20, txt: tr('today'), dashes: '3 4' }];
const axisLines = gAxis.selectAll('line').data(LANDMARKS).join('line').attr('x1', 0).attr('x2', xMax).attr('y1', d => d.y).attr('y2', d => d.y)
  .attr('stroke', '#d6dad6').attr('stroke-dasharray', d => d.dashes || null).attr('vector-effect', 'non-scaling-stroke');
// Years at a fixed size (12 px; phone: from 7.5 px, whole chart, to 12 px, zoom 1 and more): at the left end of the lines; if it is off the screen, at the right edge, and the lines go to that edge.
// right: visible right edge of the chart; returns the room taken, which the names avoid
const gYears = svg.insert('g', () => gLab.node()).attr('id', 'years');
function refreshYears(t, right) {
  const x0 = t.applyX(0) + 4, toRight = x0 < 0, bottom = innerHeight, places = [];
  const px = innerWidth > 760 ? 12 : 7.5 + 4.5 * Math.max(0, Math.min(1, (t.k - 0.15) / 0.85));
  gYears.style('font-size', px + 'px');
  axisLines.attr('x2', toRight ? Math.max(xMax, t.invertX(right)) : xMax);
  const l = LANDMARKS.map(d => ({ ...d, sy: t.applyY(d.y) - 5 })).filter(d => d.sy > HEIGHT() + 12 && d.sy < bottom);
  const hampered = ['#mini', '#ctl-chart'].map(s => document.querySelector(s)?.getBoundingClientRect()).filter(b => b?.width);
  gYears.selectAll('text').data(l, d => d.txt).join('text').attr('class', 'axe').attr('text-anchor', toRight ? 'end' : 'start').text(d => d.txt).attr('y', d => d.sy)
    .attr('x', d => { const w = d.txt.length * px * 0.59 + 4, h = px + 2; if (!toRight) { places.push({ x: x0, y: d.sy - px + 1, w, h }); return x0; }
      let x = right - 8;
      for (const b of hampered) if (d.sy > b.top - 4 && d.sy - 12 < b.bottom + 4 && x > b.left - 6 && x - w < b.right + 6) x = b.left - 8;
      places.push({ x: x - w, y: d.sy - px + 1, w, h }); return x; });
  return places;
}

// Each edge = one group: an edging in the background colour (the "bridge" at crossings) under the coloured line
const lines = gLines.selectAll('g').data(edgeList).join(en => { const g = en.append('g').attr('class', d => 'line' + (d.b.children && !d.large ? ' bottom' : ''));
    g.append('path').attr('class', 'liseré').attr('stroke', '#eef0ee'); g.append('path').attr('class', 'strokeOf'); return g; })
  .on('click', (e, d) => { e.stopPropagation(); toggleSel('f', d.f, () => openFamily(d.f), e); });
lines.selectAll('path').attr('d', d => d.d).attr('vector-effect', 'non-scaling-stroke');
lines.select('.strokeOf').attr('stroke', d => d.c);
// Thickness by zoom: the gap between two columns (U × k pixels) limits the width, so that neighbouring lines
// do not merge into one thick line when zooming out; full thickness when there is room.
function refreshLines(k) {
  const e = U * k, gr = Math.max(2, Math.min(6, e * 0.14)), fi = Math.max(1.3, Math.min(3.5, e * 0.085)), li = Math.max(1, Math.min(1.8, e * 0.04));
  lines.select('.strokeOf').attr('stroke-width', d => d.large ? gr : fi);
  lines.select('.liseré').attr('stroke-width', d => (d.large ? gr : fi) + 2 * li);
}
const stations = gStations.selectAll('g').data(st).join('g').attr('class', d => 'station' + (d.id === root || desc.has(d.id) ? ' bottom' : '')).on('click', (e, d) => { e.stopPropagation(); toggleSel('p', d.id, () => openPerson(d.id), e); });
stations.append('circle').attr('class', 'target').attr('fill', 'transparent');
stations.append('path').attr('class', 'pt').attr('fill', d => d.id === PIVOT ? '#18212b' : '#fff').attr('stroke', d => d.c);

const marriagesByGen = gSibs.selectAll('path.marriedIn').data(marriages).join('path').attr('class', 'marriedIn line bottom').attr('d', d => d.d).attr('fill', 'none').attr('stroke', '#5b6570').attr('stroke-width', 2.6).style('stroke-linecap', 'butt').attr('vector-effect', 'non-scaling-stroke')
  .on('click', (e, d) => { e.stopPropagation(); toggleSel('u', d.id, () => openUnion(d.id), e); });
// Neutral nodes of the couples, line to the rail of the children, then one line per child (in their colour)
const familiesG = gSibs.selectAll('g.family').data(families).join('g').attr('class', 'family line bottom').on('click', (e, d) => { e.stopPropagation(); toggleSel('u', d.id, () => openUnion(d.id), e); });
familiesG.append('path').attr('d', d => d.stem).attr('stroke', '#5b6570').attr('stroke-width', 2.4).attr('vector-effect', 'non-scaling-stroke');
familiesG.selectAll('path.rail').data(d => d.drops).join('path').attr('class', 'rail bottom').attr('d', d => d.rail).attr('stroke', '#5b6570').attr('stroke-width', 2.4).attr('vector-effect', 'non-scaling-stroke');
familiesG.selectAll('path.drop').data(d => d.drops).join('path').attr('class', 'drop bottom').attr('d', d => d.d).attr('stroke', d => d.c).attr('stroke-width', 2.4).attr('vector-effect', 'non-scaling-stroke');
// Highlighting: edges, couples, nodes and child lines with both ends in the set; show everything again with null
function dim(ps) {
  dimSiblings(ps);
  lines.classed('dimmed', d => !!ps && !keep(d, ps)); stations.classed('dimmed', d => !!ps && !ps.has(d.id));
  marriagesByGen.classed('dimmed', d => !!ps && !(ps.has(d.from.id) && (ps.has(d.other.id) || d.children.some(e => ps.has(e)))));
  // A family is dimmed as a block, or child by child if it stays highlighted: never both (the opacities would multiply)
  familiesG.each(function (d) {
    const outside = !!ps && !(d.cs.some(c => ps.has(c.id)) && d.children.some(e => ps.has(e)));
    d3.select(this).classed('dimmed', outside).selectAll('path.drop, path.rail').classed('dimmed', k => !!ps && !outside && !ps.has(k.id));
  });
}
familiesG.append('circle').attr('class', 'node').attr('cx', d => d.n.x).attr('cy', d => d.n.y).style('fill', '#fff').attr('stroke', '#5b6570').attr('vector-effect', 'non-scaling-stroke');

// --- Unfoldable brothers and sisters: a dotted secondary line leaves the parents ---
// Brothers and sisters not on the chart yet (those of the root's siblings are there already)
const hiddenOnes = id => (siblingsOf.get(id) || []).filter(x => !S.has(x));
const unfoldedIds = new Set(); let extras = [], spurs = []; const FR = new Map();
// Lane of each unfolded set of siblings (js/lanes.js): kept as long as it stays unfolded, opening another one does not move it
const lanes = new Map();
function computeSiblings() {
  extras = []; spurs = []; FR.clear(); linePts = null;
  for (const id of lanes.keys()) if (!unfoldedIds.has(id)) lanes.delete(id);
  for (const id of unfoldedIds) {
    const s = S.get(id); const sibs = hiddenOnes(id).map(x => P.get(x)).filter(Boolean);
    const side = s.x < S.get(root).x ? -1 : 1;
    const ps = (parentsOf.get(id) || []).map(x => S.get(x)).filter(Boolean);
    const anchor = ps.find(x => x.f === s.f) || ps[0] || null;
    const ys = sibs.map((p, i) => ({ p, y: !p.living && (yr(p.birth) || yr(p.baptism)) ? Y(yr(p.birth) || yr(p.baptism)) : s.y + (i + 1) * 20 })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ys.length; i++) if (ys[i].y - ys[i - 1].y < 20) ys[i].y = ys[i - 1].y + 20;
    if (!ys.length) continue;
    if (!lanes.has(id)) { const f = { x: s.x, topY: Math.min(ys[0].y, anchor ? anchor.y : s.y), bottom: ys[ys.length - 1].y, side }; lanes.set(id, { ...f, ...pickLane(f, [...lanes.values()], st, U) }); }
    const { x: xs, direction } = lanes.get(id);
    for (const { p, y } of ys) { const e = { id: p.id, p, f: s.f, c: s.c, x: xs, y, large: false, sibs: true, from: id, direction }; extras.push(e); FR.set(p.id, e); }
    // A single secondary line: from the parents to the first brother or sister, then straight to the last one
    const topY = { x: xs, y: Math.min(ys[0].y, (anchor ? anchor.y : s.y) + Math.abs(xs - (anchor ? anchor.x : s.x)) + 4) };
    const start = anchor ? pathD(anchor, topY) : `M${s.x},${s.y} L${xs},${s.y + Math.abs(xs - s.x)}`;
    spurs.push({ from: id, c: s.c, d: `${start} V${ys[ys.length - 1].y}` });
  }
  gSibs.selectAll('path.fl').data(spurs, d => d.from).join('path').attr('class', 'fl line')
    .attr('d', d => d.d).attr('stroke', d => d.c).attr('stroke-width', 2.5).attr('stroke-dasharray', '5 4').attr('fill', 'none').attr('vector-effect', 'non-scaling-stroke');
  gSibs.selectAll('g.fg').data(extras, d => d.from + d.id).join(en => { const g = en.append('g').attr('class', 'fg station'); g.append('circle').attr('class', 'target').attr('fill', 'transparent'); g.append('path').attr('class', 'pt').attr('fill', '#fff'); return g; })
    .attr('stroke', null).on('click', (ev, d) => { ev.stopPropagation(); toggleSel('p', d.id, () => openPerson(d.id), ev); });
  dimSiblings(focusSet);
  refreshScale(d3.zoomTransform(svg.node())); refreshChartBar();
}
function toggleSiblings(id) {
  clearTimeout(deselectOthers); // a click beside it just before does not recentre the chart afterwards
  if (unfoldedIds.has(id)) unfoldedIds.delete(id); else unfoldedIds.add(id);
  computeSiblings();
  if (unfoldedIds.has(id)) { const s = S.get(id); // The parent of the same family is enough: the other one, often far away, would shrink the chart and the names would no longer fit
    const ps = (parentsOf.get(id) || []).map(x => S.get(x)).filter(Boolean);
    frameTo([s, ...extras.filter(e => e.from === id), ps.find(x => x.f === s.f) || ps[0]].filter(Boolean), 500); }
  if (sheet.classList.contains('open') && sheetId) openPerson(sheetId, false);
}
// Unfolded siblings: in colour only if one of theirs, on the chart, is in the highlighted set
const litSiblings = (from, ps) => !ps || ps.has(from) || (siblingsOf.get(from) || []).some(x => ps.has(x));
function dimSiblings(ps) { gSibs.selectAll('path.fl, g.fg').classed('dimmed', d => !litSiblings(d.from, ps)); }
const siblingsLabel = (ids) => { const ps = ids.map(x => P.get(x)).filter(Boolean); const f = ps.filter(p => p.sex === 'F').length, m = ps.filter(p => p.sex === 'M').length, x = ps.length - f - m;
  return [m ? trN(m, '{0} brother', '{0} brothers', m) : '', f ? trN(f, '{0} sister', '{0} sisters', f) : '', x ? trN(x, '{0} other', '{0} others', x) : ''].filter(Boolean).join(', '); };

// Click threshold: by default d3 counts the slightest movement (1 px) between press and release as a drag,
// and then cancels the click; a trembling hand had to click twice. Up to 5 px, it is a click.
const CLICK_PX = 5;
// As long as the gesture can still be a click, the labels follow as a block without being redrawn: otherwise the button
// pressed ("+ 3 brothers", "Collapse", a name) is destroyed under the mouse and the click is lost.
let chartPress = null;
renderPage();
const zoom = d3.zoom().scaleExtent([0.15, 6]).clickDistance(CLICK_PX).wheelDelta(wheelStep)
  .on('start', e => { chartPress = /^(mousedown|touchstart)$/.test(e.sourceEvent?.type) ? e.transform : null; })
  .on('zoom', ({ transform: t }) => {
    world.attr('transform', t);
    if (chartPress) {
      const dx = t.x - chartPress.x, dy = t.y - chartPress.y;
      if (t.k === chartPress.k && Math.hypot(dx, dy) <= CLICK_PX) { gLab.attr('transform', `translate(${dx},${dy})`); return; }
      chartPress = null;
    }
    refreshScale(t); refreshMini(t);
  });
svg.call(zoom).on('dblclick.zoom', null);

function refreshScale(t) {
  const k = t.k; refreshLines(k);
  const everyOne = d3.selectAll('#chart .station');
  everyOne.attr('transform', d => `translate(${d.x},${d.y})`);
  everyOne.select('.pt').attr('d', d => shape(d.p.sex, (d.id === PIVOT ? 9 : d.large ? 6 : d.sibs ? 4 : 4.6) / k))
    .attr('stroke', d => d.c).attr('stroke-width', d => (d.large ? 2.8 : 2.2) / k)
    .attr('stroke-dasharray', d => !d.sibs && estimatedOne(d.id) ? `${2.4 / k} ${1.8 / k}` : null);
  everyOne.select('.target').attr('r', 16 / k);
  familiesG.select('.node').attr('r', 4.2 / k).attr('stroke-width', 2);
  labels(t);
}
// Points along the lines of the chart (every 2 px at scale 1), kept until the next change of siblings
function linePoints() {
  if (!linePts) { linePts = [];
    for (const g of [gLines, gSibs]) g.selectAll('path:not(.pt)').each(function () {
      const n = this.getTotalLength(); for (let d = 0; d <= n; d += 2) { const q = this.getPointAtLength(d); linePts.push([q.x, q.y]); } });
  }
  return linePts;
}
// "You are here" marker: a ring on the station, and a small one-line label placed after everything else,
// in the first nearby empty space (no name, station or line below it). Without a close enough empty space, the ring stays alone.
function drawMarker(t, free) {
  const s = landmark && (S.get(landmark.station) || FR.get(landmark.station)); if (!s) return;
  const g = gLab.append('g').attr('class', 'landmark').on('click', e => { e.stopPropagation(); toggleSel('p', anchor, () => openPerson(anchor), e); });
  const txt = g.append('text').attr('text-anchor', 'middle').text(landmark.text);
  const [x, y] = t.apply([s.x, s.y]), w = Math.ceil(txt.node().getComputedTextLength() || landmark.text.length * 6) + 14, h = 17;
  const pres = linePoints().filter(q => Math.abs(q[0] - s.x) * t.k < w + 80 && Math.abs(q[1] - s.y) * t.k < 100).map(q => t.apply(q));
  const empty = r => free(r) && !pres.some(q => q[0] > r.x - 3 && q[0] < r.x + r.w + 3 && q[1] > r.y - 3 && q[1] < r.y + r.h + 3);
  // Possible places around the station, from the closest to the furthest (distance from the ring to the edge of the label)
  const places = [];
  for (let a = x - w - 60; a <= x + 60; a += 6) for (let b = y - 70 - h; b <= y + 70; b += 4) {
    const d = Math.hypot(Math.max(a - x, 0, x - a - w), Math.max(b - y, 0, y - b - h)); if (d >= 13 && d <= 72) places.push({ x: a, y: b, w, h, d: d + Math.abs(a + w / 2 - x) / 50 });
  }
  // Leader line, from the edge of the ring to the edge of the label: it runs over no other station
  const strokeOf = r => { const bx = Math.max(r.x, Math.min(r.x + w, x)), by = Math.max(r.y, Math.min(r.y + h, y)), l = Math.hypot(bx - x, by - y);
    return [x + (bx - x) * 9.5 / l, y + (by - y) * 9.5 / l, bx, by]; };
  const neighboursF = [...st, ...extras].filter(g => g !== s).map(g => t.apply([g.x, g.y])).filter(q => Math.hypot(q[0] - x, q[1] - y) < 90);
  const clear = r => { const [x1, y1, x2, y2] = strokeOf(r), dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1;
    return !neighboursF.some(([a, b]) => { const u = Math.max(0, Math.min(1, ((a - x1) * dx + (b - y1) * dy) / l2)); return Math.hypot(x1 + u * dx - a, y1 + u * dy - b) < 9; }); };
  places.sort((p, q) => p.d - q.d);
  // A station on the path of the line everywhere: the label is placed without a line (it names the station)
  const linked = places.find(p => clear(p) && empty(p)), r = linked || places.find(empty);
  g.append('title').text(tr('{0}: open the profile', landmark.detail));
  g.append('circle').attr('cx', x).attr('cy', y).attr('r', 9.5).attr('class', 'landmark-ring');
  if (!r) { txt.remove(); return; }
  const [x1, y1, x2, y2] = strokeOf(r);
  if (linked) g.append('line').attr('x1', x1).attr('y1', y1).attr('x2', x2).attr('y2', y2).attr('class', 'landmark-strokeOf');
  g.append('rect').attr('x', r.x).attr('y', r.y).attr('width', w).attr('height', h).attr('rx', h / 2).attr('class', 'landmark-backdrop');
  txt.attr('x', r.x + w / 2).attr('y', r.y + 12).raise();
}
// Title of the tree (the underlined families of the home page) above it, in Chart and Couples: visible when zoomed out enough
// and when everything on screen passes below it; as soon as the tree goes up or grows, it fades. Fixed size on screen.
// l, r: edges of the tree on screen; topY: its highest point among what is visible; near: zoom too tight
const treeTitle = document.getElementById('title-tree'); treeTitle.innerHTML = familiesTitle(D);
function refreshTreeTitle({ l, r, topY, near, band = 0 }) {
  const x1 = innerWidth - (document.body.classList.contains('sheet-open') && innerWidth > 760 ? 360 : 0), large = x1 - band;
  // Phone: the legend of the chart takes the top of the screen
  const leg = innerWidth <= 760 && document.getElementById('caption').getBoundingClientRect(), y = Math.max(HEIGHT(), leg ? leg.bottom : 0) + (innerWidth <= 760 ? 18 : 24);
  treeTitle.style.left = band + large / 2 + 'px'; treeTitle.style.top = y + 'px'; treeTitle.style.maxWidth = large - 28 + 'px';
  treeTitle.classList.toggle('visited', !near && r - l < 2.2 * large && topY < innerHeight && topY > y + treeTitle.offsetHeight + 14);
}
function labels(t) {
  const W = innerWidth, H = innerHeight, R = [];
  const W2 = W - (document.body.classList.contains('sheet-open') && W > 760 ? 360 : 0); const free = r => r.x > 0 && r.x + r.w < W2 && r.y > HEIGHT() && r.y + r.h < H && !R.some(b => r.x < b.x + b.w && r.x + r.w > b.x && r.y < b.y + b.h && r.y + r.h > b.y);
  R.push(...refreshYears(t, W2));
  for (const s of [...st, ...extras]) { const [x, y] = t.apply([s.x, s.y]); R.push({ x: x - 7, y: y - 7, w: 14, h: 14 }); }
  for (const sel of ['#mini', '#ctl-chart', '#caption']) { const b = document.querySelector(sel)?.getBoundingClientRect(); if (b && b.width) R.push({ x: b.left - 4, y: b.top - 4, w: b.width + 8, h: b.height + 8 }); }
  const out = [];
  for (const s of heads) { if (focusSet && !focusSet.has(s.id)) continue;
    const [x, y] = t.apply([s.x, s.y]); const n = cap(s.f), w = n.length * 6.6 + 14;
    if (underRail(s)) { const r = [{ x: x - w - 11, y: y - 8.5, w, h: 17 }, { x: x - w / 2, y: y + 9, w, h: 17 }].find(free); if (r) { R.push(r); out.push({ type: 'pip', s, r, n, j: 0 }); } continue; }
    for (let j = 0; j < 5; j++) { const r = { x: x - w / 2, y: y - 26 - j * 19, w, h: 17 }; if (free(r)) { R.push(r); out.push({ type: 'pip', s, r, n, j }); break; } }
  }
  const order = [...st].sort((a, b) => (b.id === PIVOT) - (a.id === PIVOT) || unfoldedIds.has(b.id) - unfoldedIds.has(a.id) || b.large - a.large || a.y - b.y);
  for (const s of [...order, ...extras]) { if (s.sibs ? !litSiblings(s.from, focusSet) : focusSet && !focusSet.has(s.id)) continue;
    const [x, y] = t.apply([s.x, s.y]);
    // l2: [year (fixed width), continuation, country code]; the width counts digits at 6.4 px
    const yl = birthText(s.p), lx = isHidden(s.p) ? '' : PLACE(s.p.birth?.place || s.p.baptism?.place);
    const cp = isHidden(s.p) ? '' : codeElsewhere(s.p.birth?.place || s.p.baptism?.place);
    const l1 = name(s.p), l2 = [yl, yl && lx ? ', ' + lx : lx, cp], dt = DOUBTFUL.has(s.id);
    const nf = s.sibs || !(t.k >= 1.1 || unfoldedIds.has(s.id) || sheetId === s.id) ? 0 : hiddenOnes(s.id).length;
    const pil = nf ? (unfoldedIds.has(s.id) ? tr('Collapse') : '+ ' + siblingsLabel(hiddenOnes(s.id))) : '';
    // Present in another tree: the crossing shows on the chart; for lack of room, "⇄", then the name alone
    for (const corr of pil ? [''] : new Set([CORR.pill(s.p), CORR.pill(s.p).slice(0, 1), ''])) {
    const w = Math.max(l1.length * 7 + (dt ? 12 : 0), l2[0].length * 6.4 + l2[1].length * 5.6 + (l2[2] ? 20 : 0), (pil || corr).length * 5.9 + 16) + 4, h = pil || corr ? 47 : 28;
    const cands = [{ x: x + 10, y: y - 10, a: 'start' }, { x: x - 10 - w, y: y - 10, a: 'end' }, { x: x + 10, y: y + 6, a: 'start' }, { x: x - 10 - w, y: y + 6, a: 'end' }];
    if (!s.sibs && underRail(s)) cands.push(...cands.splice(0, 2)); // under the couple's line first: the name does not hide its node
    // Unfolded brother or sister: the name on the outer side of the line first, away from the family's column
    if (s.direction < 0) cands.sort((c, d) => (d.a === 'end') - (c.a === 'end'));
    // Unfolded siblings: their "Collapse" button must always be there; more places, beyond the line and a little above or below
    if (pil && unfoldedIds.has(s.id)) for (const e of [10, U * t.k * 0.62 + 12]) for (const b of [-10, -24, 6, -40, 16, 30]) cands.push({ x: x + e, y: y + b, a: 'start' }, { x: x - e - w, y: y + b, a: 'end' });
    // A crossing at the edge of the screen: under or above its node, shifted to stay in view
    if (corr) { const x0 = Math.max(6, Math.min(x - w / 2, W2 - 6 - w)); for (const y0 of [y + 9, y - 12 - h, y + 20]) cands.push({ x: x0, y: y0, a: x0 < x - w / 2 ? 'end' : 'start' }); }
    for (const c of cands) { const r = { x: c.x, y: c.y, w, h }; if (free(r)) { R.push(r); out.push({ type: 'lab', s, r, a: c.a, l1, l2, pil, corr, dt }); break; } }
    if (out.at(-1)?.type === 'lab' && out.at(-1).s === s) break; }
  }
  gLab.attr('transform', null).selectAll('*').remove();
  for (const o of out) {
    if (o.type === 'pip') {
      const g = gLab.append('g').attr('class', 'pip').on('click', (e) => { e.stopPropagation(); toggleSel('f', o.s.f, () => openFamily(o.s.f), e); });
      const [x, y] = t.apply([o.s.x, o.s.y]);
      if (o.j) g.append('line').attr('x1', x).attr('x2', x).attr('y1', o.r.y + 17).attr('y2', y - 6).attr('stroke', o.s.c).attr('stroke-width', 1.5);
      g.append('rect').attr('x', o.r.x).attr('y', o.r.y).attr('width', o.r.w).attr('height', 17).attr('rx', 8.5).attr('fill', o.s.c);
      g.append('text').attr('x', o.r.x + o.r.w / 2).attr('y', o.r.y + 12).attr('text-anchor', 'middle').text(o.n);
    } else {
      const tx = o.a === 'end' ? o.r.x + o.r.w : o.r.x;
      // Clickable area of the label (name and line of dates): opens the profile, like the point
      gLab.append('rect').attr('class', 'lab-target').attr('x', o.r.x - 2).attr('y', o.r.y - 1).attr('width', o.r.w + 4).attr('height', 29)
        .on('click', (e) => { e.stopPropagation(); toggleSel('p', o.s.id, () => openPerson(o.s.id), e); }).append('title').text(tr('{0}: open the profile#their', name(o.s.p)));
      { const t1 = gLab.append('text').attr('class', 'lab').attr('x', tx).attr('y', o.r.y + 11).attr('text-anchor', o.a); t1.append('tspan').text(o.l1);
        if (o.dt) t1.append('tspan').attr('class', 'doubt').attr('dx', 3).text('?').append('title').text(tr('Some facts are to be checked: see the profile')); }
      if (o.l2[0] || o.l2[1]) { const t2 = gLab.append('text').attr('class', 'lab2').attr('x', tx).attr('y', o.r.y + 24).attr('text-anchor', o.a);
        if (o.l2[0]) t2.append('tspan').attr('class', o.l2[0].startsWith('≈') ? 'date estimated' : 'date').text(o.l2[0]); if (o.l2[1]) t2.append('tspan').text(o.l2[1]); if (o.l2[2]) t2.append('tspan').attr('class', 'code-country').attr('dx', 4).text(o.l2[2]); }
      if (o.corr) {
        const pw = o.corr.length * 5.9 + 16, px = o.a === 'end' ? o.r.x + o.r.w - pw : o.r.x, y = o.r.y + (o.l2[0] || o.l2[1] ? 30 : 17);
        const g = gLab.append('g').attr('class', 'pill corr-p').on('click', e => { e.stopPropagation(); CORR.leave(o.s.p); });
        g.append('title').text(tr('{0} is also in this tree: go there', o.s.p.firstName || name(o.s.p)));
        g.append('rect').attr('x', px - 4).attr('y', y - 3).attr('width', pw + 8).attr('height', 23).attr('fill', 'transparent');
        g.append('rect').attr('class', 'backdrop').attr('x', px).attr('y', y).attr('width', pw).attr('height', 16).attr('rx', 8);
        g.append('text').attr('x', px + pw / 2).attr('y', y + 11.5).attr('text-anchor', 'middle').text(o.corr);
      }
      if (o.pil) {
        const pw = o.pil.length * 5.9 + 16, px = o.a === 'end' ? o.r.x + o.r.w - pw : o.r.x;
        const g = gLab.append('g').attr('class', 'pill').on('click', (e) => { e.stopPropagation(); toggleSiblings(o.s.id); });
        g.append('rect').attr('x', px - 4).attr('y', o.r.y + 27).attr('width', pw + 8).attr('height', 23).attr('fill', 'transparent'); // click area wider than the button
        g.append('rect').attr('x', px).attr('y', o.r.y + 30).attr('width', pw).attr('height', 16).attr('rx', 8)
          .attr('fill', unfoldedIds.has(o.s.id) ? o.s.c : '#fff').attr('stroke', o.s.c).attr('stroke-width', 1.2).attr('stroke-dasharray', unfoldedIds.has(o.s.id) ? null : '3 2');
        g.append('text').attr('x', px + pw / 2).attr('y', o.r.y + 41.5).attr('text-anchor', 'middle').attr('fill', unfoldedIds.has(o.s.id) ? '#fff' : o.s.c).text(o.pil);
      }
    }
  }
  drawMarker(t, free);
  if (viewMode === 'chart') {
    const [l, r] = d3.extent(st, s => t.applyX(s.x)), seen = st.filter(s => t.applyX(s.x) > 0 && t.applyX(s.x) < W2);
    refreshTreeTitle({ l, r, topY: Math.min(...seen.map(s => t.applyY(s.y) - 7), ...out.map(o => o.r.y)), near: t.k > 1.3 });
  }
}

// --- Mini-map ---
const mini = d3.select('#mini');
const bb = { x0: 0, y0: d3.min(st, s => s.y) - 30, x1: xMax, y1: d3.max(st, s => s.y) + 40 };
mini.attr('viewBox', `${bb.x0} ${bb.y0} ${bb.x1 - bb.x0} ${bb.y1 - bb.y0}`).attr('preserveAspectRatio', 'xMidYMid meet');
mini.selectAll('path').data(edgeList).join('path').attr('d', d => d.d).attr('stroke', d => d.c).attr('fill', 'none').attr('stroke-width', d => d.large ? 14 : 8);
const frame = mini.append('rect').attr('fill', 'rgba(24,33,43,.08)').attr('stroke', '#18212b').attr('stroke-width', 8);
function refreshMini(t) {
  const [x0, y0] = t.invert([0, HEIGHT()]), [x1, y1] = t.invert([innerWidth, innerHeight]);
  frame.attr('x', x0).attr('y', y0).attr('width', x1 - x0).attr('height', y1 - y0);
}
mini.on('click', () => frameTo(st));
// Default view (bottom button of the Map, double-click in an empty area of the chart): no more selection, the whole chart
function defaultView() { if (viewMode === 'couples') { closeSheet(); renderCouples(anchor); return; } closeSheet(); closeFamily(); if (!mapMode) frameTo(st); }
// "Reset" button (Couples): both views go back to their initial state, seen from the root: no more selection, everything folded.
// The person chosen on the home page stays chosen (kinship is always read from them).
function startView() {
  closeSheet(); closeFamily(); selBefore = null;
  foldSiblings(); startC();
  if (viewMode === 'chart') frameTo(st);
  noteDown();
}
// On the map, the default view frames the origins; the button shows all the places, even the furthest
d3.select('#everything').on('click', () => { defaultView(); if (mapMode) frameAll(); });

// Zoom of the chart: animated only if the chart is visible; the target is kept to end cleanly if the view changes
let zoomTarget = null;
function zoomTo(t, duration) {
  zoomTarget = t;
  if (viewMode === 'chart' && duration) svg.transition().duration(duration).call(zoom.transform, t).on("end interrupt", () => { if (zoomTarget === t) zoomTarget = null; }); else { svg.interrupt(); svg.call(zoom.transform, t); zoomTarget = null; }
}
// kMax: zoom not to exceed. The bottom bar and, on a phone, the open profile are outside the frame
function frameTo(listEl, duration = 650, kMax = 4) {
  const pad = 70, xs = listEl.map(s => s.x), ys = listEl.map(s => s.y);
  const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad * 2.2, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
  const W = innerWidth - (document.body.classList.contains('sheet-open') && innerWidth > 760 ? 360 : 0);
  const H = innerHeight - HEIGHT() - LOW() - 66 - (innerWidth <= 760 && sheet.classList.contains('open') ? innerHeight * 0.5 : 0);
  const k = Math.min(kMax, W / (x1 - x0), H / (y1 - y0));
  const t = d3.zoomIdentity.translate(W / 2 - k * (x0 + x1) / 2, HEIGHT() + H / 2 - k * (y0 + y1) / 2).scale(k);
  zoomTo(t, duration);
}

// --- Family view (large tree -> small) ---
// focusTrade: focusSet holds the people of an occupation or of another figure (js/trades-view.js, js/stats-view.js)
let focusFam = null, focusSet = null, focusTrade = false;
// Highlights a branch on the chart (its stations, the allied families leading to it, its children) and dims the rest
function highlightBranch(f) {
  focusFam = f; focusTrade = false;
  const members = st.filter(s => s.f === f);
  const nearest = new Set(members.map(s => s.id));
  members.forEach(m => (function allies(id) { for (const x of parentsOf.get(id) || []) { const sx = S.get(x); if (!sx || nearest.has(x)) continue; if (LARGE.has(sx.f) && sx.f !== f) continue; nearest.add(x); allies(x); } })(m.id));
  const branch = [...nearest].map(id => S.get(id));
  members.forEach(s => (childrenOf.get(s.id) || []).forEach(e => S.has(e) && nearest.add(e)));
  focusSet = nearest; dim(nearest);
  return { members, branch };
}
// Highlights the ancestry of a person: their two branches, paternal and maternal, to the top of the chart,
// and their descendants on the chart (the path to the root). Brother or sister of an ancestor: the ancestry of their parents and that
// ancestor, with nothing below (these are not their descendants).
function highlightPerson(id) {
  if (id === PIVOT) { if (focusFam || focusSet) clearBranch(); return; }
  const host = S.has(id) ? id : FR.get(id)?.from || chartHost(id);
  const startId = S.has(id) ? [id] : (parentsOf.get(host) || []).filter(x => S.has(x));
  const nearest = new Set();
  (function climb(xs) { for (const x of xs) if (S.has(x) && !nearest.has(x)) { nearest.add(x); climb(parentsOf.get(x) || []); } })(startId);
  const goDown = xs => { for (const x of xs) for (const e of childrenOf.get(x) || []) if (S.has(e) && !nearest.has(e)) { nearest.add(e); goDown([e]); } };
  if (S.has(id)) goDown(startId); else nearest.add(host);
  // Partners of the siblings (stations added for them) and their children: they belong to the same close family
  // Living at the bottom: each couple of the person (their partner, even the root) and the children of that couple only
  const zone = x => x === root || desc.has(x);
  for (const x of startId) for (const u of D.unions) if (u.partners.includes(x) && u.partners.some(zone)) {
    u.partners.forEach(c => S.has(c) && nearest.add(c));
    const ks = (u.children || []).filter(e => S.has(e)); ks.forEach(e => nearest.add(e)); goDown(ks);
  }
  focusFam = branchOf(id); focusSet = nearest; focusTrade = false;
  dim(nearest);
}
function clearBranch() {
  focusFam = null; focusSet = null; focusTrade = false; dim(null);
}
// People of an occupation or of another figure, wherever they are in the tree (null: nobody). Couples: the tree lights up nobody; Lines will, if it is opened next
function highlightTrade(ids) {
  if (viewMode === 'couples') afterPanelC?.();
  if (ids) { focusFam = null; focusSet = ids; focusTrade = true; dim(ids); } else clearBranch();
  labels(d3.zoomTransform(svg.node()));
}
function frameTrade() { const xs = [...focusSet].map(id => S.get(id) || FR.get(id)).filter(Boolean); if (xs.length) frameTo(xs, 650, 1.4); }
// Branch of a person: that of their station on the chart (or of the ancestor whose sibling they are), otherwise their surname
const branchOf = id => (S.get(id) || FR.get(id))?.f || (chartHost(id) && S.get(chartHost(id)).f) || fam(P.get(id));
// "Family" sheet (a line of the chart): fixed header (name, ancestors, period, birthplaces), tabs Story · Ancestors ·
// Origins, other views at the foot. Ancestors: those of the line, then those of the allied families leading to it.
let branchF = null;
function openFamily(f) {
  setTimeout(() => labels(d3.zoomTransform(svg.node())), 700);
  const { members, branch } = highlightBranch(f);
  branchF = branch;
  const info = D.meta.families?.[f], c = color(f), title = cap(f);
  const allies = branch.filter(s => s.f !== f), ys = members.map(s => year.get(s.id)).filter(Boolean);
  const a0 = d3.min(ys), a1 = d3.max(ys), per = a0 ? md(a0 === a1 ? a0 : `${a0}–${a1}`) : '';
  const nGen = new Set(members.map(s => gen.get(s.id))).size;
  // Birthplaces: the places where most ancestors of the line were born (three at most)
  const birthplaces = d3.groups(members.map(s => birthPlace(s.id)).filter(Boolean), l => l).sort((x, y) => y[1].length - x[1].length).slice(0, 3);
  const placeLink = l => geo(l) ? `<a class="link-place" href="#" data-place="${l}" title="${tr('See {0} on the map', esc(D.places[l].name))}">${esc(D.places[l].name)}</a>` : esc(D.places[l].name);
  const country1 = d3.groups(members.map(s => birthPlace(s.id)).filter(l => l && D.places[l].country), l => countriesOf(l)).sort((x, y) => y[1].length - x[1].length)[0]?.[0];
  const rel = `<div class="f-rel"><i aria-hidden="true" style="background:${c}"></i><span>${tr('Family')}</span>${country1 ? `<span class="f-where">${badge(country1)}${esc(countryName(country1))}</span>` : ''}</div>`;
  const landmarks = `<div class="f-landmarks"><div class="f-rep2">${landmark1(tr('Ancestors'), md(members.length), allies.length ? tr('+ {0} through related families', allies.length) : tr('on the line'))}${landmark1(tr('Period'), per, per ? trN(nGen, '{0} generation', '{0} generations', nGen) : '')}</div>
    ${birthplaces.length ? `<div class="f-occupations"><small>${birthplaces.length > 1 ? tr('Birthplaces') : tr('Birthplace')}</small><p class="f-spaced">${birthplaces.map(([l, xs]) => `<span>${placeLink(l)} <span class="date">${xs.length}</span></span>`).join(' ')}</p></div>` : ''}</div>`;
  // One line per ancestor: year of birth on the left, name, dates and place of birth
  const lineA = s => { const p = s.p, ln = birthPlace(s.id);
    return `<li class="fact"><span class="f-yr">${yearOrDash(p)}</span><div><p class="f-t"><a href="#" data-id="${s.id}">${esc(name(p))}</a></p><span class="f-d">${lifeOrLiving(p, ln)}</span></div></li>`; };
  const byYear = (x, y) => (year.get(x.id) ?? 1e5) - (year.get(y.id) ?? 1e5);
  const pAnc = `<section><h3 style="color:${c}">${tr('On the {0} line', esc(title))}</h3><ol class="facts">${[...members].sort(byYear).map(lineA).join('')}</ol></section>
    ${d3.groups(allies, s => s.f).sort((x, y) => y[1].length - x[1].length).map(([fa, xs]) => `<section><h3 style="color:${color(fa)}">${tr('Through {0}', esc(cap(fa)))}</h3><ol class="facts">${xs.sort(byYear).map(lineA).join('')}</ol></section>`).join('')}`;
  const pHist = info?.description ? `<div class="storyBox"><p>${esc(info.description)}</p></div>` : '';
  const pOrig = origins(branch.map(s => s.id), 'sheet');
  const nb = { story: !!pHist, ancestors: branch.length, origins: pOrig ? (ORIG.sheet || []).length : 0 };
  const og = tabList('family', { story: tr('Story#tab'), ancestors: tr('Ancestors'), origins: tr('Origins') }, nb);
  const headEl = `<div class="ident-profile" style="--k:${c}">${rel}
    <div class="f-roomy"><div class="f-name"><h2 style="color:${c}">${esc(title)}</h2></div>${landmarks}</div>
    <div class="f-tight" aria-hidden="true"><b>${esc(title)}</b>${per}</div>
    ${og.tabs}</div>`;
  // Foot: the branch on the chart (framed) or on the map (its network); the Couples view has no families
  const foot = () => `<nav class="views2" aria-label="${tr('See this family in another view')}"><span>${tr('See in')}</span>${['chart', 'map'].map(v =>
    `<button type="button" data-family-view="${v}" title="${v === viewMode ? tr('Fit the family in the {0} view', VIEW_NAMES[v]) : tr('See the family in the {0} view', VIEW_NAMES[v])}">${viewIcon(v)}${v === viewMode ? tr('Fit to view') : VIEW_NAMES[v]}</button>`).join('')}${writeHtml('f', f, tr('{0} family', title), tr('the {0} family', title))}</nav>`;
  openSheet(`${og.pan('story', pHist)}${og.pan('ancestors', pAnc)}${og.pan('origins', pOrig)}`, { headEl, foot, kindOf: 'family' });
  sheet.querySelectorAll('a[data-id]').forEach(a => a.onclick = (e) => { e.preventDefault(); openPerson(a.dataset.id); });
  sheetId = null; currentSel = { t: 'f', id: f }; noteDown();
  if (viewMode === 'chart') frameTo(branch);
  renderMap();
}
// Foot of the Family profile: change view while keeping the branch highlighted, or reframe the current view on it
function viewFamilyOf(v) {
  const reframe = () => { if (!branchF) return;
    if (v === 'chart') frameTo(branchF);
    else { const pts = branchF.map(s => birthPlace(s.id)).filter(geo).map(LL); if (pts.length) map.flyToBounds(pts, { ...marginPx(), duration: 0.8, maxZoom: 9 }); } };
  if (v === viewMode) return reframe();
  switchTo(v); setTimeout(reframe, 450);
}
function closeFamily() {
  clearBranch();
  renderMap();
}

// --- Person sheet ---
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(m => tr(m));
function date(e) {
  if (!e?.date) return '';
  const m = e.date.match(/^([~<>]?)(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/); if (!m) return md(esc(e.date));
  const pre = { '~': `${tr('around')} `, '<': `${tr('before')} `, '>': `${tr('after')} ` }[m[1]] || '';
  return md(pre + dateInWords(+m[4], m[3] && MONTHS[+m[3] - 1], m[2]));
}
// next: mark ("no record cited") on the line of the date, before the region/country line
const evt = (e, next = '') => { const t = [date(e), PLACE(e?.place)].filter(Boolean).join(', '); return t ? t + next + whereHtml(e?.place) : t; };
function chip(id) { const p = P.get(id), a = p && birthText(p); return p ? `<button class="chip" data-id="${id}">${glyph(p.sex, color(fam(p)), 12)}${esc(name(p))}${a ? ` <span class="date">${a}</span>` : ''}</button>` : ''; }
let sheetId = null;
// --- Browser history: each action (profile, family, marriage, place, view, closing) is a step;
//     Back and Forward (browser or mouse buttons) return to it. The address keeps the step (#view/type/id).
//     In the Couples view, the step also remembers the centre of the tree (c) and the unfolded branches (o; d: all): recentring is a step.
// selBefore: the last selection closed, to recentre the chart on it
let selBefore = null, currentSel = null, restoring = false, waitingNote = null, noteReplaces = false;
// English addresses; the French ones from before 1.3.0 (#plan/personne/…, #carte) are still understood
const SEL_TYPES = { p: 'person', f: 'family', u: 'marriage', l: 'place', o: 'occupation', x: 'stats' }, SEL_CODE = { ...Object.fromEntries(Object.entries(SEL_TYPES).map(([k, v]) => [v, k])), personne: 'p', famille: 'f', mariage: 'u', lieu: 'l' };
const VIEW_OF = { chart: 'chart', couples: 'couples', map: 'map', plan: 'chart', carte: 'map' };
const isFigure = s => s?.t === 'o' || s?.t === 'x';
const currentState = () => ({ v: viewMode, s: currentSel, ...(viewMode === 'couples' ? stateC() : {}) });
const address = e => '#' + [e.v, ...(e.s ? [SEL_TYPES[e.s.t], encodeURIComponent(e.s.id)] : [])].join('/');
function readAddress(h) {
  const [view, t, id] = h.replace(/^#/, '').split('/'); if (!Object.hasOwn(VIEW_OF, view)) return null;
  const v = VIEW_OF[view], s = Object.hasOwn(SEL_CODE, t) && id ? { t: SEL_CODE[t], id: decodeURIComponent(id) } : null;
  return { v, s };
}
// Several changes made by one action are only one step: noted once the action is over.
// swapIn: the action completes the current step instead of adding one (double-click, unfolded branch)
function noteDown(swapIn = false) {
  refreshInfo();
  if (restoring) return;
  if (swapIn) noteReplaces = true;
  if (waitingNote) return;
  waitingNote = setTimeout(() => { waitingNote = null; const repl = noteReplaces; noteReplaces = false;
    // b: the selection of the step before, for the arrow of js/stats-view.js
    const e = currentState(), { b, ...now } = history.state || {}; if (JSON.stringify(e) === JSON.stringify(now)) return;
    history[repl ? 'replaceState' : 'pushState']({ ...e, b: repl ? b : now.s }, '', address(e)); }, 0);
}
function restoreView(e) {
  restoring = true; clearTimeout(waitingNote); waitingNote = null; noteReplaces = false; clearTimeout(deselectOthers);
  try {
    const s = e.s, exists = s && (s.t === 'p' ? P.has(s.id) : s.t === 'u' ? UNIONS.has(s.id) : s.t === 'l' ? !!D.places[s.id] : s.t === 'o' ? TRADES.exists(s.id) : s.t === 'x' ? true : st.some(x => x.f === s.id));
    // Step of the Couples view: the tree takes back the centre it had (an address alone does not say it: default centre)
    const tree = e.v === 'couples' && P.has(e.c);
    if (!exists) { closeSheet(); closeFamily(); if (e.v !== viewMode) switchTo(e.v); if (tree) restoreViewC(e); else defaultView(); }
    else {
      closeSheet(); if (s.t !== 'p') clearBranch();
      if (e.v !== viewMode) switchTo(e.v);
      if (tree) restoreViewC(e);
      if (s.t === 'p') { if (tree) openPerson(s.id, false); else if (viewMode === 'couples') openC(s.id); else openPerson(s.id); }
      else if (s.t === 'f') openFamily(s.id);
      else if (s.t === 'u') openUnion(s.id);
      else if (s.t === 'o') TRADES.open(s.id, true);
      else if (s.t === 'x') STATS.open(s.id);
      else openPlace(s.id);
    }
  } finally { restoring = false; refreshInfo(); }
}
addEventListener('popstate', ev => { const e = VIEW_OF[ev.state?.v] === ev.state?.v && ev.state ? ev.state : readAddress(location.hash); if (e) restoreView(e); });
// --- Person profile: fixed header (who, markers, tabs), scrolling content, views at the foot ---
// Sosa number of the ancestors of the root: 1 = the root, father of n = 2n, mother = 2n + 1
const SOSA = new Map();
{ const file = [[root, 1]];
  while (file.length) { const [x, n] = file.shift(); if (SOSA.has(x)) continue; SOSA.set(x, n);
    const ps = parentsOf.get(x) || [], father = ps.find(y => P.get(y)?.sex === 'M'), mother = ps.find(y => P.get(y)?.sex === 'F');
    ps.forEach((y, i) => file.push([y, y === father ? 2 * n : y === mother ? 2 * n + 1 : 2 * n + i])); } }
// Age at death: given by the record, otherwise computed (exact with two full dates, otherwise "about")
function ageAtDeath(p, bornAt) {
  if (p.death?.age) return /\d$/.test(String(p.death.age)) ? tr('{0} years', p.death.age) : String(p.death.age);
  const j = e => (e?.date || '').match(/^(\d{4})-(\d{2})-(\d{2})/), a = j(bornAt), b = j(p.death);
  if (a && b) return tr('{0} years', b[1] - a[1] - (+b[2] < +a[2] || (+b[2] === +a[2] && +b[3] < +a[3]) ? 1 : 0));
  const x = readDate(bornAt), y = readDate(p.death);
  return x && y && !x.q && !y.q ? tr('aged about {0}', y.y - x.y) : '';
}
// Shape of a person, like their Couples tiles: F round, M square, X rounded square (unknown sex)
const shapeC = p => p.sex === 'F' ? 'F' : p.sex === 'M' ? 'M' : 'X';
const listEl = v => Array.isArray(v) ? v.join(tr('; ')) : v == null ? '' : String(v);
// Icons of the views: paths from the Lucide library (ISC licence), 24 grid, stroke 2: route (Chart, lines
// linking stations), users (Couples), map (Map); network (the tree) for "Centre the tree on…"; mail (write)
const VIEW_ICONS = {
  write: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  chart: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  couples: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  map: '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
  tree: '<rect x="16" y="16" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="9" y="2" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3"/><path d="M12 12V8"/>',
};
const viewIcon = (v, t = 16) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${VIEW_ICONS[v]}</svg>`;
// The two views other than the open one; a view with nothing to show stays greyed, with the reason
// Envelope at the end of "See in": a message filled in for the administrator (meta.contact), about the open profile.
// The visitor is named only if they said who they are (living person chosen on the home page).
wireContact(recipient(D));
// on: the same thing in the sentence of the menu ("Do you know more about Lucien?")
function writeHtml(t, id, subject, on = subject) {
  const l = contactLink(D.meta.contact, { tree: D.meta.title, subject, id, address: new URL(address({ v: viewMode, s: { t, id } }), location.href).href, from: informal ? name(P.get(anchor)) : '' });
  const title = tr('Write about {0}: a memory, a correction, a photo', subject);
  return l ? `<a class="write" href="${esc(l)}" data-on="${esc(on)}" title="${esc(title)}" aria-label="${esc(title)}">${viewIcon('write', 18)}</a>` : '';
}
function otherViews(available = {}, write = '') {
  return `<nav class="views2" aria-label="${tr('See this person in another view')}"><span>${tr('See in')}</span>${Object.keys(VIEW_NAMES).filter(v => v !== viewMode).map(v =>
    `<button type="button" data-view="${v}"${available[v] ? ` disabled title="${esc(available[v])}"` : ` title="${tr('Open the {0} view on this person', VIEW_NAMES[v])}"`}>${viewIcon(v)}${VIEW_NAMES[v]}</button>`).join('')}${write}</nav>`;
}
// Tabs of a profile (person, marriage, place): the one chosen by hand is kept from one profile to the next of the same kind
// as long as it has content; otherwise the first one that has some. → { tabs, pan(k, html) }
const TAB_PREFIX = {};
function tabList(kindOf, defs, nb) {
  const open = TAB_PREFIX[kindOf] && nb[TAB_PREFIX[kindOf]] ? TAB_PREFIX[kindOf] : Object.keys(defs).find(k => nb[k]) || Object.keys(defs)[0];
  const tabs = `<div class="tabList" role="tablist" aria-label="${tr('Profile contents')}">${Object.entries(defs).map(([k, t]) => `<button type="button" role="tab" id="tab-${k}" data-tab="${k}" aria-controls="pan-${k}" aria-selected="${k === open}" tabindex="${k === open ? 0 : -1}"${nb[k] ? '' : ' disabled'}>${t}${nb[k] && nb[k] !== true ? `<span class="n">${nb[k]}</span>` : ''}</button>`).join('')}</div>`;
  return { tabs, pan: (k, html) => `<section class="panel" id="pan-${k}" role="tabpanel" aria-labelledby="tab-${k}"${k === open ? '' : ' hidden'}>${html}</section>` };
}
// Marker of the header (birth, death, date, place, people…); without a value: "unknown"
const landmark1 = (title, val, subText, cls = '') => `<div class="f-rep"><small>${title}</small><b class="${val ? cls : 'unknown'}">${val || tr('unknown#f')}</b>${subText ? `<span>${subText}</span>` : ''}</div>`;
// Foldable boxes: real doubts ("?"), then facts taken from an online tree (plain, without "?")
const flagHtml = (xs, cls, title) => xs.length ? `<details class="doubts${cls}"><summary data-show="${tr('Show')}" data-hide="${tr('Collapse')}">${title}</summary><ul>${xs.map(d => `<li>${d.what ? `<i>${esc(d.what)}</i>${tr(': ')}` : ''}${esc(d.text)}</li>`).join('')}</ul></details>` : '';
const doubtsHtml = ds => { const q = ds.filter(d => d.level === 'doubt'), a = ds.filter(d => d.level === 'tree');
  return flagHtml(q, '', `<span class="doubt">?</span> ${q.length > 1 ? tr('{0} points to be checked', q.length) : tr('1 point to be checked')}`)
    + flagHtml(a, ' tree', tr('From an online tree, record not read')); };
// Mark of a dated fact without a record: taken from an online tree, or without a precise source
const markHtml = e => !e.date || e.record ? '' : readNote(e.note)?.level === 'tree'
  ? `<span class="mark" title="${tr('Date taken from an online tree; the record has not been read')}">${tr('online tree')}</span>`
  : `<span class="mark" title="${tr('No record is cited for this fact in the data')}">${tr('no record cited')}</span>`;
// Caption of a photo, then its date and source
const photoTexts = p => f => ({ title: f.caption || tr('Photo of {0}', name(p)), subText: [f.date ? asText(date(f)) : '', f.source || ''].filter(Boolean).join(', ') });
const asText = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent; };
// Photos of a couple, under their marriage: in the profile of each (Family tab) and in that of the marriage
const partnersOf = u => u.partners.map(x => P.get(x)).filter(Boolean);
const unionPhotoTexts = u => f => ({ title: f.caption || tr('Photo of {0}', partnersOf(u).map(name).join(AND)), subText: [f.date ? asText(date(f)) : '', f.source || ''].filter(Boolean).join(', ') });
const unionGallery = u => { const l = unionPhotos(u, partnersOf(u));
  return l.length ? `<div class="gallery">${l.map((f, i) => `<button type="button" data-photo-u="${u.id}" data-n="${i}" title="${tr('Enlarge the photo')}"><img src="${f.file}" alt="" loading="lazy"><span>${esc(unionPhotoTexts(u)(f).title)}</span></button>`).join('')}</div>` : ''; };
const wireUnionPhotos = () => sheet.querySelectorAll('[data-photo-u]').forEach(b => b.onclick = () => { const u = UNIONS.get(b.dataset.photoU); openViewer(unionPhotos(u, partnersOf(u)), +b.dataset.n, unionPhotoTexts(u)); });
function personProfile(p, evs, c) {
  const id = p.id, livingOne = isHidden(p), A = YEARS.get(id), ds = flagged(p);
  const parents = (parentsOf.get(id) || []).map(x => P.get(x)).filter(Boolean);
  const unions = D.unions.filter(u => u.partners.includes(id)), fr = siblingsOf.get(id) || [];
  const personLink = x => `<a href="#" data-id="${x.id}">${esc(name(x))}</a>`;
  // Header: kinship with the chosen person, name, filiation, markers (birth, death, occupations)
  const r = id === anchor && informal ? { phrase: tr('This is you') } : KINSHIP.link(anchor, id, { you: informal });
  const so = SOSA.get(id), rn = KINSHIP.firstName(root);
  // Top line: who they are to the root, level with the cross; round badge (woman), square (man) or
  // rounded square (unknown), like the tiles of the Couples view. The ancestor number follows the name, below it if room is short.
  const rel = `<div class="f-rel"><i class="${shapeC(p)}" aria-hidden="true"></i><span>${esc(r?.phrase || tr('{0} line', cap(fam(p))))}</span></div>`;
  const sosa = so && so > 1 ? `<span class="f-sosa" role="note" aria-label="${tr('Ancestor no. {0}', so)}" title="${tr('Ancestor no. {0}. Ahnentafel number: {1} is no. 1; the father of no. n is 2n, the mother 2n + 1.', so, esc(rn))}"><span class="long">${tr('Ancestor')} </span><span class="short">${tr('Anc.')} </span>${tr('no. ')}<b>${so}</b></span>` : '';
  const others = !livingOne && p.middleNames ? ` <span class="others">${esc(p.middleNames)}</span>` : '';
  const alias = [p.marriedName ? tr('Name used: {0}', esc(p.marriedName)) : '', p.nickname ? `${agree(p, tr('Known as#m'), tr('Known as#f'), tr('Known as#m'))} ${tr('“{0}”', esc(p.nickname))}` : ''].filter(Boolean).join(SEP);
  const bornAt = evt(p.birth) ? p.birth : evt(p.baptism) ? p.baptism : null;
  const rep = landmark1;
  const markerBirth = bornAt ? rep(bornAt === p.baptism ? tr('Baptism') : tr('Birth'), md(yearQ(bornAt)), esc(PLACE(bornAt.place)))
    : A?.level === 'estimated' ? rep(tr('Birth'), md('≈' + A.year), tr('estimated from: {0}', esc(A.reason)), 'estimated') : rep(tr('Birth'), '', '');
  const finE = evt(p.death) ? p.death : evt(p.burial) ? p.burial : null;
  const markerDeath = rep(finE === p.burial ? tr('Burial') : tr('Death#short'), md(yearQ(finE)), [esc(PLACE(finE?.place)), ageAtDeath(p, bornAt)].filter(Boolean).join(', '));
  const ms = TRADES.stages(p);
  const occupationsBlock = ms.length ? `<div class="f-occupations"><small>${ms.length > 1 ? tr('Occupations') : tr('Occupation')}</small><p>${ms.map((m, i) => `<span>${i ? ` <span class="fl" aria-hidden="true">→</span> <span class="player">${tr('then')} </span>` : ''}${m.html}${m.yr ? `\u00a0${md(esc(m.yr))}` : ''}</span>`).join('')}</p></div>` : '';
  const landmarks = livingOne ? `<p class="f-living">${tr('Living person: out of respect for privacy, neither date nor place is published.')}</p>`
    : p.living && !bornAt && !ms.length ? `<p class="f-living">${tr('Living person. Date and place of birth to be added.')}</p>`
    : `<div class="f-landmarks"><div class="f-rep2">${markerBirth}${p.living ? '' : markerDeath}</div>${occupationsBlock}</div>`;
  // Facts, in order of time; those with a place on the map carry the number of their stage in the journey
  const facts = [];
  const fact = (type, title, e, lines = [], union) => { if (!e || !(e.date || e.place || e.note || e.record)) return;
    const l = e.place && D.places[e.place], lg = lines.filter(([, v]) => v);
    if (e.note) lg.push(['', e.note]);
    facts.push({ type, union, e, yr: yearQ(e), place: e.place, title, html: `${l ? (geo(e.place) ? `, <a href="#" data-place="${e.place}" title="${tr('See {0} on the map, within the journey', esc(l.name))}">${esc(l.name)}</a>` : `, ${esc(l.name)}`) : e.place ? `, ${esc(PLACE(e.place))}` : ''}${p.living ? '' : markHtml(e)}`,
      subText: `${(e.date || '').length > 5 ? `<span class="f-d">${date(e)}</span>` : ''}${whereHtml(e.place, true)}`,
      lines: lg.map(([k, v]) => `<p class="f-line">${k ? `<span>${k}${tr(': ')}</span>` : ''}${esc(v)}</p>`).join('') + sourceHtml(e.record) }); };
  if (!livingOne) {
    fact('birth', tr('Birth'), p.birth, [[tr('Informant'), listEl(p.birth?.informant)], [tr('Witnesses'), listEl(p.birth?.witnesses)]]);
    fact('baptism', tr('Baptism'), p.baptism, [[tr('Godfather'), listEl(p.baptism?.godfather)], [tr('Godmother'), listEl(p.baptism?.godmother)], [tr('Officiant'), listEl(p.baptism?.officiant)]]);
    for (const u of unions) { const cj = u.partners.filter(x => x !== id).map(x => P.get(x)).filter(Boolean);
      if (cj.some(isHidden)) continue;
      fact('marriage', `${tr('Marriage')}${cj.length ? ` ${tr('with')} ` + cj.map(personLink).join(AND) : ''}`, u.marriage, [[tr('Witnesses'), listEl(u.marriage?.witnesses)], [tr('Officiant'), listEl(u.marriage?.officiant)]], u.id);
      fact('divorce', tr('Divorce'), u.divorce); }
    for (const e of p.events || []) fact(e.type || 'other', TYPES[e.type] || tr('Event'), e);
    fact('death', tr('Death'), p.death, [[tr('Age'), p.death?.age ? String(p.death.age) : ''], [tr('Cause'), listEl(p.death?.cause)], [tr('Informant'), listEl(p.death?.informant)]]);
    fact('burial', tr('Burial'), p.burial);
  }
  const rank = { birth: 0, baptism: 1, death: 8, burial: 9 };
  facts.forEach((x, i) => { x.i = i; x.y = readDate(x.e)?.y ?? (rank[x.type] < 5 ? -1 : 1e5); });
  facts.sort((a, b) => a.y - b.y || (rank[a.type] ?? 5) - (rank[b.type] ?? 5) || a.i - b.i);
  evs.forEach((e, i) => { const x = facts.find(x => !x.num && x.type === e.type && x.place === e.place && (e.union ? x.union === e.union : true)); if (x) x.num = i + 1; });
  const details = livingOne ? [] : Object.entries(p.details || {});
  const pFacts = (facts.length ? `<ol class="facts" style="--k:${c}">${facts.map(x => `<li class="fact"><div class="f-col"><span class="f-yr${/^[~<>]/.test(x.e.date || '') ? ' estimated' : ''}">${x.yr ? md(x.yr) : '—'}</span>${x.num ? chipBtn(x.num, x.type) : ''}</div><div><p class="f-t"><b>${x.title}</b>${x.html}</p>${x.subText}${x.lines}</div></li>`).join('')}</ol>` : '')
    + (details.length ? `<h3>${tr('Description and details')}</h3><dl class="f-details">${details.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(listEl(v))}</dd>`).join('')}</dl>` : '');
  // Photos: the first one in the header, the others as a gallery in Story
  const photos = photosOf(p), alt = f => esc(photoTexts(p)(f).title);
  const portrait = photos.length ? `<button type="button" class="f-portrait" data-photo="0" title="${tr('Enlarge the photo')}"><img src="${photos[0].file}" alt="${alt(photos[0])}"></button>` : '';
  const gallery = photos.length > 1 ? `<section class="f-photos"><h3>${photos.length > 2 ? tr('Other photos') : tr('Other photo')}</h3><div class="gallery">${photos.slice(1).map((f, i) => `<button type="button" data-photo="${i + 1}" title="${tr('Enlarge the photo')}"><img src="${f.file}" alt="" loading="lazy"><span>${alt(f)}</span></button>`).join('')}</div></section>` : '';
  // Story: stories, photos, then research notes
  const storyList = livingOne ? [] : p.stories || [], notes = livingOne ? '' : p.notes || '';
  const pStory = storyList.map(a => { const u = safeUrl(a.url);
    return `<article class="storyBox"><h3>${esc(a.title || tr('Story'))}</h3>${a.date ? `<small>${date({ date: String(a.date) })}</small>` : ''}<p>${esc(a.text || '')}</p>${a.source ? `<p class="storyBox-src">${tr('Source: {0}#from', esc(a.source))}${u ? `, <a href="${u}" target="_blank" rel="noopener">${tr('view')}</a>` : ''}</p>` : ''}</article>`; }).join('')
    + gallery
    + (notes ? `<section class="f-notes"><h3>${tr('Research notes')}</h3><p class="notes-own">${esc(notes)}</p></section>` : '');
  // Family: path of kinship, unions and children, brothers and sisters
  const pUnions = unions.map(u => { const cj = u.partners.filter(x => x !== id).map(x => P.get(x)).filter(Boolean), privateOpts = livingOne || cj.some(isHidden);
    const mm = u.marriage && !privateOpts ? [date(u.marriage), esc(PLACE(u.marriage.place))].filter(Boolean).join(', ') : '';
    const enf = u.children || [];
    return `<section class="f-union"><h3>${cj.length ? esc(upperFirst(unionRole(u, cj[0].sex))) : tr('Union')}</h3>${cj.map(x => `<button type="button" class="map-p" data-id="${x.id}">${glyph(x.sex, color(fam(x)), 14)}<span><b>${esc(name(x))}</b><small>${lifeOrLiving(x)}</small></span></button>`).join('')}
      <p class="f-line"><button type="button" class="link-union" data-union="${u.id}">${u.marriage || u.divorce || !(u.unmarried || u.separation) ? tr('Marriage') : tr('Union')}${mm ? ' ' + mm : ''}</button></p>
      ${unionGallery(u)}
      ${!privateOpts && u.divorce ? `<p class="f-line"><span>${tr('Divorce:')} </span>${[date(u.divorce), esc(PLACE(u.divorce.place)), esc(u.divorce.note || '')].filter(Boolean).join(', ')}</p>` : ''}
      ${!privateOpts && u.separation ? `<p class="f-line"><span>${tr('Separation:')} </span>${esc(u.separation.note || tr('yes'))}</p>` : ''}
      ${!privateOpts && u.note ? `<p class="f-line">${esc(u.note)}</p>` : ''}
      ${enf.length ? `<small class="role">${trN(enf.length, '{0} child', '{0} children', enf.length)}</small><div class="chips">${enf.map(chip).join('')}</div>` : ''}</section>`; }).join('');
  const pSiblings = fr.length ? `<section><h3 class="h3-act"><span>${siblingsLabel(fr)}</span>${S.has(id) && hiddenOnes(id).length ? `<button class="link-union" id="b-sibs">${unfoldedIds.has(id) ? tr('collapse in Lines') : tr('expand in Lines')}</button>` : ''}</h3><div class="chips">${fr.map(chip).join('')}</div></section>` : '';
  const path = id === anchor && informal ? '' : kinshipHtml(id);
  const pFamily = (path ? `<section><h3>${informal ? tr('Your relationship') : tr('Relationship')}</h3>${path}</section>` : '') + pUnions + pSiblings;
  // Sources: records of each fact, documents, sources of the stories (without duplicates)
  const seen = new Set(), sourceList = [];
  const addition = (forId, a) => { if (!a?.source && !a?.url) return; const k = (a.source || '') + (a.url || '') + (a.reference || '') + (a.image || ''); if (seen.has(k)) return; seen.add(k); sourceList.push(`<li><b>${esc(forId)}</b>${sourceHtml(a).replace(/(<span class="fact-src">)[^<:]*:\s/, '$1')}</li>`); };
  if (!livingOne) {
    addition(tr('Birth'), p.birth?.record); addition(tr('Baptism'), p.baptism?.record);
    for (const u of unions) if (!u.partners.some(x => isHidden(P.get(x)))) { addition(tr('Marriage'), u.marriage?.record); addition(tr('Divorce'), u.divorce?.record); }
    for (const e of p.events || []) addition(`${TYPES[e.type] || tr('Event')}${yr(e) ? ' ' + yr(e) : ''}`, e.record);
    addition(tr('Death'), p.death?.record); addition(tr('Burial'), p.burial?.record);
    for (const s of p.sources || []) addition(tr('Document'), { source: s.title || s.url, url: s.url });
    for (const a of storyList) addition(tr('Story: {0}', a.title || tr('story')), { source: a.source, url: a.url });
  }
  const pSources = sourceList.length ? `<ul class="src-list">${sourceList.join('')}</ul>` : '';
  const nb = { story: storyList.length + (gallery ? 1 : 0) + (notes ? 1 : 0), facts: facts.length + (details.length ? 1 : 0), family: unions.length + (fr.length ? 1 : 0) + (path ? 1 : 0), sources: sourceList.length };
  const og = tabList('person', { story: tr('Story#tab'), facts: tr('Facts'), family: tr('Family'), sources: tr('Sources') }, nb);
  const headEl = `${rel}
    <div class="f-roomy"><div class="f-top">${portrait}<div class="f-name"><div class="f-title"><h2>${esc(p.firstName || '')}${others} ${p.surname ? esc(cap(p.surname)) : ''}</h2>${sosa}</div>${alias ? `<p class="f-alias">${alias}</p>` : ''}${parents.length ? `<div class="filiation">${tr('{0} of {1}', agree(p, tr('Son'), tr('Daughter'), tr('Child')), parents.map(personLink).join(AND))}</div>` : ''}</div></div>${landmarks}</div>
    <div class="f-tight" aria-hidden="true">${photos.length ? `<img src="${photos[0].file}" alt="" data-photo="0">` : ''}<b>${esc(p.firstName || '')} ${p.surname ? esc(cap(p.surname)) : ''}</b>${lifeOrLiving(p).replace(/^(?:living person|personne vivante|persona vivente|lebende Person)$/, '<span>$&</span>')}</div>
    ${CORR.treeLink(p)}${og.tabs}`;
  const pan = og.pan;
  const body = `${doubtsHtml(ds)}
    ${pan('story', pStory)}${pan('facts', pFacts)}${pan('family', pFamily)}${pan('sources', pSources)}`;
  return { headEl: `<div class="ident-profile" style="--k:${c}">${headEl}</div>`, body, nb };
}
// Phone: what the profile hides of the view at its default height, even while it is enlarged (nothing shows behind it then)
const sheetRoom = () => Math.min(sheet.offsetHeight, innerHeight * 0.5);
// Centres a point of the chart in the room left by the profile (right on a large screen, bottom on a phone)
function aim(x, y, k) {
  const large = innerWidth > 760, profile = sheet.classList.contains('open');
  const W = innerWidth - (large && profile ? 360 : 0), H = (!large && profile ? innerHeight - sheetRoom() : innerHeight) - LOW();
  zoomTo(d3.zoomIdentity.translate(W / 2 - k * x, HEIGHT() + (H - HEIGHT()) / 2 + (large ? 0 : 10) - k * y).scale(k), 550);
}
// Phone: always the same moderate zoom when selecting a person or a couple on the chart (or coming back to it
// from another view), to see at least four stations of the lineage where generations are not too far apart
const K_TEL = 0.6, zoomTel = () => innerWidth <= 760 ? K_TEL : 0;
// Couple: its stations framed as closely as possible on a large screen; on a phone, the same zoom as for a person, loosened
// only if the two stations are too far apart to fit above the profile
function aimCouple(ga) {
  const k = zoomTel(); if (!k) return frameTo(ga, 550);
  const [x0, x1] = d3.extent(ga, g => g.x), [y0, y1] = d3.extent(ga, g => g.y);
  aim((x0 + x1) / 2, (y0 + y1) / 2, Math.min(k, (innerWidth - 60) / (x1 - x0 || 1), (innerHeight * 0.5 - HEIGHT() - 110) / (y1 - y0 || 1)));
}
function openPerson(id, zoomBy = true) {
  const p = P.get(id); if (!p) return;
  if (isFigure(currentSel)) STATS.comesFrom(id, currentSel);
  sheetId = id; currentSel = { t: 'p', id }; noteDown();
  // On the chart, selecting a folded brother or sister unfolds their siblings to show them
  if (viewMode === 'chart' && zoomBy) { const h = chartHost(id); if (h && !unfoldedIds.has(h)) { unfoldedIds.add(h); computeSiblings(); } }
  setTimeout(() => document.body.classList.add('sel-own'), 0);
  if (S.has(id) || FR.has(id) || chartHost(id)) highlightPerson(id); else if (focusFam || focusSet) clearBranch();
  const c = color(fam(p)), livingOne = isHidden(p);
  const evs = eventsOf(id);
  const onChart = S.has(id) || FR.has(id) || !!chartHost(id);
  const available = { chart: onChart ? '' : tr('Not shown in Lines: this person is neither an ancestor nor an ancestor\'s brother or sister'), couples: '', map: evs.length ? '' : (livingOne ? tr('Living person: no place published') : tr('No known place')) };
  const f = personProfile(p, evs, c);
  openSheet(f.body, { headEl: f.headEl, foot: () => followHtml(id) + otherViews(available, writeHtml('p', id, name(p), KINSHIP.firstName(id))), kindOf: 'person' });
  sheet.querySelectorAll('a[data-id]').forEach(a => a.onclick = (e) => { e.preventDefault(); openPerson(a.dataset.id); });
  CORR.wire(sheet, p);
  STATS.wireProfile(id);
  wireUnionPhotos();
  sheet.querySelectorAll('[data-photo]').forEach(b => b.onclick = () => openViewer(photosOf(p), +b.dataset.photo, photoTexts(p)));
  const bf = document.getElementById('b-sibs'); if (bf) bf.onclick = () => { if (viewMode !== 'chart') switchTo('chart'); toggleSiblings(id); };
  const rp = sheet.querySelector('.breadcrumb .foldedView button'); if (rp) rp.onclick = () => { sheet.querySelectorAll('.breadcrumb [data-folded]').forEach(li => li.hidden = false); rp.parentNode.remove(); };
  // Couples view: the person is selected in the tree (lineage highlighted), or the tree is recentred on them
  if (viewMode === 'couples') selectionC(id);
  sheet.querySelectorAll('a[data-place]').forEach(a => a.onclick = (e) => { e.preventDefault(); const l = a.dataset.place; if (!mapMode) switchTo('map'); setTimeout(() => map.flyTo(LL(l), 11, { duration: .8 }), 380); });
  labels(d3.zoomTransform(svg.node()));
  const s = S.get(id) || FR.get(id);
  if (s && zoomBy) {
    // Chart hidden (Couples, Map): no transition, it would produce NaN on an SVG without a size
    aim(s.x, s.y, zoomTel() || Math.max(d3.zoomTransform(svg.node()).k, 1.6));
  }
  d3.selectAll('#chart .station .pt').attr('fill', d => d.id === PIVOT ? '#18212b' : d.id === id ? d.c : '#fff');
  if (zoomBy) renderMap();
}
const sheet = document.getElementById('sheet');
// o.headEl: fixed header; o.foot(): views, always in the fixed foot; o.kindOf: person, marriage, place
function openSheet(html, o = {}) {
  if (o.kindOf !== 'lineage') leaveLI();
  unionId = null; document.body.classList.remove('sel-own');
  sheet.classList.toggle('profile', !!o.headEl); sheet.classList.remove('tight', 'a-center');
  sheet.innerHTML = `<div class="handle"><div class="grip"></div><button class="close" aria-label="${tr('Close the profile')}" title="${tr('Close (Esc)')}"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button></div>${o.headEl ? `<div class="headEl">${o.headEl}</div>` : ''}<div class="body">${o.headEl ? `<div class="body-in">${html}</div>` : html}</div>${o.headEl && o.foot ? `<div class="foot">${o.foot()}</div>` : ''}`;
  profileFoot = o.headEl && o.foot ? o.foot : null;
  wireHandle();
  sheet.querySelectorAll('[data-union]').forEach(b => b.onclick = () => openUnion(b.dataset.union));
  sheet.querySelectorAll('.token[data-stage]').forEach(b => b.onclick = () => viewStage(+b.dataset.stage));
  sheet.querySelectorAll('a[data-place]').forEach(a => a.onclick = (e) => { e.preventDefault(); const l = a.dataset.place; if (!mapMode) switchTo('map'); setTimeout(() => map.flyTo(LL(l), 11, { duration: .8 }), 380); });
  sheet.classList.add('open'); sheet.setAttribute('aria-hidden', 'false'); document.body.classList.add('sheet-open');
  sheet.querySelector('.close').onclick = closeSheet;
  sheet.querySelectorAll('[data-id]').forEach(b => b.onclick = () => openPerson(b.dataset.id));
  wireOrigins(sheet);
  sheet.querySelector('.body').scrollTop = 0;
  if (o.headEl) wireProfile(o.kindOf);
  tour?.openProfile();
}
let profileFoot = null, profileObs = null, tour = null; // tour: js/tour.js, created at the end of the page
function wireViews() {
  sheet.querySelectorAll('.li-to').forEach(b => b.onclick = () => followLI(sheetId));
  // Phone: the enlarged profile goes back to its default height, to show the view asked for
  const shrinkPanel = () => sheet.classList.remove('big');
  sheet.querySelectorAll('.views2 [data-view]').forEach(b => b.onclick = () => { shrinkPanel(); see(b.dataset.view); });
  sheet.querySelectorAll('.views2 [data-family-view]').forEach(b => b.onclick = () => { shrinkPanel(); viewFamilyOf(b.dataset.familyView); });
  sheet.querySelectorAll('.views2 [data-see-place]').forEach(b => b.onclick = () => { shrinkPanel(); const l = b.dataset.seePlace;
    if (!mapMode) switchTo('map'); setTimeout(() => map.flyTo(LL(l), 11, { duration: .8 }), mapMode ? 0 : 380); });
}
// Person profile: tabs (click, arrows), header that tightens on scrolling or when it would take more than
// half of the profile (phone, sheet at half height), views always in the fixed foot.
// Ancestor number: in full on the name line if it fits, otherwise short ("Anc. no. 4"), otherwise in full below
function fitSosa() {
  const t = sheet.querySelector('.f-title'), s = t?.querySelector('.f-sosa'), h = t?.querySelector('h2'); if (!s || !h) return;
  const alone = () => s.offsetTop > h.offsetTop + h.offsetHeight / 2;
  s.classList.remove('short', 'below');
  if (!alone()) return;
  s.classList.add('short'); if (!alone()) return;
  s.classList.remove('short'); s.classList.add('below');
}
addEventListener('resize', () => sheet.classList.contains('open') && fitSosa());
function wireProfile(kindOf) {
  fitSosa();
  const body = sheet.querySelector('.body'), inside = sheet.querySelector('.body-in'), headEl = sheet.querySelector('.headEl');
  const tabs = [...sheet.querySelectorAll('[role="tab"]')];
  let scrollsBy = false, hAmple = 0;
  const refreshHeader = () => {
    if (!sheet.classList.contains('tight')) hAmple = headEl.offsetHeight;
    const before = sheet.classList.contains('tight');
    sheet.classList.toggle('tight', scrollsBy || hAmple > sheet.clientHeight * (sheet.querySelector('.f-portrait') ? 0.62 : 0.55)); // a portrait is entitled to a little more room
    if (before && !sheet.classList.contains('tight')) fitSosa(); // header visible again: measure again
  };
  const pick = (k, focus) => {
    const b = tabs.find(t => t.dataset.tab === k); if (!b || b.disabled) return;
    tabs.forEach(t => { const on = t === b; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
    sheet.querySelectorAll('.panel').forEach(pn => pn.hidden = pn.id !== 'pan-' + k);
    body.scrollTop = 0; scrollsBy = false; refreshHeader();
    if (focus) b.focus();
  };
  tabs.forEach(b => {
    b.onclick = () => { TAB_PREFIX[kindOf] = b.dataset.tab; pick(b.dataset.tab); };
    b.onkeydown = e => { if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return; e.preventDefault();
      const ok = tabs.filter(t => !t.disabled), i = ok.indexOf(b);
      const j = e.key === 'Home' ? 0 : e.key === 'End' ? ok.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + ok.length) % ok.length;
      TAB_PREFIX[kindOf] = ok[j].dataset.tab; pick(ok[j].dataset.tab, true); };
  });
  body.addEventListener('scroll', () => {
    const t = body.scrollTop, marginPx = body.scrollHeight - body.clientHeight;
    if (!scrollsBy && t > 64 && marginPx > 240) { scrollsBy = true; refreshHeader(); }
    else if (scrollsBy && t < 8) { scrollsBy = false; refreshHeader(); }
  }, { passive: true });
  wireViews();
  profileObs?.disconnect();
  profileObs = new ResizeObserver(refreshHeader);
  profileObs.observe(sheet); profileObs.observe(inside);
  refreshHeader();
}
// Phone: the sheet is pulled with the thumb. Up: enlarged profile; down: half profile, then closed.
// By its handle straight away, or from anywhere after a long press: a finger that moves at once still scrolls the text.
const isPhone = () => innerWidth <= 760;
const pull = { y0: null, topY0: 0, lastOne: [],
  start(y, t) { this.y0 = y; this.topY0 = sheet.getBoundingClientRect().height; this.lastOne = [[t, y]]; sheet.classList.add('draws', 'held'); },
  move(y, t) {
    if (this.y0 === null) return;
    const max = innerHeight - HEIGHT() - 8, topY = Math.min(max, this.topY0 - (y - this.y0));
    // Lower than the minimal height: the profile slides off the screen (one sees that it is about to close)
    const mini = innerHeight * 0.2;
    if (topY >= mini) { sheet.style.height = topY + 'px'; sheet.style.transform = 'none'; }
    else { sheet.style.height = mini + 'px'; sheet.style.transform = `translateY(${mini - topY}px)`; }
    this.lastOne.push([t, y]); if (this.lastOne.length > 5) this.lastOne.shift();
  },
  // Gesture interrupted by the phone: the profile goes back to where it was
  cancel() { this.y0 = null; sheet.classList.remove('draws', 'held'); sheet.style.height = ''; sheet.style.transform = ''; },
  end(y, t) {
    if (this.y0 === null) return;
    const dy = y - this.y0, topY = this.topY0 - dy, [t1, v1] = this.lastOne[0], lives = t > t1 ? (y - v1) / (t - t1) : 0; // px/ms, > 0 downwards
    this.cancel();
    if (Math.abs(dy) < 6) return;   // plain tap
    const big = sheet.classList.contains('big');
    if (lives > 0.6) { if (big) shrinkSheet(); else closeSheet(); return; }
    if (lives < -0.6) { sheet.classList.add('big'); return; }
    if (topY < innerHeight * 0.3) closeSheet();
    else if (topY > innerHeight * 0.7) sheet.classList.add('big');
    else if (big) shrinkSheet();
  } };
// Enlarged profile back to its default height: the view reappears above it, framed again in the room it has
function shrinkSheet() {
  sheet.classList.remove('big'); if (LI.active) return;
  if (viewMode === 'chart') recentreChart(); else if (viewMode === 'couples') refitC?.(); else if (sheetId) frameJourney(); else renderMap();
}
// Double tap on the profile, outside its buttons and links: enlarged to the top, or back to its default height
let lastTap = null;
function tapped(e, x, y) {
  const d = lastTap; lastTap = null;
  if (sheet.classList.contains('tracked') || e.target.closest('a, button, summary, label, input, textarea, select, [data-photo], [data-id]')) return;
  if (d && e.timeStamp - d.t < 350 && Math.hypot(x - d.x, y - d.y) < 40) { if (e.cancelable) e.preventDefault(); if (sheet.classList.contains('big')) shrinkSheet(); else sheet.classList.add('big'); } else lastTap = { t: e.timeStamp, x, y };
}
function wireHandle() {
  const h = sheet.querySelector('.handle');
  h.addEventListener('pointerdown', e => {
    if (!isPhone() || e.target.closest('button')) return;
    pull.start(e.clientY, e.timeStamp); h.setPointerCapture(e.pointerId);
  });
  h.addEventListener('pointermove', e => pull.move(e.clientY, e.timeStamp));
  h.addEventListener('pointerup', e => {
    const still = pull.y0 !== null && Math.abs(e.clientY - pull.y0) < 6; pull.end(e.clientY, e.timeStamp); if (still) tapped(e, e.clientX, e.clientY);
  }); h.addEventListener('pointercancel', () => pull.cancel());
}
// Long press. Shorter than that of the phones (400 to 500 ms), which would open a menu or select text first.
{
  // A thumb rolls a little as it presses: a slow drift is still a press, and the text must not take it for a scroll
  const HOLD_MS = 200, STILL_PX = 8, DRIFT_PX = 20, DRIFT_SPEED = .06; // px, px, px/ms
  let wait = 0, from = null, held = false, moved = false;
  const giveUp = () => { clearTimeout(wait); from = null; };
  sheet.addEventListener('touchstart', e => {
    giveUp(); if (held && e.touches.length > 1) return;
    if (held) pull.cancel(); held = moved = false;
    if (!isPhone() || e.touches.length > 1 || sheet.classList.contains('tracked') || document.documentElement.classList.contains('page-magnified') || e.target.closest('.handle, input, textarea, select')) return;
    const t = e.touches[0]; from = { x: t.clientX, y: t.clientY, lastY: t.clientY, at: e.timeStamp };
    wait = setTimeout(() => { held = true; pull.start(from.lastY, performance.now()); navigator.vibrate?.(12); }, HOLD_MS);
  }, { passive: true });
  // Not passive: once the sheet is held, the text must not scroll under the finger
  sheet.addEventListener('touchmove', e => {
    const t = e.touches[0];
    if (held) { if (e.cancelable) e.preventDefault(); moved ||= Math.abs(t.clientY - pull.y0) >= 6; pull.move(t.clientY, e.timeStamp); }
    else if (from) {
      from.lastY = t.clientY; const px = Math.hypot(t.clientX - from.x, t.clientY - from.y);
      if (px > Math.min(DRIFT_PX, STILL_PX + DRIFT_SPEED * (e.timeStamp - from.at))) giveUp(); else if (px > STILL_PX && e.cancelable) e.preventDefault();
    }
  }, { passive: false });
  sheet.addEventListener('touchend', e => {
    const t = e.changedTouches[0], tap = from && !moved; giveUp(); // a tap a little slow, already held, still counts in a double tap
    if (!held || e.touches.length) { if (tap) tapped(e, t.clientX, t.clientY); return; }
    held = false; if (moved && e.cancelable) e.preventDefault(); // pulled from a button or a link: it is not a click. Not pulled: a slow tap still is one
    pull.end(t.clientY, e.timeStamp); if (tap) tapped(e, t.clientX, t.clientY);
  });
  sheet.addEventListener('touchcancel', () => { giveUp(); if (held) { held = false; pull.cancel(); } });
  // The text is scrolling, even on its own momentum: the finger is there to stop it
  sheet.addEventListener('scroll', () => { if (!held) giveUp(); }, { capture: true, passive: true });
  for (const t of ['contextmenu', 'dragstart']) sheet.addEventListener(t, e => { if (held) e.preventDefault(); });
}
function closeSheet() { leaveLI(); if (viewMode === 'couples' && (sheetId || unionId || isFigure(currentSel))) afterPanelC?.(); if (currentSel && !'lox'.includes(currentSel.t)) selBefore = currentSel; currentSel = null; noteDown(); sheet.classList.remove('big'); sheetId = null; unionId = null; document.body.classList.remove('sel-own'); sheet.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true'); document.body.classList.remove('sheet-open'); d3.selectAll('#chart .station .pt').attr('fill', d => d.id === PIVOT ? '#18212b' : '#fff'); labels(d3.zoomTransform(svg.node()));
  // Closing means deselecting: no more highlighted branch, the header goes back to the overview, the map to the network
  clearTimeout(deselectOthers); if (focusFam || focusSet) clearBranch(); if (mapMode && map) renderMap();
  tour?.offer(); }
// Click in an empty area of the chart: like the Recentre button. Double-click: no more selection, the whole chart.
// The single click waits a little: otherwise the chart would move under the second one, which could land on a station.
let emptyClick = null;
svg.on('click', e => {
  const d = emptyClick; clearTimeout(deselectOthers);
  if (d && e.timeStamp - d.t < 450 && Math.hypot(e.clientX - d.x, e.clientY - d.y) <= 3 * CLICK_PX) { emptyClick = null; defaultView(); return; }
  emptyClick = { t: e.timeStamp, x: e.clientX, y: e.clientY };
  deselectOthers = setTimeout(() => { if (viewMode === 'chart') recentreChart(); }, 300);
});
// A click on what is already selected (person, marriage, family, place; profile open) deselects it,
// after a short delay that lets a double-click through (zoom, centring); the 2nd click of a double-click is ignored.
let deselectOthers = null;
function toggleSel(t, id, openIt, e, delay = 280) {
  const detail = e?.detail ?? e?.originalEvent?.detail ?? 1;
  if (currentSel?.t === t && currentSel.id === id && sheet.classList.contains('open')) {
    if (detail > 1) return; clearTimeout(deselectOthers); deselectOthers = setTimeout(closeSheet, delay); return; }
  clearTimeout(deselectOthers); openIt();
}
// A double-click is never a deselection
addEventListener('dblclick', () => clearTimeout(deselectOthers), true);

// --- Search ---
const q = document.getElementById('q'), res = document.getElementById('res'); let found = [], sel = 0;
// Dated facts of a person, for the search by year: birth and baptism, marriages, death, then the rest and the stories.
// "Before" and "after" are bounds, not dates; a hidden person and their unions have none (privacy).
const YEAR_FACTS = new Map();
function factsOf(p) {
  if (isHidden(p)) return []; if (YEAR_FACTS.has(p.id)) return YEAR_FACTS.get(p.id);
  const out = [], add = (rank, title, e, storyBox) => { const d = readDate(e); if (!d || d.q === '<' || d.q === '>') return;
    out.push({ year: d.y, rank, place: PLACE(e.place), txt: storyBox ? `${tr('“{0}”', esc(title))}, ${md(yearQ(e))}` : `${title} ${d.q ? '' : `${tr('in')} `}${md(yearQ(e))}` }); };
  add(0, agree(p, tr('born#m'), tr('born#f'), tr('born#x')), p.birth); add(1, tr('baptism'), p.baptism);
  for (const u of D.unions) if (u.partners.includes(p.id) && !u.partners.some(x => isHidden(P.get(x)))) { add(2, tr('marriage'), u.marriage); add(5, tr('divorce'), u.divorce); }
  add(3, agree(p, tr('died#m'), tr('died#f'), tr('died#x')), p.death); add(4, tr('burial'), p.burial);
  for (const e of p.events || []) add(6, min1(TYPES[e.type] || TYPES.other), e);
  for (const a of p.stories || []) add(7, a.title, a, true);
  YEAR_FACTS.set(p.id, out); return out;
}
function search() {
  const v = noAccent(q.value.trim()); if (!v) { res.hidden = true; return; }
  const places = Object.entries(D.places).map(([id, l]) => ({ id, name: l.name, nb: new Set((eventPlaces.get(id) || []).map(e => e.p.id)).size }));
  const placesOf = p => isHidden(p) ? [] : [{ name: PLACE(p.birth?.place) }, { name: PLACE(p.death?.place), dead: true }].filter(l => l.name);
  found = findAll(D.people, places, v, p => [p.firstName, isHidden(p) ? '' : p.middleNames, p.surname, p.nickname, fam(p)], placesOf, factsOf);
  // Occupations: after the people named like that ("Baker"), without going down the list
  const at = found.findIndex(x => !x.p || x.by || x.fact); found.splice(Math.min(3, at < 0 ? found.length : at), 0, ...TRADES.search(v).map(trade => ({ trade })));
  sel = 0; res.hidden = !found.length;
  res.innerHTML = found.map(({ p, place, by, fact, here, trade }, i) => {
    if (trade) return `<li class="${i ? '' : 'sel'}">${TRADES.icon(14)}<b>${esc(trade.name)}</b><small>${tr('Occupation')}${SEP}${trN(trade.n, '{0} person', '{0} people', trade.n)}</small></li>`;
    if (place) { const region = D.places[place.id].region || countryName(D.places[place.id].country) || '';
      return `<li class="${i ? '' : 'sel'}">${PLACE_ICON}<b>${esc(place.name)}</b><small>${region ? esc(region) + SEP : ''}${place.nb}${trN(place.nb, '&nbsp;person', '&nbsp;people')}</small></li>`; }
    const link = by ? tr('{0} in {1}', by.dead ? agree(p, tr('died#m'), tr('died#f'), tr('died#x')) : agree(p, tr('born#m'), tr('born#f'), tr('born#x')), esc(by.name)) : '';
    const info = fact ? fact.txt + (here ? ` ${tr('in {0}#place', esc(fact.place))}` : '') : [md(birthText(p)) || (p.living ? agree(p, tr('living#m'), tr('living#f'), tr('living#x')) : ''), link].filter(Boolean).join(SEP);
    return `<li class="${i ? '' : 'sel'}">${glyph(p.sex, color(fam(p)), 13)}<b>${name(p)}</b><small>${info}${S.has(p.id) ? '' : tr(', collapsed')}</small></li>`;
  }).join('');
}
const PLACE_ICON = `<svg class="ico-place" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-label="${tr('Place')}"><circle cx="8" cy="8" r="5.5"/></svg>`;
function pick(t) { res.hidden = true; q.value = ''; q.blur(); closeFamily(); if (t.trade) TRADES.open(t.trade.key); else if (t.place) openPlace(t.place.id); else openPerson(t.p.id); }
q.addEventListener('input', search);
q.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % Math.max(1, found.length); [...res.children].forEach((li, i) => li.classList.toggle('sel', i === sel)); }
  else if (e.key === 'Enter' && found[sel]) pick(found[sel]);
  else if (e.key === 'Escape') { res.hidden = true; q.blur(); }
});
// Narrow screen: the magnifier opens the field across the whole width of the bar
const magnifier = document.getElementById('magnifier');
if (magnifier) { magnifier.onclick = () => { document.body.classList.add('searches'); q.focus(); }; q.addEventListener('blur', () => { document.body.classList.remove('searches'); res.hidden = true; }); }
res.addEventListener('mousedown', e => { const li = e.target.closest('li'); if (li) { e.preventDefault(); pick(found[[...res.children].indexOf(li)]); } });
document.addEventListener('keydown', e => { if (e.key === '/' && document.activeElement !== q) { e.preventDefault(); document.body.classList.add('searches'); q.focus(); } if (e.key === 'Escape') closeSheet(); });

// --- Map (Leaflet): same selection as the chart, geographical view ---
const ICONS = {
  birth: '<path d="M8 2.2l1.7 3.6 3.9.5-2.9 2.7.8 3.9L8 11l-3.5 1.9.8-3.9-2.9-2.7 3.9-.5z"/>',
  baptism: '<path d="M8 2.2S4.2 6.8 4.2 9.8a3.8 3.8 0 0 0 7.6 0C11.8 6.8 8 2.2 8 2.2z"/>',
  marriage: '<circle cx="6" cy="9" r="3.6"/><circle cx="10" cy="9" r="3.6"/><path d="M6.6 3.4L8 2l1.4 1.4"/>',
  residence: '<path d="M2.5 7.8L8 3l5.5 4.8M4.2 6.6V13h7.6V6.6M6.8 13V9.8h2.4V13"/>',
  census: '<path d="M4 3.5h8a1 1 0 0 1 1 1v8.5H3V4.5a1 1 0 0 1 1-1zM5.5 7h5M5.5 10h3.5"/>',
  occupation: '<path d="M2.5 6h11v7h-11zM6 6V4.2h4V6M2.5 9h11"/>',
  military: '<path d="M8 2l5 1.8v4c0 3-2.3 5-5 6.2-2.7-1.2-5-3.2-5-6.2v-4z"/>',
  emigration: '<path d="M2.5 8h10M9 4.5L12.5 8 9 11.5"/>',
  death: '<path d="M8 2v12M4.6 5.6h6.8"/>',
  burial: '<path d="M4.2 13.5V7a3.8 3.8 0 0 1 7.6 0v6.5M2.5 13.5h11M8 6.3v3.4M6.5 7.8h3"/>',
  other: '<circle cx="8" cy="8" r="2.4"/>',
};
const ico = (type, t = 12) => `<svg class="ico" viewBox="0 0 16 16" width="${t}" height="${t}" aria-hidden="true">${ICONS[type] || ICONS.other}</svg>`;
// Badge of the Facts tab: a button that opens the map framed on the whole journey, with the stage highlighted
const chipBtn = (n, type) => `<button type="button" class="token" data-stage="${n}" title="${tr('Step {0} of the journey: {1}. See the whole journey on the map', n, TYPES[type] || type)}"><b>${n}</b>${ico(type)}</button>`;
const TYPES = { birth: tr('Birth'), baptism: tr('Baptism'), marriage: tr('Marriage'), death: tr('Death'), burial: tr('Burial'), residence: tr('Residence'), census: tr('Census'), emigration: tr('Emigration'), military: tr('Military service'), occupation: tr('Occupation'), other: tr('Event') };
const geo = l => l && D.places[l] && Number.isFinite(D.places[l].lat);
const LL = l => [D.places[l].lat, D.places[l].lon];
function eventsOf(id) {
  const p = P.get(id), out = [];
  if (!p || isHidden(p)) return out;               // privacy
  const add = (type, e, withRest, union) => { if (geo(e?.place)) out.push({ type, place: e.place, date: e.date, year: yr(e), withRest, union, note: union ? '' : e.note, record: union ? null : e.record }); };
  add('birth', p.birth); if (!geo(p.birth?.place)) add('baptism', p.baptism);
  for (const u of D.unions) if (u.partners.includes(id) && !u.partners.some(x => isHidden(P.get(x)))) add('marriage', u.marriage, u.partners.find(x => x !== id), u.id);
  for (const e of p.events || []) add(e.type || 'other', e);
  add('death', p.death); if (!geo(p.death?.place)) add('burial', p.burial);
  const order = { birth: 0, baptism: 1, death: 8, burial: 9 };
  return out.sort((a, b) => (a.year ?? (order[a.type] === 0 ? -1 : 9999)) - (b.year ?? (order[b.type] === 0 ? -1 : 9999)) || (order[a.type] ?? 5) - (order[b.type] ?? 5));
}
const eventPlaces = new Map();
for (const p of D.people) for (const e of eventsOf(p.id)) { if (!eventPlaces.has(e.place)) eventPlaces.set(e.place, []); eventPlaces.get(e.place).push({ ...e, p }); }
const birthPlace = id => { const p = P.get(id); if (!p || isHidden(p)) return null; const l = geo(p.birth?.place) ? p.birth.place : geo(p.baptism?.place) ? p.baptism.place : null; return l; };

let map = null, layer = null, mapMode = false;
// "Going up a lineage" journey in progress: direction 1 = from the oldest to the most recent; turn changes at each stop
const LI = { active: false, state: '', direction: 1, filter: '', path: [], ch: [], step: [], i: -1, playing: false, end: false, turn: 0 };
function initMap() {
  if (map) return;
  map = L.map('map', { zoomSnap: 0.25, zoomControl: innerWidth > 760 }).setView([46.5, 6], 5);
  setUpBackdrop(map);
  layer = L.layerGroup().addTo(map);
  map.createPane('names').style.zIndex = 650;
  map.on('zoomend moveend', refreshNamesSoon);
  map.on('click', () => { if (!LI.active) closeSheet(); });
  map.on('dragstart', () => pauseLI()); // the hand on the map: the chosen framing is kept
}
const marginPx = () => innerWidth > 760
  ? { paddingTopLeft: [50, 50], paddingBottomRight: [document.body.classList.contains('sheet-open') ? 400 : 50, 50] }
  : { paddingTopLeft: [30, 30], paddingBottomRight: [30, document.body.classList.contains('sheet-open') ? innerHeight * 0.55 : 90] };
function arc(a, b) {
  const [y1, x1] = a, [y2, x2] = b, cx = (x1 + x2) / 2 - (y2 - y1) * 0.2, cy = (y1 + y2) / 2 + (x2 - x1) * 0.2, pts = [];
  for (let i = 0; i <= 32; i++) { const t = i / 32; pts.push([(1 - t) ** 2 * y1 + 2 * (1 - t) * t * cy + t * t * y2, (1 - t) ** 2 * x1 + 2 * (1 - t) * t * cx + t * t * x2]); }
  return pts;
}
// Network or family: each parent -> child link becomes a route between their villages of birth
// alone: only these people (the ancestors), without their brothers and sisters or the other routes in light strokes
function networkMap(keepItem, singles) {
  layer.clearLayers();
  const towns = new Map(), add = (l, id) => { if (!l) return; if (!towns.has(l)) towns.set(l, new Set()); towns.get(l).add(id); };
  for (const a of edgeList) {
    const inside = !keepItem || (keepItem.has(a.a.id) && keepItem.has(a.b.id));
    if (singles && !inside) continue;
    const there = birthPlace(a.a.id), lb = birthPlace(a.b.id);
    if (inside) { add(there, a.a.id); add(lb, a.b.id); }
    if (there && lb && there !== lb) L.polyline(arc(LL(there), LL(lb)), { color: a.c, weight: a.large ? 4.5 : 2.5, opacity: inside ? (a.large ? 0.9 : 0.7) : 0.12, lineCap: 'round' })
      .on('click', e => { L.DomEvent.stopPropagation(e); toggleSel('f', a.f, () => openFamily(a.f), e); }).addTo(layer);
  }
  networkPts = mapEvents(keepItem, singles);
  // Overview or family: framed on the birthplaces of the ancestors; an isolated death far away no longer shrinks the whole map
  const birthplaces = singles ? [...keepItem].map(birthPlace).filter(Boolean).map(LL) : keepItem ? [...anc].filter(id => keepItem.has(id)).map(birthPlace).filter(Boolean).map(LL) : familyBirthplaces(), pts = birthplaces.length ? birthplaces : networkPts;
  if (pts.length) map.flyToBounds(pts, { ...marginPx(), duration: 0.7, maxZoom: 9 });
}
let networkPts = [];
function frameAll() { if (map && networkPts.length) map.flyToBounds(networkPts, { ...marginPx(), duration: 0.7, maxZoom: 9 }); }
// Person: numbered life journey, villages of the parents and children in light strokes
// Journey shown: its points (to reframe it) and, by stage number, the marker of its place
let journeyFrame = [], stages = new Map();
// The whole journey in the room left by the profile: a single place → view of the town and its surroundings (zoom 11);
// several → the closest one that shows them all with their badges (up to zoom 13, that of neighbourhoods),
// margins of marginPx() widened for the labels
function frameJourney(duration = 0.7) {
  if (!journeyFrame.length) return;
  const m = marginPx(), more = ([x, y]) => [x + 30, y + 24];
  const onlyOne = new Set(journeyFrame.map(String)).size < 2;
  map.flyToBounds(journeyFrame, { paddingTopLeft: more(m.paddingTopLeft), paddingBottomRight: more(m.paddingBottomRight), duration: duration, maxZoom: onlyOne ? 11 : 13 });
}
// Click on a badge of the profile: the map, framed on the whole journey, the stage highlighted (tooltip, ring)
function viewStage(n) {
  const go = () => {
    frameJourney();
    map.once('moveend', () => { const mk = stages.get(n); if (!mk) return;
      document.querySelectorAll('.num b.active').forEach(b => b.classList.remove('active'));
      [...(mk.getElement()?.querySelectorAll('.num b') || [])].find(b => +b.textContent === n)?.classList.add('active');
      mk.setZIndexOffset(2000); mk.openTooltip(); });
  };
  if (!mapMode) { switchTo('map'); setTimeout(go, 450); } else go();
}
function journeyMap(id) {
  stages = new Map();
  layer.clearLayers(); if (cluster) { map.removeLayer(cluster); cluster = null; }
  const p = P.get(id), c = color(fam(p)), evs = eventsOf(id);
  const ctx = [...(parentsOf.get(id) || []), ...(childrenOf.get(id) || [])].map(x => [x, birthPlace(x)]).filter(([, l]) => l);
  for (const [x, l] of ctx) { const q = P.get(x);
    L.circleMarker(LL(l), { radius: 6, color: color(fam(q)), weight: 2.5, fillColor: '#fff', fillOpacity: 1, opacity: 0.8 })
      .bindTooltip(`${esc(name(q))}${tr(', {0} here', agree(q, tr('born#m'), tr('born#f'), tr('born#x')))}`, { direction: 'top' }).on('click', e => { L.DomEvent.stopPropagation(e); toggleSel('p', x, () => openPerson(x), e); }).addTo(layer); }
  const pts = []; for (const e of evs) { const ll = LL(e.place); if (!pts.length || String(pts[pts.length - 1]) !== String(ll)) pts.push(ll); }
  for (let i = 1; i < pts.length; i++) L.polyline(arc(pts[i - 1], pts[i]), { color: c, weight: 3.5, dashArray: '7 7', opacity: 0.9 }).addTo(layer);
  const byPlace = new Map(); evs.forEach((e, i) => { if (!byPlace.has(e.place)) byPlace.set(e.place, []); byPlace.get(e.place).push({ ...e, i: i + 1 }); });
  for (const [l, list] of byPlace) {
    const icon = L.divIcon({ className: '', html: `<div class="num" style="--k:${c}">${[...Map.groupBy(list, e => e.type)].map(([t, es]) => `<span class="stage">${es.map(e => `<b>${e.i}</b>`).join('')}${ico(t)}</span>`).join('')}</div>`, iconSize: [0, 0], iconAnchor: [0, 0] });
    const mk = L.marker(LL(l), { icon, zIndexOffset: 1000 }); list.forEach(e => stages.set(e.i, mk));
    mk.bindTooltip(`<b>${esc(D.places[l].name)}</b><br>${list.map(e => `${e.i}. ${esc(TYPES[e.type] || e.type)}${e.year ? ' ' + md(e.year) : ''}`).join('<br>')}`, { direction: 'top', offset: [0, -14] })
      .on('click', ev => { L.DomEvent.stopPropagation(ev); toggleSel('l', l, () => openPlace(l), ev); }).addTo(layer);
  }
  // Framed on the journey itself; the places of the parents and children stay visible when zooming out
  journeyFrame = evs.length ? evs.map(e => LL(e.place)) : ctx.map(([, l]) => LL(l));
  frameJourney();
}
// Each event is a pin (shape = sex, colour = family, symbol = type);
// in the same place they gather into a numbered point that opens into a star on click.
let cluster = null;
function pin(p, type) {
  const radius = p.sex === 'F' ? '50%' : p.sex === 'M' ? '7px' : '3px';
  return L.divIcon({ className: '', html: `<div class="ep" style="--k:${color(fam(p))};border-radius:${radius}">${ico(type, 13)}</div>`, iconSize: [24, 24], iconAnchor: [12, 12] });
}
function mapEvents(keepItem, singles) {
  if (cluster) map.removeLayer(cluster);
  cluster = L.markerClusterGroup({
    showCoverageOnHover: false, maxClusterRadius: 34, spiderfyDistanceMultiplier: 1.5,
    spiderLegPolylineOptions: { weight: 1.5, color: '#18212b', opacity: 0.45 },
    iconCreateFunction: cl => { const n = cl.getChildCount(), t = n < 10 ? 30 : n < 40 ? 36 : 44;
      return L.divIcon({ className: '', html: `<div class="cluster" style="width:${t}px;height:${t}px">${n}</div>`, iconSize: [t, t] }); },
  });
  // Whole network: the whole family (cousins included); one family: its branch and their brothers and sisters
  let ids;
  if (keepItem) { ids = new Set(keepItem); if (!singles) for (const id of keepItem) (siblingsOf.get(id) || []).forEach(x => ids.add(x)); }
  else ids = new Set(D.people.map(p => p.id));
  const byPlace = new Map(), pts = [], seenUnions = new Set();
  for (const id of ids) { const p = P.get(id); if (!p) continue;
    for (const e of eventsOf(id)) {
      if (e.type === 'marriage' && e.union) {
        if (!seenUnions.has(e.union)) { seenUnions.add(e.union);
          const u = UNIONS.get(e.union), cs = u.partners.map(x => P.get(x)).filter(Boolean);
          L.marker(LL(e.place), { icon: L.divIcon({ className: '', html: '<div class="ring" style="width:26px;height:26px;font-size:13px;border-width:2.5px">⚭</div>', iconSize: [26, 26], iconAnchor: [13, 13] }), keyboard: true, title: cs.map(name).join(AND) })
            .bindTooltip(`<b>${esc(cs.map(name).join(' ⚭ '))}</b><br>${tr('Marriage{0}, {1}', e.year ? ' ' + md(e.year) : '', esc(D.places[e.place].name))}`, { direction: 'top', offset: [0, -13] })
            .on('click', ev => { L.DomEvent.stopPropagation(ev); toggleSel('u', e.union, () => openUnion(e.union), ev); }).addTo(cluster); }
        if (!byPlace.has(e.place)) byPlace.set(e.place, new Set()); byPlace.get(e.place).add(id); pts.push(LL(e.place));
        continue;
      }
      L.marker(LL(e.place), { icon: pin(p, e.type), keyboard: true, title: name(p) })
        .bindTooltip(`<b>${esc(name(p))}</b><br>${esc(TYPES[e.type] || e.type)}${e.year ? ' ' + md(e.year) : ''}, ${esc(D.places[e.place].name)}`, { direction: 'top', offset: [0, -12] })
        .on('click', ev => { L.DomEvent.stopPropagation(ev); toggleSel('p', id, () => openPerson(id), ev); }).addTo(cluster);
      if (!byPlace.has(e.place)) byPlace.set(e.place, new Set()); byPlace.get(e.place).add(id); pts.push(LL(e.place));
    } }
  cluster.addTo(map);
  // Name of the villages (a click opens the "Place" sheet)
  for (const [l, set] of byPlace) if (keepItem || set.size >= 3)
    L.marker(LL(l), { icon: L.divIcon({ className: '', html: `<div class="town-name" data-l="${l}" data-n="${set.size}">${esc(D.places[l].name)}</div>`, iconSize: null, iconAnchor: [-25, 8] }), pane: 'names' })
      .on('click', ev => { L.DomEvent.stopPropagation(ev); toggleSel('l', l, () => openPlace(l), ev); }).addTo(layer);
  cluster.on('animationend spiderfied unspiderfied', refreshNamesSoon);
  refreshNamesSoon();
  return pts;
}
// Village names: only the most populated when zooming out, all of them when zooming in
// Placed one by one, from the most to the least populated: right of the point, otherwise left, below or above; hidden if no place
// is free, or if a neighbouring village (same numbered point) already carries its name.
let waitingNames = 0;
const refreshNamesSoon = () => { clearTimeout(waitingNames); waitingNames = setTimeout(refreshNames, 260); };
function refreshNames() {
  if (!mapMode) return;
  const threshold = map.getZoom() >= 5.5 ? 0 : 6, frame = map.getContainer().getBoundingClientRect();
  const rect = el => { const r = el.getBoundingClientRect(); return [r.left - frame.left, r.top - frame.top, r.right - frame.left, r.bottom - frame.top]; };
  const taken = [...map.getContainer().querySelectorAll('.ep,.cluster,.ring,.li-tip')].map(rect), poses = [];
  // A name fits whole in the map, without touching a pin or another name
  const free = b => b[0] >= 2 && b[1] >= 2 && b[2] <= frame.width - 2 && b[3] <= frame.height - 2 && !taken.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  for (const el of [...document.querySelectorAll('.town-name')].sort((a, b) => b.dataset.n - a.dataset.n)) {
    el.style.display = ''; el.style.transform = '';
    const p = map.latLngToContainerPoint(LL(el.dataset.l)), w = el.offsetWidth, h = el.offsetHeight;
    const place = +el.dataset.n >= threshold && !poses.some(q => p.distanceTo(q) < 34)
      && [25, 38].flatMap(d => [[d, -h / 2], [-d - w, -h / 2], [-w / 2, d - 1], [-w / 2, -d - h + 1]]).find(([x, y]) => free([p.x + x, p.y + y, p.x + x + w, p.y + y + h]));
    if (!place) { el.style.display = 'none'; continue; }
    const [x, y] = place; el.style.transform = `translate(${x - 25}px,${y + 8}px)`;
    taken.push([p.x + x, p.y + y, p.x + x + w, p.y + y + h]); poses.push(p);
  }
}
let unionId = null;
// A union: the two villages of birth converging on the place of the marriage
function unionMap(uid) {
  layer.clearLayers(); if (cluster) { map.removeLayer(cluster); cluster = null; }
  const u = UNIONS.get(uid); if (!u) return;
  const pts = [], m = u.marriage;
  for (const id of u.partners) { const l = birthPlace(id), p = P.get(id); if (!l) continue; pts.push(LL(l));
    if (geo(m?.place) && l !== m.place) L.polyline(arc(LL(l), LL(m.place)), { color: color(fam(p)), weight: 4.5, opacity: 0.9, lineCap: 'round' }).addTo(layer);
    L.marker(LL(l), { icon: pin(p, 'birth') }).bindTooltip(`${esc(name(p))}, ${agree(p, tr('born#m'), tr('born#f'), tr('born#x'))} ${tr('in {0}#place', esc(D.places[l].name))}${birthPlace(id) && yr(p.birth) ? ` ${tr('in')} ` + md(yr(p.birth)) : ''}`, { direction: 'top', offset: [0, -12], permanent: true })
      .on('click', e => { L.DomEvent.stopPropagation(e); toggleSel('p', id, () => openPerson(id), e); }).addTo(layer); }
  if (geo(m?.place)) { pts.push(LL(m.place));
    L.marker(LL(m.place), { icon: L.divIcon({ className: '', html: '<div class="ring">⚭</div>', iconSize: [30, 30], iconAnchor: [15, 15] }), zIndexOffset: 1000 })
      .bindTooltip(tr('Marriage {0}', [date(m), esc(D.places[m.place].name)].filter(Boolean).join(', ')), { direction: 'bottom', offset: [0, 14], permanent: true }).addTo(layer); }
  if (pts.length) map.flyToBounds(pts, { ...marginPx(), duration: 0.7, maxZoom: 11 });
}
// "Marriage" sheet: fixed header (spouses, date, place), tabs Spouses · Record · Children · Sources, views at the foot
function openUnion(uid) {
  const u = UNIONS.get(uid); if (!u) return;
  const cs = u.partners.map(x => P.get(x)).filter(Boolean), livingOne = cs.some(isHidden), m = u.marriage || {};
  const wed = !!(u.marriage || u.divorce) || !(u.unmarried || u.separation), what = wed ? tr('Marriage') : tr('Union');
  const enf = (u.children || []).map(x => P.get(x)).filter(Boolean);
  const available = { chart: cs.some(x => S.has(x.id)) ? '' : tr('Neither spouse is shown in Lines'), couples: '',
    map: !livingOne && (geo(m.place) || cs.some(x => birthPlace(x.id))) ? '' : tr('No known place for this marriage') };
  const placeLink = l => geo(l) ? `<a class="link-place" href="#" data-place="${l}" title="${tr('See {0} on the map', esc(PLACE(l)))}">${esc(PLACE(l))}</a>` : esc(PLACE(l));
  // Age at marriage, from two full dates (otherwise nothing: no invented age)
  const ageAt = p => { const a = (p.birth?.date || '').match(/^(\d{4})-(\d{2})-(\d{2})/), b = (m.date || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return a && b ? b[1] - a[1] - (+b[2] < +a[2] || (+b[2] === +a[2] && +b[3] < +a[3]) ? 1 : 0) : null; };
  // Header
  const rel = `<div class="f-rel">${cs.map(x => `<i class="${shapeC(x)}" aria-hidden="true" style="background:${color(fam(x))}"></i>`).join('')}<span>${what}${livingOne ? ` ${tr('of living people')}` : ''}${enf.length ? `${SEP}${trN(enf.length, '{0} child', '{0} children', enf.length)}` : ''}</span></div>`;
  const names = cs.map(x => esc(name(x))).join(`<span class="f-and">${AND}</span>`) || what;
  const end = !livingOne && (u.divorce || u.separation) ? `<div class="f-occupations"><small>${u.divorce ? tr('Divorce') : tr('Separation')}</small><p>${u.divorce ? [date(u.divorce), esc(PLACE(u.divorce.place))].filter(Boolean).join(', ') || tr('date unknown') : esc(u.separation.note || tr('yes'))}</p></div>` : '';
  const landmarks = livingOne ? `<p class="f-living">${tr('Union of living people: neither date nor place is published.')}</p>`
    : `<div class="f-landmarks"><div class="f-rep2">${landmark1(tr('Date'), md(yearQ(m)), (m.date || '').length > 5 ? date(m) : '')}${landmark1(tr('Place'), m.place ? placeLink(m.place) : '', whereHtml(m.place, true))}</div>${end}</div>`;
  const kin = PARENTS_OF_UNION.get(uid), kinHtml = kin ? `<p class="f-line"><span>${tr('Related to each other:')} </span>${esc(kin.word)}<br><span>${tr('Common ancestors:')} </span>${kin.common.map(x => `<a href="#" data-id="${x}">${esc(name(P.get(x)))}</a>`).join(AND)}</p>` : '';
  // Spouses: each with their dates, place of birth, age at marriage and parents
  const marriageHtml = p => { const pa = (parentsOf.get(p.id) || []).map(x => P.get(x)).filter(Boolean), ln = birthPlace(p.id), ag = livingOne ? null : ageAt(p);
    return `<section class="f-union"><button type="button" class="map-p" data-id="${p.id}">${glyph(p.sex, color(fam(p)), 14)}<span><b>${esc(name(p))}</b><small>${lifeOrLiving(p, ln)}</small></span></button>
      ${ag != null ? `<p class="f-line"><span>${tr('Age at {0}:', min1(what))} </span>${tr('{0} years', ag)}</p>` : ''}
      ${pa.length ? `<p class="f-line"><span>${tr('{0} of', agree(p, tr('Son'), tr('Daughter'), tr('Child')))} </span>${pa.map(x => `<a href="#" data-id="${x.id}">${esc(name(x))}</a>`).join(AND)}</p>` : ''}</section>`; };
  // Record: everything the marriage record (and that of the divorce) says
  const line = (k, v) => v ? `<dt>${k}</dt><dd>${v}</dd>` : '';
  const pRecord = livingOne ? '' : `${m.date || m.place || m.officiant || (m.witnesses || []).length ? `<dl class="f-details">${line(tr('Date'), date(m))}${line(tr('Place'), m.place ? placeLink(m.place) : '')}${line(tr('Officiant'), esc(listEl(m.officiant)))}${(m.witnesses || []).length ? line(tr('Witnesses'), `<ul class="f-witnesses">${[].concat(m.witnesses).map(t => `<li>${esc(t)}</li>`).join('')}</ul>`) : ''}</dl>` : ''}
    ${!cs.some(x => x.living) && markHtml(m) ? `<p class="f-line">${markHtml(m)}</p>` : ''}
    ${m.note ? `<p class="notes-own">${esc(m.note)}</p>` : ''}${sourceHtml(m.record)}
    ${u.divorce ? `<section class="f-notes"><h3>${tr('Divorce')}</h3>${u.divorce.date || u.divorce.place ? `<p class="f-line">${[date(u.divorce), esc(PLACE(u.divorce.place))].filter(Boolean).join(', ')}</p>` : ''}${u.divorce.note ? `<p class="notes-own">${esc(u.divorce.note)}</p>` : ''}${sourceHtml(u.divorce.record)}</section>` : ''}
    ${u.separation?.note ? `<section class="f-notes"><h3>${tr('Separation')}</h3><p class="notes-own">${esc(u.separation.note)}</p></section>` : ''}
    ${u.note ? `<section class="f-notes"><h3>${tr('Note')}</h3><p class="notes-own">${esc(u.note)}</p></section>` : ''}`.trim();
  const pChildren = enf.length ? `<ol class="facts">${enf.map(x => `<li class="fact"><span class="f-yr">${yearOrDash(x)}</span><div><p class="f-t"><a href="#" data-id="${x.id}">${esc(name(x))}</a></p>${lifeOrLiving(x) ? `<span class="f-d">${lifeOrLiving(x)}</span>` : ''}</div></li>`).join('')}</ol>` : '';
  const sourceList = livingOne ? [] : [[tr('Marriage'), m.record], [tr('Divorce'), u.divorce?.record]].filter(([, a]) => a?.source || a?.url);
  const pSources = sourceList.length ? `<ul class="src-list">${sourceList.map(([k, a]) => `<li><b>${k}</b>${sourceHtml(a).replace(/(<span class="fact-src">)[^<:]*:\s/, '$1')}</li>`).join('')}</ul>` : '';
  const nb = { wedOnes: cs.length, record: pRecord ? 1 : 0, children: enf.length, sources: sourceList.length };
  const og = tabList('marriage', { wedOnes: wed ? tr('Spouses') : tr('Couple'), record: tr('Record'), children: tr('Children'), sources: tr('Sources') }, nb);
  const ds = livingOne ? [] : [['', m.note], [tr('Divorce'), u.divorce?.note], ['', u.note]].map(([what, t]) => ({ ...readNote(t), what })).filter(d => d.level);
  const c = cs[0] ? color(fam(cs[0])) : '#5b6570';
  const headEl = `<div class="ident-profile" style="--k:${c}">${rel}
    <div class="f-roomy"><div class="f-name"><h2>${names}</h2></div>${landmarks}</div>
    <div class="f-tight" aria-hidden="true"><b>${cs.map(x => esc(x.firstName || name(x))).join(AND)}</b>${livingOne ? '' : md(yearQ(m))}</div>
    ${og.tabs}</div>`;
  openSheet(`${doubtsHtml(ds)}${og.pan('wedOnes', unionGallery(u) + kinHtml + cs.map(marriageHtml).join(''))}${og.pan('record', pRecord)}${og.pan('children', pChildren)}${og.pan('sources', pSources)}`,
    { headEl, foot: () => otherViews(available, writeHtml('u', uid, tr('{0} of {1}', what, cs.map(name).join(AND)), tr('{0} of {1}', wed ? tr('the marriage') : tr('the union'), cs.map(x => KINSHIP.firstName(x.id)).join(AND)))), kindOf: 'marriage' });
  wireUnionPhotos();
  sheetId = null; unionId = uid; currentSel = { t: 'u', id: uid }; if (viewMode === 'couples') selectionUC(uid); noteDown();
  sheet.querySelectorAll('a[data-id]').forEach(a => a.onclick = (e) => { e.preventDefault(); openPerson(a.dataset.id); });
  d3.selectAll('#chart .station .pt').attr('fill', d => d.id === PIVOT ? '#18212b' : u.partners.includes(d.id) ? d.c : '#fff');
  { const ga = u.partners.map(x => S.get(x)).filter(Boolean); if (ga.length && viewMode === 'chart') aimCouple(ga); }
  renderMap();
}
function renderMap() {
  if (!mapMode || !map || LI.active) return;
  refreshMapOrigins();   // the timeline first: its height sets that of the map, and so the framing
  if (unionId) unionMap(unionId);
  else if (sheetId) journeyMap(sheetId);
  else if (focusTrade) networkMap(focusSet, true);
  else if (focusFam) networkMap(focusSet);
  else if (reach === 'ancestors') networkMap(ancestorsOf(anchor, parentsOf), true);
  else networkMap(null);
}
// --- Origins bar of the "Family" sheet: where the ancestors were born (countries, then regions); a click frames the map on them ---
const ORIG = {};
function origins(ids, whereAt) {
  const born = [...new Set(ids)].filter(id => anc.has(id) && birthPlace(id) && D.places[birthPlace(id)].country).map(id => ({ id, l: birthPlace(id) }));
  ORIG[whereAt] = born;
  if (!born.length) return '';
  const country = d3.groups(born, x => countriesOf(x.l)).sort((a, b) => b[1].length - a[1].length);
  const pc = n => Math.round(100 * n / born.length);
  const regions = d3.groups(born, x => countriesOf(x.l) + '|' + (D.places[x.l].region || '')).sort((a, b) => b[1].length - a[1].length);
  return `<div class="origins" data-where-at="${whereAt}"><h3>${tr('Origins')} <small>${trN(born.length, '{0} ancestor with a known birthplace', '{0} ancestors with a known birthplace', born.length)}</small></h3>
    <div class="toolbar-o" role="list">${country.map(([c, xs]) => `<button type="button" role="listitem" data-o="${c}|" style="flex:${xs.length};--c:${COUNTRIES[c]?.c || '#8a939b'}" title="${countryName(c)}${tr(': ')}${xs.length} (${pc(xs.length)} %)" aria-label="${countryName(c)}, ${pc(xs.length)} %"></button>`).join('')}</div>
    <div class="caption-o">${country.map(([c, xs]) => `<button type="button" data-o="${c}|">${badge(c)}${countryName(c)} <span class="date">${pc(xs.length)}\u00a0%</span></button>`).join('')}</div>
    <div class="regions-o">${regions.map(([k, xs]) => { const [c, r] = k.split('|'); return `<button type="button" class="chip" data-o="${k}">${c !== NAMES_PLACE ? badge(c) : ''}${r || countryName(c)} <span class="date">${xs.length}</span></button>`; }).join('')}</div></div>`;
}
// --- Timeline at the foot of the map: where the ancestors of the chosen person come from (reach "ancestors"), or the whole family.
// Computer: the countries above, their regions in the bar. Phone: everything in the bar; tapping a country enlarges it to full width.
let reach = 'ancestors', openCountry = null;   // openCountry: codes of the enlarged country
const knownBirths = ids => [...new Set(ids)].map(id => ({ id, l: birthPlace(id) })).filter(x => x.l && D.places[x.l].country);
// Names too long for their box
const SHORT = { 'Bouches-du-Rhône': 'B.-du-Rhône', 'Alpes-Maritimes': 'Alpes-Mar.', 'Alpes-de-Haute-Provence': 'Alpes-Hte-Pr.' }, brief = x => SHORT[x] || x;
const familyBorn = knownBirths(D.people.map(p => p.id));
// Framing of the whole family: the regions that count; an isolated birth at the end of the world does not shrink the map
function familyBirthplaces() {
  const larges = new Set(restart(familyBorn, D.places).filter(p => p.codes.length === 1).flatMap(p => p.regions.filter(r => !r.others).map(r => r.keys[0].join('|'))));
  return familyBorn.filter(x => larges.has(`${countriesOf(x.l)}|${D.places[x.l].region || ''}`)).map(x => LL(x.l));
}
const FAMILIES = () => { const xs = (D.meta.title || '').split(/,\s*/).filter(Boolean); return xs.length > 1 ? xs.slice(0, -1).join(', ') + AND + xs[xs.length - 1] : xs[0] || ''; };
// The words of the timeline: the chosen person is spoken to directly; when just visiting, the families of the tree
function timelineWords() {
  const pr = KINSHIP.firstName(anchor), a = reach === 'ancestors';
  if (informal) return { anc: tr('Your ancestors'), fam: tr('Your family'), q: a ? tr('Where do your ancestors come from, {0}?', pr) : tr('Where does your family come from, {0}?', pr) };
  if (me?.id && P.has(me.id)) return { anc: tr('Their ancestors'), fam: tr('Their family'), q: a ? tr('Where do the ancestors {0} come from?', ofName(pr)) : tr('Where does the family {0} come from?', ofName(pr)) };
  return { anc: tr('Ancestors#title'), fam: tr('Family#title'), q: a ? tr('Where do the ancestors of the {0} families come from?', FAMILIES()) : tr('Where do the {0} families come from?', FAMILIES()) };
}
function mapTimeline() {
  const phone = innerWidth <= 760, branch = !!focusSet;   // an open family: its ancestors only, without a choice; an occupation: its people
  const asc = branch ? knownBirths([...focusSet].filter(id => focusTrade || anc.has(id))) : knownBirths(ancestorsOf(anchor, parentsOf));
  // Person without a located ancestor (a partner, for example): only the family remains
  const noAnc = !branch && !asc.some(x => x.id !== anchor);
  if (noAnc) reach = 'family';
  const born = branch || reach === 'ancestors' ? asc : familyBorn;
  ORIG.map = born;
  if (!born.length) return '';
  const country = restart(born, D.places), who = born === familyBorn || focusTrade ? n => trN(n, '{0} person', '{0} people', n) : n => trN(n, '{0} ancestor', '{0} ancestors', n);
  const pc = n => { const x = Math.round(100 * n / born.length); return `${x || '&lt;\u202f1'}\u202f%`; }, nameP = p => p.codes.length > 1 ? tr('Other countries') : countryName(p.codes[0]);
  const flag = p => badge(p.codes.length > 1 ? '--' : p.codes[0]).replace(/ title="[^"]*"/, ''), backdrop = p => (p.codes.length === 1 && COUNTRIES[p.codes[0]]?.c) || '#6b747c';
  const nameR = ([c, r]) => r || countryName(c), titleR = (p, r) => r.others ? tr('{0} others#regions', r.others) : p.codes.length > 1 ? countryName(r.keys[0][0]) : nameR(r.keys[0]);
  const nByKey = d3.rollup(born, v => v.length, x => `${countriesOf(x.l)}|${D.places[x.l].region || ''}`);
  // What "12 others" gathers is read in the tooltip
  const tipR = (p, r) => r.others ? r.keys.map(k => `${nameR(k)} ${nByKey.get(k.join('|'))}`).join(', ') : who(r.n);
  const keys = ks => esc(JSON.stringify(ks)), personKeys = p => keys(p.regions.flatMap(r => r.keys));
  const open = phone && !branch && country.find(p => p.codes.join() === openCountry);
  if (!open) openCountry = null;
  let headEl = '';
  if (!branch) {
    const m = timelineWords(), nb = born === familyBorn ? D.people.length : ancestorsOf(anchor, parentsOf).size;
    const b = (k, t, n) => `<button type="button" data-reach="${k}" aria-pressed="${reach === k}"${k === 'ancestors' && noAnc ? ' disabled' : ''}>${t} <span class="date">${n}</span></button>`;
    headEl = `<div class="timeline-headEl"><div class="o-choice" role="group" aria-label="${tr('Origins')}">${b('ancestors', m.anc, noAnc ? 0 : asc.length)}${b('family', m.fam, familyBorn.length)}</div>
      ${open ? `<div class="o-q"><button type="button" class="o-back" data-back>‹ ${tr('All countries')}</button> <span>${nameP(open)}<i>${tr(': ')}${who(open.n)}</i></span></div>`
        : `<h2 class="o-q">${esc(m.q)}</h2><span class="o-detail">${trN(born.length, '{0} known birthplace out of {1}', '{0} known birthplaces out of {1}', born.length, nb)}</span>`}</div>`;
  }
  if (phone) {
    const boxes = open ? elaborate(open).map(r => `<button type="button" class="c-region" data-o="${keys(r.keys)}" style="flex-grow:${r.n};--c:${backdrop(open)}" aria-label="${esc(titleR(open, r))}, ${who(r.n)}"><span class="c-h" data-name="${esc(titleR(open, r))}"></span><span class="c-b">${r.n}</span></button>`)
      : country.map(p => `<button type="button" data-o="${personKeys(p)}"${branch ? '' : ` data-open-it="${p.codes.join()}"`} data-regions="${keys(p.regions.filter(r => !r.others).map(r => [titleR(p, r), r.n]))}" style="flex-grow:${p.n};--c:${backdrop(p)}" aria-label="${nameP(p)}, ${pc(p.n)}"><span class="c-h">${flag(p)}<b>${p.codes.length > 1 ? tr('Other') : nameP(p)}</b> <span class="c-pc">${pc(p.n)}</span></span><span class="c-b" data-pc="${pc(p.n)}"></span></button>`);
    return `<div class="origins timeline timeline-phone" data-where-at="map">${headEl}<div class="timeline-boxes">${boxes.join('')}</div></div>`;
  }
  const tag = country.map(p => `<button type="button" data-o="${personKeys(p)}" data-tip="${esc(p.codes.length > 1 ? p.regions.map(r => `${titleR(p, r)} ${r.n}`).join(', ') : tr('{0} of {1} with a known birthplace', who(p.n), born.length))}">${flag(p)}${nameP(p)} <span class="date">${pc(p.n)}</span></button>`).join('');
  // The small countries joined: a single box, detailed in its tooltip
  const parts = p => p.codes.length > 1 ? `<button type="button" data-o="${personKeys(p)}" data-tip="${esc(p.regions.map(r => `${titleR(p, r)} ${r.n}`).join(', '))}" aria-label="${nameP(p)}, ${who(p.n)}"><span class="date">${p.n}</span></button>` : p.regions.map(r => `<button type="button" data-o="${keys(r.keys)}" style="flex-grow:${r.n}" data-tip="${esc(tipR(p, r))}" data-name="${esc(titleR(p, r))}"${r.others ? ' data-list-el' : ''} aria-label="${esc(titleR(p, r))}, ${who(r.n)}"><span class="r-name">${esc(titleR(p, r))}</span><span class="r-brief">${esc(brief(titleR(p, r)))}</span> <span class="date">${r.n}</span></button>`).join('');
  return `<div class="origins timeline" data-where-at="map">${headEl}<div class="timeline-country">${tag}</div>
    <div class="timeline-toolbar">${country.map(p => `<div style="flex-grow:${p.n};--c:${backdrop(p)}">${parts(p)}</div>`).join('')}</div></div>`;
}
const overflows = e => e.scrollWidth > e.clientWidth;
// Tabs and question on a single line as far as possible: tighter and tighter texts, then the question goes below
function fitHeader() {
  const t = panelO.querySelector('.timeline-headEl'); if (!t) return;
  for (const c of innerWidth <= 760 ? ['line', 'line tight', openCountry ? 'line tight without-number' : 'line tight end', 'two'] : ['', 'without-detail', 'without-detail two']) { t.className = `timeline-headEl ${c}`; if (!overflows(t)) break; }
}
// Phone: each box says all that fits in it; flag, country and percentage, then its first regions
function fitCells() {
  for (const b of panelO.querySelectorAll('.timeline-boxes button')) {
    const h = b.querySelector('.c-h'), bottom = b.querySelector('.c-b');
    if (b.classList.contains('c-region')) { h.textContent = h.dataset.name; if (overflows(h)) h.textContent = brief(h.dataset.name); continue; }
    for (const c of ['', 'without-flagOf', 'short', 'mini']) { b.className = c; if (!overflows(h)) break; }
    if (b.className === 'short' || b.className === 'mini') { bottom.textContent = bottom.dataset.pc; continue; }
    const rs = JSON.parse(b.dataset.regions); bottom.textContent = '';
    const trials = []; for (let k = Math.min(3, rs.length); k; k--) trials.push(rs.slice(0, k).map(r => r.join(' ')).join(', ')); if (rs.length) trials.push(`${brief(rs[0][0])} ${rs[0][1]}`, brief(rs[0][0]), '');
    for (const x of trials) { bottom.textContent = x; if (!overflows(bottom)) break; }
  }
}
// Names of the countries above their share, without touching; names of the regions only where they fit whole
function fitTimeline() {
  fitHeader(); fitCells();
  const toolbar = panelO.querySelector('.timeline-toolbar'); if (!toolbar || !toolbar.offsetWidth) return;
  for (const b of toolbar.querySelectorAll('button')) { b.className = '';
    for (const c of ['short', 'brief', 'number', 'silent']) if (b.scrollWidth > b.clientWidth) b.className = c; }
  const names = [...panelO.querySelectorAll('.timeline-country button')], g = [...toolbar.children].map(x => x.offsetLeft - toolbar.offsetLeft);
  let end = -16; names.forEach((b, i) => { g[i] = Math.max(g[i], end + 16); end = g[i] + b.offsetWidth; });
  let max = toolbar.offsetWidth; for (let i = names.length - 1; i >= 0; i--) { g[i] = Math.min(g[i], max - names[i].offsetWidth); max = g[i] - 16; names[i].style.left = g[i] + 'px'; }
}
// The map stops above the timeline: nothing is covered, whatever the zoom
let timelineTop = 0;
function refreshTimeline() {
  fitTimeline();
  const h = panelO.offsetHeight; if (h === timelineTop) return;
  timelineTop = h; document.body.style.setProperty('--timeline', h + 'px'); if (map) map.invalidateSize({ pan: false });
}
// Timeline tooltip: that of the pins (Leaflet style), immediate, above the area hovered or reached by keyboard.
// A region whose name and number can already be read in its box does not need one.
const tipF = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'leaflet-tooltip leaflet-tooltip-top tip-timeline', hidden: true }));
tipF.setAttribute('aria-hidden', 'true');
const hideTip = () => { tipF.hidden = true; };
function showTip(b) {
  if (!b?.dataset.tip || (b.dataset.name && !b.className && !('listEl' in b.dataset))) return hideTip();
  tipF.innerHTML = `${b.dataset.name ? `<b>${esc(b.dataset.name)}</b><br>` : ''}${esc(b.dataset.tip)}`; tipF.hidden = false;
  const r = b.getBoundingClientRect(), w = tipF.offsetWidth, x = r.left + r.width / 2, g = Math.max(6, Math.min(innerWidth - w - 6, x - w / 2));
  tipF.style.left = g + 'px'; tipF.style.top = r.top - tipF.offsetHeight - 2 + 'px'; tipF.style.setProperty('--pointed', x - g + 'px');
}
function wireOrigins(rootEl) {
  rootEl.querySelectorAll('.origins [data-o]').forEach(b => b.onclick = ev => { ev.stopPropagation();
    const whereAt = b.closest('.origins').dataset.whereAt, [c, r] = b.dataset.o.split('|');
    const pts = (ORIG[whereAt] || []).filter(x => countriesOf(x.l) === c && (!r || D.places[x.l].region === r)).map(x => LL(x.l));
    if (!pts.length) return;
    const goTo = () => map.flyToBounds(pts, { ...marginPx(), duration: 0.8, maxZoom: 10 });
    if (!mapMode) { switchTo('map'); setTimeout(goTo, 450); } else goTo();
  });
}
const panelO = document.getElementById('origins');
function refreshMapOrigins() {
  if (LI.active) return;
  const html = !unionId && !sheetId ? mapTimeline() : '';
  hideTip(); panelO.innerHTML = html; panelO.hidden = !html; refreshTimeline();
}
// Clicks in the timeline: change the spread, enlarge a country (phone), and frame the map on the share tapped
panelO.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const keepFocus = sel => { const x = panelO.querySelector(sel); if (x) x.focus({ preventScroll: true }); };
  if (b.dataset.reach) { if (b.dataset.reach === reach) return; reach = b.dataset.reach; openCountry = null; renderMap(); return keepFocus(`[data-reach="${reach}"]`); }
  if ('back' in b.dataset) { openCountry = null; renderMap(); return keepFocus('.timeline-boxes button'); }
  if (!b.dataset.o) return;
  const keys = new Set(JSON.parse(b.dataset.o).map(k => k.join('|')));
  const pts = (ORIG.map || []).filter(x => keys.has(`${countriesOf(x.l)}|${D.places[x.l].region || ''}`)).map(x => LL(x.l));
  if (b.dataset.openIt) { openCountry = b.dataset.openIt; refreshMapOrigins(); keepFocus('[data-back]'); }
  if (pts.length) map.flyToBounds(pts, { ...marginPx(), duration: 0.8, maxZoom: 10 });
});
if (document.fonts) document.fonts.ready.then(() => refreshTimeline());   // widths measured with the real font
new ResizeObserver(refreshTimeline).observe(panelO);
panelO.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') showTip(e.target.closest('button')); });
panelO.addEventListener('pointerleave', hideTip);
panelO.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) showTip(e.target); });
panelO.addEventListener('focusout', hideTip);
// Switch between phone and computer (rotation, window resized): the timeline changes shape
matchMedia('(max-width:760px)').addEventListener('change', () => { if (mapMode && map) refreshMapOrigins(); });
// "Place" sheet: fixed header (place, people, period), tabs People · Timeline, map at the foot
function openPlace(l) {
  const evs = eventPlaces.get(l) || [], place = D.places[l];
  const groups = d3.groups(evs, e => fam(e.p)).sort((a, b) => b[1].length - a[1].length);
  const peopleCount = new Set(evs.map(e => e.p.id)).size, yrs = evs.map(e => e.year).filter(Number.isFinite);
  const a0 = d3.min(yrs), a1 = d3.max(yrs);
  const region = [place.region, countryName(place.country)].filter(Boolean).join(', ');
  const rel = `<div class="f-rel"><svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/></svg><span>${tr('Place')}</span>${region ? `<span class="f-where">${badge(place.country)}${esc(region)}</span>` : ''}</div>`;
  const landmarks = `<div class="f-landmarks"><div class="f-rep2">${landmark1(tr('People'), md(peopleCount), trN(groups.length, '{0} family', '{0} families', groups.length))}${landmark1(tr('Period'), a0 ? md(a0 === a1 ? a0 : `${a0}–${a1}`) : '', trN(evs.length, '{0} event', '{0} events', evs.length))}</div>${place.detail && place.detail !== place.region ? `<div class="f-occupations"><small>${tr('Detail')}</small><p>${esc(place.detail)}</p></div>` : ''}</div>`;
  // People, by family (the largest first), each with what happened here
  const pPers = groups.map(([fa, list]) => `<section><h3 style="color:${color(fa)}">${esc(cap(fa))}</h3><ul class="place-list">${d3.groups(list, e => e.p.id).sort((a, b) => (d3.min(a[1], e => e.year) ?? 0) - (d3.min(b[1], e => e.year) ?? 0)).map(([pid, es]) => `<li><button data-id="${pid}">${glyph(es[0].p.sex, color(fa), 12)}<b>${esc(name(es[0].p))}</b><span>${es.sort((a, b) => (a.year ?? 0) - (b.year ?? 0)).map(e => `${(TYPES[e.type] || e.type).toLowerCase()}${e.year ? ' ' + md(e.year) : ''}`).join(', ')}</span></button></li>`).join('')}</ul></section>`).join('');
  // Timeline: all the events of the place in order of time
  const sorted = [...evs].sort((a, b) => (a.year ?? 1e5) - (b.year ?? 1e5));
  const pChrono = sorted.length ? `<ol class="facts">${sorted.map(e => `<li class="fact"><span class="f-yr">${e.year ? md(e.year) : '—'}</span><div><p class="f-t"><b>${TYPES[e.type] || e.type}</b>${SEP}<a href="#" data-id="${e.p.id}">${esc(name(e.p))}</a>${e.withRest && P.get(e.withRest) ? ` ${tr('and')} <a href="#" data-id="${e.withRest}">${esc(name(P.get(e.withRest)))}</a>` : ''}</p>${(e.date || '').length > 5 ? `<span class="f-d">${date(e)}</span>` : ''}</div></li>`).join('')}</ol>` : '';
  const nb = { people: peopleCount, chrono: evs.length };
  const og = tabList('place', { people: tr('People'), chrono: tr('Timeline') }, nb);
  const headEl = `<div class="ident-profile" style="--k:#18212b">${rel}
    <div class="f-roomy"><div class="f-name"><h2>${esc(place.name)}</h2></div>${landmarks}</div>
    <div class="f-tight" aria-hidden="true"><b>${esc(place.name)}</b>${a0 ? md(a0 === a1 ? a0 : `${a0}–${a1}`) : ''}</div>
    ${og.tabs}</div>`;
  const foot = () => `<nav class="views2" aria-label="${tr('See this place on the map')}"><span>${tr('See in')}</span><button type="button" data-see-place="${l}">${viewIcon('map')}${mapMode ? tr('Recentre the map on {0}', esc(place.name)) : tr('Map')}</button>${writeHtml('l', l, place.name)}</nav>`;
  openSheet(`${og.pan('people', pPers)}${og.pan('chrono', pChrono)}`, { headEl, foot: geo(l) ? foot : null, kindOf: 'place' });
  sheet.querySelectorAll('a[data-id]').forEach(a => a.onclick = (e) => { e.preventDefault(); openPerson(a.dataset.id); });
  sheetId = null; currentSel = { t: 'l', id: l }; noteDown();
}
let viewMode = 'chart', focusCouples = null;
const VIEW_NAMES = { chart: tr('Lines'), couples: tr('Couples'), map: tr('Map') };
function refreshViews() {
  // Profiles with a header: their buttons depend on the view just opened
  if (profileFoot && sheet.classList.contains('profile')) { const h = profileFoot(); sheet.querySelectorAll('.foot').forEach(el => el.innerHTML = h); wireViews(); }
}
// Brother or sister of an ancestor, missing from the chart as long as their siblings are folded: the ancestor carrying them
const chartHost = id => S.has(id) ? null : st.find(s => (siblingsOf.get(s.id) || []).includes(id))?.id || null;
// Station of the chart closest to a person: themselves, otherwise (going up) a parent, then a partner.
// A brother or sister of a station counts (their siblings are then unfolded). → { station, host? } or null
function nearestStation(id) {
  const seen = new Set(), file = [id];
  while (file.length) { const x = file.shift(); if (seen.has(x)) continue; seen.add(x);
    if (S.has(x)) return { station: x };
    const h = chartHost(x); if (h) return { station: x, host: h };
    file.push(...(parentsOf.get(x) || []));
    for (const u of D.unions) if (u.partners.includes(x)) file.push(...u.partners.filter(c => c !== x && P.has(c)));
  }
  return null;
}
// "You are here" marker: on the station of the person chosen on the home page, or on the closest one ("through your mother Colette").
// Nothing when just visiting: the root already has its full station.
function placeMarker() {
  landmark = null;
  if (me?.id && P.has(me.id)) {
    const g = nearestStation(anchor);
    if (g) {
      if (g.host && !unfoldedIds.has(g.host)) { unfoldedIds.add(g.host); computeSiblings(); }
      const exact = g.station === anchor, r = exact ? null : KINSHIP.link(anchor, g.station, { you: informal });
      const via = r ? min1(r.phrase) : '', pn = KINSHIP.firstName(g.station);
      const who = informal ? tr('You#plural') : KINSHIP.firstName(anchor);
      // On the chart, a short line; the full kinship ("through your mother Colette") is read on hover
      landmark = { station: g.station, text: !exact ? `${who}${tr(', through {0}', pn)}` : informal ? tr('You are here') : who,
        detail: (informal ? tr('You are here') : tr('Marker: {0}', who)) + (exact ? '' : ` ${tr('(through {0}{1})', via, via.includes(pn) ? '' : ' ' + pn)}`) };
    }
  }
  labels(d3.zoomTransform(svg.node()));
}
// Stations to show at the start: the chosen person (or the root) and their ancestors on the chart
function startStations() {
  const g = landmark ? landmark.station : root, s0 = S.get(g) || FR.get(g); if (!s0) return st;
  const out = [s0], seen = new Set();
  (function climb(xs) { for (const x of xs) if (!seen.has(x)) { seen.add(x); const s = S.get(x); if (s) out.push(s); climb(parentsOf.get(x) || []); } })(parentsOf.get(S.has(g) ? g : (FR.get(g)?.from || g)) || []);
  if (FR.has(g)) out.push(S.get(FR.get(g).from));
  return out.length > 1 ? out : st;
}
// A click in the bar: change view, or recentre the current view on the selection
function see(v) { if (v === viewMode) applySelection(v); else switchTo(v); }
// The selection (person or marriage) follows from one view to the other
function applySelection(v, before) {
  const u = unionId && UNIONS.get(unionId);
  if (v === 'couples') {
    const target = sheetId || (u && ([...u.partners, ...(u.children || [])].includes(focusCouples) ? focusCouples : u.partners.find(x => P.has(x)))) || focusCouples || anchor;
    renderCouples(target); if (STATS.union()) siblingsC(STATS.union());
  } else if (v === 'chart') {
    if (sheetId) {
      const h = chartHost(sheetId); if (h && !unfoldedIds.has(h)) { unfoldedIds.add(h); computeSiblings(); }
      openPerson(sheetId);
    } else if (u) { const ga = u.partners.map(x => S.get(x)).filter(Boolean); if (ga.length) aimCouple(ga); }
    else if (focusTrade) frameTrade();
    else if (before === 'couples' && !isFigure(currentSel) && focusCouples && focusCouples !== anchor && focusCouples !== root) openPerson(focusCouples);
    labels(d3.zoomTransform(svg.node()));
  } else if (v === 'map') {
    if (!sheetId && !u && before === 'couples' && !isFigure(currentSel) && focusCouples && focusCouples !== anchor && focusCouples !== root) openPerson(focusCouples, false);
    initMap(); setTimeout(() => { map.invalidateSize(); renderMap(); }, 0);
  }
  refreshViews();
}
function switchTo(v) {
  if (LI.active && v !== 'map') closeSheet();
  const before = viewMode; viewMode = v;
  if (v !== 'chart' && zoomTarget) { const c = zoomTarget; svg.interrupt(); svg.call(zoom.transform, c); }
  mapMode = v === 'map';
  document.body.classList.toggle('mode-map', mapMode);
  document.body.classList.toggle('mode-couples', v === 'couples');
  treeTitle.classList.remove('visited'); // the view that opens puts it back in place
  document.querySelectorAll('#view button').forEach(b => { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-selected', b.dataset.v === v); });
  applySelection(v, before);
  noteDown();
}
document.querySelectorAll('#view button').forEach(b => b.onclick = () => switchTo(b.dataset.v));


// --- Going up a lineage (Map view): choose an ancestor, then follow the key moments of each life ---
// As C for Couples, LI here means what concerns the journey; LI (the state) is declared with the map.
// Two phases: LI.state 'choice' (the list, in the profile) then 'reading' (small control card, map as large as possible).
const cLI = L.layerGroup(), stillLI = () => matchMedia('(prefers-reduced-motion: reduce)').matches, phoneLI = () => innerWidth <= 760;
const waitFor = ms => new Promise(r => setTimeout(r, ms));
const pathsLI = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="19" r="2.6"/><path d="M8.6 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h8"/><path d="m14.5 2 3 3-3 3"/></svg>';
const PI = { prev: '<path d="M15 5l-7 7 7 7"/>', following: '<path d="M9 5l7 7-7 7"/>', play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="3.4"/>', direction: '<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>', listEl: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>' };
const pic = k => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PI[k]}</svg>`;
const meLI = () => informal ? tr('you#line') : KINSHIP.firstName(anchor), pre = p => p.firstName.split(' ')[0];
const LINEAGE = createLineage({ parents: parentsOf, living: id => !!P.get(id).living, family: id => fam(P.get(id)) });
const deathPlace = id => { const p = P.get(id); return isHidden(p) ? null : geo(p.death?.place) ? p.death.place : geo(p.burial?.place) ? p.burial.place : null; };
const datesLI = p => p.living ? birthText(p) : [birthText(p) || '?', deathText(p) || '?'].join(' – ');
// Key moments of a life: birth, marriages, birth of the child who continues the lineage, death. Added to them, the dated
// facts that change place (LINEAGE.moments sorts them). Nothing for a hidden person.
function factsLI(id) {
  const p = P.get(id), out = []; if (isHidden(p)) return out;
  const child = P.get(LI.path[LI.path.indexOf(id) - 1]);
  const when = e => { const y = readDate(e)?.y; if (y == null) return null; const [, m, j] = String(e.date).match(/^\d{4}-(\d\d)(?:-(\d\d))?/) || []; return y + (m ? (m - 1) / 12 + (j || 15) / 372 : .5); };
  const an1 = e => (e?.date ? date(e) : ''), nBorn = child && !isHidden(child) ? when(child.birth) ?? when(child.baptism) : null;
  const add = (type, title, e, t, more = {}) => out.push({ type, title, when: an1(e), yr: yearQ(e), place: geo(e?.place) ? e.place : null, placeName: PLACE(e?.place), detail: e?.note || '', t, ...more });
  // The known place is sometimes that of the baptism or burial: it is said
  const birthOf = p.birth?.date || p.birth?.place ? p.birth : p.baptism, ln = birthPlace(id), lm = deathPlace(id);
  if (birthOf || birthText(p)) add(birthOf === p.baptism && birthOf ? 'baptism' : 'birth', birthOf === p.baptism && birthOf ? tr('Baptism') : tr('Birth'), birthOf, -1, { key: true, detail: '', when: an1(birthOf) || birthText(p), yr: birthText(p), ...(ln && ln !== birthOf?.place ? { place: ln, placeName: tr('baptism in {0}', PLACE(ln)) } : {}) });
  for (const u of D.unions) { if (!u.partners.includes(id) || !u.marriage) continue;
    const cj = u.partners.filter(x => x !== id).map(x => P.get(x)).filter(Boolean); if (cj.some(isHidden)) continue;
    add('marriage', tr('Marriage'), u.marriage, when(u.marriage) ?? (child && u.children?.includes(child.id) && nBorn ? nBorn - .01 : 0), { key: true, detail: cj.length ? tr('with {0}', cj.map(name).join(AND)) : '' }); }
  if (child && !isHidden(child)) { const e = child.birth?.date || child.birth?.place ? child.birth : child.baptism, l = birthPlace(child.id);
    if (nBorn || l) add('child', tr('Birth {0}', ofName(pre(child))), e, nBorn ?? .5, { key: true, place: l, placeName: PLACE(l), detail: `${agree(child, tr('a son'), tr('a daughter'), tr('a child'))}${tr(', who carries on the line')}` }); }
  for (const e of p.events || []) if (when(e) != null) add(e.type || 'other', ['residence', 'census', 'emigration'].includes(e.type) ? '' : TYPES[e.type] || tr('Event'), e, when(e));
  if (p.death || p.burial) { const d = p.death?.date || p.death?.place ? p.death : p.burial || p.death, age = ageAtDeath(p, p.birth);
    add(d === p.death ? 'death' : 'burial', d === p.death ? tr('Death') : tr('Burial'), d, 1e5, { key: true, detail: !age ? '' : /^\d/.test(age) ? tr('aged {0}#age', age) : age, ...(lm && lm !== d.place ? { place: lm, placeName: tr('burial in {0}', PLACE(lm)) } : {}) }); }
  return out.map((x, i) => ({ ...x, i })).sort((a, b) => a.t - b.t || (b.key ? 1 : 0) - (a.key ? 1 : 0) || a.i - b.i);
}
const momentsLI = ch => LINEAGE.moments(ch, factsLI).map(m => { const p = P.get(m.id); return { ...m, p, c: color(fam(p)), title: m.title || (m.moves ? tr('Move') : m.type ? tr('Home#address') : '') }; });
const generation = n => LI.direction > 0 ? LI.ch.length - 1 - n : n;
const linkG = (id, g) => !g ? (informal ? tr('You') : tr('The end person')) : g > 3 ? tr('Ancestor {0} generations back', g) : KINSHIP.link(anchor, id, { you: informal })?.phrase || '';
const directionHtml = () => `<div class="li-direction" role="group" aria-label="${tr('Direction of travel')}"><button type="button" data-direction="1" aria-pressed="${LI.direction > 0}">${tr('From the ancestor to {0}', esc(meLI()))}</button><button type="button" data-direction="-1" aria-pressed="${LI.direction < 0}">${tr('From {0} to the ancestor', esc(meLI()))}</button></div>`;
const miniLI = ch => `<ol class="li-mini">${ch.map((id, n) => { const p = P.get(id); return `<li class="${p.sex === 'F' ? 'f' : ''}" style="--c:${color(fam(p))}"><button type="button" data-step="${n}" aria-label="${esc(name(p))}" title="${esc(name(p))}"><i></i></button></li>`; }).join('')}</ol>`;

// --- Map ---
const icoLI = (type, t) => ico(type === 'child' ? 'birth' : type || 'other', t);
function pinLI(s, here) {
  if (!here) return pin(s.p, s.type === 'child' ? 'birth' : s.type);
  return L.divIcon({ className: '', html: `<div class="ep li-here" style="--k:${s.c};border-radius:${s.p.sex === 'F' ? '50%' : '10px'}">${icoLI(s.type, 17)}</div>`, iconSize: [34, 34], iconAnchor: [17, 17] });
}
function villageName(l, n) { L.marker(LL(l), { icon: L.divIcon({ className: '', html: `<div class="town-name" data-l="${l}" data-n="${n}">${esc(PLACE(l))}</div>`, iconSize: null, iconAnchor: [-25, 8] }), pane: 'names', interactive: false }).addTo(cLI); }
const strokeLI = (a, b, o) => L.polyline(arc(LL(a), LL(b)), { lineCap: 'round', interactive: false, ...o }).addTo(cLI);
// A move = solid line in the colour of the family; the crossing to the next person = neutral dots
const PASSAGE = { color: '#18212b', weight: 2.5, dashArray: '1 8', opacity: .65 };
const styleLI = m => m.crossing ? PASSAGE : { color: m.c, weight: 5, opacity: .92 };
// What has been lived is in colour, the rest faint. until: last moment lived; or: the current moment, if it must be shown
function drawLI(until = LI.end ? LI.step.length - 1 : LI.i, reveal = !LI.end) {
  cLI.clearLayers(); const names = new Map(), pins = new Map(), strokes = new Set();
  const lay = (m, visited) => { const k = [m.from, m.place, m.crossing ? '' : m.c, visited].join('>'); if (!m.place || !m.from || m.from === m.place || strokes.has(k)) return; strokes.add(k);
    strokeLI(m.from, m.place, visited ? styleLI(m) : m.crossing ? { ...PASSAGE, opacity: .18 } : { color: m.c, weight: 3, opacity: .2 }); };
  LI.step.forEach((m, i) => i > until && lay(m, false)); LI.step.forEach((m, i) => i <= until && lay(m, true));
  LI.step.forEach((m, i) => { if (!m.place || i > until) return; pins.delete(m.place); pins.set(m.place, [m, i, reveal && i === until]); names.set(m.place, Math.max(names.get(m.place) || 0, i === until ? 90 : m.n === LI.step[until].n ? 60 : 30)); });
  for (const [l, [m, i, here]] of pins) L.marker(LL(l), { icon: pinLI(m, here), title: name(m.p), zIndexOffset: here ? 2000 : i }).on('click', e => { L.DomEvent.stopPropagation(e); showStep(i); }).addTo(cLI);
  const m = LI.step[until];
  if (reveal && m?.place) L.tooltip({ permanent: true, direction: 'top', offset: [0, -17], className: 'li-tip' }).setLatLng(LL(m.place)).setContent(`<b>${esc(name(m.p))}</b><br>${esc(m.title)}${m.when ? ' ' + md(yearLI(m)) : ''}`).addTo(cLI);
  for (const [l, n] of names) villageName(l, n);
  refreshNamesSoon();
}
const yearLI = m => m.yr || '';
async function frameLI(ls, { duration = .9, force = false } = {}) {
  ls = [...new Set(ls.filter(Boolean))]; if (!ls.length) return; const b = L.latLngBounds(ls.map(LL)), c = map.getContainer().getBoundingClientRect(), mx = ls.length < 2 ? 9 : 10.5;
  const open = sheet.classList.contains('open'), topY = [phoneLI() ? 96 : 130, 95], bottom = open ? c.bottom - sheet.offsetTop : 0;
  const choice = phoneLI() ? [[84, bottom + 34]] : open ? [[sheet.offsetWidth + 110, 50], ...(sheet.classList.contains('tracked') && !sheet.classList.contains('extended') ? [[70, sheet.offsetHeight + 60]] : [])] : [[60, 50]];
  const views = choice.map(d => { const z = Math.min(mx, map.getBoundsZoom(b, false, L.point(topY[0] + d[0], topY[1] + d[1]))); return { d, z }; }).sort((x, y) => y.z - x.z), { d, z } = views[0];
  const inside = ls.every(l => { const p = map.latLngToContainerPoint(LL(l)); return p.x > topY[0] - 10 && p.y > topY[1] - 10 && p.x < c.width - d[0] + 10 && p.y < c.height - d[1] + 10; });
  if (!force && inside && map.getZoom() > z - 1.3) return;
  const animated = !stillLI(); map.flyToBounds(b, { paddingTopLeft: topY, paddingBottomRight: d, maxZoom: mx, duration: duration, animate: animated }); if (animated) await waitFor(duration * 1000 + 80);
}
async function advanceLine(a, b, style, t) {
  const pts = arc(LL(a), LL(b)), line = L.polyline([pts[0]], { lineCap: 'round', interactive: false, ...style }).addTo(cLI), headEl = L.circleMarker(pts[0], { radius: 7, color: '#fff', weight: 3, fillColor: '#18212b', fillOpacity: 1, interactive: false }).addTo(cLI);
  const duration = Math.min(1600, 550 + map.distance(LL(a), LL(b)) / 400), t0 = performance.now();
  for (;;) { const u = Math.min(1, (performance.now() - t0) / duration), x = d3.easeCubicInOut(u) * (pts.length - 1), j = Math.floor(x), f = x - j, q = pts[j + 1] ? [0, 1].map(k => pts[j][k] + (pts[j + 1][k] - pts[j][k]) * f) : pts.at(-1);
    line.setLatLngs([...pts.slice(0, j + 1), q]); headEl.setLatLng(q); if (u === 1) return true; await waitFor(16); if (t !== LI.turn) return false; }
}
// A moment: follow the line to its place if it changes, then leave time to read
async function enliven(i, t) {
  const m = LI.step[i], ok = () => t === LI.turn; LI.i = i; LI.end = false; refreshPlayer();
  const read = 1200 + (m.detail ? Math.min(1500, 300 + 18 * m.detail.length) : 0) + (m.k ? 0 : 500);
  if (m.place && m.from && m.from !== m.place && !stillLI()) {
    drawLI(i - 1, false); await frameLI([m.from, m.place], { duration: .8 }); if (!ok()) return false;
    if (!await advanceLine(m.from, m.place, styleLI(m), t)) return false;
    drawLI();
  } else { drawLI(); if (m.place) await frameLI([m.place], { duration: .8 }); }
  if (!ok()) return false;
  await waitFor(m.type ? read : 1100); return ok();
}
async function unroll(i) {
  const t = ++LI.turn; LI.playing = true;
  for (; i < LI.step.length; i++) if (!await enliven(i, t)) return;
  LI.playing = false; LI.end = true; drawLI(); refreshPlayer(); frameLI(LI.step.map(m => m.place), { duration: 1.3, force: true });
}
const stopLI = () => { LI.turn++; LI.playing = false; map.stop(); };
function showStep(i) { stopLI(); LI.i = i; LI.end = false; drawLI(); refreshPlayer(); frameLI([LI.step[i].place], { duration: .7 }); }

// --- 1. Choose the person: each lineage starts from the grandparent and goes up ---
function pickLI() {
  const already = LI.state === 'choice'; enterLI('choice'); LI.step = []; cLI.clearLayers();
  const everyOne = LINEAGE.lineages(anchor); if (!everyOne.some(l => l.id === LI.filter)) LI.filter = '';
  const listEl = everyOne.filter(l => !LI.filter || l.id === LI.filter), paths = [];
  const fg = l => color(l.families[0].name);
  const person = ({ id, ch }) => { const p = P.get(id), l = birthPlace(id) || deathPlace(id), g = ch.length - 1; paths.push(ch);
    return `<li class="${p.sex === 'F' ? 'f' : ''}"><button type="button" data-to="${paths.length - 1}"><i></i><b>${esc(name(p))}</b><span class="li-dates">${esc(datesLI(p))}</span><span class="li-place">${esc(PLACE(l) || tr('unknown place'))}</span><span class="li-link">${esc(g > 3 ? tr('{0} generations', g) : upperFirst(KINSHIP.short(linkG(id, g))))}</span></button></li>`; };
  const family = f => `<ol class="li-folk" style="--c:${color(f.name)}">${f.members.map(person).join('')}</ol>`;
  const body = listEl.map(l => { const [f0, ...marriedInIds] = l.families, n = d3.sum(marriedInIds, f => f.members.length);
    return `<section class="li-lineage"><h3 style="--c:${fg(l)}"><i></i>${esc(cap(f0.name))}</h3>${family(f0)}${!n ? '' : LI.filter
      ? `<h4>${tr('Related families')}</h4>${marriedInIds.map(f => `<details><summary style="--c:${color(f.name)}"><i></i><b>${esc(cap(f.name))}</b><span>${f.members.length > 1 ? `${tr('{0} people,', f.members.length)} ` : ''}${tr('from {0} on', esc(name(P.get(f.members[0].id))))}</span></summary>${family(f)}</details>`).join('')}`
      : `<button type="button" class="li-more" data-br="${l.id}">${tr('Its related families, {0} people', n)}</button>`}</section>`; }).join('');
  openSheet(body || `<p>${tr('No known ancestor above {0}.', esc(KINSHIP.firstName(anchor)))}</p>`,
    { headEl: `<div class="li-headc"><h2>${tr('Trace a line back')}</h2>${directionHtml()}<div class="li-filters" role="group" aria-label="${tr('Line')}"><button type="button" data-br="" aria-pressed="${!LI.filter}">${tr('All')}</button>${everyOne.map(l => `<button type="button" data-br="${l.id}" aria-pressed="${LI.filter === l.id}" style="--c:${fg(l)}"><i></i>${esc(cap(l.families[0].name))}</button>`).join('')}</div></div>`, kindOf: 'lineage' });
  sheet.classList.remove('tracked', 'extended'); sheet.classList.add('choice-lineage');
  sheet.querySelectorAll('[data-direction]').forEach(b => b.onclick = () => { LI.direction = +b.dataset.direction; sheet.querySelectorAll('[data-direction]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  sheet.querySelectorAll('[data-br]').forEach(b => b.onclick = () => { LI.filter = b.dataset.br; pickLI(); sheet.querySelector(`.li-filters [data-br="${LI.filter}"]`)?.focus(); });
  if (!already) sheet.querySelector('[data-direction][aria-pressed="true"]').focus({ preventScroll: true });
  // Map: from birth to birth, the lines shown; hovering a person brings out theirs
  const vivid = L.layerGroup().addTo(cLI), facts = new Set(), poses = new Set();
  const births = ch => ch.map(id => ({ p: P.get(id), l: birthPlace(id) || deathPlace(id) })).filter(x => x.l);
  const drawPath = (ch, g, o) => { const ns = births(ch); ns.slice(1).forEach((x, i) => { const from = ns[i].l, k = from + '>' + x.l; if (from === x.l || (g === cLI && facts.has(k))) return; if (g === cLI) facts.add(k); L.polyline(arc(LL(x.l), LL(from)), { color: color(fam(x.p)), lineCap: 'round', interactive: false, ...o }).addTo(g); }); };
  const mainOnes = listEl.flatMap(l => l.families[0].members);
  mainOnes.forEach(({ id, ch }) => { drawPath(ch, cLI, { weight: 3, opacity: .4 }); const l = birthPlace(id); if (!l || poses.has(l)) return; poses.add(l);
    L.marker(LL(l), { icon: pin(P.get(id), 'birth'), title: name(P.get(id)) }).on('click', e => { L.DomEvent.stopPropagation(e); launchLI(ch); }).addTo(cLI); villageName(l, 50); });
  refreshNamesSoon();
  const lively = (n, o) => { vivid.clearLayers(); if (o) drawPath(paths[n], vivid, { weight: 5, opacity: .95 }); };
  sheet.querySelectorAll('[data-to]').forEach(b => { const n = +b.dataset.to; b.onclick = () => launchLI(paths[n]); b.onpointerenter = b.onfocus = () => lively(n, 1); b.onpointerleave = b.onblur = () => lively(n, 0); });
  frameLI([...poses], { force: true });
}
// The map shows only the lineage: no pins of the tree, no timeline of origins
function enterLI(state) {
  stopLI(); LI.active = true; LI.state = state; document.body.classList.add('mode-lineage'); document.body.classList.toggle('mode-reading', state === 'reading');
  layer.clearLayers(); if (cluster) { map.removeLayer(cluster); cluster = null; }
  cLI.addTo(map); hideTip(); panelO.innerHTML = ''; panelO.hidden = true; refreshTimeline(); map.invalidateSize({ pan: false });
}
// Called by everything that closes or replaces the profile; the usual map is redrawn by the caller
function leaveLI() {
  if (!LI.active) return;
  stopLI(); LI.active = false; LI.state = ''; cLI.clearLayers(); document.body.classList.remove('mode-lineage', 'mode-reading'); sheet.classList.remove('tracked', 'extended', 'choice-lineage');
  map.invalidateSize({ pan: false });
}

// --- 2. Follow: reduced playback card; the whole line unfolds on request ---
// path: from the chosen person ("you", Camille) to the ancestor
function launchLI(path) {
  enterLI('reading'); LI.path = path; LI.ch = LI.direction > 0 ? [...path].reverse() : [...path]; LI.step = momentsLI(LI.ch); LI.end = false;
  // Starting from oneself, it begins with the first life that has something to show (a living person often has no date or place)
  LI.i = Math.max(0, LI.step.findIndex(m => m.type || !m.p.living)); setUpPlayer(); drawLI(LI.i - 1, false);
  const t = LI.turn; frameLI(LI.step.map(m => m.place), { force: true }).then(() => waitFor(600)).then(() => { if (t === LI.turn) unroll(LI.i); });
}
function setUpPlayer() {
  const extended = sheet.classList.contains('extended') && sheet.classList.contains('tracked');
  openSheet(`<ol class="li-line">${LI.ch.map((id, n) => { const p = P.get(id); return `<li style="--c:${color(fam(p))}" class="${p.sex === 'F' ? 'f' : ''}"><button type="button" data-step="${n}"><i></i><b>${esc(name(p))}</b><small>${esc([datesLI(p), PLACE(birthPlace(id) || deathPlace(id))].filter(Boolean).join(', ')) || agree(p, tr('living#m'), tr('living#f'), tr('living#x'))}</small></button></li>`; }).join('')}</ol><button type="button" class="li-other">${tr('Choose another line')}</button>`,
    { headEl: `<div class="li-lec"><div class="li-who" aria-live="polite"></div>${miniLI(LI.ch)}<div class="li-cmd"><button type="button" data-li="direction" class="li-bare" aria-label="${tr('Reverse direction')}" title="${tr('Reverse direction')}">${pic('direction')}</button><span><button type="button" data-li="prev" aria-label="${tr('Previous moment')}" title="${tr('Previous moment')}">${pic('prev')}</button><button type="button" data-li="play" class="li-play"></button><button type="button" data-li="following" aria-label="${tr('Next moment')}" title="${tr('Next moment')}">${pic('following')}</button></span><button type="button" data-li="listEl" class="li-bare" aria-label="${tr('The whole line')}" title="${tr('The whole line')}" aria-expanded="${extended}">${pic('listEl')}</button></div></div>`, kindOf: 'lineage' });
  sheet.classList.remove('choice-lineage'); sheet.classList.add('tracked'); sheet.classList.toggle('extended', extended);
  sheet.querySelectorAll('[data-step]').forEach(b => b.onclick = () => showStep(LI.step.findIndex(m => m.n === +b.dataset.step)));
  sheet.querySelectorAll('[data-li]').forEach(b => b.onclick = () => ({
    play: () => { if (LI.playing) pauseLI(); else unroll(LI.end || LI.i >= LI.step.length - 1 ? 0 : LI.i + 1); },
    prev: () => showStep(Math.max(0, LI.end ? LI.i : LI.i - 1)),
    following: () => { const i = Math.min(LI.step.length - 1, LI.i + 1); stopLI(); enliven(i, LI.turn); },
    direction: () => { LI.direction *= -1; launchLI(LI.path); },
    listEl: () => { const o = sheet.classList.toggle('extended'); b.setAttribute('aria-expanded', o); scrollLI('auto'); },
  })[b.dataset.li]());
  refreshPlayer(); sheet.querySelector('[data-li="play"]').focus({ preventScroll: true });
}
function scrollLI(behavior = 'smooth') { const li = sheet.querySelector('.li-line .here'), c = sheet.querySelector('.body'); if (li && sheet.classList.contains('extended')) c.scrollTo({ top: c.scrollTop + li.getBoundingClientRect().top - c.getBoundingClientRect().top - c.clientHeight / 2 + 24, behavior: stillLI() ? 'auto' : behavior }); }
function refreshPlayer() {
  if (LI.state !== 'reading') return; const m = LI.step[LI.i], p = m.p, z = sheet.querySelector('.li-who'); if (!z) return;
  const life = LI.step.map((x, i) => [x, i]).filter(([x]) => x.n === m.n), dep = P.get(LI.ch[0]), arr = P.get(LI.ch.at(-1)), one = P.get(LI.path.at(-1)), ng = LI.ch.length - 1;
  z.innerHTML = LI.end ? `<h2>${tr('From {0} to {1}', esc(pre(dep)), esc(pre(arr)))}</h2><p>${trN(ng, '{0} generation', '{0} generations', ng)}${birthText(one) ? tr(', since {0}', esc(birthText(one))) : ''}</p><button type="button" class="li-other">${tr('Choose another line')}</button>`
    : `<h2>${glyph(p.sex, m.c, 15)}${esc(name(p))}</h2><p>${esc(linkG(m.id, generation(m.n)))}${datesLI(p) ? `<span class="li-yr">, ${esc(datesLI(p))}</span>` : ''}</p>
      ${m.type ? `<div class="li-fact" style="--c:${m.c}"><span class="li-circle">${icoLI(m.type, 18)}</span><div><b>${esc(m.title)}</b>${m.when ? `<span>${m.when}</span>` : ''}<p>${esc(upperFirst(m.placeName || '') || (m.when ? tr('Unknown place') : tr('Date and place unknown')))}</p>${m.detail ? `<p class="li-det">${esc(m.detail)}</p>` : ''}</div></div>`
        : `<p class="li-living">${isHidden(p) ? tr('Living person: neither date nor place is published.') : p.living ? tr('Living person: date and place to be added.') : tr('No known date or place.')}</p>`}
      ${life.length > 1 ? `<div class="li-moments" style="--c:${m.c}">${life.map(([x, i]) => `<button type="button" data-moment="${i}" class="${i < LI.i ? 'past' : i === LI.i ? 'here' : ''}" title="${esc(x.title)}${x.when ? ' ' + esc(yearLI(x)) : ''}" aria-label="${esc(x.title)}${x.when ? ' ' + esc(yearLI(x)) : ''}"${i === LI.i ? ' aria-current="step"' : ''}>${icoLI(x.type, 14)}</button>`).join('')}</div>` : ''}`;
  z.querySelectorAll('[data-moment]').forEach(b => b.onclick = () => showStep(+b.dataset.moment));
  const j = sheet.querySelector('[data-li="play"]'); j.innerHTML = pic(LI.playing ? 'pause' : 'play'); j.title = LI.playing ? tr('Pause#button') : LI.end ? tr('Watch again') : tr('Continue'); j.setAttribute('aria-label', j.title);
  sheet.querySelector('[data-li="prev"]').disabled = LI.i <= 0; sheet.querySelector('[data-li="following"]').disabled = LI.i >= LI.step.length - 1;
  sheet.querySelectorAll('[data-step]').forEach(b => { const n = +b.dataset.step, li = b.parentNode, here = n === m.n && !LI.end; li.classList.toggle('past', n < m.n || LI.end); li.classList.toggle('here', here); b.setAttribute('aria-current', here ? 'step' : 'false'); });
  if (!m.k) scrollLI();
}
// Profile of an ancestor open on the map: a button follows their lineage from them
const profilePath = id => { const ch = !P.get(id).living && LINEAGE.path(anchor, id); return ch?.length > 1 ? ch : null; };
const followHtml = id => mapMode && profilePath(id) ? `<button type="button" class="li-to" title="${tr('Follow the line down to {0}', esc(meLI()))}" aria-label="${tr('Follow the line down to {0}', esc(meLI()))}">${pathsLI}<span class="long">${tr('Follow the line down to {0}', esc(meLI()))}</span><span class="short">${tr('Line')}</span></button>` : '';
function followLI(id) { const ch = profilePath(id); if (!ch) return; closeSheet(); LI.direction = 1; launchLI(ch); }
{ const b = document.getElementById('goUp'); if (b) { b.innerHTML = `${pathsLI}${tr('Trace a line back')}`; b.onclick = () => { closeSheet(); pickLI(); }; } }
sheet.addEventListener('click', e => { if (e.target.closest('.li-other')) pickLI(); });
const pauseLI = () => { if (LI.playing) { stopLI(); drawLI(); refreshPlayer(); } };
addEventListener('keydown', e => {
  if (LI.state !== 'reading' || home || e.target.closest('input') || (e.key === ' ' && e.target.closest('button'))) return;
  const k = { ArrowLeft: 'prev', ArrowRight: 'following', ' ': 'play' }[e.key]; if (k) { e.preventDefault(); sheet.querySelector(`[data-li="${k}"]`)?.click(); }
});


// --- Floating bar, the same in Couples and on the chart: zoom, framings, unfold, go back ---
function zoomBar(id = '', name = tr('Tree zoom'), tRecentre = tr('Frame four generations around the selected person'), tAll = tr('See the whole displayed tree')) {
  return `<div class="vc-ctl"${id ? ` id="${id}"` : ''} role="toolbar" aria-label="${name}">
    <button type="button" data-a="less" aria-label="${tr('Zoom out')}" title="${tr('Zoom out')}"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 8h10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
    <button type="button" data-a="more" aria-label="${tr('Zoom in')}" title="${tr('Zoom in')}"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 8h10M8 3v10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
    <span class="sep"></span>
    <button type="button" data-a="recentre" aria-label="${tRecentre}" title="${tRecentre}"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="9" r="5.5"/><circle cx="9" cy="9" r="1.6" fill="currentColor"/><path d="M9 1v2.5M9 14.5V17M1 9h2.5M14.5 9H17" stroke-linecap="round"/></svg><span class="txt">${tr('Recentre')}</span></button>
    <button type="button" data-a="everything" aria-label="${tAll}" title="${tAll}"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6.5V2h4.5M16 6.5V2h-4.5M2 11.5V16h4.5M16 11.5V16h-4.5"/></svg><span class="txt">${tr('See all')}</span></button>
    <span class="sep"></span>
    <button type="button" data-a="unfold"></button>
    <button type="button" data-a="siblingGroups"></button>
    <span class="sep"></span>
    <button type="button" data-a="me"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="5.5" r="3"/><path d="M2.5 15c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6" stroke-linecap="round"/></svg><span class="txt me-txt"></span></button>
    <button type="button" data-a="startId"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg><span class="txt startId-txt">${tr('Reset')}</span></button>
  </div>`;
}
// Unfold / fold button: the icon shows what the click will do (arrows moving apart or together),
// vertical for generations (a = unfold), horizontal for siblings (a = siblingGroups)
function unfoldState(toolbar, a, open, lib, title) {
  const b = toolbar.querySelector(`[data-a="${a}"]`);
  b.classList.toggle('on', open); b.setAttribute('aria-label', title); b.title = title;
  b.innerHTML = `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path${a === 'siblingGroups' ? ' transform="rotate(90 9 9)"' : ''} d="${open
    ? 'M9 1.5V7M6 4.5L9 7l3-2.5M9 16.5V11M6 13.5L9 11l3 2.5' : 'M9 7V1.5M6 4l3-2.5L12 4M9 11v5.5M6 14l3 2.5 3-2.5'}"/></svg><span class="txt">${open ? tr('Collapse') : lib}</span>`;
}
// Button of the person chosen on the home page: absent if it is the root and the bar has "Reset" (Couples), which already leads back to it
function meState(toolbar, startTitle) {
  const b = toolbar.querySelector('[data-a="me"]'), t = informal ? tr('Back to you') : tr('Back to {0}', KINSHIP.firstName(anchor)), d = toolbar.querySelector('[data-a="startId"]');
  b.hidden = !!d && anchor === root; b.title = t; b.setAttribute('aria-label', t);
  b.querySelector('.me-txt').textContent = informal ? tr('You') : KINSHIP.firstName(anchor);
  if (d) { d.title = startTitle; d.setAttribute('aria-label', startTitle); }
}

// --- "Couples" view: zoomable vertical tree, centred on a person ---
// Ancestors above, descendants below; in the centre, the person between their partners and their brothers and sisters.
// Tiles all of the same size, computed from the longest label shown: nothing sticks out or is cut off.
// The shape alone says woman (very rounded), man (sharp angles), unknown (medium corners).
// A click selects (profile + highlighted lineage); a double-click or "Centre the tree here" changes the centre.
// On the left, each row carries its generation (Baby boomers, X, Y, Z…): a click brings the tree there.
// Under the node of a couple: date, place, flag, which open the marriage like the node.
let renderCouples, openC, selectionC, selectionUC, siblingsC, afterPanelC, refreshMeC, stateC, restoreViewC, startC, refitC;
{
const zoneC = document.getElementById('couples');
zoneC.innerHTML = `<div class="vc-view"><div class="vc-world"><svg class="vc-links" aria-hidden="true"></svg><div class="vc-tiles"></div></div><div class="vc-folk" role="group" aria-label="${tr('Generations')}"></div></div>
  ${zoomBar()}`;
const view = zoneC.querySelector('.vc-view'), world = zoneC.querySelector('.vc-world'), tileEls = zoneC.querySelector('.vc-tiles'),
  links = zoneC.querySelector('.vc-links'), folk = zoneC.querySelector('.vc-folk'), ctl = zoneC.querySelector('.vc-ctl');

// Year to sort and name the generations: read or estimated (years.js), otherwise that of the id
const yearOfId = id => +(id.match(/-(\d{4})$/)?.[1] || 0) || null;
const year = id => YEARS.get(id)?.year ?? yearOfId(id);
// For the rows: a year read first; failing that, estimated; a living person without a date counts by the year of their id
const yearC = id => { const a = YEARS.get(id), y = a?.year ?? yearOfId(id); return y && { y, sure: a ? a.level !== 'estimated' : !!P.get(id).living }; };
const byAge = (a, b) => (year(a) ?? 9999) - (year(b) ?? 9999);
// Marriage shown under the node: never for a couple with a hidden member
function unionInfo(u) {
  const m = u.marriage; if (!m || u.partners.some(x => isHidden(P.get(x)))) return null;
  const dt = (m.date || '').replace(/^[~<>]/, ''), q = QUAL[(m.date || '')[0]] || '';
  const [a, mo, j] = dt.split('-'), when = j ? `${j}/${mo}/${a}` : mo ? `${mo}/${a}` : a || '';
  return when || m.place ? { when: when ? q + when : '', whereAt: PLACE(m.place), country: countriesOf(m.place) } : null;
}

// --- Layout (js/layout.js): g = row (0 = centre, negative = ancestors), s = position across, in cells ---
// A "+" flap unfolds the branch beyond the default depth; a button unfolds everything.
const DOUBLE_MS = 450; let lastClick = null; // last click on a tile, to recognise a double-click
const opened = new Set(); let allUnfolded = false, siblingGroups = false, centre = null, sel = null, LC = null, G = null, T = d3.zoomIdentity;
let selU = null; // chosen marriage: its profile is open, the couple and their children are highlighted; never together with sel
const { layOut: layOutC, branches: branchesC, unionParents, unionsOf, unionChildren, kinship: kinshipC, centrable } = createLayout(D, byAge, yearC);
// The line between the person at the centre and that of "Who are you?" (the path of the profile) is always shown; when just visiting, no line
const lineTo = id => me?.id === anchor && id !== anchor && KINSHIP.link(anchor, id)?.stages.map(e => e.id).reverse() || null;
const layOut = id => layOutC(id, { opened, allUnfolded, siblingGroups, line: lineTo(id) });
// Marriage between relatives: { word, common } (degrees counted from the closest common ancestors), or null
PARENTS_OF_UNION = new Map(D.unions.map(u => {
  const r = u.partners.length === 2 && u.partners.every(x => P.has(x)) && kinshipC(...u.partners); if (!r) return [u.id, null];
  const [a, b] = r[0] < r[1] ? r : [r[1], r[0]];
  const word = a === 1 && b === 2 ? (P.get(u.partners[r[0] === 1 ? 0 : 1]).sex === 'F' ? tr('aunt and nephew') : tr('uncle and niece'))
    : a === 2 && b === 2 ? tr('first cousins') : a === 3 && b === 3 ? tr('second cousins')
    : a === b ? tr('cousins in the {0}th degree', a) : tr('cousins, degrees {0} and {1}', a, b);
  return [u.id, { word, common: r[2] }];
}));

// --- Measures: the tile takes the size of the longest label shown (within bounds), the first name wraps beyond that ---
const canvasEl = document.createElement('canvas').getContext('2d');
const width = (txt, font, esp = 0) => { if (!txt) return 0; canvasEl.font = font; return canvasEl.measureText(txt).width + esp * [...txt].length; };
const phone = () => innerWidth <= 760;
const F = { pr: 14, name: 10.5, dt: 11.5, um: 10.5 };
const FONTS = { pr: '800 14px Overpass', name: '700 10.5px Overpass', dt: '400 10.8px "Overpass Mono"', um: '700 10.5px Overpass' };
const PADS = () => phone() ? { F: 11, M: 7, X: 9 } : { F: 16, M: 11, X: 13 }; let PAD = PADS(); const PADV = 8;
// Line heights (the same in the CSS); the SURNAME follows the first name at 75% when the labels grow
const LH = { pr: 1.15, name: 1.4, dt: 1.35 }, RN = .75, AG = 1.2;
const firstNameC = p => (p.firstName || name(p)) + (DOUBTFUL.has(p.id) ? ' ?' : '');
// Cuts a text into lines of width max (at spaces); a line with a single word that is too long is flagged by tooBig = true
function wrapLines(txt, font, max) {
  const words = txt.split(' '), lines = []; let l = '', tooBig = false;
  for (const m of words) { const t = l ? l + ' ' + m : m; if (!l || width(t, font) <= max) l = t; else { lines.push(l); l = m; } }
  if (l) lines.push(l);
  for (const x of lines) if (width(x, font) > max) tooBig = true;
  return { lines, tooBig };
}
function dimensions(nodes, links) {
  PAD = PADS();
  const ps = [...new Set(nodes.map(n => n.id))].map(id => P.get(id));
  const Wmin = phone() ? 82 : 112, Wmax = phone() ? 132 : 200;
  // Wanted width: the longest of the labels (first name on one line, SURNAME, dates) + margins depending on the shape
  // (first name and SURNAME count for AG times their width: room to grow when the dates fade)
  const wants = Math.max(...ps.map(p => Math.max(AG * width(firstNameC(p), FONTS.pr), AG * width(p.surname || '', FONTS.name, F.name * .05), width(lifeText(p), FONTS.dt)) + 2 * PAD[shapeC(p)] + 2));
  let W = Math.ceil(Math.min(Wmax, Math.max(Wmin, wants)));
  // A word longer than the tile (rare) widens it all the same: never any text cut off
  for (const p of ps) { const word = Math.max(AG * Math.max(...firstNameC(p).split(' ').map(m => width(m, FONTS.pr)), width(p.surname || '', FONTS.name, F.name * .05)), width(lifeText(p), FONTS.dt)); W = Math.max(W, Math.ceil(word + 2 * PAD[shapeC(p)] + 2)); }
  // Useful room of a tile: 2 px less than measured, so that the browser never wraps one line more than expected
  const useful = p => W - 2 * PAD[shapeC(p)] - 2;
  const nameLines = Math.max(1, ...ps.map(p => wrapLines(firstNameC(p), FONTS.pr, useful(p)).lines.length));
  const H = Math.ceil(2 * PADV + nameLines * F.pr * LH.pr + F.name * LH.name + F.dt * LH.dt);
  // Between two rows: bracket of the couple, node, marriage (date, then place on one or two lines), fork of the children
  const umLines = Math.max(0, ...links.filter(l => l.by.length === 2).map(l => { const i = unionInfo(l.u) || {}, k = PARENTS_OF_UNION.get(l.u.id);
    return (k ? wrapLines(k.word, FONTS.um, W - 4).lines.length : 0) + (i.when ? 1 : 0) + (i.whereAt ? wrapLines(i.whereAt, FONTS.um, W - 22).lines.length : 0); }));
  const gg = Math.max(phone() ? 56 : 60, 30 + umLines * F.um * 1.25 + 18); // the flaps fit under a marriage label
  // From afar, without the dates: first name and SURNAME grow together, each tile at most up to its limit size (fm),
  // where they still fit with the same margins (PADV at top and bottom, PAD on the sides). Smaller, everything fits too.
  const fits = (p, s) => { const c = wrapLines(firstNameC(p), `800 ${s}px Overpass`, useful(p));
    return !c.tooBig && width(p.surname || '', `700 ${s * RN}px Overpass`, s * RN * .05) <= useful(p) && c.lines.length * s * LH.pr + (p.surname ? s * RN * LH.name : 0) <= H - 2 * PADV; };
  const fm = new Map(ps.map(p => { let a = 2 * F.pr, b = 88; // in half pixels, from 14 to 44 px, by bisection
    while (a < b) { const m = (a + b + 1) >> 1; if (fits(p, m / 2)) a = m; else b = m - 1; }
    return [p.id, a / 2]; }));
  const sorted = [...fm.values()].sort((a, b) => a - b);
  // fl: shared size, that of the median tile (the few fuller tiles stay at their own);
  // fBottom: that of the fullest 10%, which decides when only the shapes remain
  return { W, H, nameLines, fm, fl: sorted[sorted.length >> 1], fBottom: sorted[Math.floor(sorted.length / 10)], gg, cg: phone() ? 8 : 12, sp: W + (phone() ? 8 : 12), gp: H + gg, b: 12 };
}
const pos = n => [n.s * G.sp, n.g * G.gp];

// --- Photo in the top right corner of the tile: as large as possible beside the text, at each zoom ---
// From afar, the first name and SURNAME of a tile with a photo grow a little less than the others (INDENT at most, and never
// below READABLE on screen) to leave it room. Below THUMB_PX on screen, nothing could be made out: no photo.
const THUMB_PX = 14, INDENT = .75; let thumbs = [];
// The text is measured as shown, once per size: only the browser knows where it wraps
function tileLines(tileEl) {
  const t = tileEl.getBoundingClientRect(), r = document.createRange();
  return [...tileEl.querySelectorAll('b,.n,.d')].flatMap(e => { r.selectNodeContents(e); return [...r.getClientRects()]; }).filter(x => x.width)
    .map(x => ({ right: (x.right - t.left) / T.k, topY: (x.top - t.top) / T.k, bottom: (x.bottom - t.top) / T.k }));
}
function refreshThumbs(far) {
  const wanted = thumbs.map(v => { const max = G.fm.get(v.id), full = Math.min(G.fl, max);
    const s = far ? Math.ceil(2 * Math.min(full, Math.max(F.pr, INDENT * full, READABLE / T.k))) / 2 : F.pr; return { v, max, s, key: `${far} ${s}` }; });
  // All the sizes first, the measures next: a single page layout
  const freshOnes = wanted.filter(({ v, key }) => !v.places.has(key));
  for (const { v, s } of freshOnes) v.tileEl.style.setProperty('--fm', s + 'px');
  for (const { v, key } of freshOnes) { v.places.set(key, placeThumb(tileLines(v.tileEl), G.W, G.H)); v.state = null; }
  for (const { v, max, s, key } of wanted) {
    const r = v.places.get(key), view = !!r && r.l * T.k >= THUMB_PX, state = view ? key : '';
    if (state === v.state) continue;
    v.state = state; v.img.hidden = !view;
    v.tileEl.style.setProperty('--fm', (view && far ? s : max) + 'px');
    if (view) { v.img.style.width = r.l + 'px'; v.img.style.height = r.h + 'px'; }
  }
}

// --- Visible area: without the generation band, the zoom bar and, on a phone, the profile ---
function zone() {
  const r = zoneC.getBoundingClientRect(), band = folk.offsetWidth;
  const profile = phone() && sheet.classList.contains('open') ? sheetRoom() : 0;
  const bottom = ctl.offsetHeight + 24;
  return { x: band + 14, y: 14, w: Math.max(60, r.width - band - 28), h: Math.max(60, r.height - 14 - bottom - profile) };
}
function box(ns) {
  const xs = ns.map(n => pos(n)[0]), ys = ns.map(n => pos(n)[1]);
  return { x: Math.min(...xs) - G.W / 2, y: Math.min(...ys) - G.H / 2, w: Math.max(...xs) - Math.min(...xs) + G.W, h: Math.max(...ys) - Math.min(...ys) + G.H + (ns.some(n => n.moreA) ? 0 : 0) };
}
const KMAX = () => phone() ? 1.05 : 1.12;
const fitted = b => { const z = zone(); return Math.min(z.w / b.w, z.h / b.h, KMAX()); };
// nb rows around x (their children at the bottom if any, the rest above, shifted to stay in the tree):
// framed on their lineage, their partners and those of their ancestors and descendants
function rowSets(id, nb) {
  const n = LC.nodes.find(x => x.id === id) || LC.nodes[0], gs = LC.nodes.map(m => m.g), gmin = Math.min(...gs), gmax = Math.max(...gs);
  const hasChildren = LC.links.some(l => l.by.includes(n) && l.kids.length);
  let g0 = n.g - (hasChildren ? nb - 2 : nb - 1); g0 = Math.max(gmin, Math.min(g0, gmax - nb + 1));
  // partners: those of the person and the ancestors; not those of the descendants (the frame would stay too wide)
  const h = lineage(n.id), keep = m => m.g >= g0 && m.g <= g0 + nb - 1 && (h.topY.has(m.id) || h.bottom.has(m.id) || (h.allies.has(m.id) && m.g <= n.g));
  const taken = LC.nodes.filter(keep);
  return taken.length ? taken : [n];
}
// The couple of x (x and their partners), with their parents if asked
function couple(id, parents) {
  const n = LC.nodes.find(x => x.id === id) || LC.nodes[0], taken = [n];
  LC.links.filter(l => l.by.includes(n)).forEach(l => taken.push(...l.by));
  if (parents) taken.push(...(LC.parentLink.get(n.k)?.by || []));
  return taken;
}
// As many generations as possible while the first names stay readable (10.5 px at least): 4, 3, parents + couple, couple
const READABLE = 10.5;
function fourOf(id) {
  const trials = [() => rowSets(id, 4), () => rowSets(id, 3), () => couple(id, true), () => couple(id, false)];
  const ns = trials.map(f => f()).find(ns => fitted(box(ns)) * F.pr >= READABLE) || couple(id, false);
  if (!atCentre(id) || !LC.line || LC.line.every(x => ns.some(n => n.id === x))) return ns;
  // At the centre, with a longer line: the whole line, as long as the first names, enlarged from afar, stay readable
  const everything = [...couple(id, true), ...LC.nodes.filter(n => (n.line && !n.siblings) || LC.line.includes(n.id))];
  return fitted(box(everything)) * G.fBottom >= READABLE ? everything : ns;
}

// --- Rendering ---
const zoomC = d3.zoom().scaleExtent([.05, 2.4]).clickDistance(CLICK_PX).wheelDelta(wheelStep).on('zoom', e => { T = e.transform; if (e.sourceEvent) frameA = -Infinity; applyChange(); });
let frameA = -Infinity; // time of the last automatic framing; forgotten as soon as the tree is moved by hand
d3.select(view).call(zoomC).on('dblclick.zoom', null);
const animated = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden ? 0 : 520;
const goTo = (f, ...a) => { const d = animated(); (d ? d3.select(view).transition().duration(d) : d3.select(view).interrupt()).call(f, ...a); };
function frameTo(ns, kmax) {
  frameA = performance.now();
  const b = box(ns), z = zone();
  // The whole tree: room is kept for the title (refreshTreeTitle) and the top flaps, except on too low a screen
  if (ns === LC.nodes && z.h > 480) { const d = treeTitle.offsetHeight + 54; z.y += d; z.h -= d; }
  const k = Math.min(z.w / b.w, z.h / b.h, KMAX(), kmax ?? Infinity);
  goTo(zoomC.transform, d3.zoomIdentity.translate(z.x + z.w / 2 - k * (b.x + b.w / 2), z.y + z.h / 2 - k * (b.y + b.h / 2)).scale(k));
}
// Readability when zooming. Close up: first name, SURNAME, dates, marriages. When the dates would go below ~9 px on screen,
// dates and marriages fade and first name and SURNAME grow to fill the tiles with the same margins: shared
// size G.fl (--fpr), capped per tile (--fm, CSS min()). When almost all would go below 6.5 px on screen,
// the shapes alone.
// Siblings label: SIBS_PX on screen as long as it fits between the rows (13.5 px in the tree at most);
// further away it shrinks with the tree, then fades below MINI_PX: the yellow band is enough.
const K_DATES = .86, MINI_PX = 6.5, SIBS_PX = 9.5; let fprActu = null, currentSibs = null;
function applyChange() {
  world.style.transform = `translate(${T.x}px,${T.y}px) scale(${T.k})`;
  const far = T.k < K_DATES, fpr = far ? G.fl : F.pr, veryFar = far && T.k * G.fBottom < MINI_PX;
  if (fpr !== fprActu) { fprActu = fpr; view.style.setProperty('--fpr', fpr + 'px'); }
  const sibs = Math.round(2 * Math.min(13.5, Math.max(8, SIBS_PX / T.k))) / 2;
  if (sibs !== currentSibs) { currentSibs = sibs; view.style.setProperty('--sibF', sibs + 'px'); }
  view.classList.toggle('without-sibs', T.k * sibs < MINI_PX);
  view.classList.toggle('far', far); view.classList.toggle('very-far', veryFar);
  // "Centre" button of the tile: 24 px on screen, without exceeding half the tile when moving away
  view.style.setProperty('--kc', Math.min(1 / T.k, G.H / 2 / 24));
  refreshThumbs(far);
  labelsC();
  if (viewMode === 'couples' && LC) {
    // The "+" flaps stick out 28 px above the tiles
    const x = n => T.x + T.k * pos(n)[0], dw = T.k * G.W / 2, band = folk.offsetWidth, [l, r] = d3.extent(LC.nodes, x);
    const seen = LC.nodes.filter(n => x(n) + dw > band && x(n) - dw < zoneC.offsetWidth);
    refreshTreeTitle({ l: l - dw, r: r + dw, topY: HEIGHT() + Math.min(...seen.map(n => T.y + T.k * (pos(n)[1] - G.H / 2 - (n.moreA ? 28 : 0)))), near: T.k > 1.15, band });
  }
}
// Generation band: name of the cohort from the median year of birth of the row
const COHORTS = [[tr('Generation Alpha'), tr('Alpha'), tr('born since 2013')], [tr('Generation Z'), tr('Gen Z'), tr('born 1997-2012')], [tr('Generation Y'), tr('Gen Y'), tr('born 1981-1996')],
  [tr('Generation X'), tr('Gen X'), tr('born 1965-1980')], [tr('Baby boomers'), tr('Boomers'), tr('born 1946-1964')], [tr('Silent Generation'), tr('Silent'), tr('born 1928-1945')],
  [tr('Greatest Generation'), tr('Greatest Gen.'), tr('born 1901-1927')], [tr('Lost Generation'), tr('Lost'), tr('born 1883-1900')]]; // in the order of STARTS (js/cohorts.js)
const medians = nodes => mediansBy(nodes, yearC);
function cohorts() {
  const gs = [...new Set(LC.nodes.map(n => n.g))].sort((a, b) => a - b), med = medians(LC.nodes), knownList = [...med.keys()];
  return new Map(gs.map(g => {
    let m = med.get(g);
    if (!m && knownList.length) { const g0 = knownList.reduce((a, b) => Math.abs(b - g) < Math.abs(a - g) ? b : a); m = { y: med.get(g0).y + (g - g0) * 30, is: true }; }
    if (!m) return [g, null];
    const c = COHORTS[cohortOf(m.y)], r = Math.round(m.y / 10) * 10;
    return [g, c ? { name: c[0], short: c[1], subText: (m.is ? '≈ ' : '') + c[2] } : { name: tr('Born around {0}', r), short: `≈ ${r}`, subText: m.is ? tr('estimated years') : '' }];
  }));
}
// Created with the tree, then only moved: recreated at each movement, they would lose the click and the focus
function createLabelsC() {
  const short = phone();
  folk.innerHTML = [...LC.cohorts].filter(x => x[1]).map(([g, c]) => { const t = esc(`${tr('Centre the tree on this generation: {0}', c.name)}${c.subText ? `, ${c.subText}` : ''}`);
    return `<button type="button" class="${g === 0 ? 'c' : ''}" data-g="${g}" title="${t}" aria-label="${t}"><b>${short ? c.short : esc(c.name)}</b>${c.subText && !short ? `<small>${esc(c.subText)}</small>` : ''}</button>`; }).join('');
  folk.querySelectorAll('button').forEach(b => b.onclick = e => { e.stopPropagation(); frameRow(+b.dataset.g); });
}
function labelsC() {
  if (!LC) return;
  const step = T.k * G.gp, h = zoneC.clientHeight;
  folk.classList.toggle('tight', step < 64);
  for (const b of folk.children) { const y = T.y + step * b.dataset.g; b.style.top = y + 'px'; b.style.visibility = step < 30 || y < -20 || y > h + 20 ? 'hidden' : ''; }
}
// A generation in the middle of the screen: the whole row if its first names stay readable, otherwise the part closest
// to what was being looked at. Neither the centre of the tree nor the selection changes.
function frameRow(g) {
  const ns = LC.nodes.filter(n => n.g === g); if (!ns.length) return;
  const b = box(ns), z = zone(), k = Math.max(fitted(b), Math.min(READABLE / G.fBottom, KMAX()));
  let x = b.x + b.w / 2;
  if (b.w * k > z.w + 1) {
    const seenX = (z.x + z.w / 2 - T.x) / T.k, half = z.w / 2 / k;
    const pres = ns.map(n => pos(n)[0]).reduce((a, c) => Math.abs(c - seenX) < Math.abs(a - seenX) ? c : a);
    x = Math.min(b.x + b.w - half, Math.max(b.x + half, pres));
  }
  goTo(zoomC.transform, d3.zoomIdentity.translate(z.x + z.w / 2 - k * x, z.y + z.h / 2 - k * g * G.gp).scale(k));
}
// Flaps at the edge of the tiles: "+12" unfolds the branch beyond what is shown, "−" folds it,
// "↪" leads to the same branch already drawn elsewhere (pedigree collapse).
// Above a tile: in the middle. Below: left of the couple's node, because the date and place of the marriage are written on its right
// (likewise left of the line of a single parent); in the middle of the tile if nothing leaves from it. A place taken: the next one, further left.
const LANG = { l: 36, m: 22, h: 22, gap: 6, node: 14 }; // node: clickable area of the node, from the centre to the edge
function flaps() {
  const taken = LC.links.filter(l => l.by.length === 2).map(l => { const x = middleX(l), y = l.by[0].g * G.gp + G.H / 2 + G.b; return [x - LANG.node, y - LANG.node, x + 10 + G.W, y + G.gg - G.b - 14]; });
  const free = r => !taken.some(p => r[0] < p[2] && r[2] > p[0] && r[1] < p[3] && r[3] > p[1]);
  function place(n, sg, l) {
    const [x, y] = pos(n); if (sg < 0) return [x - l / 2, y - G.H / 2 - LANG.gap - LANG.h];
    const topY = y + G.H / 2 + G.b + 3, xs = LC.links.filter(k => k.by.includes(n)).map(middleX).sort((a, b) => a - b);
    const trials = xs.length ? [0, 1, 2].flatMap(i => xs.map(v => [v - LANG.node - i * (LANG.gap + LANG.l) - l, topY])) : [[x - l / 2, y + G.H / 2 + LANG.gap]];
    const p = trials.find(([a, b]) => free([a, b, a + l, b + LANG.h])) || trials[0];
    taken.push([p[0], p[1], p[0] + l, p[1] + LANG.h]); return p;
  }
  const single = (n, sg, l, cls, data, text, inside) => { const [x, y] = place(n, sg, l);
    return `<button type="button" class="vc-more${cls}" ${data} style="left:${x}px;top:${y}px" title="${text}" aria-label="${esc(P.get(n.id).firstName || '')}${tr(': ')}${text}">${inside}</button>`; };
  let html = '';
  for (const n of LC.nodes) {
    for (const [c, nb, sg] of [['a', n.moreA, -1], ['d', n.moreD, 1]]) if (nb)
      html += single(n, sg, LANG.l, '', `data-key="${c}:${n.id}" data-k="${n.k}"`, tr('Show {0} more {1}', nb, c === 'a' ? tr('ancestors') : tr('descendants')), `<span>+${nb}</span>`);
    for (const [c, yes, sg] of [['a', n.lessA, -1], ['d', n.lessD, 1]]) if (yes)
      html += single(n, sg, LANG.m, ' vc-less', `data-less="${c}:${n.id}"`, tr('Collapse this branch'), '<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 5h7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>');
    if (n.crossRef) html += single(n, n.direction === 'a' ? -1 : 1, LANG.l, ' vc-cross-ref', `data-to="${n.crossRef.k}"`, tr('{0} already shown elsewhere in the tree: go there', n.direction === 'a' ? tr('Ancestors#all') : tr('Descendants')), '<span>↪</span>');
  }
  return html;
}
function build() {
  LC = layOut(centre); G = dimensions(LC.nodes, LC.links); LC.cohorts = cohorts(); fprActu = null; createLabelsC();
  let html = '';
  for (const n of LC.nodes) {
    const p = P.get(n.id), [x, y] = pos(n), d = lifeText(p), f = shapeC(p);
    html += `<button type="button" class="vc-t ${f}${n.id === centre ? ' centre' : ''}" data-k="${n.k}" style="left:${x - G.W / 2}px;top:${y - G.H / 2}px;width:${G.W}px;height:${G.H}px;padding:0 ${PAD[f]}px;--fm:${G.fm.get(n.id)}px" aria-label="${esc(name(p))}${d ? ', ' + esc(d) : ''}"><b>${esc(p.firstName || name(p))}${DOUBTFUL.has(p.id) ? ` <span class="doubt" title="${tr('Some facts are to be checked: see the profile')}">?</span>` : ''}</b>${p.surname ? `<span class="n">${esc(p.surname)}</span>` : ''}${d ? `<span class="d date">${esc(d)}</span>` : ''}${photosOf(p).length ? `<img class="vc-photo" src="${photosOf(p)[0].file}" alt="" draggable="false" decoding="async" hidden>` : ''}</button>`;
    html += CORR.icon(p, x + G.W / 2 - 5, y + G.H / 2 - 3);
  }
  // Node of each couple (opens the marriage), with date, place and flag of the country below
  LC.links.forEach((l, i) => {
    if (l.by.length !== 2) return;
    const [x0] = pos(l.by[0]), [x1, y] = pos(l.by[1]), xn = (x0 + x1) / 2, yn = y + G.H / 2 + G.b, inf = unionInfo(l.u), kin = PARENTS_OF_UNION.get(l.u.id);
    const lib = `${tr('{0} of {1}', l.u.marriage || l.u.divorce || !(l.u.unmarried || l.u.separation) ? tr('Marriage') : tr('Union'), l.by.map(n => name(P.get(n.id))).join(AND))}${inf ? ', ' + [inf.when, inf.whereAt].filter(Boolean).join(', ') : ''}${kin ? `, ${kin.word}` : ''}`;
    html += `<button type="button" class="vc-node" data-u="${l.u.id}" data-l="${i}" style="left:${xn}px;top:${yn}px" aria-label="${esc(lib)}" title="${esc(lib)}"><i></i></button>`;
    if (inf || kin) html += `<span class="vc-um" data-u="${l.u.id}" data-l="${i}" style="left:${xn + 10}px;top:${yn + 5}px;max-width:${G.W}px">${inf?.country ? `<i class="flag" style="--flag:${COUNTRIES[inf.country]?.flag || '#c3c9c3'}" title="${esc(countryName(inf.country))}"></i>` : ''}<span>${[kin && `<em>${esc(kin.word)}</em>`, inf?.when && `<span class="date">${esc(inf.when)}</span>`, inf?.whereAt && esc(inf.whereAt)].filter(Boolean).join('<br>')}</span></span>`;
  });
  // Children of the same couple: a label on their shared line, halfway between the first and the last (the couple itself has its round node under its tiles)
  LC.links.forEach((l, i) => { if (l.kids.length > 1) html += `<span class="vc-sibs" data-l="${i}" style="left:${siblingsMiddle(l.kids)}px;top:${(l.by[0].g + 1) * G.gp - G.H / 2 - G.b}px">${siblingsWord(l.kids)}</span>`; });
  html += flaps();
  tileEls.innerHTML = html;
  thumbs = [...tileEls.querySelectorAll('.vc-photo')].map(img => { const tileEl = img.parentElement; return { img, tileEl, id: LC.nodes[+tileEl.dataset.k].id, places: new Map(), state: '' }; });
  tileEls.querySelectorAll('.vc-t').forEach(b => {
    b.onclick = e => { e.stopPropagation(); const id = LC.nodes[+b.dataset.k].id;
      lastClick = e.detail ? { id, t: e.timeStamp, x: e.clientX, y: e.clientY, newOne: sel !== id } : null;
      toggleSel('p', id, () => openPerson(id, false), e, DOUBLE_MS); };
  });
  CORR.wire(tileEls);
  tileEls.querySelectorAll('.vc-cross-ref').forEach(b => b.onclick = e => { e.stopPropagation(); const n = LC.nodes[+b.dataset.to]; frameTo([n, ...(LC.parentLink.get(n.k)?.by || []), ...LC.links.filter(l => l.by.includes(n)).flatMap(l => [...l.by, ...l.kids])]); });
  tileEls.querySelectorAll('.vc-more[data-key]').forEach(b => b.onclick = e => { e.stopPropagation(); unfold(b.dataset.key, LC.nodes[+b.dataset.k].id); });
  tileEls.querySelectorAll('.vc-less').forEach(b => b.onclick = e => { e.stopPropagation(); closeAgain(b.dataset.less); });
  tileEls.querySelectorAll('.vc-node, .vc-um').forEach(b => b.onclick = e => { e.stopPropagation(); toggleSel('u', b.dataset.u, () => openUnion(b.dataset.u), e); });
  drawPath(); applyChange();
}
// Middle of the couple (or of the single parent) from which the line of the children goes down
const middleX = l => { const xs = l.by.map(n => pos(n)[0]); return xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : pos(l.kids[0])[0]; };
const siblingsMiddle = ns => { const xs = ns.map(n => pos(n)[0]); return (Math.min(...xs) + Math.max(...xs)) / 2; };
const siblingsWord = ns => { const sx = ns.map(n => P.get(n.id).sex); return sx.every(x => x === 'F') ? tr('sisters') : sx.every(x => x === 'M') ? tr('brothers') : ns.length === 2 && sx.includes('M') && sx.includes('F') ? tr('brother and sister') : tr('brothers and sisters'); };
// Lines of a union, in pieces so as to highlight a part: bracket of the couple, stem, one branch per child.
// Couple: sharp-angled bracket BELOW the tiles. Brothers and sisters: wide band and round corners ABOVE the tiles.
function drawPath() {
  const h = sel ? lineage(sel) : selU ? lineageU(selU) : null, unionsH = new Set();
  // The centre is chosen: the line to the person of "Who are you?" is highlighted too
  const L = sel && atCentre(sel) && LC.line || [], followed = (a, b) => { const i = L.indexOf(a.id); return i >= 0 && (L[i + 1] === b.id || (i > 0 && L[i - 1] === b.id)); };
  let bands = '', bandsH = '', backdrop = '', above = '';
  LC.links.forEach((l, i) => {
    const P2 = l.by.map(pos), yp = (l.by[0] || l.kids[0]).g * G.gp, bottom = yp + G.H / 2, e = bottom + G.b;
    const xn = middleX(l);
    const f = yp + G.gp - G.H / 2 - G.b; // a cousin's partner from another generation is lower than their siblings: longer line
    const hk = l.kids.map(k => !!h && (h.link(l, k) || l.by.some(p => followed(p, k)))), hc = !!h && (hk.some(Boolean) || (l.by.length === 2 && followed(...l.by)) || l.by.some(n => n.id === sel) || l.u.id === selU);
    if (hc) unionsH.add(i);
    const sep = l.u.separation || l.u.divorce ? ' sep' : '';
    const t = (x, d) => { const s = `<path class="l${x ? ' h' : ''}${sep && d.c ? sep : ''}${d.f ? ' fr' : ''}" d="${d.d}"/>`; if (x) above += s; else backdrop += s; };
    // Marriage between relatives: the line of the couple is doubled
    if (P2.length === 2) t(hc, { d: `M${P2[0][0]},${bottom}V${e}H${P2[1][0]}V${bottom}${PARENTS_OF_UNION.get(l.u.id) ? `M${P2[0][0] + 4},${bottom}V${e - 4}H${P2[1][0] - 4}V${bottom}` : ''}`, c: 1 });
    else if (P2.length === 1) t(hc, { d: `M${P2[0][0]},${bottom}V${e}` });
    if (l.kids.length) {
      t(hk.some(Boolean), { d: `M${xn},${e}V${f}` });
      const kx = l.kids.map(k => pos(k)[0]), R = 9;
      const ds = kx.map((x, j) => { const w = Math.min(R, Math.abs(x - xn)), c = Math.sign(x - xn); return `M${xn},${f}H${x - c * w}Q${x},${f} ${x},${f + w}V${pos(l.kids[j])[1] - G.H / 2}`; });
      // A single path per state: on top of each other, the lines of each child would thicken and eat into the yellow
      for (const x of [false, true]) { const d = ds.filter((_, j) => hk[j] === x).join(''); if (d) t(x, { d, f: kx.length > 1 }); }
      // The band follows the same path, to the tile of each brother and sister (a single path: no extra thickness)
      // Highlighted: same thickness as at rest, stronger yellow and thin dark line (.fr), on the highlighted path only
      if (kx.length > 1) { bands += `<path class="sibs" d="${ds.join('')}"/>`;
        const dh = ds.filter((d, j) => hk[j]); if (dh.length) bandsH += `<path class="sibs h" d="${dh.join('')}"/>`; }
    }
  });
  links.innerHTML = bands + backdrop + bandsH + above;
  view.classList.toggle('lineage', !!h);
  tileEls.querySelectorAll('.vc-node, .vc-um, .vc-sibs').forEach(x => x.classList.toggle('h', unionsH.has(+x.dataset.l)));
  tileEls.querySelectorAll('.vc-t').forEach(t => { const id = LC.nodes[+t.dataset.k].id;
    t.classList.toggle('sel', id === sel); t.setAttribute('aria-pressed', id === sel); t.classList.toggle('h', !!h && (h.topY.has(id) || h.bottom.has(id) || L.includes(id))); t.classList.toggle('h2', !!h && h.allies.has(id)); });
  centreButton();
}
// Small button in the top right corner of the chosen tile, if it is not already the centre: the same as a double-click
// Without known parents, siblings or children (centrable, js/layout.js), the tree centred on the person would show only them and their partners:
// it is not offered, and if it must be shown (search, other view), it is centred on the partner who has a family.
// Nor if the tree centred on them would show nobody more than what is already shown.
const toCentre = id => id !== centre && centrable(id) && brings(id);
function brings(id) {
  if (!LC) return true;
  const m = LC.contributions ||= new Map();
  if (!m.has(id)) { const there = new Set(LC.nodes.map(n => n.id)), keys = new Set(young(id, new Set()).map(x => 'd:' + x));
    m.set(id, layOutC(id, { opened: keys, allUnfolded, siblingGroups, line: lineTo(id) }).nodes.some(n => !there.has(n.id))); }
  return m.get(id);
}
const usefulCentre = id => centrable(id) ? id : (unionsOf.get(id) || []).flatMap(u => u.partners).find(x => x !== id && P.has(x) && centrable(x)) || id;
// At the centre, or a partner without known family of the person at the centre
const atCentre = id => id === centre || usefulCentre(id) === centre;
const centreLabel = id => tr('Centre the tree on {0}', P.get(id).firstName || name(P.get(id)));
function centreButton() {
  tileEls.querySelectorAll('.vc-center').forEach(b => b.remove());
  sheet.querySelector('.centreOn-c')?.remove(); sheet.classList.remove('a-center');
  if (!sel || !toCentre(sel)) return;
  profileButton(sel);
  const id = sel, t = esc(centreLabel(id));
  for (const n of LC.nodes) if (n.id === id) {
    const [x, y] = pos(n);
    tileEls.querySelector(`.vc-t[data-k="${n.k}"]`).insertAdjacentHTML('afterend', `<button type="button" class="vc-center" style="left:${x + G.W / 2 - 5}px;top:${y - G.H / 2 + 3}px" aria-label="${t}" title="${t} ${tr('(or double-click the tile)')}">${viewIcon('tree', 13)}</button>`);
  }
  // A double-click on the button does no more than a click: the second one, the tree having slid, would land elsewhere
  tileEls.querySelectorAll('.vc-center').forEach(b => b.onclick = e => { e.stopPropagation(); clearTimeout(deselectOthers);
    lastClick = e.detail ? { id, t: e.timeStamp, x: e.clientX, y: e.clientY, newOne: true } : null; centreAt(id); });
}
// The same in the profile: subtle icon left of the cross
function profileButton(id) {
  if (sheetId !== id) return;
  const t = centreLabel(id);
  sheet.querySelector('.close')?.insertAdjacentHTML('afterend', `<button type="button" class="centreOn-c" aria-label="${esc(t)}" title="${esc(t)} ${tr('(double-click the tile)')}">${viewIcon('tree')}</button>`);
  sheet.classList.add('a-center');
  sheet.querySelector('.centreOn-c')?.addEventListener('click', () => centreAt(id));
}
// Lineage of x: their ancestors and descendants; the partners along the path stay sharp
function lineage(x) {
  const topY = new Set(), bottom = new Set(), allies = new Set();
  (function m(id) { topY.add(id); const u = unionParents.get(id); u && u.partners.forEach(m); })(x);
  (function d(id) { bottom.add(id); (unionsOf.get(id) || []).forEach(u => unionChildren(u).forEach(d)); })(x);
  const link = (l, k) => (topY.has(k.id) && unionParents.get(k.id) === l.u) || (k.id !== x && bottom.has(k.id) && l.by.some(n => bottom.has(n.id)));
  for (const l of LC.links) if (l.kids.some(k => link(l, k)) || l.by.some(n => n.id === x)) l.by.forEach(n => allies.add(n.id));
  return { topY, bottom, allies, link };
}
// A chosen marriage: the couple and their children
function lineageU(uid) { const u = UNIONS.get(uid); return { topY: new Set(u.partners), bottom: new Set(), allies: new Set(unionChildren(u)), link: l => l.u.id === uid }; }
// The chosen person, or one of the spouses of the chosen marriage, otherwise the centre
const chosen = () => sel || (selU && UNIONS.get(selU).partners.find(x => LC.nodes.some(n => n.id === x))) || centre;
// Keep a person on screen without changing the zoom
function visible(id) { const n = LC.nodes.find(x => x.id === id); if (n) reveal(...pos(n)); }
// A marriage: its node, with the date and place
function visibleUnion(uid) { const l = LC.links.find(x => x.u.id === uid && x.by.length === 2); if (l) reveal(middleX(l) + G.W / 2, l.by[0].g * G.gp + G.H / 2 + G.b); }
function reveal(x, y) {
  const z = zone(), sx = T.x + T.k * x, sy = T.y + T.k * y, mw = T.k * G.W / 2 + 8, mh = T.k * G.H / 2 + 8;
  const dx = sx - mw < z.x ? z.x - (sx - mw) : sx + mw > z.x + z.w ? z.x + z.w - (sx + mw) : 0;
  const dy = sy - mh < z.y ? z.y - (sy - mh) : sy + mh > z.y + z.h ? z.y + z.h - (sy + mh) : 0;
  if (dx || dy) goTo(zoomC.translateBy, dx / T.k, dy / T.k);
}
// Rebuild while keeping a person at the same spot on screen, then frame
function rebuild(id, next) {
  const n0 = LC?.nodes.find(n => n.id === id), screen = n0 && [T.x + T.k * pos(n0)[0], T.y + T.k * pos(n0)[1]], k0 = T.k;
  build();
  const n = LC.nodes.find(x => x.id === id);
  if (screen && n) d3.select(view).interrupt().call(zoomC.transform, d3.zoomIdentity.translate(screen[0] - k0 * pos(n)[0], screen[1] - k0 * pos(n)[1]).scale(k0));
  next?.();
}
// "All siblings" also opens the children of generations Y, Z and Alpha: the cousins, nephews and nieces. A brother or sister opens
// if the row of their children is of these generations, or if one of them was born since 1981; higher up, the branches are left to open one by one.
// To be called when the centre or the siblings change; then each branch folds again with its "−".
const YOUNG = STARTS[2]; // start of generation Y
function young(c, already) {
  if (!siblingGroups) return [];
  let med = null;
  const row = (g, L) => { med ||= medians(L.nodes); return med.get(g)?.y ?? (med.has(g - 1) ? med.get(g - 1).y + 30 : 0); };
  const year = id => YEARS.get(id)?.year ?? yearOfId(id) ?? 0;
  return branchesC(c, { opened: already, allUnfolded }, (n, L) => { const children = (unionsOf.get(n.id) || []).flatMap(unionChildren);
    return children.length > 0 && (row(n.g + 1, L) >= YOUNG || children.some(e => year(e) >= YOUNG)); });
}
function openYoung() {
  const ids = young(centre, opened); if (!ids.length) return;
  // Before the branches already opened by hand, which keep priority
  const before = [...opened]; opened.clear(); [...ids.map(x => 'd:' + x), ...before].forEach(x => opened.add(x));
}
// swapIn: the first click of the double-click has already noted a step, the centring completes it
function centreAt(id, swapIn = false) {
  if (!P.has(id)) return;
  if (swapIn) noteDown(true);
  opened.clear(); centre = focusCouples = id; openYoung();
  rebuild(id, () => frameTo(fourOf(id)));
  openPerson(id, false);
}
function unfold(key, id) {
  // Brother or sister of an ancestor: the last branch opened takes the edge of the tree, those that no longer fit there fold again.
  // If a marriage between relatives prevents it from opening there, the tree is centred on the person.
  // On the line to "Who are you?", there is no room to open a branch: the tree is centred on the person too.
  const { refused } = layOutC(centre, { opened: new Set([...opened, key]), allUnfolded, siblingGroups, line: LC.line });
  if (LC.nodes.some(n => n.id === id && n.line && !n.copy)) return centreAt(id);
  if (key[0] === 'd' && refused.includes(id)) return centreAt(id);
  opened.add(key); refused.forEach(x => opened.delete('d:' + x)); noteDown(true);
  rebuild(id, () => {
    // Up to three generations of the branch, as long as the first names stay readable; too wide, the tree stays where it is
    const n = LC.nodes.find(x => x.id === id);
    for (const prof of [3, 2, 1]) {
      const nv = [n];
      (function f(m, d) { if (!d) return; for (const l of LC.links) { if (key[0] === 'a' && l.kids.includes(m)) l.by.forEach(p => { nv.push(p); f(p, d - 1); }); if (key[0] === 'd' && l.by.includes(m)) l.kids.forEach(k => { nv.push(k); f(k, d - 1); }); } })(n, prof);
      if (fitted(box(nv)) * F.pr >= READABLE) return frameTo(nv);
    }
    visible(id);
  });
}

// Folding a branch: the person stays at the same spot on screen; what was open further on is forgotten
function closeAgain(key) {
  opened.delete(key); forgetTiles(); noteDown(true);
  rebuild(key.slice(2), () => visible(key.slice(2)));
}
function forgetTiles() { const seen = new Set(layOut(centre).nodes.map(n => n.id)); for (const x of [...opened]) if (!seen.has(x.slice(2))) opened.delete(x); }

// --- Connections with the rest of the site ---
// Centre the tree on a person (Couples tab, "Back to you", address #couples/person/…)
renderCouples = id => {
  if (!P.has(id)) id = anchor;
  if (!zoneC.clientWidth) { centre = focusCouples = usefulCentre(id); return; }
  opened.clear(); centre = focusCouples = usefulCentre(id); openYoung(); sel = sheetId && P.has(sheetId) ? sheetId : null; selU = unionId;
  if (sel && sel !== id && !layOut(centre).nodes.some(n => n.id === sel)) sel = null;
  build(); frameTo(fourOf(sel || id));
};
stateC = () => ({ c: centre, o: [...opened], d: allUnfolded, f: siblingGroups });
// Going back to a step: same centre, same unfolded branches (d: all generations, f: all siblings); the selection is then restored by restoreView()
restoreViewC = ({ c, o = [], d = false, f = false, s }) => {
  if (LC && c === centre && d === allUnfolded && f === siblingGroups && o.length === opened.size && o.every(x => opened.has(x))) return;
  opened.clear(); o.forEach(x => opened.add(x)); centre = focusCouples = c; sel = selU = null;
  allUnfolded = d; siblingGroups = f; refreshUnfold(); build();
  if (d && !s) frameTo(LC.nodes); else frameTo(fourOf(s?.t === 'p' && LC.nodes.some(n => n.id === s.id) ? s.id : c));
};
openC = id => { if (usefulCentre(id) !== centre || !LC) renderCouples(id); openPerson(id, false); };
// Called by openPerson in the Couples view: select (if the person is shown), otherwise recentre the tree on them
let sheetWas = false;
// Called by openUnion: the marriage takes the place of the chosen person; if neither spouse is shown, the tree goes to one of them
selectionUC = uid => {
  const cs = UNIONS.get(uid).partners.filter(x => P.has(x)); sel = null; selU = uid;
  if (cs.length && !(LC && LC.nodes.some(n => cs.includes(n.id)))) { opened.clear(); centre = focusCouples = usefulCentre(cs[0]); openYoung(); build(); frameTo(fourOf(cs[0])); }
  else if (LC) { drawPath(); setTimeout(() => visibleUnion(uid), 30); }
};
selectionC = id => {
  selU = null;
  if (!LC || !LC.nodes.some(n => n.id === id)) { opened.clear(); centre = focusCouples = usefulCentre(id); openYoung(); sel = id; build(); frameTo(fourOf(id)); }
  else { sel = id; drawPath(); }
  // The profile has just opened: on a phone it covers the bottom, the four generations are reframed above it
  const open = document.body.classList.contains('sheet-open') || sheet.classList.contains('open');
  if (phone() && !sheetWas) setTimeout(() => frameTo(fourOf(id)), 30); else if (performance.now() - frameA > 300) setTimeout(() => visible(id), 30);   // not while the tree is being framed
  sheetWas = true;
  return open;
};
// The profile closes: no more highlighted lineage; the tree stays where it is
afterPanelC = () => {
  if (!LC) return;
  sel = selU = siblingsU = null; sheetWas = false; drawPath(); clearBranch();
};
// A group of siblings chosen in the figures (js/stats-view.js): the tree goes to one of the parents, framed on the couple and all their children
let siblingsU = null;
siblingsC = uid => {
  const cs = UNIONS.get(uid).partners.filter(x => P.has(x)), id = cs.find(x => unionParents.has(x) && centrable(x)) || usefulCentre(cs[0]);
  if (!LC || centre !== id) { opened.clear(); centre = focusCouples = id; openYoung(); }
  sel = null; selU = siblingsU = uid; build(); reframeC();
};
// What the tree shows by default: the chosen group of siblings, otherwise four generations around the chosen person
function reframeC() {
  const l = selU && selU === siblingsU && LC.links.find(x => x.u.id === selU && x.kids.length); if (!l) return frameTo(fourOf(chosen()));
  // The first names stay readable: if the children are too many for the screen, those around their parents
  frameA = performance.now();
  const b = box([...l.by, ...l.kids]), z = zone(), k = Math.max(fitted(b), Math.min(READABLE / G.fBottom, KMAX())), half = z.w / 2 / k;
  const x = b.w * k > z.w + 1 ? Math.min(b.x + b.w - half, Math.max(b.x + half, middleX(l))) : b.x + b.w / 2;
  goTo(zoomC.transform, d3.zoomIdentity.translate(z.x + z.w / 2 - k * x, z.y + z.h / 2 - k * (b.y + b.h / 2)).scale(k));
}
refitC = () => { if (LC) reframeC(); };
// Double-click on a tile: recognised by time and spot, not by element. The first click opens the profile,
// the tree slides and its tiles are recreated: the second click often lands on another tile, or in an empty area.
// Likewise in an empty area (d.empty): the first click closes the profile and the tree is reframed.
view.addEventListener('click', e => {
  const d = lastClick; lastClick = null;
  if (!d || !e.detail || e.timeStamp - d.t > DOUBLE_MS || Math.hypot(e.clientX - d.x, e.clientY - d.y) > CLICK_PX) return;
  e.stopPropagation(); clearTimeout(deselectOthers); if (d.empty) backToStart(d.closePanel); else if (d.id === centre || toCentre(d.id)) centreAt(d.id, d.newOne);
}, true);
// Double-click in an empty area: back to the person chosen on the home page, tree folded; if already there, everything unfolds.
// If the first click closed a profile, it already noted a step: it is completed
function backToStart(swapIn) {
  if (!allUnfolded && !siblingGroups && centre === usefulCentre(anchor) && !opened.size) {
    // Profile closed by the first click: the area has widened, the delayed reframing on four generations is avoided
    clearTimeout(waiting); toReframe = false; sizeBefore = `${zoneC.clientWidth}x${zoneC.clientHeight}`;
    return toggleAll();
  }
  allUnfolded = siblingGroups = false; refreshUnfold(); renderCouples(anchor); noteDown(swapIn);
}
// Click in an empty area (not a drag): deselect
let press = null;
view.addEventListener('pointerdown', e => press = [e.clientX, e.clientY]);
view.addEventListener('click', e => { if (viewMode !== 'couples' || e.target.closest('button') || !press || Math.hypot(e.clientX - press[0], e.clientY - press[1]) > CLICK_PX) return;
  const closePanel = !!(sheetId || unionId);
  if (e.detail) lastClick = { empty: true, closePanel, t: e.timeStamp, x: e.clientX, y: e.clientY };
  if (closePanel) closeSheet(); });
function refreshUnfold() {
  unfoldState(ctl, 'unfold', allUnfolded, tr('All generations'), allUnfolded ? tr('Collapse the generations') : tr('Show all known generations'));
  unfoldState(ctl, 'siblingGroups', siblingGroups, tr('All siblings'), siblingGroups ? tr('Collapse brothers and sisters') : tr('Show the brothers and sisters of every ancestor, the partners of the living, and the cousins of Generations Y, Z and Alpha'));
}
// Unfolds or folds the current tree, without changing its centre
function toggleAll() {
  const free = !sheet.classList.contains('open');
  allUnfolded = !allUnfolded; if (!allUnfolded) { opened.clear(); openYoung(); }
  refreshUnfold(); build();
  frameTo(free && !allUnfolded ? fourOf(centre) : LC.nodes);
  noteDown(true); // unfolding in place completes the current step
}
// Brothers and sisters of each ancestor shown (uncles, aunts, great-uncles…), with the partners of the living and the children of recent generations; kept when the centre changes
function toggleAllSiblingsC() {
  const free = !sheet.classList.contains('open');
  siblingGroups = !siblingGroups;
  if (siblingGroups) openYoung();
  else { // everything folds, including the branches of the centre's brothers and sisters (always shown)
    const u = unionParents.get(centre); if (u) unionChildren(u).forEach(x => { if (x !== centre) opened.delete('d:' + x); });
    forgetTiles(); }
  refreshUnfold(); build();
  frameTo(free && !siblingGroups && !allUnfolded ? fourOf(centre) : LC.nodes);
  noteDown(true);
}
// Starting view: tree of the root, folded
startC = () => { allUnfolded = siblingGroups = false; refreshUnfold(); renderCouples(root); };
ctl.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !LC) return;
  const a = b.dataset.a;
  if (a === 'more') goTo(zoomC.scaleBy, 1.4);
  else if (a === 'less') goTo(zoomC.scaleBy, 1 / 1.4);
  else if (a === 'recentre') reframeC();
  else if (a === 'everything') frameTo(LC.nodes);
  else if (a === 'unfold') toggleAll();
  else if (a === 'siblingGroups') toggleAllSiblingsC();
  else if (a === 'me') { closeSheet(); renderCouples(anchor); }
  else if (a === 'startId') startView();
});
refreshMeC = () => { meState(ctl, tr('Starting view: {0}\'s tree', KINSHIP.firstName(root)));
  // Another person at "Who are you?": the line changes
  if (LC && viewMode === 'couples') { build(); frameTo(fourOf(centre)); } else LC = null; };
refreshUnfold();
refreshMeC();
// The room changes. Window resized, or profile opened or closed just after a framing (Start, centre on…):
// sizes computed again, four generations reframed. Profile opened or closed while browsing: the tree does not move,
// except to keep on screen the person or marriage just chosen.
let waiting, sizeBefore = '', windowBefore = 0, toReframe = false;
new ResizeObserver(() => {
  if (viewMode !== 'couples' || !zoneC.clientWidth || !centre) return;
  const d = `${zoneC.clientWidth}x${zoneC.clientHeight}`; if (d === sizeBefore) return; sizeBefore = d;
  toReframe ||= !LC || innerWidth !== windowBefore || performance.now() - frameA < 300; windowBefore = innerWidth;
  clearTimeout(waiting); waiting = setTimeout(() => {
    const reframe = toReframe; toReframe = false;
    if (reframe) { build(); reframeC(); return; }
    applyChange(); if (sheetId) visible(sheetId); else if (unionId) visibleUnion(unionId);
  }, 120);
}).observe(zoneC);
document.fonts?.ready.then(() => { if (viewMode === 'couples' && centre) { build(); reframeC(); } });
// Keyboard: ↑ parents, ↓ children, ← → neighbours in the row, Enter centres the tree on the chosen person
document.addEventListener('keydown', e => {
  if (viewMode !== 'couples' || !LC || e.altKey || e.ctrlKey || e.metaKey) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
  const n = LC.nodes.find(m => m.id === chosen()); if (!n) return;
  if (e.key === 'Enter' && sel && toCentre(sel) && document.activeElement?.classList.contains('sel')) { e.preventDefault(); return centreAt(sel); }
  let c = null;
  if (e.key === 'ArrowUp') c = LC.parentLink.get(n.k)?.by[0];
  else if (e.key === 'ArrowDown') c = LC.links.find(l => l.by.includes(n) && l.kids.length)?.kids[0];
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const r = LC.nodes.filter(m => m.g === n.g).sort((a, b) => a.s - b.s); c = r[r.indexOf(n) + (e.key === 'ArrowLeft' ? -1 : 1)]; }
  else return;
  e.preventDefault();
  if (c) { openPerson(c.id, false); tileEls.querySelector(`.vc-t[data-k="${c.k}"]`)?.focus({ preventScroll: true }); }
});
}

// Chart: ↑ parent in the same branch (at the head of a branch, the parent of the other family), ↓ child on the chart,
// ← → partner placed on that side; the profile, the framing and the highlighted branch follow
document.addEventListener('keydown', e => {
  if (viewMode !== 'chart' || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
  e.preventDefault();
  const s = sheetId && (S.get(sheetId) || FR.get(sheetId));
  let target = null;
  if (!s) {
    // Nothing selected on the chart: enter through the highlighted branch (↓ its head, ↑ its last link), otherwise through the root
    const ms = focusFam ? st.filter(x => x.f === focusFam).sort((a, b) => a.y - b.y) : [];
    target = ms.length ? (e.key === 'ArrowUp' ? ms[ms.length - 1] : ms[0]).id : root;
  } else if (e.key === 'ArrowUp') {
    const ps = (parentsOf.get(s.id) || []).map(x => S.get(x)).filter(Boolean);
    target = (ps.find(x => x.f === s.f) || ps[0])?.id;
  } else if (e.key === 'ArrowDown') {
    if (!s.sibs) target = (childrenOf.get(s.id) || []).find(x => S.has(x));
  } else {
    const sg = e.key === 'ArrowLeft' ? -1 : 1;
    const cs = D.unions.filter(u => u.partners.includes(s.id)).flatMap(u => u.partners).filter(x => x !== s.id && S.has(x)).map(x => S.get(x))
      .filter(x => Math.sign(x.x - s.x) === sg).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x));
    target = cs[0]?.id;
  }
  if (target && target !== sheetId) openPerson(target);
});

// --- Start ---
document.getElementById('caption').innerHTML = `<span>${glyph('F', 'var(--legF)', 12)}${tr('woman')}</span><span>${glyph('M', 'var(--legM)', 12)}${tr('man')}</span><span><svg width="22" height="8"><path d="M1,4H21" stroke="#5b6570" stroke-width="2" stroke-dasharray="4 3"/></svg>${tr('brothers and sisters')}</span><span><svg width="22" height="8"><path d="M2,4H20" stroke="#5b6570" stroke-width="2.6" stroke-linecap="round"/></svg>${tr('couple')}</span><span title="${tr('No date of birth: year worked out from the family')}"><svg width="12" height="12" viewBox="-8 -8 16 16"><path d="${shape('M', 6)}" fill="#fff" stroke="#5b6570" stroke-width="2.4" stroke-dasharray="2.4 1.8"/></svg><span class="date estimated">≈</span>${tr('estimated year')}</span><span title="${tr('Real doubt: contradiction, link or parentage not proven')}"><b class="doubt">?</b>${tr('to be checked')}</span>`;
// --- Header information: how many (in bold), then the extent. Same construction everywhere, depending on the view and the selection ---
const plural = (n, one, des = one + 's') => `${n} ${trN(n, one, des)}`;
// Year in words for a sentence: "about 1738", "before 1700"
const yearPhrase = d => ({ '~': tr('about {0}', d.y), '<': tr('before {0}', d.y), '>': tr('after {0}', d.y) }[d.q] || String(d.y));
const readFrom = p => readDate(p.birth) || readDate(p.baptism);
const oldest = ps => ps.map(readFrom).filter(Boolean).sort((a, b) => a.y - b.y)[0];
function ancestry(id) {
  const g = new Map();
  (function climb(x, n) { for (const q of parentsOf.get(x) || []) if (P.has(q) && (g.get(q) || 0) < n) { g.set(q, n); climb(q, n + 1); } })(id, 1);
  const d = oldest([...g.keys()].map(x => P.get(x)));
  return { n: g.size, generations: Math.max(0, ...g.values()), from: d ? yearPhrase(d) : '' };
}
function headerInfo() {
  const s = currentSel, p = s?.t === 'p' ? P.get(s.id) : null;
  if (s?.t === 'o' && s.id !== ALL) { const t = TRADES.find(s.id); return [t.name, trN(t.n, '{0} person', '{0} people', t.n)]; }
  if (s?.t === 'f') {
    const m = st.filter(x => x.f === s.id), ys = m.map(x => ({ y: year.get(x.id), on: readFrom(x.p) && !readFrom(x.p).q })).filter(x => x.y).sort((a, b) => a.y - b.y);
    const said = x => x.y + (x.on ? '' : ` ${tr('approx.')}`);
    return [`${plural(m.length, 'ancestor', 'ancestors')} ${cap(s.id)}`, ys.length > 1 ? tr('from {0} to {1}', said(ys[0]), said(ys[ys.length - 1])) : ys.length ? said(ys[0]) : ''];
  }
  if (viewMode === 'map') {
    if (isHidden(p)) return [tr('Living person'), tr('places not shown')];
    if (p) {
      const ls = new Set([p.birth, p.baptism, p.death, p.burial, ...(p.events || []), ...D.unions.filter(u => u.partners.includes(p.id)).map(u => u.marriage)].map(e => e?.place).filter(l => l && geo(l)));
      const a = readFrom(p), b = readDate(p.death) || readDate(p.burial);
      const who = ` ${ofName(KINSHIP.firstName(p.id))}`;
      return [ls.size ? `${plural(ls.size, 'place of residence', 'places of residence')}${who}` : tr('No known place for {0}', KINSHIP.firstName(p.id)), a && b ? tr('from {0} to {1}', yearPhrase(a), yearPhrase(b)) : a ? tr('birth: {0}', yearPhrase(a)) : ''];
    }
    const ls = Object.keys(D.places).filter(geo);
    return [plural(ls.length, 'place', 'places'), tr('in {0}', plural(new Set(ls.map(l => D.places[l].country).filter(Boolean)).size, 'country', 'countries'))];
  }
  // The person is always named; Couples view without an open profile: the one at the centre of the tree
  const q = p || (viewMode === 'couples' ? P.get(stateC().c || anchor) : null);
  if (q) {
    const a = ancestry(q.id), who = ` ${ofName(KINSHIP.firstName(q.id))}`;
    return a.n ? [`${plural(a.n, 'ancestor', 'ancestors')}${who}`, `${tr('over {0}', plural(a.generations, 'generation', 'generations'))}${a.from ? tr(', since {0}', a.from) : ''}`] : [`${tr('No known ancestor')}${who}`, ''];
  }
  const d = oldest(st.map(x => x.p));
  return [trN(st.length, '{0} person shown', '{0} people shown', st.length), `${trN(new Set(st.map(x => x.f)).size, '{0} family', '{0} families', new Set(st.map(x => x.f)).size)}${d ? tr(', since {0}', yearPhrase(d)) : ''}`];
}
let waitingInfo = null;
function refreshInfo() {
  clearTimeout(waitingInfo);
  waitingInfo = setTimeout(() => { STATS.refresh(); const z = document.getElementById('info'); if (!z) return; const [b, t] = headerInfo(), h = `<b>${esc(b)}</b>${t ? ` <span>${esc(t).replace(/, (?:since|depuis|dal|seit) .+$/, '<i>$&</i>')}</span>` : ''}`; if (z.innerHTML !== h) z.innerHTML = h; }, 0);
}
refreshInfo();
// --- Bar of the chart ---
document.getElementById('mini').insertAdjacentHTML('beforebegin', zoomBar('ctl-chart', tr('Zoom of the lines'), tr('Bring the last opened profile back to the middle (or click an empty area)'), tr('See all the lines (or double-click an empty area, which also closes the profile)')));
document.querySelectorAll('#ctl-chart [data-a="startId"], #ctl-chart [data-a="unfold"]').forEach(b => b.remove());
const ctlP = document.getElementById('ctl-chart');
const openSiblings = () => st.every(s => hiddenOnes(s.id).every(x => FR.has(x)));
function refreshChartBar() {
  const o = openSiblings();
  unfoldState(ctlP, 'siblingGroups', o, tr('All siblings'), o ? tr('Collapse brothers and sisters') : tr('Show all brothers and sisters'));
  meState(ctlP);
}
// Folding keeps visible the selected person and that of the "You are here" marker
function foldSiblings() {
  unfoldedIds.clear(); const h = sheetId && chartHost(sheetId); if (h) unfoldedIds.add(h);
  computeSiblings(); placeMarker();
}
function toggleAllSiblings() {
  if (openSiblings()) foldSiblings();
  else {
    // The same siblings are unfolded only once, even if two of them are on the chart
    const seen = new Set(FR.keys());
    for (const s of st) { const ids = hiddenOnes(s.id); if (ids.some(x => !seen.has(x))) { unfoldedIds.add(s.id); ids.forEach(x => seen.add(x)); } }
    computeSiblings();
  }
  if (sheetId) openPerson(sheetId, false);
}
// The point of a person in the middle of the free room, at the zoom of selections (phone: zoomTel); off the chart: the closest station
function centreChart(id) {
  const g = nearestStation(id); if (!g) return frameTo(st);
  if (g.host && !FR.has(g.station)) { unfoldedIds.add(g.host); computeSiblings(); }
  const s = S.get(g.station) || FR.get(g.station); aim(s.x, s.y, zoomTel() || 1.6);
}
// Recentre: the open profile, otherwise the last one opened, otherwise the person chosen on the home page
function recentreChart() {
  if (focusTrade) return frameTrade();
  const c = currentSel && currentSel.t !== 'l' ? currentSel : selBefore;
  if (c?.t === 'p' && P.has(c.id)) return centreChart(c.id);
  if (c?.t === 'u') { const ga = (UNIONS.get(c.id)?.partners || []).map(x => S.get(x)).filter(Boolean); if (ga.length) return aimCouple(ga); }
  if (c?.t === 'f' && branchF) return frameTo(branchF);
  centreChart(anchor);
}
ctlP.addEventListener('click', e => {
  const a = e.target.closest('button')?.dataset.a, duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300;
  if (a === 'more' || a === 'less') svg.transition().duration(duration).call(zoom.scaleBy, a === 'more' ? 1.4 : 1 / 1.4);
  else if (a === 'recentre') recentreChart();
  else if (a === 'everything') frameTo(st);
  else if (a === 'siblingGroups') toggleAllSiblings();
  else if (a === 'me') { closeSheet(); closeFamily(); focusCouples = anchor; selBefore = { t: 'p', id: anchor }; centreChart(anchor); }
});
refreshChartBar();
// --- Figures and occupations of the tree (js/stats-view.js, js/trades-view.js) ---
const STATS = createStatsView({ D, P, YEARS, sheet, color, glyph, md, tabList, viewIcon, birthPlace, openSheet, closeSheet, marker: landmark1, viewNames: VIEW_NAMES, life: lifeOrLiving,
  // Couples: the tree is centred on the person
  openPerson: id => viewMode === 'couples' ? openC(id) : openPerson(id),
  highlight: highlightTrade, redrawMap: renderMap, frame: union => { if (viewMode === 'chart') frameTrade(); else if (viewMode === 'couples' && union) siblingsC(union); renderMap(); },
  view: () => viewMode, anchor: () => anchor, ancestors: () => ancestorsOf(anchor, parentsOf), onChart: id => S.has(id) || FR.has(id), reachWords: timelineWords,
  selection: () => isFigure(currentSel) ? currentSel : null, previous: () => history.state?.b,
  // swapIn: the step is completed, unless it is still waiting to be noted
  selected: (t, id, swapIn = false) => { sheetId = null; currentSel = { t, id }; noteDown(swapIn && !waitingNote); } });
const TRADES = STATS.trades;
svg.call(zoom.transform, d3.zoomIdentity);
// Starting frame: around the person chosen on the home page (their marker), otherwise the root
placeMarker();
{ const g0 = landmark ? landmark.station : root, base = S.has(g0) ? g0 : FR.get(g0)?.from || root;
  if (innerWidth <= 760) {
    // Phone: the line of the person (same family), their parents and their marker
    const fr0 = (S.get(g0) || FR.get(g0) || S.get(root)).f;
    const line = st.filter(s => s.f === fr0 || s.id === base || (parentsOf.get(base) || []).includes(s.id)); if (FR.has(g0)) line.push(FR.get(g0));
    frameTo(line, 0);
  } else frameTo(landmark ? startStations() : st, 0); }
// Address of a step (shared link, page reloaded): it is opened again; otherwise the starting state becomes the first step
// (the state kept by the browser, if it matches the address, also gives the centre of the tree)
{ const h0 = history.state, e0 = h0?.v && address(h0) === location.hash ? h0 : readAddress(location.hash); if (e0) restoreView(e0); history.replaceState(currentState(), '', e0 ? address(currentState()) : location.pathname + location.search); }
addEventListener('resize', () => labels(d3.zoomTransform(svg.node())));

// --- "Who are you?" screen: on the first visit (without a step address), then through the badge of the header ---
// (created here if an old cached index.html does not have it yet)
const meBadge = document.getElementById('me') || (() => { const b = document.createElement('button'); b.type = 'button'; b.id = 'me'; b.className = 'me';
  document.querySelector('.bar').insertBefore(b, document.querySelector('.bar .searchBox')); return b; })();
function refreshBadge() {
  const p = me?.id && P.get(me.id);
  // The first name in full; on a phone, its initial in the shape and colour of the station (full name for screen readers)
  const pr = p ? KINSHIP.firstName(p.id) : '';
  meBadge.innerHTML = p ? `${glyph(p.sex, color(fam(p)), 11, true)}<span class="me-name">${esc(pr)}</span><b class="me-ini" aria-hidden="true">${esc(pr.charAt(0))}</b>` : `<span class="me-name">${tr('Who are you?')}</span><b class="me-ini" aria-hidden="true">?</b>`;
  meBadge.style.setProperty('--k', p ? color(fam(p)) : 'var(--ink)'); meBadge.dataset.sex = p?.sex || '';
  meBadge.classList.toggle('withRest', !!p);
  meBadge.title = p ? tr('{0}: {1}. Change person', me.you ? tr('You') : tr('From'), KINSHIP.firstName(p.id)) : tr('Find your place in the tree');
}
function pickMe(m) {
  if (LI.active) closeSheet();
  me = m; saveMe(m);
  applyMe(); reach = 'ancestors'; openCountry = null; refreshBadge(); closeHome(); placeMarker();
  refreshMeC?.(); refreshChartBar(); refreshInfo();
  // Starting point: the profile of the chosen person, their branches highlighted on the chart
  if (m.id) { closeFamily(); openPerson(m.id); } else if (sheetId) openPerson(sheetId, false);
  else renderMap();
}
let home = null;
function openHome() {
  if (home) return;
  // The kinship without its detail after the comma ("Husband of Nora", not "Husband of Nora, sister of Camille"): it always fits in its box.
  // Its end ("of Camille", "of the tree") wraps on a phone, and disappears when height is short (style)
  const linkV = p => { const t = p.id === root ? tr('Author of the tree') : upperFirst(KINSHIP.link(root, p.id)?.phrase || '').split(',')[0], [, d, f] = t.match(/^(\S+)( .+)?$/) || [, t]; return esc(d) + (f ? `<span class="of">${esc(f)}</span>` : ''); };
  const mapV = p => { const c = p.id === PIVOT ? '#18212b' : color(fam(p));
    return `<button type="button" class="who" data-me="${p.id}" style="--k:${c}"${me?.id === p.id ? ' aria-current="true"' : ''}>${glyph(p.sex, c, 18, p.id === PIVOT)}<b${(p.firstName || '').length > 9 ? ' class="long"' : ''}>${esc(p.firstName || '')}</b><span class="who-name">${p.surname ? cap(p.surname) : ''}</span><small>${linkV(p)}</small></button>`; };
  const rank = ids => { const col = Math.min(3, ids.length); return `<div class="acc-rank" style="--col:${col};--ln:${Math.ceil(ids.length / col)}">${ids.map(x => mapV(P.get(x))).join('')}</div>`; };
  const famCount = new Set(D.people.map(fam)).size;
  home = document.createElement('div');
  home.id = 'home'; home.setAttribute('role', 'dialog'); home.setAttribute('aria-modal', 'true'); home.setAttribute('aria-labelledby', 'acc-title');
  home.innerHTML = `<div class="acc-box">
    <div class="acc-head">
      <button type="button" class="acc-close" aria-label="${tr('Close')}"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12"/></svg></button>
      <p class="acc-fam">${familiesTitle(D)}</p>
      <p class="acc-sub">${counting(D.people.length, famCount)}<span class="acc-top">${D.meta.subtitle ? `. ${esc(D.meta.subtitle)}` : ''}</span></p>
      <h2 id="acc-title">${tr('Who are you?')}</h2>
      <p class="acc-expl">${tr('Choose your first name: each profile will tell you how that person is related to you, for example')} <span style="white-space:nowrap">${tr('“your great-grandfather”')}</span>.</p>
    </div>
    <div class="acc-names">${closeGenerations(D).map(([t, ids]) => `<h3>${t}</h3>${rank(ids)}`).join('')}</div>
    <div class="acc-foot">
      <p class="acc-help"><label for="acc-q">${tr('Not in the list?')}</label> ${tr('Search for yourself, or choose a relative or an ancestor.')}</p>
      <div class="acc-combo"><input type="search" id="acc-q" role="combobox" aria-expanded="false" aria-controls="acc-res" aria-autocomplete="list" placeholder="${tr('First name or surname')}" autocomplete="off" spellcheck="false" aria-label="${tr('Search for someone in the tree')}"><ul id="acc-res" role="listbox" aria-label="${tr('People found')}" hidden></ul></div>
      <button type="button" class="acc-tour">${tr('Just visiting')}</button>
      <p class="acc-life">${tr('Your choice stays on this device')}<span class="acc-mi">${tr(', nothing is sent. You can change it at the top of the screen')}</span>.</p>
    </div>
  </div>`;
  document.body.appendChild(home); document.body.classList.add('home-open');
  // The keyboard stays in this screen (the arrows do not move the chart behind)
  const box = home.querySelector('.acc-box'), aq = home.querySelector('#acc-q'), ar = home.querySelector('#acc-res');
  // Search: a floating list, above or below the field depending on the visible room (phone keyboard deducted).
  // Nothing else moves in the window. Keyboard: arrows, Enter, Escape (closes the list, then the window).
  let active = -1;
  const placeAt = () => {
    if (ar.hidden) return;
    const v = window.visualViewport, topY = v ? v.offsetTop : 0, bottom = v ? topY + v.height : innerHeight, c = aq.getBoundingClientRect(), b = box.getBoundingClientRect();
    const above = c.top - Math.max(topY, b.top) - 14, below = Math.min(bottom, b.bottom) - c.bottom - 14, atTop = below < 230 && above > below; // 230 px: five names; the side does not depend on the number of results
    ar.classList.toggle('en-top', atTop); ar.style.maxHeight = `${Math.max(48, atTop ? above : below)}px`; ar.style.width = `${Math.min(420, b.right - c.left - 14)}px`;
  };
  const closeList = () => { ar.hidden = true; ar.innerHTML = ''; active = -1; aq.setAttribute('aria-expanded', 'false'); aq.removeAttribute('aria-activedescendant'); };
  const aim = i => { const o = [...ar.querySelectorAll('[data-via]')]; if (!o.length) return; active = (i + o.length) % o.length;
    o.forEach((e, j) => e.setAttribute('aria-selected', j === active)); aq.setAttribute('aria-activedescendant', o[active].id); o[active].scrollIntoView({ block: 'nearest' }); };
  aq.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); aim(e.key === 'ArrowDown' ? active + 1 : active < 0 ? -1 : active - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); ar.querySelectorAll('[data-via]')[Math.max(0, active)]?.click(); }
  };
  // The list stays open if the phone folds its keyboard; it closes when tapping elsewhere or moving to the next button
  aq.onfocus = () => { if (aq.value.trim() && ar.hidden) aq.oninput(); };
  aq.onblur = e => { if (e.relatedTarget) closeList(); };
  home.addEventListener('pointerdown', e => { if (!e.target.closest('.acc-combo')) closeList(); });
  ar.onmousedown = e => e.preventDefault(); // the field keeps the cursor during the click
  const tracked = new AbortController();
  for (const t of ['resize', 'scroll']) window.visualViewport?.addEventListener(t, placeAt, { signal: tracked.signal });
  addEventListener('resize', placeAt, { signal: tracked.signal });
  home.end = () => tracked.abort();
  home.addEventListener('keydown', e => { if (e.key === 'Escape') { if (ar.hidden) closeHome(); else { e.preventDefault(); closeList(); } } e.stopPropagation(); });
  home.querySelector('.acc-close').onclick = closeHome;
  home.addEventListener('click', e => { if (e.target === home) closeHome(); });
  home.querySelectorAll('[data-me]').forEach(b => b.onclick = () => pickMe({ id: b.dataset.me, you: true }));
  home.querySelector('.acc-tour').onclick = () => pickMe({ tour: true });
  aq.oninput = () => {
    const v = noAccent(aq.value.trim()); if (!v) { closeList(); return; }
    const t = find(D.people, v, p => [p.firstName, isHidden(p) ? '' : p.middleNames, p.surname, p.nickname, fam(p)]).slice(0, 8);
    active = -1; aq.removeAttribute('aria-activedescendant'); aq.setAttribute('aria-expanded', 'true'); ar.hidden = false;
    ar.innerHTML = t.map((p, i) => `<li role="option" id="acc-o${i}" aria-selected="false" data-via="${p.id}" style="--k:${color(fam(p))}">${glyph(p.sex, color(fam(p)), 12)}<b>${esc(name(p))}</b><small>${md(birthText(p)) || (p.living ? agree(p, tr('living#m'), tr('living#f'), tr('living#x')) : '')}</small></li>`).join('') || `<li class="nothing">${tr('No name found')}</li>`;
    ar.scrollTop = 0; placeAt();
    ar.querySelectorAll('[data-via]').forEach(b => b.onclick = () => pickMe({ id: b.dataset.via, you: !!P.get(b.dataset.via).living }));
  };
  (home.querySelector('.who[aria-current]') || home.querySelector('.who'))?.focus({ preventScroll: true });
}
function closeHome() { if (!home) return; home.end(); home.remove(); home = null; document.body.classList.remove('home-open'); meBadge.focus({ preventScroll: true }); setTimeout(() => tour?.offer(), 0); }
meBadge.onclick = openHome;
refreshBadge();
// --- Guided tour (js/tour.js): on two deceased ancestors of the chart, the closest to the chosen person ---
function tourAncestors() {
  const out = [], file = [anchor], seen = new Set(), good = id => S.has(id) && !P.get(id).living && P.get(id).firstName;
  while (file.length) { const x = file.shift(); if (seen.has(x)) continue; seen.add(x); if (good(x)) out.push(x); file.push(...(parentsOf.get(x) || [])); }
  for (const s of st) if (good(s.id) && !seen.has(s.id)) out.push(s.id);
  return [out[0], out.find(x => KINSHIP.firstName(x) !== KINSHIP.firstName(out[0]))];
}
tour = createTour({
  examples: tourAncestors, firstName: id => KINSHIP.firstName(id), view: () => viewMode, switchTo, profile: () => sheet.classList.contains('open'),
  openIt: id => openPerson(id), close: closeSheet, stats: () => isFigure(currentSel), openStats: () => STATS.open(HOME), seeAll: () => innerWidth > 760 ? frameTo(st) : centreChart(anchor), centreOn: centreChart,
  station: id => d3.selectAll('#chart .station').filter(d => d.id === id).select('.pt').node(),
  search: id => { document.body.classList.add('searches'); q.focus(); q.value = P.get(id).firstName; search(); if (!found.some(t => t.p?.id === id)) { q.value = name(P.get(id)); search(); } },
  foundName: id => P.get(id).firstName, endSearch: () => { q.value = ''; res.hidden = true; document.body.classList.remove('searches'); q.blur(); },
  foundRank: id => found.findIndex(t => t.p?.id === id),
  measure: () => dispatchEvent(new Event('resize')),
  end: () => { if (!me) openHome(); },
});
// The help, home and welcome pages open the tour through "tree?tour" ("?visite" in old links); the address forgets it, so as not to play it again
{ const u = new URL(location.href), requested = u.searchParams.has('tour') || u.searchParams.has('visite');
  if (requested) { u.searchParams.delete('tour'); u.searchParams.delete('visite'); history.replaceState(history.state, '', u); tour.launch(); }
  else if (!me && !readAddress(location.hash)) openHome(); else tour.offer(); }
arriveAt();
