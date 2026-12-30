// Choix de l'arbre (choose.html), à la racine du site. Langue et textes : js/langues.js ; cette page est hors de tout arbre.
import { LANGUES, garderChoix, langueVoulue, lieuxDe, textesEntree } from './langues.js';
import { decor } from './paysages.js';

const $ = s => document.querySelector(s), nav = $('nav'), choix = $('select');
let langue = langueVoulue(new URLSearchParams(location.search).get('lang')), TEXTES = await textesEntree(langue), panne = false; const lieux = [];
choix.append(...Object.entries(LANGUES).map(([l, { nom }]) => new Option(nom, l)));
const trad = t => (TEXTES[t] ?? t).replace(/ \?/g, '\u00a0?');
function parler() {
  document.documentElement.lang = choix.value = langue; document.title = $('.barre span').textContent = trad('Arbres de famille'); $('h1').textContent = trad('Quel arbre veux-tu voir ?');
  nav.setAttribute('aria-label', trad('Arbres')); choix.setAttribute('aria-label', trad('Langue'));
  for (const [e, a] of lieux) e.textContent = lieuxDe(a, langue);
  $('[role=status]').textContent = panne ? trad('Pas de réponse du site. Recharge la page.') : '';
}
choix.addEventListener('change', async () => { const l = choix.value, t = await textesEntree(l); if (choix.value !== l) return; langue = l; TEXTES = t; garderChoix(l); parler(); });
parler();
function porte(a) {
  const l = document.createElement('a'), s = document.createElement('span'), n = document.createElement('b'), p = document.createElement('small'), noms = a.titre.split(', '), m = Math.ceil(noms.length / 2);
  l.href = `/${a.id}/`; l.style.background = decor(a)[0]; lieux.push([p, a]);
  n.append(noms.slice(0, m).join(', ') + ', ', document.createElement('br'), noms.slice(m).join(', ')); s.append(n, p); l.append(s);
  l.insertAdjacentHTML('beforeend', '<i><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg></i>' + decor(a)[1]);
  return l;
}
try {
  const r = await fetch('/acces/arbres'); if (!r.ok) throw r;
  const { arbres, premier } = await r.json(), h = location.hash;
  // Lien partagé avant qu'il y ait plusieurs arbres : /#chart/person/…
  if (/^#(chart|couples|map|plan|carte|\/noel|\/veillee|\/diaporama)(\/|$)/.test(h) && arbres.some(a => a.id === premier)) location.replace(`/${premier}/${h}`);
  else nav.append(...arbres.map(porte));
} catch { panne = true; }
parler();
