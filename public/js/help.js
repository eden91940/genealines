// Help page: "The three views" (a small family of the tree goes from the Chart to Couples and to the Map), "Reading a profile"
// (js/help-profile.js), "Stats" (js/help-stats.js) and "I'd like to…" (questions, three stages each). The guided tour itself takes place in the tree (js/tour.js).
import { language, tr } from './language.js';
import { QUAL, cap, colorOf, esc, fam } from './text.js';
import { loadTree } from './tree.js';
import { setUpBackdrop } from './basemap.js';
import { exampleFamily } from './example.js';
import { showProfile } from './help-profile.js';
import { statsTasks } from './help-stats.js';
import { estimateYears, readDate } from './years.js';
import { REPO, VERSION } from './version.js';
import * as here from './site-version.js';
import { contactLink, recipient, wireContact } from './contact.js';
const D = await loadTree(), F = exampleFamily(D, p => p.nickname && !/\s/.test(p.nickname) ? p.nickname : (p.firstName || '')), YEARS = estimateYears(D);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ic = (d, t = 20) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  chart: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  couples: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  map: '<path d="M9 4 3 6.5v13L9 17l6 3 6-2.5v-13L15 7z"/><path d="M9 4v13M15 7v13"/>',
  houseIcon: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 8.6V21h13V8.6"/>', magnifier: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.6-4.6"/>',
  crossIcon: '<path d="M6 6l12 12M18 6 6 18"/>', envelope: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
};
// Name, address, what it shows, how to read it, button, signs
const VIEWS = {
  chart: { name: tr('Lines'), h: '#chart', what: tr('The whole family at a glance'), read: tr('One colour per family, you at the bottom.'), openIt: tr('Open Lines'),
    signs: [['f', tr('woman')], ['h', tr('man')], ['t', tr('brothers and sisters')], ['e', tr('estimated year')], ['q', tr('to be checked'), '?']] },
  couples: { name: tr('Couples'), h: '#couples', what: tr('Who is whose child'), read: tr('Parents above, children below.'), openIt: tr('Open Couples'),
    signs: [['f', tr('woman')], ['h', tr('man')], ['p', tr('people to show'), '+12'], ['q', tr('to be checked'), '?']] },
  map: { name: tr('Map'), h: '#map', what: tr('Where they lived'), read: tr('A line runs from parents to children.'), openIt: tr('Open Map'),
    signs: [['c', tr('events in the same place'), '4'], ['l', tr('a family\'s journey')], ['m', tr('marriage'), '⚭']] },
};
const PACE = 2200;         // ms per stage, in "I'd like to…"
const PROFILE_PACE = 3200;   // ms per stage, in "Reading a profile" and "Stats": more text to read
const still = matchMedia('(prefers-reduced-motion: reduce)');
const color = colorOf(D);
// A doubt stays a doubt: "c. 1850"; a bound ("before 1926") does not count as a year of death
const yr = p => { const x = readDate(p.birth) || readDate(p.baptism), y = readDate(p.death), a = YEARS.get(p.id)?.year; const from = x ? (QUAL[x.q] || '') + x.y : a ? `≈${a}` : ''; return y && !y.q ? `${from}–${y.y}` : from; };
const G = (F?.folk || []).map(g => ({ ...g, name: g.p.nickname && !/\s/.test(g.p.nickname) ? g.p.nickname : g.p.firstName, c: color(fam(g.p)), yr: yr(g.p) })), who = id => G.find(g => g.id === id);
const PLACE = l => D.places[l]?.name || '';

