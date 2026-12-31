// Test of the access control: node tools/test_access.mjs (Node 22.13 or later; no dependency, no network).
// node:sqlite stands in for the D1 database; the files of the site are simulated.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { ADMIN, TREES, FIRST, RENAMED } from '../server/trees.js';
import { HEADERS } from '../server/security.js';
import { LANGUAGES, placesOf } from '../public/js/languages.js';
import { SCENES } from '../public/js/landscapes.js';

// The trials use three invented trees, put in place of those of the site before loading the access control; the real ones (SITE) are checked at the end
const SITE = { ...TREES }; for (const a of Object.keys(TREES)) delete TREES[a];
const M = FIRST, T = 'trial-sea', C = 'trial-hills', tree = (names, scenery, indexed) => ({ title: names.join(', '), family: names.slice(0, 2).join(' '), indexed, description: 'Trial', names: names.map(n => [n, '#8c2f39']), places: 'Here', scenery });
Object.assign(TREES, { [M]: tree(['Alpha', 'Bêta', 'Gamma', 'Delta'], 'alps', true), [T]: tree(['Epsilon', 'Zêta', 'Thêta', 'Iota'], 'sea', false), [C]: tree(['Kappa', 'Lambda', 'Sigma', 'Oméga'], 'hills', false) });
for (const a of Object.keys(RENAMED)) delete RENAMED[a]; RENAMED['old-name'] = T;
const { default: worker } = await import('../server/access.js');

