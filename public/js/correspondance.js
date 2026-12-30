// Correspondance : une personne présente dans deux arbres (« autreArbre » dans les données, même id des deux côtés) mène de l'un à l'autre.
//   lienArbre(p)   le passage de sa fiche ; pilule(p) son texte sur le plan ; icone(p) le bouton rond de sa tuile (Couples) ; partir(p) l'écran de correspondance, puis l'autre arbre
// L'écran part d'ici et finit dans l'autre page : arbre.html le repose avant tout affichage (sessionStorage « arbre.correspondance »).
// Si l'invitation n'ouvre pas l'autre arbre, le serveur répond par sa page d'entrée (entree.html), qui propose d'y revenir.
import { trad } from './langue.js';
import { cap, esc, nom } from './texte.js';
import { ARBRE } from './arbre.js';
import { titreFamilles } from './familles.js';
const CLE = 'arbre.correspondance', RETOUR = 'arbre.retour', DUREE = 1500;
const svg = (d, t = 20) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const FLECHE = svg('<path d="M4 12h16M13 5l7 7-7 7"/>', 18), cadenas = t => svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', t), CADENAS = cadenas(18),
  ECHANGE = svg('<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>', 14);

export function creerCorrespondance(D) {
  // Couleur de cet arbre : la ligne de sa racine
  const r = D.personnes.find(p => p.id === D.meta.racine), ici = D.meta.familles?.[r?.famille || r?.nom]?.couleur || '#b3bdc5';
  const infos = p => { const familles = p?.autreArbre && D.meta.autresArbres?.[p.autreArbre]?.familles; if (!familles) return null;
    const titre = Object.keys(familles).map(cap).join(', ');
    return { arbre: p.autreArbre, titre, noms: titreFamilles({ meta: { titre, familles } }), couleur: Object.values(familles)[0]?.couleur,
      adresse: `/${p.autreArbre}/arbre.html#plan/personne/${encodeURIComponent(p.id)}` }; };
  // Arbres ouverts à ce visiteur : les autres portent un cadenas. Sans réponse, pas de cadenas : le serveur décide de toute façon.
  let ouverts = null; const ferme = a => !!ouverts && !ouverts.includes(a);
  const marquer = e => { const f = ferme(e.dataset.arbre); e.classList.toggle('ferme', f); const s = e.querySelector('small'); if (s) s.textContent = f ? trad('Autre arbre, sur invitation') : trad('Correspondance'); };
  if (D.personnes.some(infos)) fetch('/acces/arbres').then(r => r.ok ? r.json() : null).then(d => { ouverts = d?.arbres.map(a => a.id) || null; document.querySelectorAll('.corresp,.vc-corr').forEach(marquer); }).catch(() => { /* pas de cadenas */ });

  const lienArbre = p => { const x = infos(p); if (!x) return ''; const f = ferme(x.arbre);
    return `<a class="corresp${f ? ' ferme' : ''}" data-arbre="${esc(x.arbre)}" href="${esc(x.adresse)}" title="${esc(trad('{0} est aussi dans cet arbre : y aller', p.prenom))}" style="--de:${esc(ici)};--vers:${esc(x.couleur)}"><i aria-hidden="true"></i><span><small>${f ? trad('Autre arbre, sur invitation') : trad('Correspondance')}</small><b>${x.noms}</b></span>${FLECHE}${CADENAS}</a>`; };
  // Dans l'angle bas droit de la tuile (x, y : son centre sur le coin)
  const icone = (p, x, y) => { const i = infos(p); if (!i) return ''; const t = esc(`${trad('Correspondance')}${trad(' : ')}${i.titre}. ${trad('{0} est aussi dans cet arbre : y aller', p.prenom)}`);
    return `<a class="vc-corr${ferme(i.arbre) ? ' ferme' : ''}" data-arbre="${esc(i.arbre)}" data-id="${esc(p.id)}" href="${esc(i.adresse)}" draggable="false" style="left:${x}px;top:${y}px" title="${t}" aria-label="${t}">${ECHANGE}${cadenas(14)}</a>`; };
  const pilule = p => { const x = infos(p); return x ? `⇄ ${x.titre}` : ''; };
  function partir(p) {
    const x = infos(p); if (!x || document.querySelector('.corr')) return;
    // Deux lignes, une gare commune : on arrive par la couleur de cet arbre, on repart par celle de l'autre
    const html = `<p class="corr-mot">${trad('Correspondance')}</p>
      <svg class="corr-plan" viewBox="0 0 320 96" aria-hidden="true"><path class="de" pathLength="1" style="--c:${esc(ici)}" d="M-1700 28H160"/><path class="a" pathLength="1" style="--c:${esc(x.couleur)}" d="M160 68H2020"/><rect x="146" y="14" width="28" height="68" rx="14"/></svg>
      <p class="corr-gare">${esc(nom(p))}</p><p class="corr-vers">${trad('Vers l\'arbre {0}', x.noms)}</p>`;
    try { sessionStorage.setItem(CLE, JSON.stringify({ vers: x.arbre, html, t: Date.now() })); sessionStorage.setItem(RETOUR, `/${ARBRE}/arbre.html${location.hash}`); } catch { /* navigation privée : l'autre page s'ouvre sans la fin de l'écran */ }
    const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const e = document.createElement('div'); e.className = 'corr'; e.setAttribute('role', 'status'); e.innerHTML = html; document.body.append(e);
    setTimeout(() => { location.href = x.adresse; }, calme ? 500 : DUREE);
  }
  // Un clic ordinaire passe par l'écran ; un nouvel onglet (Ctrl, molette) suit le lien
  const brancher = (racine, p) => racine.querySelectorAll('.corresp,.vc-corr').forEach(a => a.addEventListener('click', e => { e.stopPropagation(); if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); partir(p || D.personnes.find(q => q.id === a.dataset.id)); }));
  // Retour arrière : la page gardée en mémoire par le navigateur revient sans l'écran
  addEventListener('pageshow', e => { if (e.persisted) document.querySelector('.corr')?.remove(); });
  return { lienArbre, pilule, icone, partir, brancher };
}
// Fin du trajet : l'écran posé par arbre.html s'efface sur l'arbre dessiné
export function arriver() {
  const e = document.querySelector('.corr.arrivee'); if (!e) return;
  setTimeout(() => { e.classList.add('part'); setTimeout(() => e.remove(), 500); }, 350);
}
