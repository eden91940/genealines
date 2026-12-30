// Help, "The profile" tab: the profile of someone from the example family (never a living person), scaled down. Each part can be tapped
// and explains itself; on a computer all the explanations are beside it, on a phone one at a time, under the profile.
// They play on their own, like the stages of "I'd like to…", until the first gesture.
import { tr } from './language.js';
import { recipient } from './contact.js';
import { createKinship } from './kinship.js';
import { findMe } from './tree.js';
import { photosOf } from './photos.js';
const TABS = ['story', 'facts', 'family', 'sources'];
// Key, title, what it shows or does; from the top of the profile to the bottom
const parts = admin => [
  ['link', tr('How you\'re related'), tr('Who this person is to you, in plain words.')],
  ['name', tr('Name and parents'), tr('Tap a parent\'s name to open their profile.')],
  ['life', tr('Life at a glance'), tr('Birth, death, occupation. “≈” means an estimated year.')],
  ['story', tr('Story#tab'), tr('Stories, photos and research notes.')],
  ['facts', tr('Facts'), tr('A life, year by year. Tap a place to see it on the map.')],
  ['family', tr('Family'), tr('Marriages, children, brothers and sisters. Tap a name to open that profile.')],
  ['sources', tr('Sources'), tr('The records and documents behind each piece of information.')],
  ['views', tr('See in'), tr('The same person in another view of the tree.')],
  ['write', tr('The envelope'), tr('Write to {0}: a memory, a photo, a correction.', admin)],
  ['close', tr('The cross'), tr('Close the profile and go back to the tree.')],
];
// The most telling one: a story, an occupation, a known death, a photo; always someone whose parents are in the example
function pickProfile(F) {
  const note = p => 4 * !!p.stories?.length + 3 * !!p.occupation + 2 * !!p.death?.date + 2 * !!p.photos?.length + !!p.birth?.record;
  return F.couples.filter(c => c.to).map(c => F.folk.find(g => g.id === c.to).p).sort((a, b) => note(b) - note(a))[0];
}
export async function showProfile(pan, D, F, { pace, esc, ic, I, cap, year, color, fam }) {
  const SECTIONS = parts(recipient(D)), p = pickProfile(F), who = id => F.folk.find(g => g.id === id)?.p, c = color(fam(p)), name = x => `${x.firstName || ''} ${cap(x.surname || '')}`.trim();
  const parents = F.couples.find(x => x.to === p.id).from.map(who), u = F.couples.find(x => x.from.includes(p.id)), nearest = [...u.from.filter(x => x !== p.id), ...(u.to ? [u.to] : [])].map(who);
  const m = await findMe(D); if (!pan.classList.contains('profile')) return;   // another tab was chosen in the meantime
  const me = D.people.some(x => x.id === m?.id) ? m : null, link = createKinship(D).link(me?.id || D.meta.root, p.id, { you: !!me?.you })?.phrase || tr('{0} line', cap(fam(p)));
  const place = e => D.places[e?.place]?.name || '', bornAt = p.birth?.date ? p.birth : p.baptism, photo = photosOf(p)[0];
  const occupationOf = (p.occupation || '').split(/[;,(]/)[0].trim();
  const G = x => `<i class="g ${x.sex === 'F' ? 'f' : ''}" style="--c:${color(fam(x))}"></i>`, strokes = '<span class="tr"></span><span class="tr"></span><span class="tr short"></span>';
  const rep = (t, e) => `<span><small>${t}</small><b>${esc(year(e)) || tr('unknown#f')}</b>${place(e) ? `<em>${esc(place(e))}</em>` : ''}</span>`;
  const facts = [[tr('Birth'), bornAt], [tr('Marriage'), u.u.marriage], [tr('Death'), p.death]].filter(([, e]) => year(e));
  const PAN = {
    story: `<strong>${esc(p.stories?.[0]?.title || tr('Research notes'))}</strong>${strokes}`,
    facts: facts.map(([t, e]) => `<span class="ft"><small>${esc(year(e))}</small><span><b>${t}</b>${place(e) ? ` ·\u00a0 <u>${esc(place(e))}</u>` : ''}</span></span>`).join(''),
    family: nearest.map(x => `<span class="pu">${G(x)}${esc(name(x))}</span>`).join(''),
    sources: facts.slice(0, 2).map(([t]) => `<span class="so"><b>${t}</b><span class="tr"></span><u>${tr('view')}</u></span>`).join(''),
  };
  const T = Object.fromEntries(SECTIONS.map(([k, t]) => [k, t])), z = (k, html, cls = '') => `<button type="button" class="z-${k} ${cls}" data-z="${k}" aria-label="${T[k]}">${html}</button>`;
  pan.innerHTML = `<div class="parts">${SECTIONS.map(([k, t, d], n) => `<button type="button" data-z="${k}"><i class="num">${n + 1}</i><span><b>${t}</b><small>${esc(d)}</small></span>${ic('<path d="M9 5l7 7-7 7"/>', 18)}</button>`).join('')}</div>
    <div class="model" style="--k:${c}">
      ${z('link', `${G(p)}<span>${esc(link)}</span>`)}${z('close', ic(I.crossIcon, 16))}
      ${z('name', `${photo ? `<img src="${esc(photo.file)}" alt="">` : ''}<span><strong>${esc(name(p))}</strong><small>${tr('{0} of {1}', p.sex === 'F' ? tr('Daughter') : p.sex === 'M' ? tr('Son') : tr('Child'), parents.map(x => `<u>${esc(name(x))}</u>`).join(` ${tr('and')} `))}</small></span>`)}
      ${z('life', `${rep(tr('Birth'), bornAt)}${rep(tr('Death#short'), p.death)}${occupationOf ? `<span class="me"><small>${tr('Occupation')}</small><b>${esc(occupationOf[0].toUpperCase() + occupationOf.slice(1))}</b></span>` : ''}`)}
      <div class="tabsBar">${TABS.map(k => z(k, T[k])).join('')}</div>
      <div class="pans" aria-hidden="true">${TABS.map(k => `<div data-p="${k}">${PAN[k]}</div>`).join('')}</div>
      <div class="pie">${z('views', `<span>${ic(I.couples, 16)}${tr('Couples')}</span><span>${ic(I.map, 16)}${tr('Map')}</span>`)}${z('write', ic(I.envelope, 18))}</div>
    </div>
    <div class="caption"><h2><i class="num"></i><span></span></h2><p></p><button type="button" class="go nextPart" data-next-part>${tr('Next')}</button><a class="go" href="tree#chart/person/${encodeURIComponent(p.id)}">${tr('Open this profile')}</a></div>`;
  let i = 0, timer = 0; const model = pan.querySelector('.model'), follow = () => pan.querySelector('.model .here')?.scrollIntoView({ block: 'nearest' });
  // On the first gesture the sequence stops; the explanations are then read by screen readers
  const stopAll = () => { clearInterval(timer); pan.querySelector('.caption p').setAttribute('aria-live', 'polite'); };
  const reveal = n => { i = n; const [k, t, d] = SECTIONS[i], o = TABS.includes(k) ? k : null;
    for (const b of pan.querySelectorAll('[data-z]')) { const on = b.dataset.z === k; b.setAttribute('aria-pressed', on); b.classList.toggle('here', on && !!b.closest('.model')); }
    // The tab stays open when moving to another part, as in the tree
    const open = o || pan.dataset.tabsBar || 'story'; pan.dataset.tabsBar = open;
    for (const b of pan.querySelectorAll('.tabsBar button')) b.classList.toggle('on', b.dataset.z === open);
    for (const x of pan.querySelectorAll('[data-p]')) x.classList.toggle('on', x.dataset.p === open);
    pan.querySelector('.caption .num').textContent = i + 1; pan.querySelector('.caption h2 span').textContent = t; pan.querySelector('.caption p').textContent = d;
    pan.querySelector('.caption').classList.toggle('end', i === SECTIONS.length - 1); };
  delete pan.dataset.tabsBar;
  pan.onclick = e => { const b = e.target.closest('[data-z],[data-next-part]'); if (!b) return; stopAll();
    if (b.dataset.z) return reveal(SECTIONS.findIndex(x => x[0] === b.dataset.z));
    reveal(Math.min(SECTIONS.length - 1, i + 1)); follow(); };
  reveal(0);
  if (pace) timer = setInterval(() => { if (!model.isConnected) return clearInterval(timer); if (i === SECTIONS.length - 1) pan.dataset.tabsBar = 'story'; reveal((i + 1) % SECTIONS.length); follow(); }, pace); else stopAll();
}
