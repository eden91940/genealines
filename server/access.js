// Access control of the site (Cloudflare Worker placed in front of every file, see wrangler.jsonc).
// Refused by default: without an invitation, only the entry page and a few addresses without data answer.
// Several trees (server/trees.js): /<tree>/… serves the shared code and the data of that tree, if the invitation opens it.
// Test: node tools/test_access.mjs
import { ADMIN, TREES, FIRST, RENAMED } from './trees.js';
import { HEADERS } from './security.js';
const DAY = 864e5, HOUR = 36e5, YEAR = 365 * DAY;
const SIGNS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';          // without 0, 1, I, L, O, easily confused
const MEMORY = 10e3;                                       // ms: how long a recognised device is not looked up again in the database
const MAX_REQUESTS = 50, MAX_TEXT = 200, MAX_BODY = 4000, MIN_KEY = 20, MAX_INVITATIONS = 8;
const TABLES = [
  // trees: opened by the invitation, separated by spaces; person: id of the guest in the trees (the same in all), set in /admin, so "Who are you?" is already answered
  'CREATE TABLE invites (id INTEGER PRIMARY KEY, name TEXT NOT NULL, code TEXT NOT NULL UNIQUE, created INTEGER NOT NULL, revokedAt INTEGER, trees TEXT NOT NULL, person TEXT NOT NULL, firstName TEXT NOT NULL)',
  'CREATE TABLE devices (fingerprint TEXT PRIMARY KEY, invite INTEGER NOT NULL, created INTEGER NOT NULL, visited INTEGER NOT NULL)',
  // firstName: as written by the person, to welcome them; trees empty: "I don't know"; token: lets the person replace their own request
  'CREATE TABLE requests (id INTEGER PRIMARY KEY, name TEXT NOT NULL, link TEXT NOT NULL, contact TEXT NOT NULL, created INTEGER NOT NULL, trees TEXT NOT NULL, firstName TEXT NOT NULL, token TEXT NOT NULL)',
];
// Before version 2.0.0 the tables had French names: [old table, new table, [old column, new column, value if the column is missing]…].
// They are copied once, when the new tables are created, and left as they are: a backup, and a way back to the previous version.
const OLD_TABLES = [
  ['invitations', 'invites', ['id', 'id'], ['nom', 'name'], ['code', 'code'], ['cree', 'created'], ['coupee', 'revokedAt'], ['arbres', 'trees', FIRST], ['personne', 'person', ''], ['prenom', 'firstName', '']],
  ['appareils', 'devices', ['empreinte', 'fingerprint'], ['invitation', 'invite'], ['cree', 'created'], ['vu', 'visited']],
  ['demandes', 'requests', ['id', 'id'], ['nom', 'name'], ['lien', 'link'], ['contact', 'contact'], ['cree', 'created'], ['arbre', 'trees', FIRST], ['prenom', 'firstName', ''], ['jeton', 'token', '']],
];
async function prepareDb(db) {
  const columns = async table => (await db.prepare('SELECT name FROM pragma_table_info(?)').bind(table).all()).results.map(c => c.name), exists = async () => (await columns('invites')).length > 0;
  if (await exists()) return;
  const steps = TABLES.map(t => db.prepare(t));
  for (const [from, to, ...pairs] of OLD_TABLES) {
    const present = await columns(from); if (!present.length) continue;
    const missing = pairs.filter(([c]) => !present.includes(c));
    steps.push(db.prepare(`INSERT INTO ${to} (${pairs.map(p => p[1]).join(', ')}) SELECT ${pairs.map(p => missing.includes(p) ? '?' : p[0]).join(', ')} FROM ${from}`).bind(...missing.map(p => p[2])));
  }
  // All or nothing: a batch is one transaction. If another instance has just done it, the first CREATE fails and nothing is copied twice.
  try { await db.batch(steps); } catch (e) { if (!await exists()) throw e; }
}
const readyDbs = new WeakMap();                                // database prepared once per instance
function tables(db) {
  if (!readyDbs.has(db)) readyDbs.set(db, prepareDb(db).catch(e => { readyDbs.delete(db); throw e; }));
  return readyDbs.get(db);
}
const PUBLIC_TREES = Object.keys(TREES).filter(a => TREES[a].public === true);   // open to everyone, without an invitation
const withPublic = l => Object.keys(TREES).filter(a => PUBLIC_TREES.includes(a) || l.includes(a));
const known = a => typeof a === 'string' && Object.hasOwn(TREES, a);
const readTrees = t => [...new Set(t.split(' ').map(a => RENAMED[a] || a))].filter(known);
const gather = l => { const o = new Set(l.flatMap(readTrees)); return Object.keys(TREES).filter(a => o.has(a)); };
// List received from the admin page: at least one tree, all known; otherwise null
const treeList = l => Array.isArray(l) && l.length && l.every(known) ? Object.keys(TREES).filter(a => l.includes(a)) : null;

