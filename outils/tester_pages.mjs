// Chaque page de chaque arbre dans un vrai navigateur : aucune erreur, rien de bloqué par la politique de sécurité, un contenu affiché.
// Usage : python outils/servir.py 8791, puis node outils/tester_pages.mjs [adresse]   (Internet nécessaire : bibliothèques et cartes)
import { readFileSync } from 'node:fs';
import { familleExemple } from '../public/js/exemple.js';
import { ARBRES } from '../serveur/arbres.js';
import { dodo, lancer, ouvrirOnglet } from './chrome.mjs';
const BASE = process.argv[2] || 'http://localhost:8791', PAGES = [['/', 'nav a'], ['/entry.html', '#liens button'], ['/admin.html', '#cle']];
for (const a of Object.keys(ARBRES)) {
  const D = JSON.parse(readFileSync(new URL(`../public/arbres/${a}/famille-${a}.json`, import.meta.url), 'utf8')), { meta } = D, fiche = `person/${meta.racine}`;
  PAGES.push([`/${a}/`, '#recit h1, #bande h2'], [`/${a}/tree#chart/${fiche}`, '#volet.ouvert h2'], [`/${a}/tree#couples/${fiche}`, '.vc-t'], [`/${a}/tree#map`, '.leaflet-marker-icon'],
    [`/${a}/slideshow`, '#diapo h1'], [`/${a}/help`, '.choix button'], ...(familleExemple(D) ? [[`/${a}/help#profile`, '.parties button']] : []), [`/${a}/tree?lang=de#chart`, '#plan path'],
    // Adresses d'avant la 1.3.0
    [`/${a}/arbre.html#plan/personne/${meta.racine}`, '#volet.ouvert h2'], [`/${a}/arbre.html#carte`, '.leaflet-marker-icon']);
}
let ko = 0; const { port, fin } = await lancer();
async function visiter([chemin, repere]) {
  const fautes = [];
  const o = await ouvrirOnglet(port, (m, p) => {
    if (m === 'Runtime.exceptionThrown') fautes.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
    if (m === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(p.type)) fautes.push(p.args.map(a => a.value ?? a.description).join(' '));
    if (m === 'Log.entryAdded' && p.entry.level === 'error' && !/\/acces\//.test(p.entry.url || '')) fautes.push(`${p.entry.text} ${p.entry.url || ''}`);   // servir.py n'a pas de contrôle d'accès
  });
  try {
    for (const d of ['Page', 'Runtime', 'Log']) await o.cdp(`${d}.enable`);
    await o.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('arbre.visite','1');localStorage.setItem('arbre.moi','{"visite":true}')}catch{}` });
    await o.cdp('Page.navigate', { url: BASE + chemin });
    let vu = false; for (let i = 0; i < 80 && !vu; i++) { await dodo(150); vu = await o.js(`!!document.querySelector(${JSON.stringify(repere)})`).catch(() => false); }
    if (!vu) fautes.push(`rien pour « ${repere} »`);
    await dodo(1500);                                       // cartes et images qui arrivent après
  } catch (e) { fautes.push(e.message); } finally { await o.cdp('Page.close').catch(() => {}); o.fermer(); }
  if (fautes.length) ko++;
  console.log(`${fautes.length ? 'ERREUR' : 'ok    '} ${chemin}${[...new Set(fautes)].map(f => `\n         ${String(f).slice(0, 400)}`).join('')}`);
}
const file = [...PAGES]; await Promise.all(Array.from({ length: 4 }, async () => { while (file.length) await visiter(file.shift()); }));
await fin(); console.log(`=> ${PAGES.length} pages, ${ko} en erreur.`); process.exit(ko ? 1 : 0);
