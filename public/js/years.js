// Years of birth: read, approximate or estimated. Shared by the site and by
// tools/test_years.mjs (node). A living person never has an estimated year; their own, when known, counts if they are not hidden.
//
// Levels of certainty (used throughout the display):
//   'read'       exact date of birth or baptism, in the data;
//   'approx'     date noted "~YYYY" (age stated in a record, census…);
//   'estimated'  no date: year computed here from the family, with its reason.
//
// Estimate: the year is bounded by what is certain (children, parents, marriage, death), then taken from the
// best clue (marriage, first child, spouse, death, parents) and brought back within the bounds.

import { tr } from './language.js';
import { isHidden } from './living.js';

export const GAP = { min: 15, father: 30, mother: 27, maxFather: 65, maxMother: 48, husbandH: 27, husbandF: 23 };

// "1877-06-20" → { y: 1877, q: '' }; "<1877" → { y: 1877, q: '<' }; nothing → null
export function readDate(e) {
  const m = String(e?.date || '').match(/^([~<>]?)\s*(\d{4})/);
  return m ? { y: +m[2], q: m[1] } : null;
}

export function estimateYears(D) {
  const P = new Map(D.people.map(p => [p.id, p]));
  const parentsOf = new Map(), childrenOf = new Map(), unionsOf = new Map();
  for (const u of D.unions) {
    for (const c of u.partners) { if (!unionsOf.has(c)) unionsOf.set(c, []); unionsOf.get(c).push(u); }
    for (const e of u.children || []) {
      parentsOf.set(e, u.partners.filter(x => P.has(x)));
      for (const c of u.partners) { if (!childrenOf.has(c)) childrenOf.set(c, []); childrenOf.get(c).push(e); }
    }
  }
  const res = new Map();
  // 1. Years read or approximate
  for (const p of D.people) {
    if (isHidden(p)) continue;
    const d = readDate(p.birth) || readDate(p.baptism);
    if (d && !d.q) res.set(p.id, { year: d.y, level: 'read' });
    else if (d && d.q === '~') res.set(p.id, { year: d.y, level: 'approx', reason: p.birth?.note || '' });
  }
  // 2. Estimates, in successive passes (one estimate supports another)
  const fixed = new Set(res.keys());
  const yr = id => res.get(id)?.year;
  for (let past = 0; past < 12; past++) {
    let change = false;
    for (const p of D.people) {
      if (p.living || fixed.has(p.id)) continue;
      const F = p.sex === 'F';
      let lo = -Infinity, hi = Infinity; const tracks = [];
      const enf = (childrenOf.get(p.id) || []).filter(x => yr(x) != null).map(x => yr(x));
      if (enf.length) {
        const a = Math.min(...enf), b = Math.max(...enf);
        hi = Math.min(hi, a - GAP.min); lo = Math.max(lo, b - (F ? GAP.maxMother : GAP.maxFather));
        tracks.push([2, a - (F ? GAP.mother : GAP.father), tr('first known child, born in {0}', a)]);
      }
      const by = (parentsOf.get(p.id) || []).filter(x => yr(x) != null).map(x => yr(x));
      if (by.length) lo = Math.max(lo, Math.max(...by) + GAP.min);
      const dc = readDate(p.death) || readDate(p.burial);
      if (dc) {
        if (dc.q === '<') hi = Math.min(hi, dc.y);
        else if (dc.q === '>') lo = Math.max(lo, dc.y - 100);
        else { hi = Math.min(hi, dc.y); lo = Math.max(lo, dc.y - 100); }
        const age = parseInt(p.death?.age, 10);
        if (!dc.q && age > 0) tracks.push([0, dc.y - age, tr('age at death ({0} in {1})', age, dc.y)]);
      }
      for (const u of unionsOf.get(p.id) || []) {
        const m = readDate(u.marriage);
        if (m && !m.q) { lo = Math.max(lo, m.y - 70); hi = Math.min(hi, m.y - 14);
          tracks.push([1, m.y - (F ? GAP.husbandF : GAP.husbandH), tr('marriage in {0}', m.y)]); }
        for (const c of u.partners) if (c !== p.id && res.get(c) && res.get(c).level !== 'estimated')
          tracks.push([3, res.get(c).year + (F ? 3 : -3), tr('year of birth of {0}', F ? tr('the husband') : tr('the wife'))]);
      }
      if (dc && !dc.q && !tracks.some(x => x[0] === 0)) tracks.push([4, dc.y - 60, tr('death in {0}', dc.y)]);
      if (by.length) tracks.push([5, Math.max(...by) + 30, tr('birth of the parents')]);
      if (!tracks.length) continue;
      // Best clue: age at death, marriage, first child, spouse, death, parents; then brought back within the bounds
      tracks.sort((a, b) => a[0] - b[0]);
      let [, y, reason] = tracks[0];
      const conflict = lo > hi;
      if (!conflict) y = Math.min(hi, Math.max(lo, y));
      else y = Math.round((lo + hi) / 2);
      y = Math.round(y);
      const old = res.get(p.id);
      if (!old || old.year !== y) { res.set(p.id, { year: y, level: 'estimated', reason, conflict }); change = true; }
    }
    if (!change) break;
  }
  return res;
}

// Inconsistent dates between parents and children (years read, approximate or estimated)
export function inconsistencies(D, years = estimateYears(D)) {
  const P = new Map(D.people.map(p => [p.id, p])), out = [];
  for (const u of D.unions) for (const e of u.children || []) for (const c of u.partners) {
    const a = years.get(c), b = years.get(e); if (!a || !b || !P.has(c)) continue;
    const gap = b.year - a.year, F = P.get(c).sex === 'F';
    if (gap < GAP.min || gap > (F ? GAP.maxMother + 2 : GAP.maxFather + 5))
      out.push({ parent: c, child: e, gap, levels: `${a.level}/${b.level}` });
    const dc = readDate(P.get(c).death);
    if (dc && !dc.q && !F && b.level === 'read' && b.year > dc.y + 1) out.push({ parent: c, child: e, gap, motive: tr('birth after the father\'s death ({0})', dc.y) });
    if (dc && !dc.q && F && b.level === 'read' && b.year > dc.y) out.push({ parent: c, child: e, gap, motive: tr('birth after the mother\'s death ({0})', dc.y) });
  }
  return out;
}
