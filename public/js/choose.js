// Choice of the tree (choose.html), at the root of the site. Language and texts: js/languages.js; this page is outside any tree.
import { LANGUAGES, saveChoice, wantedLanguage, placesOf, entryTexts } from './languages.js';
import { scenery } from './landscapes.js';

const $ = s => document.querySelector(s), nav = $('nav'), choice = $('select');
let language = wantedLanguage(new URLSearchParams(location.search).get('lang')), TEXTS = await entryTexts(language), failure = false, showcase = false; const places = [];
choice.append(...Object.entries(LANGUAGES).map(([l, { name }]) => new Option(name, l)));
const tr = t => (TEXTS[t] ?? t).replace(/ \?/g, '\u00a0?');
function speak() {
  document.documentElement.lang = choice.value = language; $('.toolbar span').textContent = tr('Family trees'); document.title = showcase ? 'Genealines' : tr('Family trees'); $('h1').textContent = tr('Which tree would you like to see?');
  nav.setAttribute('aria-label', tr('Trees')); choice.setAttribute('aria-label', tr('Language'));
  $('section p').textContent = tr('Genealines is an open-source base for your own family tree website. The families below are invented: look around, then build yours.'); $('section a').textContent = tr('Get it on GitHub');
  for (const [e, a] of places) e.textContent = placesOf(a, language);
  $('[role=status]').textContent = failure ? tr('No response from the site. Reload the page.') : '';
}
choice.addEventListener('change', async () => { const l = choice.value, t = await entryTexts(l); if (choice.value !== l) return; language = l; TEXTS = t; saveChoice(l); speak(); });
speak();
function door(a) {
  const l = document.createElement('a'), s = document.createElement('span'), n = document.createElement('b'), p = document.createElement('small'), names = a.title.split(', '), m = Math.ceil(names.length / 2);
  l.href = `/${a.id}/`; l.style.background = scenery(a)[0]; places.push([p, a]);
  n.append(names.slice(0, m).join(', ') + ', ', document.createElement('br'), names.slice(m).join(', ')); s.append(n, p); l.append(s);
  l.insertAdjacentHTML('beforeend', '<i><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg></i>' + scenery(a)[1]);
  return l;
}
try {
  const r = await fetch('/access/trees'); if (!r.ok) throw r;
  const { trees, first, ...more } = await r.json(), h = location.hash; showcase = !!more.showcase; $('section').hidden = !showcase;
  // Link shared before there were several trees: /#chart/person/…
  if (/^#(chart|couples|map|plan|carte|\/noel|\/veillee|\/diaporama)(\/|$)/.test(h) && trees.some(a => a.id === first)) location.replace(`/${first}/${h}`);
  else nav.append(...trees.map(door));
} catch { failure = true; }
speak();
