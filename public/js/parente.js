// Lien de parenté entre deux personnes, en langage courant. Module partagé par le site
// et par outils/tester_parente.mjs (node).
//
// Principe : on cherche l'ancêtre commun le plus proche (a générations au-dessus de « moi », b au-dessus de
// la personne consultée). Le vocabulaire courant s'arrête à « arrière- » (arrière-grand-père, arrière-petit-fils,
// grand-oncle, cousin issu de germain) ; au-delà, on prend appui sur un ascendant connu de « moi »
// (de préférence un grand-parent) : « le grand-père de ton grand-père Lucien ».
// Sans lien de sang : conjoint d'un parent (« épouse de ton arrière-grand-père Joseph »), puis parent de sang
// du conjoint d'un parent (« père de Hugo, époux de ta tante Colette »).
//
// Usage : const L = creerParente(D); L.lien(moi, cible, { tu: true }) → { phrase, etapes } ou null.
//   tu : deuxième personne (« ton grand-père ») ; sinon troisième (« grand-père de Camille »).
//   phrase : sans point final ; etapes : le chemin de moi à la cible, [{ id, role, avec? }],
//   role = « ton père », « son fils »… ; avec = l'autre membre du couple au sommet, s'il est aussi ancêtre commun.

// Les mots et leurs accords, dans la langue du site, viennent de parente-grammaires.js : ici, seulement le calcul du lien.
import { langue } from './langue.js';
import { GRAMMAIRES, grammaire } from './parente-grammaires.js';

// Rôle d'un conjoint selon son union : époux, compagne (« nonMaries »), ancienne conjointe (« separation »), ex-épouse…
// Partagé avec site.js (fiche, vue Couples).
export function roleUnion(u, sx, G = grammaire(langue)) {
  const marie = !!(u?.mariage || u?.divorce);
  if (u?.separation || u?.divorce) return G.union(marie ? 'exEpoux' : u.nonMaries ? 'exCompagnon' : 'exConjoint', sx);
  return G.union(u?.nonMaries ? 'compagnon' : 'epoux', sx);
}
// « de » devant un prénom : « de Lucien », « d'Alma », « von Lucien »
export const de = prenom => grammaire(langue).de(prenom);
// Mot français pour (a, b) : sert aussi à mesurer la simplicité d'une formule, la même dans toutes les langues
export const nomLien = GRAMMAIRES.fr.nomLien;
// Complexité d'un mot de parenté, pour choisir la formule la plus simple
const cout = n => (n.match(/grand|arrière|petit|issu/g) || []).length + (/oncle|tante|neveu|nièce/.test(n) ? 2 : /cousin/.test(n) ? 3 : 1);
const maj = s => s.charAt(0).toUpperCase() + s.slice(1);

