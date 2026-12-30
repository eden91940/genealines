// Quels textes de famille.json se traduisent, et comment. Module sans dépendance, partagé par le site et outils/traductions.mjs.
// famille.json reste en français et reste la seule source des faits ; arbres/<arbre>/traductions/<langue>.json donne { "texte français": "traduction" }.
// Un texte absent (nouveau, ou modifié depuis) reste en français : rien n'est jamais affiché d'après une traduction périmée.
const CHAMPS = new Set(['note', 'notes', 'profession', 'cause', 'source', 'titre', 'texte', 'legende', 'description', 'sousTitre', 'age', 'detail', 'region',
  'temoins', 'parrain', 'marraine', 'declarant', 'officiant']);
const GENS = new Set(['temoins', 'parrain', 'marraine', 'declarant', 'officiant']);
// Un nom seul (« Johann Baumann ») ou l'identifiant d'une personne ne se traduisent pas
const NOM_SEUL = /^\p{Lu}[\p{L}.'’-]*( (de|von|du|la|le|\p{Lu}[\p{L}.'’-]*))+$/u, ID = /^[a-z0-9-]+-[a-z0-9-]+$/;

// Remplace dans D (sur place) chaque texte à traduire par f(texte)
export function parcourir(D, f) {
  const un = (v, champ) => typeof v !== 'string' || !v.trim() || (GENS.has(champ) && (ID.test(v) || NOM_SEUL.test(v))) ? v : f(v);
  (function voir(o, dansMeta) {
    for (const k of Object.keys(o)) {
      const v = o[k]; if (v == null) continue;
      if (k === 'details') { o[k] = Object.fromEntries(Object.entries(v).map(([c, x]) => [un(c), Array.isArray(x) ? x.map(y => un(y)) : un(x)])); continue; }
      if (CHAMPS.has(k) && !(dansMeta && k === 'titre')) {   // meta.titre : des noms de famille
        if (typeof v === 'string') { o[k] = un(v, k); continue; }
        if (Array.isArray(v) && v.every(x => typeof x === 'string')) { o[k] = v.map(x => un(x, k)); continue; }
      }
      if (typeof v === 'object') voir(v, o === D && k === 'meta');
    }
  })(D, false);
  return D;
}

// Formules régulières, traduites sans dictionnaire : « 78 ans », « Auguste Raymond, 50 ans »
const ans = (n, l) => new Intl.NumberFormat(l, { style: 'unit', unit: 'year', unitDisplay: 'long', useGrouping: false }).format(n);
export function regulier(texte, langue) {
  const m = texte.match(/^(?:(.+), )?(~?)(\d+) ans?$/); if (!m || langue === 'fr' || (m[1] && !NOM_SEUL.test(m[1]))) return null;
  return (m[1] ? m[1] + ', ' : '') + m[2] + ans(m[3], langue);
}
export const traduireDonnees = (D, dico, langue) => langue === 'fr' ? D : parcourir(D, x => dico[x] ?? regulier(x, langue) ?? x);
