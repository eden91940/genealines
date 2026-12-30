// Slideshow: the continuation of the home page, playing on its own (television, computer, phone).
// One slide = one story (or, failing that, the life journey) of a person; the night map flies to their places.
// The bottom band holds playback, the family line and the way into the tree; without a gesture, it goes dark.
// Keyboard / remote control: ← → navigate, Space pause, F full screen, Q QR code, Escape back to the home page.
import { min1, tr } from './language.js';
import { QUAL, cap, colorOf, esc, fam, nonBreaking, name, drawPath } from './text.js';
import { setUpLanguageChoice } from './language-choice.js';
import { setUpBackdrop } from './basemap.js';
import { loadTree, findMe } from './tree.js';
import { isHidden } from './living.js';
import { estimateYears, readDate } from './years.js';
import { createKinship, of } from './kinship.js';
import { familiesTitle } from './families.js';
import { photosOf } from './photos.js';
const D = await loadTree();
const P = new Map(D.people.map(p => [p.id, p])), KINSHIP = createKinship(D), YEARS = estimateYears(D);
const $ = s => document.querySelector(s), body = document.body;
const REST = 4000; // without a gesture for this long, the controls fade (never on a phone)

// --- Data (same rules as the rest of the site) ---
// Punctuation stays with its word
const punctuate = t => esc(t).replace(/« /g, '«\u00a0').replace(/ ([»:;?!])/g, '\u00a0$1');
const color = colorOf(D);
const yr = e => { const d = readDate(e); return d ? (QUAL[d.q] || '') + d.y : ''; };
// Year of birth: read, or estimated ("≈1792", in italics); nothing for a hidden person
const birth = p => isHidden(p) ? '' : yr(p.birth) || yr(p.baptism) || (YEARS.get(p.id)?.level === 'estimated' ? `<i>≈${YEARS.get(p.id).year}</i>` : '');
const geo = l => l && D.places[l] && Number.isFinite(D.places[l].lat);
const LL = l => [D.places[l].lat, D.places[l].lon], place = l => D.places[l]?.name || '';
const parentsOf = new Map(), childrenOf = new Map();
for (const u of D.unions) {
  const cs = u.partners.filter(id => P.has(id));
  for (const e of (u.children || []).filter(id => P.has(id))) { parentsOf.set(e, cs); for (const c of cs) childrenOf.set(c, [...(childrenOf.get(c) || []), e]); }
}
const ancestors = new Set();
(function climb(id) { if (ancestors.has(id)) return; ancestors.add(id); (parentsOf.get(id) || []).forEach(climb); })(D.meta.root);
// Kinship seen from the person chosen on the home page (otherwise the root), always in the third person:
// in front of the television, everyone reads the same sentence.
let anchor = D.meta.root; { const m = await findMe(D); if (P.has(m?.id)) anchor = m.id; }
const link = id => { const t = KINSHIP.link(anchor, id, { you: false })?.phrase || ''; return min1(t); };

const glyph = (p, backdrop, strokeOf) => `<svg viewBox="-8 -8 16 16" aria-hidden="true"><path d="${drawPath(p.sex)}" fill="${backdrop}" stroke="${strokeOf}" stroke-width="3"/></svg>`;
const profile = (id, view = 'chart') => `tree#${view}/person/${encodeURIComponent(id)}`;

const TYPES = { birth: tr('Birth'), baptism: tr('Baptism'), marriage: tr('Marriage'), death: tr('Death#short'), burial: tr('Burial'), residence: tr('Residence'), census: tr('Census'), emigration: tr('Emigration'), military: tr('Army'), occupation: tr('Occupation') };
const ORDER = { birth: 0, baptism: 1, death: 8, burial: 9 };
function eventsOf(p) {
  const out = [], add = (type, e) => { if (geo(e?.place)) out.push({ type, place: e.place, yr: yr(e), y: readDate(e)?.y ?? (ORDER[type] < 2 ? -1 : 9999) }); };
  add('birth', p.birth); if (!geo(p.birth?.place)) add('baptism', p.baptism);
  for (const u of D.unions) if (u.partners.includes(p.id)) add('marriage', u.marriage);
  for (const e of p.events || []) add(e.type || 'other', e);
  add('death', p.death); if (!geo(p.death?.place)) add('burial', p.burial);
  return out.sort((a, b) => a.y - b.y || (ORDER[a.type] ?? 5) - (ORDER[b.type] ?? 5));
}
// Milestones of a life, `max` at most: birth, marriages, death, then changes of place
function stages(evs, max) {
  const key = e => ['birth', 'baptism', 'marriage', 'death', 'burial'].includes(e.type);
  const g = evs.filter((e, k) => key(e) || (e.yr && e.place !== evs[k - 1]?.place));
  while (g.length > max) { let k = g.length - 1; while (k >= 0 && key(g[k])) k--; g.splice(k < 0 ? g.length - 2 : k, 1); }
  return g;
}

