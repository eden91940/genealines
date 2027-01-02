// Zoom of the photos, the chart and the page, with real gestures sent to Chrome (trackpad, Ctrl + wheel, wheel, mouse, fingers).
// Usage: python tools/serve.py 8791, then node tools/test_zoom.mjs [address]; Chrome elsewhere: CHROME variable
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep, launch, openTab } from './chrome.mjs';
import { FIRST } from '../server/trees.js';

const BASE = process.argv[2] || `http://localhost:8791/${FIRST}/`;
// A deceased person with a photo (two if possible) and ancestors shown, the closest to the root
const D = JSON.parse(readFileSync(new URL(`../public/trees/${new URL(BASE).pathname.split('/')[1]}/family-${new URL(BASE).pathname.split('/')[1]}.json`, import.meta.url), 'utf8'));
const ADDRESS = { chart: 'chart', couples: 'couples', map: 'map' };
const PERSON = 'person/' + (() => { const P = new Map(D.people.map(p => [p.id, p])), file = [D.meta.root];
  for (const id of file) file.push(...(D.unions.find(u => u.children?.includes(id))?.partners || []));
  for (const n of [2, 1]) { const id = file.find(id => P.get(id)?.photos?.length >= n && !P.get(id).living); if (id) return id; }
  console.log('No ancestor with a photo in this tree: nothing to try.'); process.exit(0); })();

