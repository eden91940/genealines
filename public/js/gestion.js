// Page de gestion (/admin, gestion.html). Aucune donnée ici : tout vient de serveur/acces.js, après la clé.
import { langue, trad, tradN } from './langue.js';
const $ = s => document.querySelector(s), dire = t => { $('#etat').textContent = t; };
const jour = t => t ? new Date(t).toLocaleDateString(langue, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
async function appel(chemin, corps) {
  let r, d;
  try {
    r = await fetch('/acces/admin' + chemin, corps && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
    d = await r.json();
  } catch { dire(trad('Pas de réponse du site. Réessaie.')); return null; }
  if (r.ok) return d;
  if (r.status === 403) { $('main').hidden = true; $('#cle').hidden = false; }
  if (corps || r.status !== 403) dire(trad(d.message));
  return null;
}
// Les noms viennent des visiteurs : toujours posés par textContent, jamais en HTML
const el = (n, t, classe) => { const e = document.createElement(n); if (t) e.textContent = t; if (classe) e.className = classe; return e; };
const bouton = (t, f, classe) => { const b = el('button', t, classe); b.type = 'button'; b.addEventListener('click', f); return b; };
function ligne(titre, details, boutons, classe) {
  const li = el('li', '', classe), d = el('div'); d.append(el('b', titre), ...details.filter(Boolean).map(t => el('small', t))); li.append(d, ...boutons); return li;
}
async function copier(i) {
  const lien = `${location.origin}/entrer#${i.code}`;
  try { await navigator.clipboard.writeText(lien); dire(trad('Lien copié pour {0}.', i.nom)); } catch { prompt(trad('Copie ce lien :'), lien); }
}
// Arbres ouverts : une case par arbre ; choisis() rend les arbres cochés
let ARBRES = [], ADMIN = '';
function cases(coches, change) {
  const f = el('fieldset'); f.append(el('legend', trad('Arbres ouverts')));
  for (const a of ARBRES) { const l = el('label'), c = el('input'); c.type = 'checkbox'; c.value = a.id; c.checked = coches.includes(a.id); if (change) c.addEventListener('change', change); l.append(c, a.famille); f.append(l); }
  f.choisis = () => [...f.querySelectorAll('input:checked')].map(c => c.value); return f;
}
const avec = (li, ...l) => { li.firstChild.append(...l); return li; };
// Les vivants de tous les arbres, pour dire d'avance à l'accueil qui est l'invité. Une personne a le même identifiant dans chaque arbre.
const PERSONNES = new Map(), PAR_TEXTE = new Map();   // identifiant → { texte, nom, arbres } ; texte affiché → identifiant
const simple = t => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
async function lirePersonnes() {
  await Promise.all(ARBRES.map(async a => {
    try {
      const r = await fetch(`/${a.id}/data/famille.json`); if (!r.ok) return;
      for (const p of (await r.json()).personnes) if (p.vivant) {
        const x = PERSONNES.get(p.id) || { arbres: [] }; PERSONNES.set(p.id, x);
        x.arbres.push(a.id); x.nom = `${p.prenom || ''} ${p.nom || ''}`.trim(); x.an ||= String(p.naissance?.date || '').match(/\d{4}/)?.[0];
      }
    } catch { /* arbre illisible : ses personnes manquent à la liste */ }
  }));
  for (const [id, x] of PERSONNES) { x.texte = x.an ? `${x.nom}, ${x.an}` : x.nom; if (PAR_TEXTE.has(x.texte)) x.texte += ` (${id})`; PAR_TEXTE.set(x.texte, id); }
  $('#personnes').replaceChildren(...[...PAR_TEXTE.keys()].sort((a, b) => a.localeCompare(b, langue)).map(t => { const o = el('option'); o.value = t; return o; }));
}
// Le nom de l'invitation désigne une seule personne des arbres ouverts : elle est proposée d'avance
function deviner(nom, arbres) {
  const t = [...PERSONNES].filter(([, x]) => simple(x.nom) === simple(nom) && x.arbres.some(a => arbres.includes(a))); return t.length === 1 ? t[0][0] : '';
}
// Champ « Qui est-ce dans l'arbre ? » ; choisie() rend l'identifiant, '' si le champ est vide, null si le nom n'est pas dans la liste
function champQui(id, change) {
  const l = el('label', trad('Qui est-ce dans l\'arbre ? (facultatif)'), 'qui'), c = el('input');
  c.setAttribute('list', 'personnes'); c.placeholder = trad('Choisir un nom de la liste'); c.autocomplete = 'off'; c.value = id ? PERSONNES.get(id)?.texte || id : '';
  l.choisie = () => { const t = c.value.trim(); return !t ? '' : PAR_TEXTE.get(t) || (t === id ? id : null); };
  if (change) c.addEventListener('change', change); l.append(c); return l;
}
const HORS_LISTE = trad('Choisis un nom de la liste, ou vide le champ.');
// L'invitation à envoyer, message prérempli. Le contact n'est gardé que le temps de la page : il est effacé de la base dès l'acceptation.
const contacts = new Map();
const message = async i => (await import('/js/contact.js')).invitation(contacts.get(i.id), `${location.origin}/entrer#${i.code}`, ARBRES.filter(a => i.arbres.includes(a.id)).map(a => a.titre), ADMIN);
async function envoyer(i) {
  let m, v; try { m = await import('/js/contact.js'); v = await message(i); } catch { return copier(i); }
  const contact = contacts.get(i.id), doigt = !matchMedia('(hover:hover) and (pointer:fine)').matches;
  const lien = (t, href) => { const a = el('a', t); a.href = href; if (href.startsWith('https:')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } a.addEventListener('click', () => d.close()); return a; };
  const d = el('dialog'), titre = el('h2', trad('Envoyer l\'invitation à {0}', i.nom)), copie = bouton(trad('Copier le message'), async () => { copie.textContent = await m.copier(v.message, d) ? trad('Copié') : trad('Copie impossible'); });
  titre.id = 'envoi-titre'; d.setAttribute('aria-labelledby', titre.id);
  const mails = doigt ? [[trad('E-mail'), v.mailto]] : [...v.web, [trad('Application de l\'ordinateur'), v.mailto]], tels = v.tel ? [...(doigt ? [['SMS', v.sms]] : []), ['WhatsApp', v.whatsapp]] : [];
  d.append(titre, el('p', contact ? trad('À : {0}', contact) : trad('Destinataire à remplir dans le message.')),
    ...(v.tel && !v.email ? tels : [...mails, ...tels]).map(x => lien(...x)));
  const bas = el('div'); bas.append(copie, bouton(trad('Fermer'), () => d.close())); d.append(bas);
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
}
async function accepter(q, arbres, personne) {
  if (personne === null) return dire(HORS_LISTE);
  // Sur ordinateur, l'onglet s'ouvre dès le clic (après l'attente du serveur, le navigateur le bloquerait), puis reçoit le message Gmail
  const onglet = matchMedia('(hover:hover) and (pointer:fine)').matches && /@/.test(q.contact) ? open('', '_blank') : null;
  if (onglet) { onglet.opener = null; onglet.document.title = 'Gmail'; }
  const i = await faire('accepter', { id: q.id, arbres, personne }, trad('Invitation créée pour {0}. Elle reste à envoyer.', q.nom)); if (!i) { onglet?.close(); return; }
  contacts.set(i.id, q.contact);
  const v = await message(i).catch(() => null), gmail = v?.email && v.web.find(([n]) => n === 'Gmail')?.[1];
  if (onglet && !onglet.closed && gmail) { onglet.location.replace(gmail); dire(trad('Invitation créée pour {0}. Le message est prêt dans Gmail, il reste à l\'envoyer.', q.nom)); return; }
  onglet?.close(); envoyer(i);
  if (!onglet && v?.email && !matchMedia('(hover:hover) and (pointer:fine)').matches) location.href = v.mailto;   // téléphone : son application de messagerie
}
async function faire(action, corps, message) { const d = await appel('/' + action, corps); if (d) { await afficher(d.id); dire(message); } return d; }
async function afficher(neuf) {
  const d = await appel(''); if (!d) return;
  $('#cle').hidden = true; $('main').hidden = false;
  if (!ARBRES.length) { ARBRES = d.arbres; ADMIN = d.admin; await lirePersonnes(); const f = cases(ARBRES.slice(0, 1).map(a => a.id)); f.id = 'creer-arbres'; $('#creer-arbres').replaceWith(f); }
  $('#demandes').replaceChildren(...d.demandes.map(q => { const f = cases(q.arbres), qui = champQui(deviner(q.nom, q.arbres.length ? q.arbres : ARBRES.map(a => a.id))); return avec(ligne(q.nom, [q.lien, q.contact, q.arbres.length ? '' : trad('Ne sait pas quel arbre demander'), trad('Reçue le {0}', jour(q.cree))], [
    bouton(trad('Accepter'), () => accepter(q, f.choisis(), qui.choisie())),
    bouton(trad('Supprimer'), () => confirm(trad('Supprimer la demande de {0} ?', q.nom)) && faire('supprimer', { id: q.id }, trad('Demande supprimée.')), 'rouge')]), f, qui); }));
  $('#s-demandes').hidden = !d.demandes.length;
  const visites = i => i.appareils ? tradN(i.appareils, '{0} appareil, ouverte le {1}, dernière visite le {2}', '{0} appareils, ouverte le {1}, dernière visite le {2}', i.appareils, jour(i.premiere), jour(i.derniere)) : trad('Pas encore ouverte, créée le {0}', jour(i.cree));
  const act = d.invitations.filter(i => !i.coupee), cou = d.invitations.filter(i => i.coupee);
  // Une case changée est enregistrée aussitôt ; en cas de refus (plus aucun arbre), la liste revient à ce qui est enregistré
  const ouvrir = async (i, f) => { const ok = await appel('/arbres', { id: i.id, arbres: f.choisis() }), t = $('#etat').textContent; await afficher(); dire(ok ? trad('Arbres mis à jour pour {0}.', i.nom) : t); };
  const designer = async (i, qui) => {
    const personne = qui.choisie(); if (personne === null) return dire(HORS_LISTE);
    if (!await appel('/personne', { id: i.id, personne })) return;
    const x = PERSONNES.get(personne); i.personne = personne;
    dire(!personne ? trad('{0} choisira son nom à l\'accueil.', i.nom) : x && !x.arbres.some(a => i.arbres.includes(a)) ? trad('Enregistré, mais {0} n\'est dans aucun arbre ouvert à cette invitation.', x.nom) : trad('L\'accueil reconnaîtra {0}.', x?.nom || personne));
  };
  $('#actives').replaceChildren(...act.map(i => { const f = cases(i.arbres, () => ouvrir(i, f)), qui = champQui(i.personne, () => designer(i, qui)); return avec(ligne(i.nom, [visites(i), trad('Code : {0}', i.code)], [
    ...(i.appareils ? [] : [bouton(trad('Envoyer'), () => envoyer(i))]),
    bouton(trad('Copier le lien'), () => copier(i)),
    bouton(trad('Couper'), () => confirm(trad('Couper l\'accès de {0} ? Tous ses appareils seront déconnectés.', i.nom)) && faire('couper', { id: i.id }, trad('Accès coupé pour {0}.', i.nom)), 'rouge')], i.id === neuf ? 'neuf' : ''), f, qui); }));
  if (!act.length) $('#actives').append(el('p', trad('Aucune invitation active.')));
  $('#coupees').replaceChildren(...cou.map(i => ligne(i.nom, [trad('Coupée le {0}', jour(i.coupee)), visites(i)], [], 'coupee')));
  $('#s-coupees').hidden = !cou.length;
}
$('#cle').addEventListener('submit', async e => { e.preventDefault(); const f = e.target; if (await appel('/cle', { cle: f.cle.value })) { f.reset(); dire(''); afficher(); } });
$('#creer').addEventListener('submit', async e => { e.preventDefault(); const f = e.target, nom = f.nom.value, arbres = $('#creer-arbres').choisis(), personne = deviner(nom, arbres);
  if (await faire('creer', { nom, arbres, personne }, personne ? trad('Invitation créée pour {0}. Son nom est déjà choisi pour l\'accueil.', nom) : trad('Invitation créée pour {0}.', nom))) f.reset(); });
afficher();
