// Home page: a story of the family on its night map, then "Who are you?".
// The choice is kept on the device (js/tree.js, nothing is sent), as with the badge of the tree.
import { min1, tr } from './language.js';
import { QUAL, colorOf, esc, fam, nonBreaking, name, drawPath } from './text.js';
import { setUpLanguageChoice } from './language-choice.js';
import { setUpBackdrop } from './basemap.js';
import { saveMe, readJson, readMe, findMe } from './tree.js';
import { isHidden } from './living.js';
import { estimateYears, readDate } from './years.js';
import { createKinship } from './kinship.js';
import { closeGenerations } from './nearest.js';
import { counting, familiesTitle } from './families.js';
import { find } from './search.js';
import { wireContact, recipient, contactLink } from './contact.js';
import { keepFresh } from './fresh.js';
keepFresh();
const D = await readJson();
const P = new Map(D.people.map(p => [p.id, p])), KINSHIP = createKinship(D), YEARS = estimateYears(D);
const $ = s => document.querySelector(s);
const color = colorOf(D);
const yearOf = e => { const d = readDate(e); return d ? (QUAL[d.q] || '') + d.y : ''; };
const birthYear = p => yearOf(p.birth) || yearOf(p.baptism) || (YEARS.get(p.id)?.level === 'estimated' ? '≈' + YEARS.get(p.id).year : '');
// Shape = sex, colour = family, like the stations of the chart
const glyph = (p, t = 15, full = false) => `<svg width="${t}" height="${t}" viewBox="-8 -8 16 16" aria-hidden="true"><path d="${drawPath(p.sex)}" fill="${full ? color(fam(p)) : '#fff'}" stroke="${color(fam(p))}" stroke-width="3"/></svg>`;
const icon = d => `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
// The three views of the tree: address, name, what they show, icon
const VIEWS = [
  ['', tr('Lines'), tr('who descends from whom'), '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>'],
  ['#couples', tr('Couples'), tr('who married whom'), '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'],
  ['#map', tr('Map'), tr('where they lived'), '<path d="M9 4 3 6.5v13L9 17l6 3 6-2.5v-13L15 7z"/><path d="M9 4v13M15 7v13"/>'],
];

// --- Chosen person ---
let me = await findMe(D);
const chosenOne = () => (me?.id && P.get(me.id)) || null;
function keepItem(m) { me = m; saveMe(m); }

// --- Stories, in an order drawn at random on each visit ---
const STORIES = D.people.filter(p => !isHidden(p)).flatMap(p => (p.stories || []).map(a => ({ p, a })))
  .map(r => [Math.random(), r]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
let i = 0;
const geo = l => l && D.places[l] && Number.isFinite(D.places[l].lat);
const LL = l => [D.places[l].lat, D.places[l].lon];
function placesOf(p) {
  const e = [p.birth, geo(p.birth?.place) ? null : p.baptism, ...D.unions.filter(u => u.partners.includes(p.id)).map(u => u.marriage), ...(p.events || [])]
    .filter(x => geo(x?.place)).map(x => ({ l: x.place, y: readDate(x)?.y ?? 9999 }));
  if (e.length) e.sort((a, b) => a.y - b.y);
  const end = [p.death, p.burial].find(x => geo(x?.place)); if (end) e.push({ l: end.place });
  return [...new Set(e.map(x => x.l))];
}
const map = window.L ? L.map('map', { zoomControl: false, attributionControl: false, keyboard: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, zoomSnap: 0.25 }).setView([46, 6], 5) : null;
if (map) setUpBackdrop(map);
const layer = map && L.layerGroup().addTo(map);
const narrow = () => matchMedia('(max-width:760px)').matches;

function drawMap() {
  const z = $('.scene').getBoundingClientRect(), b = $('.block').getBoundingClientRect();
  $('.scene').style.setProperty('--story', `${Math.round(z.bottom - b.top)}px`); // height of the story: positions the veil and the OpenStreetMap notice (phone)
  if (!map || !STORIES.length) return;
  const ls = placesOf(STORIES[i].p); layer.clearLayers(); map.invalidateSize({ pan: false });
  if (!ls.length) { map.setView([46, 6], 5, { animate: false }); return; }
  // The places stay in the part of the map that the story does not cover, with room for the names on the right
  const hg = narrow() ? [34, 66] : [b.right - z.left + 40, 90], bd = narrow() ? [84, Math.max(20, z.bottom - b.top + 30)] : [140, 50];
  const free = [z.width - hg[0] - bd[0], z.height - hg[1] - bd[1]];
  if (free[1] < 24) { hg[1] = 60; bd[1] = Math.max(20, z.height - 84); }
  map.fitBounds(ls.map(LL), { paddingTopLeft: hg, paddingBottomRight: bd, maxZoom: 8, animate: false });
  if (ls.length > 1) L.polyline(ls.map(LL), { color: '#f4f1ea', weight: 2.5, opacity: 0.75, dashArray: '2 8', lineCap: 'round', interactive: false }).addTo(layer);
  // A name is shown only if it fits whole, without touching another name or another point
  const pts = ls.map(l => map.latLngToContainerPoint(LL(l))), taken = pts.map(q => ({ x: q.x - 9, y: q.y - 9, w: 18, h: 18 }));
  // … nor the story, nor the top line
  for (const e of document.querySelectorAll('.block, .headEl, .others, .help, .osm')) { const o = e.getBoundingClientRect(); taken.push({ x: o.left - z.left, y: o.top - z.top, w: o.width, h: o.height }); }
  ls.forEach((l, n) => {
    const q = pts[n], w = D.places[l].name.length * 7.6 + 8, h = 18;
    const place = [[13, -9], [-13 - w, -9], [-w / 2, -30], [-w / 2, 12]].find(([dx, dy]) => { const x = q.x + dx, y = q.y + dy;
      return x >= 4 && x + w <= z.width - 4 && y >= 4 && y + h <= z.height && !taken.some((o, k) => k !== n && x < o.x + o.w && o.x < x + w && y < o.y + o.h && o.y < y + h); });
    if (place) taken.push({ x: q.x + place[0], y: q.y + place[1], w, h });
    const tag = place ? `<b style="left:${place[0]}px;top:${place[1]}px;width:${w}px;text-align:${place[0] > 0 ? 'left' : place[1] === -9 ? 'right' : 'center'}">${esc(D.places[l].name)}</b>` : '';
    L.marker(LL(l), { interactive: false, icon: L.divIcon({ className: 'place', iconSize: [0, 0], html: `<i></i>${tag}` }) }).addTo(layer);
  });
}
function showStory(n) {
  if (!STORIES.length) { $('.block').hidden = true; return; }
  i = (n + STORIES.length) % STORIES.length;
  const { p, a } = STORIES[i], c = chosenOne(), you = !!(c && me.you);
  const link = KINSHIP.link(c ? c.id : D.meta.root, p.id, { you })?.phrase || '';
  const when = yearOf({ date: a.date && String(a.date) });
  document.documentElement.style.setProperty('--k', color(fam(p)));
  document.body.classList.remove('unfolded');
  $('#storyBox').innerHTML = `<h1><span>${nonBreaking(a.title || tr('Story'))}</span></h1>
    <p class="who-r"><a href="tree#chart/person/${encodeURIComponent(p.id)}" title="${tr('Open the profile in the tree')}">${glyph(p, 17, true)}<b>${esc(name(p))}</b></a> <span>${nonBreaking([when, min1(link)].filter(Boolean).join(', '))}</span></p>
    <p class="text">${esc(a.text || '')}</p>
    <button type="button" class="nextPart" data-next-part aria-expanded="false">${tr('Read more')}</button>`;
  measure();
}
// "Read more" only if the text is really cut off.
// Phone: as many lines as the height allows (limit of .block in home.css), LINES at most;
// one more if the story ends there, as it takes less room than the button.
const LINES = 9;
function measure() {
  const t = $('#storyBox .text'); if (!t) return;
  if (!document.body.classList.contains('unfolded')) {
    const more = $('#storyBox .nextPart'), block = $('.block'), cut = () => t.scrollHeight > t.clientHeight + 2;
    t.style.webkitLineClamp = block.style.maxHeight = '';
    if (narrow()) {
      const line = parseFloat(getComputedStyle(t).lineHeight);
      t.style.webkitLineClamp = 'none'; more.hidden = true;
      if (cut() || t.scrollHeight > (LINES + 1) * line + 2) {
        more.hidden = false;                                   // the button takes its room, the text fills the rest
        if (t.clientHeight < line) block.style.maxHeight = 'calc(100% - 84px)';   // long title on a small phone: a little less map, but some text
        t.style.webkitLineClamp = Math.max(1, Math.min(LINES, Math.floor((t.clientHeight + 1) / line)));
      }
    } else more.hidden = !cut();
  }
  drawMap();
}

// --- "Who are you?" ---
const firstName = id => `<button type="button" class="firstName" data-me="${id}">${glyph(P.get(id))}<span>${esc(P.get(id).firstName)}</span></button>`;
function showBand(question = !chosenOne()) {
  if (!D.people.length) {                                  // tree just starting: nothing to choose or to visit
    $('#band').className = 'band'; $('.slideshow').hidden = true;
    $('#band').innerHTML = `<h2>${tr('This tree is just beginning')}</h2><p>${tr('No one is in it yet. The first profiles will appear here.')}</p>`; return;
  }
  const c = chosenOne(), z = $('#band'), write = question ? '' : contactLink(D.meta.contact, { tree: D.meta.title, from: me.you ? name(c) : '' });
  z.className = question ? 'band question' : 'band chosen';
  z.innerHTML = question ? `
    <h2>${tr('Who are you?')}</h2><a class="tour" href="tree?tour">${tr('First visit?')}</a>
    <div class="searchField" hidden>
      <label>${icon('<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.6-4.6"/>')}<input type="search" placeholder="${tr('First name or surname')}" autocomplete="off" aria-label="${tr('Search for someone in the tree')}"></label>
      <button type="button" class="link" data-cancel>${tr('Cancel')}</button><ul></ul>
    </div>
    <div class="generations">${closeGenerations(D).map(([t, ids]) => `<div class="generation" role="group" aria-label="${t}">${ids.map(firstName).join('')}</div>`).join('')}
      <div class="links"><button type="button" class="link" data-search>${tr('Another name')}</button><a class="link" href="tree" data-tour>${tr('Just visiting')}</a></div></div>`
    : `<h2>${glyph(c, 27)}<span>${esc(me.you ? KINSHIP.firstName(c.id) : name(c))}</span></h2>
    <div class="links"><button type="button" class="link" data-change>${me.you ? tr('Not you?') : tr('Change person')}</button>${write ? `<a class="link" href="${esc(write)}" title="${tr('Write about the tree: a memory, a correction, a photo')}">${tr('Share a memory')}</a>` : ''}</div>
    <nav class="enter" aria-labelledby="enter-title"><div class="enter-headEl"><h3 id="enter-title">${tr('How would you like to see the tree?')}</h3><a class="link" href="help">${tr('Compare')}</a></div>
      <div class="to">${VIEWS.map(([h, t, what, d]) => `<a href="tree${h}">${icon(d)}<span><b>${t}</b> <small>${what}</small></span>${icon('<path class="arrow" d="M4 12h16M13 5l7 7-7 7"/>')}</a>`).join('')}</div></nav>`;
}
function pick(id) {
  keepItem({ id, you: !!P.get(id).living }); showBand(false); showStory(i);
  $('.to a').focus({ preventScroll: true });
}
function searchFor(openIt) {
  $('.searchField').hidden = !openIt; $('.generations').hidden = $('.question .tour').hidden = openIt;
  if (openIt) $('.searchField input').focus(); else { $('.searchField input').value = ''; $('.searchField ul').innerHTML = ''; }
}
$('#band').addEventListener('input', e => {
  const v = e.target.value.trim();
  const t = find(D.people, v, p => [p.firstName, isHidden(p) ? '' : p.middleNames, p.surname, p.nickname, fam(p)]).slice(0, 5);
  $('.searchField ul').innerHTML = t.map(p => `<li><button type="button" data-me="${p.id}">${glyph(p)}<b>${esc(name(p))}</b><small>${isHidden(p) ? '' : esc(birthYear(p))}</small></button></li>`).join('') || (v ? `<li class="nothing">${tr('No name found')}</li>` : '');
});

document.addEventListener('click', e => {
  const b = e.target.closest('button, a'); if (!b) return; const d = b.dataset;
  if (d.step) showStory(i + +d.step);
  else if (d.me) pick(d.me);
  else if ('nextPart' in d) { const o = document.body.classList.toggle('unfolded'); b.textContent = o ? tr('Show less') : tr('Read more'); b.setAttribute('aria-expanded', o); if (!o) $('#storyBox .text').scrollTop = 0; drawMap(); }
  else if ('search' in d) searchFor(true);
  else if ('cancel' in d) searchFor(false);
  else if ('change' in d) { showBand(true); $('.firstName')?.focus({ preventScroll: true }); }
  else if ('tour' in d) keepItem({ tour: true });
});
document.addEventListener('keydown', e => {
  if (e.target.matches('input')) { if (e.key === 'Escape') searchFor(false); else if (e.key === 'Enter') $('.searchField li button')?.click(); return; }
  if (e.key === 'ArrowRight') showStory(i + 1); else if (e.key === 'ArrowLeft') showStory(i - 1);
});

setUpLanguageChoice($('.help'), 'afterend');
$('#title').innerHTML = familiesTitle(D); $('#title').classList.toggle('long', $('#title').textContent.length > 34);   // smaller where room is short (language.css)
$('#count').textContent = D.people.length ? counting(D.people.length, new Set(D.people.map(fam)).size) : '';
document.title = D.meta.title || document.title;
showBand(); showStory(0); wireContact(recipient(D));
// Several trees open to this visitor: a link to the choice page
fetch('/access/trees').then(r => r.ok ? r.json() : null).then(d => { $('#others').hidden = !(d?.trees.length > 1); }).catch(() => { /* no link */ });
document.fonts?.ready.then(measure);
new ResizeObserver(measure).observe($('.scene'));
// Coming back from the tree (page kept in memory by the browser): the choice may have changed there
addEventListener('pageshow', e => { if (!e.persisted) return; me = readMe(); showBand(); showStory(i); });
