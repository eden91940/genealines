// Contrôle d'accès du site (Worker Cloudflare placé devant tous les fichiers, voir wrangler.jsonc).
// Refus par défaut : sans invitation, seules la page d'entrée et quelques adresses sans donnée répondent.
// Plusieurs arbres (serveur/arbres.js) : /<arbre>/… sert le code commun et les données de cet arbre, si l'invitation l'ouvre.
// Test : node outils/tester_acces.mjs
import { ADMIN, ARBRES, PREMIER, RENOMMES } from './arbres.js';
import { ENTETES } from './securite.js';
const JOUR = 864e5, HEURE = 36e5, AN = 365 * JOUR;
const SIGNES = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';          // sans 0, 1, I, L, O, faciles à confondre
const MEMOIRE = 10e3;                                       // ms : durée où un appareil reconnu ne l'est pas à nouveau dans la base
const MAX_DEMANDES = 50, MAX_TEXTE = 200, MAX_CORPS = 4000, MIN_CLE = 20, MAX_INVITATIONS = 8;
const TABLES = [
  'CREATE TABLE IF NOT EXISTS invitations (id INTEGER PRIMARY KEY, nom TEXT NOT NULL, code TEXT NOT NULL UNIQUE, cree INTEGER NOT NULL, coupee INTEGER)',
  'CREATE TABLE IF NOT EXISTS appareils (empreinte TEXT PRIMARY KEY, invitation INTEGER NOT NULL, cree INTEGER NOT NULL, vu INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS demandes (id INTEGER PRIMARY KEY, nom TEXT NOT NULL, lien TEXT NOT NULL, contact TEXT NOT NULL, cree INTEGER NOT NULL)',
];
// Colonnes ajoutées après coup : arbres ouverts par l'invitation, arbres demandés (séparés par des espaces ; vide : « Je ne sais pas ») ;
// prénom écrit par la personne dans sa demande, pour l'accueillir ; jeton de la demande, pour qu'elle puisse la remplacer ;
// personne : identifiant de l'invité dans les arbres (le même dans tous), choisi dans /admin : « Qui es-tu ? » est alors déjà répondu
const COLONNES = [['invitations', 'arbres', `TEXT NOT NULL DEFAULT '${PREMIER}'`], ['demandes', 'arbre', `TEXT NOT NULL DEFAULT '${PREMIER}'`],
  ['demandes', 'prenom', "TEXT NOT NULL DEFAULT ''"], ['invitations', 'prenom', "TEXT NOT NULL DEFAULT ''"], ['demandes', 'jeton', "TEXT NOT NULL DEFAULT ''"], ['invitations', 'personne', "TEXT NOT NULL DEFAULT ''"]];
async function preparerBase(db) {
  await db.batch(TABLES.map(t => db.prepare(t)));
  for (const [table, nom, type] of COLONNES) {
    const existe = () => db.prepare('SELECT 1 AS oui FROM pragma_table_info(?) WHERE name = ?').bind(table, nom).first();
    if (await existe()) continue;
    try { await db.prepare(`ALTER TABLE ${table} ADD COLUMN ${nom} ${type}`).run(); }
    catch (e) { if (!await existe()) throw e; }              // une autre instance vient de l'ajouter
  }
}
const prets = new WeakMap();                                // base préparée une fois par instance
function tables(db) {
  if (!prets.has(db)) prets.set(db, preparerBase(db).catch(e => { prets.delete(db); throw e; }));
  return prets.get(db);
}
const PUBLICS = Object.keys(ARBRES).filter(a => ARBRES[a].public === true);   // ouverts à tous, sans invitation
const avecPublics = l => Object.keys(ARBRES).filter(a => PUBLICS.includes(a) || l.includes(a));
const connu = a => typeof a === 'string' && Object.hasOwn(ARBRES, a);
const lireArbres = t => [...new Set(t.split(' ').map(a => RENOMMES[a] || a))].filter(connu);
const reunir = l => { const o = new Set(l.flatMap(lireArbres)); return Object.keys(ARBRES).filter(a => o.has(a)); };
// Liste reçue de la gestion : au moins un arbre, tous connus ; sinon null
const listeArbres = l => Array.isArray(l) && l.length && l.every(connu) ? Object.keys(ARBRES).filter(a => l.includes(a)) : null;

