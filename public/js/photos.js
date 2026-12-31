import { tr } from './language.js';
import { isHidden } from './living.js';
import { SEP, esc } from './text.js';
import { wheelStep } from './zoom.js';
// Photos of a person ("photos" in the data file), shared by the profiles and the slideshow.
// A living person: only if they gave their consent ("photoConsent") and if the tree does not hide the living; only files from the img/people folder are accepted.
const PATH = /^img\/people\/[a-z0-9-]+\.jpg$/;
const showable = p => !isHidden(p) && (!p.living || p.photoConsent === true), valids = l => (l || []).filter(f => PATH.test(f.file || ''));
export const photosOf = p => showable(p) ? valids(p.photos) : [];
// Photos of a couple ("photos" of a union), shown at their marriage: only if those of each of the two may be shown
export const unionPhotos = (u, partners) => partners.length && partners.every(showable) ? valids(u.photos) : [];

// Thumbnail of a tile (Couples view): the largest rectangle set in the top right corner of a W × H tile, m px
// from the edges, without touching the text. lines: [{ right, topY, bottom }] from the top left corner; from a square to a 4:5 portrait.
export function placeThumb(lines, W, H, m = 5, gap = 5) {
  let better = null;
  // The photo stops above a line, or goes down to the bottom; the lines beside it limit its width
  for (const bottom of [H - m, ...lines.map(l => l.topY - 1)]) {
    const place = W - m - Math.max(m, ...lines.filter(l => l.topY < bottom && l.bottom > m).map(l => l.right + gap));
    const l = Math.min(place, bottom - m), h = Math.min(bottom - m, l * 1.25);
    if (l > 0 && h > 0 && (!better || l * h > better.l * better.h)) better = { l, h };
  }
  return better;
}

// Viewer: the photo in full size, its caption, date and source. ← → to go from one to the next, Escape to close.
// Wheel, trackpad, two fingers or double-click: only the photo zooms, then moves; the page and the chart behind do not move (d3, loaded by tree.html).
// texts(photo) → { title, subText } in plain text
export function openViewer(photos, startId, texts) {
  let i = startId;
  const d = document.createElement('dialog'), n = photos.length, chevron = t => `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="${t}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  d.className = 'viewer'; d.setAttribute('aria-label', tr('Enlarged photo'));
  d.innerHTML = `<figure><img alt=""><figcaption aria-live="polite"><b></b><span></span></figcaption></figure>
    ${n > 1 ? `<button type="button" class="v-prev" aria-label="${tr('Previous photo')}">${chevron('M15 5l-7 7 7 7')}</button><button type="button" class="v-following" aria-label="${tr('Next photo')}">${chevron('M9 5l7 7-7 7')}</button>` : ''}
    <button type="button" class="v-close" aria-label="${tr('Close the photo')}">${chevron('M6 6l12 12M18 6L6 18')}</button>`;
  const im = d.querySelector('img'), box = d3.select(d);
  const reveal = () => { const t = texts(photos[i]); box.call(zoom.transform, d3.zoomIdentity); im.src = photos[i].file; im.alt = t.title;
    d.querySelector('b').textContent = t.title; d.querySelector('figcaption span').innerHTML = [esc(t.subText), n > 1 ? tr('{0} of {1}#count', i + 1, n) : ''].filter(Boolean).join(SEP); };
  // On each axis: the photo keeps its original place as long as it fits on screen, then covers it from edge to edge
  const align = (t, k, o, size, W) => { const l = k * size; return (l > W ? Math.max(W - l, Math.min(0, t + k * o)) : W > size ? o * (W - l) / (W - size) : 0) - k * o; };
  const zoom = d3.zoom().scaleExtent([1, 6]).clickDistance(5).wheelDelta(wheelStep)
    .filter(e => !e.button && (e.type === 'wheel' || !e.ctrlKey && !e.target.closest('button')))
    .constrain(({ x, y, k }) => k === 1 ? d3.zoomIdentity : d3.zoomIdentity.translate(align(x, k, im.offsetLeft, im.offsetWidth, d.clientWidth), align(y, k, im.offsetTop, im.offsetHeight, d.clientHeight)).scale(k))
    .on('zoom', ({ transform: t }) => { im.style.transformOrigin = `${-im.offsetLeft}px ${-im.offsetTop}px`; im.style.transform = t.k === 1 ? '' : `translate(${t.x}px,${t.y}px) scale(${t.k})`; d.classList.toggle('enlarged', t.k > 1); });
  // Double-click or double tap (d3 then passes the touch event): enlarge at that spot, or go back to the starting size
  let toggleBtn = -Infinity;
  box.call(zoom).on('dblclick.zoom', e => {
    if (e.target.closest('button') || e.timeStamp - toggleBtn < 400) return;
    toggleBtn = e.timeStamp; e.preventDefault();
    if (d3.zoomTransform(d).k > 1) box.call(zoom.transform, d3.zoomIdentity); else box.call(zoom.scaleTo, 2.5, d3.pointer(e.changedTouches?.[0] || e, d));
  });
  // Safari on Mac: the trackpad sends its own events, without a wheel
  let k0 = 1;
  if (!navigator.maxTouchPoints) for (const type of ['gesturestart', 'gesturechange']) d.addEventListener(type, e => {
    e.preventDefault(); if (type === 'gesturestart') k0 = d3.zoomTransform(d).k; else box.call(zoom.scaleTo, k0 * e.scale, d3.pointer(e, d)); });
  const realign = () => box.call(zoom.scaleBy, 1); addEventListener('resize', realign);
  const goTo = step => { i = (i + step + n) % n; reveal(); };
  d.addEventListener('click', e => { if (e.target.closest('.v-prev')) goTo(-1); else if (e.target.closest('.v-following')) goTo(1); else if (!e.target.closest('figure')) d.close(); });
  // The keys stay with the viewer: Escape must not also close the profile, nor the arrows move the chart
  d.addEventListener('keydown', e => { e.stopPropagation(); if (n > 1 && e.key === 'ArrowLeft') goTo(-1); else if (n > 1 && e.key === 'ArrowRight') goTo(1); });
  d.addEventListener('close', () => { removeEventListener('resize', realign); d.remove(); });
  document.body.append(d); reveal(); d.showModal();
}
