// L'arbre affiché : le premier morceau de l'adresse (/valmont-keller/…). Ses données, et la personne choisie sur cet appareil.
import { traduireFamille } from './langue.js';
import { preparer } from './vivants.js';
export const ARBRE = location.pathname.match(/^\/([a-z0-9-]+)\//)?.[1] || '';
export const lireJson = async () => {
  const r = await fetch('data/famille.json', { cache: 'no-cache' }); if (!r.ok) throw new Error(`Données de l'arbre : ${r.status}`);
  return traduireFamille(preparer(await r.json()));
};
// Arbre encore vide : seul l'accueil a quelque chose à dire. La promesse sans fin arrête la page pendant le renvoi.
export async function chargerArbre() {
  const D = await lireJson(); if (D.personnes.length) return D;
  location.replace('./'); return new Promise(() => {});
}
// « Qui es-tu ? » : un choix par arbre (localStorage, rien n'est envoyé). « arbre.moi » : choix d'avant qu'il y ait plusieurs arbres.
const CLE = `arbre.moi.${ARBRE}`;
export function lireMoi() { try { return JSON.parse(localStorage.getItem(CLE) ?? localStorage.getItem('arbre.moi')); } catch { return null; } }
// Rien de choisi ici : la personne que l'invitation désigne (/admin), si elle est dans cet arbre. Un choix fait sur l'appareil passe avant.
export async function trouverMoi(D) {
  const m = lireMoi(), trouver = id => D.personnes.find(p => p.id === id); if (m && (!m.id || trouver(m.id))) return m;
  try {
    const r = await fetch('/acces/arbres', { signal: AbortSignal.timeout(3000) }), p = r.ok && ((await r.json()).personnes || []).map(trouver).find(Boolean);
    if (p) { const n = { id: p.id, tu: !!p.vivant }; garderMoi(n); return n; }
  } catch { /* pas de réponse : la question est posée */ }
  return m;
}
export function garderMoi(m) { try { localStorage.setItem(CLE, JSON.stringify(m)); } catch { /* navigation privée : le choix vaut pour cette visite */ } }
