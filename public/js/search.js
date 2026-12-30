// Search for a person (home page, tree, "Who are you?"): without accents, each word typed must be found, in any
// order ("henri aubrac" finds Henri Paul AUBRAC). Names containing what was typed as it stands come first.
export const noAccent = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// texts(p): the texts to search in; middle names are ignored in "first name surname"
export function find(people, entryField, texts) {
  const v = noAccent(entryField).trim(), words = v.split(/[\s,]+/).filter(Boolean); if (!words.length) return [];
  const rank = p => noAccent(`${p.firstName || ''} ${p.surname || ''}`).includes(v) ? 0 : 1;
  return people.filter(p => { const t = noAccent(texts(p).filter(Boolean).join(' ')); return words.every(m => t.includes(m)); }).sort((a, b) => rank(a) - rank(b));
}
// Search of the tree: people found by their name, then places, then people linked to a place found.
// places: [{ id, name, nb }] (nb = people of the place); placesOf(p): [{ name, dead }] (birth, then death)
// Result: [{ p }, { place }, { p, by }], where "by" is the place that led to the person
// With a year ("1921", "delorme 1921", or a decade: "192"): see findYear
export function findAll(people, places, entryField, texts, placesOf, factsOf = () => [], max = 12, maxPlaces = 3) {
  const v = noAccent(entryField).trim(), words = v.split(/[\s,]+/).filter(Boolean); if (!words.length) return [];
  const years = words.filter(m => /^\d{3,4}$/.test(m));
  if (years.length) return findYear(people, years, words.filter(m => !years.includes(m)), texts, factsOf);
  const start = l => noAccent(l.name).startsWith(v) ? 0 : 1;
  const ls = places.filter(l => l.nb && words.every(m => noAccent(l.name).includes(m))).sort((a, b) => start(a) - start(b) || b.nb - a.nb).slice(0, maxPlaces);
  // The room for places is reserved: many namesakes do not make them disappear
  const allOf = find(people, v, texts), already = new Set(allOf), byName = allOf.slice(0, max - ls.length);
  const byPlace = find(people.filter(p => !already.has(p)), v, p => [...texts(p), ...placesOf(p).map(l => l.name)]).map(p => {
    const t = noAccent(texts(p).filter(Boolean).join(' ')), remaining = words.filter(m => !t.includes(m));
    return { p, by: placesOf(p).find(l => remaining.some(m => noAccent(l.name).includes(m))) };
  });
  const found = [...byName.map(p => ({ p })), ...ls.map(place => ({ place })), ...byPlace].slice(0, max);
  // Year being typed ("delorme 19"): the results of the rest are kept
  if (!found.length && words.length > 1 && /^\d{1,2}$/.test(words.at(-1))) return findAll(people, places, words.slice(0, -1).join(' '), texts, placesOf, factsOf, max, maxPlaces);
  return found;
}
// People with a fact dated that year; the other words are found in their name or in the place of that fact.
// factsOf(p): [{ year, rank, place, … }]; one line per person, with their fact of lowest rank. No limit in number.
// Result: [{ p, fact, here }], where "here" says that the place of the fact helped to find it
function findYear(people, years, words, texts, factsOf) {
  const from = (f, a) => String(f.year).startsWith(a), res = [];
  for (const p of people) {
    const facts = factsOf(p); if (!years.every(a => facts.some(f => from(f, a)))) continue;
    const t = noAccent(texts(p).filter(Boolean).join(' ')), remaining = words.filter(m => !t.includes(m));
    const fact = facts.filter(f => from(f, years[0]) && remaining.every(m => noAccent(f.place).includes(m))).sort((a, b) => a.rank - b.rank || a.year - b.year)[0];
    if (fact) res.push({ p, fact, here: remaining.length > 0 });
  }
  return res.sort((a, b) => a.fact.rank - b.fact.rank || a.fact.year - b.fact.year);
}
