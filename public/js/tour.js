// Guided tour of the tree: six stops, on the real buttons. A circle shows where to tap; "Show me" does it instead.
// Offered once per device, under the tree, without hiding anything; then from the help page (tree?tour). Style: css/tour.css.
// a: what the tree lends (js/site.js), without the tour knowing how it works.
import { tr } from './language.js';
import { esc } from './text.js';
const KEY = 'genealines.tour', STOPS = 6;
let seenHere = false;                                           // private browsing: it is remembered for this page only
const alreadySeen = () => { try { return seenHere || !!(localStorage.getItem(KEY) ?? localStorage.getItem('arbre.visite')); } catch { return seenHere; } };
const remember = () => { seenHere = true; try { localStorage.setItem(KEY, '1'); } catch { /* private browsing */ } };
const visible = e => { const r = e?.getBoundingClientRect(); return r && r.width && r.height ? r : null; };

export function createTour(a) {
  let box = null, ringMark = null, i = -1, loop = 0;
  const q = document.getElementById('q'), res = document.getElementById('res'), magnifier = document.getElementById('magnifier');
  const button = v => document.querySelector(`#view [data-v="${v}"]`), crossIcon = () => document.querySelector('#sheet.open .close');
  const closePanel = () => { if (a.profile()) a.close(); }, on = v => { if (a.view() !== v) a.switchTo(v); };
  const [one, two] = a.examples();
  // stop: how far along the line; before: puts the tree in the wanted state; target: what to circle; done: the visitor did it
  const STEP = [
    { stop: 0, t: () => tr('Here is your family'), p: tr('One colour per family, the oldest at the top.'), before() { on('chart'); closePanel(); a.seeAll(); } },
    { stop: 1, t: () => tr('Tap {0}', a.firstName(one)), p: tr('A square is a man, a circle is a woman.'), before() { on('chart'); closePanel(); a.centreOn(one); }, target: () => a.station(one), done: () => a.profile() },
    { stop: 1, t: () => tr('This is their page'), p: tr('Story and family. The cross closes it.'), before() { on('chart'); if (!a.profile()) a.openIt(one); }, target: crossIcon, done: () => !a.profile() },
    { stop: 2, t: () => tr('Tap Couples'), p: tr('The same people, arranged differently.'), before() { on('chart'); closePanel(); }, target: () => button('couples'), done: () => a.view() === 'couples' },
    { stop: 2, t: () => tr('Tap Map'), p: tr('Here, parents are above their children.'), before() { on('couples'); closePanel(); }, target: () => button('map'), done: () => a.view() === 'map' },
    { stop: 3, t: () => tr('This is where they lived'), p: tr('Tap a number to see who was there.'), before() { on('map'); closePanel(); } },
    { stop: 4, t: () => tr('Tap Stats'), p: tr('The family in figures.'), before() { on('map'); closePanel(); }, stats: true, target: () => document.getElementById('stats-map'), done: () => a.stats() },
    { stop: 4, t: () => tr('Five subjects'), p: tr('Ages, first names, occupations, families, travels. Tap one: each figure leads to its people.'), before() { if (!a.stats()) a.openStats(); } },
    { stop: 5, t: () => visible(magnifier) ? tr('Tap the magnifier') : tr('Click the search box'), p: tr('It finds a first name, a village or a year.'), before() { closePanel(); }, target: () => visible(magnifier) ? magnifier : q, done: () => document.activeElement === q },
    { stop: 5, t: () => tr('Choose {0}', a.foundName(two)), p: tr('Tap the name in the list.'), before() { closePanel(); a.search(two); }, target: () => res.hidden ? null : res.children[a.foundRank(two)] || res.children[0], done: () => a.profile() },
    { stop: 6, t: () => tr('Your turn'), p: tr('You can\'t break anything. Help is at the top.'), before() { a.endSearch(); if (!a.profile()) a.openIt(two); } },
  ];
  // Height taken at the bottom of the screen (banner, or tour on a phone): the tree and its buttons move up by as much
  function place() {
    const bottom = box && (box.classList.contains('invites') || innerWidth <= 760);
    box?.classList.toggle('bottom', !!bottom); document.body.classList.toggle('guide-bottom', !!bottom); document.body.classList.toggle('guided', i >= 0);
    const h = bottom ? `${box.offsetHeight}px` : '0px'; if (document.body.style.getPropertyValue('--guide') === h) return;
    document.body.style.setProperty('--guide', h); a.measure();
  }
  function lay(cls, html) {
    if (!box) { box = document.createElement('section'); box.setAttribute('aria-label', tr('Guided tour')); document.body.append(box);
      box.addEventListener('mousedown', e => e.preventDefault()); }   // the search field keeps the cursor
    box.className = `guide ${cls}`; box.innerHTML = html; place();
  }
  function withdraw() { cancelAnimationFrame(loop); box?.remove(); ringMark?.remove(); box = ringMark = null; i = -1; document.body.classList.remove('guide-stats'); place(); }
  // The circle follows its target (the chart slides, the profile rises); a successful gesture leads to the next stage
  function follow() {
    const P = STEP[i]; if (!P) return;
    if (P.done?.()) return goTo(i + 1);
    const c = P.target?.(), r = visible(c), open = x => document.body.classList.contains(x);
    const free = r && !open('home-open') && (!open('searches') || c.matches('li'));   // the open search covers the views
    ringMark.hidden = !free; if (free) { const m = 7, circleEl = c.matches('li') ? 12 : 999; Object.assign(ringMark.style, { left: `${r.left - m}px`, top: `${r.top - m}px`, width: `${r.width + 2 * m}px`, height: `${r.height + 2 * m}px`, borderRadius: `${circleEl}px` }); }
    loop = requestAnimationFrame(follow);
  }
  function goTo(n) {
    cancelAnimationFrame(loop); i = n; const P = STEP[i], end = i === STEP.length - 1;
    const line = Array.from({ length: STOPS }, (_, k) => `${k ? '<u></u>' : ''}<i class="${k < P.stop ? 'g-fact' : k === P.stop ? 'g-there' : ''}"></i>`).join('');
    lay('tour', `<div class="g-top"><div class="g-line" role="img" aria-label="${tr('Stop {0} of {1}', Math.min(P.stop + 1, STOPS), STOPS)}">${line}</div>${end ? '' : `<button type="button" class="g-link" data-g="end">${tr('Skip')}</button>`}</div>
      <div aria-live="polite"><h2>${esc(P.t())}</h2><p>${P.p}</p></div>
      <div class="g-parts">${end ? `<button type="button" class="g-go" data-g="end">${tr('Explore the tree')}</button><a class="g-link" href="help">${tr('Help')}</a>`
        : `<button type="button" class="g-go" data-g="nextPart">${P.target ? tr('Show me') : tr('Next')}</button>${i ? `<button type="button" class="g-link" data-g="before">${tr('Back')}</button>` : ''}`}</div>`);
    document.body.classList.toggle('guide-stats', !!P.stats);   // phone: the only button of the tree shown at this stage
    P.before(); loop = requestAnimationFrame(follow);
  }
  function launch() {
    remember(); if (!one || !two) return;                      // tree without an ancestor to show
    if (!ringMark) { ringMark = document.createElement('div'); ringMark.className = 'ringMark'; ringMark.hidden = true; ringMark.setAttribute('aria-hidden', 'true'); document.body.append(ringMark); }
    goTo(0);
  }
  function offer() {
    if (box || alreadySeen() || !one || !two || a.profile() || document.body.classList.contains('home-open')) return;
    lay('invites', `<p>${tr('First time?')} <span>${tr('A one-minute tour.')}</span></p><div class="g-parts"><button type="button" class="g-go" data-g="yes">${tr('Show me#place')}</button><button type="button" class="g-link" data-g="no">${tr('No thanks')}</button></div>`);
  }
  document.addEventListener('click', e => {
    const g = e.target.closest?.('.guide [data-g]')?.dataset.g; if (!g) return;
    if (g === 'yes') launch(); else if (g === 'nextPart') goTo(i + 1); else if (g === 'before') goTo(i - 1);
    else if (g === 'end') { withdraw(); a.end(); }
    else { remember(); lay('invites', `<p>${tr('All right. You\'ll find it under Help.')}</p>`); setTimeout(() => { if (i < 0) withdraw(); }, 3500); }
  });
  addEventListener('resize', place);
  // Opening a profile is already using the tree: the banner fades
  return { launch, offer, openProfile() { if (box?.classList.contains('invites')) { remember(); withdraw(); } } };
}
