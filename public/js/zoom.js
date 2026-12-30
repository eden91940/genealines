// Zoom : ce que partagent le plan, la vue Couples, la carte et la visionneuse de photos (test : node outils/tester_zoom.mjs).

// Pincer le pavé tactile arrive comme un Ctrl + molette à tout petits pas, que d3 multiplie par 10 ; un cran de vraie
// molette avec Ctrl devenait alors un bond de × 4. Le pas est borné : pavé inchangé, molette mesurée.
export const pasMolette = e => {
  const pas = -e.deltaY * (e.deltaMode === 1 ? .05 : e.deltaMode ? 1 : .002);
  return e.ctrlKey ? Math.max(-.3, Math.min(.3, pas * 10)) : pas;
};

// Page grossie par le navigateur (deux doigts ou pavé sur une fiche) : ces vues prennent tous les gestes, on ne pouvait plus
// revenir à la taille normale. Tant que la page est grossie, elles laissent donc pincer et glisser la page elle-même.
const VUES = '#plan, .vc-vue, #carte, .visionneuse', PAUSE_MS = 250;
export function rendrePage() {
  const v = window.visualViewport; if (!v) return;
  const grossie = () => v.scale > 1.01, suivre = () => document.documentElement.classList.toggle('page-grossie', grossie());
  v.addEventListener('resize', suivre); suivre();
  // Le geste entier va à la page, même quand elle retrouve sa taille en cours de route : la vue ne bouge pas dans la foulée
  let dernier = -Infinity, pourPage = false;
  const garder = e => {
    if (e.type === 'wheel') { if (e.timeStamp - dernier > PAUSE_MS) pourPage = grossie(); dernier = e.timeStamp; }
    else if (/^(touchstart|pointerdown)$/.test(e.type) && (e.touches ? e.touches.length === 1 : e.isPrimary)) pourPage = grossie();
    if (pourPage && (e.type === 'wheel' || e.touches || e.pointerType === 'touch') && e.target.closest?.(VUES)) e.stopPropagation();
  };
  for (const t of ['wheel', 'touchstart', 'touchmove', 'pointerdown', 'pointermove']) addEventListener(t, garder, { capture: true, passive: true });
}
