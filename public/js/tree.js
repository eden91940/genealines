// The tree shown: the first part of the address (/valmont-keller/…). Its data, and the person chosen on this device.
import { translateFamily } from './language.js';
import { prepare } from './living.js';
export const TREE = location.pathname.match(/^\/([a-z0-9-]+)\//)?.[1] || '';
export const readJson = async () => {
  const r = await fetch('data/family.json', { cache: 'no-cache' }); if (!r.ok) throw new Error(`Tree data: ${r.status}`);
  return await translateFamily(prepare(await r.json()));
};
// Tree still empty: only the home page has something to say. The endless promise stops the page during the redirect.
export async function loadTree() {
  const D = await readJson(); if (D.people.length) return D;
  location.replace('./'); return new Promise(() => {});
}
// "Who are you?": one choice per tree (localStorage, nothing is sent). The "arbre.moi" keys ({ id, tu }) are those from before version 2.0.0: still read.
const KEY = `genealines.me.${TREE}`;
export function readMe() {
  try {
    const m = JSON.parse(localStorage.getItem(KEY) ?? localStorage.getItem(`arbre.moi.${TREE}`) ?? localStorage.getItem('arbre.moi'));
    return m && 'tu' in m ? { id: m.id, you: m.tu } : m && 'visite' in m ? { tour: true } : m;
  } catch { return null; }
}
// Nothing chosen here: the person set by the invitation (/admin), if they are in this tree. A choice made on the device comes first.
export async function findMe(D) {
  const m = readMe(), find = id => D.people.find(p => p.id === id); if (m && (!m.id || find(m.id))) return m;
  try {
    const r = await fetch('/access/trees', { signal: AbortSignal.timeout(3000) }), p = r.ok && ((await r.json()).people || []).map(find).find(Boolean);
    if (p) { const n = { id: p.id, you: !!p.living }; saveMe(n); return n; }
  } catch { /* no answer: the question is asked */ }
  return m;
}
export function saveMe(m) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* private browsing: the choice holds for this visit */ } }
