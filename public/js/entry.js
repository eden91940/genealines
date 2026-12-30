// Entry page (entry.html). Visible without an invitation, like the modules it uses: no person's name here.
import { LANGUAGES, saveChoice, wantedLanguage, placesOf, entryTexts } from './languages.js';
import { scenery } from './landscapes.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const tree = location.pathname.match(/^\/([a-z0-9-]+)\//)?.[1] || '';   // the tree asked for, if any
const CARDS = JSON.parse($('#trees').textContent);                      // written by the server: all the trees, or the one in the address
// Language: same choice as the rest of the site (js/languages.js); here it changes without reloading, to keep what is already typed.
// The server's refusals (server/access.js) arrive in English: their exact text is a key.

// Title set by the server in the name of the tree asked for: "Family tree Valmont, …"
const families = document.title.match(/^Family tree (.+)$/)?.[1];
const LINKS = ['I am part of it', 'My partner is part of the family', 'I am a friend or close to them', 'Something else'];
const state = { picked: new Set(), unknown: false, link: -1, opened: [], token: '', entry: null, back: null };
const alone = !!tree && CARDS.length === 1;                              // at the address of a tree: that one only, already chosen
if (alone) state.picked.add(CARDS[0].id);
let language = 'en', TEXTS = {};
// Non-breaking spaces before "?" and inside the quotation marks (French): neither goes alone to the next line
const tr = t => (TEXTS[t] ?? t).replace(/ ([?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
const asList = l => new Intl.ListFormat(language, { type: 'conjunction' }).format(l);
// Sentence with the names of the trees in bold. A single tree: all its names; several: two names each, to stay readable
function phrase(p, cards, one, several, nobody) {
  if (!cards.length) { p.textContent = tr(nobody); return; }
  const [before, next] = tr(cards.length > 1 ? several : one).split('{0}'), b = document.createElement('b');
  b.textContent = cards.length > 1 ? asList(cards.map(c => c.family)) : cards[0].names.join(', '); p.replaceChildren(before, b, next);
}
const landscape = (z, c) => { const [sky, d] = scenery(c); z.style.background = sky; if (z.dataset.d !== sky) { z.innerHTML = d; z.dataset.d = sky; } };
const setPressed = (b, yes) => b.setAttribute('aria-pressed', yes);

// Doors and links, set up once; their texts follow the language in draw()
const doors = CARDS.map(c => {
  const b = document.createElement('button'), s = document.createElement('span'), n = document.createElement('b'), l = document.createElement('small'), i = document.createElement('i');
  b.type = 'button'; b.className = 'door'; b.style.background = scenery(c)[0];
  const m = Math.ceil(c.names.length / 2); n.append(c.names.slice(0, m).join(', ') + ',', document.createElement('br'), c.names.slice(m).join(', '));
  i.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l6 6L20 6"/></svg>';
  s.append(n, l); b.append(s, i); b.insertAdjacentHTML('beforeend', scenery(c)[1]);
  b.addEventListener('click', () => { state.picked.has(c.id) ? state.picked.delete(c.id) : state.picked.add(c.id); state.unknown = false; draw(); });
  return { c, b, l };
});
if (!alone) $('#doors').append(...doors.map(p => p.b));
$('#doors').hidden = $('#unknown').parentNode.hidden = alone;
$('#arrival .frame').classList.add(alone ? 'body' : 'large');
if (alone) {
  $('#arrival').classList.add('duo', 'alone'); $('#arrival .backdrop').hidden = false; $('#arrival .headEl').className = 'fields';
  $('#reserve').textContent = 'This family tree is private, for family and friends only. Introduce yourself to ask to come in.';
  $('#continuer span').textContent = 'Ask to come in'; $('#continuer').style.margin = 0; $('.foot').prepend($('#continuer'));
}
const links = LINKS.map((t, i) => { const b = document.createElement('button'); b.type = 'button'; b.addEventListener('click', () => { state.link = state.link === i ? -1 : i; draw(); }); $('#links').append(b); return b; });
$('#unknown').addEventListener('click', () => { state.unknown = !state.unknown; state.picked.clear(); draw(); });

function draw() {
  const l = CARDS.filter(c => state.picked.has(c.id)), e = state.entry;
  for (const { c, b, l: places } of doors) { const open = state.opened.includes(c.id); b.disabled = open; setPressed(b, state.picked.has(c.id)); places.textContent = open ? tr('Already open to you') : placesOf(c, language); }
  setPressed($('#unknown'), state.unknown);
  if (state.unknown || l.length) $('#lacks').textContent = '';
  links.forEach((b, i) => { b.textContent = tr(LINKS[i]); setPressed(b, state.link === i); });
  $('#change').textContent = tr(alone ? 'Back' : 'Change family');
  phrase($('#request .phrase'), l, 'You are asking for access to the {0} tree.', 'You are asking for access to the {0} trees.', 'You don\'t know which tree to ask for yet. We will find it together.');
  phrase($('#thanks .phrase'), l, 'You asked for access to the {0} tree.', 'You asked for access to the {0} trees.', 'You did not choose a tree. We will find it together.');
  $('#part').hidden = l.length < 2;
  $('#thanks h1').textContent = tr('Request sent, {0}').replace('{0}', () => $('#f-request').firstName.value.trim());
  for (const z of $$('#arrival .backdrop, #request .backdrop, #thanks .backdrop')) landscape(z, l[0]);
  if (state.back) $('#back').textContent = tr('Back to the {0} tree').replace('{0}', () => state.back);
  if (e) {
    $('#welcome h1').textContent = e.firstName ? tr('Welcome, {0}').replace('{0}', () => e.firstName) : tr('Welcome');
    phrase($('#welcome .phrase'), e.cards, 'The {0} tree is open to you.', 'The {0} trees are open to you.', '');
    $('#available').textContent = tr('and tell {0} what to change or remove.').replace('{0}', () => e.admin);
    $('#see span').textContent = tr(e.cards.length > 1 ? 'See my trees' : 'See my tree'); $('#other').hidden = !alone && CARDS.every(c => e.trees.includes(c.id)); landscape($('#welcome .backdrop'), e.cards.find(c => c.id === tree) || e.cards[0]);
  }
}
// The language choice is repeated in the bar of each stage
$('.toolbar select').append(...Object.entries(LANGUAGES).map(([l, { name }]) => new Option(name, l)));
for (const b of $$('.toolbar')) if (!b.querySelector('select')) b.append($('.toolbar select').cloneNode(true));
const nodeList = []; for (const t = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); t.nextNode();) if (/\p{L}{2}/u.test(t.currentNode.data) && !/^(SCRIPT|OPTION)$/.test(t.currentNode.parentNode.nodeName)) nodeList.push([t.currentNode, t.currentNode.data.trim()]);
const labels = $$('[aria-label]').map(e => [e, e.getAttribute('aria-label')]);
let wantedOne;
async function speak(l) {
  wantedOne = l; const t = await entryTexts(l); if (wantedOne !== l) return;   // another language chosen in the meantime
  language = l; TEXTS = t; document.documentElement.lang = l;
  for (const [n, t] of nodeList) n.data = tr(t);
  for (const [e, t] of labels) e.setAttribute('aria-label', tr(t));
  document.title = families ? tr('{0} family tree').replace('{0}', () => families) : tr('Family trees');
  for (const s of $$('.toolbar select')) s.value = l;
  for (const a of $$('[role=alert]')) a.textContent = '';
  draw();
}
await speak(wantedLanguage(new URLSearchParams(location.search).get('lang')));
for (const s of $$('.toolbar select')) s.addEventListener('change', () => { saveChoice(s.value); speak(s.value); });

// Stages. The "back" button of the phone goes from the request back to the choice of the family.
const STEPS = ['arrival', 'request', 'thanks', 'welcome'];
function reveal(e) { draw(); for (const x of STEPS) $('#' + x).hidden = x !== e; scrollTo(0, 0); $(`#${e} h1`).focus({ preventScroll: true }); }
const askAccess = () => { history.pushState({ stage: 'request' }, ''); reveal('request'); };
addEventListener('popstate', e => { if (!state.entry) reveal(e.state?.stage === 'request' ? 'request' : 'arrival'); });
$('#continuer').addEventListener('click', () => { if (!state.unknown && !state.picked.size) $('#lacks').textContent = tr('Choose a family, or “I don\'t know”.'); else askAccess(); });
$('#change').addEventListener('click', () => history.state?.stage === 'request' ? history.back() : reveal('arrival'));
$('#modifier').addEventListener('click', () => reveal('request'));
const viewCode = yes => { $('#f-code').hidden = !yes; $('#to-code').hidden = yes; };
$('#to-code').addEventListener('click', () => { viewCode(true); $('#code').focus(); });
$('#without-code').addEventListener('click', () => { viewCode(false); $('#to-code').focus(); });

async function send(form, address, body) {
  const b = form.querySelector('.go'), a = form.querySelector('[role=alert]');
  b.disabled = true; a.textContent = '';
  try {
    const r = await fetch(address, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (r.ok) return await r.json();
    a.textContent = tr((await r.json()).message);
  } catch { a.textContent = tr('No response from the site. Check your connection, then try again.'); }
  finally { b.disabled = false; }
  return false;
}
// A link to a profile leads there after the code
function visit(trees) { if (location.pathname === '/enter' || (tree && !trees.includes(tree))) location.replace('/'); else location.reload(); }
async function openIt() {
  const d = await send($('#f-code'), '/access/enter', { code: $('#code').value }); if (!d) return;
  if (d.known) return visit(d.trees);                                  // device already in with this code: no second welcome
  state.entry = d; $('#see').onclick = () => visit(d.trees);
  $('#guided').onclick = () => location.assign(`/${d.trees.includes(tree) ? tree : d.trees[0]}/tree?tour`); reveal('welcome');
}
$('#f-code').addEventListener('submit', e => { e.preventDefault(); openIt(); });
$('#f-request').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f)), a = f.querySelector('[role=alert]');
  const wrong = [['firstName', 'Your first name is missing.', d.firstName.trim()], ['surname', 'Your last name is missing.', d.surname.trim()], ['contact', 'A valid email is missing, to send you your access.', /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.contact.trim())]].find(x => !x[2]);
  if (wrong) { a.textContent = tr(wrong[1]); f[wrong[0]].focus(); return; }
  const r = d.site ? {} : await send(f, '/access/request', { firstName: d.firstName, surname: d.surname, who: d.who, contact: d.contact, link: LINKS[state.link] || '', trees: [...state.picked], replaces: state.token }); if (!r) return;
  state.token = r.token || ''; reveal('thanks');
});
// Invitation link /enter#CODE: the code leaves the address at once, then opens the site
function link() {
  if (location.pathname !== '/enter' || location.hash.length < 2) return;
  $('#code').value = decodeURIComponent(location.hash.slice(1)); history.replaceState(null, '', '/enter'); viewCode(true); openIt();
}
link(); addEventListener('hashchange', link);
// Already invited: their trees are marked, and they can go back to the one they come from (js/interchange.js), otherwise to their own
fetch('/access/trees').then(r => r.ok ? r.json() : null).then(d => {
  if (!d?.trees.length || state.entry) return;
  let to = null; try { to = sessionStorage.getItem('genealines.back'); } catch { /* private browsing */ }
  const from = d.trees.find(a => to?.startsWith(`/${a.id}/`)), a = from || d.trees[0];
  state.opened = d.trees.map(x => x.id); for (const id of state.opened) if (!alone) state.picked.delete(id);
  $('#back').href = from ? to : `/${a.id}/`; state.back = a.title; if (!alone) $('#elsewhere p').hidden = true; else $('#reserve').hidden = true; $('#elsewhere').hidden = false; draw();
}).catch(() => { /* the entry page is enough */ });
