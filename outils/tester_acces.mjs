// Test du contrôle d'accès : node outils/tester_acces.mjs (Node 22.13 ou plus ; aucune dépendance, aucun réseau).
// node:sqlite tient lieu de base D1 ; les fichiers du site sont simulés.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { ADMIN, ARBRES, PREMIER, RENOMMES } from '../serveur/arbres.js';
import { ENTETES } from '../serveur/securite.js';
import { LANGUES, lieuxDe } from '../public/js/langues.js';
import { DECORS } from '../public/js/paysages.js';

// Les essais se font sur trois arbres inventés, mis à la place de ceux du site avant de charger le contrôle d'accès ; les vrais (SITE) sont vérifiés à la fin
const SITE = { ...ARBRES }; for (const a of Object.keys(ARBRES)) delete ARBRES[a];
const M = PREMIER, T = 'essai-mer', C = 'essai-collines', arbre = (noms, decor, indexe) => ({ titre: noms.join(', '), famille: noms.slice(0, 2).join(' '), indexe, description: 'Essai', noms: noms.map(n => [n, '#8c2f39']), lieux: 'Ici', decor });
Object.assign(ARBRES, { [M]: arbre(['Alpha', 'Bêta', 'Gamma', 'Delta'], 'alpes', true), [T]: arbre(['Epsilon', 'Zêta', 'Thêta', 'Iota'], 'mer', false), [C]: arbre(['Kappa', 'Lambda', 'Sigma', 'Oméga'], 'collines', false) });
for (const a of Object.keys(RENOMMES)) delete RENOMMES[a]; RENOMMES['ancien-nom'] = T;
const { default: worker } = await import('../serveur/acces.js');

