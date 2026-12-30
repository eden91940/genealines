// The tree used to be at the address of the home page: links already shared (#chart/person/…, #/noel) lead to its page. Loaded in the head of index.html.
(function () {
  function follow() {
    var h = location.hash;
    if (/^#(chart|couples|map|plan|carte)(\/|$)/.test(h)) location.replace('tree' + h);
    else if (/^#\/(noel|veillee|diaporama)/.test(h)) location.replace('slideshow');
  }
  follow(); addEventListener('hashchange', follow);
})();
