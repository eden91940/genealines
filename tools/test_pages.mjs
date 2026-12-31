// Each page of each tree in a real browser: no error, nothing blocked by the security policy, some content shown.
// Usage: python tools/serve.py 8791, then node tools/test_pages.mjs [address]   (Internet needed: libraries and maps)
import { readFileSync } from 'node:fs';
import { exampleFamily } from '../public/js/example.js';
import { TREES } from '../server/trees.js';
import { sleep, launch, openTab } from './chrome.mjs';
const BASE = process.argv[2] || 'http://localhost:8791', PAGES = [['/', 'nav a'], ['/entry.html', '#links button'], ['/admin.html', '#key']];
for (const a of Object.keys(TREES)) {
  const D = JSON.parse(readFileSync(new URL(`../public/trees/${a}/family-${a}.json`, import.meta.url), 'utf8')), { meta } = D, profile = `person/${meta.root}`;
  PAGES.push([`/${a}/`, '#storyBox h1, #band h2'], [`/${a}/tree#chart/${profile}`, '#sheet.open h2'], [`/${a}/tree#couples/${profile}`, '.vc-t'], [`/${a}/tree#chart/occupation/all`, '#sheet.open .t-list button'], [`/${a}/tree#map/occupation/all`, '#sheet.open .t-list button'], [`/${a}/tree#chart/stats/home`, '#sheet.open .s-line'], [`/${a}/tree#couples/stats/ages`, '#sheet.open .s-gen'], [`/${a}/tree#map/stats/travels`, '#sheet.open .t-row'], [`/${a}/tree#map`, '.leaflet-marker-icon'],
    [`/${a}/slideshow`, '#slides h1'], [`/${a}/help`, '.choice button'], [`/${a}/help#stats`, '.phone .ba'], ...(exampleFamily(D) ? [[`/${a}/help#profile`, '.parts button']] : []), [`/${a}/tree?lang=de#chart`, '#chart path'],
    // Addresses from before 1.3.0
    [`/${a}/arbre.html#plan/personne/${meta.root}`, '#sheet.open h2'], [`/${a}/arbre.html#carte`, '.leaflet-marker-icon']);
}
let ko = 0; const { port, end } = await launch();
async function visit([path, landmark]) {
  const mistakes = [];
  const o = await openTab(port, (m, p) => {
    if (m === 'Runtime.exceptionThrown') mistakes.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
    if (m === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(p.type)) mistakes.push(p.args.map(a => a.value ?? a.description).join(' '));
    if (m === 'Log.entryAdded' && p.entry.level === 'error' && !/\/access\//.test(p.entry.url || '')) mistakes.push(`${p.entry.text} ${p.entry.url || ''}`);   // serve.py has no access control
  });
  try {
    for (const d of ['Page', 'Runtime', 'Log']) await o.cdp(`${d}.enable`);
    await o.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('genealines.tour','1');localStorage.setItem('genealines.me.'+location.pathname.split('/')[1],'{"tour":true}')}catch{}` });
    await o.cdp('Page.navigate', { url: BASE + path });
    let visited = false; for (let i = 0; i < 80 && !visited; i++) { await sleep(150); visited = await o.js(`!!document.querySelector(${JSON.stringify(landmark)})`).catch(() => false); }
    if (!visited) mistakes.push(`nothing for "${landmark}"`);
    await sleep(1500);                                       // maps and images that arrive later
  } catch (e) { mistakes.push(e.message); } finally { await o.cdp('Page.close').catch(() => {}); o.close(); }
  if (mistakes.length) ko++;
  console.log(`${mistakes.length ? 'ERROR' : 'ok    '} ${path}${[...new Set(mistakes)].map(f => `\n         ${String(f).slice(0, 400)}`).join('')}`);
}
const file = [...PAGES]; await Promise.all(Array.from({ length: 4 }, async () => { while (file.length) await visit(file.shift()); }));
await end(); console.log(`=> ${PAGES.length} pages, ${ko} with an error.`); process.exit(ko ? 1 : 0);
