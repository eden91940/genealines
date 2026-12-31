// The occupations of the tree (Chart and Map): a panel lists them, choosing one lights up its people. Counts and names: js/trades.js.
// createTradesView(site): site gives what this module borrows from js/site.js. The Couples view has no button: there, an occupation opens on the chart.
import { tr, trN } from './language.js';
import { esc, fam, name } from './text.js';
import { noAccent } from './search.js';
import { census, occupations, parts, read, tradeName } from './trades.js';

const ICON = t => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="7.5" width="19" height="13" rx="2.5"/><path d="M8.5 7.5V5a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 5v2.5M2.5 13h19M12 11.5v3"/></svg>`;
const GROUP_NAMES = {
  land: tr('The land'), vines: tr('Vines and wine'), herds: tr('Livestock'), craft: tr('Workshops and building sites'), trade: tr('Shops and inns'), home: tr('Household'),
  transport: tr('Rail, road and sea'), factory: tr('Mines and factories'), state: tr('State, army and church'), learning: tr('Learning, care and the arts'), property: tr('Landowners and burghers'), other: tr('Other occupations'),
};
const SEP = ' <span class="f-sep">·</span> ';
export const ALL = 'all';   // id of the whole list in the address: #chart/occupation/all

export function createTradesView(site) {
  const { D, P, YEARS, sheet, color, glyph, md, marker, tabList, viewIcon, viewNames } = site;
  // Reach: the whole family, or the ancestors of the chosen person (same words as the timeline of the map)
  let reach = 'family', from = null; const kept = new Map();
  const count = (r = reach) => { const k = r === 'family' ? r : site.anchor(); if (!kept.has(k)) kept.set(k, census(D, r === 'family' ? null : site.ancestors(), YEARS)); return kept.get(k); };
  const find = key => count().trades.find(t => t.key === key) || count('family').trades.find(t => t.key === key);
  const idsOf = t => new Set(t.people.map(x => x.p.id));
  const dot = (p, size, full) => glyph(p.sex, color(fam(p)), size, full);
  const yearOf = x => (x.read ? '' : '≈') + x.year;
  const period = t => !t.from ? '' : t.from.year === t.to.year ? yearOf(t.from) : `${yearOf(t.from)}–${yearOf(t.to)}`;
  const tile = t => esc(t.name);

  function openList() {
    const r = count(), max = r.trades[0]?.n || 1, several = r.trades.filter(t => t.n > 1), single = r.trades.filter(t => t.n === 1);
    const row = t => `<li><button type="button" class="t-row" data-trade="${esc(t.key)}"><span>${tile(t)}</span>${md(t.n)}<span class="t-gauge" aria-hidden="true"><i style="width:${Math.max(2, 100 * t.n / max)}%"></i></span></button></li>`;
    const byNumber = `${several.length ? `<section><ol class="t-list">${several.map(row).join('')}</ol></section>` : ''}
      ${single.length ? `<section><h3>${tr('One person only')}</h3><ol class="t-list t-single">${single.map(t => `<li><button type="button" data-trade="${esc(t.key)}"><b>${tile(t)}</b><span>${dot(t.people[0].p, 11)} ${esc(name(t.people[0].p))}</span></button></li>`).join('')}</ol></section>` : ''}`;
    const byField = r.groups.map(g => `<section><h3 class="t-group">${GROUP_NAMES[g.key]} ${md(g.n)}</h3><ol class="t-list">${g.trades.map(row).join('')}</ol></section>`).join('');
    const lines = r.trades.filter(t => t.line.length).sort((a, b) => b.line.length - a.line.length);
    const handed = lines.map(t => { const ps = t.line.map(id => P.get(id));
      return `<li><button type="button" class="t-handed" data-trade="${esc(t.key)}" data-line><span class="t-beads" aria-hidden="true">${ps.map(p => dot(p, 13, true)).join('<i></i>')}</span><b>${tile(t)}, ${trN(ps.length, '{0} generation', '{0} generations', ps.length)}</b><span>${tr('From {0} to {1}', esc(name(ps[0])), esc(name(ps.at(-1))))}</span></button></li>`; }).join('');
    const og = tabList('trades', { number: tr('By number'), field: tr('By field'), handed: tr('Handed down') }, { number: r.trades.length, field: r.groups.length, handed: lines.length });
    const dated = r.trades.flatMap(t => [t.from, t.to]).filter(Boolean).sort((a, b) => a.year - b.year), words = site.reachWords(), nAnc = count('ancestors').ids.size;
    const choice = (k, t, n) => `<button type="button" data-reach="${k}" aria-pressed="${reach === k}"${n ? '' : ' disabled'}>${t} ${md(n)}</button>`;
    const title = trN(r.trades.length, '{0} occupation', '{0} occupations', r.trades.length);
    const headEl = `<div class="ident-profile" style="--k:var(--ink)"><div class="f-rel"><div class="o-choice" role="group" aria-label="${tr('Whose occupations')}">${choice('ancestors', words.anc, nAnc)}${choice('family', words.fam, count('family').ids.size)}</div></div>
      <div class="f-roomy"><div class="f-name"><h2>${title}</h2></div><div class="f-landmarks"><div class="f-rep2">${marker(tr('People'), md(r.ids.size), tr('with a known occupation, out of {0}', r.total))}${marker(tr('Period'), md(dated.length ? period({ from: dated[0], to: dated.at(-1) }) : ''), '')}</div></div></div>
      <div class="f-tight" aria-hidden="true"><b>${title}</b></div>${og.tabs}</div>`;
    site.highlight(null);
    site.openSheet(og.pan('number', byNumber) + og.pan('field', byField) + og.pan('handed', `<ol class="t-list">${handed}</ol>`), { headEl, kindOf: 'trades' });
    site.selected(ALL);
    sheet.querySelectorAll('[data-reach]').forEach(b => b.onclick = () => { reach = b.dataset.reach; openList(); sheet.querySelector(`[data-reach="${reach}"]`).focus(); });
    sheet.querySelectorAll('[data-trade]').forEach(b => { const t = find(b.dataset.trade);
      b.onclick = () => { open(t.key); if ('line' in b.dataset) sheet.querySelector('[data-tab="line"]').click(); };
      // Hover: a preview on the chart, without moving anything
      b.onmouseenter = () => { if (site.view() === 'chart') site.highlight(idsOf(t)); };
      b.onmouseleave = () => { if (site.view() === 'chart' && b.isConnected) site.highlight(null); };
    });
  }

  function open(key) {
    const t = find(key); if (!t) return;
    if (site.view() === 'couples') site.switchTo('chart');
    const men = t.people.filter(x => x.p.sex === 'M').length, who = [men && trN(men, '{0} man', '{0} men', men), t.women && trN(t.women, '{0} woman', '{0} women', t.women)].filter(Boolean).join(', ');
    const born = new Map(); for (const x of t.people) { const l = site.birthPlace(x.p.id); if (l) born.set(l, (born.get(l) || 0) + 1); }
    const top = [...born].sort((a, b) => b[1] - a[1]).slice(0, 3);
    const block = (title, xs) => `<div class="f-occupations t-words"><small>${title}</small><p>${xs.join(SEP)}</p></div>`;
    const headEl = `<div class="ident-profile" style="--k:var(--ink)"><div class="f-rel"><button type="button" class="t-back" data-all>‹ ${tr('All occupations')}</button></div>
      <div class="f-roomy"><div class="f-name"><h2>${tile(t)}</h2></div><div class="f-landmarks"><div class="f-rep2">${marker(tr('People'), md(t.n), who)}${marker(tr('Period'), md(period(t)), '')}</div>
        ${t.words.length > 1 ? block(tr('Words of the records'), t.words.slice(0, 6).map(esc)) : ''}
        ${t.n > 1 && top.length ? block(tr('Where were they born?'), top.map(([l, n]) => `${esc(D.places[l].name)} ${md(n)}`)) : ''}</div></div>
      <div class="f-tight" aria-hidden="true"><b>${tile(t)}</b>${md(t.n)}</div>`;
    const row = x => `<li class="fact"><span class="f-yr">${x.year ? `<span class="date${x.read ? '' : ' estimated'}">${yearOf(x)}</span>` : '—'}</span><div><p class="f-t">${dot(x.p, 12)} <a href="#" data-id="${x.p.id}">${esc(name(x.p))}</a></p><span class="f-d">${esc(x.text)}</span></div></li>`;
    const line = t.line.map(id => { const p = P.get(id); return `<li style="--c:${color(fam(p))}">${dot(p, 16, true)}<div><a href="#" data-id="${id}">${esc(name(p))}</a><span class="f-d">${site.life(p)}</span></div></li>`; }).join('');
    const og = tabList('trade', { folk: tr('People'), line: tr('From parent to child') }, { folk: t.n, line: t.line.length });
    const onChart = t.people.some(x => site.onChart(x.p.id));
    const foot = () => `<nav class="views2" aria-label="${tr('See this occupation in another view')}"><span>${tr('See in')}</span>${['chart', 'map'].map(v =>
      `<button type="button" data-view="${v}"${v === 'chart' && !onChart ? ` disabled title="${tr('Nobody to show in Lines')}"` : ''}>${viewIcon(v)}${v === site.view() ? tr('Reframe') : viewNames[v]}</button>`).join('')}</nav>`;
    site.highlight(idsOf(t));
    site.openSheet(og.pan('folk', `<ol class="facts">${t.people.map(row).join('')}</ol>`)
      + og.pan('line', line && `<p class="t-intro">${tr('{0} generations in a row in this occupation.', t.line.length)}</p><ol class="t-line">${line}</ol>`), { headEl: `${headEl}${og.tabs}</div>`, foot, kindOf: 'trade' });
    sheet.querySelectorAll('a[data-id]').forEach(a => a.onclick = e => { e.preventDefault(); site.openPerson(a.dataset.id); });
    sheet.querySelector('[data-all]').onclick = openList;
    site.selected(t.key); site.frame();
  }

  // --- Profile of a person: each occupation leads to those who shared it ---
  const link = (t, text) => `<button type="button" class="t-link" data-trade="${esc(t.key)}" title="${esc(t.n > 1 ? tr('{0} people in the tree share this occupation', t.n) : tr('The only person in the tree with this occupation'))}">${esc(text)}<i>${t.n}</i></button>`;
  // Stages of the occupation of a person, in the language shown: → [{ html, yr }]
  function stages(p) {
    const said = occupations(p.occupation), source = occupations(p.occupationSource ?? p.occupation), mine = count('family').trades.filter(t => t.people.some(x => x.p.id === p.id));
    return said.map((s, i) => {
      const xs = parts(s.text), of = x => { const m = read(x)[0]; return m && mine.find(t => t.key === m.key); };
      if (xs.length > 1 && xs.some((x, j) => j % 2 === 0 && of(x))) { const done = new Set(); return { yr: s.yr, html: xs.map((x, j) => { const t = j % 2 === 0 && of(x); if (!t || done.has(t)) return esc(x); done.add(t); return link(t, x); }).join('') }; }
      const m = said.length === source.length && read(source[i].text)[0], t = m && mine.find(x => x.key === m.key);
      return { yr: s.yr, html: t ? link(t, s.text) : esc(s.text) };
    });
  }
  function wireProfile(id) {
    sheet.querySelectorAll('.t-link').forEach(b => b.onclick = () => { reach = 'family'; open(b.dataset.trade); });
    if (from?.id !== id) { from = null; return; }
    const b = document.createElement('button'); b.type = 'button'; b.className = 't-back'; b.textContent = `‹ ${find(from.key).name}`; b.onclick = () => open(from.key);
    sheet.querySelector('.ident-profile').prepend(b);
  }

  // Search: the start of a word of the name, or of the words of the records
  function search(v) {
    const words = v.split(/[\s,]+/).filter(Boolean); if (v.length < 3 || /\d/.test(v)) return [];
    return count('family').trades.filter(t => { const xs = noAccent([tradeName(t), tradeName(t, true), ...t.words].join(' ')).split(/[^\p{L}]+/u); return words.every(w => xs.some(x => x.startsWith(w))); }).slice(0, 3);
  }

  // Ways in: at the end of the bar of the chart, and on the map. None if the tree gives no occupation.
  const buttons = [];
  if (count('family').trades.length) for (const [parent, id] of [[document.getElementById('ctl-chart'), ''], [document.body, 'trades-map']]) {
    const b = document.createElement('button'); b.type = 'button'; b.id = id; if (!id) b.removeAttribute('id'); b.title = tr('The occupations of the family'); b.setAttribute('aria-label', b.title);
    b.innerHTML = `${ICON(17)}<span class="txt trades-txt">${tr('Occupations')}</span>`;
    b.onclick = () => { if (site.selection() === ALL) site.closeSheet(); else openList(); };
    if (!id) parent.insertAdjacentHTML('beforeend', '<span class="sep"></span>'); parent.append(b); buttons.push(b);
  }
  return {
    open: key => key === ALL ? openList() : (reach = 'family', open(key)), exists: key => key === ALL ? buttons.length > 0 : !!find(key), find, stages, wireProfile, search, icon: ICON,
    // The person opened from an occupation: their profile offers the way back
    comesFrom: (id, key) => { from = { id, key }; },
    refresh: () => buttons.forEach(b => b.classList.toggle('on', !!site.selection())),
  };
}