export function creerParente(D, G = grammaire(langue)) {
  const nomLien = G.nomLien, simple = (a, b, sx, demi) => cout(GRAMMAIRES.fr.nomLien(a, b, sx, demi));
  const P = new Map(D.personnes.map(p => [p.id, p]));
  const parentsDe = new Map(), unionDe = new Map(), unionsDe = new Map();
  for (const u of D.unions) {
    for (const c of u.conjoints) { if (!unionsDe.has(c)) unionsDe.set(c, []); unionsDe.get(c).push(u); }
    for (const e of u.enfants || []) { parentsDe.set(e, u.conjoints.filter(x => P.has(x))); unionDe.set(e, u.id); }
  }
  const sexe = id => P.get(id)?.sexe;
  const prenom = id => { const p = P.get(id); return p?.surnom || (p?.prenom || '').split(/\s+/)[0] || p?.nom || '?'; };

  // Ascendants avec leur distance (parcours en largeur : la plus courte en cas d'implexe) et le chemin
  const cacheAsc = new Map();
  function ascendants(id) {
    if (cacheAsc.has(id)) return cacheAsc.get(id);
    const dist = new Map([[id, 0]]), enfant = new Map(), file = [id];
    while (file.length) { const x = file.shift(); for (const pa of parentsDe.get(x) || []) if (!dist.has(pa)) { dist.set(pa, dist.get(x) + 1); enfant.set(pa, x); file.push(pa); } }
    const r = { dist, enfant }; cacheAsc.set(id, r); return r;
  }
  // [id, parent, …, anc]
  const monter = (id, anc) => { const { enfant } = ascendants(id), ch = [anc]; let x = anc; while (x !== id) { x = enfant.get(x); ch.unshift(x); } return ch; };

  // Lien de sang : ancêtre commun le plus proche → { a, b, demi, avec, chemin: [moi, …, ancêtre, …, cible] }
  function sang(moi, cible) {
    if (moi === cible) return { a: 0, b: 0, chemin: [moi] };
    const A = ascendants(moi).dist, B = ascendants(cible).dist;
    let best = null;
    for (const [x, b] of B) { const a = A.get(x); if (a === undefined) continue;
      if (!best || a + b < best.a + best.b || (a + b === best.a + best.b && a < best.a)) best = { anc: x, a, b }; }
    if (!best) return null;
    const haut = monter(moi, best.anc), bas = monter(cible, best.anc).reverse();
    // Demi : les deux branches descendent de deux unions différentes de l'ancêtre commun
    const x = haut[haut.length - 2], y = bas[1];
    best.demi = !!(x && y && unionDe.get(x) !== unionDe.get(y));
    if (!best.demi && x && y) best.avec = (parentsDe.get(x) || []).find(c => c !== best.anc && A.get(c) === best.a && B.get(c) === best.b);
    best.chemin = [...haut, ...bas.slice(1)];
    return best;
  }

  // Groupe nominal désignant la cible (fin du chemin s) vu de moi. nommer : ajoute le prénom de la cible.
  //   tu : « ton grand-père Lucien », « le grand-père de ton grand-père Lucien »
  //   il : « Lucien, grand-père de Camille », « le grand-père de Lucien, grand-père de Camille »
  //   gen : le groupe complète un autre nom (« épouse de ton arrière-grand-père Joseph »)
  function groupe(moi, s, o, nommer = false, gen = false) {
    const cible = s.chemin[s.chemin.length - 1], sx = sexe(cible);
    const direct = nomLien(s.a, s.b, sx, s.demi);
    // Demi-frère d'un ascendant : « demi-frère de ton grand-père Lucien » plutôt que « demi-grand-oncle »
    if (direct && !(s.demi && s.a > 1)) return o.tu ? G.ton(direct, sx, gen) + (nommer ? ' ' + prenom(cible) : '')
      : nommer ? `${gen ? G.de(prenom(cible)) : prenom(cible)}, ${direct} ${G.de(prenom(moi))}` : `${direct} ${G.de(prenom(moi))}`;
    // Appui sur une personne du chemin : un ascendant de moi (« le grand-père de ton grand-père Lucien »)
    // ou un parent de la cible (« la fille de ton cousin germain Camille »). On garde la formule la plus simple.
    const cands = [];
    const cote = (k, n2) => { const piv = s.chemin[k], n1 = nomLien(k, 0, sexe(piv));
      return o.tu ? `${G.le(n2, sx, gen)} ${G.ton(n1, sexe(piv), true)} ${prenom(piv)}` : `${G.le(n2, sx, gen)} ${G.de(prenom(piv))}, ${n1} ${G.de(prenom(moi))}`; };
    const cible_ = (j, nP, nC) => { const piv = s.chemin[s.chemin.length - 1 - j];
      return o.tu ? `${G.le(nC, sx, gen)} ${G.ton(nP, sexe(piv), true)} ${prenom(piv)}` : `${G.le(nC, sx, gen)} ${G.de(prenom(piv))}, ${nP} ${G.de(prenom(moi))}`; };
    // Demi-frère d'un ascendant : appui sur cet ascendant
    if (s.demi && s.b === 1 && s.a - 1 <= 3) return cote(s.a - 1, nomLien(1, 1, sx, true));
    const ordre = s.b === 0 ? [['m', 2], ['m', 1], ['m', 3]] : [['c', 1], ['m', 1], ['m', 2], ['m', 3], ['c', 2]];
    for (const [t, k] of ordre) {
      if (t === 'm') { if (k > s.a) continue; const n2 = nomLien(s.a - k, s.b, sx, s.demi); if (n2) cands.push({ cout: simple(s.a - k, s.b, sx, s.demi) + k, txt: cote(k, n2) }); }
      else { if (k >= s.b) continue; const piv = s.chemin[s.chemin.length - 1 - k], nP = nomLien(s.a, s.b - k, sexe(piv), s.demi), nC = nomLien(0, k, sx);
        if (nP && nC) cands.push({ cout: simple(s.a, s.b - k, sexe(piv), s.demi) + simple(0, k, sx), txt: cible_(k, nP, nC) }); }
    }
    if (cands.length) return cands.reduce((m, c) => c.cout < m.cout ? c : m).txt;
    // Trop loin pour une phrase : on dit de quel côté, le chemin fait le reste
    const piv = s.a >= 2 ? s.chemin[2] : s.a === 1 ? s.chemin[1] : null;
    const cotePiv = piv ? G.par(nomLien(Math.min(s.a, 2), 0, sexe(piv)), sexe(piv), o.tu, prenom(piv), sexe(moi)) : '', deMoi = G.de(prenom(moi));
    if (s.b === 0) return G.loin('ancetre', sx, o.tu, deMoi, s.a, gen) + cotePiv;
    if (s.a === 0) return G.loin('descendant', sx, o.tu, deMoi, s.b, gen);
    return G.loin('parent', sx, o.tu, deMoi, 0, gen) + cotePiv;
  }

  // Rôle de chaque étape du chemin : en montant « ton père » puis « son père », en descendant « son fils »
  function roles(chemin, a, o, depart = true) {
    return chemin.map((id, i) => {
      const sx = sexe(id), avant = sexe(chemin[i - 1]);
      if (i === 0) return { id, role: depart ? (o.tu ? G.toi : '') : '' };
      if (i <= a) { const n = nomLien(i, 0, sx); return { id, role: depart && i <= 3 ? (o.tu ? G.ton(n, sx) : n) : G.son(nomLien(1, 0, sx), sx, avant) }; }
      return { id, role: G.son(nomLien(0, 1, sx), sx, avant) };
    });
  }

  function lien(moi, cible, o = {}) {
    if (!P.has(moi) || !P.has(cible) || moi === cible) return null;
    const sx = sexe(cible);
    const s = sang(moi, cible);
    if (s) {
      const etapes = roles(s.chemin, s.a, o);
      if (s.avec) { const e = etapes[s.a];
        e.avec = s.avec; e.role = s.a === 0 ? e.role : s.a <= 3 ? G.groupes(s.a, o.tu) : G.sesParents;
        const suiv = etapes[s.a + 1]; if (suiv) suiv.role = G.leur(nomLien(0, 1, sexe(suiv.id)), sexe(suiv.id)); }
      return { phrase: maj(groupe(moi, s, o)), etapes, sang: true, a: s.a, b: s.b };
    }
    const conj = (id, u) => roleUnion(u, sexe(id), G);
    // Étape du conjoint d'une personne x : « ton épouse » si x est toi, sinon « son épouse »
    const roleConj = (id, u, x) => x === moi && o.tu ? G.ton(conj(id, u), sexe(id)) : G.son(conj(id, u), sexe(id), sexe(x));
    // Conjoint d'un parent de sang (ou de moi)
    let best = null;
    for (const u of unionsDe.get(cible) || []) for (const c of u.conjoints) {
      if (c === cible || !P.has(c)) continue;
      const t = sang(moi, c);
      if (t && (!best || t.a + t.b < best.t.a + best.t.b)) best = { c, t, u };
    }
    if (best) {
      const { c, t, u } = best;
      const phrase = c === moi ? (o.tu ? G.ton(conj(cible, u), sx) : `${conj(cible, u)} ${G.de(prenom(moi))}`)
        : `${conj(cible, u)} ${groupe(moi, t, o, true, true)}`;
      const etapes = [...roles(t.chemin, t.a, o), { id: cible, role: roleConj(cible, u, c) }];
      return { phrase: maj(phrase), etapes, sang: false };
    }
    // Parent de sang du conjoint d'un parent de sang
    for (const u of D.unions) {
      const [c1, c2] = u.conjoints; if (!P.has(c1) || !P.has(c2)) continue;
      for (const [r, s2] of [[c1, c2], [c2, c1]]) {
        const t = sang(moi, r); if (!t || sang(moi, s2)) continue;
        const v = sang(s2, cible); if (!v) continue;
        const score = t.a + t.b + v.a + v.b + 1;
        if (!best || score < best.score) best = { r, s2, t, v, score, u };
      }
    }
    if (best) {
      const { r, s2, t, v, u } = best;
      const nv = nomLien(v.a, v.b, sx, v.demi);
      // Conjoint de moi : « ancêtre de ton épouse Hélène » ; sinon « père de Hugo, époux de ta tante Colette »
      const appui = r === moi && o.tu ? `${G.ton(conj(s2, u), sexe(s2), true)} ${prenom(s2)}`
        : `${G.de(prenom(s2))}, ${conj(s2, u)} ${r === moi ? G.de(prenom(moi)) : groupe(moi, t, o, true, true)}`;
      const phrase = `${nv || G.vague(v.b === 0 ? 'ancetre' : v.a === 0 ? 'descendant' : 'parent', sx)} ${appui}`;
      const etapes = [...roles(t.chemin, t.a, o), { id: s2, role: roleConj(s2, u, r) }, ...roles(v.chemin, v.a, o, false).slice(1)];
      return { phrase: maj(phrase), etapes, sang: false };
    }
    return null;
  }
  return { lien, prenom, court: G.court };
}
