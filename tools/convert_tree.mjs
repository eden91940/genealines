// Converts the trees of Genealines 1.x (field names in French) to the format of version 2 (DATA.md).
//   node tools/convert_tree.mjs                      every tree of public/arbres → public/trees, with photos and translations
//   node tools/convert_tree.mjs <file> <new file>    a single data file
//   --language fr     language the texts were written in (French by default); recorded in meta.language
// Texts, ids, dates and photos are not changed. Each file written is converted back and compared with the original: any difference stops everything.
// The old folder is left in place: check the result, then remove it yourself.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';

// Old name → new name. In a person, "nom" is the surname; elsewhere (a place), a name.
const KEYS = {
  personnes: 'people', lieux: 'places', unions: 'unions', meta: 'meta',
  titre: 'title', sousTitre: 'subtitle', racine: 'root', masquerVivants: 'hideLiving', contactNom: 'contactName', familles: 'families', couleur: 'color',
  discrete: 'subtle', onclesTantes: 'unclesAunts', conjoints: 'partners', petitsEnfants: 'grandchildren', autresArbres: 'otherTrees', fictif: 'fictional', pays: 'country',
  prenom: 'firstName', autresPrenoms: 'middleNames', nomUsage: 'marriedName', surnom: 'nickname', sexe: 'sex', famille: 'family', vivant: 'living', accordPhotos: 'photoConsent',
  heritier: 'heir', maison: 'house', autreArbre: 'otherTree', profession: 'occupation', naissance: 'birth', bapteme: 'baptism', deces: 'death', inhumation: 'burial',
  evenements: 'events', anecdotes: 'stories', texte: 'text', fichier: 'file', legende: 'caption', lieu: 'place', acte: 'record', cote: 'reference', vue: 'image',
  temoins: 'witnesses', parrain: 'godfather', marraine: 'godmother', declarant: 'informant', notaire: 'notary', mariage: 'marriage', contrat: 'contract', nonMaries: 'unmarried', enfants: 'children',
  complet: 'complete', urlPartage: 'shareUrl',
};
const SAME = new Set(['id', 'contact', 'detail', 'region', 'lat', 'lon', 'description', 'date', 'note', 'notes', 'source', 'sources', 'url', 'page', 'type', 'photos', 'details',
  'age', 'cause', 'officiant', 'divorce', 'separation', 'transcription', 'language']);
const TYPES = { recensement: 'census', profession: 'occupation', militaire: 'military', autre: 'other', residence: 'residence', emigration: 'emigration', naturalisation: 'naturalisation' };
const flip = o => Object.fromEntries(Object.entries(o).map(([a, b]) => [b, a]));
// Objects whose keys are ids or free labels, not field names
const FREE = new Set(['lieux', 'places', 'familles', 'families', 'autresArbres', 'otherTrees', 'details']);

function walk(o, keys, types, photo, person, unknown, inside = '') {
  if (Array.isArray(o)) return o.map(x => walk(x, keys, types, photo, person, unknown, inside));
  if (!o || typeof o !== 'object') return o;
  const isPerson = inside === 'personnes' || inside === 'people';
  return Object.fromEntries(Object.entries(o).map(([k, v]) => {
    if (FREE.has(inside)) return [k, inside === 'details' ? v : walk(v, keys, types, photo, person, unknown)];
    let n = isPerson && k === person[0] ? person[1] : !isPerson && k === person[2] ? person[3] : keys[k];
    if (!n) { n = k; if (!SAME.has(k)) unknown.add(k); }
    if (k === 'type' && typeof v === 'string') return [n, types[v] ?? v];
    if ((k === 'fichier' || k === 'file') && typeof v === 'string') return [n, v.replace(...photo)];
    return [n, walk(v, keys, types, photo, person, unknown, k)];
  }));
}
export const convert = (D, unknown = new Set()) => walk(D, KEYS, TYPES, [/^img\/personnes\//, 'img/people/'], ['nom', 'surname', 'nom', 'name'], unknown);
export const convertBack = D => walk(D, flip(KEYS), flip(TYPES), [/^img\/people\//, 'img/personnes/'], ['surname', 'nom', 'name', 'nom'], new Set());

export function convertFile(from, to, language = 'fr') {
  const raw = readFileSync(from, 'utf8'), D = JSON.parse(raw), unknown = new Set(), N = convert(D, unknown);
  if (!isDeepStrictEqual(convertBack(N), D)) throw new Error(`${from}: the conversion would lose information, nothing written.`);
  N.meta = { ...N.meta, language };
  const text = JSON.stringify(N, null, raw.match(/\n( +)"/)?.[1].length ?? 2) + '\n';
  mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, raw.includes('\r\n') ? text.replace(/\n/g, '\r\n') : text);
  return { people: N.people?.length || 0, unions: N.unions?.length || 0, places: Object.keys(N.places || {}).length, unknown: [...unknown] };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), i = args.indexOf('--language'), language = i < 0 ? 'fr' : args.splice(i, 2)[1];
  const say = (name, r) => console.log(`${name}: ${r.people} people, ${r.unions} unions, ${r.places} places, nothing lost.${r.unknown.length ? ` Unknown fields kept as they are: ${r.unknown.join(', ')}.` : ''}`);
  if (args.length === 2) say(args[1], convertFile(...args, language));
  else {
    const old = fileURLToPath(new URL('../public/arbres/', import.meta.url)), trees = fileURLToPath(new URL('../public/trees/', import.meta.url));
    if (!existsSync(old)) { console.log('No public/arbres folder: nothing to convert.'); process.exit(); }
    for (const a of readdirSync(old, { withFileTypes: true }).filter(x => x.isDirectory()).map(x => x.name)) {
      if (existsSync(`${trees}${a}/family-${a}.json`)) { console.log(`${a}: already in public/trees, left as it is.`); continue; }
      const r = convertFile(`${old}${a}/famille-${a}.json`, `${trees}${a}/family-${a}.json`, language);
      if (existsSync(`${old}${a}/traductions`)) cpSync(`${old}${a}/traductions`, `${trees}${a}/translations`, { recursive: true });
      if (existsSync(`${old}${a}/img/personnes`)) cpSync(`${old}${a}/img/personnes`, `${trees}${a}/img/people`, { recursive: true });
      say(a, r);
    }
    console.log('Check the trees (python tools/check.py …), then remove public/arbres yourself.');
  }
}