const hexa = octets => [...octets].map(o => o.toString(16).padStart(2, '0')).join('');
const empreinte = async t => hexa(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))));
const jeton = () => hexa(crypto.getRandomValues(new Uint8Array(32)));
function nouveauCode() {
  let c = '';
  while (c.length < 12) for (const o of crypto.getRandomValues(new Uint8Array(16))) if (o < 248 && c.length < 12) c += SIGNES[o % 31];
  return c;
}
const lisible = c => c.match(/.{4}/g).join('-');
const cookie = (req, nom) => (req.headers.get('Cookie') || '').split(/;\s*/).find(c => c.startsWith(nom + '='))?.slice(nom.length + 1) || '';
const poser = (nom, valeur, duree) => `${nom}=${valeur}; Path=/; Max-Age=${duree / 1000}; HttpOnly; Secure; SameSite=Lax`;

// Réponses : jamais gardées par un cache partagé, jamais indexées sauf la page d'entrée
function habiller(r, { statut = r.status, cache = 'no-store', index = false, cookies } = {}) {
  const h = new Headers(r.headers);
  h.set('Cache-Control', cache); for (const [n, v] of Object.entries(ENTETES)) h.set(n, v);
  if (index) h.delete('X-Robots-Tag'); else h.set('X-Robots-Tag', 'noindex');
  if (cookies) h.append('Set-Cookie', cookies);
  return new Response(r.body, { status: statut, headers: h });
}
const json = (o, statut = 200, cookies) => habiller(Response.json(o), { statut, cookies });
const refus = (message, statut = 403) => json({ message }, statut);
// Fichier public : demande neuve, sans les en-têtes du visiteur (sinon une réponse 304 serait possible)
const fichier = (env, url, chemin) => env.ASSETS.fetch(new Request(new URL(chemin, url)));

const cleValable = env => typeof env.ADMIN_KEY === 'string' && env.ADMIN_KEY.length >= MIN_CLE;
const jetonAdmin = env => empreinte('gestion:' + env.ADMIN_KEY);     // changer la clé déconnecte la gestion
const estAdmin = async (req, env) => { const c = cookie(req, 'acces_admin'); return !!c && cleValable(env) && await empreinte(c) === await empreinte(await jetonAdmin(env)); };

// Une page demande une quarantaine de fichiers d'un coup : une seule lecture de la base pour tous. Gardé quelques secondes, dans cette
// instance seulement ; un refus ne l'est jamais. Couper une invitation vide cette mémoire ici, et prend effet partout en dix secondes au plus.
const memoires = new WeakMap();                             // base → Map(jetons → { fin, lecture })
const oublier = db => memoires.delete(db);
async function appareil(req, env) {
  const jetons = [...new Set(cookie(req, 'acces').split('.'))].filter(t => /^[0-9a-f]{64}$/.test(t)).slice(-MAX_INVITATIONS); if (!jetons.length) return null;
  if (!memoires.has(env.DB)) memoires.set(env.DB, new Map());
  const m = memoires.get(env.DB), cle = jetons.join('.'), t = Date.now(), connue = m.get(cle);
  if (connue?.fin > t) return connue.lecture;
  for (const [k, x] of m) if (x.fin <= t) m.delete(k);
  const lecture = lireAppareil(jetons, env); m.set(cle, { fin: t + MEMOIRE, lecture });
  try { const a = await lecture; if (!a) m.delete(cle); return a; } catch (e) { m.delete(cle); throw e; }
}
// Un appareil garde plusieurs invitations (un jeton chacune, séparés par des points) : leurs arbres s'ajoutent.
// → { invitations, empreintes, jetons, arbres, personnes (la dernière invitation d'abord), vu (la plus ancienne visite notée) }, ou null si aucune n'est valable
async function lireAppareil(jetons, env) {
  await tables(env.DB);
  const l = (await Promise.all(jetons.map(async jeton => {
    const e = await empreinte(jeton);
    const a = await env.DB.prepare('SELECT a.invitation, a.vu, i.arbres, i.personne FROM appareils a JOIN invitations i ON i.id = a.invitation WHERE a.empreinte = ? AND i.coupee IS NULL AND a.vu > ?').bind(e, Date.now() - AN).first();
    return a && { ...a, jeton, empreinte: e };
  }))).filter(Boolean);
  if (!l.length) return null;
  return { invitations: l.map(a => a.invitation), empreintes: l.map(a => a.empreinte), jetons: l.map(a => a.jeton), arbres: reunir(l.map(a => a.arbres)), personnes: l.map(a => a.personne).filter(Boolean).reverse(), vu: Math.min(...l.map(a => a.vu)) };
}

