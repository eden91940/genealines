// L'arbre était à l'adresse de l'accueil : les liens déjà partagés (#plan/personne/…, #/noel) mènent à sa page. Chargé en tête de index.html.
(function () {
  function suivre() {
    var h = location.hash;
    if (/^#(plan|couples|carte)(\/|$)/.test(h)) location.replace('arbre.html' + h);
    else if (/^#\/(noel|veillee|diaporama)/.test(h)) location.replace('diaporama.html');
  }
  suivre(); addEventListener('hashchange', suivre);
})();
