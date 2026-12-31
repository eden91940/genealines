// What the site says about how reliable a fact is. Shared by the site, the slideshow and tools/test_certainty.mjs.
//
// Two flags, taken from the notes (DATA.md):
//   'doubt'  real doubt ("to be checked", "to be reread", "not proven"): "?" on the charts, framed in the profile;
//   'tree'   fact taken from an online tree, record not read: said in the profile, without a "?" on the charts.
// A "not proven" filiation stays a doubt even if the sentence cites a tree.

import { tr } from './language.js';
import { isHidden } from './living.js';

// The same phrases, word for word, in every language: a tree may be written in any of them, and its translations use them too.
const GREETINGS = [
  /à vérifier|à relire|selon l'arbre|d'après l'arbre|non prouvé/, /to be checked|to be reread|according to the tree|not proven/,
  /da verificare|da rileggere|secondo l'albero|non provat[oaie]/, /zu überprüfen|neu zu lesen|laut dem Stammbaum|nicht bewiesen/,
  /por comprobar|por releer|según el árbol|no probad[oa]s?/];
const SIGNAL = new RegExp(GREETINGS.map(r => r.source).join('|'), 'i');
const TREE = /(?<!\p{L})(arbres?|(family )?trees?|alber[oi]|árbol(es)?|(\p{L}+-)?Stammb(aum|äume)\p{L}*)\b/iu, PROOF = /non prouvé|not proven|non provat[oaie]|nicht bewiesen|no probad[oa]/i;
// Not the end of a sentence: "no. 14", "Nr. 14", "núm. 14", "18. Jahrhundert", "13. November"
const phrases = t => String(t).split(/(?<=[\p{Ll}0-9)»”“]\.)(?<!(?:^|[\s(])(?:nos?|nn?|Nrn?|pp?|ca?|bzw|geb|gest|verst|ecc|sig|núm|págs?|fol)\.)(?<!(?:^|[\s(])\d{1,2}\.(?=\s+(?:Jahrhundert|Jan|Feb|März|Apr|Mai|Jun|Jul|Aug|Sep|Okt|Nov|Dez)))\s+/u);

// Text of a note → { level, text } (the sentence concerned), or null. A doubt comes before a loan from a tree.
export function readNote(t) {
  if (!t) return null;
  const xs = phrases(t).filter(x => SIGNAL.test(x)).map(x => ({ level: TREE.test(x) && !PROOF.test(x) ? 'tree' : 'doubt', text: x.trim() }));
  // "… according to the tree of X. To be checked.": the lone sentence "To be checked." is about the one before
  const usefulOnes = xs.filter((x, i) => !(i > 0 && /^(à vérifier|to be checked|da verificare|zu überprüfen|por comprobar)\s*\.?$/i.test(x.text)));
  return usefulOnes.find(x => x.level === 'doubt') || usefulOnes[0] || null;
}

const WHAT = { birth: tr('Birth'), baptism: tr('Baptism'), death: tr('Death'), burial: tr('Burial') };
// Points flagged about a person: [{ level, what, text }]. Nothing for a hidden person (js/living.js).
export function flagged(p) {
  if (!p || isHidden(p)) return [];
  const out = [], see = (what, t) => { const n = readNote(t); if (n) out.push({ ...n, what }); };
  see('', p.notes); for (const k in WHAT) see(WHAT[k], p[k]?.note);
  for (const e of p.events || []) see('', e.note);
  return out;
}
export const doubtful = p => flagged(p).some(x => x.level === 'doubt');

// Life in one line. Without a date of death: "born in 1830", "born c. 1850", "born ≈1792" rather than "1830 – ?".
// `bornAt` and `death`: years already formatted ("1830", "c. 1850", "≈1792", "bef. 1877"); `place`: name of the place of birth;
// `an`: dressing of the years (HTML tag of the site), none by default.
export function life(p, bornAt, death, place = '', yr = x => x) {
  const acc = (m, f, x) => p.sex === 'F' ? f : p.sex === 'M' ? m : x, en = a => `${/^\d/.test(a) ? `${tr('in')} ` : ''}${yr(a)}`;
  const birthOf = acc(tr('born#m'), tr('born#f'), tr('born#x')), a = place ? ` ${tr('in {0}#place', place)}` : '';
  if (bornAt && death) return yr(`${bornAt} – ${death}`) + (a && `, ${birthOf}${a}`);
  if (bornAt) return `${birthOf} ${en(bornAt)}${a}`;
  return [death && `${acc(tr('died#m'), tr('died#f'), tr('died#x'))} ${en(death)}`, a && birthOf + a].filter(Boolean).join(', ');
}
