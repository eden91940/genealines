// Page d'aide : « Les trois vues » (une petite famille de l'arbre passe du Plan aux Couples et à la Carte), « Lire une fiche »
// (js/aide-fiche.js) et « Je voudrais… » (six questions, trois étapes chacune). La visite guidée, elle, se passe dans l'arbre (js/visite.js).
// Conception : docs/superpowers/specs/2026-12-29-aide-et-visite-design.md
import { langue, trad } from './langue.js';
import { QUAL, cap, couleurDe, esc, fam } from './texte.js';
import { chargerArbre } from './arbre.js';
import { poserFond } from './fond-carte.js';
import { familleExemple } from './exemple.js';
import { afficherFiche } from './aide-fiche.js';
import { estimerAnnees, lireDate } from './annees.js';
import { DEPOT, VERSION } from './version.js';
import * as ici from './version-site.js';
const D = await chargerArbre(), F = familleExemple(D, p => p.surnom && !/\s/.test(p.surnom) ? p.surnom : (p.prenom || '')), ANNEES = estimerAnnees(D);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ic = (d, t = 20) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  plan: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  couples: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  carte: '<path d="M9 4 3 6.5v13L9 17l6 3 6-2.5v-13L15 7z"/><path d="M9 4v13M15 7v13"/>',
  maison: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 8.6V21h13V8.6"/>', loupe: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.6-4.6"/>',
  croix: '<path d="M6 6l12 12M18 6 6 18"/>', enveloppe: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
};
// Nom, adresse, ce qu'on y voit, comment le lire, bouton, signes
const VUES = {
  plan: { nom: trad('Plan'), h: '#chart', quoi: trad('Toute la famille d\'un coup'), lire: trad('Une couleur par famille, toi tout en bas.'), ouvrir: trad('Ouvrir le Plan'),
    signes: [['f', trad('femme')], ['h', trad('homme')], ['t', trad('frères et sœurs')], ['e', trad('année estimée')], ['q', trad('à vérifier'), '?']] },
  couples: { nom: trad('Couples'), h: '#couples', quoi: trad('Qui est l\'enfant de qui'), lire: trad('Les parents en haut, les enfants en bas.'), ouvrir: trad('Ouvrir les Couples'),
    signes: [['f', trad('femme')], ['h', trad('homme')], ['p', trad('personnes à afficher'), '+12'], ['q', trad('à vérifier'), '?']] },
  carte: { nom: trad('Carte'), h: '#map', quoi: trad('Où ils ont vécu'), lire: trad('Un trait va des parents à leurs enfants.'), ouvrir: trad('Ouvrir la Carte'),
    signes: [['c', trad('événements au même endroit'), '4'], ['l', trad('trajet d\'une famille')], ['m', trad('mariage'), '⚭']] },
};
const RYTHME = 2200;         // ms par étape, dans « Je voudrais… »
const RYTHME_FICHE = 3200;   // ms par étape, dans « Lire une fiche » : plus de texte à lire
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const couleur = couleurDe(D);
// Un doute reste un doute : « v. 1850 » ; une borne (« avant 1926 ») ne compte pas comme année de mort
const an = p => { const x = lireDate(p.naissance) || lireDate(p.bapteme), y = lireDate(p.deces), a = ANNEES.get(p.id)?.annee; const de = x ? (QUAL[x.q] || '') + x.y : a ? `≈${a}` : ''; return y && !y.q ? `${de}–${y.y}` : de; };
const G = (F?.gens || []).map(g => ({ ...g, nom: g.p.surnom && !/\s/.test(g.p.surnom) ? g.p.surnom : g.p.prenom, c: couleur(fam(g.p)), an: an(g.p) })), qui = id => G.find(g => g.id === id);
const LIEU = l => D.lieux[l]?.nom || '';

