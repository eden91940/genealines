// Choix de la langue : un bouton à drapeau (accueil, arbre, diaporama), qui ouvre la liste des langues (langues.js). Style : css/langue.css.
import { changerLangue, langue, trad } from './langue.js';
import { LANGUES } from './langues.js';
const drapeau = l => `<svg class="drapeau" viewBox="0 0 24 16" width="24" height="16" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${LANGUES[l].drapeau}</svg>`;

// Pose le bouton juste avant ou après un élément de l'en-tête (ou : 'beforebegin', 'afterend')
export function poserChoixLangue(repere, ou) {
  const boite = document.createElement('div'), titre = `${trad('Changer de langue')} (${LANGUES[langue].nom})`;
  boite.className = 'langue';
  boite.innerHTML = `<button type="button" class="langue-bouton" aria-expanded="false" aria-controls="langues" aria-label="${titre}" title="${titre}">${drapeau(langue)}<span>${langue.toUpperCase()}</span>
      <svg class="langue-fleche" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="m2 3.5 3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <ul id="langues" hidden>${Object.entries(LANGUES).map(([l, { nom }]) => `<li><button type="button" lang="${l}" data-langue="${l}"${l === langue ? ' aria-current="true"' : ''}>${drapeau(l)}<span>${nom}</span></button></li>`).join('')}</ul>`;
  const bouton = boite.querySelector('.langue-bouton'), liste = boite.querySelector('ul'), choix = [...liste.querySelectorAll('button')];
  const ouvrir = o => { liste.hidden = !o; bouton.setAttribute('aria-expanded', o); };
  bouton.onclick = () => { ouvrir(liste.hidden); if (!liste.hidden) liste.querySelector('[aria-current]').focus({ preventScroll: true }); };
  liste.onclick = e => { const b = e.target.closest('[data-langue]'); if (b) { ouvrir(false); bouton.focus(); changerLangue(b.dataset.langue); } };
  // Les touches restent à la liste : Échap ne ferme pas aussi la fiche, les flèches ne changent pas de récit
  boite.addEventListener('keydown', e => {
    if (liste.hidden) return;
    const pas = { ArrowDown: 1, ArrowUp: -1 }[e.key], i = choix.indexOf(document.activeElement);
    if (e.key === 'Escape') { ouvrir(false); bouton.focus(); } else if (pas) choix[(i + pas + choix.length) % choix.length].focus();
    if (e.key !== 'Tab') e.stopPropagation();
    if (pas || e.key === 'Escape') e.preventDefault();
  });
  boite.addEventListener('focusout', e => { if (e.relatedTarget && !boite.contains(e.relatedTarget)) ouvrir(false); });
  document.addEventListener('pointerdown', e => { if (!boite.contains(e.target)) ouvrir(false); }, true);
  repere.insertAdjacentElement(ou, boite);
}
