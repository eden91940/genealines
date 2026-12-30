// Ce que le site dit de la fiabilité d'un fait. Partagé par le site, la Veillée et outils/tester_certitude.mjs.
//
// Deux signalements, tirés des notes (DATA.md) :
//   'doute'  vrai doute (« à vérifier », « à relire », « non prouvé ») : « ? » sur les plans, encadré dans la fiche ;
//   'arbre'  fait repris d'un arbre en ligne, acte non lu : dit dans la fiche, sans « ? » sur les plans.
// Une filiation « non prouvée » reste un doute même si la phrase cite un arbre.

import { trad } from './langue.js';
import { masque } from './vivants.js';

// Les mêmes formules, mot pour mot, dans les traductions (data/traductions) ; une note non traduite reste en français.
const FORMULES = [
  /à vérifier|à relire|selon l'arbre|d'après l'arbre|non prouvé/, /to be checked|to be reread|according to the tree|not proven/,
  /da verificare|da rileggere|secondo l'albero|non provat[oaie]/, /zu überprüfen|neu zu lesen|laut dem Stammbaum|nicht bewiesen/];
const SIGNAL = new RegExp(FORMULES.map(r => r.source).join('|'), 'i');
const ARBRE = /\b(arbres?|(family )?trees?|alber[oi]|(\p{L}+-)?Stammb(aum|äume)\p{L}*)\b/iu, PREUVE = /non prouvé|not proven|non provat[oaie]|nicht bewiesen/i;
// Pas une fin de phrase : « no. 14 », « Nr. 14 », « 18. Jahrhundert », « 13. November »
const phrases = t => String(t).split(/(?<=[\p{Ll}0-9)»”“]\.)(?<!(?:^|[\s(])(?:nos?|nn?|Nrn?|pp?|ca?|bzw|geb|gest|verst|ecc|sig)\.)(?<!(?:^|[\s(])\d{1,2}\.(?=\s+(?:Jahrhundert|Jan|Feb|März|Apr|Mai|Jun|Jul|Aug|Sep|Okt|Nov|Dez)))\s+/u);

// Texte d'une note → { niveau, texte } (la phrase concernée), ou null. Un doute passe avant un emprunt à un arbre.
export function lireNote(t) {
  if (!t) return null;
  const xs = phrases(t).filter(x => SIGNAL.test(x)).map(x => ({ niveau: ARBRE.test(x) && !PREUVE.test(x) ? 'arbre' : 'doute', texte: x.trim() }));
  // « … d'après l'arbre X. À vérifier. » : la phrase seule « À vérifier. » porte sur la précédente
  const utiles = xs.filter((x, i) => !(i > 0 && /^(à vérifier|to be checked|da verificare|zu überprüfen)\s*\.?$/i.test(x.texte)));
  return utiles.find(x => x.niveau === 'doute') || utiles[0] || null;
}

const QUOI = { naissance: trad('Naissance'), bapteme: trad('Baptême'), deces: trad('Décès'), inhumation: trad('Inhumation') };
// Points signalés d'une personne : [{ niveau, quoi, texte }]. Rien pour une personne masquée (js/vivants.js).
export function signalements(p) {
  if (!p || masque(p)) return [];
  const out = [], voir = (quoi, t) => { const n = lireNote(t); if (n) out.push({ ...n, quoi }); };
  voir('', p.notes); for (const k in QUOI) voir(QUOI[k], p[k]?.note);
  for (const e of p.evenements || []) voir('', e.note);
  return out;
}
export const douteux = p => signalements(p).some(x => x.niveau === 'doute');

// Vie en une ligne. Sans date de mort : « née en 1830 », « né v. 1850 », « né ≈1792 » plutôt que « 1830 – ? ».
// `nais` et `deces` : années déjà mises en forme (« 1830 », « v. 1850 », « ≈1792 », « av. 1877 ») ; `lieu` : nom du lieu de naissance ;
// `an` : habillage des années (balise HTML du site), rien par défaut.
export function vie(p, nais, deces, lieu = '', an = x => x) {
  const acc = (m, f, x) => p.sexe === 'F' ? f : p.sexe === 'M' ? m : x, en = a => `${/^\d/.test(a) ? `${trad('en')} ` : ''}${an(a)}`;
  const ne = acc(trad('né'), trad('née'), trad('né·e')), a = lieu ? ` ${trad('à {0}', lieu)}` : '';
  if (nais && deces) return an(`${nais} – ${deces}`) + (a && `, ${ne}${a}`);
  if (nais) return `${ne} ${en(nais)}${a}`;
  return [deces && `${acc(trad('mort'), trad('morte'), trad('mort·e'))} ${en(deces)}`, a && ne + a].filter(Boolean).join(', ');
}
