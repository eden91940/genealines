// Disposition de la vue Couples : node outils/tester_disposition.mjs [arbre]
// Une part en plus (« 1/4 » à « 4/4 ») ne prend qu'une partie des lignes jusqu'à « Qui es-tu ? », le reste passant avec la part 1.
// Avec un nom d'arbre (dossier de public/arbres), les longs parcours se limitent à lui : lancer un processus par arbre va plus vite.
// 1. Chaque personne de l'arbre prise pour centre, tout déplié ou non : personne en double, tuiles qui se chevauchent,
//    traits qui se croisent, tuile et lien perdus, mariages entre parents reliés aux mêmes ancêtres. 2. Cas d'implexe fictifs.
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { creerDisposition } from '../public/js/disposition.js';
import { RENVOIS, verifierFamilles } from './particularites.mjs';
import { creerParente } from '../public/js/parente.js';
const annee = id => +(id.match(/-(\d{4})$/)?.[1] || 9999), parAge = (a, b) => annee(a) - annee(b);

function controler(L, ou) {
  const rangs = Map.groupBy(L.nodes, n => n.g);
  for (const r of rangs.values()) { r.sort((a, b) => a.s - b.s);
    for (let i = 1; i < r.length; i++) assert(r[i].s - r[i - 1].s >= 1 - 1e-6, `${ou} : ${r[i - 1].id} et ${r[i].id} se chevauchent`); }
  // Dans un même intervalle entre deux rangées, les traits des fratries ne se recouvrent pas
  const traits = Map.groupBy(L.links.filter(l => l.kids.length), l => l.par[0].g + 1), barres = new Map();
  for (const [g, t] of traits) { const e = t.map(l => { const xs = [(l.par[0].s + l.par.at(-1).s) / 2, ...l.kids.map(k => k.s)]; return [Math.min(...xs), Math.max(...xs), l.u.id]; }).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < e.length; i++) assert(e[i][0] > e[i - 1][1] - 1e-6, `${ou} : traits de ${e[i - 1][2]} et ${e[i][2]} croisés`); barres.set(g, e); }
  // Un enfant placé plus bas que sa fratrie : son trait long ne touche ni tuile, ni crochet de couple, ni trait de fratrie
  for (const l of L.links) { assert(l.par.every(p => p.g === l.par[0].g), `${ou} : ${l.u.id} sur deux rangées`);
    for (const k of l.kids) { assert(k.g > l.par[0].g, `${ou} : ${k.id} au-dessus de ses parents`);
      for (let g = l.par[0].g + 1; g < k.g; g++) {
        for (const n of rangs.get(g) || []) assert(Math.abs(n.s - k.s) > .59, `${ou} : le trait de ${k.id} passe sur ${n.id}`);
        for (const [a, b, u] of barres.get(g + 1) || []) assert(k.s < a || k.s > b, `${ou} : le trait de ${k.id} coupe celui de ${u}`);
        for (const m of L.links) if (m.par[0].g === g) assert(k.s < m.par[0].s || k.s > m.par.at(-1).s, `${ou} : le trait de ${k.id} coupe le couple ${m.u.id}`);
      } } }
  for (const l of L.links) for (const n of [...l.par, ...l.kids]) assert(L.nodes[n.k] === n, `${ou} : lien vers une tuile absente`);
  for (const n of L.nodes) if (n.renvoi) assert(L.nodes[n.renvoi.k] === n.renvoi, `${ou} : renvoi de ${n.id} vers rien`);
}
const doubles = L => [...Map.groupBy(L.nodes, n => n.id)].filter(x => x[1].length > 1).map(x => x[0]);
const lien = (L, u) => L.links.filter(l => l.u.id === u);

