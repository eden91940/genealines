// The figures of the tree, in a panel: ages, first names, occupations (js/trades-view.js), families, travels. Counts: js/stats.js.
// Each screen has a name, kept in the address ("ages~records": screen~tab; "name.john", "group.siblings-u12": screen.what), and is a step of the browser history.
// Lines and Map: choosing a figure lights up its people. Couples: nothing is lit up; a person or a group of siblings brings the tree to them.
// createStatsView(site): site gives what this module borrows from js/site.js.
import { language, min1, tr, trN } from './language.js';
import { esc, fam, name } from './text.js';
import { FAR, figures } from './stats.js';
import { ALL, createTradesView } from './trades-view.js';

export const HOME = 'home';
const svg = (t, path, w = 2) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const ICONS = {
  ages: '<path d="M6 3h12M6 21h12M7.5 3v3.5L12 12l4.5-5.5V3M7.5 21v-3.5L12 12l4.5 5.5V21"/>', names: '<path d="M4 4h7.5l8.5 8.5-7.5 7.5L4 11.5z"/><circle cx="8.2" cy="8.2" r="1.2"/>',
  trades: '<rect x="2.5" y="7.5" width="19" height="13" rx="2.5"/><path d="M8.5 7.5V5A1.5 1.5 0 0 1 10 3.5h4A1.5 1.5 0 0 1 15.5 5v2.5M2.5 13h19"/>',
  families: '<circle cx="7" cy="6" r="3"/><circle cx="17" cy="6" r="3"/><path d="M7 9v3.5h10V9M12 12.5V15"/><circle cx="12" cy="18" r="3"/>',
  travels: '<circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="5.5" r="2.5"/><path d="M8 18.5h6.5a3.25 3.25 0 0 0 0-6.5h-5a3.25 3.25 0 0 1 0-6.5H16"/>',
};
const CHEVRON = svg(16, '<path d="M9 4.5l7.5 7.5L9 19.5"/>', 3), ARROW = svg(16, '<path d="M20.5 12H4M11 4.5L3.5 12l7.5 7.5"/>', 2.8);
// Numbers, lists and months in the visitor's language
const format = o => { const f = new Intl.NumberFormat(language, { maximumFractionDigits: 0, ...o }); return n => f.format(n); };
const years = format({ style: 'unit', unit: 'year', unitDisplay: 'long' }), km = format({ style: 'unit', unit: 'kilometer' }), percent = format({ style: 'percent' }), whole = format({});
const listing = new Intl.ListFormat(language, { type: 'conjunction' }), monthName = new Intl.DateTimeFormat(language, { month: 'long', timeZone: 'UTC' }), monthLetter = new Intl.DateTimeFormat(language, { month: 'narrow', timeZone: 'UTC' });
const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2001, i, 15)));
const aged = a => (a.approx ? '≈' : '') + years(a.n), share = (n, all) => all ? percent(n / all) : '';
const rankName = n => n < -2 ? tr('{0} generations down', -n) : { '-2': tr('Grandchildren'), '-1': tr('Children'), 0: tr('Same generation'), 1: tr('Parents'), 2: tr('Grandparents'), 3: tr('Great-grandparents') }[n] || tr('{0} generations up', n);
const DISTANCES = [tr('In the same place'), tr('Less than {0}', km(FAR[1])), ...[1, 2].map(i => tr('From {0} to {1}#distance', whole(FAR[i]), km(FAR[i + 1]))), tr('More than {0}', km(FAR[3]))];
const base = id => id.split('~')[0], screenOf = id => { const [b, tab] = id.split('~'), i = b.indexOf('.'); return { screen: i < 0 ? b : b.slice(0, i), what: i < 0 ? '' : b.slice(i + 1), tab }; };
const couple = cs => listing.format(cs.map(p => esc(name(p)))), people = n => trN(n, '{0} person', '{0} people', n);

