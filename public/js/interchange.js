// Interchange: a person present in two trees ("otherTree" in the data, same id on both sides) leads from one to the other.
//   treeLink(p)   the crossing in their profile; pill(p) its text on the chart; icon(p) the round button of their tile (Couples); leave(p) the interchange screen, then the other tree
// The screen leaves from here and ends in the other page: tree.html puts it back before anything is shown (sessionStorage "genealines.interchange").
// If the invitation does not open the other tree, the server answers with its entry page (entry.html), which offers to come back.
import { tr } from './language.js';
import { cap, esc, name } from './text.js';
import { TREE } from './tree.js';
import { familiesTitle } from './families.js';
const KEY = 'genealines.interchange', BACK = 'genealines.back', DURATION = 1500;
const svg = (d, t = 20) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ARROW = svg('<path d="M4 12h16M13 5l7 7-7 7"/>', 18), padlock = t => svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', t), PADLOCK = padlock(18),
  SWAP = svg('<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>', 14);

export function createInterchange(D) {
  // Colour of this tree: the line of its root
  const r = D.people.find(p => p.id === D.meta.root), here = D.meta.families?.[r?.family || r?.surname]?.color || '#b3bdc5';
  const info = p => { const families = p?.otherTree && D.meta.otherTrees?.[p.otherTree]?.families; if (!families) return null;
    const title = Object.keys(families).map(cap).join(', ');
    return { tree: p.otherTree, title, names: familiesTitle({ meta: { title, families } }), color: Object.values(families)[0]?.color,
      address: `/${p.otherTree}/tree#chart/person/${encodeURIComponent(p.id)}` }; };
  // Trees open to this visitor: the others carry a padlock. Without an answer, no padlock: the server decides anyway.
  let opened = null; const isClosed = a => !!opened && !opened.includes(a);
  const markIt = e => { const f = isClosed(e.dataset.tree); e.classList.toggle('isClosed', f); const s = e.querySelector('small'); if (s) s.textContent = f ? tr('Another tree, by invitation') : tr('Connection'); };
  if (D.people.some(info)) fetch('/access/trees').then(r => r.ok ? r.json() : null).then(d => { opened = d?.trees.map(a => a.id) || null; document.querySelectorAll('.corresp,.vc-corr').forEach(markIt); }).catch(() => { /* no padlock */ });

  const treeLink = p => { const x = info(p); if (!x) return ''; const f = isClosed(x.tree);
    return `<a class="corresp${f ? ' isClosed' : ''}" data-tree="${esc(x.tree)}" href="${esc(x.address)}" title="${esc(tr('{0} is also in this tree: go there', p.firstName))}" style="--de:${esc(here)};--to:${esc(x.color)}"><i aria-hidden="true"></i><span><small>${f ? tr('Another tree, by invitation') : tr('Connection')}</small><b>${x.names}</b></span>${ARROW}${PADLOCK}</a>`; };
  // In the bottom right corner of the tile (x, y: its centre on the corner)
  const icon = (p, x, y) => { const i = info(p); if (!i) return ''; const t = esc(`${tr('Connection')}${tr(': ')}${i.title}. ${tr('{0} is also in this tree: go there', p.firstName)}`);
    return `<a class="vc-corr${isClosed(i.tree) ? ' isClosed' : ''}" data-tree="${esc(i.tree)}" data-id="${esc(p.id)}" href="${esc(i.address)}" draggable="false" style="left:${x}px;top:${y}px" title="${t}" aria-label="${t}">${SWAP}${padlock(14)}</a>`; };
  const pill = p => { const x = info(p); return x ? `⇄ ${x.title}` : ''; };
  function leave(p) {
    const x = info(p); if (!x || document.querySelector('.corr')) return;
    // Two lines, one shared station: arriving in the colour of this tree, leaving in that of the other
    const html = `<p class="corr-word">${tr('Connection')}</p>
      <svg class="corr-chart" viewBox="0 0 320 96" aria-hidden="true"><path class="from" pathLength="1" style="--c:${esc(here)}" d="M-1700 28H160"/><path class="a" pathLength="1" style="--c:${esc(x.color)}" d="M160 68H2020"/><rect x="146" y="14" width="28" height="68" rx="14"/></svg>
      <p class="corr-station">${esc(name(p))}</p><p class="corr-to">${tr('To the {0} tree', x.names)}</p>`;
    try { sessionStorage.setItem(KEY, JSON.stringify({ to: x.tree, html, t: Date.now() })); sessionStorage.setItem(BACK, `/${TREE}/tree${location.hash}`); } catch { /* private browsing: the other page opens without the end of the screen */ }
    const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const e = document.createElement('div'); e.className = 'corr'; e.setAttribute('role', 'status'); e.innerHTML = html; document.body.append(e);
    setTimeout(() => { location.href = x.address; }, still ? 500 : DURATION);
  }
  // An ordinary click goes through the screen; a new tab (Ctrl, wheel) follows the link
  const wire = (root, p) => root.querySelectorAll('.corresp,.vc-corr').forEach(a => a.addEventListener('click', e => { e.stopPropagation(); if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); leave(p || D.people.find(q => q.id === a.dataset.id)); }));
  // Going back: the page kept in memory by the browser returns without the screen
  addEventListener('pageshow', e => { if (e.persisted) document.querySelector('.corr')?.remove(); });
  return { treeLink, pill, icon, leave, wire };
}
// End of the journey: the screen put by tree.html fades over the drawn tree
export function arriveAt() {
  const e = document.querySelector('.corr.arrival'); if (!e) return;
  setTimeout(() => { e.classList.add('part'); setTimeout(() => e.remove(), 500); }, 350);
}