let n = 0; const dispo = {}, seulArbre = process.argv[2], [part, parts] = (process.argv[3] || '1/1').split('/').map(Number), arbres = readdirSync('public/arbres');
assert(!seulArbre || arbres.includes(seulArbre), `arbre inconnu : ${seulArbre}`);
for (const a of arbres) {
  const D = JSON.parse(readFileSync(`public/arbres/${a}/famille-${a}.json`, 'utf8')), A = dispo[a] = creerDisposition(D, parAge);
  if ((seulArbre && a !== seulArbre) || part > 1) continue;
  // Couples de parents : tuiles uniques, chacun relié à ses propres parents dès qu'ils sont affichés
  const parents = D.unions.filter(u => u.conjoints.length === 2 && A.parente(...u.conjoints));
  for (const p of D.personnes) for (const toutDeplie of [false, true]) {
    const L = A.disposer(p.id, { toutDeplie }), ou = `${a}, ${p.id}${toutDeplie ? ', tout déplié' : ''}`; controler(L, ou); n++;
    assert.deepEqual(doubles(L), [], `${ou} : personnes en double`);
    for (const x of L.nodes) assert(!x.renvoi || RENVOIS.has(x.id), `${ou} : renvoi de ${x.id}`);
    for (const u of parents) for (const c of u.conjoints) { const k = L.nodes.find(x => x.id === c), pu = A.parentsU.get(c);
      if (k && lien(L, pu.id).length) assert(L.parentLien.get(k.k)?.u === pu, `${ou} : ${c} sans lien avec ses parents, pourtant affichés`); }
  }
  // Centré sur l'un des deux : les ancêtres communs sont là, reliés aux deux branches
  for (const u of parents) for (const c of u.conjoints) { const L = A.disposer(c), communs = A.parente(...u.conjoints)[2];
    for (const x of communs) assert(L.nodes.some(m => m.id === x), `${a}, ${c} : ancêtre commun ${x} absent`); }
  console.log(`${a} : ${parents.length} couple(s) de parents`);
}

const aVoir = Object.entries(dispo).filter(([a]) => !seulArbre || a === seulArbre), choisis = part > 1 ? [] : aVoir;
// Centrer l'arbre n'est proposé que s'il montre plus que la personne et ses conjoints
for (const [a, A] of choisis) { let non = 0;
  for (const p of JSON.parse(readFileSync(`public/arbres/${a}/famille-${a}.json`, 'utf8')).personnes) {
    const proches = new Set([p.id, ...(A.unionsDe.get(p.id) || []).flatMap(u => u.conjoints)]), plus = A.disposer(p.id, { toutDeplie: true, fratries: true }).nodes.some(n => !proches.has(n.id));
    assert.equal(A.centrable(p.id), plus, `${a}, ${p.id} : centrable`); non += !plus; }
  console.log(`${a} : ${non} personne(s) sans rien à montrer au centre`); }

// --- Fratries des ancêtres : chaque personne pour centre, branches fermées, puis ouvertes une à une et par deux ---
// Une personne en double n'est admise que si sa seconde place porte un renvoi vers la première
const copies = (L, ou) => { for (const id of doubles(L)) assert(L.nodes.filter(x => x.id === id && !x.renvoi).length <= 1, `${ou} : ${id} en double sans renvoi`); };
const compte = { fermees: 0, ouvertes: 0, refusees: 0, renvois: 0 };
for (const [a, A] of choisis) for (const p of JSON.parse(readFileSync(`public/arbres/${a}/famille-${a}.json`, 'utf8')).personnes) for (const toutDeplie of [false, true]) {
  const ou = `${a}, ${p.id}, fratries${toutDeplie ? ', tout déplié' : ''}`, L = A.disposer(p.id, { toutDeplie, fratries: true }), ids = new Set(L.nodes.map(n => n.id));
  controler(L, ou); assert.deepEqual(doubles(L), [], `${ou} : personnes en double`); compte.fermees++; compte.renvois += L.nodes.some(n => n.renvoi && !RENVOIS.has(n.id));
  // Tous les frères et sœurs de chaque ancêtre affiché sont là, et tout « + » compte des personnes vraiment cachées
  for (const l of L.links) if (l.par[0].g < 0) for (const e of A.enfantsU(l.u)) assert(ids.has(e), `${ou} : ${e} absent`);
  for (const n of L.nodes) assert(!(n.plusD <= 0) && !(n.plusA <= 0), `${ou} : languette vide sur ${n.id}`);
  const col = L.nodes.filter(n => n.g <= 0 && n.plusD && L.parentLien.get(n.k) && !L.links.some(l => l.par.includes(n))).map(n => n.id);
  const pas = Math.max(1, Math.floor(col.length / 3));
  for (let i = 0; i < col.length; i += pas) for (const cles of [[col[i]], [col[(i + 1) % col.length], col[i]]]) {
    const M = A.disposer(p.id, { toutDeplie, fratries: true, ouverts: new Set(cles.map(x => 'd:' + x)) }), ouM = `${ou}, ouvert ${cles.join(' et ')}`;
    controler(M, ouM); copies(M, ouM); compte.ouvertes++;
    const n = M.nodes.find(x => x.id === col[i]);
    assert(n, `${ouM} : ${col[i]} disparu`);
    if (M.refuses.includes(col[i])) compte.refusees++; else assert(n.moinsD || M.nodes.some(x => x.renvoi), `${ouM} : ${col[i]} ne s'ouvre pas`);
  }
}
console.log(`fratries : ${JSON.stringify(compte)}`);
// « Toutes les fratries » ouvre d'un coup les branches des plus jeunes : ce que branches() propose tient ensemble, sans rien refuser.
// Ici, toutes les fratries sont voulues, puis seulement celles des parents et du centre (les cousins, neveux et nièces)
{ const bilan = { dispositions: 0, branches: 0 };
  for (const [a, A] of choisis) for (const p of JSON.parse(readFileSync(`public/arbres/${a}/famille-${a}.json`, 'utf8')).personnes) for (const toutDeplie of [false, true]) for (const min of [-99, -1]) {
    const ids = A.branches(p.id, { toutDeplie }, n => n.g >= min), ou = `${a}, ${p.id}, branches ${min}${toutDeplie ? ', tout déplié' : ''}`;
    const L = A.disposer(p.id, { toutDeplie, fratries: true, ouverts: new Set(ids.map(x => 'd:' + x)) });
    controler(L, ou); copies(L, ou); assert.deepEqual(L.refuses, [], ou); bilan.dispositions++; bilan.branches += ids.length;
    for (const id of ids) assert(L.nodes.some(n => n.id === id && (n.moinsD || n.renvoi)) || L.nodes.some(n => n.renvoi), `${ou} : ${id} ne s'ouvre pas`);
  }
  console.log(`branches ouvertes ensemble : ${JSON.stringify(bilan)}`); }
