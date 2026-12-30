// "Going up a lineage" (Map view): the people one can start from and the key moments to follow.
// parents: Map id -> [ids]; living(id); family(id): name of the line.
export function createLineage({ parents, living, family }) {
  const parentsOf = id => parents.get(id) || [];
  // The lineages seen from a person: one per closest deceased ancestor (the grandparents, if the parents are living).
  // Each one: its families, that of this ancestor first, then the allied families in the order they are met
  // going up; in each family, from the closest to the furthest. ch: path from the starting person to this member.
  function lineages(from) {
    const heads = [];
    (function climb(id, before) {
      if (before.includes(id)) return;
      const ch = [...before, id];
      if (before.length && !living(id)) heads.push(ch); else for (const q of parentsOf(id)) climb(q, ch);
    })(from, []);
    return heads.map(headEl => {
      const families = new Map(), seen = new Set(), file = [headEl];
      for (const ch of file) {
        const id = ch.at(-1); if (seen.has(id)) continue; seen.add(id); // pedigree collapse: only once, by the shortest path
        if (!living(id)) { const f = family(id); if (!families.has(f)) families.set(f, []); families.get(f).push({ id, ch }); }
        for (const q of parentsOf(id)) if (!ch.includes(q)) file.push([...ch, q]);
      }
      return { id: headEl.at(-1), families: [...families].map(([name, members]) => ({ name, members })) };
    });
  }
  // Path from the starting person to one of their ancestors (the first one found), or null
  function path(from, id, before = []) {
    if (before.includes(from)) return null;
    const ch = [...before, from]; if (from === id) return ch;
    for (const q of parentsOf(from)) { const r = path(q, id, ch); if (r) return r; }
    return null;
  }
  // Sequence of the moments of one life after another. factsOf(id): their facts in order of time, { key, place, … };
  // a key fact is always kept, another one only if it changes place (moves). A life with nothing: an empty moment.
  // n: rank of the person; k: rank of the moment in their life; de: place one comes from; crossing: arriving from the previous life.
  function moments(ch, factsOf) {
    const out = []; let whereAt = null;
    ch.forEach((id, n) => {
      let here = null; const kept = [];
      for (const f of factsOf(id)) {
        const moved = !!f.place && f.place !== here; if (!f.key && !moved) continue;
        kept.push({ ...f, moves: moved && here !== null, arrived: moved && here === null }); if (f.place) here = f.place;
      }
      if (!kept.length) kept.push({ type: '', place: null });
      kept.forEach(({ arrived, ...m }, k) => { out.push({ ...m, id, n, k, from: whereAt, crossing: !!arrived && n > 0 }); if (m.place) whereAt = m.place; });
    });
    return out;
  }
  return { lineages, path, moments };
}
