// Vue Plan : où passe la ligne verticale d'une fratrie dépliée (aucun accès au DOM ; vérifié par outils/tester_voies.mjs).
// Des générations d'une même famille partagent leur colonne : deux fratries dépliées côte à côte dans le temps
// (un père et sa fille) se poseraient l'une sur l'autre. Chaque fratrie prend donc la voie la plus libre.
const PROCHE = 20;   // deux lignes plus proches que cela se confondent
const NOM = 90;      // place d'un nom à côté de sa ligne, du côté extérieur
const MARGE_Y = 14;  // demi-hauteur d'un nom

// f : { x, haut, bas, cote } gare qui porte la fratrie, étendue verticale de la ligne, côté préféré (-1 ou 1)
// voies : lignes déjà posées { x, haut, bas, sens } ; gares : points du plan { x, y } ; u : largeur d'une colonne
// → { x, sens } : abscisse de la ligne, et côté où écrire les noms
export function choisirVoie(f, voies, gares, u) {
  let mieux = null;
  for (const [rang, pas] of [0.62, 1.5, 2.5].entries()) for (const sens of [f.cote, -f.cote]) {
    const x = f.x + sens * pas * u, zone = (a, s) => s > 0 ? [a, a + NOM] : [a - NOM, a], [g, d] = zone(x, sens);
    let cout = rang * 6 + (sens === f.cote ? 0 : 2);
    for (const v of voies) {
      if (v.haut - MARGE_Y >= f.bas + MARGE_Y || v.bas + MARGE_Y <= f.haut - MARGE_Y) continue;
      const [vg, vd] = zone(v.x, v.sens);
      if (Math.abs(v.x - x) < PROCHE) cout += 1000; else if (g < vd && d > vg) cout += 40;
    }
    for (const p of gares) {
      if (p.y < f.haut - MARGE_Y || p.y > f.bas + MARGE_Y) continue;
      if (Math.abs(p.x - x) < PROCHE / 2) cout += 100; else if (p.x > g && p.x < d) cout += 1;
    }
    if (!mieux || cout < mieux.cout) mieux = { x, sens, cout };
  }
  return { x: mieux.x, sens: mieux.sens };
}
