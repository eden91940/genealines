// Arrival from another tree: the interchange screen (js/interchange.js) stays in place while loading.
// Plain script, loaded at the start of the body of tree.html, before anything is shown.
(function () { try {
  var c = JSON.parse(sessionStorage.getItem('genealines.interchange')); sessionStorage.removeItem('genealines.interchange');
  if (!c || Date.now() - c.t > 15000 || location.pathname.split('/')[1] !== c.to) return;
  var e = document.createElement('div'); e.className = 'corr arrival'; e.innerHTML = c.html; document.body.appendChild(e);
} catch (x) { /* private browsing */ } })();
