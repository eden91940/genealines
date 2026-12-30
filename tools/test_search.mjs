// Search of the tree (names, places, people of a place, years): node tools/test_search.mjs
import { findAll } from '../public/js/search.js';
const pers = (firstName, name, birthOf, dead) => ({ firstName, surname: name, birthOf, dead });
const P = [pers('Simone', 'DELORME', 'Annecy', 'Lyon'), pers('Félix', 'DELORME', 'Saint-Éloi', 'Annecy'), pers('Lucien', 'ANNECY', 'Paris'), pers('Camille', 'VALMONT')];
const places = [{ id: 'j', name: 'Annecy', nb: 2 }, { id: 'h', name: 'Saint-Éloi', nb: 1 }, { id: 'v', name: 'Annecyville', nb: 0 }];
const searches = (s, folk = P, ls = places) => findAll(folk, ls, s, p => [p.firstName, p.surname], p => [{ name: p.birthOf }, { name: p.dead, dead: true }].filter(l => l.name));
const text = r => r.map(x => x.place ? `[${x.place.name}]` : x.p.firstName + (x.by ? `/${x.by.dead ? 'died' : 'born'}` : '')).join(' ');
let errors = 0; const check = (s, want, r = searches(s)) => { if (text(r) !== want) { errors++; console.log(`ERROR "${s}": ${text(r)} (expected: ${want})`); } };
check('', '');
check('annecy', 'Lucien [Annecy] Simone/born Félix/died');   // name, place, then people of the place; empty place ignored
check('delorme annecy', 'Simone/born Félix/died');           // name and place mixed
check('saint eloi', '[Saint-Éloi] Félix/born');          // accents and hyphen
check('valmont', 'Camille');
const crowd = Array.from({ length: 30 }, () => pers('X', 'ANNECY'));
check('annecy', 'X '.repeat(11) + '[Annecy]', searches('annecy', crowd));   // namesakes do not hide the place
// Years: one line per person, with their most important fact; the name or the place of the fact narrows it down
const F = new Map([[P[0], [[1921, 0, 'Annecy'], [1921, 6, 'Dole'], [2020, 3, 'Lyon']]], [P[1], [[1921, 6, 'Annecy'], [1888, 0, 'Saint-Éloi']]], [P[2], [[1885, 2, 'Paris']]]]);
const yr = s => findAll(P, places, s, p => [p.firstName, p.surname], p => [{ name: p.birthOf }].filter(l => l.name), p => (F.get(p) || []).map(([year, rank, place]) => ({ year, rank, place })))
  .map(x => x.fact ? { p: { firstName: `${x.p.firstName}:${x.fact.year}/${x.fact.rank}${x.here ? '@' : ''}` } } : x);
const checkYear = (s, want) => check(s, want, yr(s));
checkYear('1921', 'Simone:1921/0 Félix:1921/6');
checkYear('188', 'Félix:1888/0 Lucien:1885/2');
checkYear('delorme 1921', 'Simone:1921/0 Félix:1921/6');
checkYear('annecy 1921', 'Simone:1921/0@ Félix:1921/6@');
checkYear('dole 1921', 'Simone:1921/6@');
checkYear('1888 1921', 'Félix:1888/0');
checkYear('1700', ''); checkYear('19', '');
checkYear('valmont 19', 'Camille');                              // year being typed
console.log(errors ? `${errors} error(s)` : 'Search: all good'); process.exit(errors ? 1 : 0);
