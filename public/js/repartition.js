// Frise des origines (vue Carte) : répartition de personnes par pays puis par région de naissance. Module sans dépendance, testé par outils/tester_repartition.mjs.
// nes : [{ id, l }] (l = lieu de naissance) ; lieux : D.lieux. Du plus grand au plus petit ; les petites parts sont réunies à la fin.
// Un pays : { codes, n, regions } ; une région : { cles: [[pays, région]…], n, autres } (autres : nombre de régions réunies, 0 sinon).
const PART_PAYS = 0.01, PART_REGION = 0.015;
const parN = (a, b) => b.n - a.n;
function regrouper(xs, seuil, fusion) {
  const petits = xs.filter(x => x.n < seuil);
  return petits.length > 1 && petits.length < xs.length ? [...xs.filter(x => x.n >= seuil), fusion(petits)] : xs;
}
const somme = xs => xs.reduce((a, x) => a + x.n, 0);
const reunir = rs => ({ cles: rs.flatMap(r => r.cles), n: somme(rs), autres: rs.reduce((a, r) => a + (r.autres || 1), 0) });
export function repartir(nes, lieux) {
  const total = nes.length, pays = new Map();
  for (const { l } of nes) {
    const { pays: c, region = '' } = lieux[l], rs = pays.get(c) || pays.set(c, new Map()).get(c);
    rs.set(region, (rs.get(region) || 0) + 1);
  }
  const liste = [...pays].map(([c, rs]) => {
    const regions = [...rs].map(([r, n]) => ({ cles: [[c, r]], n, autres: 0 })).sort(parN);
    return { codes: [c], n: somme(regions), regions: regrouper(regions, total * PART_REGION, reunir) };
  }).sort(parN);
  return regrouper(liste, total * PART_PAYS, ps => {
    const regions = ps.map(p => ({ cles: p.regions.flatMap(r => r.cles), n: p.n, autres: 0 }));
    return { codes: ps.flatMap(p => p.codes), n: somme(ps), regions };
  });
}
// Un pays agrandi à toute la largeur (téléphone) : seules les régions assez grandes pour porter leur nom restent seules
export function detailler(pays) {
  const seuil = pays.n * 0.1, grandes = pays.regions.filter(r => !r.autres && r.n >= seuil), reste = pays.regions.filter(r => !grandes.includes(r));
  return reste.length > 1 && grandes.length ? [...grandes, reunir(reste)] : pays.regions;
}
// La personne et tous ses ancêtres
export function ascendants(id, parentsDe) {
  const vus = new Set();
  (function monter(x) { if (vus.has(x)) return; vus.add(x); (parentsDe.get(x) || []).forEach(monter); })(id);
  return vus;
}