// --- The family, in its three views ---
let obs = null;
function scene(el, say) {
  let v = 'chart', sel = null, map = null, groups = [], key = '';
  el.innerHTML = `<div class="backdrop" aria-hidden="true"></div><svg aria-hidden="true"></svg>${G.map(g => `<button type="button" class="n ${g.p.sex === 'F' ? 'f' : 'h'}" data-n="${esc(g.id)}" style="--c:${g.c}" aria-label="${esc(`${g.name} ${cap(g.p.surname || '')}`)}"><span class="lab">${esc(g.name)}<small>${esc(g.yr)}</small></span><span class="tileUi">${esc(g.name)}<small>${esc(g.yr)}</small></span></button>`).join('')}<div class="pts"></div>`;
  const svg = $('svg', el), long = Math.max(...G.map(g => g.name.length));
  const strokeOf = (d, k, e = 7) => `<path d="${d}" fill="none" stroke="${k}" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round"/>`;
  // From a station to the line of its child, through a rounded elbow; k: height of the elbow
  const elbow = (a, h, b, f, k) => { const s = Math.sign(b - a) || 1, r = Math.min(12, Math.abs(b - a) / 2, k - h, f - k); return `M${a} ${h}V${k - r}Q${a} ${k} ${a + s * r} ${k}H${b - s * r}Q${b} ${k} ${b} ${k + r}V${f}`; };
  function drawMap(W, H) {
    if (!window.L) return;
    if (!map) { map = L.map($('.backdrop', el), { zoomControl: false, attributionControl: false, keyboard: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, zoomSnap: 0.25, fadeAnimation: false }).setView([46, 6], 5); setUpBackdrop(map); }
    const LL = l => [D.places[l].lat, D.places[l].lon], ls = [...new Set(G.map(g => g.place).filter(Boolean))]; if (!ls.length) return;
    map.invalidateSize({ pan: false }); map.fitBounds(ls.map(LL), { paddingTopLeft: [50, 40], paddingBottomRight: [50, 60], maxZoom: 9, animate: false });
    // Places too close on screen: a single badge, as on the map of the tree
    groups = []; for (const l of ls) { const q = map.latLngToContainerPoint(LL(l)), g = groups.find(x => Math.hypot(x.x - q.x, x.y - q.y) < 46); if (g) g.ls.push(l); else groups.push({ x: q.x, y: q.y, ls: [l] }); }
    for (const g of groups) g.folk = G.filter(x => g.ls.includes(x.place));
    const from = id => groups.find(g => g.folk.some(x => x.id === id));
    const arcs = F.couples.filter(c => c.to).flatMap(c => c.from.map(p => [from(p), from(c.to), who(p).c])).filter(([a, b]) => a && b && a !== b)
      .map(([a, b, k]) => strokeOf(`M${a.x} ${a.y}Q${(a.x + b.x) / 2 + (b.y - a.y) * .2} ${(a.y + b.y) / 2 - (b.x - a.x) * .2} ${b.x} ${b.y}`, k, 4)).join('');
    const taken = groups.map(g => ({ x: g.x - 20, y: g.y - 20, w: 40, h: 40 }));
    $('.pts', el).innerHTML = groups.map((g, i) => { const t = PLACE(g.ls.length > 1 ? [...g.ls].sort((a, b) => g.folk.filter(x => x.place === b).length - g.folk.filter(x => x.place === a).length)[0] : g.ls[0]), w = t.length * 8 + 12;
      const place = [[-w / 2, 21], [-w / 2, -43], [23, -11], [-w - 23, -11]].find(([dx, dy]) => { const x = g.x + dx, y = g.y + dy; return x > 4 && x + w < W - 4 && y > 4 && y + 22 < H - 4 && !taken.some((o, k) => k !== i && x < o.x + o.w && o.x < x + w && y < o.y + o.h && o.y < y + 22); });
      if (place) taken.push({ x: g.x + place[0], y: g.y + place[1], w, h: 22 });
      return `<button type="button" class="pt" data-g="${i}" style="left:${g.x}px;top:${g.y}px" aria-label="${esc(groupPhrase(g))}">${g.folk.length}</button>${place ? `<span class="nl" style="left:${g.x + place[0]}px;top:${g.y + place[1]}px;width:${w}px" aria-hidden="true">${esc(t)}</span>` : ''}`; }).join('');
    return arcs;
  }
  function lay() {
    const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
    const small = W < 520; el.dataset.v = v; el.classList.toggle('small', small);
    const w = Math.min(W, 700), x0 = (W - w) / 2, cx = (small ? [.125, .375, .625, .875] : [.07, .32, .57, .82]).map(k => x0 + k * w);
    // Chart. Phone: the first name under the station, one column wide; otherwise to its right
    const y0 = small ? 46 : Math.max(58, .15 * H), y2 = small ? H - 84 : H - 92, y1 = y0 + (y2 - y0) * (small ? .57 : .5), y = [y0, y1, y2];
    const t = small ? Math.min(110, (W - 8) / 4 - 5) : Math.min(132, (w - 24) / 4 - 14), ec = small ? 5 : 18, c = [0, 1, 2, 3].map(k => W / 2 + (k - 1.5) * (t + ec)), ty = [34, 0, H - 40]; ty[1] = (ty[0] + ty[2]) / 2 - 4;
    el.style.setProperty('--fl', `${small ? Math.min(15, (W / 4 - 4) / (long * .57)) : 16}px`); el.style.setProperty('--ft', `${Math.min(15.5, (t - 9) / (long * .57))}px`);
    const bottom = F.couples.find(k => !k.to), pp = {}, pc = {};
    for (const g of G) { pp[g.id] = [g.rank === 0 && g.col === 1 && small ? x0 + .42 * w : cx[g.col], y[g.rank]]; pc[g.id] = [c[g.col], ty[g.rank]]; }
    bottom.from.forEach((id, i) => { pc[id] = [(c[i * 2] + c[i * 2 + 1]) / 2, ty[2]]; });
    for (const b of $$('.n', el)) { const id = b.dataset.n, gr = groups.find(x => x.folk.some(y => y.id === id)), q = v === 'chart' ? pp[id] : v === 'couples' ? pc[id] : gr ? [gr.x, gr.y] : [W / 2, H / 2], d = v === 'chart' ? [small ? 22 : 26, small ? 22 : 26] : v === 'couples' ? [t, 50] : [18, 18];
      Object.assign(b.style, { left: `${q[0]}px`, top: `${q[1]}px`, width: `${d[0]}px`, height: `${d[1]}px` }); b.classList.toggle('sel', id === sel); b.tabIndex = v === 'map' ? -1 : 0; }
    // Size unchanged: only the people slide, the drawing and the map stay
    const k = `${W}x${H}`; if (k === key) return; key = k;
    const parents = new Set(F.couples.filter(x => x.to).map(x => x.to)), dl = small ? 33 : 22;
    const chart = F.couples.filter(x => x.to).map(({ from, to }) => from.map(p => { const [a, h] = pp[p], [b, f] = pp[to], corner = Math.min(h + dl + 12, (h + f) / 2);
      return strokeOf(Math.abs(a - b) < 2 ? `M${a} ${h}V${f}` : elbow(a, h, b, f, small ? corner : (h + f) / 2 - 8), who(p).c); }).reverse().join('')).join('');
    const pil = G.filter(g => !parents.has(g.id)).map(g => { const [x, yy] = pp[g.id], n = cap(fam(g.p)), fs = small ? Math.min(12.5, (W / 4 - 18) / (n.length * .57)) : 14, l = n.length * fs * .57 + 16, hh = small ? 20 : 26, g0 = Math.min(W - l - 3, Math.max(3, small ? x - l / 2 : x - 20)), yh = yy - (small ? 40 : 52);
      return strokeOf(`M${x} ${yy}V${yh + hh / 2}`, g.c) + `<rect x="${g0}" y="${yh}" width="${l}" height="${hh}" rx="${hh / 2}" fill="${g.c}"/><text x="${g0 + l / 2}" y="${yh + hh / 2 + fs * .33}" text-anchor="middle" font-size="${fs}" fill="#fff">${esc(n)}</text>`; }).join('');
    const [a, b] = bottom.from.map(x => pp[x]), jy = y2 + (small ? 44 : 38), mx = (a[0] + b[0]) / 2, you = tr('You'), tl = you.length * 9 + 26;
    const nextPart = strokeOf(`M${a[0]} ${y2}V${jy}H${b[0]}V${y2}`, '#5b6570', 4) + `<path d="M${mx} ${jy}V${H - 28}" stroke="#5b6570" stroke-width="4" stroke-dasharray="1 8" stroke-linecap="round"/><rect x="${mx - tl / 2}" y="${H - 32}" width="${tl}" height="26" rx="13" fill="#18212b"/><text x="${mx}" y="${H - 14}" text-anchor="middle" font-size="14" fill="#fff">${esc(you)}</text>`;
    const revoked = F.couples.map(({ u, from, to }) => { const [p, q] = from.map(x => pc[x]).sort((m, n) => m[0] - n[0]), mm = (p[0] + q[0]) / 2, h = p[1] + (to ? 25 : 0), n = h + 15, m = readDate(u.marriage);
      if (!to) return strokeOf(`M${p[0]} ${p[1]}H${q[0]}`, '#1f6e7a', 3) + `<circle cx="${mm}" cy="${p[1]}" r="6" fill="#fff" stroke="#1f6e7a" stroke-width="3"/>` + (m ? `<text x="${mm}" y="${p[1] - 13}" text-anchor="middle" font-size="12.5" fill="#5b6570">${m.y}</text>` : '');
      const [e, ey] = pc[to], f = ey - 25, k2 = (n + f) / 2 + 6;
      return strokeOf(`M${p[0]} ${h}V${n}H${q[0]}V${h}`, '#1f6e7a', 3) + strokeOf(Math.abs(e - mm) < 2 ? `M${mm} ${n}V${f}` : elbow(mm, n, e, f, k2), '#1f6e7a', 3) + `<circle cx="${mm}" cy="${n}" r="6" fill="#fff" stroke="#1f6e7a" stroke-width="3"/>` + (m ? `<text x="${mm + 11}" y="${n + 17}" font-size="12.5" fill="#5b6570">${m.y}</text>` : ''); }).join('');
    svg.innerHTML = `<g class="g-chart">${chart}${pil}${nextPart}</g><g class="g-couples">${revoked}</g><g class="g-map">${drawMap(W, H) || ''}</g>`;
    if (v === 'map') { key = k; lay(); }
  }
  el.onclick = e => { const b = e.target.closest('[data-n],[data-g]'); if (!b) return; if (b.dataset.n) { sel = b.dataset.n; say(personPhrase(who(sel), v)); } else { sel = null; say(groupPhrase(groups[b.dataset.g])); } lay(); };
  obs?.disconnect(); obs = new ResizeObserver(lay); obs.observe(el); lay();
  return { view(x) { v = x; sel = null; lay(); }, get v() { return v; } };
}
const groupPhrase = g => g.ls.map(l => `${PLACE(l)}${tr(': ')}${g.folk.filter(x => x.place === l).map(x => x.name).join(', ')}`).join(tr('; '));
function personPhrase(g, v) {
  if (v === 'chart') return tr('{0} is a station on the {1} line.', g.name, cap(fam(g.p)));
  const c = F.couples.find(x => x.to === g.id), u = F.couples.find(x => x.from.includes(g.id));
  return c ? tr('{0} is the child of {1} and {2}.', g.name, ...c.from.map(x => who(x).name)) : tr('{0} and {1} are a couple.', g.name, who(u.from.find(x => x !== g.id)).name);
}

