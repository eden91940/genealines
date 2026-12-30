// Diaporama : la suite de la page d'accueil, qui défile seule (télévision, ordinateur, téléphone).
// Une diapositive = un récit (ou, à défaut, le parcours) d'une personne ; la carte de nuit vole vers ses lieux.
// La bande du bas porte la lecture, la ligne de famille et l'accès à l'arbre ; sans geste, elle s'éteint.
// Clavier / télécommande : ← → naviguer, Espace pause, F plein écran, Q QR code, Échap retour à l'accueil.
import { min1, trad } from './langue.js';
import { QUAL, cap, couleurDe, esc, fam, insecable, nom, tracer } from './texte.js';
import { poserChoixLangue } from './choix-langue.js';
import { poserFond } from './fond-carte.js';
import { chargerArbre, trouverMoi } from './arbre.js';
import { masque } from './vivants.js';
import { estimerAnnees, lireDate } from './annees.js';
import { creerParente, de } from './parente.js';
import { titreFamilles } from './familles.js';
import { photosDe } from './photos.js';
const D = await chargerArbre();
const P = new Map(D.personnes.map(p => [p.id, p])), PARENTE = creerParente(D), ANNEES = estimerAnnees(D);
const $ = s => document.querySelector(s), corps = document.body;
const REPOS = 4000; // sans geste pendant ce temps, les commandes s'effacent (jamais sur téléphone)

// --- Données (mêmes règles que le reste du site) ---
// La ponctuation reste avec son mot
const ponctuer = t => esc(t).replace(/« /g, '«\u00a0').replace(/ ([»:;?!])/g, '\u00a0$1');
const couleur = couleurDe(D);
const an = e => { const d = lireDate(e); return d ? (QUAL[d.q] || '') + d.y : ''; };
// Année de naissance : lue, ou estimée (« ≈1792 », en italique) ; rien pour une personne masquée
const naissance = p => masque(p) ? '' : an(p.naissance) || an(p.bapteme) || (ANNEES.get(p.id)?.niveau === 'estime' ? `<i>≈${ANNEES.get(p.id).annee}</i>` : '');
const geo = l => l && D.lieux[l] && Number.isFinite(D.lieux[l].lat);
const LL = l => [D.lieux[l].lat, D.lieux[l].lon], lieu = l => D.lieux[l]?.nom || '';
const parentsDe = new Map(), enfantsDe = new Map();
for (const u of D.unions) {
  const cs = u.conjoints.filter(id => P.has(id));
  for (const e of (u.enfants || []).filter(id => P.has(id))) { parentsDe.set(e, cs); for (const c of cs) enfantsDe.set(c, [...(enfantsDe.get(c) || []), e]); }
}
const ancetres = new Set();
(function monter(id) { if (ancetres.has(id)) return; ancetres.add(id); (parentsDe.get(id) || []).forEach(monter); })(D.meta.racine);
// Parenté vue de la personne choisie à l'accueil (sinon la racine), toujours à la troisième personne :
// devant la télévision, tout le monde lit la même phrase.
let ancre = D.meta.racine; { const m = await trouverMoi(D); if (P.has(m?.id)) ancre = m.id; }
const lien = id => { const t = PARENTE.lien(ancre, id, { tu: false })?.phrase || ''; return min1(t); };

const glyphe = (p, fond, trait) => `<svg viewBox="-8 -8 16 16" aria-hidden="true"><path d="${tracer(p.sexe)}" fill="${fond}" stroke="${trait}" stroke-width="3"/></svg>`;
const fiche = (id, vue = 'plan') => `arbre.html#${vue}/personne/${encodeURIComponent(id)}`;