const toHex = bytes => [...bytes].map(o => o.toString(16).padStart(2, '0')).join('');
const fingerprint = async t => toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))));
const token = () => toHex(crypto.getRandomValues(new Uint8Array(32)));
function newCode() {
  let c = '';
  while (c.length < 12) for (const o of crypto.getRandomValues(new Uint8Array(16))) if (o < 248 && c.length < 12) c += SIGNS[o % 31];
  return c;
}
const readable = c => c.match(/.{4}/g).join('-');
const cookie = (req, name) => (req.headers.get('Cookie') || '').split(/;\s*/).find(c => c.startsWith(name + '='))?.slice(name.length + 1) || '';
const setCookie = (name, value, duration) => `${name}=${value}; Path=/; Max-Age=${duration / 1000}; HttpOnly; Secure; SameSite=Lax`;

// Answers: never kept by a shared cache, never indexed except the entry page
function dress(r, { status = r.status, cache = 'no-store', index = false, cookies } = {}) {
  const h = new Headers(r.headers);
  h.set('Cache-Control', cache); for (const [n, v] of Object.entries(HEADERS)) h.set(n, v);
  if (index) h.delete('X-Robots-Tag'); else h.set('X-Robots-Tag', 'noindex');
  if (cookies) h.append('Set-Cookie', cookies);
  return new Response(r.body, { status: status, headers: h });
}
const json = (o, status = 200, cookies) => dress(Response.json(o), { status, cookies });
const refuse = (message, status = 403) => json({ message }, status);
// Public file: fresh request, without the visitor's headers (otherwise a 304 answer would be possible)
const file = (env, url, path) => env.ASSETS.fetch(new Request(new URL(path, url)));

const validKey = env => typeof env.ADMIN_KEY === 'string' && env.ADMIN_KEY.length >= MIN_KEY;
const adminToken = (env, prefix = 'admin:') => fingerprint(prefix + env.ADMIN_KEY);     // changing the key signs the admin out
const isAdmin = async (req, env) => {
  if (!validKey(env)) return false;
  // "acces_admin" and "acces": cookies set before version 2.0.0, still read so that nobody has to sign in again
  for (const [name, prefix] of [['access_admin', 'admin:'], ['acces_admin', 'gestion:']]) { const c = cookie(req, name); if (c && await fingerprint(c) === await fingerprint(await adminToken(env, prefix))) return true; }
  return false;
};

