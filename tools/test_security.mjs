// Security and loading of the pages: node tools/test_security.mjs
// No script in the pages, each outside address allowed by the security policy, each library checked by its hash,
// each module preloaded, and the local server (serve.py) with the same policy as online.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { CSP } from '../server/security.js';
const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const pages = readdirSync(new URL('../public/', import.meta.url)).filter(f => f.endsWith('.html')), modules = readdirSync(new URL('../public/js/', import.meta.url));
const allowed = Object.fromEntries(CSP.split('; ').map(d => { const [n, ...s] = d.split(' '); return [n, s]; }));
const opens = (rule, url) => allowed[rule].some(s => s.startsWith('https://') && (s.endsWith('/') ? url.startsWith(s) : new URL(url).origin === s));

test('no script or handler in the pages', () => {
  for (const p of pages) { const h = read(`public/${p}`);
    for (const [, attr, body] of h.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) assert.ok(/type="application\/json"/.test(attr) || !body.trim(), `${p}: script in the page`);
    assert.ok(!/\son[a-z]+=|javascript:/i.test(h), `${p}: handler in the page`); }
  for (const f of modules) assert.ok(!/\beval\(|new Function|document\.write|\son(?:click|error|load)="/.test(read(`public/js/${f}`)), f);
  assert.ok(!allowed['script-src'].some(s => /unsafe|^\*|^https:$/.test(s)));
});

test('libraries and style sheets: allowed, and checked by their hash', () => {
  for (const p of pages) for (const [tagEl, name] of read(`public/${p}`).matchAll(/<(script|link)[^>]*>/g)) {
    const url = tagEl.match(/(?:src|href)="(https:[^"]+)"/)?.[1]; if (!url || /rel="preconnect"/.test(tagEl)) continue;
    assert.ok(opens(name === 'script' ? 'script-src' : 'style-src', url), `${p}: ${url} blocked by the security policy`);
    if (!url.startsWith('https://fonts.googleapis.com/')) assert.match(tagEl, /integrity="sha384-/, `${p}: ${url} without a hash`);
  }
  // Background of the maps: loaded by the code
  const f = read('public/js/basemap.js'), cdn = f.match(/CDN = '([^']+)'/)[1];
  for (const [, path, fingerprint] of f.matchAll(/\['([^']+\.(?:js|css))', '([^']+)'\]/g)) { assert.ok(opens(path.endsWith('.css') ? 'style-src' : 'script-src', cdn + path), path); assert.match(fingerprint, /^sha384-/); }
  assert.ok(opens('connect-src', f.match(/STYLE = '([^']+)'/)[1])); assert.ok(opens('img-src', 'https://tile.openstreetmap.org/1/1/1.png'));
});

test('each page preloads all its modules, and only those', () => {
  const follow = (f, seen = new Set()) => { if (!seen.has(f)) { seen.add(f); for (const [, g] of read(`public/js/${f}`).matchAll(/from '\.\/([\w-]+\.js)'/g)) follow(g, seen); } return seen; };
  for (const p of ['index', 'tree', 'slideshow', 'help']) { const h = read(`public/${p}.html`);
    const entry = h.match(/<script type="module" src="js\/([\w-]+\.js)">/)[1], pre = [...h.matchAll(/modulepreload" href="js\/([\w-]+\.js)"/g)].map(m => m[1]);
    assert.deepEqual(pre.sort(), [...follow(entry)].sort(), p); }
});

test('the local server reads the whole policy', () => {
  const readOnes = [...read('server/security.js').matchAll(/^ {2}"([^"]+)",/gm)].map(m => m[1]); assert.equal(readOnes.join('; '), CSP);
});
