// The trees on this site. To add one: an entry here, and public/trees/<tree>/family-<tree>.json (see DATA.md).
// The key is the address (/valmont-keller/): lower case letters, digits, hyphens. Never change it, shared links use it.
//   title        same as meta.title in the JSON file          family    short name, for the entry and admin pages
//   names        main families and their colours              places    one text, or one per language
//   scenery      landscape: alps, sea, hills, sardinia or city (public/js/landscapes.js)
//   indexed      true: search engines may list this tree's entry page
//   public       true: the tree opens to everyone, without an invitation. Only for invented trees, or trees without any living person.
// All of this, except a closed tree's data, can be seen without an invitation: no first names here.
export const TREES = {
  'valmont-keller': {
    title: 'Valmont, Aubrac, Keller, Delorme', family: 'Valmont Aubrac', indexed: false, public: true,
    description: 'Example family tree, entirely invented.',
    names: [['Valmont', '#8c2f39'], ['Aubrac', '#3f7d4e'], ['Keller', '#2f5d8c'], ['Delorme', '#b07d2b']],
    places: { fr: 'Alsace, Bavière, Lyon', en: 'Alsace, Bavaria, Lyon', it: 'Alsazia, Baviera, Lione', de: 'Elsass, Bayern, Lyon', es: 'Alsacia, Baviera, Lyon' }, scenery: 'alps',
  },
  'santoro-bellini': {
    title: 'Santoro, Bellini, Marchetti, Fontana', family: 'Santoro Bellini', indexed: false, public: true,
    description: 'Example family tree, entirely invented.',
    names: [['Santoro', '#3f7d4e'], ['Bellini', '#b07d2b'], ['Marchetti', '#2f5d8c'], ['Fontana', '#8c2f39']],
    places: { fr: 'Ligurie, Corse, Nice', en: 'Liguria, Corsica, Nice', it: 'Liguria, Corsica, Nizza', de: 'Ligurien, Korsika, Nizza', es: 'Liguria, Córcega, Niza' }, scenery: 'sea',
  },
  'riou-tanguy': {
    title: 'Riou, Tanguy, Kermarec, Lanval', family: 'Riou Tanguy', indexed: false, public: true,
    description: 'Example family tree, entirely invented.',
    names: [['Riou', '#2f5d8c'], ['Tanguy', '#8c2f39'], ['Kermarec', '#b07d2b'], ['Lanval', '#3f7d4e']],
    places: { fr: 'Bretagne', en: 'Brittany', it: 'Bretagna', de: 'Bretagne', es: 'Bretaña' }, scenery: 'hills',
  },
  'hayes-lindgren': {
    title: 'Hayes, Lindgren, Brennan, Booker', family: 'Hayes Lindgren', indexed: false, public: true,
    description: 'Example family tree, entirely invented.',
    names: [['Hayes', '#8c2f39'], ['Lindgren', '#2f5d8c'], ['Brennan', '#3f7d4e'], ['Booker', '#b07d2b']],
    places: { fr: 'Mississippi, Minnesota, Chicago', en: 'Mississippi, Minnesota, Chicago', it: 'Mississippi, Minnesota, Chicago', de: 'Mississippi, Minnesota, Chicago', es: 'Misisipi, Minnesota, Chicago' }, scenery: 'city',
  },
};
// The admin's first name, shown to guests once their code is accepted
export const ADMIN = 'Camille';
// Tree used by addresses without one (/tree), and by the tools by default
export const FIRST = 'valmont-keller';
// Renamed trees (old name: new name): an invitation saved under the old name opens the new one
export const RENAMED = {};
