// Admin page (/admin, admin.html). No data here: everything comes from server/access.js, after the key.
import { language, tr, trN } from './language.js';
const $ = s => document.querySelector(s), say = t => { $('#state').textContent = t; };
const day = t => t ? new Date(t).toLocaleDateString(language, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
async function call(path, body) {
  let r, d;
  try {
    r = await fetch('/access/admin' + path, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    d = await r.json();
  } catch { say(tr('No response from the site. Try again.')); return null; }
  if (r.ok) return d;
  if (r.status === 403) { $('main').hidden = true; $('#key').hidden = false; }
  if (body || r.status !== 403) say(tr(d.message));
  return null;
}
// Link given with a request, written in English by the entry page: "I am part of it. Knows Zoé"
const linkOf = t => t.split('. ').map(x => x.startsWith('Knows ') ? tr('Knows {0}', x.slice(6)) : tr(x)).join('. ');
// The names come from visitors: always set through textContent, never as HTML
const el = (n, t, cls) => { const e = document.createElement(n); if (t) e.textContent = t; if (cls) e.className = cls; return e; };
const button = (t, f, cls) => { const b = el('button', t, cls); b.type = 'button'; b.addEventListener('click', f); return b; };
function line(title, details, buttons, cls) {
  const li = el('li', '', cls), d = el('div'); d.append(el('b', title), ...details.filter(Boolean).map(t => el('small', t))); li.append(d, ...buttons); return li;
}
async function copyText(i) {
  const link = `${location.origin}/enter#${i.code}`;
  try { await navigator.clipboard.writeText(link); say(tr('Link copied for {0}.', i.name)); } catch { prompt(tr('Copy this link:'), link); }
}
// Open trees: one box per tree; picked() returns the ticked trees
let TREES = [], ADMIN = '';
function boxes(ticked, change) {
  const f = el('fieldset'); f.append(el('legend', tr('Open trees')));
  for (const a of TREES) { const l = el('label'), c = el('input'); c.type = 'checkbox'; c.value = a.id; c.checked = ticked.includes(a.id); if (change) c.addEventListener('change', change); l.append(c, a.family); f.append(l); }
  f.picked = () => [...f.querySelectorAll('input:checked')].map(c => c.value); return f;
}
const withRest = (li, ...l) => { li.firstChild.append(...l); return li; };
// The living people of all the trees, to tell the home page in advance who the guest is. A person has the same id in every tree.
const PEOPLE = new Map(), BY_TEXT = new Map();   // id → { text, name, trees }; text shown → id
const simple = t => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
async function readPeople() {
  await Promise.all(TREES.map(async a => {
    try {
      const r = await fetch(`/${a.id}/data/family.json`); if (!r.ok) return;
      for (const p of (await r.json()).people) if (p.living) {
        const x = PEOPLE.get(p.id) || { trees: [] }; PEOPLE.set(p.id, x);
        x.trees.push(a.id); x.name = `${p.firstName || ''} ${p.surname || ''}`.trim(); x.yr ||= String(p.birth?.date || '').match(/\d{4}/)?.[0];
      }
    } catch { /* unreadable tree: its people are missing from the list */ }
  }));
  for (const [id, x] of PEOPLE) { x.text = x.yr ? `${x.name}, ${x.yr}` : x.name; if (BY_TEXT.has(x.text)) x.text += ` (${id})`; BY_TEXT.set(x.text, id); }
  $('#people').replaceChildren(...[...BY_TEXT.keys()].sort((a, b) => a.localeCompare(b, language)).map(t => { const o = el('option'); o.value = t; return o; }));
}
// The name of the invitation points to a single person of the open trees: they are offered in advance
function guess(name, trees) {
  const t = [...PEOPLE].filter(([, x]) => simple(x.name) === simple(name) && x.trees.some(a => trees.includes(a))); return t.length === 1 ? t[0][0] : '';
}
// "Who is it in the tree?" field; chosenOne() returns the id, '' if the field is empty, null if the name is not in the list
function whoField(id, change) {
  const l = el('label', tr('Who is this in the tree? (optional)'), 'who'), c = el('input');
  c.setAttribute('list', 'people'); c.placeholder = tr('Choose a name from the list'); c.autocomplete = 'off'; c.value = id ? PEOPLE.get(id)?.text || id : '';
  l.chosenOne = () => { const t = c.value.trim(); return !t ? '' : BY_TEXT.get(t) || (t === id ? id : null); };
  if (change) c.addEventListener('change', change); l.append(c); return l;
}
const NOT_LISTED = tr('Choose a name from the list, or clear the field.');
// The invitation to send, message filled in. The contact is kept only as long as the page: it is erased from the database on acceptance.
const contacts = new Map();
const message = async i => (await import('/js/contact.js')).invitation(contacts.get(i.id), `${location.origin}/enter#${i.code}`, TREES.filter(a => i.trees.includes(a.id)).map(a => a.title), ADMIN);
const onComputer = () => matchMedia('(hover:hover) and (pointer:fine)').matches;
// On a computer, the tab opens on the click itself (after waiting for the server, the browser would block it), then receives the Gmail message
function gmailTab() {
  const tab = onComputer() ? open('', '_blank') : null; if (tab) { tab.opener = null; tab.document.title = 'Gmail'; } return tab;
}
// Gmail, message filled in; tab blocked: the message is copied; copy refused, or no email but a phone number: the menu.
// On a phone: the menu, and its own mail application over it
async function send(i, tab, ready = tr('The message for {0} is ready in Gmail, you only have to send it.', i.name)) {
  let m, v; try { m = await import('/js/contact.js'); v = await message(i); } catch { tab?.close(); return copyText(i); }
  if (v.phone && !v.email) { tab?.close(); return menu(i, m, v); }
  if (!onComputer()) { menu(i, m, v); location.href = v.mailto; return; }
  const toFill = v.email ? '' : ' ' + tr('Fill in the recipient in the message.');
  if (tab && !tab.closed) { tab.location.replace(v.web.find(([n]) => n === 'Gmail')[1]); say(ready + toFill); return; }
  if (await m.copyText(v.message, document.body)) say(tr('Gmail could not open. The message for {0} is copied: paste it into a new email.', i.name)); else menu(i, m, v);
}
function menu(i, m, v) {
  const contact = contacts.get(i.id), finger = !onComputer();
  const link = (t, href) => { const a = el('a', t); a.href = href; if (href.startsWith('https:')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } a.addEventListener('click', () => d.close()); return a; };
  const d = el('dialog'), title = el('h2', tr('Send the invitation to {0}', i.name)), copy = button(tr('Copy the message'), async () => { copy.textContent = await m.copyText(v.message, d) ? tr('Copied') : tr('Could not copy'); });
  title.id = 'sending-title'; d.setAttribute('aria-labelledby', title.id);
  const mails = finger ? [[tr('Email'), v.mailto]] : [...v.web, [tr('App on this computer'), v.mailto]], phones = v.phone ? [...(finger ? [['SMS', v.sms]] : []), ['WhatsApp', v.whatsapp]] : [];
  d.append(title, el('p', contact ? tr('To: {0}', contact) : tr('Fill in the recipient in the message.')),
    ...(v.phone && !v.email ? phones : [...mails, ...phones]).map(x => link(...x)));
  const bottom = el('div'); bottom.append(copy, button(tr('Close'), () => d.close())); d.append(bottom);
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
}
async function accept(q, trees, person) {
  if (person === null) return say(NOT_LISTED);
  const tab = /@/.test(q.contact) ? gmailTab() : null;
  const i = await run('accept', { id: q.id, trees, person }, tr('Invitation created for {0}. It still has to be sent.', q.name)); if (!i) { tab?.close(); return; }
  contacts.set(i.id, q.contact);
  await send(i, tab, tr('Invitation created for {0}. The message is ready in Gmail, you only have to send it.', q.name));
}
async function run(action, body, message) { const d = await call('/' + action, body); if (d) { await show(d.id); say(message); } return d; }
async function show(fresh) {
  const d = await call(''); if (!d) return;
  $('#key').hidden = true; $('main').hidden = false;
  if (!TREES.length) { TREES = d.trees; ADMIN = d.admin; await readPeople(); const f = boxes(TREES.slice(0, 1).map(a => a.id)); f.id = 'create-trees'; $('#create-trees').replaceWith(f); }
  $('#requests').replaceChildren(...d.requests.map(q => { const f = boxes(q.trees), who = whoField(guess(q.name, q.trees.length ? q.trees : TREES.map(a => a.id))); return withRest(line(q.name, [linkOf(q.link), q.contact, q.trees.length ? '' : tr('Does not know which tree to ask for'), tr('Received on {0}', day(q.created))], [
    button(tr('Accept'), () => accept(q, f.picked(), who.chosenOne())),
    button(tr('Delete'), () => confirm(tr('Delete {0}\'s request?', q.name)) && run('dismiss', { id: q.id }, tr('Request deleted.')), 'red')]), f, who); }));
  $('#s-requests').hidden = !d.requests.length;
  const visitsOf = i => i.devices ? trN(i.devices, '{0} device, opened on {1}, last visit on {2}', '{0} devices, opened on {1}, last visit on {2}', i.devices, day(i.firstSeen), day(i.latest)) : tr('Not opened yet, created on {0}', day(i.created));
  const act = d.invitations.filter(i => !i.revokedAt), revoked = d.invitations.filter(i => i.revokedAt);
  // A changed box is saved at once; if refused (no tree left), the list goes back to what is saved
  const openIt = async (i, f) => { const ok = await call('/trees', { id: i.id, trees: f.picked() }), t = $('#state').textContent; await show(); say(ok ? tr('Trees updated for {0}.', i.name) : t); };
  const setPerson = async (i, who) => {
    const person = who.chosenOne(); if (person === null) return say(NOT_LISTED);
    if (!await call('/person', { id: i.id, person })) return;
    const x = PEOPLE.get(person); i.person = person;
    say(!person ? tr('{0} will choose their name on the home page.', i.name) : x && !x.trees.some(a => i.trees.includes(a)) ? tr('Saved, but {0} is not in any tree open to this invitation.', x.name) : tr('The home page will recognise {0}.', x?.name || person));
  };
  $('#activeOnes').replaceChildren(...act.map(i => { const f = boxes(i.trees, () => openIt(i, f)), who = whoField(i.person, () => setPerson(i, who)); return withRest(line(i.name, [visitsOf(i), tr('Code: {0}', i.code)], [
    button(tr('Send'), () => send(i, gmailTab())),
    button(tr('Copy the link'), () => copyText(i)),
    button(tr('Revoke'), () => confirm(tr('Revoke access for {0}? All their devices will be signed out.', i.name)) && run('revoke', { id: i.id }, tr('Access revoked for {0}.', i.name)), 'red')], i.id === fresh ? 'fresh' : ''), f, who); }));
  if (!act.length) $('#activeOnes').append(el('p', tr('No active invitation.')));
  $('#revokedList').replaceChildren(...revoked.map(i => line(i.name, [tr('Revoked on {0}', day(i.revokedAt)), visitsOf(i)], [], 'revokedAt')));
  $('#s-revoked').hidden = !revoked.length;
}
$('#key').addEventListener('submit', async e => { e.preventDefault(); const f = e.target; if (await call('/key', { key: f.key.value })) { f.reset(); say(''); show(); } });
$('#create').addEventListener('submit', async e => { e.preventDefault(); const f = e.target, name = f.name.value, trees = $('#create-trees').picked(), person = guess(name, trees);
  if (await run('create', { name, trees, person }, person ? tr('Invitation created for {0}. Their name is already chosen for the home page.', name) : tr('Invitation created for {0}.', name))) f.reset(); });
show();