// --- Ligne jusqu'à la personne de « Qui es-tu ? » : toutes les personnes du chemin sont là, reliées une à une, sans croisement ---
{ const bilan = { lignes: 0, seules: 0, renvois: 0 };
  for (const [a, A] of aVoir) {
    const D = JSON.parse(readFileSync(`public/arbres/${a}/famille-${a}.json`, 'utf8')), K = creerParente(D), ids = D.personnes.map(p => p.id);
    // La racine, puis des personnes prises un peu partout dans l'arbre
    for (const [k, moi] of [...new Set([D.meta.racine, ...D.personnes.filter((p, i) => p.vivant && i % 9 === 0).map(p => p.id), ...ids.filter((_, i) => i % 97 === 0)])].entries()) for (const id of ids.filter((_, j) => (k + j) % parts === part - 1)) {
      const ligne = K.lien(moi, id)?.etapes.map(e => e.id).reverse(); if (!ligne) continue;
      for (const o of [{}, { toutDeplie: true }, { fratries: true }, ...(k ? [] : [{ fratries: true, ouverts: new Set(A.branches(id, {}, n => n.g >= -1).map(x => 'd:' + x)) }])]) {
        const L = A.disposer(id, { ...o, ligne }), ou = `${a}, ${id}, ligne jusqu'à ${moi} ${JSON.stringify(o)}`;
        controler(L, ou); copies(L, ou); bilan.lignes++; bilan.seules += !!L.seule; bilan.renvois += L.nodes.some(n => n.copie);
        assert.deepEqual(L.ligne, ligne, `${ou} : ligne rendue`);
        for (let i = 1; i < ligne.length; i++) { const [x, y] = [ligne[i - 1], ligne[i]];
          assert(L.links.some(l => { const t = [...l.par, ...l.kids].map(n => n.id); return t.includes(x) && t.includes(y); }), `${ou} : ${x} et ${y} non reliés`); }
        // À la jonction, là où la ligne redescend : toute la fratrie est là
        for (let i = 1; i < ligne.length - 1; i++) { const u = A.parentsU.get(ligne[i - 1]), v = A.parentsU.get(ligne[i + 1]);
          if (u?.conjoints.includes(ligne[i]) && v?.conjoints.includes(ligne[i])) for (const e of [...A.enfantsU(u), ...A.enfantsU(v)]) assert(L.nodes.some(n => n.id === e), `${ou} : ${e} absent de la jonction`); }
      }
    }
  }
  console.log(`lignes : ${JSON.stringify(bilan)}`); }