async function tab(port, { mobile = false, address }) {
  const { cdp, js } = await openTab(port);
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', mobile ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true } : { width: 1300, height: 800, deviceScaleFactor: 1, mobile: false });
  if (mobile) await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('genealines.me.'+location.pathname.split('/')[1],'{"tour":true}')}catch{}
    addEventListener('wheel', e => { window.latest = e; }, { capture: true, passive: true });` });
  await cdp('Page.navigate', { url: BASE + '#' + address });
  for (let i = 0; !await js(`!!document.querySelector('#sheet.open [data-photo]')`); i++) { if (i > 60) throw new Error('page not loaded: ' + address); await sleep(150); }
  await sleep(1200); // end of the transitions
  const two = (type, x, y, e) => cdp('Input.dispatchTouchEvent', { type, touchPoints: e ? [{ x: x - e, y, id: 0 }, { x: x + e, y, id: 1 }] : [] });
  const pinch = async (x, y, f) => {
    if (mobile) { const [e0, e1] = f > 1 ? [40, 40 * f] : [160, 160 * f]; await two('touchStart', x, y, e0); for (let i = 1; i <= 12; i++) { await two('touchMove', x, y, e0 + (e1 - e0) * i / 12); await sleep(16); } await two('touchEnd'); }
    else await cdp('Input.synthesizePinchGesture', { x, y, scaleFactor: f, relativeSpeed: 400, gestureSourceType: 'mouse' });
    await sleep(450);
  };
  const wheel = (x, y, dy, ctrl) => cdp('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy, modifiers: ctrl ? 2 : 0 }).then(() => sleep(450));
  const mouseAt = (type, x, y, nb = 1) => cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: nb });
  const click = async (x, y, nb = 1) => { for (let i = 1; i <= nb; i++) { await mouseAt('mousePressed', x, y, i); await mouseAt('mouseReleased', x, y, i); } await sleep(500); };
  const drag = async (x, y, dx, dy) => { await mouseAt('mousePressed', x, y); for (let i = 1; i <= 5; i++) await mouseAt('mouseMoved', x + dx * i / 5, y + dy * i / 5); await mouseAt('mouseReleased', x + dx, y + dy); await sleep(300); };
  const finger = (type, x, y) => cdp('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const tap = async (x, y, nb = 1) => { for (let i = 0; i < nb; i++) { await finger('touchStart', x, y); await finger('touchEnd'); await sleep(60); } await sleep(600); };
  return { cdp, js, pinch, wheel, click, drag, finger, tap,
    page: () => js('visualViewport.scale'), chart: () => js(`d3.zoomTransform(document.querySelector('#chart')).k`), tree: () => js(`d3.zoomTransform(document.querySelector('.vc-view')).k`),
    map: () => js(`document.querySelector('#map .leaflet-tile-pane, #map .leaflet-map-pane') ? [...document.querySelectorAll('#map .leaflet-proxy')].map(e => e.style.transform).join() : ''`),
    // Size of the photo on screen, relative to its starting size
    photo: () => js(`(() => { const i = document.querySelector('.viewer img'); return i ? i.getBoundingClientRect().width / i.offsetWidth : null; })()`),
    frame: () => js(`(() => { const r = document.querySelector('.viewer img').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })()`),
    openIt: async () => { await js(`document.querySelector('#sheet [data-photo]').click()`); await sleep(500); },
    close: async () => { await js(`document.querySelector('.v-close').click()`); await sleep(300); },
    capture: async f => writeFileSync(f, Buffer.from((await cdp('Page.captureScreenshot')).data, 'base64')) };
}

let ko = 0;
const verified = (what, ok, visited) => { if (!ok) ko++; console.log(`${ok ? 'ok    ' : 'ERROR'} ${what} (${typeof visited === 'number' ? +visited.toFixed(2) : JSON.stringify(visited)})`); };
const one = x => Math.abs(x - 1) < .02;

// Three independent parts, at the same time, each in its own Chrome
const SECTIONS = [async port => {
  const o = await tab(port, { address: 'chart/' + PERSON });
  await o.openIt(); const k0 = await o.chart();
  await o.pinch(650, 380, 2);
  verified('trackpad on the photo: the page does not zoom', one(await o.page()), await o.page());
  verified('trackpad on the photo: the photo zooms', await o.photo() > 1.3, await o.photo());
  verified('trackpad on the photo: the chart behind does not move', await o.chart() === k0, await o.chart());
  if (process.env.CAPTURE) await o.capture(join(process.env.CAPTURE, 'pc.png'));
  await o.pinch(650, 380, .2);
  verified('trackpad, pinch in: back to the starting size', one(await o.photo()), await o.photo());
  await o.pinch(1200, 700, 2);
  verified('trackpad on the dark backdrop: the page does not zoom', one(await o.page()), await o.page());
  await o.close(); verified('photo closed: page at its own size', one(await o.page()), await o.page());
  await o.openIt(); verified('photo reopened at its own size', one(await o.photo()), await o.photo());
  await o.wheel(650, 380, -100, true);
  verified('Ctrl + wheel on the photo: kept by the site', await o.js('latest.defaultPrevented'), true);
  verified('Ctrl + wheel: one notch stays measured', await o.photo() > 1.05 && await o.photo() < 1.5, await o.photo());
  await o.wheel(650, 380, -100); for (let i = 0; i < 3; i++) await o.wheel(650, 380, -300);
  verified('wheel alone: the photo zooms', await o.photo() > 1.5, await o.photo());
  const a = await o.frame(); await o.drag(650, 380, 60, 40); const b = await o.frame();
  verified('enlarged photo: it moves with the mouse', Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]) > 10, b.map(Math.round));
  verified('a drag does not close the photo', await o.photo() !== null, true);
  await o.click(650, 380, 2); verified('double-click on the enlarged photo: starting size', one(await o.photo()), await o.photo());
  await o.click(650, 380, 2); verified('double-click: the photo zooms', await o.photo() > 2, await o.photo());
  await o.js(`document.querySelector('.v-following')?.click()`); await sleep(400);
  if (await o.js(`!!document.querySelector('.v-following')`)) verified('next photo: starting size', one(await o.photo()), await o.photo());
  await o.click(40, 700); verified('click beside it: the photo closes', await o.photo() === null, await o.photo());
  const k1 = await o.chart(); await o.wheel(500, 400, -100, true); const r = await o.chart() / k1;
  verified('Ctrl + wheel on the chart: one notch stays measured', r > 1.05 && r < 1.5, r);
}, async port => {
  for (const [view, measured] of [['chart', 'chart'], ['couples', 'tree'], ['map', 'map']]) {
    const o = await tab(port, { address: ADDRESS[view] + '/' + PERSON });
    await o.pinch(1150, 500, 2); const z = await o.page(), before = await o[measured]();
    verified(`${view}: trackpad on the profile, the page zooms`, z > 1.3, z);
    await o.pinch(300, 300, .2);
    verified(`${view}: pinching in above the view brings the page back to its size`, one(await o.page()), await o.page());
    verified(`${view}: this gesture does not touch the view`, await o[measured]() === before, true);
    await o.pinch(300, 300, 1.6); verified(`${view}: then the trackpad zooms the view, not the page`, one(await o.page()) && await o[measured]() !== before, await o.page());
  }
}, async port => {
  let o = await tab(port, { mobile: true, address: 'chart/' + PERSON });
  await o.openIt(); await o.pinch(195, 380, 2);
  verified('phone, two fingers: the page does not zoom', one(await o.page()), await o.page());
  verified('phone, two fingers: the photo zooms', await o.photo() > 1.3, await o.photo());
  if (process.env.CAPTURE) await o.capture(join(process.env.CAPTURE, 'phone.png'));
  const c = await o.frame(); await o.finger('touchStart', 200, 400); for (let i = 1; i < 6; i++) await o.finger('touchMove', 200 - i * 12, 400); await o.finger('touchEnd'); await sleep(300);
  verified('phone, one finger: the enlarged photo moves', Math.abs((await o.frame())[0] - c[0]) > 10, (await o.frame()).map(Math.round));
  await o.pinch(195, 380, .2); verified('phone, two fingers: back to the starting size', one(await o.photo()), await o.photo());
  await o.tap(195, 380, 2); verified('phone, double tap: the photo zooms', await o.photo() > 2, await o.photo());
  await o.tap(195, 380, 2); verified('phone, double tap: starting size', one(await o.photo()), await o.photo());
  await o.tap(195, 800); verified('phone, tap beside it: the photo closes', await o.photo() === null, await o.photo());
  for (const view of ['chart', 'couples', 'map']) {
    o = await tab(port, { mobile: true, address: ADDRESS[view] + '/' + PERSON });
    await o.pinch(195, 700, 2); const z = await o.page();
    verified(`phone, ${view}: two fingers on the profile, the page zooms`, z > 1.3, z);
    await o.pinch(195, 200, .2);
    verified(`${view}: pinching in above the view brings the page back to its size`, one(await o.page()), await o.page());
  }
  // Profile pulled from its text by a long press; a finger that moves at once scrolls
  o = await tab(port, { mobile: true, address: 'chart/' + PERSON });
  const state = () => o.js(`(() => { const s = document.querySelector('#sheet'), b = s.querySelector('.body'); return { open: s.classList.contains('open'), big: s.classList.contains('big'), held: s.classList.contains('held'), height: Math.round(s.getBoundingClientRect().height), scroll: Math.round(b?.scrollTop) }; })()`);
  const swipe = async (y, dy, hold, x = 195) => { await o.finger('touchStart', x, y); await sleep(hold); for (let i = 1; i <= 15; i++) { await o.finger('touchMove', x, y + dy * i / 15); await sleep(16); } const during = await state(); await sleep(250); await o.finger('touchEnd'); await sleep(700); return [during, await state()]; };
  let [d, s] = await swipe(700, -400, 450);
  verified('phone, long press on the text then up: the profile follows the finger', d.held && d.height > 700 && !d.scroll, d);
  verified('phone, long press then up: enlarged profile, text not scrolled', s.big && !s.held && !s.scroll, s);
  await o.js(`document.querySelector('#sheet .body').insertAdjacentHTML('beforeend', '<div style="height:3000px"></div>')`);
  [, s] = await swipe(700, -300, 0); verified('phone, quick finger on the text: it scrolls, the profile does not move', s.scroll > 150 && s.big, s);
  const scrolled = s.scroll;
  [, s] = await swipe(400, 350, 450); verified('phone, long press then down: back to half, text where it was', s.open && !s.big && s.scroll === scrolled, s);
  const at = await o.js(`(() => { const r = document.querySelector('#sheet .foot button').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`), address = await o.js('location.hash');
  [, s] = await swipe(at[1], -400, 450, at[0]); verified('phone, long press from a button: pulls without clicking', s.big && await o.js('location.hash') === address, s);
  // A thumb that rolls 14 px while it presses, then pulls down
  await o.finger('touchStart', 195, 400); for (let i = 1; i <= 7; i++) { await sleep(40); await o.finger('touchMove', 195, 400 + i * 2); }
  await sleep(200); d = await state(); for (let i = 1; i <= 15; i++) { await o.finger('touchMove', 195, 414 + i * 23); await sleep(16); }
  await sleep(250); await o.finger('touchEnd'); await sleep(700); s = await state();
  verified('phone, long press with a thumb that drifts: held, then pulled', d.held && d.scroll === scrolled && s.open && !s.big, [d, s]);
  [, s] = await swipe(600, 230, 450); verified('phone, long press then down from half: closed', !s.open, s);
  // In each view: half of the screen by default; the bar darkens when it is held; a double tap on the enlarged profile brings back half and frames the view again
  for (const [view, measured] of [['chart', `d3.zoomTransform(document.querySelector('#chart')).toString()`], ['couples', `d3.zoomTransform(document.querySelector('.vc-view')).toString()`], ['map', `document.querySelector('#map .leaflet-map-pane').style.transform + document.querySelector('#map .leaflet-proxy').style.transform`]]) {
    o = await tab(port, { mobile: true, address: ADDRESS[view] + '/' + PERSON });
    await sleep(900); s = await state(); verified(`phone, ${view}: the profile takes half of the screen`, Math.abs(s.height - 422) < 2, s.height);
    const framed = await o.js(measured);
    await o.finger('touchStart', 120, 437); await sleep(60); d = await state(); for (let i = 1; i <= 10; i++) { await o.finger('touchMove', 120, 437 - i * 35); await sleep(16); } await o.finger('touchEnd'); await sleep(500);
    s = await state(); verified(`phone, ${view}: bar held at once, profile enlarged`, d.held && s.big && !s.held, [d.held, s.big]);
    // The view moves behind the enlarged profile, then the double tap
    await o.js(view === 'chart' ? `d3.select('#chart').call(d3.zoom().transform, d3.zoomIdentity)` : '1');
    const spot = await o.js(`(() => { const b = document.querySelector('#sheet .body').getBoundingClientRect(); for (let y = b.top + 20; y < b.bottom - 10; y += 8) for (const x of [30, 195, 360]) if (!document.elementFromPoint(x, y)?.closest('a, button, summary, label, [data-photo], [data-id]')) return [x, y]; })()`);
    await o.tap(...spot); verified(`phone, ${view}: a single tap leaves the profile enlarged`, (await state()).big, true);
    await o.tap(...spot, 2); await sleep(900); s = await state();
    verified(`phone, ${view}: double tap, back to half, view framed as at the start`, s.open && !s.big && Math.abs(s.height - 422) < 2 && await o.js(measured) === framed, [s.height, framed, await o.js(measured)]);
    // From half: a quick double tap enlarges; two slower taps (the sheet is already held) bring it back
    const low = [spot[0], 800 - 130]; await o.js(`document.querySelector('#sheet .body').insertAdjacentHTML('afterbegin', '<div style="height:900px"></div>')`);
    await o.tap(...low, 2); verified(`phone, ${view}: double tap from half, enlarged`, (await state()).big, true);
    for (let i = 0; i < 2; i++) { await o.finger('touchStart', ...low); await sleep(230); await o.finger('touchEnd'); await sleep(40); }
    await sleep(900); s = await state(); verified(`phone, ${view}: two slower taps, back to half`, s.open && !s.big && !s.held, s);
    if (process.env.CAPTURE) await o.capture(join(process.env.CAPTURE, `half-${view}.png`));
  }
  // Site updated while the page was in the background: it loads again when it comes back
  await o.js(`{ const real = fetch; let n = 0; window.fetch = (u, ...a) => String(u).includes('/access/version') ? Promise.resolve(new Response(JSON.stringify({ id: 'v' + n++ }))) : real(u, ...a); } window.old = true;
    const m = await import(new URL('fresh.js', document.querySelector('script[src*="site.js"]').src)); m.keepFresh(); dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));`.replace(/^/, '(async () => {') + '})()').catch(() => {});
  await sleep(1500); verified('page shown again after an update: loaded again', !await o.js('window.old'), await o.js('!!window.old'));
}];
// PART=0, 1 or 2: a single part (photo on a computer, views on a computer, phone)
await Promise.all(SECTIONS.filter((_, i) => !process.env.PART || +process.env.PART === i).map(async part => { const c = await launch(); try { await part(c.port); } catch (e) { ko++; console.log('ERROR', e.message); } finally { await c.end(); } }));
console.log(ko ? `${ko} error(s)` : 'All good'); process.exit(ko ? 1 : 0);