// --- La famille, dans ses trois vues ---
let obs = null;
function scene(el, dire) {
  let v = 'plan', sel = null, carte = null, groupes = [], cle = '';
  el.innerHTML = `<div class="fond" aria-hidden="true"></div><svg aria-hidden="true"></svg>${G.map(g => `<button type="button" class="n ${g.p.sexe === 'F' ? 'f' : 'h'}" data-n="${esc(g.id)}" style="--c:${g.c}" aria-label="${esc(`${g.nom} ${cap(g.p.nom || '')}`)}"><span class="lab">${esc(g.nom)}<small>${esc(g.an)}</small></span><span class="tui">${esc(g.nom)}<small>${esc(g.an)}</small></span></button>`).join('')}<div class="pts"></div>`;
  const svg = $('svg', el), long = Math.max(...G.map(g => g.nom.length));
  const trait = (d, k, e = 7) => `<path d="${d}" fill="none" stroke="${k}" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round"/>`;
  // D'une gare à la ligne de son enfant, par un coude arrondi ; k : hauteur du coude
  const coude = (a, h, b, f, k) => { const s = Math.sign(b - a) || 1, r = Math.min(12, Math.abs(b - a) / 2, k - h, f - k); return `M${a} ${h}V${k - r}Q${a} ${k} ${a + s * r} ${k}H${b - s * r}Q${b} ${k} ${b} ${k + r}V${f}`; };
  function dessinerCarte(W, H) {
    if (!window.L) return;
    if (!carte) { carte = L.map($('.fond', el), { zoomControl: false, attributionControl: false, keyboard: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, zoomSnap: 0.25, fadeAnimation: false }).setView([46, 6], 5); poserFond(carte); }
    const LL = l => [D.lieux[l].lat, D.lieux[l].lon], ls = [...new Set(G.map(g => g.lieu).filter(Boolean))]; if (!ls.length) return;
    carte.invalidateSize({ pan: false }); carte.fitBounds(ls.map(LL), { paddingTopLeft: [50, 40], paddingBottomRight: [50, 60], maxZoom: 9, animate: false });
    // Lieux trop proches à l'écran : une seule pastille, comme sur la carte de l'arbre
    groupes = []; for (const l of ls) { const q = carte.latLngToContainerPoint(LL(l)), g = groupes.find(x => Math.hypot(x.x - q.x, x.y - q.y) < 46); if (g) g.ls.push(l); else groupes.push({ x: q.x, y: q.y, ls: [l] }); }
    for (const g of groupes) g.gens = G.filter(x => g.ls.includes(x.lieu));
    const de = id => groupes.find(g => g.gens.some(x => x.id === id));
    const arcs = F.couples.filter(c => c.vers).flatMap(c => c.de.map(p => [de(p), de(c.vers), qui(p).c])).filter(([a, b]) => a && b && a !== b)
      .map(([a, b, k]) => trait(`M${a.x} ${a.y}Q${(a.x + b.x) / 2 + (b.y - a.y) * .2} ${(a.y + b.y) / 2 - (b.x - a.x) * .2} ${b.x} ${b.y}`, k, 4)).join('');
    const pris = groupes.map(g => ({ x: g.x - 20, y: g.y - 20, w: 40, h: 40 }));
    $('.pts', el).innerHTML = groupes.map((g, i) => { const t = LIEU(g.ls.length > 1 ? [...g.ls].sort((a, b) => g.gens.filter(x => x.lieu === b).length - g.gens.filter(x => x.lieu === a).length)[0] : g.ls[0]), w = t.length * 8 + 12;
      const place = [[-w / 2, 21], [-w / 2, -43], [23, -11], [-w - 23, -11]].find(([dx, dy]) => { const x = g.x + dx, y = g.y + dy; return x > 4 && x + w < W - 4 && y > 4 && y + 22 < H - 4 && !pris.some((o, k) => k !== i && x < o.x + o.w && o.x < x + w && y < o.y + o.h && o.y < y + 22); });
      if (place) pris.push({ x: g.x + place[0], y: g.y + place[1], w, h: 22 });
      return `<button type="button" class="pt" data-g="${i}" style="left:${g.x}px;top:${g.y}px" aria-label="${esc(diteGroupe(g))}">${g.gens.length}</button>${place ? `<span class="nl" style="left:${g.x + place[0]}px;top:${g.y + place[1]}px;width:${w}px" aria-hidden="true">${esc(t)}</span>` : ''}`; }).join('');
    return arcs;
  }
  function poser() {
    const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
    const petit = W < 520; el.dataset.v = v; el.classList.toggle('petit', petit);
    const w = Math.min(W, 700), x0 = (W - w) / 2, cx = (petit ? [.125, .375, .625, .875] : [.07, .32, .57, .82]).map(k => x0 + k * w);
    // Plan. Téléphone : le prénom sous la gare, il a la largeur d'une colonne ; sinon à sa droite
    const y0 = petit ? 46 : Math.max(58, .15 * H), y2 = petit ? H - 84 : H - 92, y1 = y0 + (y2 - y0) * (petit ? .57 : .5), y = [y0, y1, y2];
    const t = petit ? Math.min(110, (W - 8) / 4 - 5) : Math.min(132, (w - 24) / 4 - 14), ec = petit ? 5 : 18, c = [0, 1, 2, 3].map(k => W / 2 + (k - 1.5) * (t + ec)), ty = [34, 0, H - 40]; ty[1] = (ty[0] + ty[2]) / 2 - 4;
    el.style.setProperty('--fl', `${petit ? Math.min(15, (W / 4 - 4) / (long * .57)) : 16}px`); el.style.setProperty('--ft', `${Math.min(15.5, (t - 9) / (long * .57))}px`);
    const bas = F.couples.find(k => !k.vers), pp = {}, pc = {};
    for (const g of G) { pp[g.id] = [g.rang === 0 && g.col === 1 && petit ? x0 + .42 * w : cx[g.col], y[g.rang]]; pc[g.id] = [c[g.col], ty[g.rang]]; }
    bas.de.forEach((id, i) => { pc[id] = [(c[i * 2] + c[i * 2 + 1]) / 2, ty[2]]; });
    for (const b of $$('.n', el)) { const id = b.dataset.n, gr = groupes.find(x => x.gens.some(y => y.id === id)), q = v === 'plan' ? pp[id] : v === 'couples' ? pc[id] : gr ? [gr.x, gr.y] : [W / 2, H / 2], d = v === 'plan' ? [petit ? 22 : 26, petit ? 22 : 26] : v === 'couples' ? [t, 50] : [18, 18];
      Object.assign(b.style, { left: `${q[0]}px`, top: `${q[1]}px`, width: `${d[0]}px`, height: `${d[1]}px` }); b.classList.toggle('sel', id === sel); b.tabIndex = v === 'carte' ? -1 : 0; }
    // Taille inchangée : seules les personnes glissent, le dessin et la carte restent
    const k = `${W}x${H}`; if (k === cle) return; cle = k;
    const parents = new Set(F.couples.filter(x => x.vers).map(x => x.vers)), dl = petit ? 33 : 22;
    const plan = F.couples.filter(x => x.vers).map(({ de, vers }) => de.map(p => { const [a, h] = pp[p], [b, f] = pp[vers], coin = Math.min(h + dl + 12, (h + f) / 2);
      return trait(Math.abs(a - b) < 2 ? `M${a} ${h}V${f}` : coude(a, h, b, f, petit ? coin : (h + f) / 2 - 8), qui(p).c); }).reverse().join('')).join('');
    const pil = G.filter(g => !parents.has(g.id)).map(g => { const [x, yy] = pp[g.id], n = cap(fam(g.p)), fs = petit ? Math.min(12.5, (W / 4 - 18) / (n.length * .57)) : 14, l = n.length * fs * .57 + 16, hh = petit ? 20 : 26, g0 = Math.min(W - l - 3, Math.max(3, petit ? x - l / 2 : x - 20)), yh = yy - (petit ? 40 : 52);
      return trait(`M${x} ${yy}V${yh + hh / 2}`, g.c) + `<rect x="${g0}" y="${yh}" width="${l}" height="${hh}" rx="${hh / 2}" fill="${g.c}"/><text x="${g0 + l / 2}" y="${yh + hh / 2 + fs * .33}" text-anchor="middle" font-size="${fs}" fill="#fff">${esc(n)}</text>`; }).join('');
    const [a, b] = bas.de.map(x => pp[x]), jy = y2 + (petit ? 44 : 38), mx = (a[0] + b[0]) / 2, toi = trad('Toi'), tl = toi.length * 9 + 26;
    const suite = trait(`M${a[0]} ${y2}V${jy}H${b[0]}V${y2}`, '#5b6570', 4) + `<path d="M${mx} ${jy}V${H - 28}" stroke="#5b6570" stroke-width="4" stroke-dasharray="1 8" stroke-linecap="round"/><rect x="${mx - tl / 2}" y="${H - 32}" width="${tl}" height="26" rx="13" fill="#18212b"/><text x="${mx}" y="${H - 14}" text-anchor="middle" font-size="14" fill="#fff">${esc(toi)}</text>`;
    const cou = F.couples.map(({ u, de, vers }) => { const [p, q] = de.map(x => pc[x]).sort((m, n) => m[0] - n[0]), mm = (p[0] + q[0]) / 2, h = p[1] + (vers ? 25 : 0), n = h + 15, m = lireDate(u.mariage);
      if (!vers) return trait(`M${p[0]} ${p[1]}H${q[0]}`, '#1f6e7a', 3) + `<circle cx="${mm}" cy="${p[1]}" r="6" fill="#fff" stroke="#1f6e7a" stroke-width="3"/>` + (m ? `<text x="${mm}" y="${p[1] - 13}" text-anchor="middle" font-size="12.5" fill="#5b6570">${m.y}</text>` : '');
      const [e, ey] = pc[vers], f = ey - 25, k2 = (n + f) / 2 + 6;
      return trait(`M${p[0]} ${h}V${n}H${q[0]}V${h}`, '#1f6e7a', 3) + trait(Math.abs(e - mm) < 2 ? `M${mm} ${n}V${f}` : coude(mm, n, e, f, k2), '#1f6e7a', 3) + `<circle cx="${mm}" cy="${n}" r="6" fill="#fff" stroke="#1f6e7a" stroke-width="3"/>` + (m ? `<text x="${mm + 11}" y="${n + 17}" font-size="12.5" fill="#5b6570">${m.y}</text>` : ''); }).join('');
    svg.innerHTML = `<g class="g-plan">${plan}${pil}${suite}</g><g class="g-couples">${cou}</g><g class="g-carte">${dessinerCarte(W, H) || ''}</g>`;
    if (v === 'carte') { cle = k; poser(); }
  }
  el.onclick = e => { const b = e.target.closest('[data-n],[data-g]'); if (!b) return; if (b.dataset.n) { sel = b.dataset.n; dire(ditePersonne(qui(sel), v)); } else { sel = null; dire(diteGroupe(groupes[b.dataset.g])); } poser(); };
  obs?.disconnect(); obs = new ResizeObserver(poser); obs.observe(el); poser();
  return { vue(x) { v = x; sel = null; poser(); }, get v() { return v; } };
}
const diteGroupe = g => g.ls.map(l => `${LIEU(l)}${trad(' : ')}${g.gens.filter(x => x.lieu === l).map(x => x.nom).join(', ')}`).join(' ; ');
function ditePersonne(g, v) {
  if (v === 'plan') return trad('{0} est une gare de la ligne {1}.', g.nom, cap(fam(g.p)));
  const c = F.couples.find(x => x.vers === g.id), u = F.couples.find(x => x.de.includes(g.id));
  return c ? trad('{0} est l\'enfant de {1} et {2}.', g.nom, ...c.de.map(x => qui(x).nom)) : trad('{0} forme un couple avec {1}.', g.nom, qui(u.de.find(x => x !== g.id)).nom);
}