async function entrer(req, env, { code }) {
  const c = typeof code === 'string' ? code.toUpperCase().replace(/[^0-9A-Z]/g, '') : '';
  const i = c.length === 12 && await env.DB.prepare('SELECT id, arbres, prenom FROM invitations WHERE code = ? AND coupee IS NULL').bind(c).first();
  if (!i) return refus('Ce code n\'ouvre pas le site. Vérifie-le, ou demande un accès.');
  const a = await appareil(req, env), arbres = reunir([i.arbres, ...(a?.arbres || [])]);
  if (a?.invitations.includes(i.id)) return json({ ok: true, arbres, connu: true });
  const t = jeton(), m = Date.now();
  await env.DB.prepare('INSERT INTO appareils (empreinte, invitation, cree, vu) VALUES (?, ?, ?, ?)').bind(await empreinte(t), i.id, m, m).run();
  return json({ ok: true, arbres, prenom: i.prenom, admin: ADMIN, cartes: arbres.map(carte) }, 200, poser('acces', [...(a?.jetons || []), t].slice(-MAX_INVITATIONS).join('.'), AN));
}

const texte = t => typeof t === 'string' ? t.trim() : '';
// E-mail à l'administrateur à chaque demande enregistrée (Resend), sans nom ni contact : ils restent dans /admin. Un échec ne gêne jamais la demande.
async function alerter(env, origine, arbres) {
  if (!env.RESEND_KEY || !env.ALERTE_A) return;
  const f = arbres.map(a => ARBRES[a].titre), s = f.length > 1 ? 's' : '';   // les quatre noms de chaque arbre
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_KEY}`, 'Content-Type': 'application/json', 'User-Agent': 'arbre-alerte/1.0' }, // User-Agent exigé par Resend
      body: JSON.stringify({ from: 'Arbre généalogique <onboarding@resend.dev>', to: [env.ALERTE_A], subject: `${f.length ? `Arbre${s} généalogique${s} ${f.join(' / ')}` : 'Arbres de famille'} : nouvelle demande d'accès`,
        text: `Quelqu'un demande un accès ${!f.length ? 'sans savoir à quel arbre.' : s ? `aux arbres généalogiques des familles\n${f.map(t => `- ${t}`).join('\n')}` : `à l'arbre généalogique des familles ${f[0].replace(/, ([^,]*)$/, ' et $1')}.`}\n\nPour voir la demande, l'accepter ou la supprimer : ${origine}/admin` }),
    });
    if (!r.ok) console.error('Alerte non envoyée', r.status, await r.text());
  } catch (e) { console.error('Alerte non envoyée', e); }
}
async function demander(env, d, url, ctx) {
  const [prenom, nom, lien, qui, contact, remplace] = [d.prenom, d.nom, d.lien, d.qui, d.contact, d.remplace].map(texte);
  if (!prenom || !nom || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) || [prenom, nom, lien, qui, contact].some(t => t.length > MAX_TEXTE))
    return refus('Indique ton prénom, ton nom et un e-mail valable (200 signes au plus).', 400);
  const arbres = Array.isArray(d.arbres) ? Object.keys(ARBRES).filter(a => d.arbres.includes(a)) : [], j = jeton();
  // « Modifier ma demande » : la nouvelle prend la place de l'ancienne, si elle attend encore
  if (remplace) await env.DB.prepare('DELETE FROM demandes WHERE jeton = ?').bind(remplace).run();
  const r = await env.DB.prepare('INSERT INTO demandes (nom, prenom, lien, contact, cree, arbre, jeton) SELECT ?, ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM demandes) < ?')
    .bind(`${prenom} ${nom}`, prenom, [lien, qui && `Connaît ${qui}`].filter(Boolean).join('. '), contact, Date.now(), arbres.join(' '), j, MAX_DEMANDES).run();
  if (!r.meta.changes) return refus('Trop de demandes en attente : réessaie dans quelques jours.', 429);
  const envoi = alerter(env, url.origin, arbres);
  if (ctx) ctx.waitUntil(envoi); else await envoi;          // le visiteur n'attend pas l'e-mail
  return json({ ok: true, jeton: j });
}

const personneValable = p => p === '' || /^[a-z0-9-]{1,100}$/.test(p);
async function inviter(env, nom, arbres, personne, prenom = '') {
  const code = nouveauCode();
  const { id } = await env.DB.prepare('INSERT INTO invitations (nom, code, cree, arbres, personne, prenom) VALUES (?, ?, ?, ?, ?, ?) RETURNING id').bind(nom, code, Date.now(), arbres.join(' '), personne, prenom).first();
  return json({ id, nom, arbres, code: lisible(code) });
}

async function gerer(action, env, d) {
  const arbres = listeArbres(d.arbres), personne = texte(d.personne);
  if (['creer', 'accepter', 'arbres'].includes(action) && !arbres) return refus('Coche au moins un arbre.', 400);
  if (!personneValable(personne)) return refus('Personne inconnue.', 400);
  if (action === 'creer') {
    const nom = texte(d.nom);
    return nom && nom.length <= MAX_TEXTE ? inviter(env, nom, arbres, personne) : refus('Donne un nom à l\'invitation (200 signes au plus).', 400);
  }
  if (!Number.isInteger(d.id)) return refus('Élément inconnu.', 400);
  if (action === 'couper') {
    await env.DB.prepare('UPDATE invitations SET coupee = ? WHERE id = ? AND coupee IS NULL').bind(Date.now(), d.id).run();
    return json({ ok: true });
  }
  if (action === 'arbres') {
    const r = await env.DB.prepare('UPDATE invitations SET arbres = ? WHERE id = ? AND coupee IS NULL').bind(arbres.join(' '), d.id).run();
    return r.meta.changes ? json({ ok: true }) : refus('Cette invitation n\'est plus active.', 404);
  }
  if (action === 'personne') {
    const r = await env.DB.prepare('UPDATE invitations SET personne = ? WHERE id = ? AND coupee IS NULL').bind(personne, d.id).run();
    return r.meta.changes ? json({ ok: true }) : refus('Cette invitation n\'est plus active.', 404);
  }
  if (action === 'accepter' || action === 'supprimer') {
    const q = await env.DB.prepare('DELETE FROM demandes WHERE id = ? RETURNING nom, prenom').bind(d.id).first();
    if (action === 'supprimer') return json({ ok: true });
    return q ? inviter(env, q.nom, arbres, personne, q.prenom) : refus('Cette demande a déjà été traitée.', 404);
  }
  return refus('Action inconnue.', 404);
}

// Un arbre sur la page d'entrée : noms de famille, lieux et paysage
const carte = id => ({ id, noms: ARBRES[id].noms.map(([n]) => n), famille: ARBRES[id].famille, lieux: ARBRES[id].lieux, decor: ARBRES[id].decor });
const choix = l => l.map(id => ({ ...carte(id), titre: ARBRES[id].titre }));
async function lister(env) {
  const invitations = (await env.DB.prepare('SELECT i.id, i.nom, i.code, i.cree, i.coupee, i.arbres, i.personne, COUNT(a.empreinte) AS appareils, MIN(a.cree) AS premiere, MAX(a.vu) AS derniere FROM invitations i LEFT JOIN appareils a ON a.invitation = i.id GROUP BY i.id ORDER BY i.id DESC').all()).results;
  const demandes = (await env.DB.prepare('SELECT id, nom, lien, contact, cree, arbre FROM demandes ORDER BY id').all()).results.map(({ arbre, ...q }) => ({ ...q, arbres: lireArbres(arbre) }));
  return json({ invitations: invitations.map(i => ({ ...i, arbres: lireArbres(i.arbres), code: lisible(i.code) })), demandes, arbres: choix(Object.keys(ARBRES)), admin: ADMIN });
}

async function api(req, env, url, ctx) {
  const c = url.pathname;
  if (req.method === 'GET' && c === '/acces/admin') {
    if (!await estAdmin(req, env)) return refus('Clé demandée.');
    await tables(env.DB); return lister(env);
  }
  // Version du site : la mise en ligne en cours, que Cloudflare date et numérote (wrangler.jsonc, version_metadata). Rien de privé.
  if (req.method === 'GET' && c === '/acces/version') return json({ id: env.VERSION?.id?.slice(0, 8) || null, date: env.VERSION?.timestamp || null });
  if (req.method === 'GET' && c === '/acces/arbres') {      // les arbres ouverts à ce visiteur : page de choix, accueil
    const a = await estAdmin(req, env) ? { arbres: Object.keys(ARBRES), personnes: [] } : await appareil(req, env);
    return a || PUBLICS.length ? json({ arbres: choix(avecPublics(a?.arbres || [])), personnes: a?.personnes || [], premier: PREMIER }) : refus('Accès réservé.');
  }
  if (req.method !== 'POST') return refus('Adresse inconnue.', 404);
  if (req.headers.get('Origin') !== url.origin) return refus('Envoi refusé.');
  const brut = await req.text(); let d = null;
  try { if (brut.length <= MAX_CORPS) d = JSON.parse(brut); } catch { /* illisible : refusé ci-dessous */ }
  if (!d || typeof d !== 'object' || Array.isArray(d)) return refus('Envoi illisible.', 400);
  if (c === '/acces/admin/cle') {
    if (!env.ADMIN_KEY) return refus('La clé de gestion n\'est pas enregistrée dans Cloudflare (secret ADMIN_KEY).');
    if (!cleValable(env)) return refus('La clé enregistrée dans Cloudflare est trop courte : 20 signes au moins.');
    const ok = typeof d.cle === 'string' && await empreinte(d.cle.trim()) === await empreinte(env.ADMIN_KEY);
    return ok ? json({ ok: true }, 200, poser('acces_admin', await jetonAdmin(env), 90 * JOUR)) : refus('Cette clé n\'est pas la bonne.');
  }
  await tables(env.DB);
  if (c === '/acces/entrer') return entrer(req, env, d);
  if (c === '/acces/demander') return demander(env, d, url, ctx);
  if (c.startsWith('/acces/admin/')) {
    if (!await estAdmin(req, env)) return refus('Clé demandée.');
    const r = await gerer(c.slice(13), env, d); oublier(env.DB); return r;
  }
  return refus('Adresse inconnue.', 404);
}

// Fichier demandé dans un arbre → fichier du site. Liste fermée : tout autre chemin est inconnu, « /arbres/… » compris.
// Pages sans « .html » : sinon le serveur de fichiers renverrait vers une adresse sans l'arbre.
function chemin(arbre, reste) {
  const page = reste.match(/^(?:index|tree|slideshow|help)?(?:\.html)?$/) && reste.replace(/\.html$/, '');
  if (page === '' || page === 'index') return '/';
  if (page) return '/' + page;
  if (reste === 'data/famille.json') return `/arbres/${arbre}/famille-${arbre}.json`;
  if (/^data\/traductions\/[a-z]{2}\.json$/.test(reste)) return `/arbres/${arbre}/${reste.slice(5)}`;
  if (/^img\/personnes\/[a-z0-9-]+\.jpg$/.test(reste)) return `/arbres/${arbre}/${reste}`;
  if (/^(?:js\/[a-z0-9-]+\.js|css\/[a-z0-9-]+\.css|langues\/[a-z]{2}\.json|favicon\.svg|apple-touch-icon\.png)$/.test(reste)) return '/' + reste;
  return null;
}
// Adresses en français d'avant la 1.3.0 : les liens déjà envoyés mènent à la nouvelle page
const ANCIENNES = { arbre: 'tree', diaporama: 'slideshow', aide: 'help', noel: 'slideshow', veillee: 'slideshow' };
const nouvelle = c => { const p = c?.replace(/\.html$/, ''); return p && Object.hasOwn(ANCIENNES, p) ? ANCIENNES[p] : null; };
const versPage = (url, vers, plus) => habiller(new Response(null, { status: 302, headers: { Location: new URL(vers, url).href } }), plus);

const html = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// Page d'entrée : les arbres à demander y sont écrits. À l'adresse d'un arbre, lui seul, à son nom : les autres n'y sont pas nommés.
async function entree(env, url, arbre, statut, index) {
  const r = await fichier(env, url, '/entry'), a = ARBRES[arbre];
  if (!r.ok) return habiller(r, { statut });
  const cartes = JSON.stringify((a ? [arbre] : Object.keys(ARBRES)).map(carte)).replace(/</g, '\\u003c');
  let t = (await r.text()).replace(/(<script type="application\/json" id="arbres">).*?(?=<\/script>)/, (_, d) => d + cartes);
  if (a) {
    const noms = a.noms.map(([n, c]) => `<span class="nf" style="--nf:${c}">${html(n)}</span>`).join(', ');
    t = t.replace(/<title>.*?<\/title>/, () => `<title>Arbre généalogique ${html(a.titre)}</title>`)
      .replace(/(<meta name="description" content=")[^"]*/, (_, d) => d + html(a.description)).replace(/<h1([^>]*)>.*?<\/h1>/, (_, d) => `<h1${d}>${noms}</h1>`);
  }
  const h = new Headers(r.headers); for (const n of ['Content-Length', 'ETag']) h.delete(n);
  return habiller(new Response(t, { headers: h }), { statut, index });
}

// Le code des deux pages lisibles sans invitation (entrée, gestion) : aucune donnée
const OUVERTS = new Set(['/js/paysages.js', '/js/langues.js', '/js/reglages.js', '/js/entree.js', '/js/gestion.js', '/js/langue.js', '/js/traduire.js']), TEXTES = /^\/langues\/[a-z]{2}\.json$/;
async function repondre(req, env, ctx) {
  const url = new URL(req.url), c = url.pathname;
  // Jamais en clair : le code et la clé seraient lisibles en route, et le navigateur refuserait le cookie
  if (url.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(url.hostname)) { url.protocol = 'https:'; return Response.redirect(url.href, 308); }
  if (c.startsWith('/acces/')) return api(req, env, url, ctx);
  // Le navigateur garde le code (#…) des invitations déjà envoyées
  if (c === '/entrer') return versPage(url, `/enter${url.search}`);
  if (c === '/enter') return entree(env, url, null, 200, false);
  if (c === '/admin') return habiller(await fichier(env, url, '/admin'));
  if (c === '/favicon.svg' || c === '/apple-touch-icon.png') return habiller(await fichier(env, url, c), { cache: 'public, max-age=86400' });
  if (OUVERTS.has(c) || TEXTES.test(c)) return habiller(await fichier(env, url, c), { cache: 'no-cache' });

  const [, seg, reste] = c.match(/^\/([^/]*)(?:\/(.*))?$/) || [], arbre = connu(seg) ? seg : null;
  const prive = { cache: 'private, no-cache' };
  let ouverts = Object.keys(ARBRES);
  if (!await estAdmin(req, env)) {
    const a = await appareil(req, env);
    ouverts = avecPublics(a?.arbres || []);
    // Sans invitation, ou avec une invitation qui n'ouvre pas cet arbre : la page d'entrée
    if (arbre ? !ouverts.includes(arbre) : !ouverts.length) {
      // Seule la page d'un arbre « indexe » est proposée aux moteurs de recherche : l'accueil général nomme tous les arbres
      const index = !a && !!arbre && !reste && ARBRES[arbre].indexe;
      return entree(env, url, arbre, c === '/' || index ? 200 : 403, index);
    }
    if (a && Date.now() - a.vu > HEURE) {                        // visite notée au plus une fois par heure ; le cookie repart pour un an
      for (const e of a.empreintes) await env.DB.prepare('UPDATE appareils SET vu = ? WHERE empreinte = ?').bind(Date.now(), e).run();
      oublier(env.DB);
      prive.cookies = poser('acces', a.jetons.join('.'), AN);
    }
  }
  if (!['GET', 'HEAD'].includes(req.method)) return refus('Adresse inconnue.', 404);
  if (arbre) {
    if (nouvelle(reste)) return versPage(url, `/${arbre}/${nouvelle(reste)}${url.search}`, prive);
    if (reste === undefined) return versPage(url, `/${arbre}/`, prive);
    const f = chemin(arbre, reste);
    return f ? habiller(await env.ASSETS.fetch(new Request(new URL(f, url), req)), prive) : habiller(new Response('Page inconnue.', { status: 404 }), prive);
  }
  if (nouvelle(c.slice(1))) return versPage(url, `/${PREMIER}/${nouvelle(c.slice(1))}${url.search}`, prive);
  // Le navigateur garde la fin de l'adresse (#chart/person/…) en suivant le renvoi : les liens d'avant marchent toujours
  if (c === '/') return ouverts.length === 1 ? versPage(url, `/${ouverts[0]}/`, prive) : habiller(await fichier(env, url, '/choose'), prive);
  if (/^\/(?:index|tree|slideshow|help)(?:\.html)?$/.test(c)) return versPage(url, `/${PREMIER}${c.replace(/^\/index(\.html)?$/, '/')}`, prive);
  if (/^\/js\/[a-z0-9-]+\.js$/.test(c)) return habiller(await env.ASSETS.fetch(req), prive);   // code sans donnée : page de gestion
  return habiller(new Response('Page inconnue.', { status: 404 }), prive);
}

export default {
  async fetch(req, env, ctx) {
    try { return await repondre(req, env, ctx); }
    catch (e) { console.error(e); return refus('Le site est momentanément indisponible. Réessaie dans quelques minutes.', 503); }
  },
};
