// Timeline of origins (Map view): spread of people by country then by region of birth. Module without dependencies, tested by tools/test_spread.mjs.
// born: [{ id, l }] (l = place of birth); places: D.places. From the largest to the smallest; the small shares are joined at the end.
// A country: { codes, n, regions }; a region: { keys: [[country, region]…], n, others } (others: number of regions joined, 0 otherwise).
const COUNTRY_SHARE = 0.01, REGION_SHARE = 0.015;
const byN = (a, b) => b.n - a.n;
function regroup(xs, threshold, fusion) {
  const smalls = xs.filter(x => x.n < threshold);
  return smalls.length > 1 && smalls.length < xs.length ? [...xs.filter(x => x.n >= threshold), fusion(smalls)] : xs;
}
const sumOf = xs => xs.reduce((a, x) => a + x.n, 0);
const gather = rs => ({ keys: rs.flatMap(r => r.keys), n: sumOf(rs), others: rs.reduce((a, r) => a + (r.others || 1), 0) });
export function restart(born, places) {
  const total = born.length, country = new Map();
  for (const { l } of born) {
    const { country: c, region = '' } = places[l], rs = country.get(c) || country.set(c, new Map()).get(c);
    rs.set(region, (rs.get(region) || 0) + 1);
  }
  const listEl = [...country].map(([c, rs]) => {
    const regions = [...rs].map(([r, n]) => ({ keys: [[c, r]], n, others: 0 })).sort(byN);
    return { codes: [c], n: sumOf(regions), regions: regroup(regions, total * REGION_SHARE, gather) };
  }).sort(byN);
  return regroup(listEl, total * COUNTRY_SHARE, ps => {
    const regions = ps.map(p => ({ keys: p.regions.flatMap(r => r.keys), n: p.n, others: 0 }));
    return { codes: ps.flatMap(p => p.codes), n: sumOf(ps), regions };
  });
}
// A country enlarged to full width (phone): only the regions large enough to carry their name stay alone
export function elaborate(country) {
  const threshold = country.n * 0.1, larges = country.regions.filter(r => !r.others && r.n >= threshold), remaining = country.regions.filter(r => !larges.includes(r));
  return remaining.length > 1 && larges.length ? [...larges, gather(remaining)] : country.regions;
}
// The person and all their ancestors
export function ancestorsOf(id, parentsOf) {
  const seen = new Set();
  (function climb(x) { if (seen.has(x)) return; seen.add(x); (parentsOf.get(x) || []).forEach(climb); })(id);
  return seen;
}