// --- Slides: stories first (shuffled), then life journeys. Nothing about a hidden person. ---
const shuffle = t => t.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
let storyItems = [], journey = [];
for (const p of D.people) {
  if (isHidden(p)) continue;
  const evs = eventsOf(p);
  for (const a of p.stories || []) storyItems.push({ p, a, evs });
  if (!p.stories?.length && evs.length > 1) journey.push({ p, evs });
}
storyItems = shuffle(storyItems); journey = shuffle(journey);
const slideList = [...storyItems, ...journey];
const ofWhom = id => slideList.find(d => d.p.id === id);
// Display time according to the length of the story: 8 s, plus 60 ms per letter
const duration = d => 8000 + Math.max(d.a?.text?.length || 0, 90) * 60;

const narrow = () => matchMedia('(max-width:760px)').matches;
const small = () => matchMedia('(max-width:760px), (max-height:560px)').matches;
// Family line: ancestors and descendants with the same surname, the person in the middle
function lineOf(id) {
  const f = fam(P.get(id)), topY = [], bottom = [];
  for (let c = id; ;) { const x = (parentsOf.get(c) || []).find(q => fam(P.get(q)) === f && !topY.includes(q)); if (!x) break; topY.unshift(x); c = x; }
  for (let c = id; ;) { const es = (childrenOf.get(c) || []).filter(q => fam(P.get(q)) === f), x = es.find(q => ancestors.has(q)) || es[0]; if (!x || bottom.includes(x)) break; bottom.push(x); c = x; }
  const everything = [...topY, id, ...bottom], n = innerWidth < 1000 ? 3 : 5;
  const start = Math.max(0, Math.min(topY.length - (n >> 1), everything.length - n));
  return everything.slice(start, start + n);
}

// --- Display ---
let i = 0, detour = null; // detour: person opened from the line; "Next" then picks up the thread of the stories
const currentSlide = () => detour || slideList[i];
function render(fly = false) {
  const d = currentSlide();
  if (!d) { $('#slides').innerHTML = `<p class="text">${tr('Add stories to the data to bring this slideshow to life.')}</p>`; return; }
  const p = d.p, c = color(fam(p)), firstName = KINSHIP.firstName(p.id), text = d.a?.text || '';
  document.documentElement.style.setProperty('--k', c);
  $('#rank').textContent = detour ? tr('Focus on {0}', firstName) : d.a ? tr('Story {0} of {1}', i + 1, storyItems.length) : tr('Journey {0} of {1}', i + 1 - storyItems.length, journey.length);
  const photo = photosOf(p)[0];
  $('#slides').innerHTML = `<div class="header${photo ? ' with-photo' : ''}">${photo ? `<img class="photo" src="${photo.file}" alt="${esc(photo.caption || tr('Photo of {0}', name(p)))}">` : ''}<div><h1>${nonBreaking(d.a ? d.a.title || tr('Story') : tr('The journey {0}', of(firstName)))}</h1>
    <p class="who"><a href="${profile(p.id)}" title="${tr('Open the profile in the tree')}">${glyph(p, c, c)}<b>${esc(name(p))}</b></a> <span>${nonBreaking([d.a && yr({ date: String(d.a.date || '') }), link(p.id)].filter(Boolean).join(', '))}</span></p></div></div>
    ${d.a ? `<p class="text${text.length > 420 ? ' long' : ''}">${punctuate(text)}</p><button type="button" class="nextPart" data-c="nextPart" aria-expanded="false" hidden>${tr('Read more')}</button>`
      : `<ol class="stages">${stages(d.evs, small() ? 4 : 6).map(e => `<li><span>${e.yr}</span><b>${TYPES[e.type] || tr('Event')}</b> ${esc(place(e.place))}</li>`).join('')}</ol>`}`;
  body.classList.remove('unfolded');
  // Family line: tapping a station goes to that person
  const onLine = $('#line').contains(document.activeElement), g = lineOf(p.id);
  $('#line').style.setProperty('--n', g.length); $('#line').setAttribute('aria-label', tr('{0} family', cap(fam(p))));
  $('#line').innerHTML = `<i class="strokeOf"></i>${g.map(id => {
    const q = P.get(id), here = id === p.id, t = `${glyph(q, here ? c : '#fff', c)}<b>${esc(KINSHIP.firstName(id))}</b><small>${birth(q)}</small>`;
    return here || ofWhom(id) ? `<button type="button" class="station${here ? ' here' : ''}" data-id="${id}"${here ? ' aria-current="true"' : ''} title="${esc(name(q))}">${t}</button>` : `<span class="station">${t}</span>`;
  }).join('')}`;
  if (onLine) $('.station.here').focus({ preventScroll: true });
  $('#see').textContent = tr('See {0} in', firstName);
  for (const a of document.querySelectorAll('.views a')) a.href = profile(p.id, a.dataset.v);
  measure(fly);
}
// "Read more" only if the text is really cut off (phone)
function measure(fly) {
  const t = $('#slides .text'), s = $('.nextPart');
  if (s && !body.classList.contains('unfolded')) s.hidden = t.scrollHeight <= t.clientHeight + 3;
  draw(fly);
}