// A page asks for some forty files at once: a single read of the database for all. Kept for a few seconds, in this
// instance only; a refusal never is. Revoking an invitation empties this memory here, and takes effect everywhere in ten seconds at most.
const memories = new WeakMap();                             // database → Map(tokens → { end, reading })
const forget = db => memories.delete(db);
async function device(req, env) {
  const tokens = [...new Set((cookie(req, 'access') || cookie(req, 'acces')).split('.'))].filter(t => /^[0-9a-f]{64}$/.test(t)).slice(-MAX_INVITATIONS); if (!tokens.length) return null;
  if (!memories.has(env.DB)) memories.set(env.DB, new Map());
  const m = memories.get(env.DB), key = tokens.join('.'), t = Date.now(), cached = m.get(key);
  if (cached?.end > t) return cached.reading;
  for (const [k, x] of m) if (x.end <= t) m.delete(k);
  const reading = readDevice(tokens, env); m.set(key, { end: t + MEMORY, reading });
  try { const a = await reading; if (!a) m.delete(key); return a; } catch (e) { m.delete(key); throw e; }
}
// A device keeps several invitations (one token each, separated by dots): their trees add up.
// → { invites, fingerprints, tokens, trees, people (the latest invitation first), visited (the oldest visit noted) }, or null if none is valid
async function readDevice(tokens, env) {
  await tables(env.DB);
  const l = (await Promise.all(tokens.map(async token => {
    const e = await fingerprint(token);
    const a = await env.DB.prepare('SELECT a.invite, a.visited, i.trees, i.person FROM devices a JOIN invites i ON i.id = a.invite WHERE a.fingerprint = ? AND i.revokedAt IS NULL AND a.visited > ?').bind(e, Date.now() - YEAR).first();
    return a && { ...a, token, fingerprint: e };
  }))).filter(Boolean);
  if (!l.length) return null;
  return { invites: l.map(a => a.invite), fingerprints: l.map(a => a.fingerprint), tokens: l.map(a => a.token), trees: gather(l.map(a => a.trees)), people: l.map(a => a.person).filter(Boolean).reverse(), visited: Math.min(...l.map(a => a.visited)) };
}

async function enter(req, env, { code }) {
  const c = typeof code === 'string' ? code.toUpperCase().replace(/[^0-9A-Z]/g, '') : '';
  const i = c.length === 12 && await env.DB.prepare('SELECT id, trees, firstName FROM invites WHERE code = ? AND revokedAt IS NULL').bind(c).first();
  if (!i) return refuse('This code does not open the site. Check it, or request access.');
  const a = await device(req, env), trees = gather([i.trees, ...(a?.trees || [])]);
  if (a?.invites.includes(i.id)) return json({ ok: true, trees, known: true });
  const t = token(), m = Date.now();
  await env.DB.prepare('INSERT INTO devices (fingerprint, invite, created, visited) VALUES (?, ?, ?, ?)').bind(await fingerprint(t), i.id, m, m).run();
  return json({ ok: true, trees, firstName: i.firstName, admin: ADMIN, cards: trees.map(card) }, 200, setCookie('access', [...(a?.tokens || []), t].slice(-MAX_INVITATIONS).join('.'), YEAR));
}