const TYPES = { naissance: trad('Naissance'), bapteme: trad('Baptême'), mariage: trad('Mariage'), deces: trad('Mort'), inhumation: trad('Inhumation'), residence: trad('Résidence'), recensement: trad('Recensement'), emigration: trad('Émigration'), militaire: trad('Armée'), profession: trad('Métier') };
const ORDRE = { naissance: 0, bapteme: 1, deces: 8, inhumation: 9 };
function evenementsDe(p) {
  const out = [], add = (type, e) => { if (geo(e?.lieu)) out.push({ type, lieu: e.lieu, an: an(e), y: lireDate(e)?.y ?? (ORDRE[type] < 2 ? -1 : 9999) }); };
  add('naissance', p.naissance); if (!geo(p.naissance?.lieu)) add('bapteme', p.bapteme);
  for (const u of D.unions) if (u.conjoints.includes(p.id)) add('mariage', u.mariage);
  for (const e of p.evenements || []) add(e.type || 'autre', e);
  add('deces', p.deces); if (!geo(p.deces?.lieu)) add('inhumation', p.inhumation);
  return out.sort((a, b) => a.y - b.y || (ORDRE[a.type] ?? 5) - (ORDRE[b.type] ?? 5));
}
// Étapes marquantes d'un parcours, `max` au plus : naissance, mariages, mort, puis les changements de lieu
function etapes(evs, max) {
  const cle = e => ['naissance', 'bapteme', 'mariage', 'deces', 'inhumation'].includes(e.type);
  const g = evs.filter((e, k) => cle(e) || (e.an && e.lieu !== evs[k - 1]?.lieu));
  while (g.length > max) { let k = g.length - 1; while (k >= 0 && cle(g[k])) k--; g.splice(k < 0 ? g.length - 2 : k, 1); }
  return g;
}

// --- Diapositives : les récits d'abord (mélangés), puis les parcours. Rien sur une personne masquée. ---
const melanger = t => t.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
let recits = [], parcours = [];
for (const p of D.personnes) {
  if (masque(p)) continue;
  const evs = evenementsDe(p);
  for (const a of p.anecdotes || []) recits.push({ p, a, evs });
  if (!p.anecdotes?.length && evs.length > 1) parcours.push({ p, evs });
}
recits = melanger(recits); parcours = melanger(parcours);
const diapos = [...recits, ...parcours];
const deQui = id => diapos.find(d => d.p.id === id);
// Temps d'affichage selon la longueur du récit : 8 s, plus 60 ms par lettre
const duree = d => 8000 + Math.max(d.a?.texte?.length || 0, 90) * 60;

const etroit = () => matchMedia('(max-width:760px)').matches;
const petit = () => matchMedia('(max-width:760px), (max-height:560px)').matches;
// Ligne de la famille : ancêtres et descendants du même nom, la personne au milieu
function ligneDe(id) {
  const f = fam(P.get(id)), haut = [], bas = [];
  for (let c = id; ;) { const x = (parentsDe.get(c) || []).find(q => fam(P.get(q)) === f && !haut.includes(q)); if (!x) break; haut.unshift(x); c = x; }
  for (let c = id; ;) { const es = (enfantsDe.get(c) || []).filter(q => fam(P.get(q)) === f), x = es.find(q => ancetres.has(q)) || es[0]; if (!x || bas.includes(x)) break; bas.push(x); c = x; }
  const tout = [...haut, id, ...bas], n = innerWidth < 1000 ? 3 : 5;
  const debut = Math.max(0, Math.min(haut.length - (n >> 1), tout.length - n));
  return tout.slice(debut, debut + n);
}