// --- « Je voudrais… » : un petit téléphone montre chaque étape ---
const [A, B] = [G.find(g => g.rang === 2) || G[0], G.find(g => g.rang === 1) || G[0]], cA = A?.c || '#8c2f39', cB = G.find(g => g.c !== cA)?.c || '#3d5f8f';
const lieuA = A?.lieu ? LIEU(A.lieu) : '', nomA = A ? `${A.nom} ${cap(A.p.nom || '')}` : '';
const barre = (on, ici) => `<div class="b"><i class="${ici === 'maison' ? 'ici' : ''}">${ic(I.maison, 17)}</i>${Object.entries(VUES).map(([v, x]) => `<span class="${v === on ? 'on' : ''}${ici === v ? ' ici' : ''}">${x.nom}</span>`).join('')}<i class="${ici === 'loupe' ? 'ici' : ''}">${ic(I.loupe, 17)}</i></div>`;
const z = (x, c = '') => `<div class="z ${c}">${x}</div>`;
const lignes = `<svg viewBox="0 0 236 300" preserveAspectRatio="xMidYMin slice"><g fill="none" stroke-width="6"><path d="M150 60V84Q150 98 136 98H84Q70 98 70 112" stroke="${cB}"/><path d="M70 24V320" stroke="${cA}"/><path d="M180 130V320" stroke="${cB}"/></g><g fill="#fff" stroke-width="5"><rect x="60" y="50" width="20" height="20" rx="4" stroke="${cA}"/><circle cx="150" cy="58" r="10" stroke="${cB}"/><rect x="60" y="140" width="20" height="20" rx="4" stroke="${cA}"/><circle cx="180" cy="140" r="10" stroke="${cB}"/></g></svg>`;
const monde = (x = '') => `<svg class="monde" viewBox="0 0 236 300" preserveAspectRatio="xMidYMin slice"><rect width="236" height="340" fill="#c3dbe3"/><path d="M0 30Q50 10 90 40T170 50Q215 60 236 40V230Q190 250 160 220T80 240Q40 250 0 215Z" fill="#fbf6ea"/>${x}</svg>`;
const trajet = `<path d="M55 190Q90 90 175 95" fill="none" stroke="${cA}" stroke-width="5" stroke-linecap="round"/><g fill="${cA}" stroke="#fff" stroke-width="3"><circle cx="55" cy="190" r="9"/><circle cx="175" cy="95" r="9"/></g>`;
const fiche = (i = '') => `<div class="fi">${i === 'x' ? `<span class="r x ici">${ic(I.croix, 17)}</span>` : ''}<small${i === 'lien' ? ' class="ici lien-f"' : ''}>${trad('Ton arrière-grand-père')}</small><strong>${esc(B?.nom)} ${esc(cap(B?.p.nom || ''))}</strong><small>${esc(B?.an)}</small>${i.startsWith('env') ? `<span class="r ${i === 'env2' ? 'ici' : ''}">${ic(I.enveloppe, 17)}</span>` : ''}</div>`;
const li = (x, s = '', c = '') => `<div class="li ${c}">${esc(x)}${s ? `<small>${esc(s)}</small>` : ''}</div>`, nuit = x => z(`<strong>${x}</strong>`, 'nu');
const TACHES = [
  { q: trad('Trouver quelqu\'un'), e: [trad('Touche la loupe, en haut.'), trad('Écris un prénom, un lieu, une année.'), trad('Touche la bonne ligne.')],
    s: () => [barre('plan', 'loupe') + z(lignes), barre('plan') + z(li(A?.nom, '', 'ici')), barre('plan') + z(li(A?.nom) + li(nomA, A?.an, 'ici') + (lieuA ? li(lieuA, trad('Lieu')) : ''))] },
  { q: trad('Savoir qui il est pour moi'), e: [trad('À l\'accueil, touche ton prénom.'), trad('Dans l\'arbre, touche quelqu\'un.'), trad('Votre lien est écrit en haut de sa fiche.')],
    s: () => [z(`<strong>${trad('Qui es-tu ?')}</strong>${li(trad('Toi'), '', 'ici')}${li('…')}${li('…')}`), barre('plan') + z(lignes + '<span class="ici gare"></span>'), barre('plan') + z(lignes + fiche('lien'))] },
  { q: trad('Voir d\'où vient ma famille'), e: [trad('Choisis Carte, en haut.'), trad('Touche « Remonter une lignée ».'), trad('Avance d\'une étape à l\'autre.')],
    s: () => [barre('plan', 'carte') + z(lignes), barre('carte') + z(monde() + `<span class="r pb ici">${trad('Remonter une lignée')}</span>`), barre('carte') + z(monde(trajet) + '<span class="r pb ici">‹ &nbsp; ›</span>')] },
  { q: trad('Envoyer une photo ou corriger'), e: [trad('Ouvre la fiche de la personne.'), trad('Touche l\'enveloppe, en bas.'), trad('Complète le message et envoie.')],
    s: () => [barre('plan') + z(lignes + fiche('env1')), barre('plan') + z(lignes + fiche('env2')), z(li(nomA) + `<div class="li page">…</div><span class="r ici">${trad('Envoyer')}</span>`)] },
  { q: trad('Regarder les histoires à la télé'), e: [trad('À l\'accueil, touche Diaporama.'), trad('Les histoires défilent toutes seules.'), trad('Les flèches passent à la suivante.')],
    s: () => [z(`<span class="r clair ici">${trad('Diaporama')}</span>`, 'nu'), nuit(esc(nomA)), z(`<strong>${esc(B?.nom)} ${esc(cap(B?.p.nom || ''))}</strong><span class="r pb clair ici">‹ &nbsp; ›</span>`, 'nu')] },
  { q: trad('Revenir au début'), e: [trad('La croix ferme la fiche.'), trad('« Tout voir » remontre l\'arbre entier.'), trad('La petite maison ramène à l\'accueil.')],
    s: () => [barre('plan') + z(lignes + fiche('x')), barre('plan') + z(lignes + `<span class="r pb ici">${trad('Tout voir')}</span>`), barre('plan', 'maison') + z(lignes)] },
];