const text = t => typeof t === 'string' ? t.trim() : '';
// Email to the administrator for each request saved (Resend): who is asking, and for which tree. The contact and the link stay in /admin. A failure never gets in the way of the request.
// Written in English, or in the language of ALERT_LANGUAGE (languages/<code>.json). ALERT_NAME: name of the site, at the start of the subject.
async function sendAlert(env, url, trees, who) {
  const to = env.ALERT_TO || env.ALERTE_A;   // ALERTE_A: name before version 2.0.0
  if (!env.RESEND_KEY || !to) return;
  const l = env.ALERT_LANGUAGE, texts = /^[a-z]{2}$/.test(l || '') && l !== 'en' ? await file(env, url, `/languages/${l}.json`).then(r => r.json()).catch(() => ({})) : {};
  const say = (t, ...x) => (texts[t] ?? t).replace(/\{(\d)\}/g, (_, n) => x[n]), titles = trees.map(a => TREES[a].title);   // the family names of each tree
  who = who.replace(/[\s\p{C}]+/gu, ' ').trim();   // the subject is a single line
  const unknown = say('{0} is asking for access without knowing which tree.', who);
  const subject = titles.length > 1 ? say('{0} is asking for access to the trees {1}', who, titles.join(' / ')) : titles.length ? say('{0} is asking for access to the tree {1}', who, titles[0]) : unknown.replace(/\.$/, '');
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_KEY}`, 'Content-Type': 'application/json', 'User-Agent': 'genealines-alert/2.0' }, // User-Agent required by Resend
      body: JSON.stringify({ from: `${say('Family trees')} <onboarding@resend.dev>`, to: [to], subject: env.ALERT_NAME ? `${env.ALERT_NAME} · ${subject}` : subject,
        text: `${titles.length ? say('{0} is asking for access to:', who) + titles.map(t => `\n- ${t}`).join('') : unknown}\n\n${say('To see the request, accept it or delete it: {0}', url.origin + '/admin')}` }),
    });
    if (!r.ok) console.error('Alert not sent', r.status, await r.text());
  } catch (e) { console.error('Alert not sent', e); }
}
async function askAccess(env, d, url, ctx) {
  const [firstName, name, link, who, contact, replaces] = [d.firstName, d.surname, d.link, d.who, d.contact, d.replaces].map(text);
  if (!firstName || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) || [firstName, name, link, who, contact].some(t => t.length > MAX_TEXT))
    return refuse('Give your first name, last name and a valid email (200 characters at most).', 400);
  const trees = Array.isArray(d.trees) ? Object.keys(TREES).filter(a => d.trees.includes(a)) : [], j = token();
  // "Edit my request": the new one takes the place of the old one, if it is still waiting
  if (replaces) await env.DB.prepare('DELETE FROM requests WHERE token = ?').bind(replaces).run();
  const r = await env.DB.prepare('INSERT INTO requests (name, firstName, link, contact, created, trees, token) SELECT ?, ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM requests) < ?')
    .bind(`${firstName} ${name}`, firstName, [link, who && `Knows ${who}`].filter(Boolean).join('. '), contact, Date.now(), trees.join(' '), j, MAX_REQUESTS).run();
  if (!r.meta.changes) return refuse('Too many requests waiting: try again in a few days.', 429);
  const sending = sendAlert(env, url, trees, `${firstName} ${name}`);
  if (ctx) ctx.waitUntil(sending); else await sending;          // the visitor does not wait for the email
  return json({ ok: true, token: j });
}

const validPerson = p => p === '' || /^[a-z0-9-]{1,100}$/.test(p);
async function createInvite(env, name, trees, person, firstName = '') {
  const code = newCode();
  const { id } = await env.DB.prepare('INSERT INTO invites (name, code, created, trees, person, firstName) VALUES (?, ?, ?, ?, ?, ?) RETURNING id').bind(name, code, Date.now(), trees.join(' '), person, firstName).first();
  return json({ id, name, trees, code: readable(code) });
}

async function manage(action, env, d) {
  const trees = treeList(d.trees), person = text(d.person);
  if (['create', 'accept', 'trees'].includes(action) && !trees) return refuse('Tick at least one tree.', 400);
  if (!validPerson(person)) return refuse('Unknown person.', 400);
  if (action === 'create') {
    const name = text(d.name);
    return name && name.length <= MAX_TEXT ? createInvite(env, name, trees, person) : refuse('Give the invitation a name (200 characters at most).', 400);
  }
  if (!Number.isInteger(d.id)) return refuse('Unknown item.', 400);
  if (action === 'revoke') {
    await env.DB.prepare('UPDATE invites SET revokedAt = ? WHERE id = ? AND revokedAt IS NULL').bind(Date.now(), d.id).run();
    return json({ ok: true });
  }
  if (action === 'trees') {
    const r = await env.DB.prepare('UPDATE invites SET trees = ? WHERE id = ? AND revokedAt IS NULL').bind(trees.join(' '), d.id).run();
    return r.meta.changes ? json({ ok: true }) : refuse('This invitation is no longer active.', 404);
  }
  if (action === 'person') {
    const r = await env.DB.prepare('UPDATE invites SET person = ? WHERE id = ? AND revokedAt IS NULL').bind(person, d.id).run();
    return r.meta.changes ? json({ ok: true }) : refuse('This invitation is no longer active.', 404);
  }
  if (action === 'accept' || action === 'dismiss') {
    const q = await env.DB.prepare('DELETE FROM requests WHERE id = ? RETURNING name, firstName').bind(d.id).first();
    if (action === 'dismiss') return json({ ok: true });
    return q ? createInvite(env, q.name, trees, person, q.firstName) : refuse('This request has already been handled.', 404);
  }
  return refuse('Unknown action.', 404);
}

// A tree on the entry page: family names, places and landscape
const card = id => ({ id, names: TREES[id].names.map(([n]) => n), family: TREES[id].family, places: TREES[id].places, scenery: TREES[id].scenery });
const choice = l => l.map(id => ({ ...card(id), title: TREES[id].title }));
async function listAll(env) {
  const invitations = (await env.DB.prepare('SELECT i.id, i.name, i.code, i.created, i.revokedAt, i.trees, i.person, COUNT(a.fingerprint) AS devices, MIN(a.created) AS firstSeen, MAX(a.visited) AS latest FROM invites i LEFT JOIN devices a ON a.invite = i.id GROUP BY i.id ORDER BY i.id DESC').all()).results;
  const requests = (await env.DB.prepare('SELECT id, name, link, contact, created, trees FROM requests ORDER BY id').all()).results.map(q => ({ ...q, trees: readTrees(q.trees) }));
  return json({ invitations: invitations.map(i => ({ ...i, trees: readTrees(i.trees), code: readable(i.code) })), requests, trees: choice(Object.keys(TREES)), admin: ADMIN });
}

async function api(req, env, url, ctx) {
  const c = url.pathname;
  if (req.method === 'GET' && c === '/access/admin') {
    if (!await isAdmin(req, env)) return refuse('Key required.');
    await tables(env.DB); return listAll(env);
  }
  // Version of the site: the current deployment, dated and numbered by Cloudflare (wrangler.jsonc, version_metadata). Nothing private.
  if (req.method === 'GET' && c === '/access/version') return json({ id: env.VERSION?.id?.slice(0, 8) || null, date: env.VERSION?.timestamp || null });
  if (req.method === 'GET' && c === '/access/trees') {      // the trees open to this visitor: choice page, home page
    const a = await isAdmin(req, env) ? { trees: Object.keys(TREES), people: [] } : await device(req, env);
    return a || PUBLIC_TREES.length ? json({ trees: choice(withPublic(a?.trees || [])), people: a?.people || [], first: FIRST, showcase: !!env.SHOWCASE }) : refuse('Access restricted.');
  }
  if (req.method !== 'POST') return refuse('Unknown address.', 404);
  if (req.headers.get('Origin') !== url.origin) return refuse('Request refused.');
  const raw = await req.text(); let d = null;
  try { if (raw.length <= MAX_BODY) d = JSON.parse(raw); } catch { /* unreadable: refused below */ }
  if (!d || typeof d !== 'object' || Array.isArray(d)) return refuse('Unreadable request.', 400);
  if (c === '/access/admin/key') {
    if (!env.ADMIN_KEY) return refuse('The admin key is not set in Cloudflare (secret ADMIN_KEY).');
    if (!validKey(env)) return refuse('The key set in Cloudflare is too short: at least 20 characters.');
    const ok = typeof d.key === 'string' && await fingerprint(d.key.trim()) === await fingerprint(env.ADMIN_KEY);
    return ok ? json({ ok: true }, 200, setCookie('access_admin', await adminToken(env), 90 * DAY)) : refuse('This is not the right key.');
  }
  await tables(env.DB);
  if (c === '/access/enter') return enter(req, env, d);
  if (c === '/access/request') return askAccess(env, d, url, ctx);
  if (c.startsWith('/access/admin/')) {
    if (!await isAdmin(req, env)) return refuse('Key required.');
    const r = await manage(c.slice('/access/admin/'.length), env, d); forget(env.DB); return r;
  }
  return refuse('Unknown address.', 404);
}

// File requested in a tree → file of the site. Closed list: any other path is unknown, "/trees/…" included.
// Pages without ".html": otherwise the file server would redirect to an address without the tree.
function path(tree, remaining) {
  const page = remaining.match(/^(?:index|tree|slideshow|help)?(?:\.html)?$/) && remaining.replace(/\.html$/, '');
  if (page === '' || page === 'index') return '/';
  if (page) return '/' + page;
  if (remaining === 'data/family.json') return `/trees/${tree}/family-${tree}.json`;
  if (/^data\/translations\/[a-z]{2}\.json$/.test(remaining)) return `/trees/${tree}/${remaining.slice(5)}`;
  if (/^img\/people\/[a-z0-9-]+\.jpg$/.test(remaining)) return `/trees/${tree}/${remaining}`;
  if (/^(?:js\/[a-z0-9-]+\.js|css\/[a-z0-9-]+\.css|languages\/[a-z]{2}\.json|favicon\.svg|apple-touch-icon\.png)$/.test(remaining)) return '/' + remaining;
  return null;
}
// French addresses from before 1.3.0: links already sent lead to the new page
const OLD_PAGES = { arbre: 'tree', diaporama: 'slideshow', aide: 'help', noel: 'slideshow', veillee: 'slideshow' };
const newPage = c => { const p = c?.replace(/\.html$/, ''); return p && Object.hasOwn(OLD_PAGES, p) ? OLD_PAGES[p] : null; };
const toPage = (url, to, more) => dress(new Response(null, { status: 302, headers: { Location: new URL(to, url).href } }), more);

const html = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// Entry page: the trees to ask for are written in it. At the address of a tree, that one only, in its name: the others are not named.
async function entry(env, url, tree, status, index) {
  const r = await file(env, url, '/entry'), a = TREES[tree];
  if (!r.ok) return dress(r, { status });
  const cards = JSON.stringify((a ? [tree] : Object.keys(TREES)).map(card)).replace(/</g, '\\u003c');
  let t = (await r.text()).replace(/(<script type="application\/json" id="trees">).*?(?=<\/script>)/, (_, d) => d + cards);
  if (a) {
    const names = a.names.map(([n, c]) => `<span class="nf" style="--nf:${c}">${html(n)}</span>`).join(', ');
    t = t.replace(/<title>.*?<\/title>/, () => `<title>Family tree ${html(a.title)}</title>`)
      .replace(/(<meta name="description" content=")[^"]*/, (_, d) => d + html(a.description)).replace(/<h1([^>]*)>.*?<\/h1>/, (_, d) => `<h1${d}>${names}</h1>`);
  }
  const h = new Headers(r.headers); for (const n of ['Content-Length', 'ETag']) h.delete(n);
  return dress(new Response(t, { headers: h }), { status, index });
}

// The project's own demo (wrangler.demo.jsonc, SHOWCASE: its address): the only site made to be found. Its public pages carry a title and an image
// for shared links, and search engines may list the choice page and the home page of each public tree. Without SHOWCASE, nothing changes.
const SHOWCASE_TITLE = 'Genealines: your family tree as a metro map', SHOWCASE_IMAGE = 'https://github.com/eden91940/genealines/raw/main/screenshots/share.png';
const SHOWCASE_TEXT = 'Open-source base for your own family tree website: metro map, couples and map views, photos, stories and sources. Try it with four invented families.';
async function present(env, r, c, tree) {
  if (!env.SHOWCASE || !r.ok || !/text\/html/.test(r.headers.get('Content-Type')) || tree && !PUBLIC_TREES.includes(tree)) return r;
  const title = tree ? `${TREES[tree].title}: an invented family on Genealines` : SHOWCASE_TITLE, address = env.SHOWCASE + c;
  const tags = [['og:type', 'website'], ['og:site_name', 'Genealines'], ['og:title', title], ['og:description', SHOWCASE_TEXT], ['og:url', address], ['og:image', SHOWCASE_IMAGE], ['og:image:width', '1200'], ['og:image:height', '630'], ['og:image:alt', SHOWCASE_TITLE]];
  const head = `<title>${html(title)}</title>\n<meta name="description" content="${html(SHOWCASE_TEXT)}">\n<link rel="canonical" href="${html(address)}">\n<meta name="twitter:card" content="summary_large_image">\n${tags.map(([p, t]) => `<meta property="${p}" content="${html(t)}">`).join('\n')}\n`;
  const t = (await r.text()).replace(/<title>.*?<\/title>\n?/, '').replace(/<meta name="description"[^>]*>\n?/, '').replace('</head>', () => head + '</head>');
  const h = new Headers(r.headers); for (const n of ['Content-Length', 'ETag']) h.delete(n);
  return new Response(t, { status: r.status, headers: h });
}

// The code of the two pages readable without an invitation (entry, admin): no data
const OPEN_FILES = new Set(['/js/landscapes.js', '/js/languages.js', '/js/settings.js', '/js/entry.js', '/js/admin.js', '/js/language.js', '/js/translate.js']), TEXTS = /^\/languages\/[a-z]{2}\.json$/;
async function respond(req, env, ctx) {
  const url = new URL(req.url), c = url.pathname;
  // Never unencrypted: the code and the key could be read on the way, and the browser would refuse the cookie
  if (url.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(url.hostname)) { url.protocol = 'https:'; return Response.redirect(url.href, 308); }
  if (c.startsWith('/access/')) return api(req, env, url, ctx);
  // The browser keeps the code (#…) of invitations already sent
  if (c === '/entrer') return toPage(url, `/enter${url.search}`);
  if (c === '/enter') return entry(env, url, null, 200, false);
  if (c === '/admin') return dress(await file(env, url, '/admin'));
  if (c === '/favicon.svg' || c === '/apple-touch-icon.png') return dress(await file(env, url, c), { cache: 'public, max-age=86400' });
  if (OPEN_FILES.has(c) || TEXTS.test(c)) return dress(await file(env, url, c), { cache: 'no-cache' });

  const [, seg, remaining] = c.match(/^\/([^/]*)(?:\/(.*))?$/) || [], tree = known(seg) ? seg : null;
  const opts = { cache: 'private, no-cache' };
  let opened = Object.keys(TREES);
  if (!await isAdmin(req, env)) {
    const a = await device(req, env);
    opened = withPublic(a?.trees || []);
    // Without an invitation, or with one that does not open this tree: the entry page
    if (tree ? !opened.includes(tree) : !opened.length) {
      // Only the page of an "indexed" tree is offered to search engines: the general entry page names every tree
      const index = !a && !!tree && !remaining && TREES[tree].indexed;
      return entry(env, url, tree, c === '/' || index ? 200 : 403, index);
    }
    if (a && Date.now() - a.visited > HOUR) {                        // visit noted once per hour at most; the cookie starts again for a year
      for (const e of a.fingerprints) await env.DB.prepare('UPDATE devices SET visited = ? WHERE fingerprint = ?').bind(Date.now(), e).run();
      forget(env.DB);
      opts.cookies = setCookie('access', a.tokens.join('.'), YEAR);
    }
  }
  if (!['GET', 'HEAD'].includes(req.method)) return refuse('Unknown address.', 404);
  if (tree) {
    if (newPage(remaining)) return toPage(url, `/${tree}/${newPage(remaining)}${url.search}`, opts);
    if (remaining === undefined) return toPage(url, `/${tree}/`, opts);
    const f = path(tree, remaining);
    // A page of the demo is rewritten: asked for in full, or the file server could answer "not modified" for the original
    if (env.SHOWCASE && f && !/\.|^\/trees\//.test(f)) return dress(await present(env, await file(env, url, f), c, tree), { ...opts, index: f === '/' && PUBLIC_TREES.includes(tree) });
    return f ? dress(await env.ASSETS.fetch(new Request(new URL(f, url), req)), opts) : dress(new Response('Unknown page.', { status: 404 }), opts);
  }
  if (newPage(c.slice(1))) return toPage(url, `/${FIRST}/${newPage(c.slice(1))}${url.search}`, opts);
  // The browser keeps the end of the address (#chart/person/…) when following the redirect: earlier links still work
  if (c === '/') return opened.length === 1 ? toPage(url, `/${opened[0]}/`, opts) : dress(await present(env, await file(env, url, '/choose'), c), { ...opts, index: !!env.SHOWCASE });
  if (/^\/(?:index|tree|slideshow|help)(?:\.html)?$/.test(c)) return toPage(url, `/${FIRST}${c.replace(/^\/index(\.html)?$/, '/')}`, opts);
  if (/^\/js\/[a-z0-9-]+\.js$/.test(c)) return dress(await env.ASSETS.fetch(req), opts);   // code without data: admin page
  return dress(new Response('Unknown page.', { status: 404 }), opts);
}

export default {
  async fetch(req, env, ctx) {
    try { return await respond(req, env, ctx); }
    catch (e) { console.error(e); return refuse('The site is temporarily unavailable. Try again in a few minutes.', 503); }
  },
};