// --- Affichage ---
let i = 0, detour = null; // detour : personne ouverte depuis la ligne ; « Suivant » reprend ensuite le fil des récits
const courante = () => detour || diapos[i];
function rendre(voler = false) {
  const d = courante();
  if (!d) { $('#diapo').innerHTML = `<p class="texte">${trad('Ajoute des anecdotes dans les données pour animer ce diaporama.')}</p>`; return; }
  const p = d.p, c = couleur(fam(p)), prenom = PARENTE.prenom(p.id), texte = d.a?.texte || '';
  document.documentElement.style.setProperty('--k', c);
  $('#rang').textContent = detour ? trad('Arrêt sur {0}', prenom) : d.a ? trad('Récit {0} sur {1}', i + 1, recits.length) : trad('Parcours {0} sur {1}', i + 1 - recits.length, parcours.length);
  const photo = photosDe(p)[0];
  $('#diapo').innerHTML = `<div class="entete${photo ? ' avec-photo' : ''}">${photo ? `<img class="photo" src="${photo.fichier}" alt="${esc(photo.legende || trad('Photo de {0}', nom(p)))}">` : ''}<div><h1>${insecable(d.a ? d.a.titre || trad('Anecdote') : trad('Le parcours {0}', de(prenom)))}</h1>
    <p class="qui"><a href="${fiche(p.id)}" title="${trad('Ouvrir sa fiche dans l\'arbre')}">${glyphe(p, c, c)}<b>${esc(nom(p))}</b></a> <span>${insecable([d.a && an({ date: String(d.a.date || '') }), lien(p.id)].filter(Boolean).join(', '))}</span></p></div></div>
    ${d.a ? `<p class="texte${texte.length > 420 ? ' long' : ''}">${ponctuer(texte)}</p><button type="button" class="suite" data-c="suite" aria-expanded="false" hidden>${trad('Lire la suite')}</button>`
      : `<ol class="etapes">${etapes(d.evs, petit() ? 4 : 6).map(e => `<li><span>${e.an}</span><b>${TYPES[e.type] || trad('Événement')}</b> ${esc(lieu(e.lieu))}</li>`).join('')}</ol>`}`;
  corps.classList.remove('deplie');
  // Ligne de famille : toucher une station passe à cette personne
  const surLigne = $('#ligne').contains(document.activeElement), g = ligneDe(p.id);
  $('#ligne').style.setProperty('--n', g.length); $('#ligne').setAttribute('aria-label', trad('Famille {0}', cap(fam(p))));
  $('#ligne').innerHTML = `<i class="trait"></i>${g.map(id => {
    const q = P.get(id), ici = id === p.id, t = `${glyphe(q, ici ? c : '#fff', c)}<b>${esc(PARENTE.prenom(id))}</b><small>${naissance(q)}</small>`;
    return ici || deQui(id) ? `<button type="button" class="gare${ici ? ' ici' : ''}" data-id="${id}"${ici ? ' aria-current="true"' : ''} title="${esc(nom(q))}">${t}</button>` : `<span class="gare">${t}</span>`;
  }).join('')}`;
  if (surLigne) $('.gare.ici').focus({ preventScroll: true });
  $('#voir').textContent = trad('Voir {0} sur', prenom);
  for (const a of document.querySelectorAll('.vues a')) a.href = fiche(p.id, a.dataset.v);
  mesurer(voler);
}
// « Lire la suite » seulement si le texte est réellement coupé (téléphone)
function mesurer(voler) {
  const t = $('#diapo .texte'), s = $('.suite');
  if (s && !corps.classList.contains('deplie')) s.hidden = t.scrollHeight <= t.clientHeight + 3;
  dessiner(voler);
}

