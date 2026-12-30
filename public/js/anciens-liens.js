// L'arbre était à l'adresse de l'accueil : les liens déjà partagés (#chart/person/…, #/noel) mènent à sa page. Chargé en tête de index.html.
(function () {
  function suivre() {
    var h = location.hash;
    if (/^#(chart|couples|map|plan|carte)(\/|$)/.test(h)) location.replace('tree' + h);
    else if (/^#\/(noel|veillee|diaporama)/.test(h)) location.replace('slideshow');
  }
  suivre(); addEventListener('hashchange', suivre);
})();
