// Années de naissance : lues, approchées ou estimées. Partagé par le site et par
// outils/tester_annees.mjs (node). Un vivant n'a jamais d'année estimée ; la sienne, connue, compte s'il n'est pas masqué.
//
// Niveaux de certitude (repris partout dans l'affichage) :
//   'lu'      date de naissance ou de baptême exacte, dans les données ;
//   'approx'  date notée « ~AAAA » (âge déclaré dans un acte, recensement…) ;
//   'estime'  aucune date : année calculée ici à partir de la famille, avec sa raison.
//
// Estimation : on borne l'année par ce qui est sûr (enfants, parents, mariage, décès), puis on part de la
// meilleure piste (mariage, premier enfant, conjoint, décès, parents) qu'on ramène dans les bornes.

import { trad } from './langue.js';
import { masque } from './vivants.js';

export const ECART = { min: 15, pere: 30, mere: 27, maxPere: 65, maxMere: 48, mariH: 27, mariF: 23 };

// « 1877-06-20 » → { y: 1877, q: '' } ; « <1877 » → { y: 1877, q: '<' } ; rien → null
export function lireDate(e) {
  const m = String(e?.date || '').match(/^([~<>]?)\s*(\d{4})/);
  return m ? { y: +m[2], q: m[1] } : null;
}

export function estimerAnnees(D) {
  const P = new Map(D.personnes.map(p => [p.id, p]));
  const parentsDe = new Map(), enfantsDe = new Map(), unionsDe = new Map();
  for (const u of D.unions) {
    for (const c of u.conjoints) { if (!unionsDe.has(c)) unionsDe.set(c, []); unionsDe.get(c).push(u); }
    for (const e of u.enfants || []) {
      parentsDe.set(e, u.conjoints.filter(x => P.has(x)));
      for (const c of u.conjoints) { if (!enfantsDe.has(c)) enfantsDe.set(c, []); enfantsDe.get(c).push(e); }
    }
  }
  const res = new Map();
  // 1. Années lues ou approchées
  for (const p of D.personnes) {
    if (masque(p)) continue;
    const d = lireDate(p.naissance) || lireDate(p.bapteme);
    if (d && !d.q) res.set(p.id, { annee: d.y, niveau: 'lu' });
    else if (d && d.q === '~') res.set(p.id, { annee: d.y, niveau: 'approx', raison: p.naissance?.note || '' });
  }
  // 2. Estimations, par passes successives (une estimation en appuie une autre)
  const fixes = new Set(res.keys());
  const an = id => res.get(id)?.annee;
  for (let passe = 0; passe < 12; passe++) {
    let change = false;
    for (const p of D.personnes) {
      if (p.vivant || fixes.has(p.id)) continue;
      const F = p.sexe === 'F';
      let lo = -Infinity, hi = Infinity; const pistes = [];
      const enf = (enfantsDe.get(p.id) || []).filter(x => an(x) != null).map(x => an(x));
      if (enf.length) {
        const a = Math.min(...enf), b = Math.max(...enf);
        hi = Math.min(hi, a - ECART.min); lo = Math.max(lo, b - (F ? ECART.maxMere : ECART.maxPere));
        pistes.push([2, a - (F ? ECART.mere : ECART.pere), trad('son premier enfant connu, né en {0}', a)]);
      }
      const par = (parentsDe.get(p.id) || []).filter(x => an(x) != null).map(x => an(x));
      if (par.length) lo = Math.max(lo, Math.max(...par) + ECART.min);
      const dc = lireDate(p.deces) || lireDate(p.inhumation);
      if (dc) {
        if (dc.q === '<') hi = Math.min(hi, dc.y);
        else if (dc.q === '>') lo = Math.max(lo, dc.y - 100);
        else { hi = Math.min(hi, dc.y); lo = Math.max(lo, dc.y - 100); }
        const age = parseInt(p.deces?.age, 10);
        if (!dc.q && age > 0) pistes.push([0, dc.y - age, trad('son âge au décès ({0} ans en {1})', age, dc.y)]);
      }
      for (const u of unionsDe.get(p.id) || []) {
        const m = lireDate(u.mariage);
        if (m && !m.q) { lo = Math.max(lo, m.y - 70); hi = Math.min(hi, m.y - 14);
          pistes.push([1, m.y - (F ? ECART.mariF : ECART.mariH), trad('son mariage en {0}', m.y)]); }
        for (const c of u.conjoints) if (c !== p.id && res.get(c) && res.get(c).niveau !== 'estime')
          pistes.push([3, res.get(c).annee + (F ? 3 : -3), trad('l\'année de naissance de {0}', F ? trad('son mari') : trad('sa femme'))]);
      }
      if (dc && !dc.q && !pistes.some(x => x[0] === 0)) pistes.push([4, dc.y - 60, trad('son décès en {0}', dc.y)]);
      if (par.length) pistes.push([5, Math.max(...par) + 30, trad('la naissance de ses parents')]);
      if (!pistes.length) continue;
      // Meilleure piste : âge au décès, mariage, premier enfant, conjoint, décès, parents ; puis ramenée dans les bornes
      pistes.sort((a, b) => a[0] - b[0]);
      let [, y, raison] = pistes[0];
      const conflit = lo > hi;
      if (!conflit) y = Math.min(hi, Math.max(lo, y));
      else y = Math.round((lo + hi) / 2);
      y = Math.round(y);
      const ancien = res.get(p.id);
      if (!ancien || ancien.annee !== y) { res.set(p.id, { annee: y, niveau: 'estime', raison, conflit }); change = true; }
    }
    if (!change) break;
  }
  return res;
}

// Incohérences de dates entre parents et enfants (années lues, approchées ou estimées)
export function incoherences(D, annees = estimerAnnees(D)) {
  const P = new Map(D.personnes.map(p => [p.id, p])), out = [];
  for (const u of D.unions) for (const e of u.enfants || []) for (const c of u.conjoints) {
    const a = annees.get(c), b = annees.get(e); if (!a || !b || !P.has(c)) continue;
    const ecart = b.annee - a.annee, F = P.get(c).sexe === 'F';
    if (ecart < ECART.min || ecart > (F ? ECART.maxMere + 2 : ECART.maxPere + 5))
      out.push({ parent: c, enfant: e, ecart, niveaux: `${a.niveau}/${b.niveau}` });
    const dc = lireDate(P.get(c).deces);
    if (dc && !dc.q && !F && b.niveau === 'lu' && b.annee > dc.y + 1) out.push({ parent: c, enfant: e, ecart, motif: trad('naissance après la mort du père ({0})', dc.y) });
    if (dc && !dc.q && F && b.niveau === 'lu' && b.annee > dc.y) out.push({ parent: c, enfant: e, ecart, motif: trad('naissance après la mort de la mère ({0})', dc.y) });
  }
  return out;
}
