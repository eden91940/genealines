// Les familles de l'arbre en titre (meta.titre, « Valmont, Aubrac, Keller, Delorme ») : page d'accueil, diaporama et « Qui es-tu ? ».
// Chaque nom est souligné de la couleur de sa ligne sur le plan ; un titre qui n'est pas une liste de familles reste un simple texte.
import { trad, tradN } from './langue.js';
import { esc } from './texte.js';
export function titreFamilles(D) {
  return (D.meta.titre || trad('Arbre généalogique')).split(/,\s*/).map(n => {
    const c = D.meta.familles?.[n.toUpperCase()]?.couleur;
    return c ? `<span class="nf" style="--nf:${esc(c)}">${esc(n)}</span>` : esc(n);
  }).join(', ');
}
export const compter = (n, f) => `${tradN(n, '{0} personne', '{0} personnes', n)}, ${tradN(f, '{0} famille', '{0} familles', f)}`;