const pan = $('#pan'); let minuteur = 0;
function vues(v = 'plan') {
  pan.innerHTML = `<div class="choix" role="group" aria-label="${trad('Les trois vues')}">${Object.entries(VUES).map(([k, x]) => `<button type="button" data-k="${k}">${ic(I[k])}<b>${x.nom}</b><small>${x.quoi}</small></button>`).join('')}</div>
    ${F ? '<div class="scene"></div>' : ''}<div class="bas"><p class="dit" aria-live="polite"></p><ul class="signes"></ul><a class="go"></a></div>`;
  const s = F ? scene($('.scene', pan), t => { $('.dit', pan).textContent = t; }) : { vue(x) { this.v = x; } };
  const montrer = k => { s.vue(k); const x = VUES[k]; $('.dit', pan).textContent = x.lire;
    $('.signes', pan).innerHTML = x.signes.map(([c, t, m = '']) => `<li><i class="s-${c}" aria-hidden="true">${m}</i>${t}</li>`).join('');
    const g = $('.go', pan); g.href = `tree${x.h}`; g.textContent = x.ouvrir; for (const b of $$('[data-k]', pan)) b.setAttribute('aria-pressed', b.dataset.k === k); };
  $('.choix', pan).onclick = e => { const b = e.target.closest('[data-k]'); if (b) montrer(b.dataset.k); }; montrer(v);
}
// Téléphone : la réponse prend la place de la liste ; ordinateur : côte à côte
function faire() {
  pan.innerHTML = `<div class="liste">${TACHES.map((t, i) => `<button type="button" data-t="${i}"><span>${t.q}</span>${ic('<path d="M9 5l7 7-7 7"/>', 18)}</button>`).join('')}</div><div class="demo"></div>`;
  const d = $('.demo', pan);
  const montrer = i => { clearInterval(minuteur); for (const b of $$('[data-t]', pan)) b.setAttribute('aria-pressed', +b.dataset.t === i);
    const T = TACHES[i], S = T.s(); let e = 0;
    d.innerHTML = `<button type="button" class="lien" data-liste>${trad('Toutes les questions')}</button><h2 tabindex="-1">${T.q}</h2><ol class="etapes">${T.e.map((x, k) => `<li><button type="button" data-e="${k}"><b>${k + 1}</b><span>${x}</span></button></li>`).join('')}</ol><div class="tel" aria-hidden="true"></div>`;
    const voir = k => { e = k; $('.tel', d).innerHTML = S[e]; for (const b of $$('[data-e]', d)) if (+b.dataset.e === e) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }; voir(0);
    d.onclick = x => { const b = x.target.closest('[data-e]'); if (b) { clearInterval(minuteur); voir(+b.dataset.e); } else if (x.target.closest('[data-liste]')) { clearInterval(minuteur); pan.classList.remove('reponse'); $(`[data-t="${i}"]`, pan).focus(); } };
    if (!calme.matches) minuteur = setInterval(() => voir((e + 1) % 3), RYTHME); };
  $('.liste', pan).onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; pan.classList.add('reponse'); montrer(+b.dataset.t); if (innerWidth <= 860) $('h2', d).focus({ preventScroll: true }); };
  montrer(0);
}
const ADRESSES = { faire: 'howto', fiche: 'profile' };
function onglet(o) {
  clearInterval(minuteur); obs?.disconnect(); pan.onclick = null; pan.className = o; pan.setAttribute('aria-labelledby', `o-${o}`); pan.scrollTop = 0;
  for (const b of $$('[data-o]')) { b.setAttribute('aria-selected', b.dataset.o === o); b.tabIndex = b.dataset.o === o ? 0 : -1; }
  history.replaceState(null, '', o === 'vues' ? location.pathname + location.search : `#${ADRESSES[o]}`); if (o === 'vues') vues(); else if (o === 'faire') faire(); else afficherFiche(pan, D, F, { rythme: calme.matches ? 0 : RYTHME_FICHE, esc, ic, I, cap, couleur, fam, annee: e => { const x = lireDate(e); return x ? (QUAL[x.q] || '') + x.y : ''; } });
}
$('.onglets').onclick = e => { const b = e.target.closest('[data-o]'); if (b) onglet(b.dataset.o); };
$('.onglets').onkeydown = e => { if (!/^Arrow(Left|Right)$/.test(e.key)) return; const l = $$('[data-o]').filter(b => !b.hidden).map(b => b.dataset.o), o = l[(l.indexOf($('[data-o][aria-selected=true]').dataset.o) + (e.key === 'ArrowRight' ? 1 : -1) + l.length) % l.length]; onglet(o); $(`#o-${o}`).focus(); };
// La croix rend l'écran d'où l'on vient (l'arbre garde sa vue et sa fiche) ; sinon l'accueil
const quitter = () => { if (document.referrer.startsWith(new URL('./', location.href).href) && history.length > 1) history.back(); else location.href = './'; };
$('.croix').onclick = e => { if (e.ctrlKey || e.metaKey) return; e.preventDefault(); quitter(); };
addEventListener('keydown', e => { if (e.key === 'Escape') quitter(); });
document.title = `${trad('Aide')} – ${D.meta.titre || trad('Arbre généalogique')}`;
if (!F) $('#o-fiche').hidden = true;   // arbre trop petit pour donner une fiche d'exemple
// Bas de page : le nom et le numéro de ce site s'il en a (version-site.js ; celui de la 1.1.0 n'avait pas de NOM) et sa mise en ligne (absente en local), puis la version de Genealines qui le fait tourner
const pied = $('.version'), dire = site => { pied.innerHTML = `${site ? `<span>${site}</span>` : ''}<a href="${DEPOT}/releases/tag/v${VERSION}" target="_blank" rel="noopener">Genealines ${VERSION}</a>`; };
const site = ici.NOM ? esc(`${ici.NOM} ${ici.SITE}`.trim()) : ici.SITE ? trad('Site {0}', esc(ici.SITE)) : '';
dire(site);
fetch('/acces/version').then(r => r.ok ? r.json() : null).then(v => {
  const quand = v?.date && `${esc(new Date(v.date).toLocaleString(langue, { dateStyle: 'medium', timeStyle: 'short' }))}${v.id ? ` (${esc(v.id)})` : ''}`;
  if (quand) dire(site ? trad('{0} du {1}', site, quand) : trad('Site du {0}', quand));
}).catch(() => { /* hors ligne : la version de Genealines reste */ });
// #faire et #fiche : adresses d'avant la 1.3.0
onglet(/^#(howto|faire)$/.test(location.hash) ? 'faire' : F && /^#(profile|fiche)$/.test(location.hash) ? 'fiche' : 'vues');
