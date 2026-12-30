// The trees on this site. To add one: an entry here, and public/arbres/<tree>/famille-<tree>.json (see DATA.md).
// The key is the address (/valmont-keller/): lower case letters, digits, hyphens. Never change it, shared links use it.
//   titre        same as meta.titre in the JSON file          famille   short name, for the entry and admin pages
//   noms         main families and their colours              lieux     places: one text, or one per language
//   decor        landscape: alpes, mer, collines, sardaigne or ville (public/js/paysages.js)
//   indexe       true: search engines may list this tree's entry page
//   public       true: the tree opens to everyone, without an invitation. Only for invented trees, or trees without any living person.
// All of this, except a closed tree's data, can be seen without an invitation: no first names here.
export const ARBRES = {
  'valmont-keller': {
    titre: 'Valmont, Aubrac, Keller, Delorme', famille: 'Valmont Aubrac', indexe: false, public: true,
    description: 'Example family tree, entirely invented.',
    noms: [['Valmont', '#8c2f39'], ['Aubrac', '#3f7d4e'], ['Keller', '#2f5d8c'], ['Delorme', '#b07d2b']],
    lieux: { fr: 'Alsace, Bavière, Lyon', en: 'Alsace, Bavaria, Lyon', it: 'Alsazia, Baviera, Lione', de: 'Elsass, Bayern, Lyon' }, decor: 'alpes',
  },
  'santoro-bellini': {
    titre: 'Santoro, Bellini, Marchetti, Fontana', famille: 'Santoro Bellini', indexe: false, public: true,
    description: 'Example family tree, entirely invented.',
    noms: [['Santoro', '#3f7d4e'], ['Bellini', '#b07d2b'], ['Marchetti', '#2f5d8c'], ['Fontana', '#8c2f39']],
    lieux: { fr: 'Ligurie, Corse, Nice', en: 'Liguria, Corsica, Nice', it: 'Liguria, Corsica, Nizza', de: 'Ligurien, Korsika, Nizza' }, decor: 'mer',
  },
  'riou-tanguy': {
    titre: 'Riou, Tanguy, Kermarec, Lanval', famille: 'Riou Tanguy', indexe: false, public: true,
    description: 'Example family tree, entirely invented.',
    noms: [['Riou', '#2f5d8c'], ['Tanguy', '#8c2f39'], ['Kermarec', '#b07d2b'], ['Lanval', '#3f7d4e']],
    lieux: { fr: 'Bretagne', en: 'Brittany', it: 'Bretagna', de: 'Bretagne' }, decor: 'collines',
  },
  'hayes-lindgren': {
    titre: 'Hayes, Lindgren, Brennan, Booker', famille: 'Hayes Lindgren', indexe: false, public: true,
    description: 'Example family tree, entirely invented.',
    noms: [['Hayes', '#8c2f39'], ['Lindgren', '#2f5d8c'], ['Brennan', '#3f7d4e'], ['Booker', '#b07d2b']],
    lieux: { fr: 'Mississippi, Minnesota, Chicago', en: 'Mississippi, Minnesota, Chicago', it: 'Mississippi, Minnesota, Chicago', de: 'Mississippi, Minnesota, Chicago' }, decor: 'ville',
  },
};
// The admin's first name, shown to guests once their code is accepted
export const ADMIN = 'Camille';
// Tree used by addresses without one (/arbre.html), and by the tools by default
export const PREMIER = 'valmont-keller';
// Renamed trees (old name: new name): an invitation saved under the old name opens the new one
export const RENOMMES = {};
