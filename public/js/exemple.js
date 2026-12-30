// La petite famille de l'aide (help.html), tirée de l'arbre affiché : un couple, ses parents, et les parents de l'un d'eux.
// Huit personnes décédées au plus, jamais un vivant ; de préférence des prénoms courts (tout tient sur un téléphone), des lieux
// sur la carte et des ancêtres proches de la racine. Test : node outils/tester_exemple.mjs
const COURT = 9;
export function familleExemple(D, prenom = p => p.prenom || '') {
  const P = new Map(D.personnes.map(p => [p.id, p])), mort = id => P.has(id) && !P.get(id).vivant && !!prenom(P.get(id));
  const lieu = p => [p.naissance?.lieu, p.bapteme?.lieu].find(l => Number.isFinite(D.lieux[l]?.lat)) || null;
  const nee = new Map(); for (const u of D.unions) if (u.conjoints.length === 2) for (const e of u.enfants || []) if (!nee.has(e)) nee.set(e, u);
  const rang = new Map(); { const f = [[D.meta.racine, 0]]; while (f.length) { const [x, n] = f.shift(); if (rang.has(x)) continue; rang.set(x, n); for (const y of nee.get(x)?.conjoints || []) f.push([y, n + 1]); } }
  let mieux = null;
  for (const u of D.unions) {
    if (u.conjoints.length !== 2 || !u.conjoints.every(mort)) continue;
    const [a, b] = u.conjoints.map(x => nee.get(x)); if (!a || !b || ![...a.conjoints, ...b.conjoints].every(mort)) continue;
    for (const [c1, c2, e1, e2] of [[a, b, ...u.conjoints], [b, a, u.conjoints[1], u.conjoints[0]]]) for (const enfant of [...c1.conjoints, null]) {
      const g = enfant && nee.get(enfant); if (enfant && !g?.conjoints.every(mort)) continue;
      const ids = [...new Set([e1, e2, ...c1.conjoints, ...c2.conjoints, ...(g?.conjoints || [])])]; if (ids.length !== (g ? 8 : 6)) continue;
      const ps = ids.map(x => P.get(x)), loin = Math.min(...u.conjoints.map(x => rang.get(x) ?? 50));
      const note = (g ? 0 : 1000) + 300 * ps.filter(p => !lieu(p)).length + 100 * ps.reduce((s, p) => s + Math.max(0, prenom(p).length - COURT), 0)
        + 10 * loin + 3 * (8 - new Set(ps.map(prenom)).size) - new Set(ps.map(lieu)).size;
      if (!mieux || note < mieux.note) mieux = { note, bas: u, e1, e2, gauche: c1, droite: c2, enfant, haut: g || null, ids };
    }
  }
  if (!mieux) return null;
  // Colonnes, de gauche à droite : l'enfant des plus anciens d'abord, puis son conjoint, puis l'autre couple. Rangées : 0 en haut.
  const { e1, e2, gauche, droite, enfant, haut, ids, bas } = mieux, paire = (u, x) => x ? [x, u.conjoints.find(y => y !== x)] : u.conjoints;
  const fam = x => P.get(x).famille || P.get(x).nom, memeLigne = (x, xs) => xs.find(y => fam(y) === fam(x)) || xs[0];
  const [p0, p1] = paire(gauche, enfant), q = paire(droite, memeLigne(e2, droite.conjoints)), h = haut ? paire(haut, memeLigne(enfant, haut.conjoints)) : [];
  const col = { [p0]: 0, [p1]: 1, [q[0]]: 2, [q[1]]: 3 }; col[e1] = col[memeLigne(e1, [p0, p1])]; col[e2] = 2;
  if (haut) { col[h[0]] = 0; col[h[1]] = 1; }
  const rangee = x => h.includes(x) ? 0 : x === e1 || x === e2 ? 2 : 1;
  return { gens: ids.map(id => ({ id, p: P.get(id), col: col[id], rang: rangee(id), lieu: lieu(P.get(id)) })), couples: [
    ...(haut ? [{ u: haut, de: h, vers: enfant }] : []), { u: gauche, de: [p0, p1], vers: e1 }, { u: droite, de: q, vers: e2 }, { u: bas, de: [e1, e2], vers: null }] };
}
