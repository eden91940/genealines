// Which texts of the data file are translated, and how. Module without dependencies, shared by the site and tools/translations.mjs.
// The data file stays in the language it was written in (meta.language, English by default) and stays the only source of facts;
// trees/<tree>/translations/<language>.json gives { "original text": "translation" }.
// A missing text (new, or changed since) is shown as written: nothing is ever shown from an outdated translation.
const FIELDS = new Set(['note', 'notes', 'occupation', 'cause', 'source', 'title', 'text', 'caption', 'description', 'subtitle', 'age', 'detail', 'region',
  'witnesses', 'godfather', 'godmother', 'informant', 'officiant']);
const PEOPLE_LIST = new Set(['witnesses', 'godfather', 'godmother', 'informant', 'officiant']);
// A name alone ("Johann Baumann") or the id of a person is not translated
const NAME_ONLY = /^\p{Lu}[\p{L}.'’-]*( (de|von|du|la|le|\p{Lu}[\p{L}.'’-]*))+$/u, ID = /^[a-z0-9-]+-[a-z0-9-]+$/;

// Replaces in D (in place) each text to translate with f(text)
export function walk(D, f) {
  const one = (v, field) => typeof v !== 'string' || !v.trim() || (PEOPLE_LIST.has(field) && (ID.test(v) || NAME_ONLY.test(v))) ? v : f(v);
  (function see(o, inMeta) {
    for (const k of Object.keys(o)) {
      const v = o[k]; if (v == null) continue;
      if (k === 'details') { o[k] = Object.fromEntries(Object.entries(v).map(([c, x]) => [one(c), Array.isArray(x) ? x.map(y => one(y)) : one(x)])); continue; }
      if (FIELDS.has(k) && !(inMeta && k === 'title')) {   // meta.title: family names
        if (typeof v === 'string') { o[k] = one(v, k); continue; }
        if (Array.isArray(v) && v.every(x => typeof x === 'string')) { o[k] = v.map(x => one(x, k)); continue; }
      }
      if (typeof v === 'object') see(v, o === D && k === 'meta');
    }
  })(D, false);
  return D;
}

// Regular wordings, translated without a dictionary: "78 years", "Auguste Raymond, 50 years"
const years = (n, l) => new Intl.NumberFormat(l, { style: 'unit', unit: 'year', unitDisplay: 'long', useGrouping: false }).format(n);
export function regular(text, language) {
  const m = text.match(/^(?:(.+), )?(~?)(\d+) (?:years?|ans?|ann[oi]|Jahre?)$/); if (!m || (m[1] && !NAME_ONLY.test(m[1]))) return null;
  return (m[1] ? m[1] + ', ' : '') + m[2] + years(m[3], language);
}
export const sourceLanguage = D => D.meta?.language || 'en';
export function translateData(D, dict, language) {
  if (language === sourceLanguage(D)) return D;
  // The words of the record stay at hand: the occupations are counted from them (js/trades.js)
  for (const p of D.people || []) if (p.occupation) p.occupationSource = p.occupation;
  walk(D, x => dict[x] ?? regular(x, language) ?? x);
  // An occupation can have two translations, "Tejedor|Tejedora": a man, a woman (as in js/trades-list.js)
  for (const p of D.people || []) if (dict[p.occupationSource]?.includes('|')) { const [him, her] = p.occupation.split('|'); p.occupation = p.sex === 'F' ? her : him; }
  return D;
}
