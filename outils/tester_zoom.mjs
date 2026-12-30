// Zoom des photos, du plan et de la page, avec de vrais gestes envoyés à Chrome (pavé tactile, Ctrl + molette, molette, souris, doigts).
// Usage : python outils/servir.py 8791, puis node outils/tester_zoom.mjs [adresse] ; Chrome ailleurs : variable CHROME
import { readFileSync, writeFileSync } from 'node:fs';
import { dodo, lancer, ouvrirOnglet } from './chrome.mjs';
import { PREMIER } from '../serveur/arbres.js';

const BASE = process.argv[2] || `http://localhost:8791/${PREMIER}/`;
// Une personne décédée qui a une photo (deux si possible) et des ancêtres affichés, la plus proche de la racine
const D = JSON.parse(readFileSync(new URL(`../public/arbres/${new URL(BASE).pathname.split('/')[1]}/famille-${new URL(BASE).pathname.split('/')[1]}.json`, import.meta.url), 'utf8'));
const ADRESSE = { plan: 'chart', couples: 'couples', carte: 'map' };
const PERSONNE = 'person/' + (() => { const P = new Map(D.personnes.map(p => [p.id, p])), file = [D.meta.racine];
  for (const id of file) file.push(...(D.unions.find(u => u.enfants?.includes(id))?.conjoints || []));
  for (const n of [2, 1]) { const id = file.find(id => P.get(id)?.photos?.length >= n && !P.get(id).vivant); if (id) return id; }
  console.log('Aucun ancêtre avec photo dans cet arbre : rien à essayer.'); process.exit(0); })();