const O = 'https://tree.test', KEY = 'a-test-key-long-enough-to-pass';
function base() {
  const db = new DatabaseSync(':memory:');
  const req = (sql, args = []) => ({
    bind: (...a) => req(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
  });
  return { db, prepare: s => req(s), batch: async l => { db.exec('BEGIN'); try { for (const r of l) await r.run(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}
function site(more = {}) {
  const DB = base();
  const ASSETS = { fetch: async r => new Response('FILE ' + new URL(r.url).pathname, { headers: { 'X-Robots-Tag': 'noindex', 'Cache-Control': 'public, max-age=60' } }) };
  const env = { DB, ASSETS, ADMIN_KEY: KEY, ...more };
  const goTo = (path, { cookie, body, raw, origin = O, method } = {}) => {
    const post = body !== undefined || raw !== undefined, headers = {};
    if (cookie) headers.Cookie = cookie;
    if (post && origin) headers.Origin = origin;
    return worker.fetch(new Request(O + path, { method: method || (post ? 'POST' : 'GET'), headers, body: post ? raw ?? JSON.stringify(body) : undefined }), env);
  };
  const cookieOf = r => r.headers.get('Set-Cookie')?.split(';')[0];
  const admin = async () => cookieOf(await goTo('/access/admin/key', { body: { key: KEY } }));
  const createInvite = async (name = 'Household', trees = [FIRST]) => { const a = await admin(); return (await (await goTo('/access/admin/create', { cookie: a, body: { name, trees } })).json()); };
  const enter = async trees => { const { code } = await createInvite('Household', trees); return cookieOf(await goTo('/access/enter', { body: { code } })); };
  // The server keeps a reading for a few seconds per instance: another instance reads the database again
  const otherInstance = () => { env.DB = { ...DB }; };
  return { env, DB, otherInstance, goTo, cookieOf, admin, createInvite, enter };
}

test('without an invitation, everything is closed except the entry page', async () => {
  const s = site();
  for (const c of ['/', '/tree', '/tree.html', '/slideshow.html', '/data/family.json', '/data//family.json', '/DATA/family.json', '/%64ata/family.json', '/js/site.js', '/enter/../data/family.json', '/favicon.svg/x', '/access', '/administration'])
    for (const method of ['GET', 'HEAD']) {
      const r = await s.goTo(c, { method });
      assert.ok(!(await r.text()).includes('FILE /' + c.replace(/^\//, '')) || c === '/', c);
      if (c !== '/') assert.equal(r.status, 403, c);
      assert.match(r.headers.get('Cache-Control'), /no-store/, c);
    }
  const r = await s.goTo('/');
  assert.equal(await r.text(), 'FILE /entry'); assert.equal(r.status, 200);
  assert.equal(r.headers.get('X-Robots-Tag'), 'noindex', 'it names every tree, including those not to index');
  assert.equal((await s.goTo('/tree')).headers.get('X-Robots-Tag'), 'noindex');
  assert.equal((await s.goTo('/favicon.svg')).status, 200);
  assert.equal(await (await s.goTo('/js/landscapes.js')).text(), 'FILE /js/landscapes.js', 'drawings of the entry page');
  for (const f of ['entry', 'admin']) assert.equal(await (await s.goTo(`/js/${f}.js`)).text(), `FILE /js/${f}.js`, 'code of the open pages');
  for (const [n, v] of Object.entries(HEADERS)) assert.equal(r.headers.get(n), v, n);
});

test('an invitation opens the site, even typed differently', async () => {
  const s = site(), { code } = await s.createInvite();
  assert.match(code, /^[2-9A-HJKMNP-Z]{4}(-[2-9A-HJKMNP-Z]{4}){2}$/);
  for (const c of [code, code.toLowerCase(), ' ' + code.replaceAll('-', ' ') + ' ']) {
    const r = await s.goTo('/access/enter', { body: { code: c } });
    assert.equal(r.status, 200);
    assert.match(r.headers.get('Set-Cookie'), /HttpOnly; Secure; SameSite=Lax/);
    const d = await s.goTo(`/${M}/data/family.json`, { cookie: s.cookieOf(r) });
    assert.equal(await d.text(), `FILE /trees/${M}/family-${M}.json`);
    assert.match(d.headers.get('Cache-Control'), /private/); assert.equal(d.headers.get('X-Robots-Tag'), 'noindex');
    assert.equal(d.headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin', 'OpenStreetMap refuses its maps (403) without the referrer');
  }
});

test('wrong codes and cookies are refused', async () => {
  const s = site(); await s.createInvite();
  for (const code of ['', 'ABCD-EFGH-JKMN', null, 12, {}, "' OR 1=1 --"]) assert.equal((await s.goTo('/access/enter', { body: { code } })).status, 403);
  for (const cookie of ['access=', 'access=wrong', 'access_admin=wrong', 'access=%E0%A4%A']) assert.equal((await s.goTo('/tree', { cookie })).status, 403);
});

test('the same device is counted once, another one is counted too', async () => {
  const s = site(), { code } = await s.createInvite('Nora'), a = await s.admin();
  const c = s.cookieOf(await s.goTo('/access/enter', { body: { code } }));
  assert.equal((await s.goTo('/access/enter', { cookie: c, body: { code } })).status, 200);
  await s.goTo('/access/enter', { body: { code } });
  const [i] = (await (await s.goTo('/access/admin', { cookie: a })).json()).invitations;
  assert.equal(i.name, 'Nora'); assert.equal(i.devices, 2); assert.ok(i.firstSeen && i.latest);
});

test('revoking closes at once, without touching the others', async () => {
  const s = site(), x = await s.createInvite('X'), y = await s.createInvite('Y'), a = await s.admin();
  const cx = s.cookieOf(await s.goTo('/access/enter', { body: { code: x.code } })), cy = s.cookieOf(await s.goTo('/access/enter', { body: { code: y.code } }));
  await s.goTo('/access/admin/revoke', { cookie: a, body: { id: x.id } });
  assert.equal((await s.goTo('/tree', { cookie: cx })).status, 403);
  assert.equal((await s.goTo('/access/enter', { body: { code: x.code } })).status, 403);
  assert.equal((await s.goTo(`/${M}/tree`, { cookie: cy })).status, 200);
});

test('a page and its files: a single read of the database; a revoked access closes straight away', async () => {
  const s = site(), i = await s.createInvite(), a = await s.admin(), c = s.cookieOf(await s.goTo('/access/enter', { body: { code: i.code } }));
  let reads = 0; const { prepare } = s.env.DB; s.env.DB = { ...s.env.DB, prepare: q => { if (/FROM devices a JOIN/.test(q)) reads++; return prepare(q); } };
  const l = await Promise.all(Array.from({ length: 40 }, () => s.goTo(`/${FIRST}/js/site.js`, { cookie: c })));
  assert.ok(l.every(r => r.status === 200)); assert.equal(reads, 1);
  await s.goTo('/access/admin/revoke', { cookie: a, body: { id: i.id } });
  assert.equal((await s.goTo(`/${FIRST}/js/site.js`, { cookie: c })).status, 403);
  reads = 0; for (let n = 0; n < 3; n++) await s.goTo(`/${FIRST}/`, { cookie: c }); assert.equal(reads, 3, 'a refusal is never kept');
});

test('French addresses lead to the new ones, without opening anything more', async () => {
  const s = site(), c = await s.enter([FIRST]), other = Object.keys(TREES).find(a => a !== FIRST);
  for (const [oldP, fresh] of [['arbre', 'tree'], ['diaporama', 'slideshow'], ['aide', 'help']]) for (const ext of ['', '.html']) for (const [from, to] of [['', `/${FIRST}`], [`/${FIRST}`, `/${FIRST}`]]) {
    const r = await s.goTo(`${from}/${oldP}${ext}?lang=it`, { cookie: c }); assert.equal(r.status, 302); assert.equal(r.headers.get('Location'), `${O}${to}/${fresh}?lang=it`);
    assert.equal((await s.goTo(`/${other}/${oldP}${ext}`, { cookie: c })).status, 403);
  }
  const r = await s.goTo('/entrer'); assert.equal(r.status, 302); assert.equal(r.headers.get('Location'), `${O}/enter`);
  assert.equal((await s.goTo(`/${FIRST}/constructor`, { cookie: c })).status, 404);
});

test('the old slideshow addresses lead to it', async () => {
  const s = site(), c = await s.enter([FIRST]);
  for (const x of ['/noel.html', '/veillee', `/${FIRST}/noel.html`, `/${FIRST}/veillee`]) {
    const r = await s.goTo(`${x}?lang=it`, { cookie: c }); assert.equal(r.status, 302, x); assert.equal(r.headers.get('Location'), `${O}/${FIRST}/slideshow?lang=it`, x);
  }
});

test('a device without a visit for a year is forgotten; a visit extends it', async () => {
  const s = site(), { code } = await s.createInvite(), c = s.cookieOf(await s.goTo('/access/enter', { body: { code } }));
  const makeOlder = j => { s.DB.db.prepare('UPDATE devices SET visited = ?').run(Date.now() - j * 864e5); s.otherInstance(); };
  makeOlder(300); const r = await s.goTo(`/${M}/tree`, { cookie: c });
  assert.equal(r.status, 200); assert.equal(s.cookieOf(r), c);
  assert.equal(s.cookieOf(await s.goTo('/tree', { cookie: c })), undefined);
  makeOlder(366); assert.equal((await s.goTo('/tree', { cookie: c })).status, 403);
});

test('the admin page requires the key; a guest cannot enter', async () => {
  const s = site(), { code } = await s.createInvite(), c = s.cookieOf(await s.goTo('/access/enter', { body: { code } }));
  for (const cookie of [undefined, c]) {
    assert.equal((await s.goTo('/access/admin', { cookie })).status, 403);
    for (const a of ['create', 'revoke', 'accept', 'dismiss']) assert.equal((await s.goTo('/access/admin/' + a, { cookie, body: { id: 1, name: 'x' } })).status, 403);
  }
  for (const key of ['', 'wrong', null]) assert.equal((await s.goTo('/access/admin/key', { body: { key } })).status, 403);
  assert.equal((await s.goTo(`/${M}/tree`, { cookie: await s.admin() })).status, 200);
});

test('key missing or too short: admin page closed', async () => {
  for (const ADMIN_KEY of [undefined, '', 'short']) assert.equal((await site({ ADMIN_KEY }).goTo('/access/admin/key', { body: { key: ADMIN_KEY ?? 'undefined' } })).status, 403);
});

test('missing key and wrong key: two different messages', async () => {
  const say = async (more, key) => (await (await site(more).goTo('/access/admin/key', { body: { key } })).json()).message;
  assert.match(await say({ ADMIN_KEY: undefined }, 'x'), /is not set/); assert.match(await say({ ADMIN_KEY: 'short' }, 'short'), /too short/);
  assert.match(await say({}, 'x'), /not the right key/);
});

test('request: saved, accepted, erased', async () => {
  const s = site(), a = await s.admin(), read = async () => (await s.goTo('/access/admin', { cookie: a })).json();
  assert.equal((await s.goTo('/access/request', { body: { firstName: 'Alice', surname: 'Trial', link: 'Something else', who: 'Zoé', contact: 'x@example.org' } })).status, 200);
  let d = (await read()).requests; assert.equal(d.length, 1); assert.equal(d[0].name, 'Alice Trial'); assert.equal(d[0].link, 'Something else. Knows Zoé');
  assert.ok((await (await s.goTo('/access/admin/accept', { cookie: a, body: { id: d[0].id, trees: [FIRST] } })).json()).code);
  const l = await read(); assert.equal(l.requests.length, 0); assert.equal(l.invitations[0].name, 'Alice Trial');
  assert.equal((await s.goTo('/access/admin/accept', { cookie: a, body: { id: d[0].id, trees: [FIRST] } })).status, 404);
  await s.goTo('/access/request', { body: { firstName: 'Z', surname: 'Z', contact: 'z@example.org' } });
  d = (await read()).requests; await s.goTo('/access/admin/dismiss', { cookie: a, body: { id: d[0].id } });
  assert.equal((await read()).requests.length, 0);
});

test('requests: limits on length and number', async () => {
  const s = site();
  const good = { firstName: 'Zoé', surname: 'Trial', contact: 'z@example.org' }, status = async more => (await s.goTo('/access/request', { body: { ...good, ...more } })).status;
  for (const x of [{ firstName: '' }, { surname: ' ' }, { contact: '' }, { contact: '06 12 34 56 78' }, { contact: 'z@example' }, { surname: 'x'.repeat(201) }, { who: 'x'.repeat(201) }, { firstName: 12 }]) assert.equal(await status(x), 400, JSON.stringify(x).slice(0, 40));
  for (let i = 0; i < 50; i++) assert.equal(await status({ surname: 'n' + i }), 200);
  assert.equal(await status({ surname: 'tooBig' }), 429);
});

test('edited request: it replaces its own, not someone else\'s', async () => {
  const s = site(), a = await s.admin(), askAccess = async more => (await s.goTo('/access/request', { body: { firstName: 'Zoé', surname: 'Trial', contact: 'z@example.org', ...more } })).json();
  const names = async () => (await (await s.goTo('/access/admin', { cookie: a })).json()).requests.map(d => d.name);
  const { token } = await askAccess({}); await askAccess({ firstName: 'Basile' });
  await askAccess({ firstName: 'Zoée', replaces: token }); assert.deepEqual(await names(), ['Basile Trial', 'Zoée Trial']);
  await askAccess({ firstName: 'Luc', replaces: 'wrong' }); await askAccess({ firstName: 'Eva', replaces: '' }); assert.equal((await names()).length, 4);
});

test('welcome: first name from the request, never the name typed by the admin; only once per device', async () => {
  const s = site(), a = await s.admin();
  await s.goTo('/access/request', { body: { firstName: 'Zoé', surname: 'Trial', contact: 'z@example.org', trees: [C] } });
  const [q] = (await (await s.goTo('/access/admin', { cookie: a })).json()).requests;
  const { code } = await (await s.goTo('/access/admin/accept', { cookie: a, body: { id: q.id, trees: [C] } })).json();
  const r = await s.goTo('/access/enter', { body: { code } }), d = await r.json();
  assert.equal(d.firstName, 'Zoé'); assert.equal(d.admin, ADMIN); assert.deepEqual(d.cards.map(c => [c.id, c.scenery]), [[C, 'hills']]); assert.equal(d.known, undefined);
  assert.equal((await (await s.goTo('/access/enter', { cookie: s.cookieOf(r), body: { code } })).json()).known, true);
  const other = await s.createInvite('Private note'), e = await (await s.goTo('/access/enter', { body: { code: other.code } })).json();
  assert.equal(e.firstName, ''); assert.doesNotMatch(JSON.stringify(e), /Private note/);
});

test('foreign or unreadable submissions refused', async () => {
  const s = site(), { code } = await s.createInvite();
  assert.equal((await s.goTo('/access/enter', { body: { code }, origin: 'https://elsewhere.test' })).status, 403);
  assert.equal((await s.goTo('/access/enter', { body: { code }, origin: null })).status, 403);
  for (const raw of ['{', 'null', '[]', 'x'.repeat(5000)]) assert.equal((await s.goTo('/access/enter', { raw })).status, 400);
});

test('database down: the site stays closed', async () => {
  const s = site(), { code } = await s.createInvite(), c = s.cookieOf(await s.goTo('/access/enter', { body: { code } }));
  s.env.DB = { prepare() { throw new Error('failure'); }, batch: async () => { throw new Error('failure'); } };
  const r = await s.goTo(`/${M}/data/family.json`, { cookie: c });
  assert.equal(r.status, 503); assert.ok(!(await r.text()).includes('FILE'));
});

test('unencrypted address: redirect to https, except in local tests', async () => {
  const s = site(), goTo = u => worker.fetch(new Request(u), s.env);
  const r = await goTo('http://tree.test/tree?x=1');
  assert.equal(r.status, 308); assert.equal(r.headers.get('Location'), 'https://tree.test/tree?x=1');
  assert.equal((await goTo('http://localhost:8794/')).status, 200);
  assert.match((await goTo('https://tree.test/')).headers.get('Strict-Transport-Security'), /max-age=\d{8}/);
});

test('alert: one email per request, with the name but not the contact, never blocking', async t => {
  const sent = []; let state = 200;
  t.mock.method(globalThis, 'fetch', async (u, o) => { sent.push({ u: String(u), ...o, body: JSON.parse(o.body) }); if (state === 0) throw new Error('network'); return new Response('{}', { status: state }); });
  t.mock.method(console, 'error', () => {});
  const more = { RESEND_KEY: 're_test', ALERT_TO: 'admin@example.org' }, request = (n, trees = [FIRST]) => ({ body: { firstName: 'Alice' + n, surname: 'Trial', link: 'cousin', contact: 'alice@example.org', trees } });
  const s = site(more);
  assert.equal((await s.goTo('/access/request', request(1))).status, 200);
  assert.equal(sent.length, 1);
  const [e] = sent; assert.equal(e.u, 'https://api.resend.com/emails'); assert.equal(e.headers.Authorization, 'Bearer re_test'); assert.ok(e.headers['User-Agent'], 'required by Resend (403 otherwise)');
  assert.equal(e.body.subject, 'Alice1 Trial is asking for access to the tree Alpha, Bêta, Gamma, Delta'); assert.match(e.body.text, /^Alice1 Trial is asking for access to:\n- Alpha, Bêta, Gamma, Delta\n\n/);
  assert.deepEqual(e.body.to, ['admin@example.org']); assert.ok(e.body.text.includes(O + '/admin'));
  assert.doesNotMatch(JSON.stringify(e.body), /cousin|alice@/);
  await s.goTo('/access/request', request(2)); assert.equal(sent.length, 2, 'one alert per request, even close together');
  await s.goTo('/access/request', { body: { firstName: '', contact: '' } }); assert.equal(sent.length, 2, 'request refused: no alert');
  for (state of [500, 0]) assert.equal((await site(more).goTo('/access/request', request(4))).status, 200, 'sending failed: the request is kept');
  state = 200; const read = async trees => { await site(more).goTo('/access/request', request(6, trees)); return sent.at(-1).body; };
  assert.match((await read([T, FIRST])).text, /access to:\n- Alpha, Bêta, Gamma, Delta\n- Epsilon, Zêta, Thêta, Iota\n/); assert.equal((await read([])).subject, 'Alice6 Trial is asking for access without knowing which tree');
  assert.equal((await read([T, FIRST])).subject, 'Alice6 Trial is asking for access to the trees Alpha, Bêta, Gamma, Delta / Epsilon, Zêta, Thêta, Iota');
  await site({ ...more, ALERT_NAME: 'Our roots' }).goTo('/access/request', request('\r\nBcc: {1} $&')); assert.equal(sent.at(-1).body.subject, 'Our roots · Alice Bcc: {1} $& Trial is asking for access to the tree Alpha, Bêta, Gamma, Delta', 'one line, name kept as written');
  const before = sent.length; assert.equal((await site().goTo('/access/request', request(5))).status, 200); assert.equal(sent.length, before, 'without a key: nothing sent');
});

// --- Several trees ---
test('each tree serves the shared code and its own data', async () => {
  const s = site(), c = await s.enter([M, T]), read = async u => (await s.goTo(u, { cookie: c })).text();
  for (const a of [M, T]) {
    for (const [u, f] of [['', '/'], ['index.html', '/'], ['tree.html', '/tree'], ['tree', '/tree'], ['slideshow.html', '/slideshow'], ['help.html', '/help'], ['js/site.js', '/js/site.js'], ['css/site.css', '/css/site.css'],
      ['data/family.json', `/trees/${a}/family-${a}.json`], ['img/people/x-1.jpg', `/trees/${a}/img/people/x-1.jpg`],
      ['languages/en.json', '/languages/en.json'], ['data/translations/de.json', `/trees/${a}/translations/de.json`]]) assert.equal(await read(`/${a}/${u}`), 'FILE ' + f, u);
    assert.equal((await s.goTo('/' + a, { cookie: c })).headers.get('Location'), `${O}/${a}/`);
  }
});

test('an invitation opens only its trees, by no detour', async () => {
  const s = site();
  for (const [mine, other] of [[M, T], [T, M]]) {
    const c = await s.enter([mine]);
    assert.equal((await s.goTo(`/${mine}/tree.html`, { cookie: c })).status, 200);
    const f = `trees/${other}/family-${other}.json`;
    for (const u of [`/${other}`, `/${other}/`, `/${other}/tree.html`, `/${other}/data/family.json`, `/${other}/data/translations/en.json`, `/trees/${other}/translations/en.json`, `/${mine}/data/translations/../../../${other}/translations/en.json`, `/${other}/img/people/x-1.jpg`, `/${f}`, `//${f}`, `/%61rees/${other}/family-${other}.json`, `/TREES/${other}/family-${other}.json`,
      `/${mine}/${f}`, `/${mine}/../${f}`, `/${mine}/%2e%2e/${f}`, `/${mine}//${f}`, `/${mine}/js/../${f}`, `/${mine}/js/..%2f${f}`, `/${mine}/img/people/..%2f..%2f..%2f${other}/family-${other}.json`, `/js/..%2f${f}`, `/js/../${f}`]) {
      const r = await s.goTo(u, { cookie: c }); assert.ok([403, 404].includes(r.status), `${u} : ${r.status}`);
      assert.ok(!(await r.text()).includes('FILE /trees'), u);
    }
  }
});

test('root: straight to the tree if it is the only one, otherwise the choice; old links kept', async () => {
  const s = site(), one = await s.enter([T]), two = await s.enter([M, T]), to = async (u, cookie) => (await s.goTo(u, { cookie })).headers.get('Location');
  assert.equal(await to('/', one), `${O}/${T}/`); assert.equal(await (await s.goTo('/', { cookie: two })).text(), 'FILE /choose');
  assert.equal(await to('/tree.html', two), `${O}/${M}/tree.html`); assert.equal(await to('/index.html', two), `${O}/${M}/`);
  const l = async cookie => (await (await s.goTo('/access/trees', { cookie })).json()).trees?.map(a => a.id);
  assert.deepEqual(await l(one), [T]); assert.deepEqual(await l(two), [M, T]); assert.deepEqual(await l(await s.admin()), Object.keys(TREES));
  assert.equal((await s.goTo('/access/trees')).status, 403);
});

test('a second code adds to the first; revoking one leaves the other', async () => {
  const s = site(), a = await s.admin(), m = await s.createInvite('Household one', [M]), t = await s.createInvite('Household two', [T]);
  const enter = (code, cookie) => s.goTo('/access/enter', { cookie, body: { code } }), state = async (x, cookie) => (await s.goTo(`/${x}/`, { cookie })).status;
  const c1 = s.cookieOf(await enter(m.code)); assert.equal(await state(T, c1), 403);
  assert.equal((await enter('ABCD-EFGH-JKMN', c1)).status, 403); assert.equal(await state(M, c1), 200, 'a wrong code removes nothing');
  const r = await enter(t.code, c1), c2 = s.cookieOf(r);
  assert.deepEqual((await r.json()).trees, [M, T]); assert.equal(await state(M, c2), 200); assert.equal(await state(T, c2), 200);
  const again = await enter(m.code, c2); assert.equal(s.cookieOf(again), undefined, 'already in: nothing more'); assert.deepEqual((await again.json()).trees, [M, T]);
  const lu = (await (await s.goTo('/access/admin', { cookie: a })).json()).invitations; assert.deepEqual(lu.map(i => i.devices), [1, 1]);
  await s.goTo('/access/admin/revoke', { cookie: a, body: { id: m.id } });
  assert.equal(await state(M, c2), 403); assert.equal(await state(T, c2), 200);
  s.DB.db.prepare('UPDATE devices SET visited = ?').run(Date.now() - 300 * 864e5); s.otherInstance();
  assert.equal(s.cookieOf(await s.goTo(`/${T}/`, { cookie: c2 })).split('.').length, 1, 'the revoked invitation leaves the cookie');
  let c = c2; for (let i = 0; i < 12; i++) c = s.cookieOf(await enter((await s.createInvite('n' + i, [T])).code, c)); assert.ok(c.split('.').length <= 8);
});

test('person set by the invitation: told to its devices only, the latest first', async () => {
  const s = site(), a = await s.admin(), post = (u, body) => s.goTo('/access/admin/' + u, { cookie: a, body });
  const create = async body => (await post('create', { name: 'X', trees: [M], ...body })).json(), who = async cookie => (await (await s.goTo('/access/trees', { cookie })).json()).people;
  const x = await create({ person: 'valmont-julie' }), y = await create({}), z = await create({ person: 'santoro-elena' });
  const c1 = s.cookieOf(await s.goTo('/access/enter', { body: { code: x.code } })), c2 = s.cookieOf(await s.goTo('/access/enter', { body: { code: y.code } }));
  assert.deepEqual(await who(c1), ['valmont-julie']); assert.deepEqual(await who(c2), []); assert.deepEqual(await who(a), []);
  assert.deepEqual(await who(s.cookieOf(await s.goTo('/access/enter', { cookie: c1, body: { code: z.code } }))), ['santoro-elena', 'valmont-julie']);
  assert.equal((await post('person', { id: y.id, person: 'rovelli-marco' })).status, 200); assert.deepEqual(await who(c2), ['rovelli-marco']);
  assert.equal((await post('person', { id: y.id, person: '<b>' })).status, 400); assert.equal((await post('person', { id: 99, person: '' })).status, 404);
  assert.equal((await s.goTo('/access/admin/person', { cookie: c1, body: { id: x.id, person: 'rovelli-marco' } })).status, 403);
  await post('person', { id: y.id, person: '' }); assert.deepEqual(await who(c2), []);
  await s.goTo('/access/request', { body: { firstName: 'Inès', surname: 'Trial', contact: 'f@example.org' } });
  const read = async () => (await s.goTo('/access/admin', { cookie: a })).json(), [q] = (await read()).requests;
  await post('accept', { id: q.id, trees: [M], person: 'valmont-chloe' }); assert.equal((await read()).invitations[0].person, 'valmont-chloe');
});

test('entry page in the name of the tree', async () => {
  const s = site(); s.env.ASSETS.fetch = async () => new Response(readFileSync(new URL('../public/entry.html', import.meta.url), 'utf8'), { headers: { 'X-Robots-Tag': 'noindex' } });
  const [r, m, t] = [await s.goTo('/'), await s.goTo(`/${M}/`), await s.goTo(`/${T}/`)], [hr, hm, ht] = [await r.text(), await m.text(), await t.text()];
  assert.deepEqual([r.status, m.status, t.status], [200, 200, 403]); assert.equal(r.headers.get('X-Robots-Tag'), 'noindex');
  assert.equal(m.headers.get('X-Robots-Tag'), null); assert.equal(t.headers.get('X-Robots-Tag'), 'noindex');
  const ids = h => JSON.parse(h.match(/id="trees">(.*?)<\/script>/)[1]).map(c => c.id); assert.deepEqual([hr, hm, ht].map(ids), [Object.keys(TREES), [M], [T]]);
  assert.deepEqual(ids(await (await s.goTo('/enter')).text()), Object.keys(TREES)); assert.doesNotMatch(hm, /Zêta|Lambda/);
  assert.ok(!hr.includes(ADMIN), 'no living person\'s first name before the code');
  assert.match(hm, /<title>[^<]*Alpha, Bêta/); assert.match(hm, /<h1[^>]*>.*Delta<\/span><\/h1>/);
  assert.match(ht, /<h1[^>]*>.*Zêta<\/span>.*Iota<\/span><\/h1>/); assert.doesNotMatch(ht, /Gamma/);
});

test('admin: trees chosen, changed, never none nor an unknown one', async () => {
  const s = site(), a = await s.admin(), post = (u, body) => s.goTo('/access/admin/' + u, { cookie: a, body });
  for (const trees of [undefined, [], ['unknown'], [M, 'x y'], M, ['constructor']]) assert.equal((await post('create', { name: 'X', trees })).status, 400);
  const { id, code } = await s.createInvite('X', [M]), c = s.cookieOf(await s.goTo('/access/enter', { body: { code } }));
  assert.equal((await s.goTo(`/${T}/`, { cookie: c })).status, 403);
  assert.equal((await post('trees', { id, trees: [T] })).status, 200);
  assert.equal((await s.goTo(`/${T}/`, { cookie: c })).status, 200); assert.equal((await s.goTo(`/${M}/`, { cookie: c })).status, 403);
  s.DB.db.prepare('UPDATE invites SET trees = ?').run('old-name');
  assert.equal((await s.goTo(`/${T}/`, { cookie: c })).status, 200, 'renamed tree: access follows');
  assert.equal((await post('trees', { id, trees: [] })).status, 400);
  assert.equal((await s.goTo('/access/admin/trees', { cookie: c, body: { id, trees: [M] } })).status, 403);
  const q = { firstName: 'Z', surname: 'Z', contact: 'z@example.org' };
  await s.goTo('/access/request', { body: { ...q, trees: [T, M, 'wrong'] } }); await s.goTo('/access/request', { body: { ...q, trees: 'wrong' } }); await s.goTo('/access/request', { body: q });
  assert.deepEqual((await (await s.goTo('/access/admin', { cookie: a })).json()).requests.map(d => d.trees), [[M, T], [], []], 'requested trees, known ones only; empty: does not know');
});

test('database from before version 2: guests, visits and requests are kept, once; the old tables stay as they were', async () => {
  const hash = async t => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))).toString('hex'), token = 'ab'.repeat(32), seen = Date.now() - 864e5;
  const s = site(), run = q => s.DB.db.exec(q), all = q => s.DB.db.prepare(q).all().map(x => ({ ...x }));
  run(`CREATE TABLE invitations (id INTEGER PRIMARY KEY, nom TEXT NOT NULL, code TEXT NOT NULL UNIQUE, cree INTEGER NOT NULL, coupee INTEGER, arbres TEXT NOT NULL DEFAULT '${M}', prenom TEXT NOT NULL DEFAULT '', personne TEXT NOT NULL DEFAULT '');
    CREATE TABLE appareils (empreinte TEXT PRIMARY KEY, invitation INTEGER NOT NULL, cree INTEGER NOT NULL, vu INTEGER NOT NULL);
    CREATE TABLE demandes (id INTEGER PRIMARY KEY, nom TEXT NOT NULL, lien TEXT NOT NULL, contact TEXT NOT NULL, cree INTEGER NOT NULL, arbre TEXT NOT NULL DEFAULT '${M}', prenom TEXT NOT NULL DEFAULT '', jeton TEXT NOT NULL DEFAULT '');
    INSERT INTO invitations VALUES (4, 'Nora', 'ABCDEFGHJKMN', 1, NULL, '${M} ${T}', 'Nora', 'x-nora'), (7, 'Paul', 'ABCDEFGHJKMP', 2, 3, '${T}', '', '');
    INSERT INTO appareils VALUES ('${await hash(token)}', 4, 5, ${seen});
    INSERT INTO demandes VALUES (2, 'Zoé Trial', 'cousin', 'z@example.org', 6, '', 'Zoé', 'tok')`);
  const old = ['invitations', 'appareils', 'demandes'].map(t => all(`SELECT * FROM ${t}`));
  // Several instances at once: a single copy
  const rs = await Promise.all([1, 2, 3].map(() => { s.otherInstance(); return s.goTo(`/${T}/`, { cookie: `acces=${token}` }); }));
  assert.deepEqual(rs.map(r => r.status), [200, 200, 200], 'the cookie set before version 2 still opens the site');
  assert.match(s.cookieOf(rs[0]), new RegExp(`^access=${token}$`), 'and becomes the new one');
  assert.deepEqual(all('SELECT * FROM invites'), [{ id: 4, name: 'Nora', code: 'ABCDEFGHJKMN', created: 1, revokedAt: null, trees: `${M} ${T}`, person: 'x-nora', firstName: 'Nora' }, { id: 7, name: 'Paul', code: 'ABCDEFGHJKMP', created: 2, revokedAt: 3, trees: T, person: '', firstName: '' }]);
  assert.equal(all('SELECT * FROM devices').length, 1); assert.equal(all('SELECT * FROM devices')[0].invite, 4);
  assert.deepEqual(all('SELECT * FROM requests'), [{ id: 2, name: 'Zoé Trial', link: 'cousin', contact: 'z@example.org', created: 6, trees: '', firstName: 'Zoé', token: 'tok' }]);
  assert.deepEqual(['invitations', 'appareils', 'demandes'].map(t => all(`SELECT * FROM ${t}`)), old);
  assert.equal((await s.goTo('/access/enter', { body: { code: 'ABCD-EFGH-JKMP' } })).status, 403, 'revoked before, revoked after');
  // The admin's cookie too, and only the right one
  assert.equal((await s.goTo('/access/admin', { cookie: `acces_admin=${await hash('gestion:' + KEY)}` })).status, 200);
  assert.equal((await s.goTo('/access/admin', { cookie: `acces_admin=${await hash('gestion:x')}` })).status, 403);
});

test('very first database, without the columns added later: access to the first tree only', async () => {
  const s = site();
  s.DB.db.exec("CREATE TABLE invitations (id INTEGER PRIMARY KEY, nom TEXT NOT NULL, code TEXT NOT NULL UNIQUE, cree INTEGER NOT NULL, coupee INTEGER);"
    + "CREATE TABLE demandes (id INTEGER PRIMARY KEY, nom TEXT NOT NULL, lien TEXT NOT NULL, contact TEXT NOT NULL, cree INTEGER NOT NULL);"
    + "INSERT INTO invitations (nom, code, cree) VALUES ('Nora', 'ABCDEFGHJKMN', 1); INSERT INTO demandes (nom, lien, contact, cree) VALUES ('Zoé', '', '0600000000', 1)");
  assert.deepEqual((await (await s.goTo('/access/admin', { cookie: await s.admin() })).json()).requests.map(d => [d.name, d.trees]), [['Zoé', [M]]]);
  const c = s.cookieOf(await s.goTo('/access/enter', { body: { code: 'ABCD-EFGH-JKMN' } }));
  assert.equal((await s.goTo(`/${M}/tree`, { cookie: c })).status, 200); assert.equal((await s.goTo(`/${T}/`, { cookie: c })).status, 403);
});

test('alert in another language: ALERT_LANGUAGE', async t => {
  let body; t.mock.method(globalThis, 'fetch', async (u, o) => { body = JSON.parse(o.body); return new Response('{}'); });
  const s = site({ RESEND_KEY: 're_test', ALERT_TO: 'admin@example.org', ALERT_LANGUAGE: 'fr' });
  s.env.ASSETS.fetch = async r => new Response(readFileSync(new URL('../public' + new URL(r.url).pathname, import.meta.url)));
  assert.equal((await s.goTo('/access/request', { body: { firstName: 'Zoé', surname: 'Trial', contact: 'z@example.org', trees: [M] } })).status, 200);
  assert.match(body.subject, /^Zoé Trial demande un accès à l'arbre Alpha/); assert.match(body.text, /^Zoé Trial demande un accès à :/);
});

test('entry page: each tree has its landscape and its places in every language; its modules and texts are open', async () => {
  for (const [a, x] of Object.entries(SITE)) { for (const l of Object.keys(LANGUAGES)) assert.ok(placesOf(x, l), `${a} : places, ${l}`); assert.ok(Object.hasOwn(SCENES, x.scenery), `${a} : landscape unknown`); }
  const s = site(), js = f => readFileSync(new URL(`../public/js/${f}`, import.meta.url), 'utf8');
  for (const p of ['entry.js', 'admin.js']) for (const [, f] of js(p).matchAll(/^import .*'\.\/([\w-]+\.js)'/gm)) assert.equal((await s.goTo(`/js/${f}`)).status, 200, `${p}: ${f} closed`);
  for (const l of Object.keys(LANGUAGES)) if (l !== 'en') assert.equal((await s.goTo(`/languages/${l}.json`)).status, 200);
  for (const c of ['/languages/en.json.txt', '/languages/../trees/x.json', '/js/site.js', '/js/contact.js']) assert.equal((await s.goTo(c)).status, 403, c);
});

test('showcase: only the demo is presented to search engines, and only its public trees', async () => {
  const [free, isClosed] = Object.keys(TREES), was = Object.entries(TREES).map(([a, t]) => [a, t.public]); for (const t of Object.values(TREES)) delete t.public; TREES[free].public = true;
  const w = (await import('../server/access.js?showcase')).default, page = async r => new Response('<html><head>\n<title>Family tree</title>\n<meta name="description" content="x">\n</head></html>', { headers: { 'Content-Type': 'text/html', ETag: '"1"', 'X-Robots-Tag': 'noindex' } });
  const goTo = (c, SHOWCASE) => w.fetch(new Request(O + c, { headers: { 'If-None-Match': '"1"' } }), { ASSETS: { fetch: page }, ...(SHOWCASE && { SHOWCASE }) }), D = 'https://demo.example';
  try {
    const r = await goTo(`/${free}/`, D), t = await r.text();
    assert.equal(r.headers.get('X-Robots-Tag'), null); assert.equal(r.headers.get('ETag'), null);
    assert.equal(t.match(/<title>/g).length, 1); assert.equal(t.match(/name="description"/g).length, 1);
    for (const x of [`<link rel="canonical" href="${D}/${free}/">`, `<meta property="og:title" content="${TREES[free].title}`, '<meta property="og:image" content="https://']) assert.ok(t.includes(x), x);
    // Shared links to a person: presented too, but not listed one by one
    const p = await goTo(`/${free}/tree`, D); assert.equal(p.headers.get('X-Robots-Tag'), 'noindex'); assert.match(await p.text(), /og:image/);
    assert.ok(!(await (await goTo(`/${free}/data/family.json`, D)).text()).includes('og:'), 'data untouched');
    const closed = await goTo(`/${isClosed}/`, D); assert.equal(closed.status, 403); assert.equal(closed.headers.get('X-Robots-Tag'), 'noindex'); assert.ok(!(await closed.text()).includes('og:'));
    // Any other site: as before
    const o = await goTo(`/${free}/`); assert.equal(o.headers.get('X-Robots-Tag'), 'noindex'); assert.ok(!(await o.text()).includes('og:'));
    assert.equal((await (await goTo('/access/trees')).json()).showcase, false); assert.equal((await (await goTo('/access/trees', D)).json()).showcase, true);
  } finally { for (const [a, p] of was) if (p === undefined) delete TREES[a].public; else TREES[a].public = p; }
});

test('public tree: open without an invitation, and only that one', async () => {
  // PUBLIC_TREES is read when the module loads: a second one is loaded, with a public tree
  const [free, isClosed] = Object.keys(TREES); TREES[free].public = true;
  const w = (await import('../server/access.js?public')).default, s = site(), goTo = (c, cookie) => w.fetch(new Request(O + c, { headers: cookie ? { Cookie: cookie } : {} }), { ASSETS: s.env.ASSETS });
  try {
    assert.equal(await (await goTo(`/${free}/data/family.json`)).text(), `FILE /trees/${free}/family-${free}.json`);
    assert.equal((await goTo(`/${free}/`)).headers.get('X-Robots-Tag'), 'noindex');
    for (const c of [`/${isClosed}/`, `/${isClosed}/data/family.json`, `/${isClosed}/img/people/x-1.jpg`]) assert.equal((await goTo(c)).status, 403, c);
    assert.ok(!(await (await goTo('/access/trees')).json()).trees.some(a => a.id === isClosed));
    assert.equal((await goTo('/access/admin')).status, 403);
    // An invitation adds to the public tree
    const cookie = await s.enter([isClosed]), r = await w.fetch(new Request(`${O}/${isClosed}/data/family.json`, { headers: { Cookie: cookie } }), s.env); assert.equal(r.status, 200);
  } finally { delete TREES[free].public; }
});

test('a public tree has nobody living, or is invented (meta.fictional)', () => {
  for (const [a, x] of Object.entries(SITE)) if (x.public) {
    const D = JSON.parse(readFileSync(new URL(`../public/trees/${a}/family-${a}.json`, import.meta.url), 'utf8'));
    assert.ok(D.meta.fictional === true || !D.people.some(p => p.living), `${a}: public, with living people`);
  }
});

test('each declared tree has its file, under the same title', () => {
  const folder = new URL('../public/trees/', import.meta.url);
  assert.deepEqual(readdirSync(folder).sort(), Object.keys(SITE).sort()); assert.ok(FIRST in SITE);
  for (const [a, x] of Object.entries(SITE)) {
    assert.match(a, /^[a-z0-9-]+$/); assert.ok(!['access', 'admin', 'enter', 'trees', 'js', 'css', 'tree', 'slideshow', 'help', 'index', 'choose', 'enter', 'entry', 'acces', 'entrer', 'arbre', 'diaporama', 'aide', 'noel', 'veillee'].includes(a));
    const { meta } = JSON.parse(readFileSync(new URL(`${a}/family-${a}.json`, folder), 'utf8')); assert.equal(meta.title, x.title);
    for (const [other, { families }] of Object.entries(meta.otherTrees || {})) assert.deepEqual(Object.entries(families).map(([n, f]) => [n, f.color]), SITE[other].names.map(([n, c]) => [n.toUpperCase(), c]), `${a}: names and colours from ${other}`);
  }
});

test('site version: readable without an invitation, empty when not deployed', async () => {
  const read = async more => { const r = await site(more).goTo('/access/version'); assert.equal(r.status, 200); return r.json(); };
  assert.deepEqual(await read({ VERSION: { id: '01234567-89ab-cdef', tag: '', timestamp: '2026-01-02T03:04:05Z' } }), { id: '01234567', date: '2026-01-02T03:04:05Z' });
  assert.deepEqual(await read({}), { id: null, date: null });
});