// --- Map ---
const map = window.L ? L.map('map', { zoomControl: false, attributionControl: false, keyboard: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, zoomSnap: 0.25 }).setView([46, 6], 5) : null;
if (map) { setUpBackdrop(map); map.on('moveend', () => body.classList.remove('flight')); }
const layer = map && L.layerGroup().addTo(map);
function draw(fly) {
  const W = innerWidth, H = innerHeight, frame = s => $(s).getBoundingClientRect(), m = frame('#slides'), t = frame('.headEl'), b = frame('.band');
  document.documentElement.style.setProperty('--m', `${m.top}px`);
  if (!map) return;
  const ls = [...new Set(currentSlide().evs.map(e => e.place))]; map.stop(); layer.clearLayers(); map.invalidateSize({ pan: false });
  if (!ls.length) return;
  const startId = [map.getCenter(), map.getZoom()];
  // The places fit in the part of the map that the story does not cover
  const margins = narrow() ? { paddingTopLeft: [50, t.bottom + 34], paddingBottomRight: [90, H - m.top + Math.min(80, m.top * .2)] } : { paddingTopLeft: [m.right + 60, t.bottom + (H < 560 ? 20 : 60)], paddingBottomRight: [150, H - b.top + 40] };
  map.fitBounds(ls.map(LL), { ...margins, maxZoom: 9, animate: false });
  if (ls.length > 1) L.polyline(ls.map(LL), { color: '#f4f1ea', weight: 2.5, opacity: 0.75, dashArray: '2 8', lineCap: 'round', interactive: false }).addTo(layer);
  // A name is shown only if it fits whole, without touching another name, a point or the story
  const g = W > 1700 ? 1.35 : 1, h = 20 * g, pts = ls.map(l => map.latLngToContainerPoint(LL(l))), taken = pts.map(q => ({ x: q.x - 9, y: q.y - 9, w: 18, h: 18 }));
  for (const s of ['#slides', '.headEl', '.band', '.qr', '.osm']) { const o = frame(s); if (o.width) taken.push({ x: o.x, y: o.y, w: o.width, h: o.height }); }
  ls.forEach((l, n) => {
    const q = pts[n], w = (place(l).length * 7.8 + 8) * g;
    const pl = [[13, -h / 2], [-13 - w, -h / 2], [-w / 2, -12 - h], [-w / 2, 12]].find(([dx, dy]) => { const x = q.x + dx, y = q.y + dy; return x > 4 && x + w < W - 4 && !taken.some((o, k) => k !== n && x < o.x + o.w && o.x < x + w && y < o.y + o.h && o.y < y + h); });
    if (pl) taken.push({ x: q.x + pl[0], y: q.y + pl[1], w, h });
    const tag = pl ? `<b style="left:${pl[0]}px;top:${pl[1]}px;width:${w}px;text-align:${pl[0] > 0 ? 'left' : pl[1] === -h / 2 ? 'right' : 'center'};font-size:${13.5 * g}px;line-height:${h}px">${esc(place(l))}</b>` : '';
    L.marker(LL(l), { interactive: false, icon: L.divIcon({ className: 'place', iconSize: [0, 0], html: `<i></i>${tag}` }) }).addTo(layer);
  });
  // The final framing is known: the map starts from the old one and flies to it, the names appear on arrival
  if (fly && !document.hidden && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    const end = [map.getCenter(), map.getZoom()]; map.setView(...startId, { animate: false });
    body.classList.add('flight'); map.flyTo(...end, { duration: 2 });
  }
}

