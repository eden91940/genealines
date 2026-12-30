// Privacy of the living. Module without dependencies, shared by the site and the tests.
// "living" says that a person is alive (their place on the chart, being spoken to directly); "hidden" says that their dates, places, marriages
// and stories are not shown. meta.hideLiving is false on a private site; any other value, or none, hides.
export function prepare(D) {
  const hide = D.meta?.hideLiving !== false;
  for (const p of D.people) p.isHidden = hide && !!p.living;
  return D;
}
// Unprepared profile: when in doubt, a living person is hidden
export const isHidden = p => p?.isHidden ?? !!p?.living;
