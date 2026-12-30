// Langue du site : français (d'origine), et celles de langues.js.
//   trad('Voir {0} sur la carte', nom)             texte de l'interface ; la clé est le texte français lui-même
//   tradN(n, '{0} enfant', '{0} enfants', n)       singulier ou pluriel
// Les traductions sont dans langues/<langue>.json (interface) et data/traductions/<langue>.json (famille.json de l'arbre affiché, voir traduire.js).
// Un texte sans traduction s'affiche en français. « #… » à la fin d'une clé précise le sens et ne s'affiche pas.
// Le choix vient de l'adresse (?lang=de), sinon de l'appareil (localStorage « arbre.langue »), sinon du navigateur ; en changer recharge la page.
// Hors du navigateur (tests node), la langue est le français.
import { connue, garderChoix, langueVoulue } from './langues.js';
import { traduireDonnees } from './traduire.js';

const CLE = 'arbre.langue';
export let langue = 'fr';
let UI = {}, DONNEES = {};
function definirLangue(l, ui = {}, donnees = {}) { langue = l; UI = ui; DONNEES = donnees; }

const remplir = (m, args) => m.replace(/\{(\d)\}/g, (_, i) => args[i] ?? '');
export const trad = (cle, ...args) => remplir(UI[cle] ?? cle.replace(/#[^#{}]*$/, ''), args);
export function tradN(n, un, des, ...args) {
  const m = UI[`${un}|${des}`];
  if (m === undefined) return remplir(n > 1 ? des : un, args);
  const [u, d] = m.split('|'); return remplir(n === 1 ? u : d ?? u, args);
}
// Phrase au milieu d'une autre : minuscule au premier mot, sauf un nom commun allemand (« Großvater », mais « dein Großvater »)
export const min1 = s => !s || (langue === 'de' && !/^(Dein|Der|Die|Das|Ein)(e|es|er|em|en)?\s/.test(s)) ? s : s.charAt(0).toLowerCase() + s.slice(1);
export const jourMois = (j, mois) => langue === 'de' ? `${j}. ${mois}` : `${j} ${mois}`;
export const traduireFamille = D => traduireDonnees(D, DONNEES, langue);

// Textes écrits dans la page HTML : nœuds de texte et attributs lisibles
const LISIBLES = ['title', 'aria-label', 'placeholder', 'alt'];
function traduirePage(racine = document.documentElement) {
  if (langue === 'fr') return;
  const un = s => { const c = s.trim(); return c && UI[c] !== undefined ? s.replace(c, () => UI[c]) : s; };
  const noeuds = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT); let n;
  while ((n = noeuds.nextNode())) if (!/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) { const v = un(n.data); if (v !== n.data) n.data = v; }
  for (const a of LISIBLES) for (const e of racine.querySelectorAll(`[${a}]`)) e.setAttribute(a, un(e.getAttribute(a)));
}

function langueDeLAdresse() {
  const url = new URL(location.href), demandee = url.searchParams.get('lang');
  if (demandee !== null) { url.searchParams.delete('lang'); history.replaceState(history.state, '', url); }
  if (connue(demandee)) garderChoix(demandee);
  return langueVoulue(demandee);
}
export function changerLangue(l) {
  if (l === langue) return;
  if (garderChoix(l)) return location.reload();
  const url = new URL(location.href); url.searchParams.set('lang', l); location.replace(url);
}

if (globalThis.document && globalThis.location) {
  const l = langueDeLAdresse();
  if (l !== 'fr') {
    const lire = f => fetch(f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`${f} : ${r.status}`); return r.json(); });
    // Sans ses traductions, le site reste lisible en français ; un arbre pas encore traduit garde l'interface dans la langue choisie ; la page de gestion est hors de tout arbre
    try { definirLangue(l, ...await Promise.all([lire(`langues/${l}.json`), /^\/[^/]+\//.test(location.pathname) ? lire(`data/traductions/${l}.json`).catch(() => ({})) : {}])); } catch (e) { console.error('Traductions indisponibles', e); }
  }
  document.documentElement.lang = langue; traduirePage();
  addEventListener('storage', e => { if (e.key === CLE && connue(e.newValue)) location.reload(); });
}