// --- Carte ---
const carte = window.L ? L.map('carte', { zoomControl: false, attributionControl: false, keyboard: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, zoomSnap: 0.25 }).setView([46, 6], 5) : null;
if (carte) { poserFond(carte); carte.on('moveend', () => corps.classList.remove('vol')); }
const calque = carte && L.layerGroup().addTo(carte);
function dessiner(voler) {
  const W = innerWidth, H = innerHeight, cadre = s => $(s).getBoundingClientRect(), m = cadre('#diapo'), t = cadre('.tete'), b = cadre('.bande');
  document.documentElement.style.setProperty('--m', `${m.top}px`);
  if (!carte) return;
  const ls = [...new Set(courante().evs.map(e => e.lieu))]; carte.stop(); calque.clearLayers(); carte.invalidateSize({ pan: false });
  if (!ls.length) return;
  const depart = [carte.getCenter(), carte.getZoom()];
  // Les lieux tiennent dans la partie de la carte que le récit ne couvre pas
  const marges = etroit() ? { paddingTopLeft: [50, t.bottom + 34], paddingBottomRight: [90, H - m.top + Math.min(80, m.top * .2)] } : { paddingTopLeft: [m.right + 60, t.bottom + (H < 560 ? 20 : 60)], paddingBottomRight: [150, H - b.top + 40] };
  carte.fitBounds(ls.map(LL), { ...marges, maxZoom: 9, animate: false });
  if (ls.length > 1) L.polyline(ls.map(LL), { color: '#f4f1ea', weight: 2.5, opacity: 0.75, dashArray: '2 8', lineCap: 'round', interactive: false }).addTo(calque);
  // Un nom ne s'affiche que s'il tient en entier, sans toucher un autre nom, un point ni le récit
  const g = W > 1700 ? 1.35 : 1, h = 20 * g, pts = ls.map(l => carte.latLngToContainerPoint(LL(l))), pris = pts.map(q => ({ x: q.x - 9, y: q.y - 9, w: 18, h: 18 }));
  for (const s of ['#diapo', '.tete', '.bande', '.qr', '.osm']) { const o = cadre(s); if (o.width) pris.push({ x: o.x, y: o.y, w: o.width, h: o.height }); }
  ls.forEach((l, n) => {
    const q = pts[n], w = (lieu(l).length * 7.8 + 8) * g;
    const pl = [[13, -h / 2], [-13 - w, -h / 2], [-w / 2, -12 - h], [-w / 2, 12]].find(([dx, dy]) => { const x = q.x + dx, y = q.y + dy; return x > 4 && x + w < W - 4 && !pris.some((o, k) => k !== n && x < o.x + o.w && o.x < x + w && y < o.y + o.h && o.y < y + h); });
    if (pl) pris.push({ x: q.x + pl[0], y: q.y + pl[1], w, h });
    const etiq = pl ? `<b style="left:${pl[0]}px;top:${pl[1]}px;width:${w}px;text-align:${pl[0] > 0 ? 'left' : pl[1] === -h / 2 ? 'right' : 'center'};font-size:${13.5 * g}px;line-height:${h}px">${esc(lieu(l))}</b>` : '';
    L.marker(LL(l), { interactive: false, icon: L.divIcon({ className: 'lieu', iconSize: [0, 0], html: `<i></i>${etiq}` }) }).addTo(calque);
  });
  // Le cadrage d'arrivée est connu : on repart de l'ancien et la carte vole jusqu'à lui, les noms apparaissent à l'arrivée
  if (voler && !document.hidden && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    const fin = [carte.getCenter(), carte.getZoom()]; carte.setView(...depart, { animate: false });
    corps.classList.add('vol'); carte.flyTo(...fin, { duration: 2 });
  }
}