// --- "I'd like to…": a small phone shows each stage ---
const [A, B] = [G.find(g => g.rank === 2) || G[0], G.find(g => g.rank === 1) || G[0]], cA = A?.c || '#8c2f39', cB = G.find(g => g.c !== cA)?.c || '#3d5f8f';
const placeAt = A?.place ? PLACE(A.place) : '', nameA = A ? `${A.name} ${cap(A.p.surname || '')}` : '';
const toolbar = (on, here) => `<div class="b"><i class="${here === 'houseIcon' ? 'here' : ''}">${ic(I.houseIcon, 17)}</i>${Object.entries(VIEWS).map(([v, x]) => `<span class="${v === on ? 'on' : ''}${here === v ? ' here' : ''}">${x.name}</span>`).join('')}<i class="${here === 'magnifier' ? 'here' : ''}">${ic(I.magnifier, 17)}</i></div>`;
const z = (x, c = '') => `<div class="z ${c}">${x}</div>`;
const lines = `<svg viewBox="0 0 236 300" preserveAspectRatio="xMidYMin slice"><g fill="none" stroke-width="6"><path d="M150 60V84Q150 98 136 98H84Q70 98 70 112" stroke="${cB}"/><path d="M70 24V320" stroke="${cA}"/><path d="M180 130V320" stroke="${cB}"/></g><g fill="#fff" stroke-width="5"><rect x="60" y="50" width="20" height="20" rx="4" stroke="${cA}"/><circle cx="150" cy="58" r="10" stroke="${cB}"/><rect x="60" y="140" width="20" height="20" rx="4" stroke="${cA}"/><circle cx="180" cy="140" r="10" stroke="${cB}"/></g></svg>`;
const world = (x = '') => `<svg class="world" viewBox="0 0 236 300" preserveAspectRatio="xMidYMin slice"><rect width="236" height="340" fill="#c3dbe3"/><path d="M0 30Q50 10 90 40T170 50Q215 60 236 40V230Q190 250 160 220T80 240Q40 250 0 215Z" fill="#fbf6ea"/>${x}</svg>`;
const route = `<path d="M55 190Q90 90 175 95" fill="none" stroke="${cA}" stroke-width="5" stroke-linecap="round"/><g fill="${cA}" stroke="#fff" stroke-width="3"><circle cx="55" cy="190" r="9"/><circle cx="175" cy="95" r="9"/></g>`;
const profile = (i = '') => `<div class="fi">${i === 'x' ? `<span class="r x here">${ic(I.crossIcon, 17)}</span>` : ''}<small${i === 'link' ? ' class="here link-f"' : ''}>${tr('Your great-grandfather')}</small><strong>${esc(B?.name)} ${esc(cap(B?.p.surname || ''))}</strong><small>${esc(B?.yr)}</small>${i.startsWith('env') ? `<span class="r ${i === 'env2' ? 'here' : ''}">${ic(I.envelope, 17)}</span>` : ''}</div>`;
const li = (x, s = '', c = '') => `<div class="li ${c}">${esc(x)}${s ? `<small>${esc(s)}</small>` : ''}</div>`, night = x => z(`<strong>${x}</strong>`, 'bare');
const TASKS = [
  { q: tr('Find someone'), e: [tr('Tap the magnifier at the top.'), tr('Type a name, a place or a year.'), tr('Tap the right line.')],
    s: () => [toolbar('chart', 'magnifier') + z(lines), toolbar('chart') + z(li(A?.name, '', 'here')), toolbar('chart') + z(li(A?.name) + li(nameA, A?.yr, 'here') + (placeAt ? li(placeAt, tr('Place')) : ''))] },
  { q: tr('See how we are related'), e: [tr('On the home page, tap your name.'), tr('In the tree, tap someone.'), tr('Your link is at the top of their page.')],
    s: () => [z(`<strong>${tr('Who are you?')}</strong>${li(tr('You'), '', 'here')}${li('…')}${li('…')}`), toolbar('chart') + z(lines + '<span class="here station"></span>'), toolbar('chart') + z(lines + profile('link'))] },
  { q: tr('Where my family comes from'), e: [tr('Choose Map, at the top.'), tr('Tap “Trace a line back”.'), tr('Move from one step to the next.')],
    s: () => [toolbar('chart', 'map') + z(lines), toolbar('map') + z(world() + `<span class="r pb here">${tr('Trace a line back')}</span>`), toolbar('map') + z(world(route) + '<span class="r pb here">‹ &nbsp; ›</span>')] },
  { q: tr('See figures about the family'), e: [tr('Tap Stats, at the bottom.'), tr('Choose: ages, first names, occupations, families or travels.'), tr('Tap a figure to see who is behind it.')],
    s: () => { const row = (t, c = '') => `<div class="ba ${c}"><span>${t}</span><b>›</b></div>`; return [toolbar('chart') + z(lines + `<span class="r pb here">${tr('Stats')}</span>`), toolbar('chart') + z(row(tr('Ages'), 'here') + row(tr('First names')) + row(tr('Occupations')) + row(tr('Families')) + row(tr('Travels')), 'fig'), toolbar('chart') + z(`<strong>${tr('Ages')}</strong>${row(esc(nameA), 'here')}${row(`${esc(B?.name)} ${esc(cap(B?.p.surname || ''))}`)}`, 'fig')]; } },
  { q: tr('Send a photo or a correction'), e: [tr('Open the person\'s page.'), tr('Tap the envelope at the bottom.'), tr('Complete the message and send it.')],
    s: () => [toolbar('chart') + z(lines + profile('env1')), toolbar('chart') + z(lines + profile('env2')), z(li(nameA) + `<div class="li page">…</div><span class="r here">${tr('Send')}</span>`)] },
  { q: tr('Watch the stories on TV'), e: [tr('On the home page, tap Slideshow.'), tr('The stories play by themselves.'), tr('The arrows move to the next one.')],
    s: () => [z(`<span class="r bright here">${tr('Slideshow')}</span>`, 'bare'), night(esc(nameA)), z(`<strong>${esc(B?.name)} ${esc(cap(B?.p.surname || ''))}</strong><span class="r pb bright here">‹ &nbsp; ›</span>`, 'bare')] },
  { q: tr('Go back to the start'), e: [tr('The cross closes the page.'), tr('“See all” shows the whole tree again.'), tr('The little house takes you home.')],
    s: () => [toolbar('chart') + z(lines + profile('x')), toolbar('chart') + z(lines + `<span class="r pb here">${tr('See all')}</span>`), toolbar('chart', 'houseIcon') + z(lines)] },
];