// --- Playback: a pause keeps the elapsed time ---
let pause = false, elapsed = 0, start = 0, timerId = null, image = 0;
function launch() {
  clearTimeout(timerId); cancelAnimationFrame(image);
  $('#slides').setAttribute('aria-live', pause ? 'polite' : 'off');
  const T = duration(currentSlide() || {}), strokeOf = a => $('#progress').style.setProperty('transform', `scaleX(${Math.min(1, a)})`);
  strokeOf(elapsed / T); if (pause || !slideList.length) return;
  start = performance.now() - elapsed;
  (function step() { strokeOf((performance.now() - start) / T); image = requestAnimationFrame(step); })();
  timerId = setTimeout(() => goTo(1), T - elapsed);
}
function pausePlay(v) {
  if (v === pause) return;
  if (v) elapsed = performance.now() - start;
  pause = v; body.classList.toggle('en-pause', v);
  const b = $('.pause'), t = v ? tr('Resume') : tr('Pause'); b.setAttribute('aria-label', t); b.title = `${t} ${tr('(Space)')}`;
  launch();
}
function reveal() { elapsed = 0; render(true); launch(); }
function goTo(step) {
  if (!slideList.length) return;
  if (detour && step < 0) detour = null; else { detour = null; i = (i + step + slideList.length) % slideList.length; }
  reveal();
}
const fullScreen = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); };
function nextPart() {
  const o = body.classList.toggle('unfolded'), b = $('.nextPart');
  b.textContent = o ? tr('Show less') : tr('Read more'); b.setAttribute('aria-expanded', o); if (o) pausePlay(true); else $('#slides .text').scrollTop = 0;
  draw(false);
}
const ACTIONS = { prev: () => goTo(-1), following: () => goTo(1), pause: () => pausePlay(!pause), full: fullScreen, nextPart };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.c) ACTIONS[b.dataset.c]();
  else if (b.dataset.id && b.dataset.id !== currentSlide().p.id) { const id = b.dataset.id; detour = slideList[i].p.id === id ? null : ofWhom(id); reveal(); }
});
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === ' ' && e.target.closest?.('button')) return; // Space presses the focused button
  const a = { ArrowRight: 'following', ArrowLeft: 'prev', ' ': 'pause', f: 'full', F: 'full' }[e.key];
  if (a) { e.preventDefault(); ACTIONS[a](); }
  else if (e.key === 'q' || e.key === 'Q') { $('#qr').classList.toggle('cache'); draw(false); }
  else if (e.key === 'Escape' && !document.fullscreenElement) location.href = './';
});

// --- When idle: only the story, the map, the family line and the QR code remain ---
let asleep;
function wake() {
  body.classList.remove('rest'); clearTimeout(asleep);
  asleep = setTimeout(() => { if (!small() && !pause) body.classList.add('rest'); }, REST);
}
for (const t of ['mousemove', 'pointerdown', 'keydown', 'focusin']) addEventListener(t, wake);

// --- Festive season (1 December to 6 January): a few snowflakes and "Christmas 2026" ---
const auj = new Date(), janvier = auj.getMonth() === 0 && auj.getDate() <= 6;
if (auj.getMonth() === 11 || janvier) {
  $('#season').textContent = tr('Slideshow, Christmas {0}', auj.getFullYear() - (janvier ? 1 : 0));
  $('#snow').innerHTML = Array.from({ length: 26 }, () => `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--t:${(3 + Math.random() * 4).toFixed(1)}px;--o:${(0.2 + Math.random() * 0.4).toFixed(2)};--d:${(14 + Math.random() * 16).toFixed(1)}s;--r:${(-Math.random() * 30).toFixed(1)}s"></i>`).join('');
}
// --- QR code to the home page of the site (or meta.shareUrl) ---
if (window.qrcode) {
  const url = D.meta.shareUrl || new URL('./', location.href).href, qr = window.qrcode(0, 'M');
  $('#qr-address').textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  qr.addData(url); qr.make(); $('#qr-code').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
} else $('#qr').hidden = true;

setUpLanguageChoice($('.full'), 'beforebegin');
$('#families').innerHTML = familiesTitle(D);
document.title = tr('Slideshow – {0}', D.meta.title || tr('Family tree'));
render(); launch(); wake();
document.fonts?.ready.then(() => measure(false));
// Window resized, phone turned: everything is computed again, without touching the reading time
let size, view = `${innerWidth}x${innerHeight}`;
new ResizeObserver(() => { clearTimeout(size); size = setTimeout(() => {
  const v = `${innerWidth}x${innerHeight}`; if (v === view) return;
  view = v; if (small()) body.classList.remove('rest'); render();
}, 150); }).observe($('#map'));
