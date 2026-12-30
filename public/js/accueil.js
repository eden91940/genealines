// Page d'accueil : un récit de la famille sur sa carte de nuit, puis « Qui es-tu ? ».
// Le choix est gardé sur l'appareil (js/arbre.js, rien n'est envoyé), comme par la pastille de l'arbre.
import { min1, trad } from './langue.js';
import { QUAL, couleurDe, esc, fam, insecable, nom, tracer } from './texte.js';
import { poserChoixLangue } from './choix-langue.js';
import { poserFond } from './fond-carte.js';
import { garderMoi, lireJson, lireMoi, trouverMoi } from './arbre.js';
import { masque } from './vivants.js';
import { estimerAnnees, lireDate } from './annees.js';
import { creerParente } from './parente.js';
import { generationsProches } from './proches.js';
import { compter, titreFamilles } from './familles.js';
import { trouver } from './recherche.js';
import { brancherContact, destinataire, lienContact } from './contact.js';
const D = await lireJson();
const P = new Map(D.personnes.map(p => [p.id, p])), PARENTE = creerParente(D), ANNEES = estimerAnnees(D);
const $ = s => document.querySelector(s);
const couleur = couleurDe(D);
const anDe = e => { const d = lireDate(e); return d ? (QUAL[d.q] || '') + d.y : ''; };
const anNaissance = p => anDe(p.naissance) || anDe(p.bapteme) || (ANNEES.get(p.id)?.niveau === 'estime' ? '≈' + ANNEES.get(p.id).annee : '');
// Forme = sexe, couleur = famille, comme les gares du plan
const glyphe = (p, t = 15, plein = false) => `<svg width="${t}" height="${t}" viewBox="-8 -8 16 16" aria-hidden="true"><path d="${tracer(p.sexe)}" fill="${plein ? couleur(fam(p)) : '#fff'}" stroke="${couleur(fam(p))}" stroke-width="3"/></svg>`;
const icone = d => `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
// Les trois vues de l'arbre : adresse, nom, ce qu'on y voit, icône
const VUES = [
  ['', trad('Plan'), trad('les lignées'), '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>'],
  ['#couples', trad('Couples'), trad('qui a épousé qui'), '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'],
  ['#carte', trad('Carte'), trad('les lieux de vie'), '<path d="M9 4 3 6.5v13L9 17l6 3 6-2.5v-13L15 7z"/><path d="M9 4v13M15 7v13"/>'],
];

// --- Personne choisie ---
let moi = await trouverMoi(D);
const choisie = () => (moi?.id && P.get(moi.id)) || null;
function garder(m) { moi = m; garderMoi(m); }

// --- Récits, dans un ordre tiré au sort à chaque visite ---
const RECITS = D.personnes.filter(p => !masque(p)).flatMap(p => (p.anecdotes || []).map(a => ({ p, a })))
  .map(r => [Math.random(), r]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
let i = 0;
const geo = l => l && D.lieux[l] && Number.isFinite(D.lieux[l].lat);
const LL = l => [D.lieux[l].lat, D.lieux[l].lon];
function lieuxDe(p) {
  const e = [p.naissance, geo(p.naissance?.lieu) ? null : p.bapteme, ...D.unions.filter(u => u.conjoints.includes(p.id)).map(u => u.mariage), ...(p.evenements || [])]
    .filter(x => geo(x?.lieu)).map(x => ({ l: x.lieu, y: lireDate(x)?.y ?? 9999 }));
  if (e.length) e.sort((a, b) => a.y - b.y);
  const fin = [p.deces, p.inhumation].find(x => geo(x?.lieu)); if (fin) e.push({ l: fin.lieu });
  return [...new Set(e.map(x => x.l))];
}
const carte = window.L ? L.map('carte', { zoomControl: false, attributionControl: false, keyboard: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, zoomSnap: 0.25 }).setView([46, 6], 5) : null;
if (carte) poserFond(carte);
const calque = carte && L.layerGroup().addTo(carte);
const etroit = () => matchMedia('(max-width:760px)').matches;

function dessinerCarte() {
  const z = $('.scene').getBoundingClientRect(), b = $('.bloc').getBoundingClientRect();
  $('.scene').style.setProperty('--recit', `${Math.round(z.bottom - b.top)}px`); // hauteur du récit : cale le voile et la mention OpenStreetMap (téléphone)
  if (!carte || !RECITS.length) return;
  const ls = lieuxDe(RECITS[i].p); calque.clearLayers(); carte.invalidateSize({ pan: false });
  if (!ls.length) { carte.setView([46, 6], 5, { animate: false }); return; }
  // Les lieux restent dans la partie de la carte que le récit ne couvre pas, avec la place des noms à droite
  const hg = etroit() ? [34, 66] : [b.right - z.left + 40, 90], bd = etroit() ? [84, Math.max(20, z.bottom - b.top + 16)] : [140, 50];
  const libre = [z.width - hg[0] - bd[0], z.height - hg[1] - bd[1]];
  if (libre[1] < 24) { hg[1] = 60; bd[1] = Math.max(20, z.height - 84); }
  carte.fitBounds(ls.map(LL), { paddingTopLeft: hg, paddingBottomRight: bd, maxZoom: 8, animate: false });
  if (ls.length > 1) L.polyline(ls.map(LL), { color: '#f4f1ea', weight: 2.5, opacity: 0.75, dashArray: '2 8', lineCap: 'round', interactive: false }).addTo(calque);
  // Un nom ne s'affiche que s'il tient en entier, sans toucher un autre nom ni un autre point
  const pts = ls.map(l => carte.latLngToContainerPoint(LL(l))), pris = pts.map(q => ({ x: q.x - 9, y: q.y - 9, w: 18, h: 18 }));
  // … ni le récit, ni la ligne du haut
  for (const e of ['.bloc', '.tete', '.osm']) { const o = $(e).getBoundingClientRect(); pris.push({ x: o.left - z.left, y: o.top - z.top, w: o.width, h: o.height }); }
  ls.forEach((l, n) => {
    const q = pts[n], w = D.lieux[l].nom.length * 7.6 + 8, h = 18;
    const place = [[13, -9], [-13 - w, -9], [-w / 2, -30], [-w / 2, 12]].find(([dx, dy]) => { const x = q.x + dx, y = q.y + dy;
      return x >= 4 && x + w <= z.width - 4 && y >= 4 && y + h <= z.height && !pris.some((o, k) => k !== n && x < o.x + o.w && o.x < x + w && y < o.y + o.h && o.y < y + h); });
    if (place) pris.push({ x: q.x + place[0], y: q.y + place[1], w, h });
    const etiq = place ? `<b style="left:${place[0]}px;top:${place[1]}px;width:${w}px;text-align:${place[0] > 0 ? 'left' : place[1] === -9 ? 'right' : 'center'}">${esc(D.lieux[l].nom)}</b>` : '';
    L.marker(LL(l), { interactive: false, icon: L.divIcon({ className: 'lieu', iconSize: [0, 0], html: `<i></i>${etiq}` }) }).addTo(calque);
  });
}
function afficherRecit(n) {
  if (!RECITS.length) { $('.bloc').hidden = true; return; }
  i = (n + RECITS.length) % RECITS.length;
  const { p, a } = RECITS[i], c = choisie(), tu = !!(c && moi.tu);
  const lien = PARENTE.lien(c ? c.id : D.meta.racine, p.id, { tu })?.phrase || '';
  const quand = anDe({ date: a.date && String(a.date) });
  document.documentElement.style.setProperty('--k', couleur(fam(p)));
  document.body.classList.remove('deplie');
  $('#recit').innerHTML = `<h1><span>${insecable(a.titre || trad('Anecdote'))}</span></h1>
    <p class="qui-r"><a href="arbre.html#plan/personne/${encodeURIComponent(p.id)}" title="${trad('Ouvrir sa fiche dans l\'arbre')}">${glyphe(p, 17, true)}<b>${esc(nom(p))}</b></a> <span>${insecable([quand, min1(lien)].filter(Boolean).join(', '))}</span></p>
    <p class="texte">${esc(a.texte || '')}</p>
    <button type="button" class="suite" data-suite aria-expanded="false">${trad('Lire la suite')}</button>`;
  mesurer();
}
// « Lire la suite » seulement si le texte est réellement coupé
function mesurer() {
  const t = $('#recit .texte'); if (!t) return;
  if (!document.body.classList.contains('deplie')) $('#recit .suite').hidden = t.scrollHeight <= t.clientHeight + 2;
  dessinerCarte();
}

// --- « Qui es-tu ? » ---
const prenom = id => `<button type="button" class="prenom" data-moi="${id}">${glyphe(P.get(id))}<span>${esc(P.get(id).prenom)}</span></button>`;
function afficherBande(question = !choisie()) {
  if (!D.personnes.length) {                                  // arbre qui commence : rien à choisir ni à visiter
    $('#bande').className = 'bande'; $('.diaporama').hidden = true;
    $('#bande').innerHTML = `<h2>${trad('Cet arbre commence')}</h2><p>${trad('Personne n\'y figure encore. Les premières fiches apparaîtront ici.')}</p>`; return;
  }
  const c = choisie(), z = $('#bande'), ecrire = question ? '' : lienContact(D.meta.contact, { arbre: D.meta.titre, de: moi.tu ? nom(c) : '' });
  z.className = question ? 'bande question' : 'bande choisi';
  z.innerHTML = question ? `
    <h2>${trad('Qui es-tu ?')}</h2><a class="visite" href="arbre.html?visite">${trad('Première visite ?')}</a>
    <div class="recherche" hidden>
      <label>${icone('<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.6-4.6"/>')}<input type="search" placeholder="${trad('Prénom ou nom')}" autocomplete="off" aria-label="${trad('Chercher une personne de l\'arbre')}"></label>
      <button type="button" class="lien" data-annuler>${trad('Annuler')}</button><ul></ul>
    </div>
    <div class="generations">${generationsProches(D).map(([t, ids]) => `<div class="generation" role="group" aria-label="${t}">${ids.map(prenom).join('')}</div>`).join('')}
      <div class="liens"><button type="button" class="lien" data-chercher>${trad('Un autre nom')}</button><a class="lien" href="arbre.html" data-visite>${trad('Juste visiter')}</a></div></div>`
    : `<h2>${glyphe(c, 27)}<span>${esc(moi.tu ? PARENTE.prenom(c.id) : nom(c))}</span></h2>
    <div class="liens"><button type="button" class="lien" data-changer>${moi.tu ? trad('Ce n\'est pas toi ?') : trad('Changer de personne')}</button>${ecrire ? `<a class="lien" href="${esc(ecrire)}" title="${trad('Écrire à propos de l\'arbre : un souvenir, une correction, une photo')}">${trad('Partager un souvenir')}</a>` : ''}</div>
    <nav class="entrer" aria-labelledby="entrer-titre"><div class="entrer-tete"><h3 id="entrer-titre">${trad('Comment voir l\'arbre ?')}</h3><a class="lien" href="aide.html">${trad('Comparer')}</a></div>
      <div class="vers">${VUES.map(([h, t, quoi, d]) => `<a href="arbre.html${h}">${icone(d)}<span><b>${t}</b> <small>${quoi}</small></span>${icone('<path class="fleche" d="M4 12h16M13 5l7 7-7 7"/>')}</a>`).join('')}</div></nav>`;
}
function choisir(id) {
  garder({ id, tu: !!P.get(id).vivant }); afficherBande(false); afficherRecit(i);
  $('.vers a').focus({ preventScroll: true });
}
function rechercher(ouvrir) {
  $('.recherche').hidden = !ouvrir; $('.generations').hidden = $('.question .visite').hidden = ouvrir;
  if (ouvrir) $('.recherche input').focus(); else { $('.recherche input').value = ''; $('.recherche ul').innerHTML = ''; }
}
$('#bande').addEventListener('input', e => {
  const v = e.target.value.trim();
  const t = trouver(D.personnes, v, p => [p.prenom, masque(p) ? '' : p.autresPrenoms, p.nom, p.surnom, fam(p)]).slice(0, 5);
  $('.recherche ul').innerHTML = t.map(p => `<li><button type="button" data-moi="${p.id}">${glyphe(p)}<b>${esc(nom(p))}</b><small>${masque(p) ? '' : esc(anNaissance(p))}</small></button></li>`).join('') || (v ? `<li class="rien">${trad('Aucun nom trouvé')}</li>` : '');
});

document.addEventListener('click', e => {
  const b = e.target.closest('button, a'); if (!b) return; const d = b.dataset;
  if (d.pas) afficherRecit(i + +d.pas);
  else if (d.moi) choisir(d.moi);
  else if ('suite' in d) { const o = document.body.classList.toggle('deplie'); b.textContent = o ? trad('Réduire') : trad('Lire la suite'); b.setAttribute('aria-expanded', o); if (!o) $('#recit .texte').scrollTop = 0; dessinerCarte(); }
  else if ('chercher' in d) rechercher(true);
  else if ('annuler' in d) rechercher(false);
  else if ('changer' in d) { afficherBande(true); $('.prenom')?.focus({ preventScroll: true }); }
  else if ('visite' in d) garder({ visite: true });
});
document.addEventListener('keydown', e => {
  if (e.target.matches('input')) { if (e.key === 'Escape') rechercher(false); else if (e.key === 'Enter') $('.recherche li button')?.click(); return; }
  if (e.key === 'ArrowRight') afficherRecit(i + 1); else if (e.key === 'ArrowLeft') afficherRecit(i - 1);
});

poserChoixLangue($('.aide'), 'afterend');
$('#titre').innerHTML = titreFamilles(D); $('#titre').classList.toggle('long', $('#titre').textContent.length > 34);   // plus petit là où la place manque (langue.css)
$('#compte').textContent = D.personnes.length ? compter(D.personnes.length, new Set(D.personnes.map(fam)).size) : '';
document.title = D.meta.titre || document.title;
afficherBande(); afficherRecit(0); brancherContact(destinataire(D));
// Plusieurs arbres ouverts à ce visiteur : un lien vers la page de choix
fetch('/acces/arbres').then(r => r.ok ? r.json() : null).then(d => { $('#autres').hidden = !(d?.arbres.length > 1); }).catch(() => { /* pas de lien */ });
document.fonts?.ready.then(mesurer);
new ResizeObserver(mesurer).observe($('.scene'));
// Retour depuis l'arbre (page gardée en mémoire par le navigateur) : le choix a pu changer là-bas
addEventListener('pageshow', e => { if (!e.persisted) return; moi = lireMoi(); afficherBande(); afficherRecit(i); });
