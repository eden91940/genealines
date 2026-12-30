// Zoom: what the chart, the Couples view, the map and the photo viewer share (test: node tools/test_zoom.mjs).

// Pinching the trackpad arrives as a Ctrl + wheel in very small steps, which d3 multiplies by 10; a notch of a real
// wheel with Ctrl then became a jump of × 4. The step is bounded: trackpad unchanged, wheel measured.
export const wheelStep = e => {
  const step = -e.deltaY * (e.deltaMode === 1 ? .05 : e.deltaMode ? 1 : .002);
  return e.ctrlKey ? Math.max(-.3, Math.min(.3, step * 10)) : step;
};

// Page zoomed by the browser (two fingers or trackpad on a profile): these views take all the gestures, and there was no way
// back to the normal size. So as long as the page is zoomed, they let the page itself be pinched and dragged.
const VIEWS = '#chart, .vc-view, #map, .viewer', PAUSE_MS = 250;
export function renderPage() {
  const v = window.visualViewport; if (!v) return;
  const magnified = () => v.scale > 1.01, follow = () => document.documentElement.classList.toggle('page-magnified', magnified());
  v.addEventListener('resize', follow); follow();
  // The whole gesture goes to the page, even when it gets its size back on the way: the view does not move along
  let lastOne = -Infinity, forPage = false;
  const keepItem = e => {
    if (e.type === 'wheel') { if (e.timeStamp - lastOne > PAUSE_MS) forPage = magnified(); lastOne = e.timeStamp; }
    else if (/^(touchstart|pointerdown)$/.test(e.type) && (e.touches ? e.touches.length === 1 : e.isPrimary)) forPage = magnified();
    if (forPage && (e.type === 'wheel' || e.touches || e.pointerType === 'touch') && e.target.closest?.(VIEWS)) e.stopPropagation();
  };
  for (const t of ['wheel', 'touchstart', 'touchmove', 'pointerdown', 'pointermove']) addEventListener(t, keepItem, { capture: true, passive: true });
}