const O = 'https://arbre.test', CLE = 'cle-de-test-assez-longue-pour-passer';
function base() {
  const db = new DatabaseSync(':memory:');
  const req = (sql, args = []) => ({
    bind: (...a) => req(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
  });
  return { db, prepare: s => req(s), batch: async l => { for (const r of l) await r.run(); } };
}
function site(plus = {}) {
  const DB = base();
  const ASSETS = { fetch: async r => new Response('FICHIER ' + new URL(r.url).pathname, { headers: { 'X-Robots-Tag': 'noindex', 'Cache-Control': 'public, max-age=60' } }) };
  const env = { DB, ASSETS, ADMIN_KEY: CLE, ...plus };
  const aller = (chemin, { cookie, corps, brut, origine = O, methode } = {}) => {
    const post = corps !== undefined || brut !== undefined, headers = {};
    if (cookie) headers.Cookie = cookie;
    if (post && origine) headers.Origin = origine;
    return worker.fetch(new Request(O + chemin, { method: methode || (post ? 'POST' : 'GET'), headers, body: post ? brut ?? JSON.stringify(corps) : undefined }), env);
  };
  const cookieDe = r => r.headers.get('Set-Cookie')?.split(';')[0];
  const admin = async () => cookieDe(await aller('/acces/admin/cle', { corps: { cle: CLE } }));
  const inviter = async (nom = 'Foyer', arbres = [PREMIER]) => { const a = await admin(); return (await (await aller('/acces/admin/creer', { cookie: a, corps: { nom, arbres } })).json()); };
  const entrer = async arbres => { const { code } = await inviter('Foyer', arbres); return cookieDe(await aller('/acces/entrer', { corps: { code } })); };
  // Le serveur garde une lecture quelques secondes par instance : une autre instance relit la base
  const autreInstance = () => { env.DB = { ...DB }; };
  return { env, DB, autreInstance, aller, cookieDe, admin, inviter, entrer };
}

test('sans invitation, tout est fermé sauf la page d\'entrée', async () => {
  const s = site();
  for (const c of ['/', '/tree', '/tree.html', '/slideshow.html', '/data/famille.json', '/data//famille.json', '/DATA/famille.json', '/%64ata/famille.json', '/js/site.js', '/enter/../data/famille.json', '/favicon.svg/x', '/acces', '/gestion'])
    for (const methode of ['GET', 'HEAD']) {
      const r = await s.aller(c, { methode });
      assert.ok(!(await r.text()).includes('FICHIER /' + c.replace(/^\//, '')) || c === '/', c);
      if (c !== '/') assert.equal(r.status, 403, c);
      assert.match(r.headers.get('Cache-Control'), /no-store/, c);
    }
  const r = await s.aller('/');
  assert.equal(await r.text(), 'FICHIER /entry'); assert.equal(r.status, 200);
  assert.equal(r.headers.get('X-Robots-Tag'), 'noindex', 'elle nomme tous les arbres, dont ceux à ne pas indexer');
  assert.equal((await s.aller('/tree')).headers.get('X-Robots-Tag'), 'noindex');
  assert.equal((await s.aller('/favicon.svg')).status, 200);
  assert.equal(await (await s.aller('/js/paysages.js')).text(), 'FICHIER /js/paysages.js', 'dessins de la page d\'entrée');
  for (const f of ['entree', 'gestion']) assert.equal(await (await s.aller(`/js/${f}.js`)).text(), `FICHIER /js/${f}.js`, 'code des pages ouvertes');
  for (const [n, v] of Object.entries(ENTETES)) assert.equal(r.headers.get(n), v, n);
});

test('une invitation ouvre le site, même tapée autrement', async () => {
  const s = site(), { code } = await s.inviter();
  assert.match(code, /^[2-9A-HJKMNP-Z]{4}(-[2-9A-HJKMNP-Z]{4}){2}$/);
  for (const c of [code, code.toLowerCase(), ' ' + code.replaceAll('-', ' ') + ' ']) {
    const r = await s.aller('/acces/entrer', { corps: { code: c } });
    assert.equal(r.status, 200);
    assert.match(r.headers.get('Set-Cookie'), /HttpOnly; Secure; SameSite=Lax/);
    const d = await s.aller(`/${M}/data/famille.json`, { cookie: s.cookieDe(r) });
    assert.equal(await d.text(), `FICHIER /arbres/${M}/famille-${M}.json`);
    assert.match(d.headers.get('Cache-Control'), /private/); assert.equal(d.headers.get('X-Robots-Tag'), 'noindex');
    assert.equal(d.headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin', 'OpenStreetMap refuse ses cartes (403) sans la provenance');
  }
});

test('codes et cookies faux sont refusés', async () => {
  const s = site(); await s.inviter();
  for (const code of ['', 'ABCD-EFGH-JKMN', null, 12, {}, "' OR 1=1 --"]) assert.equal((await s.aller('/acces/entrer', { corps: { code } })).status, 403);
  for (const cookie of ['acces=', 'acces=faux', 'acces_admin=faux', 'acces=%E0%A4%A']) assert.equal((await s.aller('/tree', { cookie })).status, 403);
});

test('le même appareil n\'est compté qu\'une fois, un autre l\'est', async () => {
  const s = site(), { code } = await s.inviter('Nora'), a = await s.admin();
  const c = s.cookieDe(await s.aller('/acces/entrer', { corps: { code } }));
  assert.equal((await s.aller('/acces/entrer', { cookie: c, corps: { code } })).status, 200);
  await s.aller('/acces/entrer', { corps: { code } });
  const [i] = (await (await s.aller('/acces/admin', { cookie: a })).json()).invitations;
  assert.equal(i.nom, 'Nora'); assert.equal(i.appareils, 2); assert.ok(i.premiere && i.derniere);
});

test('couper ferme tout de suite, sans toucher aux autres', async () => {
  const s = site(), x = await s.inviter('X'), y = await s.inviter('Y'), a = await s.admin();
  const cx = s.cookieDe(await s.aller('/acces/entrer', { corps: { code: x.code } })), cy = s.cookieDe(await s.aller('/acces/entrer', { corps: { code: y.code } }));
  await s.aller('/acces/admin/couper', { cookie: a, corps: { id: x.id } });
  assert.equal((await s.aller('/tree', { cookie: cx })).status, 403);
  assert.equal((await s.aller('/acces/entrer', { corps: { code: x.code } })).status, 403);
  assert.equal((await s.aller(`/${M}/tree`, { cookie: cy })).status, 200);
});

test('une page et ses fichiers : une seule lecture de la base ; un accès coupé se ferme aussitôt', async () => {
  const s = site(), i = await s.inviter(), a = await s.admin(), c = s.cookieDe(await s.aller('/acces/entrer', { corps: { code: i.code } }));
  let lectures = 0; const { prepare } = s.env.DB; s.env.DB = { ...s.env.DB, prepare: q => { if (/FROM appareils a JOIN/.test(q)) lectures++; return prepare(q); } };
  const l = await Promise.all(Array.from({ length: 40 }, () => s.aller(`/${PREMIER}/js/site.js`, { cookie: c })));
  assert.ok(l.every(r => r.status === 200)); assert.equal(lectures, 1);
  await s.aller('/acces/admin/couper', { cookie: a, corps: { id: i.id } });
  assert.equal((await s.aller(`/${PREMIER}/js/site.js`, { cookie: c })).status, 403);
  lectures = 0; for (let n = 0; n < 3; n++) await s.aller(`/${PREMIER}/`, { cookie: c }); assert.equal(lectures, 3, 'un refus n\'est jamais gardé');
});

test('les adresses en français mènent aux nouvelles, sans rien ouvrir de plus', async () => {
  const s = site(), c = await s.entrer([PREMIER]), autre = Object.keys(ARBRES).find(a => a !== PREMIER);
  for (const [vieux, neuf] of [['arbre', 'tree'], ['diaporama', 'slideshow'], ['aide', 'help']]) for (const ext of ['', '.html']) for (const [de, vers] of [['', `/${PREMIER}`], [`/${PREMIER}`, `/${PREMIER}`]]) {
    const r = await s.aller(`${de}/${vieux}${ext}?lang=it`, { cookie: c }); assert.equal(r.status, 302); assert.equal(r.headers.get('Location'), `${O}${vers}/${neuf}?lang=it`);
    assert.equal((await s.aller(`/${autre}/${vieux}${ext}`, { cookie: c })).status, 403);
  }
  const r = await s.aller('/entrer'); assert.equal(r.status, 302); assert.equal(r.headers.get('Location'), `${O}/enter`);
  assert.equal((await s.aller(`/${PREMIER}/constructor`, { cookie: c })).status, 404);
});

test('les anciennes adresses du diaporama y mènent', async () => {
  const s = site(), c = await s.entrer([PREMIER]);
  for (const x of ['/noel.html', '/veillee', `/${PREMIER}/noel.html`, `/${PREMIER}/veillee`]) {
    const r = await s.aller(`${x}?lang=it`, { cookie: c }); assert.equal(r.status, 302, x); assert.equal(r.headers.get('Location'), `${O}/${PREMIER}/slideshow?lang=it`, x);
  }
});

test('un appareil sans visite depuis un an est oublié ; une visite prolonge', async () => {
  const s = site(), { code } = await s.inviter(), c = s.cookieDe(await s.aller('/acces/entrer', { corps: { code } }));
  const vieillir = j => { s.DB.db.prepare('UPDATE appareils SET vu = ?').run(Date.now() - j * 864e5); s.autreInstance(); };
  vieillir(300); const r = await s.aller(`/${M}/tree`, { cookie: c });
  assert.equal(r.status, 200); assert.equal(s.cookieDe(r), c);
  assert.equal(s.cookieDe(await s.aller('/tree', { cookie: c })), undefined);
  vieillir(366); assert.equal((await s.aller('/tree', { cookie: c })).status, 403);
});

test('la gestion exige la clé ; un invité n\'y entre pas', async () => {
  const s = site(), { code } = await s.inviter(), c = s.cookieDe(await s.aller('/acces/entrer', { corps: { code } }));
  for (const cookie of [undefined, c]) {
    assert.equal((await s.aller('/acces/admin', { cookie })).status, 403);
    for (const a of ['creer', 'couper', 'accepter', 'supprimer']) assert.equal((await s.aller('/acces/admin/' + a, { cookie, corps: { id: 1, nom: 'x' } })).status, 403);
  }
  for (const cle of ['', 'faux', null]) assert.equal((await s.aller('/acces/admin/cle', { corps: { cle } })).status, 403);
  assert.equal((await s.aller(`/${M}/tree`, { cookie: await s.admin() })).status, 200);
});

test('clé absente ou trop courte : gestion fermée', async () => {
  for (const ADMIN_KEY of [undefined, '', 'courte']) assert.equal((await site({ ADMIN_KEY }).aller('/acces/admin/cle', { corps: { cle: ADMIN_KEY ?? 'undefined' } })).status, 403);
});

test('clé absente et mauvaise clé : deux messages différents', async () => {
  const dire = async (plus, cle) => (await (await site(plus).aller('/acces/admin/cle', { corps: { cle } })).json()).message;
  assert.match(await dire({ ADMIN_KEY: undefined }, 'x'), /pas enregistrée/); assert.match(await dire({ ADMIN_KEY: 'courte' }, 'courte'), /trop courte/);
  assert.match(await dire({}, 'x'), /pas la bonne/);
});

test('demande : enregistrée, acceptée, effacée', async () => {
  const s = site(), a = await s.admin(), lire = async () => (await s.aller('/acces/admin', { cookie: a })).json();
  assert.equal((await s.aller('/acces/demander', { corps: { prenom: 'Alice', nom: 'Essai', lien: 'Un autre lien', qui: 'Zoé', contact: 'x@example.org' } })).status, 200);
  let d = (await lire()).demandes; assert.equal(d.length, 1); assert.equal(d[0].nom, 'Alice Essai'); assert.equal(d[0].lien, 'Un autre lien. Connaît Zoé');
  assert.ok((await (await s.aller('/acces/admin/accepter', { cookie: a, corps: { id: d[0].id, arbres: [PREMIER] } })).json()).code);
  const l = await lire(); assert.equal(l.demandes.length, 0); assert.equal(l.invitations[0].nom, 'Alice Essai');
  assert.equal((await s.aller('/acces/admin/accepter', { cookie: a, corps: { id: d[0].id, arbres: [PREMIER] } })).status, 404);
  await s.aller('/acces/demander', { corps: { prenom: 'Z', nom: 'Z', contact: 'z@example.org' } });
  d = (await lire()).demandes; await s.aller('/acces/admin/supprimer', { cookie: a, corps: { id: d[0].id } });
  assert.equal((await lire()).demandes.length, 0);
});

test('demandes : limites de longueur et de nombre', async () => {
  const s = site();
  const bon = { prenom: 'Zoé', nom: 'Essai', contact: 'z@example.org' }, statut = async plus => (await s.aller('/acces/demander', { corps: { ...bon, ...plus } })).status;
  for (const x of [{ prenom: '' }, { nom: ' ' }, { contact: '' }, { contact: '06 12 34 56 78' }, { contact: 'z@example' }, { nom: 'x'.repeat(201) }, { qui: 'x'.repeat(201) }, { prenom: 12 }]) assert.equal(await statut(x), 400, JSON.stringify(x).slice(0, 40));
  for (let i = 0; i < 50; i++) assert.equal(await statut({ nom: 'n' + i }), 200);
  assert.equal(await statut({ nom: 'trop' }), 429);
});

test('demande modifiée : elle remplace la sienne, pas celle d\'un autre', async () => {
  const s = site(), a = await s.admin(), demander = async plus => (await s.aller('/acces/demander', { corps: { prenom: 'Zoé', nom: 'Essai', contact: 'z@example.org', ...plus } })).json();
  const noms = async () => (await (await s.aller('/acces/admin', { cookie: a })).json()).demandes.map(d => d.nom);
  const { jeton } = await demander({}); await demander({ prenom: 'Basile' });
  await demander({ prenom: 'Zoée', remplace: jeton }); assert.deepEqual(await noms(), ['Basile Essai', 'Zoée Essai']);
  await demander({ prenom: 'Luc', remplace: 'faux' }); await demander({ prenom: 'Eva', remplace: '' }); assert.equal((await noms()).length, 4);
});

test('bienvenue : prénom de la demande, jamais le nom saisi par la gestion ; une seule fois par appareil', async () => {
  const s = site(), a = await s.admin();
  await s.aller('/acces/demander', { corps: { prenom: 'Zoé', nom: 'Essai', contact: 'z@example.org', arbres: [C] } });
  const [q] = (await (await s.aller('/acces/admin', { cookie: a })).json()).demandes;
  const { code } = await (await s.aller('/acces/admin/accepter', { cookie: a, corps: { id: q.id, arbres: [C] } })).json();
  const r = await s.aller('/acces/entrer', { corps: { code } }), d = await r.json();
  assert.equal(d.prenom, 'Zoé'); assert.equal(d.admin, ADMIN); assert.deepEqual(d.cartes.map(c => [c.id, c.decor]), [[C, 'collines']]); assert.equal(d.connu, undefined);
  assert.equal((await (await s.aller('/acces/entrer', { cookie: s.cookieDe(r), corps: { code } })).json()).connu, true);
  const autre = await s.inviter('Note privée'), e = await (await s.aller('/acces/entrer', { corps: { code: autre.code } })).json();
  assert.equal(e.prenom, ''); assert.doesNotMatch(JSON.stringify(e), /Note privée/);
});

test('envois étrangers ou illisibles refusés', async () => {
  const s = site(), { code } = await s.inviter();
  assert.equal((await s.aller('/acces/entrer', { corps: { code }, origine: 'https://ailleurs.test' })).status, 403);
  assert.equal((await s.aller('/acces/entrer', { corps: { code }, origine: null })).status, 403);
  for (const brut of ['{', 'null', '[]', 'x'.repeat(5000)]) assert.equal((await s.aller('/acces/entrer', { brut })).status, 400);
});

test('base en panne : le site reste fermé', async () => {
  const s = site(), { code } = await s.inviter(), c = s.cookieDe(await s.aller('/acces/entrer', { corps: { code } }));
  s.env.DB = { prepare() { throw new Error('panne'); }, batch: async () => { throw new Error('panne'); } };
  const r = await s.aller(`/${M}/data/famille.json`, { cookie: c });
  assert.equal(r.status, 503); assert.ok(!(await r.text()).includes('FICHIER'));
});

test('adresse non chiffrée : renvoi vers https, sauf en essai local', async () => {
  const s = site(), aller = u => worker.fetch(new Request(u), s.env);
  const r = await aller('http://arbre.test/tree?x=1');
  assert.equal(r.status, 308); assert.equal(r.headers.get('Location'), 'https://arbre.test/tree?x=1');
  assert.equal((await aller('http://localhost:8794/')).status, 200);
  assert.match((await aller('https://arbre.test/')).headers.get('Strict-Transport-Security'), /max-age=\d{8}/);
});

test('alerte : un e-mail par demande, sans nom ni contact, jamais bloquant', async t => {
  const envois = []; let etat = 200;
  t.mock.method(globalThis, 'fetch', async (u, o) => { envois.push({ u: String(u), ...o, corps: JSON.parse(o.body) }); if (etat === 0) throw new Error('réseau'); return new Response('{}', { status: etat }); });
  t.mock.method(console, 'error', () => {});
  const plus = { RESEND_KEY: 're_essai', ALERTE_A: 'admin@example.org' }, demande = (n, arbres = [PREMIER]) => ({ corps: { prenom: 'Alice' + n, nom: 'Essai', lien: 'cousine', contact: 'alice@example.org', arbres } });
  const s = site(plus);
  assert.equal((await s.aller('/acces/demander', demande(1))).status, 200);
  assert.equal(envois.length, 1);
  const [e] = envois; assert.equal(e.u, 'https://api.resend.com/emails'); assert.equal(e.headers.Authorization, 'Bearer re_essai'); assert.ok(e.headers['User-Agent'], 'exigé par Resend (403 sinon)');
  assert.equal(e.corps.subject, 'Arbre généalogique Alpha, Bêta, Gamma, Delta : nouvelle demande d\'accès'); assert.match(e.corps.text, /^Quelqu'un demande un accès à l'arbre généalogique des familles Alpha, Bêta, Gamma et Delta\.\n/);
  assert.deepEqual(e.corps.to, ['admin@example.org']); assert.ok(e.corps.text.includes(O + '/admin'));
  assert.doesNotMatch(e.body, /Alice|cousine|alice@/);
  await s.aller('/acces/demander', demande(2)); assert.equal(envois.length, 2, 'une alerte par demande, même rapprochées');
  await s.aller('/acces/demander', { corps: { nom: '', contact: '' } }); assert.equal(envois.length, 2, 'demande refusée : pas d\'alerte');
  for (etat of [500, 0]) assert.equal((await site(plus).aller('/acces/demander', demande(4))).status, 200, 'envoi en échec : la demande est gardée');
  etat = 200; const lire = async arbres => { await site(plus).aller('/acces/demander', demande(6, arbres)); return envois.at(-1).corps; };
  assert.match((await lire([T, PREMIER])).text, /aux arbres généalogiques des familles\n- Alpha, Bêta, Gamma, Delta\n- Epsilon, Zêta, Thêta, Iota\n/); assert.equal((await lire([])).subject, 'Arbres de famille : nouvelle demande d\'accès');
  const avant = envois.length; assert.equal((await site().aller('/acces/demander', demande(5))).status, 200); assert.equal(envois.length, avant, 'sans clé : pas d\'envoi');
});

// --- Plusieurs arbres ---
test('chaque arbre sert le code commun et ses propres données', async () => {
  const s = site(), c = await s.entrer([M, T]), lire = async u => (await s.aller(u, { cookie: c })).text();
  for (const a of [M, T]) {
    for (const [u, f] of [['', '/'], ['index.html', '/'], ['tree.html', '/tree'], ['tree', '/tree'], ['slideshow.html', '/slideshow'], ['help.html', '/help'], ['js/site.js', '/js/site.js'], ['css/site.css', '/css/site.css'],
      ['data/famille.json', `/arbres/${a}/famille-${a}.json`], ['img/personnes/x-1.jpg', `/arbres/${a}/img/personnes/x-1.jpg`],
      ['langues/en.json', '/langues/en.json'], ['data/traductions/de.json', `/arbres/${a}/traductions/de.json`]]) assert.equal(await lire(`/${a}/${u}`), 'FICHIER ' + f, u);
    assert.equal((await s.aller('/' + a, { cookie: c })).headers.get('Location'), `${O}/${a}/`);
  }
});

test('une invitation n\'ouvre que ses arbres, par aucun détour', async () => {
  const s = site();
  for (const [mien, autre] of [[M, T], [T, M]]) {
    const c = await s.entrer([mien]);
    assert.equal((await s.aller(`/${mien}/tree.html`, { cookie: c })).status, 200);
    const f = `arbres/${autre}/famille-${autre}.json`;
    for (const u of [`/${autre}`, `/${autre}/`, `/${autre}/tree.html`, `/${autre}/data/famille.json`, `/${autre}/data/traductions/en.json`, `/arbres/${autre}/traductions/en.json`, `/${mien}/data/traductions/../../../${autre}/traductions/en.json`, `/${autre}/img/personnes/x-1.jpg`, `/${f}`, `//${f}`, `/%61rbres/${autre}/famille-${autre}.json`, `/ARBRES/${autre}/famille-${autre}.json`,
      `/${mien}/${f}`, `/${mien}/../${f}`, `/${mien}/%2e%2e/${f}`, `/${mien}//${f}`, `/${mien}/js/../${f}`, `/${mien}/js/..%2f${f}`, `/${mien}/img/personnes/..%2f..%2f..%2f${autre}/famille-${autre}.json`, `/js/..%2f${f}`, `/js/../${f}`]) {
      const r = await s.aller(u, { cookie: c }); assert.ok([403, 404].includes(r.status), `${u} : ${r.status}`);
      assert.ok(!(await r.text()).includes('FICHIER /arbres'), u);
    }
  }
});

test('racine : droit à l\'arbre s\'il est seul, sinon le choix ; anciens liens gardés', async () => {
  const s = site(), un = await s.entrer([T]), deux = await s.entrer([M, T]), vers = async (u, cookie) => (await s.aller(u, { cookie })).headers.get('Location');
  assert.equal(await vers('/', un), `${O}/${T}/`); assert.equal(await (await s.aller('/', { cookie: deux })).text(), 'FICHIER /choose');
  assert.equal(await vers('/tree.html', deux), `${O}/${M}/tree.html`); assert.equal(await vers('/index.html', deux), `${O}/${M}/`);
  const l = async cookie => (await (await s.aller('/acces/arbres', { cookie })).json()).arbres?.map(a => a.id);
  assert.deepEqual(await l(un), [T]); assert.deepEqual(await l(deux), [M, T]); assert.deepEqual(await l(await s.admin()), Object.keys(ARBRES));
  assert.equal((await s.aller('/acces/arbres')).status, 403);
});

test('un deuxième code s\'ajoute au premier ; couper l\'un laisse l\'autre', async () => {
  const s = site(), a = await s.admin(), m = await s.inviter('Foyer un', [M]), t = await s.inviter('Foyer deux', [T]);
  const entrer = (code, cookie) => s.aller('/acces/entrer', { cookie, corps: { code } }), etat = async (x, cookie) => (await s.aller(`/${x}/`, { cookie })).status;
  const c1 = s.cookieDe(await entrer(m.code)); assert.equal(await etat(T, c1), 403);
  assert.equal((await entrer('ABCD-EFGH-JKMN', c1)).status, 403); assert.equal(await etat(M, c1), 200, 'un mauvais code ne retire rien');
  const r = await entrer(t.code, c1), c2 = s.cookieDe(r);
  assert.deepEqual((await r.json()).arbres, [M, T]); assert.equal(await etat(M, c2), 200); assert.equal(await etat(T, c2), 200);
  const encore = await entrer(m.code, c2); assert.equal(s.cookieDe(encore), undefined, 'déjà entré : rien de plus'); assert.deepEqual((await encore.json()).arbres, [M, T]);
  const lu = (await (await s.aller('/acces/admin', { cookie: a })).json()).invitations; assert.deepEqual(lu.map(i => i.appareils), [1, 1]);
  await s.aller('/acces/admin/couper', { cookie: a, corps: { id: m.id } });
  assert.equal(await etat(M, c2), 403); assert.equal(await etat(T, c2), 200);
  s.DB.db.prepare('UPDATE appareils SET vu = ?').run(Date.now() - 300 * 864e5); s.autreInstance();
  assert.equal(s.cookieDe(await s.aller(`/${T}/`, { cookie: c2 })).split('.').length, 1, 'l\'invitation coupée quitte le cookie');
  let c = c2; for (let i = 0; i < 12; i++) c = s.cookieDe(await entrer((await s.inviter('n' + i, [T])).code, c)); assert.ok(c.split('.').length <= 8);
});

test('personne désignée par l\'invitation : dite à ses appareils seulement, la dernière d\'abord', async () => {
  const s = site(), a = await s.admin(), post = (u, corps) => s.aller('/acces/admin/' + u, { cookie: a, corps });
  const creer = async corps => (await post('creer', { nom: 'X', arbres: [M], ...corps })).json(), qui = async cookie => (await (await s.aller('/acces/arbres', { cookie })).json()).personnes;
  const x = await creer({ personne: 'valmont-julie' }), y = await creer({}), z = await creer({ personne: 'santoro-elena' });
  const c1 = s.cookieDe(await s.aller('/acces/entrer', { corps: { code: x.code } })), c2 = s.cookieDe(await s.aller('/acces/entrer', { corps: { code: y.code } }));
  assert.deepEqual(await qui(c1), ['valmont-julie']); assert.deepEqual(await qui(c2), []); assert.deepEqual(await qui(a), []);
  assert.deepEqual(await qui(s.cookieDe(await s.aller('/acces/entrer', { cookie: c1, corps: { code: z.code } }))), ['santoro-elena', 'valmont-julie']);
  assert.equal((await post('personne', { id: y.id, personne: 'rovelli-marco' })).status, 200); assert.deepEqual(await qui(c2), ['rovelli-marco']);
  assert.equal((await post('personne', { id: y.id, personne: '<b>' })).status, 400); assert.equal((await post('personne', { id: 99, personne: '' })).status, 404);
  assert.equal((await s.aller('/acces/admin/personne', { cookie: c1, corps: { id: x.id, personne: 'rovelli-marco' } })).status, 403);
  await post('personne', { id: y.id, personne: '' }); assert.deepEqual(await qui(c2), []);
  await s.aller('/acces/demander', { corps: { prenom: 'Inès', nom: 'Essai', contact: 'f@example.org' } });
  const lire = async () => (await s.aller('/acces/admin', { cookie: a })).json(), [q] = (await lire()).demandes;
  await post('accepter', { id: q.id, arbres: [M], personne: 'valmont-chloe' }); assert.equal((await lire()).invitations[0].personne, 'valmont-chloe');
});

test('page d\'entrée au nom de l\'arbre', async () => {
  const s = site(); s.env.ASSETS.fetch = async () => new Response(readFileSync(new URL('../public/entry.html', import.meta.url), 'utf8'), { headers: { 'X-Robots-Tag': 'noindex' } });
  const [r, m, t] = [await s.aller('/'), await s.aller(`/${M}/`), await s.aller(`/${T}/`)], [hr, hm, ht] = [await r.text(), await m.text(), await t.text()];
  assert.deepEqual([r.status, m.status, t.status], [200, 200, 403]); assert.equal(r.headers.get('X-Robots-Tag'), 'noindex');
  assert.equal(m.headers.get('X-Robots-Tag'), null); assert.equal(t.headers.get('X-Robots-Tag'), 'noindex');
  const ids = h => JSON.parse(h.match(/id="arbres">(.*?)<\/script>/)[1]).map(c => c.id); assert.deepEqual([hr, hm, ht].map(ids), [Object.keys(ARBRES), [M], [T]]);
  assert.deepEqual(ids(await (await s.aller('/enter')).text()), Object.keys(ARBRES)); assert.doesNotMatch(hm, /Zêta|Lambda/);
  assert.ok(!hr.includes(ADMIN), 'aucun prénom de personne vivante avant le code');
  assert.match(hm, /<title>[^<]*Alpha, Bêta/); assert.match(hm, /<h1[^>]*>.*Delta<\/span><\/h1>/);
  assert.match(ht, /<h1[^>]*>.*Zêta<\/span>.*Iota<\/span><\/h1>/); assert.doesNotMatch(ht, /Gamma/);
});

test('gestion : arbres choisis, changés, jamais aucun ni un inconnu', async () => {
  const s = site(), a = await s.admin(), post = (u, corps) => s.aller('/acces/admin/' + u, { cookie: a, corps });
  for (const arbres of [undefined, [], ['inconnu'], [M, 'x y'], M, ['constructor']]) assert.equal((await post('creer', { nom: 'X', arbres })).status, 400);
  const { id, code } = await s.inviter('X', [M]), c = s.cookieDe(await s.aller('/acces/entrer', { corps: { code } }));
  assert.equal((await s.aller(`/${T}/`, { cookie: c })).status, 403);
  assert.equal((await post('arbres', { id, arbres: [T] })).status, 200);
  assert.equal((await s.aller(`/${T}/`, { cookie: c })).status, 200); assert.equal((await s.aller(`/${M}/`, { cookie: c })).status, 403);
  s.DB.db.prepare('UPDATE invitations SET arbres = ?').run('ancien-nom');
  assert.equal((await s.aller(`/${T}/`, { cookie: c })).status, 200, 'arbre renommé : l\'accès suit');
  assert.equal((await post('arbres', { id, arbres: [] })).status, 400);
  assert.equal((await s.aller('/acces/admin/arbres', { cookie: c, corps: { id, arbres: [M] } })).status, 403);
  const q = { prenom: 'Z', nom: 'Z', contact: 'z@example.org' };
  await s.aller('/acces/demander', { corps: { ...q, arbres: [T, M, 'faux'] } }); await s.aller('/acces/demander', { corps: { ...q, arbres: 'faux' } }); await s.aller('/acces/demander', { corps: q });
  assert.deepEqual((await (await s.aller('/acces/admin', { cookie: a })).json()).demandes.map(d => d.arbres), [[M, T], [], []], 'arbres demandés, connus seulement ; vide : ne sait pas');
});

test('base d\'avant : les invitations gardent leur accès, au premier arbre seulement', async () => {
  const s = site();
  s.DB.db.exec("CREATE TABLE invitations (id INTEGER PRIMARY KEY, nom TEXT NOT NULL, code TEXT NOT NULL UNIQUE, cree INTEGER NOT NULL, coupee INTEGER);"
    + "CREATE TABLE demandes (id INTEGER PRIMARY KEY, nom TEXT NOT NULL, lien TEXT NOT NULL, contact TEXT NOT NULL, cree INTEGER NOT NULL);"
    + "INSERT INTO invitations (nom, code, cree) VALUES ('Nora', 'ABCDEFGHJKMN', 1); INSERT INTO demandes (nom, lien, contact, cree) VALUES ('Ancienne', '', '0600000000', 1)");
  assert.deepEqual((await (await s.aller('/acces/admin', { cookie: await s.admin() })).json()).demandes.map(d => [d.nom, d.arbres]), [['Ancienne', [M]]]);
  const c = s.cookieDe(await s.aller('/acces/entrer', { corps: { code: 'ABCD-EFGH-JKMN' } }));
  assert.equal((await s.aller(`/${M}/tree`, { cookie: c })).status, 200); assert.equal((await s.aller(`/${T}/`, { cookie: c })).status, 403);
});

test('page d\'entrée : chaque arbre a son paysage et ses lieux dans chaque langue ; ses modules et ses textes sont ouverts', async () => {
  for (const [a, x] of Object.entries(SITE)) { for (const l of Object.keys(LANGUES)) assert.ok(lieuxDe(x, l), `${a} : lieux, ${l}`); assert.ok(Object.hasOwn(DECORS, x.decor), `${a} : paysage inconnu`); }
  const s = site(), js = f => readFileSync(new URL(`../public/js/${f}`, import.meta.url), 'utf8');
  for (const p of ['entree.js', 'gestion.js']) for (const [, f] of js(p).matchAll(/^import .*'\.\/([\w-]+\.js)'/gm)) assert.equal((await s.aller(`/js/${f}`)).status, 200, `${p} : ${f} fermé`);
  for (const l of Object.keys(LANGUES)) if (l !== 'fr') assert.equal((await s.aller(`/langues/${l}.json`)).status, 200);
  for (const c of ['/langues/en.json.txt', '/langues/../arbres/x.json', '/js/site.js', '/js/contact.js']) assert.equal((await s.aller(c)).status, 403, c);
});

test('arbre public : ouvert sans invitation, et lui seul', async () => {
  // PUBLICS est lu au chargement du module : on en charge un deuxième, avec un arbre public
  const [libre, ferme] = Object.keys(ARBRES); ARBRES[libre].public = true;
  const w = (await import('../serveur/acces.js?public')).default, s = site(), aller = (c, cookie) => w.fetch(new Request(O + c, { headers: cookie ? { Cookie: cookie } : {} }), { ASSETS: s.env.ASSETS });
  try {
    assert.equal(await (await aller(`/${libre}/data/famille.json`)).text(), `FICHIER /arbres/${libre}/famille-${libre}.json`);
    assert.equal((await aller(`/${libre}/`)).headers.get('X-Robots-Tag'), 'noindex');
    for (const c of [`/${ferme}/`, `/${ferme}/data/famille.json`, `/${ferme}/img/personnes/x-1.jpg`]) assert.equal((await aller(c)).status, 403, c);
    assert.ok(!(await (await aller('/acces/arbres')).json()).arbres.some(a => a.id === ferme));
    assert.equal((await aller('/acces/admin')).status, 403);
    // Une invitation s'ajoute à l'arbre public
    const cookie = await s.entrer([ferme]), r = await w.fetch(new Request(`${O}/${ferme}/data/famille.json`, { headers: { Cookie: cookie } }), s.env); assert.equal(r.status, 200);
  } finally { delete ARBRES[libre].public; }
});

test('un arbre public n\'a aucun vivant, ou est inventé (meta.fictif)', () => {
  for (const [a, x] of Object.entries(SITE)) if (x.public) {
    const D = JSON.parse(readFileSync(new URL(`../public/arbres/${a}/famille-${a}.json`, import.meta.url), 'utf8'));
    assert.ok(D.meta.fictif === true || !D.personnes.some(p => p.vivant), `${a} : public, avec des personnes vivantes`);
  }
});

test('chaque arbre déclaré a son fichier, au même titre', () => {
  const dossier = new URL('../public/arbres/', import.meta.url);
  assert.deepEqual(readdirSync(dossier).sort(), Object.keys(SITE).sort()); assert.ok(PREMIER in SITE);
  for (const [a, x] of Object.entries(SITE)) {
    assert.match(a, /^[a-z0-9-]+$/); assert.ok(!['acces', 'admin', 'entrer', 'arbres', 'js', 'css', 'arbre', 'diaporama', 'aide', 'index', 'choix', 'enter', 'tree', 'slideshow', 'help', 'choose', 'entry'].includes(a));
    const { meta } = JSON.parse(readFileSync(new URL(`${a}/famille-${a}.json`, dossier), 'utf8')); assert.equal(meta.titre, x.titre);
    for (const [autre, { familles }] of Object.entries(meta.autresArbres || {})) assert.deepEqual(Object.entries(familles).map(([n, f]) => [n, f.couleur]), SITE[autre].noms.map(([n, c]) => [n.toUpperCase(), c]), `${a} : noms et couleurs de ${autre}`);
  }
});

test('version du site : lisible sans invitation, vide sans mise en ligne', async () => {
  const lire = async plus => { const r = await site(plus).aller('/acces/version'); assert.equal(r.status, 200); return r.json(); };
  assert.deepEqual(await lire({ VERSION: { id: '01234567-89ab-cdef', tag: '', timestamp: '2026-01-02T03:04:05Z' } }), { id: '01234567', date: '2026-01-02T03:04:05Z' });
  assert.deepEqual(await lire({}), { id: null, date: null });
});