async function onglet(port, { mobile = false, adresse }) {
  const { cdp, js } = await ouvrirOnglet(port);
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', mobile ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true } : { width: 1300, height: 800, deviceScaleFactor: 1, mobile: false });
  if (mobile) await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('arbre.moi','{"visite":true}')}catch{}
    addEventListener('wheel', e => { window.derniere = e; }, { capture: true, passive: true });` });
  await cdp('Page.navigate', { url: BASE + '#' + adresse });
  for (let i = 0; !await js(`!!document.querySelector('#volet.ouvert [data-photo]')`); i++) { if (i > 60) throw new Error('page non chargée : ' + adresse); await dodo(150); }
  await dodo(1200); // fin des transitions
  const deux = (type, x, y, e) => cdp('Input.dispatchTouchEvent', { type, touchPoints: e ? [{ x: x - e, y, id: 0 }, { x: x + e, y, id: 1 }] : [] });
  const pince = async (x, y, f) => {
    if (mobile) { const [e0, e1] = f > 1 ? [40, 40 * f] : [160, 160 * f]; await deux('touchStart', x, y, e0); for (let i = 1; i <= 12; i++) { await deux('touchMove', x, y, e0 + (e1 - e0) * i / 12); await dodo(16); } await deux('touchEnd'); }
    else await cdp('Input.synthesizePinchGesture', { x, y, scaleFactor: f, relativeSpeed: 400, gestureSourceType: 'mouse' });
    await dodo(450);
  };
  const roue = (x, y, dy, ctrl) => cdp('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy, modifiers: ctrl ? 2 : 0 }).then(() => dodo(450));
  const souris = (type, x, y, nb = 1) => cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: nb });
  const clic = async (x, y, nb = 1) => { for (let i = 1; i <= nb; i++) { await souris('mousePressed', x, y, i); await souris('mouseReleased', x, y, i); } await dodo(500); };
  const glisser = async (x, y, dx, dy) => { await souris('mousePressed', x, y); for (let i = 1; i <= 5; i++) await souris('mouseMoved', x + dx * i / 5, y + dy * i / 5); await souris('mouseReleased', x + dx, y + dy); await dodo(300); };
  const doigt = (type, x, y) => cdp('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const taper = async (x, y, nb = 1) => { for (let i = 0; i < nb; i++) { await doigt('touchStart', x, y); await doigt('touchEnd'); await dodo(60); } await dodo(600); };
  return { cdp, js, pince, roue, clic, glisser, doigt, taper,
    page: () => js('visualViewport.scale'), plan: () => js(`d3.zoomTransform(document.querySelector('#plan')).k`), arbre: () => js(`d3.zoomTransform(document.querySelector('.vc-vue')).k`),
    carte: () => js(`document.querySelector('#carte .leaflet-tile-pane, #carte .leaflet-map-pane') ? [...document.querySelectorAll('#carte .leaflet-proxy')].map(e => e.style.transform).join() : ''`),
    // Taille de la photo à l'écran, rapportée à sa taille de départ
    photo: () => js(`(() => { const i = document.querySelector('.visionneuse img'); return i ? i.getBoundingClientRect().width / i.offsetWidth : null; })()`),
    cadre: () => js(`(() => { const r = document.querySelector('.visionneuse img').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })()`),
    ouvrir: async () => { await js(`document.querySelector('#volet [data-photo]').click()`); await dodo(500); },
    fermer: async () => { await js(`document.querySelector('.v-fermer').click()`); await dodo(300); },
    capture: async f => writeFileSync(f, Buffer.from((await cdp('Page.captureScreenshot')).data, 'base64')) };
}

let ko = 0;
const verifie = (quoi, ok, vu) => { if (!ok) ko++; console.log(`${ok ? 'ok    ' : 'ERREUR'} ${quoi} (${typeof vu === 'number' ? +vu.toFixed(2) : JSON.stringify(vu)})`); };
const un = x => Math.abs(x - 1) < .02;

// Trois parties indépendantes, en même temps, chacune dans son Chrome
const PARTIES = [async port => {
  const o = await onglet(port, { adresse: 'chart/' + PERSONNE });
  await o.ouvrir(); const k0 = await o.plan();
  await o.pince(650, 380, 2);
  verifie('pavé sur la photo : la page ne grossit pas', un(await o.page()), await o.page());
  verifie('pavé sur la photo : la photo grossit', await o.photo() > 1.3, await o.photo());
  verifie('pavé sur la photo : le plan derrière ne bouge pas', await o.plan() === k0, await o.plan());
  if (process.env.CAPTURE) await o.capture(join(process.env.CAPTURE, 'pc.png'));
  await o.pince(650, 380, .2);
  verifie('pavé, pincer : retour à la taille de départ', un(await o.photo()), await o.photo());
  await o.pince(1200, 700, 2);
  verifie('pavé sur le fond sombre : la page ne grossit pas', un(await o.page()), await o.page());
  await o.fermer(); verifie('photo fermée : page à sa taille', un(await o.page()), await o.page());
  await o.ouvrir(); verifie('photo rouverte à sa taille', un(await o.photo()), await o.photo());
  await o.roue(650, 380, -100, true);
  verifie('Ctrl + molette sur la photo : gardé par le site', await o.js('derniere.defaultPrevented'), true);
  verifie('Ctrl + molette : un cran reste mesuré', await o.photo() > 1.05 && await o.photo() < 1.5, await o.photo());
  await o.roue(650, 380, -100); for (let i = 0; i < 3; i++) await o.roue(650, 380, -300);
  verifie('molette seule : la photo grossit', await o.photo() > 1.5, await o.photo());
  const a = await o.cadre(); await o.glisser(650, 380, 60, 40); const b = await o.cadre();
  verifie('photo agrandie : elle se déplace à la souris', Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]) > 10, b.map(Math.round));
  verifie('un glisser ne ferme pas la photo', await o.photo() !== null, true);
  await o.clic(650, 380, 2); verifie('double-clic sur la photo agrandie : taille de départ', un(await o.photo()), await o.photo());
  await o.clic(650, 380, 2); verifie('double-clic : la photo grossit', await o.photo() > 2, await o.photo());
  await o.js(`document.querySelector('.v-suiv')?.click()`); await dodo(400);
  if (await o.js(`!!document.querySelector('.v-suiv')`)) verifie('photo suivante : taille de départ', un(await o.photo()), await o.photo());
  await o.clic(40, 700); verifie('clic à côté : la photo se ferme', await o.photo() === null, await o.photo());
  const k1 = await o.plan(); await o.roue(500, 400, -100, true); const r = await o.plan() / k1;
  verifie('Ctrl + molette sur le plan : un cran reste mesuré', r > 1.05 && r < 1.5, r);
}, async port => {
  for (const [vue, mesure] of [['plan', 'plan'], ['couples', 'arbre'], ['carte', 'carte']]) {
    const o = await onglet(port, { adresse: ADRESSE[vue] + '/' + PERSONNE });
    await o.pince(1150, 500, 2); const z = await o.page(), avant = await o[mesure]();
    verifie(`${vue} : pavé sur la fiche, la page grossit`, z > 1.3, z);
    await o.pince(300, 300, .2);
    verifie(`${vue} : pincer au-dessus de la vue ramène la page à sa taille`, un(await o.page()), await o.page());
    verifie(`${vue} : ce geste ne touche pas à la vue`, await o[mesure]() === avant, true);
    await o.pince(300, 300, 1.6); verifie(`${vue} : ensuite le pavé zoome la vue, pas la page`, un(await o.page()) && await o[mesure]() !== avant, await o.page());
  }
}, async port => {
  let o = await onglet(port, { mobile: true, adresse: 'chart/' + PERSONNE });
  await o.ouvrir(); await o.pince(195, 380, 2);
  verifie('téléphone, deux doigts : la page ne grossit pas', un(await o.page()), await o.page());
  verifie('téléphone, deux doigts : la photo grossit', await o.photo() > 1.3, await o.photo());
  if (process.env.CAPTURE) await o.capture(join(process.env.CAPTURE, 'tel.png'));
  const c = await o.cadre(); await o.doigt('touchStart', 200, 400); for (let i = 1; i < 6; i++) await o.doigt('touchMove', 200 - i * 12, 400); await o.doigt('touchEnd'); await dodo(300);
  verifie('téléphone, un doigt : la photo agrandie se déplace', Math.abs((await o.cadre())[0] - c[0]) > 10, (await o.cadre()).map(Math.round));
  await o.pince(195, 380, .2); verifie('téléphone, deux doigts : retour à la taille de départ', un(await o.photo()), await o.photo());
  await o.taper(195, 380, 2); verifie('téléphone, double appui : la photo grossit', await o.photo() > 2, await o.photo());
  await o.taper(195, 380, 2); verifie('téléphone, double appui : taille de départ', un(await o.photo()), await o.photo());
  await o.taper(195, 800); verifie('téléphone, appui à côté : la photo se ferme', await o.photo() === null, await o.photo());
  for (const vue of ['plan', 'couples', 'carte']) {
    o = await onglet(port, { mobile: true, adresse: ADRESSE[vue] + '/' + PERSONNE });
    await o.pince(195, 700, 2); const z = await o.page();
    verifie(`téléphone, ${vue} : deux doigts sur la fiche, la page grossit`, z > 1.3, z);
    await o.pince(195, 200, .2);
    verifie(`${vue} : pincer au-dessus de la vue ramène la page à sa taille`, un(await o.page()), await o.page());
  }
}];
// PARTIE=0, 1 ou 2 : une seule partie (photo sur ordinateur, vues sur ordinateur, téléphone)
await Promise.all(PARTIES.filter((_, i) => !process.env.PARTIE || +process.env.PARTIE === i).map(async partie => { const c = await lancer(); try { await partie(c.port); } catch (e) { ko++; console.log('ERREUR', e.message); } finally { await c.fin(); } }));
console.log(ko ? `${ko} erreur(s)` : 'Tout est bon'); process.exit(ko ? 1 : 0);
