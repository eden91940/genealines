import { trad } from './langue.js';
import { masque } from './vivants.js';
import { pasMolette } from './zoom.js';
// Photos d'une personne (« photos » dans famille.json), partagées par les fiches et le Diaporama.
// Un vivant : seulement s'il a donné son accord (« accordPhotos ») et si l'arbre ne masque pas les vivants ; seuls les fichiers du dossier img/personnes sont acceptés.
const CHEMIN = /^img\/personnes\/[a-z0-9-]+\.jpg$/;
const montrable = p => !masque(p) && (!p.vivant || p.accordPhotos === true), valides = l => (l || []).filter(f => CHEMIN.test(f.fichier || ''));
export const photosDe = p => montrable(p) ? valides(p.photos) : [];
// Photos d'un couple (« photos » d'une union), montrées à son mariage : seulement si celles de chacun des deux peuvent l'être
export const photosUnion = (u, conjoints) => conjoints.length && conjoints.every(montrable) ? valides(u.photos) : [];

// Vignette d'une tuile (vue Couples) : le plus grand rectangle calé dans l'angle haut droit d'une tuile W × H, à m px
// des bords, sans toucher le texte. lignes : [{ droite, haut, bas }] depuis l'angle haut gauche ; du carré au portrait 4:5.
export function placerVignette(lignes, W, H, m = 5, ecart = 5) {
  let mieux = null;
  // La photo s'arrête au-dessus d'une ligne, ou descend jusqu'en bas ; les lignes qu'elle côtoie bornent sa largeur
  for (const bas of [H - m, ...lignes.map(l => l.haut - 1)]) {
    const place = W - m - Math.max(m, ...lignes.filter(l => l.haut < bas && l.bas > m).map(l => l.droite + ecart));
    const l = Math.min(place, bas - m), h = Math.min(bas - m, l * 1.25);
    if (l > 0 && h > 0 && (!mieux || l * h > mieux.l * mieux.h)) mieux = { l, h };
  }
  return mieux;
}

// Visionneuse : la photo en grand, sa légende, sa date et sa source. ← → pour passer de l'une à l'autre, Échap pour fermer.
// Molette, pavé, deux doigts ou double-clic : la photo seule grossit, puis se déplace ; la page et le plan derrière ne bougent pas (d3, chargé par arbre.html).
// textes(photo) → { titre, sous } en texte simple
export function ouvrirVisionneuse(photos, depart, textes) {
  let i = depart;
  const d = document.createElement('dialog'), n = photos.length, chevron = t => `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="${t}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  d.className = 'visionneuse'; d.setAttribute('aria-label', trad('Photo agrandie'));
  d.innerHTML = `<figure><img alt=""><figcaption aria-live="polite"><b></b><span></span></figcaption></figure>
    ${n > 1 ? `<button type="button" class="v-prec" aria-label="${trad('Photo précédente')}">${chevron('M15 5l-7 7 7 7')}</button><button type="button" class="v-suiv" aria-label="${trad('Photo suivante')}">${chevron('M9 5l7 7-7 7')}</button>` : ''}
    <button type="button" class="v-fermer" aria-label="${trad('Fermer la photo')}">${chevron('M6 6l12 12M18 6L6 18')}</button>`;
  const im = d.querySelector('img'), boite = d3.select(d);
  const montrer = () => { const t = textes(photos[i]); boite.call(zoom.transform, d3.zoomIdentity); im.src = photos[i].fichier; im.alt = t.titre;
    d.querySelector('b').textContent = t.titre; d.querySelector('figcaption span').textContent = [t.sous, n > 1 ? trad('{0} sur {1}', i + 1, n) : ''].filter(Boolean).join(' · '); };
  // Sur chaque axe : la photo garde sa place d'origine tant qu'elle tient à l'écran, puis le couvre d'un bord à l'autre
  const caler = (t, k, o, taille, W) => { const l = k * taille; return (l > W ? Math.max(W - l, Math.min(0, t + k * o)) : W > taille ? o * (W - l) / (W - taille) : 0) - k * o; };
  const zoom = d3.zoom().scaleExtent([1, 6]).clickDistance(5).wheelDelta(pasMolette)
    .filter(e => !e.button && (e.type === 'wheel' || !e.ctrlKey && !e.target.closest('button')))
    .constrain(({ x, y, k }) => k === 1 ? d3.zoomIdentity : d3.zoomIdentity.translate(caler(x, k, im.offsetLeft, im.offsetWidth, d.clientWidth), caler(y, k, im.offsetTop, im.offsetHeight, d.clientHeight)).scale(k))
    .on('zoom', ({ transform: t }) => { im.style.transformOrigin = `${-im.offsetLeft}px ${-im.offsetTop}px`; im.style.transform = t.k === 1 ? '' : `translate(${t.x}px,${t.y}px) scale(${t.k})`; d.classList.toggle('agrandie', t.k > 1); });
  // Double-clic ou double appui (d3 passe alors l'événement tactile) : agrandir à cet endroit, ou revenir à la taille de départ
  let bascule = -Infinity;
  boite.call(zoom).on('dblclick.zoom', e => {
    if (e.target.closest('button') || e.timeStamp - bascule < 400) return;
    bascule = e.timeStamp; e.preventDefault();
    if (d3.zoomTransform(d).k > 1) boite.call(zoom.transform, d3.zoomIdentity); else boite.call(zoom.scaleTo, 2.5, d3.pointer(e.changedTouches?.[0] || e, d));
  });
  // Safari sur Mac : le pavé envoie ses propres événements, sans molette
  let k0 = 1;
  if (!navigator.maxTouchPoints) for (const type of ['gesturestart', 'gesturechange']) d.addEventListener(type, e => {
    e.preventDefault(); if (type === 'gesturestart') k0 = d3.zoomTransform(d).k; else boite.call(zoom.scaleTo, k0 * e.scale, d3.pointer(e, d)); });
  const recaler = () => boite.call(zoom.scaleBy, 1); addEventListener('resize', recaler);
  const aller = pas => { i = (i + pas + n) % n; montrer(); };
  d.addEventListener('click', e => { if (e.target.closest('.v-prec')) aller(-1); else if (e.target.closest('.v-suiv')) aller(1); else if (!e.target.closest('figure')) d.close(); });
  // Les touches restent à la visionneuse : Échap ne doit pas fermer aussi la fiche, ni les flèches déplacer le plan
  d.addEventListener('keydown', e => { e.stopPropagation(); if (n > 1 && e.key === 'ArrowLeft') aller(-1); else if (n > 1 && e.key === 'ArrowRight') aller(1); });
  d.addEventListener('close', () => { removeEventListener('resize', recaler); d.remove(); });
  document.body.append(d); montrer(); d.showModal();
}
