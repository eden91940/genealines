// Arrivée depuis un autre arbre : l'écran de correspondance (js/correspondance.js) reste posé pendant le chargement.
// Script simple, chargé en tête du corps de arbre.html, avant tout affichage.
(function () { try {
  var c = JSON.parse(sessionStorage.getItem('arbre.correspondance')); sessionStorage.removeItem('arbre.correspondance');
  if (!c || Date.now() - c.t > 15000 || location.pathname.split('/')[1] !== c.vers) return;
  var e = document.createElement('div'); e.className = 'corr arrivee'; e.innerHTML = c.html; document.body.appendChild(e);
} catch (x) { /* navigation privée */ } })();