// Ce qui est propre à nos familles
verifierFamilles({ dispo, lien });

// Cas fictifs : « enfant: père mère » par ligne
function arbre(txt) {
  const unions = new Map(), pers = new Map();
  const pers1 = (id, sexe) => { if (!pers.has(id)) pers.set(id, { id, sexe }); else if (sexe) pers.get(id).sexe = sexe; };
  for (const x of txt.trim().split('\n')) { const [e, ps] = x.trim().split(': '), [a, b] = ps.split(' '), k = `${a}-${b}`;
    pers1(a, 'M'); pers1(b, 'F'); pers1(e); if (!unions.has(k)) unions.set(k, { id: k, conjoints: [a, b], enfants: [] }); unions.get(k).enfants.push(e); }
  return creerDisposition({ personnes: [...pers.values()], unions: [...unions.values()] }, () => 0);
}
const cas = {
  // cousins germains ; les frères et sœurs communs sont aux bords extérieurs (père du père, mère de la mère)
  'cousins germains': ['e: p m\np: a b\nm: c d\na: X Y\nd: X Y\nb: b1 b2\nc: c1 c2', { asc: 1, desc: 1 }],
  'oncle et nièce': ['e: o n\no: X Y\nn: f g\nf: X Y', { asc: 1, desc: 1 }],
  'deux frères, deux sœurs': ['e: p m\np: a b\nm: c d\na: X Y\nc: X Y\nb: V W\nd: V W', { renvoi: true }],
  'demi-frères': ['e: p m\np: a b\nm: c d\na: X Y\nc: X Z\nX: X1 X2', { renvoi: true }],
  'trois branches': ['e: p m\np: a b\nm: c d\na: a1 a2\nb: b1 b2\nc: c1 c2\na2: X Y\nb1: X Y\nc2: X Y', {}],
  // veuf remarié avec la sœur de sa femme : une seule tuile, entre les deux sœurs, même séparées par l'âge
  'mari de deux sœurs': ['A: X Y\nk: X Y\nB: X Y\nf: Z A\nh: Z B\ni: Z B', { desc: 1 }],
  // le conjoint d'une génération plus haute descend sur la rangée de l'autre ; l'enfant n'est dessiné qu'une fois
  'cousins aux 2e et 3e degrés': ['e: p m\np: a b\nm: c d\nc: f g\na: X Y\nf: X Y\nz: X Y\nk: a b\nl: c d', { asc: 1, desc: 1 }],
  // une même personne a deux filles mariées à deux cousins, fils de deux frères différents
  'deux sœurs, deux cousins': ['p: a b\nq: c d\nm: f g\nn: f g\na: X Y\nc: X Y\ng: X Y\ne: p m\nh: q n', { desc: 1 }],
  // deux lits avec enfants, à côté d'un mariage de cousins
  'deux lits': ['a: X Y\nd: X Y\nw: X Y\np: a b\nm: c d\ne: p m\ni: w v\nj: w v\nk: w v\nl: w v\no: w t', { desc: 1 }],
  'fratrie nombreuse': ['e: p m\nf: p m\np: a b\nm: c d\na: X Y\nz: X Y\nw: X Y\nd: X Y\nk: z q\nl: w v', { desc: 1 }],
};
for (const [nom, [txt, att]] of Object.entries(cas)) {
  const A = arbre(txt);
  for (const [sens, c] of [['asc', 'e'], ['desc', 'X']]) {
    const L = A.disposer(c, { toutDeplie: true }); controler(L, `${nom}, ${sens}`);
    if (att[sens]) assert.deepEqual(doubles(L), [], `${nom}, ${sens}`);
    if (att.renvoi && sens === 'asc') assert(L.nodes.some(x => x.renvoi), `${nom} : pas de renvoi`);
    console.log(`${nom}, ${sens} : ${L.nodes.length} tuiles, ${L.nodes.filter(x => x.renvoi).length} renvoi(s), doubles : ${doubles(L).join(' ') || 'aucun'}`);
  }
}
console.log(`=> ${n} dispositions des arbres et ${Object.keys(cas).length} cas fictifs : bon.`);