export function createStatsView(site) {
  const { D, P, sheet, color, glyph, md, marker, tabList, viewIcon, viewNames } = site;
  // Whose figures: the whole family, or the ancestors of the chosen person (same words as the timeline of the map). gather: one first name for all the languages
  const choice = { reach: 'family', gather: true }, kept = new Map(); let from = null;
  const stats = () => { const k = [choice.reach, choice.gather, site.anchor()].join(); if (!kept.has(k)) kept.set(k, figures(D, site.anchor(), choice.reach === 'family' ? null : site.ancestors(), choice.gather)); return kept.get(k); };
  const reachHtml = () => { const w = site.reachWords(); return `<div class="o-choice" role="group" aria-label="${tr('Whose figures')}">${[['ancestors', w.anc], ['family', w.fam]].map(([k, t]) => `<button type="button" data-reach="${k}" aria-pressed="${choice.reach === k}"${k === 'family' || site.ancestors().size ? '' : ' disabled'}>${t}</button>`).join('')}</div>`; };

  // --- Back: a round arrow, always just left of the cross. It goes back in the history when the previous step is the right one, instead of adding one ---
  const go = s => s.t === 'o' ? trades.open(s.id, true) : open(s.id);
  function back(label, to) {
    const b = document.createElement('button'), t = tr('Back: {0}', label); b.type = 'button'; b.className = 's-back'; b.title = t; b.setAttribute('aria-label', t); b.innerHTML = ARROW;
    b.onclick = () => { const was = site.previous(); if (was?.t === to.t && base(was.id) === base(to.id)) history.back(); else go(to); };
    sheet.querySelector('.handle .close').before(b);
  }
  const trades = createTradesView({ ...site, choice, reachHtml, back: (label, to) => back(label, to || { t: 'x', id: HOME }) });

  // --- A screen ---
  function show(id, { title, up, reach = false, sentence = '', tabs, body, group, tab, light = group?.people }) {
    const og = tabs && tabList(`stats-${id}`, Object.fromEntries(tabs.map(t => [t[0], t[1]])), Object.fromEntries(tabs.map(t => [t[0], t[2] ? t[3] ?? true : 0])));
    const headEl = `<div class="ident-profile" style="--k:var(--ink)"><div class="f-rel">${reach ? reachHtml() : ''}</div><div class="f-roomy"><div class="f-name"><h2>${title}</h2></div>${sentence ? `<p class="s-sentence">${sentence}</p>` : ''}</div>
      <div class="f-tight" aria-hidden="true"><b>${title}</b></div>${og ? og.tabs : ''}</div>`;
    const seen = light && light.some(p => site.onChart(p.id)), views = group?.union ? ['chart', 'couples', 'map'] : ['chart', 'map'];
    const foot = light && (() => `<nav class="views2" aria-label="${tr('See these people in another view')}"><span>${tr('See in')}</span>${views.map(v =>
      `<button type="button" data-view="${v}"${v === 'chart' && !seen ? ` disabled title="${tr('Nobody to show in Lines')}"` : ''}>${viewIcon(v)}${v === site.view() ? tr('Fit to view') : viewNames[v]}</button>`).join('')}</nav>`);
    site.highlight(light?.length ? new Set(light.map(p => p.id)) : null);
    site.openSheet(og ? tabs.map(t => og.pan(t[0], t[2])).join('') : body, { headEl, foot, kindOf: `stats-${id}` });
    const all = [...sheet.querySelectorAll('[role="tab"]')], step = () => { const t = all.find(b => b.getAttribute('aria-selected') === 'true')?.dataset.tab; return id + (t ? `~${t}` : ''); };
    if (tab) all.find(b => b.dataset.tab === tab)?.click();
    let now = step(); site.selected('x', now);
    // Changing tab completes the step instead of adding one
    for (const b of all) for (const e of ['click', 'keydown']) b.addEventListener(e, () => { if (step() !== now) site.selected('x', now = step(), true); });
    if (light?.length) site.frame(group?.union); else site.redrawMap();
    if (up) back(up[0], { t: 'x', id: up[1] });
    sheet.querySelectorAll('[data-reach]').forEach(b => b.onclick = () => { choice.reach = b.dataset.reach; open(now); sheet.querySelector(`[data-reach="${choice.reach}"]`)?.focus(); });
    sheet.querySelectorAll('[data-gather]').forEach(b => b.onchange = () => { choice.gather = b.checked; open(now); sheet.querySelector('[data-gather]')?.focus(); });
    sheet.querySelectorAll('[data-person]').forEach(b => b.onclick = () => site.openPerson(b.dataset.person));
    sheet.querySelectorAll('[data-to]').forEach(b => {
      b.onclick = () => b.dataset.to === 'trades' ? trades.open(ALL) : open(b.dataset.to);
      // Hover: a preview on the chart, without moving anything
      const { screen, what } = screenOf(b.dataset.to), ps = screen === 'name' ? findName(what)?.people : screen === 'group' ? stats().groups.get(what)?.people : null; if (!ps?.length) return;
      b.onmouseenter = () => { if (site.view() === 'chart') site.highlight(new Set(ps.map(p => p.id))); };
      b.onmouseleave = () => { if (site.view() === 'chart' && b.isConnected) site.highlight(light?.length ? new Set(light.map(p => p.id)) : null); };
    });
  }
  const ages$ = tr('Ages'), names$ = tr('First names'), families$ = tr('Families'), travels$ = tr('Travels'), HOME_UP = [tr('Stats'), HOME];
  const dot = (p, size = 13, full) => glyph(p.sex, color(fam(p)), size, full);
  const gauge = (n, max) => `<span class="t-gauge" aria-hidden="true"><i style="width:${n ? Math.max(2, 100 * n / max) : 0}%"></i></span>`;
  const person = (p, text, right = '', title = esc(name(p))) => `<li><button type="button" class="s-person" data-person="${p.id}">${dot(p)}<span><b>${title}</b>${text ? `<small>${text}</small>` : ''}</span>${right ? `<strong>${right}</strong>` : ''}</button></li>`;
  const lived = p => { const y = (...es) => es.map(e => e?.date?.match(/\d{4}/)?.[0]).find(Boolean); return [y(p.birth, p.baptism), p.living ? '' : y(p.death, p.burial)].filter(Boolean).join('–'); };
  const list = xs => `<ol class="t-list">${xs.join('')}</ol>`, part = (title, xs, note = '') => xs.length ? `<section><h3 class="s-h">${title}</h3>${note}${list(xs)}</section>` : '', note = t => `<p class="t-intro">${t}</p>`;
  const row = (to, text, n, max, small = '') => `<li><button type="button" class="t-row" data-to="${esc(to)}"${n ? '' : ' disabled'}><span>${text}${small ? `<small>${small}</small>` : ''}</span>${md(n)}${gauge(n, max)}</button></li>`;
  const two = (w, m) => w == null || m == null ? '' : `<div class="s-two"><p><b>${whole(w)}</b> ${tr('years old for women')}</p><p><b>${whole(m)}</b> ${tr('years old for men')}</p></div>`;

  function home() {
    const r = stats(), t = trades.count(), oldest = r.ages[0], [n1, ...others] = r.names, job = t.trades[0], big = r.siblings[0], far = r.lives[0];
    const line = (to, title, value, text) => `<li><button type="button" class="s-line" data-to="${to}">${svg(22, ICONS[to], 1.8).replace('<svg', '<svg class="s-icon"')}<span class="s-title">${title}</span><span class="s-value">${value}</span>${CHEVRON}<span class="s-text">${text}</span></button></li>`;
    show(HOME, { title: tr('A few figures'), reach: true, body: `<ol class="s-lines">${[
      r.adults.length && line('ages', ages$, years(r.mean), `${tr('Average age at death, past the age of 15.')} ${tr('{0} lived {1}.', esc(name(oldest.p)), aged(oldest.age))}`),
      n1?.n > 1 && line('names', names$, esc(n1.name), others.length > 1 ? trN(n1.n, 'Given to {0} person, ahead of {1}.', 'Given to {0} people, ahead of {1}.', n1.n, listing.format(others.slice(0, 2).map(x => esc(x.name)))) : ''),
      job && line('trades', tr('Occupations'), t.trades.length, tr('The most common: {0} ({1}).', esc(min1(job.name)), people(job.n))),
      big && line('families', families$, trN(big.n, '{0} child', '{0} children', big.n), tr('The largest group of siblings, the children of {0}.', couple(big.cs))),
      far && line('travels', travels$, km(far.km), `${tr('The furthest from their birthplace: {0}.', esc(name(far.p)))} ${tr('{0} died where they were born.', share(r.lifeBands[0].length, r.lives.length))}`),
    ].filter(Boolean).join('')}</ol>` });
  }

  // --- Ages ---
  function ages(tab) {
    const r = stats(); if (!r.adults.length) return home();
    const byRank = `<p class="s-legend"><span><i></i>${tr('Average age, past 15')}</span><span><u></u>${tr('The oldest')}</span></p>${list(r.generations.map(g => `<li><button type="button" class="s-gen" data-to="generation.${g.rank}"><span><b>${rankName(g.rank)}</b>${g.from ? `<small>${g.from === g.to ? tr('born in {0}', g.from) : tr('born from {0} to {1}', g.from, g.to)}</small>` : ''}</span><strong>${years(g.mean)}</strong>
      <span class="s-axis" aria-hidden="true"><i style="width:${Math.min(100, g.mean)}%"></i><u style="left:${Math.min(100, g.oldest.age.n)}%"></u></span><small class="s-best">${esc(name(g.oldest.p))}, ${aged(g.oldest.age)}</small></button></li>`))}`;
    const records = part(tr('The oldest people'), r.ages.slice(0, 10).map(x => person(x.p, lived(x.p), aged(x.age))))
      + (r.young ? `<section><h3 class="s-h">${tr('Died before 15')}</h3>${note(`${trN(r.young, '{0} known child.', '{0} known children.', r.young)} ${tr('Many others are probably missing: they are harder to find in the registers.')}`)}</section>` : '');
    const w = r.weddings, wed = (w.length ? `<section><h3 class="s-h">${tr('Age at marriage')}</h3>${two(r.brides, r.grooms)}${list([person(w[0].p, tr('The youngest'), aged(w[0].age)), ...(w.length > 1 ? [person(w.at(-1).p, tr('The oldest'), aged(w.at(-1).age))] : [])])}</section>` : '')
      + part(tr('The longest marriages'), r.marriages.slice(0, 5).map(x => person(x.cs[0], `${x.from}–${x.to}`, aged(x.age), couple(x.cs))));
    show('ages', { title: ages$, up: HOME_UP, reach: true, tab,
      sentence: `${tr('{0} on average.', years(r.mean))} ${r.women != null && r.men != null ? tr('Women lived {0} and men {1}, leaving out the children who died before 15.', years(r.women), years(r.men)) : ''}`,
      tabs: [['generations', tr('Generations'), byRank, r.generations.length], ['records', tr('Records#ages'), records], ['marriages', tr('Marriages'), wed]] });
  }
  function generation(n) {
    const g = stats().generations.find(x => x.rank === n); if (!g) return ages();
    show(`generation.${n}`, { title: rankName(n), up: [ages$, 'ages~generations'], light: g.all.map(x => x.p),
      sentence: `${tr('{0} on average.', years(g.mean))} ${g.from ? (g.from === g.to ? tr('Born in {0}.', g.from) : tr('Born from {0} to {1}.', g.from, g.to)) : ''}`, body: list(g.all.map(x => person(x.p, lived(x.p), aged(x.age)))) });
  }

  // --- First names ---
  // The address may come from the other choice of "Gather the languages"
  const findName = k => stats().names.find(t => t.key === k) || stats().names.find(t => t.forms.some(([w]) => w.toLowerCase() === k));
  function firstNames(tab) {
    const r = stats(), several = r.names.filter(t => t.n > 1), once = r.names.filter(t => t.n === 1), top = r.names.slice(0, 3); if (!top.length) return home();
    const often = `<label class="s-check"><input type="checkbox" data-gather${choice.gather ? ' checked' : ''}> ${tr('Gather the languages')} <span>John, Jean, Giovanni</span></label>
      ${list(several.slice(0, 40).map(t => row(`name.${t.key}`, esc(t.name), t.n, several[0].n, t.forms.length > 1 ? t.forms.slice(0, 4).map(([w]) => esc(w)).join(', ') : '')))}
      ${once.length ? `<section><h3 class="s-h">${tr('Given only once')} ${md(once.length)}</h3><p class="s-once">${once.map(t => `<button type="button" data-person="${t.people[0].id}">${esc(t.name)}</button>`).join(', ')}</p></section>` : ''}`;
    const ranked = [...r.namesByRank].sort((a, b) => a[0] - b[0]).map(([n, m]) => [n, [...m].filter(([, ps]) => ps.length > 1).sort((a, b) => b[1].length - a[1].length).slice(0, 3)]).filter(([, xs]) => xs.length);
    const byRank = ranked.length ? `${note(tr('The three most common first names of each generation.'))}<ol class="s-ranks">${ranked.map(([n, xs]) => `<li><b>${rankName(n)}</b><div>${xs.map(([t, ps]) => `<button type="button" data-to="name.${esc(t.key)}">${esc(t.name)} ${md(ps.length)}</button>`).join('')}</div></li>`).join('')}</ol>` : '';
    const lines = r.names.filter(t => t.line.length).sort((a, b) => b.line.length - a.line.length || b.n - a.n), handed = r.names.reduce((s, t) => s + t.handed, 0);
    const down = lines.length ? `${note(trN(handed, '{0} person has the first name of a parent or grandparent.', '{0} people have the first name of a parent or grandparent.', handed))}${list(lines.map(t => { const ps = t.line.map(id => P.get(id));
      return `<li><button type="button" class="t-handed" data-to="name.${esc(t.key)}~line"><span class="t-beads" aria-hidden="true">${ps.map(p => dot(p, 13, true)).join('<i></i>')}</span><b>${esc(t.name)}, ${trN(ps.length, '{0} generation', '{0} generations', ps.length)}</b><span>${tr('From {0} to {1}', esc(name(ps[0])), esc(name(ps.at(-1))))}</span></button></li>`; }))}` : '';
    show('names', { title: trN(r.names.length, '{0} first name', '{0} first names', r.names.length), up: HOME_UP, reach: true, tab,
      sentence: top.length > 2 ? tr('{0}: these three name {1} of {2} people.', listing.format(top.map(t => esc(t.name))), share(top.reduce((s, t) => s + t.n, 0), r.named), r.named) : '',
      tabs: [['often', tr('Most common'), often], ['generations', tr('Generations'), byRank], ['line', tr('Handed down'), down, lines.length]] });
  }
  function firstName(k, tab) {
    const t = findName(k); if (!t) return firstNames();
    const men = t.n - t.women, who = [men && trN(men, '{0} man', '{0} men', men), t.women && trN(t.women, '{0} woman', '{0} women', t.women)].filter(Boolean).join(', ');
    show(`name.${t.key}`, { title: esc(t.name), up: [names$, 'names'], light: t.people, tab,
      sentence: `${who}.${t.handed ? ` ${trN(t.handed, '{0} has it from a parent or grandparent.', '{0} have it from a parent or grandparent.', t.handed)}` : ''}${t.forms.length > 1 ? ` ${tr('In the records: {0}.', t.forms.map(([w, n]) => `${esc(w)} ${md(n)}`).join(', '))}` : ''}`,
      tabs: [['folk', tr('People'), list(t.people.map(p => person(p, lived(p)))), t.n], ['line', tr('From parent to child'), t.line.length ? list(t.line.map(id => person(P.get(id), lived(P.get(id))))) : '', t.line.length]] });
  }

  // --- Families ---
  // Twelve months: the number above, the initial below, the highest in a stronger shade
  function year(title, key, xs) {
    const ns = xs.map(x => x.length), all = ns.reduce((a, b) => a + b, 0), max = Math.max(...ns), min = Math.min(...ns), which = v => listing.format(MONTHS.filter((_, i) => ns[i] === v).map(m => monthName.format(m))); if (!all) return '';
    return `<section><h3 class="s-h">${title}</h3>${note(tr('Most often in {0} ({1} out of {2}), least often in {3} ({4}).', which(max), max, all, which(min), min))}<div class="s-months">${ns.map((n, i) =>
      `<button type="button" data-to="group.${key}-${i}" aria-label="${monthName.format(MONTHS[i])}: ${n}"${n ? '' : ' disabled'}${n === max ? ' class="top"' : ''}><span>${n}</span><i style="height:${n ? Math.max(3, 64 * n / max) : 1}px"></i><small>${monthLetter.format(MONTHS[i])}</small></button>`).join('')}</div></section>`;
  }
  function families(tab) {
    const r = stats(), big = r.siblings[0], weddings = r.wedIn.flat().length, both = r.mothers != null && r.fathers != null;
    const siblings = part(tr('The largest groups of siblings'), r.siblings.slice(0, 8).map(x => row(`group.${x.key}`, couple(x.cs), x.n, big.n)))
      + part(tr('Twins'), r.twins.map(t => { const es = [...t.es].sort((a, b) => /^\(/.test(a.firstName) - /^\(/.test(b.firstName)); return person(es[0], tr('Born in {0}, children of {1}', t.year, couple(t.cs)), '', listing.format(es.map(e => esc(e.firstName || '?')))); }));
    const late = (title, xs) => part(title, xs.map(x => person(x.p, tr('At the birth of {0}', esc(x.child.firstName || '?')), aged(x.age))));
    const parents = (r.parents ? `<section><h3 class="s-h">${tr('Age at the first child')}</h3>${two(r.mothers, r.fathers)}${note(tr('From the first known child of {0} parents. An older child still to be found would lower these ages.', r.parents))}</section>` : '')
      + late(tr('The oldest mothers'), r.late('F')) + late(tr('The oldest fathers'), r.late('M'));
    const seasons = year(tr('Marriages'), 'wed', r.wedIn) + (weddings > 30 && r.wedIn[11].length + r.wedIn[2].length < weddings / 10 ? note(tr('The Church discouraged weddings during Advent and Lent, which probably explains the quiet December and March.')) : '') + year(tr('Births'), 'born', r.bornIn);
    if (!siblings && !parents && !seasons) return home();
    show('families', { title: families$, up: HOME_UP, reach: true, tab,
      sentence: [big && tr('{0}, the children of {1}.', trN(big.n, '{0} child', '{0} children', big.n), couple(big.cs)), both && tr('The first child comes at about {0} for women and {1} for men.', years(r.mothers), years(r.fathers))].filter(Boolean).join(' '),
      tabs: [['siblings', tr('Siblings'), siblings], ['parents', tr('Parents'), parents], ['seasons', tr('Seasons'), seasons]] });
  }

  // --- Travels ---
  function travels(tab) {
    const r = stats(), where = (a, b) => tr('From {0} to {1}', esc(D.places[a].name), esc(D.places[b].name)); if (!r.lives.length && !r.pairs.length) return home();
    const bands = (key, xs, all) => { const max = Math.max(...xs.map(x => x.length)); return list(xs.map((x, i) => row(`group.${key}-${i}`, DISTANCES[i], x.length, max, share(x.length, all)))); };
    const lives = r.lives.length ? `<section><h3 class="s-h">${tr('From the birthplace to the place of death')}</h3>${bands('life', r.lifeBands, r.lives.length)}</section>${part(tr('The furthest'), r.lives.filter(x => x.km >= 1).slice(0, 6).map(x => person(x.p, where(x.from, x.to), km(x.km))))}` : '';
    const pairs = r.pairs.length ? `<section><h3 class="s-h">${tr('Between the birthplaces of the spouses')}</h3>${bands('couple', r.pairBands, r.pairs.length)}</section>${part(tr('The couples from furthest apart'), r.pairs.filter(x => x.km >= 1).slice(0, 5).map(x => person(x.cs[0], listing.format([x.from, x.to].map(l => esc(D.places[l].name))), km(x.km), couple(x.cs))))}` : '';
    const near = r.pairBands[0].length + r.pairBands[1].length;
    show('travels', { title: travels$, up: HOME_UP, reach: true, tab,
      sentence: [r.lives.length && tr('{0} died where they were born.', share(r.lifeBands[0].length, r.lives.length)), r.pairs.length && tr('{0} of spouses were born less than {1} from each other.', share(near, r.pairs.length), km(FAR[1]))].filter(Boolean).join(' '),
      tabs: [['lives', tr('Lives'), lives], ['spouses', tr('Spouses'), pairs], ['places', tr('Places'), r.places.length ? list(r.places.slice(0, 20).map(x => row(`group.${x.key}`, esc(x.name), x.n, r.places[0].n))) : '', r.places.length]] });
  }

  // People behind a figure of the families or the travels
  function group(key) {
    const g = stats().groups.get(key), [kind, i] = [key.split('-')[0], +key.split('-')[1]]; if (!g) return home();
    const month = () => monthName.format(MONTHS[i]), weddings = trN(g.n, '{0} marriage', '{0} marriages', g.n), couples = trN(g.n, '{0} couple', '{0} couples', g.n);
    const { title, up, sentence = people(g.n) } = {
      siblings: () => ({ title: trN(g.n, '{0} child', '{0} children', g.n), up: 'families~siblings', sentence: tr('The parents, {0}, then their children.', couple(g.cs || [])) }),
      born: () => ({ title: tr('Born in {0}#month', month()), up: 'families~seasons' }), wed: () => ({ title: tr('Married in {0}#month', month()), up: 'families~seasons', sentence: weddings }),
      life: () => ({ title: DISTANCES[i], up: 'travels~lives', sentence: `${tr('From the birthplace to the place of death')}${tr(': ')}${people(g.n)}.` }), couple: () => ({ title: DISTANCES[i], up: 'travels~spouses', sentence: `${tr('Between the birthplaces of the spouses')}${tr(': ')}${couples}.` }),
      place: () => ({ title: esc(g.name), up: 'travels~places', sentence: tr('Born or baptised here: {0}.', people(g.n)) }),
    }[kind]();
    show(`group.${key}`, { title, up: [up.startsWith('families') ? families$ : travels$, up], sentence, group: g, body: list(g.people.map(p => person(p, lived(p)))) });
  }

  function open(id) {
    const { screen, what, tab } = screenOf(id);
    ({ ages: () => ages(tab), generation: () => generation(+what), names: () => firstNames(tab), name: () => firstName(what, tab), families: () => families(tab), travels: () => travels(tab), group: () => group(what) }[screen] || home)();
  }

  // Ways in: at the end of the bars of the chart and of the couples, and on the map
  const buttons = [...document.querySelectorAll('.vc-ctl'), document.body].map(parent => {
    const b = document.createElement('button'), onMap = parent === document.body; b.type = 'button'; if (onMap) b.id = 'stats-map'; b.title = tr('Ages, first names, occupations, families and travels'); b.setAttribute('aria-label', b.title);
    b.innerHTML = `${svg(17, '<path d="M5 20v-7M12 20V4M19 20v-11"/>', 2.4)}<span class="txt stats-txt">${tr('Stats')}</span>`;
    b.onclick = () => site.selection() ? site.closeSheet() : home();
    if (!onMap) parent.insertAdjacentHTML('beforeend', '<span class="sep"></span>'); parent.append(b); return b;
  });
  return {
    open, trades,
    // Couples: the group of siblings on screen, to which the tree goes (its union)
    union: () => { const s = site.selection(), x = s?.t === 'x' && screenOf(s.id); return x?.screen === 'group' ? stats().groups.get(x.what)?.union : null; },
    // The person opened from a figure or an occupation: their profile offers the way back
    comesFrom: (id, step) => { from = { id, step, title: sheet.querySelector('.f-name h2')?.textContent || tr('Stats') }; },
    wireProfile: id => { trades.wireProfile(id); if (from?.id !== id) from = null; else back(from.title, from.step); },
    refresh: () => buttons.forEach(b => b.classList.toggle('on', !!site.selection())),
  };
}