const pan = $('#pan'); let timer = 0;
function views(v = 'chart') {
  pan.innerHTML = `<div class="choice" role="group" aria-label="${tr('The three views')}">${Object.entries(VIEWS).map(([k, x]) => `<button type="button" data-k="${k}">${ic(I[k])}<b>${x.name}</b><small>${x.what}</small></button>`).join('')}</div>
    ${F ? '<div class="scene"></div>' : ''}<div class="bottom"><p class="said" aria-live="polite"></p><ul class="signs"></ul><a class="go"></a></div>`;
  const s = F ? scene($('.scene', pan), t => { $('.said', pan).textContent = t; }) : { view(x) { this.v = x; } };
  const reveal = k => { s.view(k); const x = VIEWS[k]; $('.said', pan).textContent = x.read;
    $('.signs', pan).innerHTML = x.signs.map(([c, t, m = '']) => `<li><i class="s-${c}" aria-hidden="true">${m}</i>${t}</li>`).join('');
    const g = $('.go', pan); g.href = `tree${x.h}`; g.textContent = x.openIt; for (const b of $$('[data-k]', pan)) b.setAttribute('aria-pressed', b.dataset.k === k); };
  $('.choice', pan).onclick = e => { const b = e.target.closest('[data-k]'); if (b) reveal(b.dataset.k); }; reveal(v);
}
// Phone: the answer takes the place of the list; computer: side by side
function run(tasks = TASKS) {
  pan.innerHTML = `<div class="listEl">${tasks.map((t, i) => `<button type="button" data-t="${i}"><span>${t.q}</span>${ic('<path d="M9 5l7 7-7 7"/>', 18)}</button>`).join('')}</div><div class="demo"></div>`;
  const d = $('.demo', pan);
  const reveal = i => { clearInterval(timer); for (const b of $$('[data-t]', pan)) b.setAttribute('aria-pressed', +b.dataset.t === i);
    const T = tasks[i], S = T.s(); let e = 0;
    d.innerHTML = `<button type="button" class="link" data-list-el>${T.to ? tr('All subjects') : tr('All questions')}</button><h2 tabindex="-1">${T.q}</h2><ol class="stages">${T.e.map((x, k) => `<li><button type="button" data-e="${k}"><b>${k + 1}</b><span>${x}</span></button></li>`).join('')}</ol>${T.to ? `<a class="go" href="tree#chart/${T.to === 'trades' ? 'occupation/all' : `stats/${T.to}`}">${tr('See it in the tree')}</a>` : ''}<div class="phone" aria-hidden="true"></div>`;
    const see = k => { e = k; $('.phone', d).innerHTML = S[e]; for (const b of $$('[data-e]', d)) if (+b.dataset.e === e) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }; see(0);
    d.onclick = x => { const b = x.target.closest('[data-e]'); if (b) { clearInterval(timer); see(+b.dataset.e); } else if (x.target.closest('[data-list-el]')) { clearInterval(timer); pan.classList.remove('reply'); $(`[data-t="${i}"]`, pan).focus(); } };
    if (!still.matches) timer = setInterval(() => see((e + 1) % S.length), T.to ? PROFILE_PACE : PACE); };
  $('.listEl', pan).onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; pan.classList.add('reply'); reveal(+b.dataset.t); if (innerWidth <= 860) $('h2', d).focus({ preventScroll: true }); };
  reveal(0);
}
const ADDRESSES = { run: 'howto', profile: 'profile', stats: 'stats' };
function tab(o) {
  clearInterval(timer); obs?.disconnect(); pan.onclick = null; pan.className = o === 'stats' ? 'run' : o; pan.setAttribute('aria-labelledby', `o-${o}`); pan.scrollTop = 0;
  for (const b of $$('[data-o]')) { b.setAttribute('aria-selected', b.dataset.o === o); b.tabIndex = b.dataset.o === o ? 0 : -1; }
  history.replaceState(null, '', o === 'views' ? location.pathname + location.search : `#${ADDRESSES[o]}`); if (o === 'views') views(); else if (o === 'run') run(); else if (o === 'stats') run(statsTasks(D, YEARS, { toolbar, z, lines })); else showProfile(pan, D, F, { pace: still.matches ? 0 : PROFILE_PACE, esc, ic, I, cap, color, fam, year: e => { const x = readDate(e); return x ? (QUAL[x.q] || '') + x.y : ''; } });
}
$('.tabList').onclick = e => { const b = e.target.closest('[data-o]'); if (b) tab(b.dataset.o); };
$('.tabList').onkeydown = e => { if (!/^Arrow(Left|Right)$/.test(e.key)) return; const l = $$('[data-o]').filter(b => !b.hidden).map(b => b.dataset.o), o = l[(l.indexOf($('[data-o][aria-selected=true]').dataset.o) + (e.key === 'ArrowRight' ? 1 : -1) + l.length) % l.length]; tab(o); $(`#o-${o}`).focus(); };
// The cross goes back to the screen one came from (the tree keeps its view and its profile); otherwise the home page
const leaveView = () => { if (document.referrer.startsWith(new URL('./', location.href).href) && history.length > 1) history.back(); else location.href = './'; };
$('.crossIcon').onclick = e => { if (e.ctrlKey || e.metaKey) return; e.preventDefault(); leaveView(); };
addEventListener('keydown', e => { if (e.key === 'Escape') leaveView(); });
document.title = `${tr('Help')} – ${D.meta.title || tr('Family tree')}`;
if (!F) $('#o-profile').hidden = true;   // tree too small to give an example profile
// Foot of the page: the name and number of this site if it has any (site-version.js) and its deployment (absent locally), then the version of Genealines that runs it, then who made the site (site-version.js),
// with the same envelope as a profile. AUTHOR may be missing: a site-version.js from before 2.9.0 is kept as it is.
const mail = contactLink(D.meta.contact, { tree: D.meta.title }), made = here.AUTHOR ? tr('Created by {0}', `<b>${esc(here.AUTHOR)}</b>`) : '';
const author = !made ? '' : mail ? `<a class="author" href="${esc(mail)}" title="${esc(tr('Write to {0}: a memory, a photo, a correction.', recipient(D)))}"><span>${made}</span>${ic(I.envelope, 17)}</a>` : `<span class="author"><span>${made}</span></span>`;
wireContact(recipient(D));
const foot = $('.version'), say = site => { foot.innerHTML = `${site ? `<span>${site}</span>` : ''}<a href="${REPO}/releases/tag/v${VERSION}" target="_blank" rel="noopener">Genealines ${VERSION}</a>${author}`; };
const site = here.NAME ? esc(`${here.NAME} ${here.SITE}`.trim()) : here.SITE ? tr('Site {0}', esc(here.SITE)) : '';
say(site);
fetch('/access/version').then(r => r.ok ? r.json() : null).then(v => {
  const when = v?.date && `${esc(new Date(v.date).toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' }))}${v.id ? ` (${esc(v.id)})` : ''}`;
  if (when) say(`<span class="when">${site ? tr('{0}, {1}', site, when) : tr('Site: {0}', when)}</span>${site ? `<span class="noWhen">${site}</span>` : ''}`);   // phone: without the deployment, to stay on one line
}).catch(() => { /* offline: the version of Genealines stays */ });
// #faire and #fiche: addresses from before 1.3.0
tab(/^#(howto|faire)$/.test(location.hash) ? 'run' : location.hash === '#stats' ? 'stats' : F && /^#(profile|fiche)$/.test(location.hash) ? 'profile' : 'views');