// --- Lecture : la pause garde le temps écoulé ---
let pause = false, ecoule = 0, debut = 0, minuterie = null, image = 0;
function lancer() {
  clearTimeout(minuterie); cancelAnimationFrame(image);
  $('#diapo').setAttribute('aria-live', pause ? 'polite' : 'off');
  const T = duree(courante() || {}), trait = a => $('#avance').style.setProperty('transform', `scaleX(${Math.min(1, a)})`);
  trait(ecoule / T); if (pause || !diapos.length) return;
  debut = performance.now() - ecoule;
  (function pas() { trait((performance.now() - debut) / T); image = requestAnimationFrame(pas); })();
  minuterie = setTimeout(() => aller(1), T - ecoule);
}
function mettreEnPause(v) {
  if (v === pause) return;
  if (v) ecoule = performance.now() - debut;
  pause = v; corps.classList.toggle('en-pause', v);
  const b = $('.pause'), t = v ? trad('Reprendre') : trad('Pause'); b.setAttribute('aria-label', t); b.title = `${t} ${trad('(Espace)')}`;
  lancer();
}
function montrer() { ecoule = 0; rendre(true); lancer(); }
function aller(pas) {
  if (!diapos.length) return;
  if (detour && pas < 0) detour = null; else { detour = null; i = (i + pas + diapos.length) % diapos.length; }
  montrer();
}
const pleinEcran = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); };
function suite() {
  const o = corps.classList.toggle('deplie'), b = $('.suite');
  b.textContent = o ? trad('Réduire') : trad('Lire la suite'); b.setAttribute('aria-expanded', o); if (o) mettreEnPause(true); else $('#diapo .texte').scrollTop = 0;
  dessiner(false);
}
const ACTIONS = { prec: () => aller(-1), suiv: () => aller(1), pause: () => mettreEnPause(!pause), plein: pleinEcran, suite };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.c) ACTIONS[b.dataset.c]();
  else if (b.dataset.id && b.dataset.id !== courante().p.id) { const id = b.dataset.id; detour = diapos[i].p.id === id ? null : deQui(id); montrer(); }
});
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === ' ' && e.target.closest?.('button')) return; // Espace actionne le bouton qui a le focus
  const a = { ArrowRight: 'suiv', ArrowLeft: 'prec', ' ': 'pause', f: 'plein', F: 'plein' }[e.key];
  if (a) { e.preventDefault(); ACTIONS[a](); }
  else if (e.key === 'q' || e.key === 'Q') { $('#qr').classList.toggle('cache'); dessiner(false); }
  else if (e.key === 'Escape' && !document.fullscreenElement) location.href = './';
});

// --- Au repos : il ne reste que le récit, la carte, la ligne de famille et le QR code ---
let sommeil;
function reveiller() {
  corps.classList.remove('repos'); clearTimeout(sommeil);
  sommeil = setTimeout(() => { if (!petit() && !pause) corps.classList.add('repos'); }, REPOS);
}
for (const t of ['mousemove', 'pointerdown', 'keydown', 'focusin']) addEventListener(t, reveiller);

// --- Saison des fêtes (1er décembre au 6 janvier) : quelques flocons et « Noël 2026 » ---
const auj = new Date(), janvier = auj.getMonth() === 0 && auj.getDate() <= 6;
if (auj.getMonth() === 11 || janvier) {
  $('#saison').textContent = trad('Diaporama, Noël {0}', auj.getFullYear() - (janvier ? 1 : 0));
  $('#neige').innerHTML = Array.from({ length: 26 }, () => `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--t:${(3 + Math.random() * 4).toFixed(1)}px;--o:${(0.2 + Math.random() * 0.4).toFixed(2)};--d:${(14 + Math.random() * 16).toFixed(1)}s;--r:${(-Math.random() * 30).toFixed(1)}s"></i>`).join('');
}
// --- QR code vers l'accueil du site (ou meta.urlPartage) ---
if (window.qrcode) {
  const url = D.meta.urlPartage || new URL('./', location.href).href, qr = window.qrcode(0, 'M');
  $('#qr-adresse').textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  qr.addData(url); qr.make(); $('#qr-code').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
} else $('#qr').hidden = true;

poserChoixLangue($('.plein'), 'beforebegin');
$('#familles').innerHTML = titreFamilles(D);
document.title = trad('Diaporama – {0}', D.meta.titre || trad('Arbre généalogique'));
rendre(); lancer(); reveiller();
document.fonts?.ready.then(() => mesurer(false));
// Fenêtre redimensionnée, téléphone tourné : tout est recalculé, sans toucher au temps de lecture
let taille, vue = `${innerWidth}x${innerHeight}`;
new ResizeObserver(() => { clearTimeout(taille); taille = setTimeout(() => {
  const v = `${innerWidth}x${innerHeight}`; if (v === vue) return;
  vue = v; if (petit()) corps.classList.remove('repos'); rendre();
}, 150); }).observe($('#carte'));
