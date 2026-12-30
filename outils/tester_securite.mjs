// Sécurité et chargement des pages : node outils/tester_securite.mjs
// Aucun script dans les pages, chaque adresse extérieure permise par la politique de sécurité, chaque bibliothèque vérifiée par son empreinte,
// chaque module préchargé, et l'essai local (servir.py) avec la même politique qu'en ligne.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { CSP } from '../serveur/securite.js';
const lire = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const pages = readdirSync(new URL('../public/', import.meta.url)).filter(f => f.endsWith('.html')), modules = readdirSync(new URL('../public/js/', import.meta.url));
const permis = Object.fromEntries(CSP.split('; ').map(d => { const [n, ...s] = d.split(' '); return [n, s]; }));
const ouvre = (regle, url) => permis[regle].some(s => s.startsWith('https://') && (s.endsWith('/') ? url.startsWith(s) : new URL(url).origin === s));

test('aucun script ni gestionnaire dans les pages', () => {
  for (const p of pages) { const h = lire(`public/${p}`);
    for (const [, attr, corps] of h.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) assert.ok(/type="application\/json"/.test(attr) || !corps.trim(), `${p} : script dans la page`);
    assert.ok(!/\son[a-z]+=|javascript:/i.test(h), `${p} : gestionnaire dans la page`); }
  for (const f of modules) assert.ok(!/\beval\(|new Function|document\.write|\son(?:click|error|load)="/.test(lire(`public/js/${f}`)), f);
  assert.ok(!permis['script-src'].some(s => /unsafe|^\*|^https:$/.test(s)));
});

test('bibliothèques et feuilles de style : permises, et vérifiées par leur empreinte', () => {
  for (const p of pages) for (const [balise, nom] of lire(`public/${p}`).matchAll(/<(script|link)[^>]*>/g)) {
    const url = balise.match(/(?:src|href)="(https:[^"]+)"/)?.[1]; if (!url || /rel="preconnect"/.test(balise)) continue;
    assert.ok(ouvre(nom === 'script' ? 'script-src' : 'style-src', url), `${p} : ${url} bloqué par la politique de sécurité`);
    if (!url.startsWith('https://fonts.googleapis.com/')) assert.match(balise, /integrity="sha384-/, `${p} : ${url} sans empreinte`);
  }
  // Fond des cartes : chargé par le code
  const f = lire('public/js/fond-carte.js'), cdn = f.match(/CDN = '([^']+)'/)[1];
  for (const [, chemin, empreinte] of f.matchAll(/\['([^']+\.(?:js|css))', '([^']+)'\]/g)) { assert.ok(ouvre(chemin.endsWith('.css') ? 'style-src' : 'script-src', cdn + chemin), chemin); assert.match(empreinte, /^sha384-/); }
  assert.ok(ouvre('connect-src', f.match(/STYLE = '([^']+)'/)[1])); assert.ok(ouvre('img-src', 'https://tile.openstreetmap.org/1/1/1.png'));
});

test('chaque page précharge tous ses modules, et eux seuls', () => {
  const suivre = (f, vus = new Set()) => { if (!vus.has(f)) { vus.add(f); for (const [, g] of lire(`public/js/${f}`).matchAll(/from '\.\/([\w-]+\.js)'/g)) suivre(g, vus); } return vus; };
  for (const p of ['index', 'arbre', 'diaporama', 'aide']) { const h = lire(`public/${p}.html`);
    const entree = h.match(/<script type="module" src="js\/([\w-]+\.js)">/)[1], pre = [...h.matchAll(/modulepreload" href="js\/([\w-]+\.js)"/g)].map(m => m[1]);
    assert.deepEqual(pre.sort(), [...suivre(entree)].sort(), p); }
});

test('l\'essai local lit toute la politique', () => {
  const lues = [...lire('serveur/securite.js').matchAll(/^ {2}"([^"]+)",/gm)].map(m => m[1]); assert.equal(lues.join('; '), CSP);
});
