// Help page, "Stats": what each subject of the figures holds, one stage per tab of its screen (js/stats-view.js), with the figures of the tree shown.
// Same form as "I'd like to…": q, the subject; e, its stages; s, what the small phone shows; to, the address of the screen in the tree.
import { language, tr } from './language.js';
import { esc, name } from './text.js';
import { figures } from './stats.js';
import { census } from './trades.js';
import { GROUP_NAMES } from './trades-view.js';

export function statsTasks(D, YEARS, { toolbar, z, lines }) {
  const r = figures(D, D.meta.root), jobs = census(D, null, YEARS);
  const first = p => (p.firstName || '?').split(/[\s,]/)[0], pair = cs => esc(cs.map(first).join(' & ')), byLine = xs => xs.filter(t => t.line.length).sort((a, b) => b.line.length - a.line.length);
  const unit = u => { const f = new Intl.NumberFormat(language, { style: 'unit', unit: u, maximumFractionDigits: 0 }); return n => f.format(n); }, km = unit('kilometer');
  // A screen: the name of the tab, then up to five lines with their gauge. Nothing known: empty lines
  const screen = (title, rows, max) => { const m = max ?? Math.max(1, ...rows.map(x => x[2] ?? 0)), xs = rows.length ? rows.slice(0, 5) : [['…'], ['…'], ['…']];
    return toolbar('chart') + z(`<strong>${title}</strong>${xs.map(([t, v = '', n]) => `<div class="ba"><span>${t}</span><b>${v}</b>${n == null ? '' : `<u><i style="width:${Math.max(3, 100 * n / m)}%"></i></u>`}</div>`).join('')}`, 'fig'); };
  const old = r.ages.map(x => [esc(name(x.p)), Math.round(x.age.n)]), chain = t => [esc(t.name), t.line.length, t.line.length];
  const span = g => !g.from ? '…' : g.from === g.to ? g.from : `${g.from}–${g.to}`;
  const season = r.wedIn.map(x => x.length), top = Math.max(1, ...season), letter = new Intl.DateTimeFormat(language, { month: 'narrow', timeZone: 'UTC' });
  const months = toolbar('chart') + z(`<strong>${tr('Marriages')}</strong><div class="mo">${season.map((n, i) => `<span><i style="height:${Math.max(2, 90 * n / top)}px"></i>${letter.format(new Date(Date.UTC(2001, i, 15)))}</span>`).join('')}</div>`, 'fig');
  const known = xs => xs.filter(x => x[1] != null).map(([t, n]) => [t, Math.round(n), n]);
  const group = r.siblings[0], folk = (group && r.groups.get(group.key)?.people || []).map(p => [esc(name(p))]);
  const button = `<span class="r pb here">${tr('Stats')}</span>`;
  return [
    { q: tr('Ages'), to: 'ages', e: [tr('Generations: how long people lived, from one generation to the next.'), tr('Records: those who lived longest.'), tr('Marriages: the age at the wedding, and the couples who stayed married longest.')],
      s: () => [screen(tr('Generations'), r.generations.map(g => [span(g), Math.round(g.mean), g.mean]), 100), screen(tr('Records#ages'), old), screen(tr('Marriages'), r.marriages.map(x => [pair(x.cs), Math.round(x.age.n)]))] },
    { q: tr('First names'), to: 'names', e: [tr('Most common: John, Jean and Giovanni count as one name, or separately if you prefer.'), tr('Generations: the favourite names of each period.'), tr('Handed down: the names children took from a parent or grandparent.')],
      s: () => [screen(tr('Most common'), r.names.map(t => [esc(t.name), t.n, t.n])), screen(tr('Generations'), r.generations.map(g => { const t = [...r.namesByRank.get(g.rank) || []].sort((a, b) => b[1].length - a[1].length)[0]; return t && [span(g), esc(t[0].name)]; }).filter(Boolean)), screen(tr('Handed down'), byLine(r.names).map(chain))] },
    { q: tr('Occupations'), to: 'trades', e: [tr('By number: from the most common trade to the rarest.'), tr('By field: the land, crafts, trade, transport…'), tr('Handed down: the trades that passed from parent to child.')],
      s: () => [screen(tr('By number'), jobs.trades.map(t => [esc(t.name), t.n, t.n])), screen(tr('By field'), jobs.groups.map(g => [GROUP_NAMES[g.key], g.n, g.n])), screen(tr('Handed down'), byLine(jobs.trades).map(chain))] },
    { q: tr('Families'), to: 'families', e: [tr('Siblings: the largest families, and the twins.'), tr('Parents: their age when their first child was born.'), tr('Seasons: the months of the weddings and the births.')],
      s: () => [screen(tr('Siblings'), r.siblings.map(x => [pair(x.cs), x.n, x.n])), screen(tr('Parents'), known([[tr('Mothers'), r.mothers], [tr('Fathers'), r.fathers]])), months] },
    { q: tr('Travels'), to: 'travels', e: [tr('Lives: how far people died from where they were born.'), tr('Spouses: how far apart the two were born.'), tr('Places: where the most people were born.')],
      s: () => [screen(tr('Lives'), r.lives.map(x => [esc(first(x.p)), km(x.km), x.km])), screen(tr('Spouses'), r.pairs.map(x => [pair(x.cs), km(x.km), x.km])), screen(tr('Places'), r.places.map(x => [esc(x.name), x.n, x.n]))] },
    { q: tr('Find your way in Stats'), to: 'home', e: [tr('The Stats button is in the three views, at the bottom.'), tr('At the top, choose the whole family or only the ancestors.'), tr('Tap a figure: its people light up in Lines and on the map. In Couples, the tree goes to the person or siblings you choose.'), tr('The round arrow goes back one step. The cross closes everything.')],
      s: () => { const choice = c => `<span class="o${c}"><b>${tr('Ancestors#title')}</b><b class="on">${tr('Family#title')}</b></span>`, panel = (x, i = '') => toolbar('chart') + z(`${x}${[tr('Ages'), tr('First names'), tr('Occupations')].map(t => `<div class="ba"><span>${t}</span><b>›</b></div>`).join('')}${i}`, 'fig');
        return [toolbar('chart') + z(lines + button), panel(choice(' here')), screen(group ? pair(group.cs) : tr('People'), folk), panel(`<span class="r ar here">←</span>`)]; } },
  ];
}
