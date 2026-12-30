// Point d'entrée du site. Données : data/famille.json de l'arbre affiché (js/arbre.js, format décrit dans DATA.md).
import { jourMois, langue, min1, trad, tradN } from './langue.js';
import { QUAL, cap, esc, fam, nom, teinte } from './texte.js';
import { poserChoixLangue } from './choix-langue.js';
import { poserFond } from './fond-carte.js';
import { chargerArbre, garderMoi, trouverMoi } from './arbre.js';
import { masque } from './vivants.js';
import { estimerAnnees, lireDate } from './annees.js';
import { douteux, lireNote, signalements, vie } from './certitude.js';
import { generationsProches } from './proches.js';
import { compter, titreFamilles } from './familles.js';
import { creerParente, de as deNom, roleUnion } from './parente.js';
import { ascendants, detailler, repartir } from './repartition.js';
import { creerDisposition } from './disposition.js';
import { choisirVoie } from './voies.js';
import { creerLignee } from './lignee.js';
import { sansAccent, trouver, trouverTout } from './recherche.js';
import { brancherContact, destinataire, lienContact } from './contact.js';
import { arriver, creerCorrespondance } from './correspondance.js';
import { ouvrirVisionneuse, photosDe, photosUnion, placerVignette } from './photos.js';
import { pasMolette, rendrePage } from './zoom.js';
import { creerVisite } from './visite.js';
const D = await chargerArbre();
const CORR = creerCorrespondance(D);
document.title = D.meta?.titre || document.title;
const P = new Map(D.personnes.map(p => [p.id, p]));
const UNIONS = new Map(D.unions.map(u => [u.id, u]));
const ET = ` ${trad('et')} `; // entre deux personnes
const LIEU = id => (id && D.lieux[id]?.nom) || '';
const an = e => { const m = (e?.date || '').match(/\d{4}/); return m ? +m[0] : null; };
// Dates et années : police à chasse fixe (les chiffres s'alignent d'une ligne à l'autre)
const md = v => v || v === 0 ? `<span class="date">${v}</span>` : '';
const urlSure = u => /^https?:\/\//i.test(u || '') ? esc(u) : '';
// Source d'un fait (champ « acte » de DATA.md) : registre, cote, vue et lien vers l'image
const srcHtml = a => { if (!a?.source && !a?.url) return '';
  const t = [esc(a.source), a.cote ? `${trad('cote')} ` + esc(a.cote) : '', a.vue ? `${trad('vue')} ` + esc(a.vue) : ''].filter(Boolean).join(', ');
  const u = urlSure(a.url);
  return `<span class="fait-src">${trad('Source : {0}', t)}${u ? `, <a href="${u}" target="_blank" rel="noopener">${trad('voir')}</a>` : ''}</span>`; };
// --- Pays et régions (champs « pays » et « region » des lieux) ---
// Le détail suit la place : code discret hors de France sur le plan et dans Couples, pastille + région + pays dans la fiche.
const CHEZ = D.meta.pays || 'FR'; // pays de la famille : son code n'est pas répété sur le plan
const PAYS = {
  FR: { nom: trad('France'), drap: 'linear-gradient(90deg,#002654 33.4%,#fff 0 66.6%,#ce1126 0)', c: '#3b5b8c' },
  AT: { nom: trad('Autriche'), drap: 'linear-gradient(#c8102e 33.4%,#fff 0 66.6%,#c8102e 0)', c: '#b8323f' },
  IT: { nom: trad('Italie'), drap: 'linear-gradient(90deg,#009246 33.4%,#fff 0 66.6%,#ce2b37 0)', c: '#3d8a5c' },
  BE: { nom: trad('Belgique'), drap: 'linear-gradient(90deg,#000 33.4%,#fdda24 0 66.6%,#ef3340 0)', c: '#a8862a' },
  DE: { nom: trad('Allemagne'), drap: 'linear-gradient(#000 33.4%,#dd0000 0 66.6%,#ffce00 0)', c: '#5b6570' },
  ES: { nom: trad('Espagne'), drap: 'linear-gradient(#aa151b 25%,#f1bf00 0 75%,#aa151b 0)', c: '#b07a1e' },
  MC: { nom: trad('Monaco'), drap: 'linear-gradient(#ce1126 50%,#fff 0)', c: '#a84a5e' },
  RU: { nom: trad('Russie'), drap: 'linear-gradient(#fff 33.4%,#0039a6 0 66.6%,#d52b1e 0)', c: '#4a6fa5' },
  DZ: { nom: trad('Algérie'), drap: 'linear-gradient(90deg,#006233 50%,#fff 0)', c: '#4d7c5a' },
  US: { nom: trad('États-Unis'), drap: 'linear-gradient(90deg,#3c3b6e 45%,#b22234 0)', c: '#4f5d8a' },
  CH: { nom: trad('Suisse'), drap: `url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%22-16 -16 32 32%22%3E%3Cpath fill=%22%23da291c%22 d=%22M-60-40H60v80H-60z%22/%3E%3Cpath fill=%22%23fff%22 d=%22M-3-10h6v7h7v6h-7v7h-6v-7h-7v-6h7z%22/%3E%3C/svg%3E') center/cover`, c: '#b5473c' },
  GB: { drap: 'linear-gradient(90deg,#012169 33.4%,#fff 0 66.6%,#c8102e 0)', c: '#46588f' },
  IE: { drap: 'linear-gradient(90deg,#169b62 33.4%,#fff 0 66.6%,#ff883e 0)', c: '#3f8463' },
  PT: { drap: 'linear-gradient(90deg,#046a38 40%,#da291c 0)', c: '#8a5a3c' },
  NL: { drap: 'linear-gradient(#ae1c28 33.4%,#fff 0 66.6%,#21468b 0)', c: '#a5603a' },
  PL: { drap: 'linear-gradient(#fff 50%,#dc143c 0)', c: '#a84a5e' },
  SE: { drap: 'linear-gradient(90deg,transparent 30%,#fecc02 0 50%,transparent 0),linear-gradient(#006aa7 40%,#fecc02 0 60%,#006aa7 0)', c: '#3f7196' },
  // Croissant et étoile : un dessin, là où des bandes suffisent aux autres
  TN: { nom: trad('Tunisie'), drap: `url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%22-60 -40 120 80%22%3E%3Cpath fill=%22%23e70013%22 d=%22M-60-40H60v80H-60z%22/%3E%3Ccircle fill=%22%23fff%22 r=%2220%22/%3E%3Ccircle fill=%22%23e70013%22 r=%2215%22/%3E%3Ccircle fill=%22%23fff%22 cx=%224%22 r=%2212%22/%3E%3Cpath fill=%22%23e70013%22 d=%22M-5 0l16.281-5.29L1.22 8.56V-8.56L11.281 5.29z%22/%3E%3C/svg%3E') center/cover`, c: '#c4573a' },
};
// Pays sans nom ci-dessus : celui que le navigateur connaît, dans la langue du visiteur
const paysConnus = new Intl.DisplayNames([langue], { type: 'region', fallback: 'code' });
const paysNom = c => { if (!c) return ''; try { return PAYS[c]?.nom || paysConnus.of(c); } catch { return c; } };
const pastille = c => c ? `<i class="pastille" style="--drap:${PAYS[c]?.drap || '#c3c9c3'}" title="${paysNom(c)}"></i>` : '';
const paysDe = l => D.lieux[l]?.pays || '';
const codeAilleurs = l => paysDe(l) && paysDe(l) !== CHEZ ? paysDe(l) : '';
// « pastille Saône-et-Loire, France » ; court : sans le pays
const ouHtml = (l, court) => { const x = D.lieux[l]; if (!x?.pays && !x?.region) return '';
  return `<span class="loc">${pastille(x.pays)}${[x.region, court ? '' : paysNom(x.pays)].filter(Boolean).join(', ')}</span>`; };
// Grandes familles : étiquette et trait épais sur le plan ; une famille « discrete » garde seulement sa couleur
const GRANDES = new Set(Object.entries(D.meta.familles || {}).filter(([, v]) => !v.discrete).map(([k]) => k));
function couleur(f) {
  const c = D.meta.familles?.[f]?.couleur; if (c) return c;
  return d3.hcl(teinte(f), 45, 52).formatHex();
}

// --- Filiation ---
const parentsDe = new Map(), enfantsDe = new Map(), fratrieDe = new Map();
for (const u of D.unions) {
  const cs = u.conjoints.filter(id => P.has(id));
  for (const e of u.enfants || []) {
    parentsDe.set(e, cs);
    fratrieDe.set(e, (u.enfants || []).filter(x => x !== e));
    for (const c of cs) { if (!enfantsDe.has(c)) enfantsDe.set(c, []); enfantsDe.get(c).push(e); }
  }
}
const racine = D.meta.racine;
// Personne mise en avant d'un trait noir sur le plan : personne. Depuis que la fratrie est sur le plan, la racine n'est plus « le point de départ ».
const PIVOT = null;
// --- Lien de parenté (js/parente.js), vu de l'ancre ---
// L'ancre est la personne choisie à l'accueil (« Qui es-tu ? »), gardée sur l'appareil (localStorage, rien n'est envoyé) :
//   { id, tu: true }  une personne vivante de l'arbre : on la tutoie (« ton grand-père Lucien ») ;
//   { id, tu: false } quelqu'un qui n'est pas dans l'arbre et se rattache à cette personne : « le père de Agathe » ;
//   { visite: true }  simple visite : les liens sont donnés par rapport à la racine (« grand-père de Camille »).
poserChoixLangue(document.querySelector('.b-accueil'), 'afterend');
// Hauteur de la barre du haut (deux lignes sur téléphone)
const HAUT = () => document.querySelector('.bar').offsetHeight;
// … et du bandeau du bas : visite guidée sur téléphone, ou son invitation (js/visite.js)
const BAS = () => document.querySelector('.guide.bas')?.offsetHeight || 0;
const PARENTE = creerParente(D);
let PARENTS_U = new Map(); // mariages entre parents, remplie par la vue Couples
let moi = await trouverMoi(D);
let ancre = racine, tutoie = false;
function appliquerMoi() { const ok = !!(moi?.id && P.has(moi.id)); ancre = ok ? moi.id : racine; tutoie = ok && !!moi.tu; }
appliquerMoi();
// Repère « Vous êtes ici » sur le plan : { gare, texte, detail } (calculé par placerRepere, dessiné par etiquettes)
let repere = null, ptsLignes = null;
function parenteHtml(id) {
  if (id === ancre && tutoie) return `<div class="parente"><p>${trad('C\'est toi.')}</p><small class="parente-aide">${trad('Chaque fiche te dit ton lien avec la personne. Pour changer, touche ton prénom en haut de l\'écran.')}</small></div>`;
  const r = PARENTE.lien(ancre, id, { tu: tutoie }); if (!r) return '';
  const station = (e, i) => { const p = P.get(e.id), c = e.id === PIVOT ? '#18212b' : couleur(fam(p));
    const lien = x => i === 0 ? `<b>${esc(PARENTE.prenom(x))}</b>` : `<a href="#" data-id="${x}">${esc(PARENTE.prenom(x))}</a>`;
    return `<li${i === r.etapes.length - 1 ? ' class="ici"' : ''}>${glyphe(p.sexe, c, 10, i === r.etapes.length - 1)}<span>${e.role ? `<small>${esc(e.role)}</small>` : ''}${lien(e.id)}${e.avec ? ` ${trad('et')} ` + lien(e.avec) : ''}</span></li>`; };
  // Chemin long : on garde le départ (jusqu'aux grands-parents) et l'arrivée, le milieu se déplie
  const n = r.etapes.length, plie = n > 6 ? [3, n - 2] : null;
  const lis = r.etapes.map((e, i) => plie && i >= plie[0] && i < plie[1] ? station(e, i).replace('<li', '<li data-plie hidden') : station(e, i));
  if (plie) lis.splice(plie[0], 0, `<li class="replie"><button type="button">${trad('+ {0} générations', plie[1] - plie[0])}</button></li>`);
  return `<div class="parente"><p>${esc(r.phrase)}</p><ol class="ariane">${lis.join('')}</ol></div>`;
}
const anc = new Set();
(function monter(id) { if (anc.has(id)) return; anc.add(id); (parentsDe.get(id) || []).forEach(monter); })(racine);

// --- Années et certitude (calcul dans js/annees.js ; jamais d'année estimée pour un vivant) ---
// Un seul code partout : « 1822 » lue sur un acte, « v. 1850 » approchée (âge déclaré, « avant », « après »),
// « ≈1792 » estimée par le site d'après la famille (gare en pointillés sur le plan), « ? » vrai doute (js/certitude.js).
const ANNEES = estimerAnnees(D);
const annee = new Map([...anc].filter(id => ANNEES.has(id)).map(id => [id, ANNEES.get(id).annee]));
const estimee = id => ANNEES.get(id)?.niveau === 'estime';
// Année d'un événement avec son qualificatif : « 1877 », « av. 1877 »
const anQ = e => { const d = lireDate(e); return d ? (QUAL[d.q] || '') + d.y : ''; };
// Année de naissance affichée : lue, approchée, sinon estimée
const naisTxt = p => masque(p) ? '' : anQ(p.naissance) || anQ(p.bapteme) || (estimee(p.id) ? '≈' + ANNEES.get(p.id).annee : '');
const decesTxt = p => masque(p) ? '' : anQ(p.deces) || anQ(p.inhumation);
// Vie en une ligne : « 1830 – 1890 », ou « née en 1830 » si la mort est inconnue ; version HTML avec le lieu de naissance
const vieTxt = p => vie(p, naisTxt(p), decesTxt(p));
const vieHtml = (p, lieu) => vie(p, naisTxt(p), decesTxt(p), lieu ? esc(LIEU(lieu)) : '', md);
// Même ligne pour un vivant, ou « personne vivante » s'il est masqué ou sans date ni lieu
const vieOuVivant = (p, lieu) => (masque(p) ? '' : vieHtml(p, lieu)) || (p.vivant ? trad('personne vivante') : '');
const anOuTiret = p => md(naisTxt(p)) || (p.vivant ? '' : '—');
const DOUTEUX = new Set(D.personnes.filter(douteux).map(p => p.id));
const gen = new Map([[racine, 0]]);
(function g(id) { for (const x of parentsDe.get(id) || []) if (!gen.has(x)) { gen.set(x, gen.get(id) + 1); g(x); } })(racine);

// --- Échelle de temps compressée avant 1800 ---
const Y = yr => yr < 1800 ? (yr - 1590) * 0.9 : 210 * 0.9 + (yr - 1800) * 3.2;
const yAuj = Y(1940);
const genVivMax = Math.max(0, ...[...anc].filter(id => P.get(id).vivant).map(id => gen.get(id)));
// Rangées des vivants : les générations d'ancêtres vivants tous les 62, puis la fratrie et ses enfants tous les 96
// (la place d'un nœud de couple et d'un rail d'enfants entre deux rangées)
const yViv = g => g >= 1 ? yAuj + (genVivMax - g + 1) * 62 : yAuj + genVivMax * 62 + (1 - g) * 96;
// Un ancêtre mort dont le conjoint est vivant se met sur la rangée de ce conjoint : leur nœud de mariage est à égale distance des deux
const conjointVivant = id => D.unions.some(u => u.conjoints.includes(id) && (u.enfants || []).some(e => anc.has(e)) && u.conjoints.some(x => x !== id && anc.has(x) && P.get(x).vivant));
const yDe = id => P.get(id).vivant || desc.has(id) || conjointVivant(id) ? yViv(gen.get(id)) : Y(annee.get(id) ?? 1900);

// --- Colonnes : chaque ligne (même famille de parent en enfant) garde sa colonne ;
//     l'autre parent ouvre une colonne voisine, côté extérieur. ---
const col = new Map(); let cur = 0; const vu = new Set();
function poser(id, cote) {
  vu.add(id);
  const ps = (parentsDe.get(id) || []).filter(x => anc.has(x) && !vu.has(x));
  const A = ps.find(x => fam(P.get(x)) === fam(P.get(id)));
  const Bs = ps.filter(x => x !== A);
  let seq;
  if (A) seq = cote === 'g' ? [...Bs.map(b => ['b', b]), ['a', A]] : [['a', A], ...Bs.map(b => ['b', b])];
  else if (Bs.length === 2) seq = [['b', Bs[0]], ['soi'], ['b', Bs[1]]];
  else seq = cote === 'g' ? [...Bs.map(b => ['b', b]), ['soi']] : [['soi'], ...Bs.map(b => ['b', b])];
  for (const [t, x] of seq) {
    if (t === 'soi') col.set(id, cur++);
    else if (!vu.has(x)) { poser(x, cote); if (t === 'a') col.set(id, col.get(x)); }
  }
  if (!col.has(id)) col.set(id, cur++);
}
{ vu.add(racine); const [pere, mere] = (parentsDe.get(racine) || []);
  if (pere) poser(pere, 'g'); cur += 0.6; col.set(racine, cur); cur += 0.6; if (mere) poser(mere, 'd'); }

// --- Les vivants du bas : la fratrie de la racine, ses conjoints et ses enfants, gares à part entière ---
// Comme la vue Couples : un couple = un trait entre les conjoints, un nœud neutre au milieu ; du nœud descend une ligne
// jusqu'à un rail où pendent les enfants, de l'aîné (à gauche) au plus jeune (ordre de l'union). Les parents de la racine
// rejoignent de même un nœud neutre sous eux, d'où part toute la fratrie : aucune ligne ne se croise.
const desc = new Set();
const ESP_C = 4.4, ESP_E = 5, MARGE = 3; // en colonnes : conjoint, enfants voisins, blocs voisins
// Rangée de blocs : ancres de gauche à droite (écart minimal, blocs sans chevauchement), le tout centré sur m
function ranger(blocs, m) {
  const a = []; blocs.forEach((b, j) => a.push(j ? Math.max(a[j - 1] + ESP_E, a[j - 1] + blocs[j - 1].hi + MARGE - b.lo) : 0));
  const d = m - (a[0] + a[a.length - 1]) / 2; return a.map(x => x + d);
}
// Bloc d'une personne, en positions relatives (dx en colonnes, g génération) : elle, ses conjoints, leurs enfants.
// Premier conjoint du côté « cote », le suivant de l'autre côté ; les enfants de chaque union centrés sous son nœud.
function bloc(id, g, cote, pris) {
  pris.add(id); const pos = new Map([[id, { dx: 0, g }]]); let lo = 0, hi = 0;
  const noeuds = [], n = { '-1': 0, '1': 0 };
  D.unions.filter(u => u.conjoints.includes(id)).forEach((u, i) => {
    const autre = u.conjoints.find(x => x !== id && P.has(x) && !anc.has(x) && !pris.has(x)); let m = 0;
    if (autre) { const sd = i % 2 ? -cote : cote, dx = sd * ESP_C * ++n[sd]; pris.add(autre); pos.set(autre, { dx, g }); lo = Math.min(lo, dx); hi = Math.max(hi, dx); m = dx / 2; }
    noeuds.push({ u, m });
  });
  let libre = -Infinity;
  for (const { u, m } of noeuds.sort((x, y) => x.m - y.m)) {
    const kids = (u.enfants || []).filter(e => P.has(e) && !pris.has(e)); if (!kids.length) continue;
    const bs = kids.map(e => bloc(e, g - 1, cote, pris));
    let as = ranger(bs, m); const gauche = as[0] + bs[0].lo;
    if (gauche < libre) as = as.map(x => x + libre - gauche);
    bs.forEach((b, j) => { for (const [k, v] of b.pos) pos.set(k, { dx: v.dx + as[j], g: v.g }); lo = Math.min(lo, as[j] + b.lo); hi = Math.max(hi, as[j] + b.hi); });
    libre = as[as.length - 1] + bs[bs.length - 1].hi + MARGE;
  }
  return { pos, lo, hi };
}
{ const u0 = D.unions.find(u => (u.enfants || []).includes(racine));
  const parNaissance = u0 ? u0.enfants.filter(e => P.has(e)) : [racine], i0 = parNaissance.indexOf(racine), pris = new Set();
  // Un seul conjoint, donc à gauche de la racine : les aînés passent à sa droite, sinon il la séparerait d'eux (de même dans disposition.js)
  const seul = D.unions.filter(u => u.conjoints.includes(racine) && u.conjoints.some(x => x !== racine && P.has(x))).length === 1;
  const fr = seul ? [racine, ...parNaissance.filter(e => e !== racine)] : parNaissance;
  // Conjoint à gauche pour les aînés de la racine, à droite pour les cadets ; la racine : premier à gauche
  const bs = fr.map(e => bloc(e, 0, parNaissance.indexOf(e) > i0 ? 1 : -1, pris));
  const ps = (parentsDe.get(racine) || []).filter(x => col.has(x));
  const m = ps.length ? d3.mean(ps, x => col.get(x)) : col.get(racine);
  // La racine en tête de sa fratrie : juste sous le nœud de ses parents, comme dans la vue Couples ; sinon la rangée est centrée sous lui
  const as0 = ranger(bs, m), as = seul && ps.length ? as0.map(x => x + m - as0[0]) : as0;
  bs.forEach((b, j) => { for (const [k, v] of b.pos) { col.set(k, as[j] + v.dx); gen.set(k, v.g); if (!anc.has(k)) desc.add(k); } });
}
const U = 46;
const st = [...anc, ...desc].map(id => { const p = P.get(id); const f = fam(p);
  return { id, p, f, x: 60 + col.get(id) * U, y: yDe(id), grande: GRANDES.has(f) || id === PIVOT, c: id === PIVOT ? '#18212b' : couleur(f) }; });
const S = new Map(st.map(s => [s.id, s]));

// Arêtes parent -> enfant (couleur du parent), tracé octilinéaire
function trace(a, b) {
  if (a.x === b.x) return `M${a.x},${a.y} V${b.y}`;
  const dx = Math.abs(b.x - a.x), dy = b.y - a.y, sg = Math.sign(b.x - a.x);
  if (dy >= dx) return `M${a.x},${a.y} V${b.y - dx} L${b.x},${b.y}`;
  return `M${a.x},${a.y} L${a.x + sg * dy},${b.y} H${b.x}`;
}
// Unions dont un enfant est parmi les vivants du bas : dessinées en couple (nœud neutre, ligne, rail des enfants)
const familles = D.unions.filter(u => (u.enfants || []).some(e => e === racine || desc.has(e))).map(u => {
  const cs = u.conjoints.map(x => S.get(x)).filter(Boolean), ks = (u.enfants || []).map(x => S.get(x)).filter(Boolean);
  if (!cs.length || !ks.length) return null;
  const n = cs.length === 1 ? { x: cs[0].x, y: cs[0].y }
    : { x: (cs[0].x + cs[1].x) / 2, y: cs.every(c => anc.has(c.id)) ? Math.max(cs[0].y, cs[1].y) + 34 : cs[0].y };
  const ry = Math.min(...ks.map(k => k.y)) - 34;
  return { id: u.id, cs, ks, n, enfants: ks.map(k => k.id), haut: cs.length === 2 && cs.every(c => anc.has(c.id)),
    // Du nœud au rail, puis pour chaque enfant son bout de rail (du pied de la tige jusqu'à lui) et sa chute :
    // seul le chemin le plus court vers la personne choisie reste en valeur
    tige: `M${n.x},${n.y} V${ry}`, chutes: ks.map(k => ({ id: k.id, c: k.c, rail: `M${n.x},${ry} H${k.x}`, d: `M${k.x},${ry} V${k.y}` })) };
}).filter(Boolean);
// Conjoint placé sous le rail d'une fratrie, entre deux enfants : le nom de sa famille se met à gauche de sa gare, sinon dessous, pas sur le rail
const sousRail = s => familles.some(({ n, ks }) => ks.some(k => k.y === s.y) && !ks.includes(s) && s.x > Math.min(n.x, ...ks.map(k => k.x)) && s.x < Math.max(n.x, ...ks.map(k => k.x)));
const parFamille = new Set(familles.flatMap(f => f.enfants));
const aretes = [];
for (const s of st) if (!parFamille.has(s.id)) for (const pid of parentsDe.get(s.id) || []) if (S.has(pid)) {
  const a = S.get(pid); aretes.push({ a, b: s, f: a.f, c: a.c, grande: a.grande && a.f === s.f, d: trace(a, s) });
}
// Parents ancêtres (Marc et Hélène) : chacun rejoint le nœud neutre sous eux, dans sa couleur
for (const fm of familles) if (fm.haut) for (const a of fm.cs) {
  const b = { id: fm.id, x: fm.n.x, y: fm.n.y, enfants: fm.enfants };
  aretes.push({ a, b, f: a.f, c: a.c, grande: a.grande && fm.ks.some(k => k.f === a.f), d: trace(a, b) });
}
// Une arête reste en valeur si ses deux bouts y sont (vers un nœud : le parent et l'un des enfants)
const garde = (d, ps) => ps.has(d.a.id) && (d.b.enfants ? d.b.enfants.some(e => ps.has(e)) : ps.has(d.b.id));
// Couples de la fratrie : un trait horizontal entre les conjoints (ils n'ont pas toujours d'enfant commun), en deux moitiés,
// de chaque conjoint au nœud : depuis un ancêtre, seule celle de son descendant mène aux petits-enfants
const alliances = D.unions.filter(u => u.conjoints.length === 2 && u.conjoints.every(x => S.has(x)) && u.conjoints.some(x => desc.has(x)))
  .flatMap(u => { const [a, b] = u.conjoints.map(x => S.get(x)), m = (a.x + b.x) / 2;
    return [[a, b], [b, a]].map(([de, autre]) => ({ id: u.id, de, autre, enfants: u.enfants || [], d: `M${de.x},${de.y} H${m}` })); });
// Les gros traits dessous, les fins dessus : au croisement, la ligne fine passe par-dessus
aretes.sort((x, y) => y.grande - x.grande);
// Têtes de ligne : gare dont aucun parent n'est de la même famille
const tetesToutes = st.filter(s => s.id !== racine && !(parentsDe.get(s.id) || []).some(x => S.has(x) && S.get(x).f === s.f));
const tailleLigne = s => { let n = 1, c = s; for (;;) { const e = (enfantsDe.get(c.id) || []).map(x => S.get(x)).find(x => x && x.f === c.f); if (!e) return n; n++; c = e; } };
const tetes = tetesToutes.filter(s => s.grande || tailleLigne(s) >= 2);

// --- Dessin ---
const svg = d3.select('#plan');
const monde = svg.append('g');
const gAxe = monde.append('g'), gLignes = monde.append('g'), gFrat = monde.append('g'), gGares = monde.append('g');
// Forme des gares selon le sexe : rond = femme, carré arrondi = homme, losange = inconnu
function forme(sexe, r) {
  if (sexe === 'F') return `M${-r},0a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0Z`;
  if (sexe === 'M') { const h = r * 0.9, q = r * 0.32; return `M${-h + q},${-h}H${h - q}Q${h},${-h} ${h},${-h + q}V${h - q}Q${h},${h} ${h - q},${h}H${-h + q}Q${-h},${h} ${-h},${h - q}V${-h + q}Q${-h},${-h} ${-h + q},${-h}Z`; }
  const d = r * 1.15; return `M0,${-d}L${d},0L0,${d}L${-d},0Z`;
}
const glyphe = (sexe, c, t = 14, plein = false) => `<svg width="${t}" height="${t}" viewBox="-8 -8 16 16" style="vertical-align:-2px"><path d="${forme(sexe, 6)}" style="fill:${plein ? c : '#fff'};stroke:${c}" stroke-width="2.6"/></svg>`;
const maj1 = t => t.charAt(0).toUpperCase() + t.slice(1);
const accord = (p, m, f, x) => p?.sexe === 'F' ? f : p?.sexe === 'M' ? m : x;
const gLab = svg.append('g');
const xMax = d3.max(st, s => s.x) + 140;
// Trame des années : une ligne par repère
const REPERES = [...[1600, 1700, 1800, 1850, 1900].map(yr => ({ y: Y(yr), txt: String(yr) })), { y: yAuj - 20, txt: trad('aujourd\'hui'), tirets: '3 4' }];
const lignesAxe = gAxe.selectAll('line').data(REPERES).join('line').attr('x1', 0).attr('x2', xMax).attr('y1', d => d.y).attr('y2', d => d.y)
  .attr('stroke', '#d6dad6').attr('stroke-dasharray', d => d.tirets || null).attr('vector-effect', 'non-scaling-stroke');
// Années à taille fixe (12 px ; téléphone : de 7,5 px, plan entier, à 12 px, zoom 1 et plus) : au bout gauche des lignes ; s'il sort de l'écran, au bord droit, et les lignes vont jusqu'à ce bord.
// droite : bord droit visible du plan ; renvoie la place prise, que les noms évitent
const gAnnees = svg.insert('g', () => gLab.node()).attr('id', 'annees');
function majAnnees(t, droite) {
  const x0 = t.applyX(0) + 4, aDroite = x0 < 0, bas = innerHeight, places = [];
  const px = innerWidth > 760 ? 12 : 7.5 + 4.5 * Math.max(0, Math.min(1, (t.k - 0.15) / 0.85));
  gAnnees.style('font-size', px + 'px');
  lignesAxe.attr('x2', aDroite ? Math.max(xMax, t.invertX(droite)) : xMax);
  const l = REPERES.map(d => ({ ...d, sy: t.applyY(d.y) - 5 })).filter(d => d.sy > HAUT() + 12 && d.sy < bas);
  const gene = ['#mini', '#ctl-plan'].map(s => document.querySelector(s)?.getBoundingClientRect()).filter(b => b?.width);
  gAnnees.selectAll('text').data(l, d => d.txt).join('text').attr('class', 'axe').attr('text-anchor', aDroite ? 'end' : 'start').text(d => d.txt).attr('y', d => d.sy)
    .attr('x', d => { const w = d.txt.length * px * 0.59 + 4, h = px + 2; if (!aDroite) { places.push({ x: x0, y: d.sy - px + 1, w, h }); return x0; }
      let x = droite - 8;
      for (const b of gene) if (d.sy > b.top - 4 && d.sy - 12 < b.bottom + 4 && x > b.left - 6 && x - w < b.right + 6) x = b.left - 8;
      places.push({ x: x - w, y: d.sy - px + 1, w, h }); return x; });
  return places;
}

// Chaque arête = un groupe : un liseré de la couleur du fond (le « pont » aux croisements) sous le trait coloré
const lignes = gLignes.selectAll('g').data(aretes).join(en => { const g = en.append('g').attr('class', d => 'ligne' + (d.b.enfants && !d.grande ? ' bas' : ''));
    g.append('path').attr('class', 'liseré').attr('stroke', '#eef0ee'); g.append('path').attr('class', 'trait'); return g; })
  .on('click', (e, d) => { e.stopPropagation(); basculerSel('f', d.f, () => ouvrirFamille(d.f), e); });
lignes.selectAll('path').attr('d', d => d.d).attr('vector-effect', 'non-scaling-stroke');
lignes.select('.trait').attr('stroke', d => d.c);
// Épaisseur selon le zoom : l'écart entre deux colonnes (U × k pixels) borne la largeur, pour que des lignes voisines
// ne se fondent pas en un gros trait quand on dézoome ; plein tarif quand il y a de la place.
function majLignes(k) {
  const e = U * k, gr = Math.max(2, Math.min(6, e * 0.14)), fi = Math.max(1.3, Math.min(3.5, e * 0.085)), li = Math.max(1, Math.min(1.8, e * 0.04));
  lignes.select('.trait').attr('stroke-width', d => d.grande ? gr : fi);
  lignes.select('.liseré').attr('stroke-width', d => (d.grande ? gr : fi) + 2 * li);
}
const gares = gGares.selectAll('g').data(st).join('g').attr('class', d => 'gare' + (d.id === racine || desc.has(d.id) ? ' bas' : '')).on('click', (e, d) => { e.stopPropagation(); basculerSel('p', d.id, () => ouvrirPersonne(d.id), e); });
gares.append('circle').attr('class', 'cible').attr('fill', 'transparent');
gares.append('path').attr('class', 'pt').attr('fill', d => d.id === PIVOT ? '#18212b' : '#fff').attr('stroke', d => d.c);

const alliancesG = gFrat.selectAll('path.alliance').data(alliances).join('path').attr('class', 'alliance ligne bas').attr('d', d => d.d).attr('fill', 'none').attr('stroke', '#5b6570').attr('stroke-width', 2.6).style('stroke-linecap', 'butt').attr('vector-effect', 'non-scaling-stroke')
  .on('click', (e, d) => { e.stopPropagation(); basculerSel('u', d.id, () => ouvrirUnion(d.id), e); });
// Nœuds neutres des couples, ligne vers le rail des enfants, puis un trait par enfant (dans sa couleur)
const famillesG = gFrat.selectAll('g.famille').data(familles).join('g').attr('class', 'famille ligne bas').on('click', (e, d) => { e.stopPropagation(); basculerSel('u', d.id, () => ouvrirUnion(d.id), e); });
famillesG.append('path').attr('d', d => d.tige).attr('stroke', '#5b6570').attr('stroke-width', 2.4).attr('vector-effect', 'non-scaling-stroke');
famillesG.selectAll('path.rail').data(d => d.chutes).join('path').attr('class', 'rail bas').attr('d', d => d.rail).attr('stroke', '#5b6570').attr('stroke-width', 2.4).attr('vector-effect', 'non-scaling-stroke');
famillesG.selectAll('path.chute').data(d => d.chutes).join('path').attr('class', 'chute bas').attr('d', d => d.d).attr('stroke', d => d.c).attr('stroke-width', 2.4).attr('vector-effect', 'non-scaling-stroke');
// Mise en valeur : arêtes, couples, nœuds et traits d'enfants dont les deux bouts sont dans l'ensemble ; tout réafficher avec null
function estomper(ps) {
  estomperFratries(ps);
  lignes.classed('estompe', d => !!ps && !garde(d, ps)); gares.classed('estompe', d => !!ps && !ps.has(d.id));
  alliancesG.classed('estompe', d => !!ps && !(ps.has(d.de.id) && (ps.has(d.autre.id) || d.enfants.some(e => ps.has(e)))));
  // Une famille s'estompe d'un bloc, ou enfant par enfant si elle reste en valeur : jamais les deux (les opacités se multiplieraient)
  famillesG.each(function (d) {
    const hors = !!ps && !(d.cs.some(c => ps.has(c.id)) && d.enfants.some(e => ps.has(e)));
    d3.select(this).classed('estompe', hors).selectAll('path.chute, path.rail').classed('estompe', k => !!ps && !hors && !ps.has(k.id));
  });
}
famillesG.append('circle').attr('class', 'noeud').attr('cx', d => d.n.x).attr('cy', d => d.n.y).style('fill', '#fff').attr('stroke', '#5b6570').attr('vector-effect', 'non-scaling-stroke');

// --- Frères et sœurs dépliables : une ligne secondaire en pointillés part des parents ---
// Frères et sœurs pas encore sur le plan (ceux de la fratrie de la racine y sont déjà)
const cachees = id => (fratrieDe.get(id) || []).filter(x => !S.has(x));
const deplies = new Set(); let extras = [], spurs = []; const FR = new Map();
// Voie de chaque fratrie dépliée (js/voies.js) : gardée tant qu'elle reste dépliée, en ouvrir une autre ne la déplace pas
const voies = new Map();
function calculerFratries() {
  extras = []; spurs = []; FR.clear(); ptsLignes = null;
  for (const id of voies.keys()) if (!deplies.has(id)) voies.delete(id);
  for (const id of deplies) {
    const s = S.get(id); const sibs = cachees(id).map(x => P.get(x)).filter(Boolean);
    const cote = s.x < S.get(racine).x ? -1 : 1;
    const ps = (parentsDe.get(id) || []).map(x => S.get(x)).filter(Boolean);
    const ancre = ps.find(x => x.f === s.f) || ps[0] || null;
    const ys = sibs.map((p, i) => ({ p, y: !p.vivant && (an(p.naissance) || an(p.bapteme)) ? Y(an(p.naissance) || an(p.bapteme)) : s.y + (i + 1) * 20 })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ys.length; i++) if (ys[i].y - ys[i - 1].y < 20) ys[i].y = ys[i - 1].y + 20;
    if (!ys.length) continue;
    if (!voies.has(id)) { const f = { x: s.x, haut: Math.min(ys[0].y, ancre ? ancre.y : s.y), bas: ys[ys.length - 1].y, cote }; voies.set(id, { ...f, ...choisirVoie(f, [...voies.values()], st, U) }); }
    const { x: xs, sens } = voies.get(id);
    for (const { p, y } of ys) { const e = { id: p.id, p, f: s.f, c: s.c, x: xs, y, grande: false, frat: true, de: id, sens }; extras.push(e); FR.set(p.id, e); }
    // Une seule ligne secondaire : des parents jusqu'au premier frère ou sœur, puis droite jusqu'au dernier
    const haut = { x: xs, y: Math.min(ys[0].y, (ancre ? ancre.y : s.y) + Math.abs(xs - (ancre ? ancre.x : s.x)) + 4) };
    const debut = ancre ? trace(ancre, haut) : `M${s.x},${s.y} L${xs},${s.y + Math.abs(xs - s.x)}`;
    spurs.push({ de: id, c: s.c, d: `${debut} V${ys[ys.length - 1].y}` });
  }
  gFrat.selectAll('path.fl').data(spurs, d => d.de).join('path').attr('class', 'fl ligne')
    .attr('d', d => d.d).attr('stroke', d => d.c).attr('stroke-width', 2.5).attr('stroke-dasharray', '5 4').attr('fill', 'none').attr('vector-effect', 'non-scaling-stroke');
  gFrat.selectAll('g.fg').data(extras, d => d.de + d.id).join(en => { const g = en.append('g').attr('class', 'fg gare'); g.append('circle').attr('class', 'cible').attr('fill', 'transparent'); g.append('path').attr('class', 'pt').attr('fill', '#fff'); return g; })
    .attr('stroke', null).on('click', (ev, d) => { ev.stopPropagation(); basculerSel('p', d.id, () => ouvrirPersonne(d.id), ev); });
  estomperFratries(focusSet);
  majEchelle(d3.zoomTransform(svg.node())); majBarrePlan();
}
function basculerFratrie(id) {
  clearTimeout(deselDiff); // un clic à côté juste avant ne recentre pas le plan après coup
  if (deplies.has(id)) deplies.delete(id); else deplies.add(id);
  calculerFratries();
  if (deplies.has(id)) { const s = S.get(id); // Le parent de la même famille suffit : l'autre, souvent loin de là, rapetisserait le plan et les noms ne tiendraient plus
    const ps = (parentsDe.get(id) || []).map(x => S.get(x)).filter(Boolean);
    cadrer([s, ...extras.filter(e => e.de === id), ps.find(x => x.f === s.f) || ps[0]].filter(Boolean), 500); }
  if (volet.classList.contains('ouvert') && voletId) ouvrirPersonne(voletId, false);
}
// Fratries dépliées : en couleur seulement si l'un des leurs, sur le plan, est dans l'ensemble en valeur
const fratrieAllumee = (de, ps) => !ps || ps.has(de) || (fratrieDe.get(de) || []).some(x => ps.has(x));
function estomperFratries(ps) { gFrat.selectAll('path.fl, g.fg').classed('estompe', d => !fratrieAllumee(d.de, ps)); }
const libFratrie = (ids) => { const ps = ids.map(x => P.get(x)).filter(Boolean); const f = ps.filter(p => p.sexe === 'F').length, m = ps.filter(p => p.sexe === 'M').length, x = ps.length - f - m;
  return [m ? tradN(m, '{0} frère', '{0} frères', m) : '', f ? tradN(f, '{0} sœur', '{0} sœurs', f) : '', x ? tradN(x, '{0} autre', '{0} autres', x) : ''].filter(Boolean).join(', '); };

// Seuil de clic : d3 compte par défaut le moindre déplacement (1 px) entre l'appui et le relâchement comme un glisser,
// et annule alors le clic ; une main qui tremble devait cliquer deux fois. Jusqu'à 5 px, c'est un clic.
const CLIC_PX = 5;
// Tant que le geste peut encore être un clic, les étiquettes suivent d'un bloc sans être redessinées : sinon le bouton
// pressé (« + 3 frères », « Replier », un nom) est détruit sous la souris et le clic se perd.
let appuiPlan = null;
rendrePage();
const zoom = d3.zoom().scaleExtent([0.15, 6]).clickDistance(CLIC_PX).wheelDelta(pasMolette)
  .on('start', e => { appuiPlan = /^(mousedown|touchstart)$/.test(e.sourceEvent?.type) ? e.transform : null; })
  .on('zoom', ({ transform: t }) => {
    monde.attr('transform', t);
    if (appuiPlan) {
      const dx = t.x - appuiPlan.x, dy = t.y - appuiPlan.y;
      if (t.k === appuiPlan.k && Math.hypot(dx, dy) <= CLIC_PX) { gLab.attr('transform', `translate(${dx},${dy})`); return; }
      appuiPlan = null;
    }
    majEchelle(t); majMini(t);
  });
svg.call(zoom).on('dblclick.zoom', null);

function majEchelle(t) {
  const k = t.k; majLignes(k);
  const toutes = d3.selectAll('#plan .gare');
  toutes.attr('transform', d => `translate(${d.x},${d.y})`);
  toutes.select('.pt').attr('d', d => forme(d.p.sexe, (d.id === PIVOT ? 9 : d.grande ? 6 : d.frat ? 4 : 4.6) / k))
    .attr('stroke', d => d.c).attr('stroke-width', d => (d.grande ? 2.8 : 2.2) / k)
    .attr('stroke-dasharray', d => !d.frat && estimee(d.id) ? `${2.4 / k} ${1.8 / k}` : null);
  toutes.select('.cible').attr('r', 16 / k);
  famillesG.select('.noeud').attr('r', 4.2 / k).attr('stroke-width', 2);
  etiquettes(t);
}
// Points le long des lignes du plan (tous les 2 px à l'échelle 1), gardés jusqu'au prochain changement de fratrie
function pointsLignes() {
  if (!ptsLignes) { ptsLignes = [];
    for (const g of [gLignes, gFrat]) g.selectAll('path:not(.pt)').each(function () {
      const n = this.getTotalLength(); for (let d = 0; d <= n; d += 2) { const q = this.getPointAtLength(d); ptsLignes.push([q.x, q.y]); } });
  }
  return ptsLignes;
}
// Repère « Vous êtes ici » : un anneau sur la gare, et une petite étiquette d'une ligne posée après tout le reste,
// dans le premier vide voisin (ni nom, ni gare, ni ligne dessous). Sans vide assez proche, l'anneau reste seul.
function dessinerRepere(t, libre) {
  const s = repere && (S.get(repere.gare) || FR.get(repere.gare)); if (!s) return;
  const g = gLab.append('g').attr('class', 'repere').on('click', e => { e.stopPropagation(); basculerSel('p', ancre, () => ouvrirPersonne(ancre), e); });
  const txt = g.append('text').attr('text-anchor', 'middle').text(repere.texte);
  const [x, y] = t.apply([s.x, s.y]), w = Math.ceil(txt.node().getComputedTextLength() || repere.texte.length * 6) + 14, h = 17;
  const pres = pointsLignes().filter(q => Math.abs(q[0] - s.x) * t.k < w + 80 && Math.abs(q[1] - s.y) * t.k < 100).map(q => t.apply(q));
  const vide = r => libre(r) && !pres.some(q => q[0] > r.x - 3 && q[0] < r.x + r.w + 3 && q[1] > r.y - 3 && q[1] < r.y + r.h + 3);
  // Places possibles autour de la gare, de la plus proche à la plus lointaine (distance de l'anneau au bord de l'étiquette)
  const places = [];
  for (let a = x - w - 60; a <= x + 60; a += 6) for (let b = y - 70 - h; b <= y + 70; b += 4) {
    const d = Math.hypot(Math.max(a - x, 0, x - a - w), Math.max(b - y, 0, y - b - h)); if (d >= 13 && d <= 72) places.push({ x: a, y: b, w, h, d: d + Math.abs(a + w / 2 - x) / 50 });
  }
  // Trait de rappel, du bord de l'anneau au bord de l'étiquette : il ne passe sur aucune autre gare
  const trait = r => { const bx = Math.max(r.x, Math.min(r.x + w, x)), by = Math.max(r.y, Math.min(r.y + h, y)), l = Math.hypot(bx - x, by - y);
    return [x + (bx - x) * 9.5 / l, y + (by - y) * 9.5 / l, bx, by]; };
  const voisines = [...st, ...extras].filter(g => g !== s).map(g => t.apply([g.x, g.y])).filter(q => Math.hypot(q[0] - x, q[1] - y) < 90);
  const degage = r => { const [x1, y1, x2, y2] = trait(r), dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1;
    return !voisines.some(([a, b]) => { const u = Math.max(0, Math.min(1, ((a - x1) * dx + (b - y1) * dy) / l2)); return Math.hypot(x1 + u * dx - a, y1 + u * dy - b) < 9; }); };
  places.sort((p, q) => p.d - q.d);
  // Partout une gare sur le chemin du trait : l'étiquette se pose sans trait (elle nomme la gare)
  const relie = places.find(p => degage(p) && vide(p)), r = relie || places.find(vide);
  g.append('title').text(trad('{0} : ouvrir la fiche', repere.detail));
  g.append('circle').attr('cx', x).attr('cy', y).attr('r', 9.5).attr('class', 'repere-anneau');
  if (!r) { txt.remove(); return; }
  const [x1, y1, x2, y2] = trait(r);
  if (relie) g.append('line').attr('x1', x1).attr('y1', y1).attr('x2', x2).attr('y2', y2).attr('class', 'repere-trait');
  g.append('rect').attr('x', r.x).attr('y', r.y).attr('width', w).attr('height', h).attr('rx', h / 2).attr('class', 'repere-fond');
  txt.attr('x', r.x + w / 2).attr('y', r.y + 12).raise();
}
// Titre de l'arbre (les familles soulignées de l'accueil) au-dessus de lui, dans Plan et Couples : visible quand on a assez de recul
// et que tout ce qui est à l'écran passe dessous ; dès que l'arbre remonte ou grossit, il s'efface. Taille fixe à l'écran.
// l, r : bords de l'arbre à l'écran ; haut : son point le plus haut parmi ce qui est visible ; proche : zoom trop serré
const titreArbre = document.getElementById('titre-arbre'); titreArbre.innerHTML = titreFamilles(D);
function majTitreArbre({ l, r, haut, proche, bande = 0 }) {
  const x1 = innerWidth - (document.body.classList.contains('volet-ouvert') && innerWidth > 760 ? 360 : 0), large = x1 - bande;
  // Téléphone : la légende du plan occupe le haut de l'écran
  const leg = innerWidth <= 760 && document.getElementById('legende').getBoundingClientRect(), y = Math.max(HAUT(), leg ? leg.bottom : 0) + (innerWidth <= 760 ? 18 : 24);
  titreArbre.style.left = bande + large / 2 + 'px'; titreArbre.style.top = y + 'px'; titreArbre.style.maxWidth = large - 28 + 'px';
  titreArbre.classList.toggle('vu', !proche && r - l < 2.2 * large && haut < innerHeight && haut > y + titreArbre.offsetHeight + 14);
}
function etiquettes(t) {
  const W = innerWidth, H = innerHeight, R = [];
  const W2 = W - (document.body.classList.contains('volet-ouvert') && W > 760 ? 360 : 0); const libre = r => r.x > 0 && r.x + r.w < W2 && r.y > HAUT() && r.y + r.h < H && !R.some(b => r.x < b.x + b.w && r.x + r.w > b.x && r.y < b.y + b.h && r.y + r.h > b.y);
  R.push(...majAnnees(t, W2));
  for (const s of [...st, ...extras]) { const [x, y] = t.apply([s.x, s.y]); R.push({ x: x - 7, y: y - 7, w: 14, h: 14 }); }
  for (const sel of ['#mini', '#ctl-plan', '#legende']) { const b = document.querySelector(sel)?.getBoundingClientRect(); if (b && b.width) R.push({ x: b.left - 4, y: b.top - 4, w: b.width + 8, h: b.height + 8 }); }
  const out = [];
  for (const s of tetes) { if (focusSet && !focusSet.has(s.id)) continue;
    const [x, y] = t.apply([s.x, s.y]); const n = cap(s.f), w = n.length * 6.6 + 14;
    if (sousRail(s)) { const r = [{ x: x - w - 11, y: y - 8.5, w, h: 17 }, { x: x - w / 2, y: y + 9, w, h: 17 }].find(libre); if (r) { R.push(r); out.push({ type: 'badge', s, r, n, j: 0 }); } continue; }
    for (let j = 0; j < 5; j++) { const r = { x: x - w / 2, y: y - 26 - j * 19, w, h: 17 }; if (libre(r)) { R.push(r); out.push({ type: 'badge', s, r, n, j }); break; } }
  }
  const ordre = [...st].sort((a, b) => (b.id === PIVOT) - (a.id === PIVOT) || deplies.has(b.id) - deplies.has(a.id) || b.grande - a.grande || a.y - b.y);
  for (const s of [...ordre, ...extras]) { if (s.frat ? !fratrieAllumee(s.de, focusSet) : focusSet && !focusSet.has(s.id)) continue;
    const [x, y] = t.apply([s.x, s.y]);
    // l2 : [année (chasse fixe), suite, code pays] ; la largeur compte les chiffres à 6,4 px
    const yl = naisTxt(s.p), lx = masque(s.p) ? '' : LIEU(s.p.naissance?.lieu || s.p.bapteme?.lieu);
    const cp = masque(s.p) ? '' : codeAilleurs(s.p.naissance?.lieu || s.p.bapteme?.lieu);
    const l1 = nom(s.p), l2 = [yl, yl && lx ? ', ' + lx : lx, cp], dt = DOUTEUX.has(s.id);
    const nf = s.frat || !(t.k >= 1.1 || deplies.has(s.id) || voletId === s.id) ? 0 : cachees(s.id).length;
    const pil = nf ? (deplies.has(s.id) ? trad('Replier') : '+ ' + libFratrie(cachees(s.id))) : '';
    // Présente dans un autre arbre : le passage se voit sur le plan ; faute de place, « ⇄ », puis le nom seul
    for (const corr of pil ? [''] : new Set([CORR.pilule(s.p), CORR.pilule(s.p).slice(0, 1), ''])) {
    const w = Math.max(l1.length * 7 + (dt ? 12 : 0), l2[0].length * 6.4 + l2[1].length * 5.6 + (l2[2] ? 20 : 0), (pil || corr).length * 5.9 + 16) + 4, h = pil || corr ? 47 : 28;
    const cands = [{ x: x + 10, y: y - 10, a: 'start' }, { x: x - 10 - w, y: y - 10, a: 'end' }, { x: x + 10, y: y + 6, a: 'start' }, { x: x - 10 - w, y: y + 6, a: 'end' }];
    if (!s.frat && sousRail(s)) cands.push(...cands.splice(0, 2)); // sous la ligne du couple d'abord : le nom ne cache pas son nœud
    // Frère ou sœur déplié : son nom du côté extérieur de la ligne d'abord, loin de la colonne de la famille
    if (s.sens < 0) cands.sort((c, d) => (d.a === 'end') - (c.a === 'end'));
    // Fratrie dépliée : son bouton « Replier » doit toujours être là ; plus de places, au-delà de la ligne et un peu au-dessus ou au-dessous
    if (pil && deplies.has(s.id)) for (const e of [10, U * t.k * 0.62 + 12]) for (const b of [-10, -24, 6, -40, 16, 30]) cands.push({ x: x + e, y: y + b, a: 'start' }, { x: x - e - w, y: y + b, a: 'end' });
    for (const c of cands) { const r = { x: c.x, y: c.y, w, h }; if (libre(r)) { R.push(r); out.push({ type: 'lab', s, r, a: c.a, l1, l2, pil, corr, dt }); break; } }
    if (out.at(-1)?.type === 'lab' && out.at(-1).s === s) break; }
  }
  gLab.attr('transform', null).selectAll('*').remove();
  for (const o of out) {
    if (o.type === 'badge') {
      const g = gLab.append('g').attr('class', 'badge').on('click', (e) => { e.stopPropagation(); basculerSel('f', o.s.f, () => ouvrirFamille(o.s.f), e); });
      const [x, y] = t.apply([o.s.x, o.s.y]);
      if (o.j) g.append('line').attr('x1', x).attr('x2', x).attr('y1', o.r.y + 17).attr('y2', y - 6).attr('stroke', o.s.c).attr('stroke-width', 1.5);
      g.append('rect').attr('x', o.r.x).attr('y', o.r.y).attr('width', o.r.w).attr('height', 17).attr('rx', 8.5).attr('fill', o.s.c);
      g.append('text').attr('x', o.r.x + o.r.w / 2).attr('y', o.r.y + 12).attr('text-anchor', 'middle').text(o.n);
    } else {
      const tx = o.a === 'end' ? o.r.x + o.r.w : o.r.x;
      // Zone cliquable du libellé (nom et ligne de dates) : ouvre la fiche, comme le point
      gLab.append('rect').attr('class', 'lab-cible').attr('x', o.r.x - 2).attr('y', o.r.y - 1).attr('width', o.r.w + 4).attr('height', 29)
        .on('click', (e) => { e.stopPropagation(); basculerSel('p', o.s.id, () => ouvrirPersonne(o.s.id), e); }).append('title').text(trad('{0} : ouvrir sa fiche', nom(o.s.p)));
      { const t1 = gLab.append('text').attr('class', 'lab').attr('x', tx).attr('y', o.r.y + 11).attr('text-anchor', o.a); t1.append('tspan').text(o.l1);
        if (o.dt) t1.append('tspan').attr('class', 'doute').attr('dx', 3).text('?').append('title').text(trad('Des faits sont à vérifier : voir sa fiche')); }
      if (o.l2[0] || o.l2[1]) { const t2 = gLab.append('text').attr('class', 'lab2').attr('x', tx).attr('y', o.r.y + 24).attr('text-anchor', o.a);
        if (o.l2[0]) t2.append('tspan').attr('class', o.l2[0].startsWith('≈') ? 'date estime' : 'date').text(o.l2[0]); if (o.l2[1]) t2.append('tspan').text(o.l2[1]); if (o.l2[2]) t2.append('tspan').attr('class', 'code-pays').attr('dx', 4).text(o.l2[2]); }
      if (o.corr) {
        const pw = o.corr.length * 5.9 + 16, px = o.a === 'end' ? o.r.x + o.r.w - pw : o.r.x, y = o.r.y + (o.l2[0] || o.l2[1] ? 30 : 17);
        const g = gLab.append('g').attr('class', 'pilule corr-p').on('click', e => { e.stopPropagation(); CORR.partir(o.s.p); });
        g.append('title').text(trad('{0} est aussi dans cet arbre : y aller', o.s.p.prenom || nom(o.s.p)));
        g.append('rect').attr('x', px - 4).attr('y', y - 3).attr('width', pw + 8).attr('height', 23).attr('fill', 'transparent');
        g.append('rect').attr('class', 'fond').attr('x', px).attr('y', y).attr('width', pw).attr('height', 16).attr('rx', 8);
        g.append('text').attr('x', px + pw / 2).attr('y', y + 11.5).attr('text-anchor', 'middle').text(o.corr);
      }
      if (o.pil) {
        const pw = o.pil.length * 5.9 + 16, px = o.a === 'end' ? o.r.x + o.r.w - pw : o.r.x;
        const g = gLab.append('g').attr('class', 'pilule').on('click', (e) => { e.stopPropagation(); basculerFratrie(o.s.id); });
        g.append('rect').attr('x', px - 4).attr('y', o.r.y + 27).attr('width', pw + 8).attr('height', 23).attr('fill', 'transparent'); // zone de clic plus large que le bouton
        g.append('rect').attr('x', px).attr('y', o.r.y + 30).attr('width', pw).attr('height', 16).attr('rx', 8)
          .attr('fill', deplies.has(o.s.id) ? o.s.c : '#fff').attr('stroke', o.s.c).attr('stroke-width', 1.2).attr('stroke-dasharray', deplies.has(o.s.id) ? null : '3 2');
        g.append('text').attr('x', px + pw / 2).attr('y', o.r.y + 41.5).attr('text-anchor', 'middle').attr('fill', deplies.has(o.s.id) ? '#fff' : o.s.c).text(o.pil);
      }
    }
  }
  dessinerRepere(t, libre);
  if (modeVue === 'plan') {
    const [l, r] = d3.extent(st, s => t.applyX(s.x)), vus = st.filter(s => t.applyX(s.x) > 0 && t.applyX(s.x) < W2);
    majTitreArbre({ l, r, haut: Math.min(...vus.map(s => t.applyY(s.y) - 7), ...out.map(o => o.r.y)), proche: t.k > 1.3 });
  }
}

// --- Mini-carte ---
const mini = d3.select('#mini');
const bb = { x0: 0, y0: d3.min(st, s => s.y) - 30, x1: xMax, y1: d3.max(st, s => s.y) + 40 };
mini.attr('viewBox', `${bb.x0} ${bb.y0} ${bb.x1 - bb.x0} ${bb.y1 - bb.y0}`).attr('preserveAspectRatio', 'xMidYMid meet');
mini.selectAll('path').data(aretes).join('path').attr('d', d => d.d).attr('stroke', d => d.c).attr('fill', 'none').attr('stroke-width', d => d.grande ? 14 : 8);
const cadre = mini.append('rect').attr('fill', 'rgba(24,33,43,.08)').attr('stroke', '#18212b').attr('stroke-width', 8);
function majMini(t) {
  const [x0, y0] = t.invert([0, HAUT()]), [x1, y1] = t.invert([innerWidth, innerHeight]);
  cadre.attr('x', x0).attr('y', y0).attr('width', x1 - x0).attr('height', y1 - y0);
}
mini.on('click', () => cadrer(st));
// Vue par défaut (bouton du bas de la Carte, double-clic dans une zone vide du plan) : plus de sélection, tout le plan
function vueParDefaut() { if (modeVue === 'couples') { fermerVolet(); rendreCouples(ancre); return; } fermerVolet(); fermerFamille(); if (!modeCarte) cadrer(st); }
// Bouton « Départ » (Couples) : les deux vues reviennent à l'état initial, vu de la racine : plus de sélection, tout replié.
// La personne choisie à l'accueil le reste (les liens de parenté se lisent toujours depuis elle).
function vueDepart() {
  fermerVolet(); fermerFamille(); selAvant = null;
  replierFratries(); departC();
  if (modeVue === 'plan') cadrer(st);
  noter();
}
// Sur la carte, la vue par défaut cadre les origines ; le bouton, lui, montre tous les lieux, même les plus lointains
d3.select('#tout').on('click', () => { vueParDefaut(); if (modeCarte) cadrerTout(); });

// Zoom du plan : animé seulement si le plan est visible ; la cible est gardée pour finir net si on change de vue
let cibleZoom = null;
function zoomerVers(t, duree) {
  cibleZoom = t;
  if (modeVue === 'plan' && duree) svg.transition().duration(duree).call(zoom.transform, t).on("end interrupt", () => { if (cibleZoom === t) cibleZoom = null; }); else { svg.interrupt(); svg.call(zoom.transform, t); cibleZoom = null; }
}
// kMax : zoom à ne pas dépasser. La barre du bas et, sur téléphone, la fiche ouverte sont hors du cadre
function cadrer(liste, duree = 650, kMax = 4) {
  const pad = 70, xs = liste.map(s => s.x), ys = liste.map(s => s.y);
  const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad * 2.2, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
  const W = innerWidth - (document.body.classList.contains('volet-ouvert') && innerWidth > 760 ? 360 : 0);
  const H = innerHeight - HAUT() - BAS() - 66 - (innerWidth <= 760 && volet.classList.contains('ouvert') ? innerHeight * 0.5 : 0);
  const k = Math.min(kMax, W / (x1 - x0), H / (y1 - y0));
  const t = d3.zoomIdentity.translate(W / 2 - k * (x0 + x1) / 2, HAUT() + H / 2 - k * (y0 + y1) / 2).scale(k);
  zoomerVers(t, duree);
}

// --- Vue famille (grand arbre -> petit) ---
let focusFam = null, focusSet = null;
// Met en valeur une branche sur le plan (ses gares, les familles alliées qui y mènent, ses enfants) et estompe le reste
function surlignerBranche(f) {
  focusFam = f;
  const membres = st.filter(s => s.f === f);
  const proches = new Set(membres.map(s => s.id));
  membres.forEach(m => (function allies(id) { for (const x of parentsDe.get(id) || []) { const sx = S.get(x); if (!sx || proches.has(x)) continue; if (GRANDES.has(sx.f) && sx.f !== f) continue; proches.add(x); allies(x); } })(m.id));
  const branche = [...proches].map(id => S.get(id));
  membres.forEach(s => (enfantsDe.get(s.id) || []).forEach(e => S.has(e) && proches.add(e)));
  focusSet = proches; estomper(proches);
  return { membres, branche };
}
// Met en valeur l'ascendance d'une personne : ses deux branches, paternelle et maternelle, jusqu'en haut du plan,
// et sa descendance sur le plan (le chemin jusqu'à la racine). Frère ou sœur d'un ancêtre : l'ascendance de ses parents et cet
// ancêtre, sans rien en dessous (ce ne sont pas ses descendants).
function surlignerPersonne(id) {
  if (id === PIVOT) { if (focusFam || focusSet) effacerBranche(); return; }
  const hote = S.has(id) ? id : FR.get(id)?.de || hotePlan(id);
  const depart = S.has(id) ? [id] : (parentsDe.get(hote) || []).filter(x => S.has(x));
  const proches = new Set();
  (function monter(xs) { for (const x of xs) if (S.has(x) && !proches.has(x)) { proches.add(x); monter(parentsDe.get(x) || []); } })(depart);
  const descendre = xs => { for (const x of xs) for (const e of enfantsDe.get(x) || []) if (S.has(e) && !proches.has(e)) { proches.add(e); descendre([e]); } };
  if (S.has(id)) descendre(depart); else proches.add(hote);
  // Conjoints de la fratrie (gares ajoutées pour eux) et leurs enfants : ils font partie de la même famille proche
  // Vivants du bas : chaque couple de la personne (son conjoint, même la racine) et les enfants de ce couple seulement
  const zone = x => x === racine || desc.has(x);
  for (const x of depart) for (const u of D.unions) if (u.conjoints.includes(x) && u.conjoints.some(zone)) {
    u.conjoints.forEach(c => S.has(c) && proches.add(c));
    const ks = (u.enfants || []).filter(e => S.has(e)); ks.forEach(e => proches.add(e)); descendre(ks);
  }
  focusFam = brancheDe(id); focusSet = proches;
  estomper(proches);
}
function effacerBranche() {
  focusFam = null; focusSet = null; estomper(null);
}
// Branche d'une personne : celle de sa gare sur le plan (ou de l'ancêtre dont elle est frère ou sœur), sinon son nom
const brancheDe = id => (S.get(id) || FR.get(id))?.f || (hotePlan(id) && S.get(hotePlan(id)).f) || fam(P.get(id));
// Volet « Famille » (une ligne du plan) : en-tête fixe (nom, ancêtres, période, berceaux), onglets Histoire · Ancêtres ·
// Origines, autres vues en pied. Ancêtres : ceux de la ligne, puis ceux des familles alliées qui y mènent.
let brancheF = null;
function ouvrirFamille(f) {
  setTimeout(() => etiquettes(d3.zoomTransform(svg.node())), 700);
  const { membres, branche } = surlignerBranche(f);
  brancheF = branche;
  const info = D.meta.familles?.[f], c = couleur(f), titre = cap(f);
  const allies = branche.filter(s => s.f !== f), ys = membres.map(s => annee.get(s.id)).filter(Boolean);
  const a0 = d3.min(ys), a1 = d3.max(ys), per = a0 ? md(a0 === a1 ? a0 : `${a0}–${a1}`) : '';
  const nGen = new Set(membres.map(s => gen.get(s.id))).size;
  // Berceaux : les lieux où sont nés le plus d'ancêtres de la ligne (trois au plus)
  const berceaux = d3.groups(membres.map(s => lieuNaiss(s.id)).filter(Boolean), l => l).sort((x, y) => y[1].length - x[1].length).slice(0, 3);
  const lienL = l => geo(l) ? `<a class="lien-lieu" href="#" data-lieu="${l}" title="${trad('Voir {0} sur la carte', esc(D.lieux[l].nom))}">${esc(D.lieux[l].nom)}</a>` : esc(D.lieux[l].nom);
  const pays1 = d3.groups(membres.map(s => lieuNaiss(s.id)).filter(l => l && D.lieux[l].pays), l => paysDe(l)).sort((x, y) => y[1].length - x[1].length)[0]?.[0];
  const rel = `<div class="f-rel"><i aria-hidden="true" style="background:${c}"></i><span>${trad('Famille')}${pays1 ? `<span class="f-sep">·</span>${pastille(pays1)}${esc(paysNom(pays1))}` : ''}</span></div>`;
  const reperes = `<div class="f-reperes"><div class="f-rep2">${repere1(trad('Ancêtres'), md(membres.length), allies.length ? trad('+ {0} par les familles alliées', allies.length) : trad('sur la ligne'))}${repere1(trad('Période'), per, per ? tradN(nGen, '{0} génération', '{0} générations', nGen) : '')}</div>
    ${berceaux.length ? `<div class="f-metiers"><small>${berceaux.length > 1 ? trad('Berceaux') : trad('Berceau')}</small><p>${berceaux.map(([l, xs]) => `${lienL(l)} <span class="date">${xs.length}</span>`).join('<span class="f-sep">·</span>')}</p></div>` : ''}</div>`;
  // Une ligne par ancêtre : année de naissance à gauche, nom, dates et lieu de naissance
  const ligneA = s => { const p = s.p, ln = lieuNaiss(s.id);
    return `<li class="fait"><span class="f-an">${anOuTiret(p)}</span><div><p class="f-t"><a href="#" data-id="${s.id}">${esc(nom(p))}</a></p><span class="f-d">${vieOuVivant(p, ln)}</span></div></li>`; };
  const parAn = (x, y) => (annee.get(x.id) ?? 1e5) - (annee.get(y.id) ?? 1e5);
  const pAnc = `<section><h3 style="color:${c}">${trad('Sur la ligne {0}', esc(titre))}</h3><ol class="faits">${[...membres].sort(parAn).map(ligneA).join('')}</ol></section>
    ${d3.groups(allies, s => s.f).sort((x, y) => y[1].length - x[1].length).map(([fa, xs]) => `<section><h3 style="color:${couleur(fa)}">${trad('Par {0}', esc(cap(fa)))}</h3><ol class="faits">${xs.sort(parAn).map(ligneA).join('')}</ol></section>`).join('')}`;
  const pHist = info?.description ? `<div class="recit"><p>${esc(info.description)}</p></div>` : '';
  const pOrig = origines(branche.map(s => s.id), 'volet');
  const nb = { histoire: !!pHist, ancetres: branche.length, origines: pOrig ? (ORIG.volet || []).length : 0 };
  const og = onglets('famille', { histoire: trad('Histoire'), ancetres: trad('Ancêtres'), origines: trad('Origines') }, nb);
  const tete = `<div class="ident-fiche" style="--k:${c}">${rel}
    <div class="f-ample"><div class="f-nom"><h2 style="color:${c}">${esc(titre)}</h2></div>${reperes}</div>
    <div class="f-serre" aria-hidden="true"><b>${esc(titre)}</b>${per}</div>
    ${og.tabs}</div>`;
  // Pied : la branche sur le plan (cadrée) ou sur la carte (son réseau) ; la vue Couples n'a pas de familles
  const pied = () => `<nav class="vues2" aria-label="${trad('Voir cette famille sur une autre vue')}"><span>${trad('Voir sur')}</span>${['plan', 'carte'].map(v =>
    `<button type="button" data-famille-vue="${v}" title="${v === modeVue ? trad('Recadrer la vue {0} sur la famille', NOMS_VUES[v]) : trad('Voir la famille sur la vue {0}', NOMS_VUES[v])}">${icoVue(v)}${v === modeVue ? trad('Recadrer') : NOMS_VUES[v]}</button>`).join('')}${ecrireHtml('f', f, trad('Famille {0}', titre), trad('la famille {0}', titre))}</nav>`;
  ouvrirVolet(`${og.pan('histoire', pHist)}${og.pan('ancetres', pAnc)}${og.pan('origines', pOrig)}`, { tete, pied, sorte: 'famille' });
  volet.querySelectorAll('a[data-id]').forEach(a => a.onclick = (e) => { e.preventDefault(); ouvrirPersonne(a.dataset.id); });
  voletId = null; selActu = { t: 'f', id: f }; noter();
  if (modeVue === 'plan') cadrer(branche);
  rendreCarte();
}
// Pied de la fiche Famille : changer de vue en gardant la branche en valeur, ou recadrer la vue en cours sur elle
function voirFamille(v) {
  const recadrer = () => { if (!brancheF) return;
    if (v === 'plan') cadrer(brancheF);
    else { const pts = brancheF.map(s => lieuNaiss(s.id)).filter(geo).map(LL); if (pts.length) carte.flyToBounds(pts, { ...marge(), duration: 0.8, maxZoom: 9 }); } };
  if (v === modeVue) return recadrer();
  basculer(v); setTimeout(recadrer, 450);
}
function fermerFamille() {
  effacerBranche();
  rendreCarte();
}

// --- Volet personne ---
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'].map(m => trad(m));
function date(e) {
  if (!e?.date) return '';
  const m = e.date.match(/^([~<>]?)(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/); if (!m) return md(esc(e.date));
  const pre = { '~': `${trad('vers')} `, '<': `${trad('avant')} `, '>': `${trad('après')} ` }[m[1]] || '';
  return md(pre + [m[4] ? jourMois(+m[4], MOIS[+m[3] - 1]) : m[3] ? MOIS[+m[3] - 1] : '', m[2]].filter(Boolean).join(' '));
}
// apres : marque (« sans acte cité ») sur la ligne de la date, avant la ligne région/pays
const evt = (e, apres = '') => { const t = [date(e), LIEU(e?.lieu)].filter(Boolean).join(', '); return t ? t + apres + ouHtml(e?.lieu) : t; };
function puce(id) { const p = P.get(id), a = p && naisTxt(p); return p ? `<button class="puce" data-id="${id}">${glyphe(p.sexe, couleur(fam(p)), 12)}${esc(nom(p))}${a ? ` <span class="date">${a}</span>` : ''}</button>` : ''; }
let voletId = null;
// --- Historique du navigateur : chaque action (fiche, famille, mariage, lieu, vue, fermeture) est une étape ;
//     Précédent et Suivant (boutons du navigateur ou de la souris) y reviennent. L'adresse garde l'étape (#vue/type/id).
//     En vue Couples, l'étape retient aussi le centre de l'arbre (c) et les branches dépliées (o ; d : toutes) : recentrer est une étape.
// selAvant : la dernière sélection fermée, pour y recentrer le plan
let selAvant = null, selActu = null, restauration = false, attenteNote = null, noteRemplace = false;
// Adresses en anglais ; celles d'avant la 1.3.0 (#plan/personne/…, #carte) sont toujours comprises
const TYPES_SEL = { p: 'person', f: 'family', u: 'marriage', l: 'place' }, CODE_SEL = { ...Object.fromEntries(Object.entries(TYPES_SEL).map(([k, v]) => [v, k])), personne: 'p', famille: 'f', mariage: 'u', lieu: 'l' };
const VUES_ADR = { plan: 'chart', couples: 'couples', carte: 'map' }, VUE_DE = { chart: 'plan', couples: 'couples', map: 'carte', plan: 'plan', carte: 'carte' };
const etatActu = () => ({ v: modeVue, s: selActu, ...(modeVue === 'couples' ? etatC() : {}) });
const adresse = e => '#' + [VUES_ADR[e.v], ...(e.s ? [TYPES_SEL[e.s.t], encodeURIComponent(e.s.id)] : [])].join('/');
function lireAdresse(h) {
  const [vue, t, id] = h.replace(/^#/, '').split('/'); if (!Object.hasOwn(VUE_DE, vue)) return null;
  const v = VUE_DE[vue], s = Object.hasOwn(CODE_SEL, t) && id ? { t: CODE_SEL[t], id: decodeURIComponent(id) } : null;
  return { v, s };
}
// Plusieurs changements d'une même action ne font qu'une étape : on note une fois l'action terminée.
// remplacer : l'action complète l'étape en cours au lieu d'en ajouter une (double-clic, branche dépliée)
function noter(remplacer = false) {
  majInfos();
  if (restauration) return;
  if (remplacer) noteRemplace = true;
  if (attenteNote) return;
  attenteNote = setTimeout(() => { attenteNote = null; const rempl = noteRemplace; noteRemplace = false;
    const e = etatActu(); if (JSON.stringify(e) === JSON.stringify(history.state)) return;
    history[rempl ? 'replaceState' : 'pushState'](e, '', adresse(e)); }, 0);
}
function restaurer(e) {
  restauration = true; clearTimeout(attenteNote); attenteNote = null; noteRemplace = false; clearTimeout(deselDiff);
  try {
    const s = e.s, existe = s && (s.t === 'p' ? P.has(s.id) : s.t === 'u' ? UNIONS.has(s.id) : s.t === 'l' ? !!D.lieux[s.id] : st.some(x => x.f === s.id));
    // Étape de la vue Couples : l'arbre reprend le centre qu'il avait (une adresse seule ne le dit pas : centre par défaut)
    const arbre = e.v === 'couples' && P.has(e.c);
    if (!existe) { fermerVolet(); fermerFamille(); if (e.v !== modeVue) basculer(e.v); if (arbre) restaurerC(e); else vueParDefaut(); }
    else {
      fermerVolet(); if (s.t !== 'p') effacerBranche();
      if (e.v !== modeVue) basculer(e.v);
      if (arbre) restaurerC(e);
      if (s.t === 'p') { if (arbre) ouvrirPersonne(s.id, false); else if (modeVue === 'couples') ouvrirC(s.id); else ouvrirPersonne(s.id); }
      else if (s.t === 'f') ouvrirFamille(s.id);
      else if (s.t === 'u') ouvrirUnion(s.id);
      else ouvrirLieu(s.id);
    }
  } finally { restauration = false; majInfos(); }
}
addEventListener('popstate', ev => { const e = ev.state || lireAdresse(location.hash); if (e) restaurer(e); });
// --- Fiche personne : en-tête fixe (qui, repères, onglets), contenu qui défile, vues en pied ---
// Numéro Sosa des ancêtres de la racine : 1 = la racine, père de n = 2n, mère = 2n + 1
const SOSA = new Map();
{ const file = [[racine, 1]];
  while (file.length) { const [x, n] = file.shift(); if (SOSA.has(x)) continue; SOSA.set(x, n);
    const ps = parentsDe.get(x) || [], pere = ps.find(y => P.get(y)?.sexe === 'M'), mere = ps.find(y => P.get(y)?.sexe === 'F');
    ps.forEach((y, i) => file.push([y, y === pere ? 2 * n : y === mere ? 2 * n + 1 : 2 * n + i])); } }
// Métiers (texte libre) → étapes { texte, an } : « ; » et « puis » séparent ; une virgule seulement après une année
// (« Jockey (1931-1943), gardien… »), sinon elle prolonge le métier (« Paysan à Mils, ferme beim Tischler »).
function metiers(prof) {
  const out = String(prof || '').split(/\s*;\s*|,?\s+(?:puis|then|poi|dann)\s+|(?<=\([^()]*\d{4}[^()]*\))\s*,\s*|(?<=\b(?:en|in|nel|im Jahr) \d{4})\s*,\s*/)
    .map(x => x.trim()).filter(Boolean).map((x, i) => {
      let an = ''; const par = x.match(/\s*\(([^)]*\d{4}[^)]*)\)/), en = x.match(/\s+(?:en|in|nel|im Jahr)\s+(\d{4})\b/);
      if (par && /^[\d\s,–-]+$/.test(par[1])) { an = par[1].replace(/\s*-\s*/g, '–'); x = x.replace(par[0], ''); }
      else if (en) { an = en[1]; x = x.replace(en[0], ''); }
      const y = (an.match(/\d{4}/) || [])[0];
      return { texte: /^(à|au|aux|chez|in|at|with|a|ad|al|alla|presso|bei|beim|im|zu|zur)\s/i.test(x) ? x : maj1(x), an, y: y ? +y : null, i };
    });
  if (out.length > 1 && out.every(e => e.y)) out.sort((a, b) => a.y - b.y || a.i - b.i);
  return out;
}
// Âge au décès : donné par l'acte, sinon calculé (exact avec deux dates complètes, sinon « vers »)
function ageDeces(p, nais) {
  if (p.deces?.age) return /\d$/.test(String(p.deces.age)) ? trad('{0} ans', p.deces.age) : String(p.deces.age);
  const j = e => (e?.date || '').match(/^(\d{4})-(\d{2})-(\d{2})/), a = j(nais), b = j(p.deces);
  if (a && b) return trad('{0} ans', b[1] - a[1] - (+b[2] < +a[2] || (+b[2] === +a[2] && +b[3] < +a[3]) ? 1 : 0));
  const x = lireDate(nais), y = lireDate(p.deces);
  return x && y && !x.q && !y.q ? trad('vers {0} ans', y.y - x.y) : '';
}
// Forme d'une personne, comme ses tuiles Couples : F ronde, M carrée, X carré arrondi (sexe inconnu)
const formeC = p => p.sexe === 'F' ? 'F' : p.sexe === 'M' ? 'M' : 'X';
const liste = v => Array.isArray(v) ? v.join(trad(' ; ')) : v == null ? '' : String(v);
// Icônes des vues : tracés de la bibliothèque Lucide (licence ISC), grille 24, trait 2 : route (Plan, des lignes
// reliant des gares), users (Couples), map (Carte) ; network (l'arbre) pour « Centrer l'arbre sur… » ; mail (écrire)
const ICO_VUES = {
  ecrire: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  plan: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  couples: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  carte: '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
  arbre: '<rect x="16" y="16" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="9" y="2" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3"/><path d="M12 12V8"/>',
};
const icoVue = (v, t = 16) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO_VUES[v]}</svg>`;
// Les deux autres vues que celle ouverte ; une vue sans rien à montrer reste grisée, avec la raison
// Enveloppe au bout de « Voir sur » : un message prérempli à l'administrateur (meta.contact), à propos de la fiche ouverte.
// Le visiteur n'est nommé que s'il a dit qui il est (personne vivante choisie à l'accueil).
brancherContact(destinataire(D));
// sur : la même chose dans la phrase du menu (« Tu en sais plus sur Lucien ? »)
function ecrireHtml(t, id, sujet, sur = sujet) {
  const l = lienContact(D.meta.contact, { arbre: D.meta.titre, sujet, id, adresse: new URL(adresse({ v: modeVue, s: { t, id } }), location.href).href, de: tutoie ? nom(P.get(ancre)) : '' });
  const titre = trad('Écrire à propos de {0} : un souvenir, une correction, une photo', sujet);
  return l ? `<a class="ecrire" href="${esc(l)}" data-sur="${esc(sur)}" title="${esc(titre)}" aria-label="${esc(titre)}">${icoVue('ecrire', 18)}</a>` : '';
}
function vuesAutres(dis = {}, ecrire = '') {
  return `<nav class="vues2" aria-label="${trad('Voir cette personne sur une autre vue')}"><span>${trad('Voir sur')}</span>${Object.keys(NOMS_VUES).filter(v => v !== modeVue).map(v =>
    `<button type="button" data-vue="${v}"${dis[v] ? ` disabled title="${esc(dis[v])}"` : ` title="${trad('Ouvrir la vue {0} sur cette personne', NOMS_VUES[v])}"`}>${icoVue(v)}${NOMS_VUES[v]}</button>`).join('')}${ecrire}</nav>`;
}
// Onglets d'une fiche (personne, mariage, lieu) : celui choisi à la main est gardé d'une fiche à l'autre de même sorte
// tant qu'il a du contenu ; sinon le premier qui en a. → { tabs, pan(k, html) }
const PREF_ONGLET = {};
function onglets(sorte, defs, nb) {
  const ouvert = PREF_ONGLET[sorte] && nb[PREF_ONGLET[sorte]] ? PREF_ONGLET[sorte] : Object.keys(defs).find(k => nb[k]) || Object.keys(defs)[0];
  const tabs = `<div class="onglets" role="tablist" aria-label="${trad('Contenu de la fiche')}">${Object.entries(defs).map(([k, t]) => `<button type="button" role="tab" id="tab-${k}" data-onglet="${k}" aria-controls="pan-${k}" aria-selected="${k === ouvert}" tabindex="${k === ouvert ? 0 : -1}"${nb[k] ? '' : ' disabled'}>${t}${nb[k] && nb[k] !== true ? `<span class="n">${nb[k]}</span>` : ''}</button>`).join('')}</div>`;
  return { tabs, pan: (k, html) => `<section class="panneau" id="pan-${k}" role="tabpanel" aria-labelledby="tab-${k}"${k === ouvert ? '' : ' hidden'}>${html}</section>` };
}
// Repère de l'en-tête (naissance, mort, date, lieu, personnes…) ; sans valeur : « inconnue »
const repere1 = (titre, val, sous, cls = '') => `<div class="f-rep"><small>${titre}</small><b class="${val ? cls : trad('inconnu')}">${val || trad('inconnue')}</b>${sous ? `<span>${sous}</span>` : ''}</div>`;
// Encadrés repliables : vrais doutes (« ? »), puis faits repris d'un arbre en ligne (sobre, sans « ? »)
const signalHtml = (xs, cls, titre) => xs.length ? `<details class="doutes${cls}"><summary>${titre}</summary><ul>${xs.map(d => `<li>${d.quoi ? `<i>${esc(d.quoi)}</i>${trad(' : ')}` : ''}${esc(d.texte)}</li>`).join('')}</ul></details>` : '';
const doutesHtml = ds => { const q = ds.filter(d => d.niveau === 'doute'), a = ds.filter(d => d.niveau === 'arbre');
  return signalHtml(q, '', `<span class="doute">?</span> ${q.length > 1 ? trad('{0} points à vérifier', q.length) : trad('1 point à vérifier')}`)
    + signalHtml(a, ' arbre', trad('D\'après un arbre en ligne, acte non lu')); };
// Marque d'un fait daté sans acte : repris d'un arbre en ligne, ou sans source précise
const marqueHtml = e => !e.date || e.acte ? '' : lireNote(e.note)?.niveau === 'arbre'
  ? `<span class="marque" title="${trad('Date reprise d\'un arbre en ligne ; l\'acte n\'a pas été lu')}">${trad('arbre en ligne')}</span>`
  : `<span class="marque" title="${trad('Aucun acte n\'est cité pour ce fait dans les données')}">${trad('sans acte cité')}</span>`;
// Légende d'une photo, puis sa date et sa source
const textesPhoto = p => f => ({ titre: f.legende || trad('Photo de {0}', nom(p)), sous: [f.date ? enTexte(date(f)) : '', f.source || ''].filter(Boolean).join(', ') });
const enTexte = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent; };
// Photos d'un couple, sous son mariage : dans la fiche de chacun (onglet Famille) et dans celle du mariage
const conjointsDe = u => u.conjoints.map(x => P.get(x)).filter(Boolean);
const textesPhotoUnion = u => f => ({ titre: f.legende || trad('Photo de {0}', conjointsDe(u).map(nom).join(ET)), sous: [f.date ? enTexte(date(f)) : '', f.source || ''].filter(Boolean).join(', ') });
const galerieUnion = u => { const l = photosUnion(u, conjointsDe(u));
  return l.length ? `<div class="galerie">${l.map((f, i) => `<button type="button" data-photo-u="${u.id}" data-n="${i}" title="${trad('Agrandir la photo')}"><img src="${f.fichier}" alt="" loading="lazy"><span>${esc(textesPhotoUnion(u)(f).titre)}</span></button>`).join('')}</div>` : ''; };
const brancherPhotosUnion = () => volet.querySelectorAll('[data-photo-u]').forEach(b => b.onclick = () => { const u = UNIONS.get(b.dataset.photoU); ouvrirVisionneuse(photosUnion(u, conjointsDe(u)), +b.dataset.n, textesPhotoUnion(u)); });
function fichePersonne(p, evs, c) {
  const id = p.id, viv = masque(p), A = ANNEES.get(id), ds = signalements(p);
  const parents = (parentsDe.get(id) || []).map(x => P.get(x)).filter(Boolean);
  const unions = D.unions.filter(u => u.conjoints.includes(id)), fr = fratrieDe.get(id) || [];
  const lienP = x => `<a href="#" data-id="${x.id}">${esc(nom(x))}</a>`;
  // En-tête : lien avec la personne choisie, nom, filiation, repères (naissance, mort, métiers)
  const r = id === ancre && tutoie ? { phrase: trad('C\'est toi') } : PARENTE.lien(ancre, id, { tu: tutoie });
  const so = SOSA.get(id), rn = PARENTE.prenom(racine);
  // Ligne du haut : qui est-ce pour la racine, à la hauteur de la croix ; pastille ronde (femme), carrée (homme) ou
  // carré arrondi (inconnu), comme les tuiles de la vue Couples. Le numéro d'ancêtre suit le nom, dessous s'il manque la place.
  const rel = `<div class="f-rel"><i class="${formeC(p)}" aria-hidden="true"></i><span>${esc(r?.phrase || trad('Ligne {0}', cap(fam(p))))}</span></div>`;
  const sosa = so && so > 1 ? `<span class="f-sosa" role="note" aria-label="${trad('Ancêtre n° {0}', so)}" title="${trad('Ancêtre n° {0}. Numéro Sosa : {1} porte le 1 ; le père d\'un n° n porte 2n, sa mère 2n + 1.', so, esc(rn))}"><span class="long">${trad('Ancêtre')} </span><span class="court">${trad('A.')} </span>${trad('n°')}<b>${so}</b></span>` : '';
  const autres = !viv && p.autresPrenoms ? ` <span class="autres">${esc(p.autresPrenoms)}</span>` : '';
  const alias = [p.nomUsage ? trad('Nom d\'usage : {0}', esc(p.nomUsage)) : '', p.surnom ? `${accord(p, trad('Dit'), trad('Dite'), trad('Dit'))} ${trad('« {0} »', esc(p.surnom))}` : ''].filter(Boolean).join(' · ');
  const nais = evt(p.naissance) ? p.naissance : evt(p.bapteme) ? p.bapteme : null;
  const rep = repere1;
  const repNais = nais ? rep(nais === p.bapteme ? trad('Baptême') : trad('Naissance'), md(anQ(nais)), esc(LIEU(nais.lieu)))
    : A?.niveau === 'estime' ? rep(trad('Naissance'), md('≈' + A.annee), trad('estimée d\'après {0}', esc(A.raison)), 'estime') : rep(trad('Naissance'), '', '');
  const finE = evt(p.deces) ? p.deces : evt(p.inhumation) ? p.inhumation : null;
  const repMort = rep(finE === p.inhumation ? trad('Inhumation') : trad('Mort'), md(anQ(finE)), [esc(LIEU(finE?.lieu)), ageDeces(p, nais)].filter(Boolean).join(', '));
  const ms = metiers(p.profession);
  const blocMetiers = ms.length ? `<div class="f-metiers"><small>${ms.length > 1 ? trad('Métiers') : trad('Métier')}</small><p>${ms.map((m, i) => `<span>${i ? ` <span class="fl" aria-hidden="true">→</span> <span class="lecteur">${trad('puis')} </span>` : ''}${esc(m.texte)}${m.an ? `\u00a0${md(esc(m.an))}` : ''}</span>`).join('')}</p></div>` : '';
  const reperes = viv ? `<p class="f-vivant">${trad('Personne vivante : par respect de la vie privée, ni date ni lieu ne sont publiés.')}</p>`
    : p.vivant && !nais && !ms.length ? `<p class="f-vivant">${trad('Personne vivante. Date et lieu de naissance à compléter.')}</p>`
    : `<div class="f-reperes"><div class="f-rep2">${repNais}${p.vivant ? '' : repMort}</div>${blocMetiers}</div>`;
  // Faits, dans l'ordre du temps ; ceux qui ont un lieu sur la carte portent le numéro de leur étape du parcours
  const faits = [];
  const fait = (type, titre, e, lignes = [], union) => { if (!e || !(e.date || e.lieu || e.note || e.acte)) return;
    const l = e.lieu && D.lieux[e.lieu], lg = lignes.filter(([, v]) => v);
    if (e.note) lg.push(['', e.note]);
    faits.push({ type, union, e, an: anQ(e), lieu: e.lieu, titre, html: `${l ? (geo(e.lieu) ? `<span class="f-sep">·</span><a href="#" data-lieu="${e.lieu}" title="${trad('Voir {0} sur la carte, dans son parcours', esc(l.nom))}">${esc(l.nom)}</a>` : `<span class="f-sep">·</span>${esc(l.nom)}`) : e.lieu ? `<span class="f-sep">·</span>${esc(LIEU(e.lieu))}` : ''}${p.vivant ? '' : marqueHtml(e)}`,
      sous: `${(e.date || '').length > 5 ? `<span class="f-d">${date(e)}</span>` : ''}${ouHtml(e.lieu, true)}`,
      lignes: lg.map(([k, v]) => `<p class="f-ligne">${k ? `<span>${k}${trad(' : ')}</span>` : ''}${esc(v)}</p>`).join('') + srcHtml(e.acte) }); };
  if (!viv) {
    fait('naissance', trad('Naissance'), p.naissance, [[trad('Déclarant'), liste(p.naissance?.declarant)], [trad('Témoins'), liste(p.naissance?.temoins)]]);
    fait('bapteme', trad('Baptême'), p.bapteme, [[trad('Parrain'), liste(p.bapteme?.parrain)], [trad('Marraine'), liste(p.bapteme?.marraine)], [trad('Officiant'), liste(p.bapteme?.officiant)]]);
    for (const u of unions) { const cj = u.conjoints.filter(x => x !== id).map(x => P.get(x)).filter(Boolean);
      if (cj.some(masque)) continue;
      fait('mariage', `${trad('Mariage')}${cj.length ? ` ${trad('avec')} ` + cj.map(lienP).join(ET) : ''}`, u.mariage, [[trad('Témoins'), liste(u.mariage?.temoins)], [trad('Officiant'), liste(u.mariage?.officiant)]], u.id);
      fait('divorce', trad('Divorce'), u.divorce); }
    for (const e of p.evenements || []) fait(e.type || 'autre', TYPES[e.type] || trad('Événement'), e);
    fait('deces', trad('Décès'), p.deces, [[trad('Âge'), p.deces?.age ? String(p.deces.age) : ''], [trad('Cause'), liste(p.deces?.cause)], [trad('Déclarant'), liste(p.deces?.declarant)]]);
    fait('inhumation', trad('Inhumation'), p.inhumation);
  }
  const rang = { naissance: 0, bapteme: 1, deces: 8, inhumation: 9 };
  faits.forEach((x, i) => { x.i = i; x.y = lireDate(x.e)?.y ?? (rang[x.type] < 5 ? -1 : 1e5); });
  faits.sort((a, b) => a.y - b.y || (rang[a.type] ?? 5) - (rang[b.type] ?? 5) || a.i - b.i);
  evs.forEach((e, i) => { const x = faits.find(x => !x.num && x.type === e.type && x.lieu === e.lieu && (e.union ? x.union === e.union : true)); if (x) x.num = i + 1; });
  const details = viv ? [] : Object.entries(p.details || {});
  const pFaits = (faits.length ? `<ol class="faits" style="--k:${c}">${faits.map(x => `<li class="fait"><div class="f-col"><span class="f-an${/^[~<>]/.test(x.e.date || '') ? ' estime' : ''}">${x.an ? md(x.an) : '—'}</span>${x.num ? jetonBtn(x.num, x.type) : ''}</div><div><p class="f-t"><b>${x.titre}</b>${x.html}</p>${x.sous}${x.lignes}</div></li>`).join('')}</ol>` : '')
    + (details.length ? `<h3>${trad('Signalement et détails')}</h3><dl class="f-details">${details.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(liste(v))}</dd>`).join('')}</dl>` : '');
  // Photos : la première dans l'en-tête, les autres en galerie dans Histoire
  const photos = photosDe(p), alt = f => esc(textesPhoto(p)(f).titre);
  const portrait = photos.length ? `<button type="button" class="f-portrait" data-photo="0" title="${trad('Agrandir la photo')}"><img src="${photos[0].fichier}" alt="${alt(photos[0])}"></button>` : '';
  const galerie = photos.length > 1 ? `<section class="f-photos"><h3>${photos.length > 2 ? trad('Autres photos') : trad('Autre photo')}</h3><div class="galerie">${photos.slice(1).map((f, i) => `<button type="button" data-photo="${i + 1}" title="${trad('Agrandir la photo')}"><img src="${f.fichier}" alt="" loading="lazy"><span>${alt(f)}</span></button>`).join('')}</div></section>` : '';
  // Histoire : récits, photos, puis notes de recherche
  const anecs = viv ? [] : p.anecdotes || [], notes = viv ? '' : p.notes || '';
  const pHistoire = anecs.map(a => { const u = urlSure(a.url);
    return `<article class="recit"><h3>${esc(a.titre || trad('Anecdote'))}</h3>${a.date ? `<small>${date({ date: String(a.date) })}</small>` : ''}<p>${esc(a.texte || '')}</p>${a.source ? `<p class="recit-src">${trad('D\'après {0}', esc(a.source))}${u ? `, <a href="${u}" target="_blank" rel="noopener">${trad('voir')}</a>` : ''}</p>` : ''}</article>`; }).join('')
    + galerie
    + (notes ? `<section class="f-notes"><h3>${trad('Notes de recherche')}</h3><p class="notes-perso">${esc(notes)}</p></section>` : '');
  // Famille : chemin de parenté, unions et enfants, frères et sœurs
  const pUnions = unions.map(u => { const cj = u.conjoints.filter(x => x !== id).map(x => P.get(x)).filter(Boolean), prive = viv || cj.some(masque);
    const mm = u.mariage && !prive ? [date(u.mariage), esc(LIEU(u.mariage.lieu))].filter(Boolean).join(', ') : '';
    const enf = u.enfants || [];
    return `<section class="f-union"><h3>${cj.length ? esc(maj1(roleUnion(u, cj[0].sexe))) : trad('Union')}</h3>${cj.map(x => `<button type="button" class="carte-p" data-id="${x.id}">${glyphe(x.sexe, couleur(fam(x)), 14)}<span><b>${esc(nom(x))}</b><small>${vieOuVivant(x)}</small></span></button>`).join('')}
      <p class="f-ligne"><button type="button" class="lien-union" data-union="${u.id}">${u.mariage || u.divorce || !(u.nonMaries || u.separation) ? trad('Mariage') : trad('Union')}${mm ? ' ' + mm : ''}</button></p>
      ${galerieUnion(u)}
      ${!prive && u.divorce ? `<p class="f-ligne"><span>${trad('Divorce :')} </span>${[date(u.divorce), esc(LIEU(u.divorce.lieu)), esc(u.divorce.note || '')].filter(Boolean).join(', ')}</p>` : ''}
      ${!prive && u.separation ? `<p class="f-ligne"><span>${trad('Séparation :')} </span>${esc(u.separation.note || trad('oui'))}</p>` : ''}
      ${!prive && u.note ? `<p class="f-ligne">${esc(u.note)}</p>` : ''}
      ${enf.length ? `<small class="role">${tradN(enf.length, '{0} enfant', '{0} enfants', enf.length)}</small><div class="puces">${enf.map(puce).join('')}</div>` : ''}</section>`; }).join('');
  const pFratrie = fr.length ? `<section><h3 class="h3-act"><span>${libFratrie(fr)}</span>${S.has(id) && cachees(id).length ? `<button class="lien-union" id="b-frat">${deplies.has(id) ? trad('replier sur le plan') : trad('déplier sur le plan')}</button>` : ''}</h3><div class="puces">${fr.map(puce).join('')}</div></section>` : '';
  const chemin = id === ancre && tutoie ? '' : parenteHtml(id);
  const pFamille = (chemin ? `<section><h3>${tutoie ? trad('Ton lien') : trad('Lien de parenté')}</h3>${chemin}</section>` : '') + pUnions + pFratrie;
  // Sources : actes de chaque fait, documents, sources des récits (sans doublon)
  const vus = new Set(), srcs = [];
  const ajout = (pour, a) => { if (!a?.source && !a?.url) return; const k = (a.source || '') + (a.url || '') + (a.cote || '') + (a.vue || ''); if (vus.has(k)) return; vus.add(k); srcs.push(`<li><b>${esc(pour)}</b>${srcHtml(a).replace(/(<span class="fait-src">)[^<:]*:\s/, '$1')}</li>`); };
  if (!viv) {
    ajout(trad('Naissance'), p.naissance?.acte); ajout(trad('Baptême'), p.bapteme?.acte);
    for (const u of unions) if (!u.conjoints.some(x => masque(P.get(x)))) { ajout(trad('Mariage'), u.mariage?.acte); ajout(trad('Divorce'), u.divorce?.acte); }
    for (const e of p.evenements || []) ajout(`${TYPES[e.type] || trad('Événement')}${an(e) ? ' ' + an(e) : ''}`, e.acte);
    ajout(trad('Décès'), p.deces?.acte); ajout(trad('Inhumation'), p.inhumation?.acte);
    for (const s of p.sources || []) ajout(trad('Document'), { source: s.titre || s.url, url: s.url });
    for (const a of anecs) ajout(trad('Récit : {0}', a.titre || trad('anecdote')), { source: a.source, url: a.url });
  }
  const pSources = srcs.length ? `<ul class="src-liste">${srcs.join('')}</ul>` : '';
  const nb = { histoire: anecs.length + (galerie ? 1 : 0) + (notes ? 1 : 0), faits: faits.length + (details.length ? 1 : 0), famille: unions.length + (fr.length ? 1 : 0) + (chemin ? 1 : 0), sources: srcs.length };
  const og = onglets('personne', { histoire: trad('Histoire'), faits: trad('Faits'), famille: trad('Famille'), sources: trad('Sources') }, nb);
  const tete = `${rel}
    <div class="f-ample"><div class="f-haut">${portrait}<div class="f-nom"><div class="f-titre"><h2>${esc(p.prenom || '')}${autres} ${p.nom ? esc(cap(p.nom)) : ''}</h2>${sosa}</div>${alias ? `<p class="f-alias">${alias}</p>` : ''}${parents.length ? `<div class="filiation">${trad('{0} de {1}', accord(p, trad('Fils'), trad('Fille'), trad('Enfant')), parents.map(lienP).join(ET))}</div>` : ''}</div></div>${reperes}</div>
    <div class="f-serre" aria-hidden="true">${photos.length ? `<img src="${photos[0].fichier}" alt="" data-photo="0">` : ''}<b>${esc(p.prenom || '')} ${p.nom ? esc(cap(p.nom)) : ''}</b>${vieOuVivant(p).replace(/^personne vivante$/, '<span>$&</span>')}</div>
    ${CORR.lienArbre(p)}${og.tabs}`;
  const pan = og.pan;
  const corps = `${doutesHtml(ds)}
    ${pan('histoire', pHistoire)}${pan('faits', pFaits)}${pan('famille', pFamille)}${pan('sources', pSources)}`;
  return { tete: `<div class="ident-fiche" style="--k:${c}">${tete}</div>`, corps, nb };
}
// Centre un point du plan dans la place laissée par la fiche (à droite sur grand écran, en bas sur téléphone)
function viser(x, y, k) {
  const large = innerWidth > 760, fiche = volet.classList.contains('ouvert');
  const W = innerWidth - (large && fiche ? 360 : 0), H = (!large && fiche ? innerHeight - volet.offsetHeight : innerHeight) - BAS();
  zoomerVers(d3.zoomIdentity.translate(W / 2 - k * x, HAUT() + (H - HAUT()) / 2 + (large ? 0 : 10) - k * y).scale(k), 550);
}
// Téléphone : toujours le même zoom modéré quand on sélectionne une personne ou un couple sur le plan (ou qu'on y revient
// depuis une autre vue), pour voir au moins quatre gares de la lignée là où les générations ne sont pas trop espacées
const K_TEL = 0.6, zoomTel = () => innerWidth <= 760 ? K_TEL : 0;
// Couple : ses gares cadrées au plus près sur grand écran ; sur téléphone, le même zoom que pour une personne, desserré
// seulement si les deux gares sont trop loin l'une de l'autre pour tenir au-dessus de la fiche
function viserCouple(ga) {
  const k = zoomTel(); if (!k) return cadrer(ga, 550);
  const [x0, x1] = d3.extent(ga, g => g.x), [y0, y1] = d3.extent(ga, g => g.y);
  viser((x0 + x1) / 2, (y0 + y1) / 2, Math.min(k, (innerWidth - 60) / (x1 - x0 || 1), (innerHeight * 0.5 - HAUT() - 110) / (y1 - y0 || 1)));
}
function ouvrirPersonne(id, zoomer = true) {
  const p = P.get(id); if (!p) return;
  voletId = id; selActu = { t: 'p', id }; noter();
  // Sur le plan, sélectionner un frère ou une sœur replié(e) déplie sa fratrie pour le montrer
  if (modeVue === 'plan' && zoomer) { const h = hotePlan(id); if (h && !deplies.has(h)) { deplies.add(h); calculerFratries(); } }
  setTimeout(() => document.body.classList.add('sel-perso'), 0);
  if (S.has(id) || FR.has(id) || hotePlan(id)) surlignerPersonne(id); else if (focusFam) effacerBranche();
  const c = couleur(fam(p)), viv = masque(p);
  const evs = evenementsDe(id);
  const surPlan = S.has(id) || FR.has(id) || !!hotePlan(id);
  const dis = { plan: surPlan ? '' : trad('Pas sur le plan : cette personne n\'est ni un ancêtre ni leur frère ou sœur'), couples: '', carte: evs.length ? '' : (viv ? trad('Personne vivante : aucun lieu publié') : trad('Aucun lieu connu')) };
  const f = fichePersonne(p, evs, c);
  ouvrirVolet(f.corps, { tete: f.tete, pied: () => suivreHtml(id) + vuesAutres(dis, ecrireHtml('p', id, nom(p), PARENTE.prenom(id))), sorte: 'personne' });
  volet.querySelectorAll('a[data-id]').forEach(a => a.onclick = (e) => { e.preventDefault(); ouvrirPersonne(a.dataset.id); });
  CORR.brancher(volet, p);
  brancherPhotosUnion();
  volet.querySelectorAll('[data-photo]').forEach(b => b.onclick = () => ouvrirVisionneuse(photosDe(p), +b.dataset.photo, textesPhoto(p)));
  const bf = document.getElementById('b-frat'); if (bf) bf.onclick = () => { if (modeVue !== 'plan') basculer('plan'); basculerFratrie(id); };
  const rp = volet.querySelector('.ariane .replie button'); if (rp) rp.onclick = () => { volet.querySelectorAll('.ariane [data-plie]').forEach(li => li.hidden = false); rp.parentNode.remove(); };
  // Vue Couples : la personne est sélectionnée dans l'arbre (lignée en valeur), ou l'arbre se recentre sur elle
  if (modeVue === 'couples') selectionC(id);
  volet.querySelectorAll('a[data-lieu]').forEach(a => a.onclick = (e) => { e.preventDefault(); const l = a.dataset.lieu; if (!modeCarte) basculer('carte'); setTimeout(() => carte.flyTo(LL(l), 11, { duration: .8 }), 380); });
  etiquettes(d3.zoomTransform(svg.node()));
  const s = S.get(id) || FR.get(id);
  if (s && zoomer) {
    // Plan masqué (Couples, Carte) : pas de transition, elle produirait des NaN sur un SVG sans taille
    viser(s.x, s.y, zoomTel() || Math.max(d3.zoomTransform(svg.node()).k, 1.6));
  }
  d3.selectAll('#plan .gare .pt').attr('fill', d => d.id === PIVOT ? '#18212b' : d.id === id ? d.c : '#fff');
  if (zoomer) rendreCarte();
}
const volet = document.getElementById('volet');
// o.tete : en-tête fixe ; o.pied() : vues, toujours en pied fixe ; o.sorte : personne, mariage, lieu
function ouvrirVolet(html, o = {}) {
  if (o.sorte !== 'lignee') quitterLI();
  unionId = null; document.body.classList.remove('sel-perso');
  volet.classList.toggle('fiche', !!o.tete); volet.classList.remove('serre', 'a-centrer');
  volet.innerHTML = `<div class="poignee"><div class="grip"></div><button class="fermer" aria-label="${trad('Fermer la fiche')}" title="${trad('Fermer (Échap)')}"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button></div>${o.tete ? `<div class="tete">${o.tete}</div>` : ''}<div class="corps">${o.tete ? `<div class="corps-in">${html}</div>` : html}</div>${o.tete && o.pied ? `<div class="pied">${o.pied()}</div>` : ''}`;
  piedFiche = o.tete && o.pied ? o.pied : null;
  brancherPoignee();
  volet.querySelectorAll('[data-union]').forEach(b => b.onclick = () => ouvrirUnion(b.dataset.union));
  volet.querySelectorAll('.jeton[data-etape]').forEach(b => b.onclick = () => voirEtape(+b.dataset.etape));
  volet.querySelectorAll('a[data-lieu]').forEach(a => a.onclick = (e) => { e.preventDefault(); const l = a.dataset.lieu; if (!modeCarte) basculer('carte'); setTimeout(() => carte.flyTo(LL(l), 11, { duration: .8 }), 380); });
  volet.classList.add('ouvert'); volet.setAttribute('aria-hidden', 'false'); document.body.classList.add('volet-ouvert');
  volet.querySelector('.fermer').onclick = fermerVolet;
  volet.querySelectorAll('[data-id]').forEach(b => b.onclick = () => ouvrirPersonne(b.dataset.id));
  brancherOrigines(volet);
  volet.querySelector('.corps').scrollTop = 0;
  if (o.tete) brancherFiche(o.sorte);
  visite?.ficheOuverte();
}
let piedFiche = null, obsFiche = null, visite = null; // visite : js/visite.js, créée en fin de page
function brancherVues() {
  volet.querySelectorAll('.li-vers').forEach(b => b.onclick = () => suivreLI(voletId));
  // Téléphone : la fiche agrandie revient à sa hauteur par défaut, pour laisser voir la vue demandée
  const reduire = () => volet.classList.remove('grand');
  volet.querySelectorAll('.vues2 [data-vue]').forEach(b => b.onclick = () => { reduire(); voir(b.dataset.vue); });
  volet.querySelectorAll('.vues2 [data-famille-vue]').forEach(b => b.onclick = () => { reduire(); voirFamille(b.dataset.familleVue); });
  volet.querySelectorAll('.vues2 [data-voir-lieu]').forEach(b => b.onclick = () => { reduire(); const l = b.dataset.voirLieu;
    if (!modeCarte) basculer('carte'); setTimeout(() => carte.flyTo(LL(l), 11, { duration: .8 }), modeCarte ? 0 : 380); });
}
// Fiche personne : onglets (clic, flèches), en-tête qui se resserre au défilement ou quand il prendrait plus de la
// moitié de la fiche (téléphone, volet à mi-hauteur), vues toujours en pied fixe.
// Numéro d'ancêtre : en entier sur la ligne du nom s'il y tient, sinon en court (« A. n°4 »), sinon en entier dessous
function ajusterSosa() {
  const t = volet.querySelector('.f-titre'), s = t?.querySelector('.f-sosa'), h = t?.querySelector('h2'); if (!s || !h) return;
  const seul = () => s.offsetTop > h.offsetTop + h.offsetHeight / 2;
  s.classList.remove('court', 'dessous');
  if (!seul()) return;
  s.classList.add('court'); if (!seul()) return;
  s.classList.remove('court'); s.classList.add('dessous');
}
addEventListener('resize', () => volet.classList.contains('ouvert') && ajusterSosa());
function brancherFiche(sorte) {
  ajusterSosa();
  const corps = volet.querySelector('.corps'), dedans = volet.querySelector('.corps-in'), tete = volet.querySelector('.tete');
  const tabs = [...volet.querySelectorAll('[role="tab"]')];
  let defile = false, hAmple = 0;
  const majTete = () => {
    if (!volet.classList.contains('serre')) hAmple = tete.offsetHeight;
    const avant = volet.classList.contains('serre');
    volet.classList.toggle('serre', defile || hAmple > volet.clientHeight * (volet.querySelector('.f-portrait') ? 0.62 : 0.55)); // un portrait a droit à un peu plus de place
    if (avant && !volet.classList.contains('serre')) ajusterSosa(); // en-tête de nouveau visible : remesurer
  };
  const choisir = (k, focus) => {
    const b = tabs.find(t => t.dataset.onglet === k); if (!b || b.disabled) return;
    tabs.forEach(t => { const on = t === b; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
    volet.querySelectorAll('.panneau').forEach(pn => pn.hidden = pn.id !== 'pan-' + k);
    corps.scrollTop = 0; defile = false; majTete();
    if (focus) b.focus();
  };
  tabs.forEach(b => {
    b.onclick = () => { PREF_ONGLET[sorte] = b.dataset.onglet; choisir(b.dataset.onglet); };
    b.onkeydown = e => { if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return; e.preventDefault();
      const ok = tabs.filter(t => !t.disabled), i = ok.indexOf(b);
      const j = e.key === 'Home' ? 0 : e.key === 'End' ? ok.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + ok.length) % ok.length;
      PREF_ONGLET[sorte] = ok[j].dataset.onglet; choisir(ok[j].dataset.onglet, true); };
  });
  corps.addEventListener('scroll', () => {
    const t = corps.scrollTop, marge = corps.scrollHeight - corps.clientHeight;
    if (!defile && t > 64 && marge > 240) { defile = true; majTete(); }
    else if (defile && t < 8) { defile = false; majTete(); }
  }, { passive: true });
  brancherVues();
  obsFiche?.disconnect();
  obsFiche = new ResizeObserver(majTete);
  obsFiche.observe(volet); obsFiche.observe(dedans);
  majTete();
}
// Téléphone : la poignée du volet se tire au pouce. Vers le haut : fiche agrandie ; vers le bas : fiche à moitié, puis fermée.
function brancherPoignee() {
  const h = volet.querySelector('.poignee');
  let y0 = null, haut0 = 0, dernier = [];
  h.addEventListener('pointerdown', e => {
    if (innerWidth > 760 || e.target.closest('button')) return;
    y0 = e.clientY; haut0 = volet.getBoundingClientRect().height; dernier = [[e.timeStamp, e.clientY]];
    volet.classList.add('tire'); h.setPointerCapture(e.pointerId);
  });
  h.addEventListener('pointermove', e => {
    if (y0 === null) return;
    const max = innerHeight - HAUT() - 8, haut = Math.min(max, haut0 - (e.clientY - y0));
    // Plus bas que la hauteur minimale : la fiche descend hors de l'écran (on voit qu'elle va se fermer)
    const mini = innerHeight * 0.2;
    if (haut >= mini) { volet.style.height = haut + 'px'; volet.style.transform = 'none'; }
    else { volet.style.height = mini + 'px'; volet.style.transform = `translateY(${mini - haut}px)`; }
    dernier.push([e.timeStamp, e.clientY]); if (dernier.length > 5) dernier.shift();
  });
  const fin = e => {
    if (y0 === null) return;
    const dy = e.clientY - y0, haut = haut0 - dy; y0 = null;
    const [t1, v1] = dernier[0], vit = e.timeStamp > t1 ? (e.clientY - v1) / (e.timeStamp - t1) : 0; // px/ms, > 0 vers le bas
    volet.classList.remove('tire'); volet.style.height = ''; volet.style.transform = '';
    if (Math.abs(dy) < 6) return;   // simple appui
    const grand = volet.classList.contains('grand');
    if (vit > 0.6) { if (grand) volet.classList.remove('grand'); else fermerVolet(); return; }
    if (vit < -0.6) { volet.classList.add('grand'); return; }
    if (haut < innerHeight * 0.3) fermerVolet();
    else volet.classList.toggle('grand', haut > innerHeight * 0.7);
  };
  h.addEventListener('pointerup', fin); h.addEventListener('pointercancel', fin);
}
function fermerVolet() { quitterLI(); if (modeVue === 'couples' && (voletId || unionId)) apresVoletC?.(); if (selActu && selActu.t !== 'l') selAvant = selActu; selActu = null; noter(); volet.classList.remove('grand'); voletId = null; unionId = null; document.body.classList.remove('sel-perso'); volet.classList.remove('ouvert'); volet.setAttribute('aria-hidden', 'true'); document.body.classList.remove('volet-ouvert'); d3.selectAll('#plan .gare .pt').attr('fill', d => d.id === PIVOT ? '#18212b' : '#fff'); etiquettes(d3.zoomTransform(svg.node()));
  // Fermer, c'est désélectionner : plus de branche en valeur, l'en-tête revient à la vue d'ensemble, la carte au réseau
  clearTimeout(deselDiff); if (focusFam || focusSet) effacerBranche(); if (modeCarte && carte) rendreCarte();
  visite?.proposer(); }
// Clic dans une zone vide du plan : comme le bouton Recentrer. Double-clic : plus de sélection, tout le plan.
// Le simple clic attend un peu : sans cela le plan bougerait sous le second, qui pourrait tomber sur une gare.
let clicVide = null;
svg.on('click', e => {
  const d = clicVide; clearTimeout(deselDiff);
  if (d && e.timeStamp - d.t < 450 && Math.hypot(e.clientX - d.x, e.clientY - d.y) <= 3 * CLIC_PX) { clicVide = null; vueParDefaut(); return; }
  clicVide = { t: e.timeStamp, x: e.clientX, y: e.clientY };
  deselDiff = setTimeout(() => { if (modeVue === 'plan') recentrerPlan(); }, 300);
});
// Un clic sur ce qui est déjà sélectionné (personne, mariage, famille, lieu ; fiche ouverte) le désélectionne,
// après un court délai qui laisse passer un double-clic (zoom, centrage) ; le 2e clic d'un double-clic est ignoré.
let deselDiff = null;
function basculerSel(t, id, ouvrir, e, delai = 280) {
  const detail = e?.detail ?? e?.originalEvent?.detail ?? 1;
  if (selActu?.t === t && selActu.id === id && volet.classList.contains('ouvert')) {
    if (detail > 1) return; clearTimeout(deselDiff); deselDiff = setTimeout(fermerVolet, delai); return; }
  clearTimeout(deselDiff); ouvrir();
}
// Un double-clic n'est jamais une désélection
addEventListener('dblclick', () => clearTimeout(deselDiff), true);

// --- Recherche ---
const q = document.getElementById('q'), res = document.getElementById('res'); let trouves = [], sel = 0;
// Faits datés d'une personne, pour la recherche par année : naissance et baptême, mariages, mort, puis le reste et les récits.
// « Avant » et « après » sont des bornes, pas des dates ; une personne masquée et ses unions n'ont rien (vie privée).
const FAITS_AN = new Map();
function faitsDe(p) {
  if (masque(p)) return []; if (FAITS_AN.has(p.id)) return FAITS_AN.get(p.id);
  const out = [], add = (rang, titre, e, recit) => { const d = lireDate(e); if (!d || d.q === '<' || d.q === '>') return;
    out.push({ annee: d.y, rang, lieu: LIEU(e.lieu), txt: recit ? `« ${esc(titre)} », ${md(anQ(e))}` : `${titre} ${d.q ? '' : `${trad('en')} `}${md(anQ(e))}` }); };
  add(0, accord(p, trad('né'), trad('née'), trad('né·e')), p.naissance); add(1, trad('baptême'), p.bapteme);
  for (const u of D.unions) if (u.conjoints.includes(p.id) && !u.conjoints.some(x => masque(P.get(x)))) { add(2, trad('mariage'), u.mariage); add(5, trad('divorce'), u.divorce); }
  add(3, accord(p, trad('mort'), trad('morte'), trad('mort·e')), p.deces); add(4, trad('inhumation'), p.inhumation);
  for (const e of p.evenements || []) add(6, min1(TYPES[e.type] || TYPES.autre), e);
  for (const a of p.anecdotes || []) add(7, a.titre, a, true);
  FAITS_AN.set(p.id, out); return out;
}
function chercher() {
  const v = sansAccent(q.value.trim()); if (!v) { res.hidden = true; return; }
  const lieux = Object.entries(D.lieux).map(([id, l]) => ({ id, nom: l.nom, nb: new Set((lieuxEv.get(id) || []).map(e => e.p.id)).size }));
  const lieuxDe = p => masque(p) ? [] : [{ nom: LIEU(p.naissance?.lieu) }, { nom: LIEU(p.deces?.lieu), mort: true }].filter(l => l.nom);
  trouves = trouverTout(D.personnes, lieux, v, p => [p.prenom, masque(p) ? '' : p.autresPrenoms, p.nom, p.surnom, fam(p)], lieuxDe, faitsDe);
  sel = 0; res.hidden = !trouves.length;
  res.innerHTML = trouves.map(({ p, lieu, par, fait, ici }, i) => {
    if (lieu) { const region = D.lieux[lieu.id].region || paysNom(D.lieux[lieu.id].pays) || '';
      return `<li class="${i ? '' : 'sel'}">${ICO_LIEU}<b>${esc(lieu.nom)}</b><small>${region ? esc(region) + SEP : ''}${lieu.nb}${tradN(lieu.nb, '&nbsp;personne', '&nbsp;personnes')}</small></li>`; }
    const lien = par ? trad('{0} à {1}', par.mort ? accord(p, trad('mort'), trad('morte'), trad('mort·e')) : accord(p, trad('né'), trad('née'), trad('né·e')), esc(par.nom)) : '';
    const infos = fait ? fait.txt + (ici ? ` ${trad('à {0}', esc(fait.lieu))}` : '') : [md(naisTxt(p)) || (p.vivant ? accord(p, trad('vivant'), trad('vivante'), trad('vivant·e')) : ''), lien].filter(Boolean).join(SEP);
    return `<li class="${i ? '' : 'sel'}">${glyphe(p.sexe, couleur(fam(p)), 13)}<b>${nom(p)}</b><small>${infos}${S.has(p.id) ? '' : trad(', replié')}</small></li>`;
  }).join('');
}
const SEP = '<span class="f-sep">·</span>', ICO_LIEU = `<svg class="ico-lieu" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-label="${trad('Lieu')}"><circle cx="8" cy="8" r="5.5"/></svg>`;
function choisir(t) { res.hidden = true; q.value = ''; q.blur(); fermerFamille(); if (t.lieu) ouvrirLieu(t.lieu.id); else ouvrirPersonne(t.p.id); }
q.addEventListener('input', chercher);
q.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + trouves.length) % Math.max(1, trouves.length); [...res.children].forEach((li, i) => li.classList.toggle('sel', i === sel)); }
  else if (e.key === 'Enter' && trouves[sel]) choisir(trouves[sel]);
  else if (e.key === 'Escape') { res.hidden = true; q.blur(); }
});
// Écran étroit : la loupe ouvre le champ sur toute la largeur de la barre
const loupe = document.getElementById('loupe');
if (loupe) { loupe.onclick = () => { document.body.classList.add('cherche'); q.focus(); }; q.addEventListener('blur', () => { document.body.classList.remove('cherche'); res.hidden = true; }); }
res.addEventListener('mousedown', e => { const li = e.target.closest('li'); if (li) { e.preventDefault(); choisir(trouves[[...res.children].indexOf(li)]); } });
document.addEventListener('keydown', e => { if (e.key === '/' && document.activeElement !== q) { e.preventDefault(); document.body.classList.add('cherche'); q.focus(); } if (e.key === 'Escape') fermerVolet(); });

// --- Carte (Leaflet) : même sélection que le plan, vue géographique ---
const ICONES = {
  naissance: '<path d="M8 2.2l1.7 3.6 3.9.5-2.9 2.7.8 3.9L8 11l-3.5 1.9.8-3.9-2.9-2.7 3.9-.5z"/>',
  bapteme: '<path d="M8 2.2S4.2 6.8 4.2 9.8a3.8 3.8 0 0 0 7.6 0C11.8 6.8 8 2.2 8 2.2z"/>',
  mariage: '<circle cx="6" cy="9" r="3.6"/><circle cx="10" cy="9" r="3.6"/><path d="M6.6 3.4L8 2l1.4 1.4"/>',
  residence: '<path d="M2.5 7.8L8 3l5.5 4.8M4.2 6.6V13h7.6V6.6M6.8 13V9.8h2.4V13"/>',
  recensement: '<path d="M4 3.5h8a1 1 0 0 1 1 1v8.5H3V4.5a1 1 0 0 1 1-1zM5.5 7h5M5.5 10h3.5"/>',
  profession: '<path d="M2.5 6h11v7h-11zM6 6V4.2h4V6M2.5 9h11"/>',
  militaire: '<path d="M8 2l5 1.8v4c0 3-2.3 5-5 6.2-2.7-1.2-5-3.2-5-6.2v-4z"/>',
  emigration: '<path d="M2.5 8h10M9 4.5L12.5 8 9 11.5"/>',
  deces: '<path d="M8 2v12M4.6 5.6h6.8"/>',
  inhumation: '<path d="M4.2 13.5V7a3.8 3.8 0 0 1 7.6 0v6.5M2.5 13.5h11M8 6.3v3.4M6.5 7.8h3"/>',
  autre: '<circle cx="8" cy="8" r="2.4"/>',
};
const ico = (type, t = 12) => `<svg class="ico" viewBox="0 0 16 16" width="${t}" height="${t}" aria-hidden="true">${ICONES[type] || ICONES.autre}</svg>`;
// Pastille de l'onglet Faits : un bouton qui ouvre la carte cadrée sur tout le parcours, l'étape mise en avant
const jetonBtn = (n, type) => `<button type="button" class="jeton" data-etape="${n}" title="${trad('Étape {0} du parcours : {1}. Voir tout le parcours sur la carte', n, TYPES[type] || type)}"><b>${n}</b>${ico(type)}</button>`;
const TYPES = { naissance: trad('Naissance'), bapteme: trad('Baptême'), mariage: trad('Mariage'), deces: trad('Décès'), inhumation: trad('Inhumation'), residence: trad('Résidence'), recensement: trad('Recensement'), emigration: trad('Émigration'), militaire: trad('Service militaire'), profession: trad('Métier'), autre: trad('Événement') };
const geo = l => l && D.lieux[l] && Number.isFinite(D.lieux[l].lat);
const LL = l => [D.lieux[l].lat, D.lieux[l].lon];
function evenementsDe(id) {
  const p = P.get(id), out = [];
  if (!p || masque(p)) return out;               // vie privée
  const add = (type, e, avec, union) => { if (geo(e?.lieu)) out.push({ type, lieu: e.lieu, date: e.date, annee: an(e), avec, union, note: union ? '' : e.note, acte: union ? null : e.acte }); };
  add('naissance', p.naissance); if (!geo(p.naissance?.lieu)) add('bapteme', p.bapteme);
  for (const u of D.unions) if (u.conjoints.includes(id) && !u.conjoints.some(x => masque(P.get(x)))) add('mariage', u.mariage, u.conjoints.find(x => x !== id), u.id);
  for (const e of p.evenements || []) add(e.type || 'autre', e);
  add('deces', p.deces); if (!geo(p.deces?.lieu)) add('inhumation', p.inhumation);
  const ordre = { naissance: 0, bapteme: 1, deces: 8, inhumation: 9 };
  return out.sort((a, b) => (a.annee ?? (ordre[a.type] === 0 ? -1 : 9999)) - (b.annee ?? (ordre[b.type] === 0 ? -1 : 9999)) || (ordre[a.type] ?? 5) - (ordre[b.type] ?? 5));
}
const lieuxEv = new Map();
for (const p of D.personnes) for (const e of evenementsDe(p.id)) { if (!lieuxEv.has(e.lieu)) lieuxEv.set(e.lieu, []); lieuxEv.get(e.lieu).push({ ...e, p }); }
const lieuNaiss = id => { const p = P.get(id); if (!p || masque(p)) return null; const l = geo(p.naissance?.lieu) ? p.naissance.lieu : geo(p.bapteme?.lieu) ? p.bapteme.lieu : null; return l; };

let carte = null, calque = null, modeCarte = false;
// Parcours « Remonter une lignée » en cours : sens 1 = du plus ancien au plus récent ; tour change à chaque arrêt
const LI = { actif: false, etat: '', sens: 1, filtre: '', chemin: [], ch: [], pas: [], i: -1, joue: false, fin: false, tour: 0 };
function initCarte() {
  if (carte) return;
  carte = L.map('carte', { zoomSnap: 0.25, zoomControl: innerWidth > 760 }).setView([46.5, 6], 5);
  poserFond(carte);
  calque = L.layerGroup().addTo(carte);
  carte.createPane('noms').style.zIndex = 650;
  carte.on('zoomend moveend', majNomsBientot);
  carte.on('click', () => { if (!LI.actif) fermerVolet(); });
  carte.on('dragstart', () => pauseLI()); // la main sur la carte : on garde le cadrage choisi
}
const marge = () => innerWidth > 760
  ? { paddingTopLeft: [50, 50], paddingBottomRight: [document.body.classList.contains('volet-ouvert') ? 400 : 50, 50] }
  : { paddingTopLeft: [30, 30], paddingBottomRight: [30, document.body.classList.contains('volet-ouvert') ? innerHeight * 0.55 : 90] };
function arc(a, b) {
  const [y1, x1] = a, [y2, x2] = b, cx = (x1 + x2) / 2 - (y2 - y1) * 0.2, cy = (y1 + y2) / 2 + (x2 - x1) * 0.2, pts = [];
  for (let i = 0; i <= 32; i++) { const t = i / 32; pts.push([(1 - t) ** 2 * y1 + 2 * (1 - t) * t * cy + t * t * y2, (1 - t) ** 2 * x1 + 2 * (1 - t) * t * cx + t * t * x2]); }
  return pts;
}
// Réseau ou famille : chaque lien parent -> enfant devient un trajet entre leurs villages de naissance
// seuls : rien que ces personnes (les ancêtres), sans leurs frères et sœurs ni les autres trajets en léger
function carteReseau(garder, seuls) {
  calque.clearLayers();
  const vill = new Map(), add = (l, id) => { if (!l) return; if (!vill.has(l)) vill.set(l, new Set()); vill.get(l).add(id); };
  for (const a of aretes) {
    const dedans = !garder || (garder.has(a.a.id) && garder.has(a.b.id));
    if (seuls && !dedans) continue;
    const la = lieuNaiss(a.a.id), lb = lieuNaiss(a.b.id);
    if (dedans) { add(la, a.a.id); add(lb, a.b.id); }
    if (la && lb && la !== lb) L.polyline(arc(LL(la), LL(lb)), { color: a.c, weight: a.grande ? 4.5 : 2.5, opacity: dedans ? (a.grande ? 0.9 : 0.7) : 0.12, lineCap: 'round' })
      .on('click', e => { L.DomEvent.stopPropagation(e); basculerSel('f', a.f, () => ouvrirFamille(a.f), e); }).addTo(calque);
  }
  ptsReseau = evenementsCarte(garder, seuls);
  // Vue d'ensemble ou famille : cadrée sur les berceaux des ancêtres ; un décès isolé au loin ne rétrécit plus toute la carte
  const berceaux = seuls ? [...garder].map(lieuNaiss).filter(Boolean).map(LL) : garder ? [...anc].filter(id => garder.has(id)).map(lieuNaiss).filter(Boolean).map(LL) : berceauxFamille(), pts = berceaux.length ? berceaux : ptsReseau;
  if (pts.length) carte.flyToBounds(pts, { ...marge(), duration: 0.7, maxZoom: 9 });
}
let ptsReseau = [];
function cadrerTout() { if (carte && ptsReseau.length) carte.flyToBounds(ptsReseau, { ...marge(), duration: 0.7, maxZoom: 9 }); }
// Personne : parcours de vie numéroté, villages des parents et enfants en léger
// Parcours affiché : ses points (pour le recadrer) et, par numéro d'étape, le marqueur de son lieu
let cadreParcours = [], etapes = new Map();
// Tout le parcours dans la place laissée par la fiche : un seul lieu → vue de la ville et ses alentours (zoom 11) ;
// plusieurs → le plus serré qui les montre tous avec leurs pastilles (jusqu'au zoom 13, celui des quartiers),
// marges de marge() élargies pour les étiquettes
function cadrerParcours(duree = 0.7) {
  if (!cadreParcours.length) return;
  const m = marge(), plus = ([x, y]) => [x + 30, y + 24];
  const unSeul = new Set(cadreParcours.map(String)).size < 2;
  carte.flyToBounds(cadreParcours, { paddingTopLeft: plus(m.paddingTopLeft), paddingBottomRight: plus(m.paddingBottomRight), duration: duree, maxZoom: unSeul ? 11 : 13 });
}
// Clic sur une pastille de la fiche : la carte, cadrée sur tout le parcours, l'étape mise en avant (infobulle, anneau)
function voirEtape(n) {
  const go = () => {
    cadrerParcours();
    carte.once('moveend', () => { const mk = etapes.get(n); if (!mk) return;
      document.querySelectorAll('.num b.actif').forEach(b => b.classList.remove('actif'));
      [...(mk.getElement()?.querySelectorAll('.num b') || [])].find(b => +b.textContent === n)?.classList.add('actif');
      mk.setZIndexOffset(2000); mk.openTooltip(); });
  };
  if (!modeCarte) { basculer('carte'); setTimeout(go, 450); } else go();
}
function carteParcours(id) {
  etapes = new Map();
  calque.clearLayers(); if (grappe) { carte.removeLayer(grappe); grappe = null; }
  const p = P.get(id), c = couleur(fam(p)), evs = evenementsDe(id);
  const ctx = [...(parentsDe.get(id) || []), ...(enfantsDe.get(id) || [])].map(x => [x, lieuNaiss(x)]).filter(([, l]) => l);
  for (const [x, l] of ctx) { const q = P.get(x);
    L.circleMarker(LL(l), { radius: 6, color: couleur(fam(q)), weight: 2.5, fillColor: '#fff', fillOpacity: 1, opacity: 0.8 })
      .bindTooltip(`${esc(nom(q))}${trad(', {0} ici', accord(q, trad('né'), trad('née'), trad('né·e')))}`, { direction: 'top' }).on('click', e => { L.DomEvent.stopPropagation(e); basculerSel('p', x, () => ouvrirPersonne(x), e); }).addTo(calque); }
  const pts = []; for (const e of evs) { const ll = LL(e.lieu); if (!pts.length || String(pts[pts.length - 1]) !== String(ll)) pts.push(ll); }
  for (let i = 1; i < pts.length; i++) L.polyline(arc(pts[i - 1], pts[i]), { color: c, weight: 3.5, dashArray: '7 7', opacity: 0.9 }).addTo(calque);
  const parLieu = new Map(); evs.forEach((e, i) => { if (!parLieu.has(e.lieu)) parLieu.set(e.lieu, []); parLieu.get(e.lieu).push({ ...e, i: i + 1 }); });
  for (const [l, list] of parLieu) {
    const icon = L.divIcon({ className: '', html: `<div class="num" style="--k:${c}">${[...Map.groupBy(list, e => e.type)].map(([t, es]) => `<span class="etape">${es.map(e => `<b>${e.i}</b>`).join('')}${ico(t)}</span>`).join('')}</div>`, iconSize: [0, 0], iconAnchor: [0, 0] });
    const mk = L.marker(LL(l), { icon, zIndexOffset: 1000 }); list.forEach(e => etapes.set(e.i, mk));
    mk.bindTooltip(`<b>${esc(D.lieux[l].nom)}</b><br>${list.map(e => `${e.i}. ${esc(TYPES[e.type] || e.type)}${e.annee ? ' ' + md(e.annee) : ''}`).join('<br>')}`, { direction: 'top', offset: [0, -14] })
      .on('click', ev => { L.DomEvent.stopPropagation(ev); basculerSel('l', l, () => ouvrirLieu(l), ev); }).addTo(calque);
  }
  // Cadrage sur le parcours lui-même ; les lieux des parents et enfants restent visibles en dézoomant
  cadreParcours = evs.length ? evs.map(e => LL(e.lieu)) : ctx.map(([, l]) => LL(l));
  cadrerParcours();
}
// Chaque événement est une épingle (forme = sexe, couleur = famille, symbole = type) ;
// au même endroit elles se regroupent en un point chiffré qui s'ouvre en étoile au clic.
let grappe = null;
function epingle(p, type) {
  const rayon = p.sexe === 'F' ? '50%' : p.sexe === 'M' ? '7px' : '3px';
  return L.divIcon({ className: '', html: `<div class="ep" style="--k:${couleur(fam(p))};border-radius:${rayon}">${ico(type, 13)}</div>`, iconSize: [24, 24], iconAnchor: [12, 12] });
}
function evenementsCarte(garder, seuls) {
  if (grappe) carte.removeLayer(grappe);
  grappe = L.markerClusterGroup({
    showCoverageOnHover: false, maxClusterRadius: 34, spiderfyDistanceMultiplier: 1.5,
    spiderLegPolylineOptions: { weight: 1.5, color: '#18212b', opacity: 0.45 },
    iconCreateFunction: cl => { const n = cl.getChildCount(), t = n < 10 ? 30 : n < 40 ? 36 : 44;
      return L.divIcon({ className: '', html: `<div class="grappe" style="width:${t}px;height:${t}px">${n}</div>`, iconSize: [t, t] }); },
  });
  // Tout le réseau : toute la famille (cousins compris) ; une famille : sa branche et leurs frères et sœurs
  let ids;
  if (garder) { ids = new Set(garder); if (!seuls) for (const id of garder) (fratrieDe.get(id) || []).forEach(x => ids.add(x)); }
  else ids = new Set(D.personnes.map(p => p.id));
  const parLieu = new Map(), pts = [], unionsVues = new Set();
  for (const id of ids) { const p = P.get(id); if (!p) continue;
    for (const e of evenementsDe(id)) {
      if (e.type === 'mariage' && e.union) {
        if (!unionsVues.has(e.union)) { unionsVues.add(e.union);
          const u = UNIONS.get(e.union), cs = u.conjoints.map(x => P.get(x)).filter(Boolean);
          L.marker(LL(e.lieu), { icon: L.divIcon({ className: '', html: '<div class="anneau" style="width:26px;height:26px;font-size:13px;border-width:2.5px">⚭</div>', iconSize: [26, 26], iconAnchor: [13, 13] }), keyboard: true, title: cs.map(nom).join(ET) })
            .bindTooltip(`<b>${esc(cs.map(nom).join(' ⚭ '))}</b><br>${trad('Mariage{0}, {1}', e.annee ? ' ' + md(e.annee) : '', esc(D.lieux[e.lieu].nom))}`, { direction: 'top', offset: [0, -13] })
            .on('click', ev => { L.DomEvent.stopPropagation(ev); basculerSel('u', e.union, () => ouvrirUnion(e.union), ev); }).addTo(grappe); }
        if (!parLieu.has(e.lieu)) parLieu.set(e.lieu, new Set()); parLieu.get(e.lieu).add(id); pts.push(LL(e.lieu));
        continue;
      }
      L.marker(LL(e.lieu), { icon: epingle(p, e.type), keyboard: true, title: nom(p) })
        .bindTooltip(`<b>${esc(nom(p))}</b><br>${esc(TYPES[e.type] || e.type)}${e.annee ? ' ' + md(e.annee) : ''}, ${esc(D.lieux[e.lieu].nom)}`, { direction: 'top', offset: [0, -12] })
        .on('click', ev => { L.DomEvent.stopPropagation(ev); basculerSel('p', id, () => ouvrirPersonne(id), ev); }).addTo(grappe);
      if (!parLieu.has(e.lieu)) parLieu.set(e.lieu, new Set()); parLieu.get(e.lieu).add(id); pts.push(LL(e.lieu));
    } }
  grappe.addTo(carte);
  // Nom des villages (un clic ouvre le volet « Lieu »)
  for (const [l, set] of parLieu) if (garder || set.size >= 3)
    L.marker(LL(l), { icon: L.divIcon({ className: '', html: `<div class="vil-nom" data-l="${l}" data-n="${set.size}">${esc(D.lieux[l].nom)}</div>`, iconSize: null, iconAnchor: [-25, 8] }), pane: 'noms' })
      .on('click', ev => { L.DomEvent.stopPropagation(ev); basculerSel('l', l, () => ouvrirLieu(l), ev); }).addTo(calque);
  grappe.on('animationend spiderfied unspiderfied', majNomsBientot);
  majNomsBientot();
  return pts;
}
// Noms de villages : seulement les plus peuplés quand on dézoome, tous quand on zoome
// Placés un à un, du plus au moins peuplé : à droite du point, sinon à gauche, dessous ou dessus ; masqués si aucune place
// n'est libre, ou si un village voisin (même point chiffré) porte déjà son nom.
let attenteNoms = 0;
const majNomsBientot = () => { clearTimeout(attenteNoms); attenteNoms = setTimeout(majNoms, 260); };
function majNoms() {
  if (!modeCarte) return;
  const seuil = carte.getZoom() >= 5.5 ? 0 : 6, cadre = carte.getContainer().getBoundingClientRect();
  const rect = el => { const r = el.getBoundingClientRect(); return [r.left - cadre.left, r.top - cadre.top, r.right - cadre.left, r.bottom - cadre.top]; };
  const pris = [...carte.getContainer().querySelectorAll('.ep,.grappe,.anneau,.li-bulle')].map(rect), poses = [];
  // Un nom tient en entier dans la carte, sans toucher une épingle ni un autre nom
  const libre = b => b[0] >= 2 && b[1] >= 2 && b[2] <= cadre.width - 2 && b[3] <= cadre.height - 2 && !pris.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  for (const el of [...document.querySelectorAll('.vil-nom')].sort((a, b) => b.dataset.n - a.dataset.n)) {
    el.style.display = ''; el.style.transform = '';
    const p = carte.latLngToContainerPoint(LL(el.dataset.l)), w = el.offsetWidth, h = el.offsetHeight;
    const place = +el.dataset.n >= seuil && !poses.some(q => p.distanceTo(q) < 34)
      && [25, 38].flatMap(d => [[d, -h / 2], [-d - w, -h / 2], [-w / 2, d - 1], [-w / 2, -d - h + 1]]).find(([x, y]) => libre([p.x + x, p.y + y, p.x + x + w, p.y + y + h]));
    if (!place) { el.style.display = 'none'; continue; }
    const [x, y] = place; el.style.transform = `translate(${x - 25}px,${y + 8}px)`;
    pris.push([p.x + x, p.y + y, p.x + x + w, p.y + y + h]); poses.push(p);
  }
}
let unionId = null;
// Une union : les deux villages de naissance qui convergent vers le lieu du mariage
function carteUnion(uid) {
  calque.clearLayers(); if (grappe) { carte.removeLayer(grappe); grappe = null; }
  const u = UNIONS.get(uid); if (!u) return;
  const pts = [], m = u.mariage;
  for (const id of u.conjoints) { const l = lieuNaiss(id), p = P.get(id); if (!l) continue; pts.push(LL(l));
    if (geo(m?.lieu) && l !== m.lieu) L.polyline(arc(LL(l), LL(m.lieu)), { color: couleur(fam(p)), weight: 4.5, opacity: 0.9, lineCap: 'round' }).addTo(calque);
    L.marker(LL(l), { icon: epingle(p, 'naissance') }).bindTooltip(`${esc(nom(p))}, ${accord(p, trad('né'), trad('née'), trad('né·e'))} à ${esc(D.lieux[l].nom)}${lieuNaiss(id) && an(p.naissance) ? ` ${trad('en')} ` + md(an(p.naissance)) : ''}`, { direction: 'top', offset: [0, -12], permanent: true })
      .on('click', e => { L.DomEvent.stopPropagation(e); basculerSel('p', id, () => ouvrirPersonne(id), e); }).addTo(calque); }
  if (geo(m?.lieu)) { pts.push(LL(m.lieu));
    L.marker(LL(m.lieu), { icon: L.divIcon({ className: '', html: '<div class="anneau">⚭</div>', iconSize: [30, 30], iconAnchor: [15, 15] }), zIndexOffset: 1000 })
      .bindTooltip(trad('Mariage {0}', [date(m), esc(D.lieux[m.lieu].nom)].filter(Boolean).join(', ')), { direction: 'bottom', offset: [0, 14], permanent: true }).addTo(calque); }
  if (pts.length) carte.flyToBounds(pts, { ...marge(), duration: 0.7, maxZoom: 11 });
}
// Volet « Mariage » : en-tête fixe (mariés, date, lieu), onglets Mariés · Acte · Enfants · Sources, vues en pied
function ouvrirUnion(uid) {
  const u = UNIONS.get(uid); if (!u) return;
  const cs = u.conjoints.map(x => P.get(x)).filter(Boolean), viv = cs.some(masque), m = u.mariage || {};
  const marie = !!(u.mariage || u.divorce) || !(u.nonMaries || u.separation), quoi = marie ? trad('Mariage') : trad('Union');
  const enf = (u.enfants || []).map(x => P.get(x)).filter(Boolean);
  const dis = { plan: cs.some(x => S.has(x.id)) ? '' : trad('Aucun des mariés n\'est sur le plan'), couples: '',
    carte: !viv && (geo(m.lieu) || cs.some(x => lieuNaiss(x.id))) ? '' : trad('Aucun lieu connu pour ce mariage') };
  const lienL = l => geo(l) ? `<a class="lien-lieu" href="#" data-lieu="${l}" title="${trad('Voir {0} sur la carte', esc(LIEU(l)))}">${esc(LIEU(l))}</a>` : esc(LIEU(l));
  // Âge au mariage, d'après deux dates complètes (sinon rien : pas d'âge inventé)
  const ageA = p => { const a = (p.naissance?.date || '').match(/^(\d{4})-(\d{2})-(\d{2})/), b = (m.date || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return a && b ? b[1] - a[1] - (+b[2] < +a[2] || (+b[2] === +a[2] && +b[3] < +a[3]) ? 1 : 0) : null; };
  // En-tête
  const rel = `<div class="f-rel">${cs.map(x => `<i class="${formeC(x)}" aria-hidden="true" style="background:${couleur(fam(x))}"></i>`).join('')}<span>${quoi}${viv ? ` ${trad('de personnes vivantes')}` : ''}${enf.length ? `<span class="f-sep">·</span>${tradN(enf.length, '{0} enfant', '{0} enfants', enf.length)}` : ''}</span></div>`;
  const noms = cs.map(x => esc(nom(x))).join('<span class="f-et"> et </span>') || quoi;
  const fin = !viv && (u.divorce || u.separation) ? `<div class="f-metiers"><small>${u.divorce ? trad('Divorce') : trad('Séparation')}</small><p>${u.divorce ? [date(u.divorce), esc(LIEU(u.divorce.lieu))].filter(Boolean).join(', ') || trad('date inconnue') : esc(u.separation.note || trad('oui'))}</p></div>` : '';
  const reperes = viv ? `<p class="f-vivant">${trad('Union de personnes vivantes : ni date ni lieu ne sont publiés.')}</p>`
    : `<div class="f-reperes"><div class="f-rep2">${repere1(trad('Date'), md(anQ(m)), (m.date || '').length > 5 ? date(m) : '')}${repere1(trad('Lieu'), m.lieu ? lienL(m.lieu) : '', ouHtml(m.lieu, true))}</div>${fin}</div>`;
  const kin = PARENTS_U.get(uid), kinHtml = kin ? `<p class="f-ligne"><span>${trad('Parents entre eux :')} </span>${esc(kin.mot)}<br><span>${trad('Ancêtres communs :')} </span>${kin.communs.map(x => `<a href="#" data-id="${x}">${esc(nom(P.get(x)))}</a>`).join(ET)}</p>` : '';
  // Mariés : chacun avec ses dates, son lieu de naissance, son âge au mariage et ses parents
  const marieHtml = p => { const pa = (parentsDe.get(p.id) || []).map(x => P.get(x)).filter(Boolean), ln = lieuNaiss(p.id), ag = viv ? null : ageA(p);
    return `<section class="f-union"><button type="button" class="carte-p" data-id="${p.id}">${glyphe(p.sexe, couleur(fam(p)), 14)}<span><b>${esc(nom(p))}</b><small>${vieOuVivant(p, ln)}</small></span></button>
      ${ag != null ? `<p class="f-ligne"><span>${trad('Âge au {0} :', min1(quoi))} </span>${trad('{0} ans', ag)}</p>` : ''}
      ${pa.length ? `<p class="f-ligne"><span>${trad('{0} de', accord(p, trad('Fils'), trad('Fille'), trad('Enfant')))} </span>${pa.map(x => `<a href="#" data-id="${x.id}">${esc(nom(x))}</a>`).join(ET)}</p>` : ''}</section>`; };
  // Acte : tout ce que dit l'acte de mariage (et du divorce)
  const ligne = (k, v) => v ? `<dt>${k}</dt><dd>${v}</dd>` : '';
  const pActe = viv ? '' : `${m.date || m.lieu || m.officiant || (m.temoins || []).length ? `<dl class="f-details">${ligne(trad('Date'), date(m))}${ligne(trad('Lieu'), m.lieu ? lienL(m.lieu) : '')}${ligne(trad('Officiant'), esc(liste(m.officiant)))}${(m.temoins || []).length ? ligne(trad('Témoins'), `<ul class="f-temoins">${[].concat(m.temoins).map(t => `<li>${esc(t)}</li>`).join('')}</ul>`) : ''}</dl>` : ''}
    ${!cs.some(x => x.vivant) && marqueHtml(m) ? `<p class="f-ligne">${marqueHtml(m)}</p>` : ''}
    ${m.note ? `<p class="notes-perso">${esc(m.note)}</p>` : ''}${srcHtml(m.acte)}
    ${u.divorce ? `<section class="f-notes"><h3>${trad('Divorce')}</h3>${u.divorce.date || u.divorce.lieu ? `<p class="f-ligne">${[date(u.divorce), esc(LIEU(u.divorce.lieu))].filter(Boolean).join(', ')}</p>` : ''}${u.divorce.note ? `<p class="notes-perso">${esc(u.divorce.note)}</p>` : ''}${srcHtml(u.divorce.acte)}</section>` : ''}
    ${u.separation?.note ? `<section class="f-notes"><h3>${trad('Séparation')}</h3><p class="notes-perso">${esc(u.separation.note)}</p></section>` : ''}
    ${u.note ? `<section class="f-notes"><h3>${trad('Note')}</h3><p class="notes-perso">${esc(u.note)}</p></section>` : ''}`.trim();
  const pEnfants = enf.length ? `<ol class="faits">${enf.map(x => `<li class="fait"><span class="f-an">${anOuTiret(x)}</span><div><p class="f-t"><a href="#" data-id="${x.id}">${esc(nom(x))}</a></p>${vieOuVivant(x) ? `<span class="f-d">${vieOuVivant(x)}</span>` : ''}</div></li>`).join('')}</ol>` : '';
  const srcs = viv ? [] : [[trad('Mariage'), m.acte], [trad('Divorce'), u.divorce?.acte]].filter(([, a]) => a?.source || a?.url);
  const pSources = srcs.length ? `<ul class="src-liste">${srcs.map(([k, a]) => `<li><b>${k}</b>${srcHtml(a).replace(/(<span class="fait-src">)[^<:]*:\s/, '$1')}</li>`).join('')}</ul>` : '';
  const nb = { maries: cs.length, acte: pActe ? 1 : 0, enfants: enf.length, sources: srcs.length };
  const og = onglets('mariage', { maries: marie ? trad('Mariés') : trad('Couple'), acte: trad('Acte'), enfants: trad('Enfants'), sources: trad('Sources') }, nb);
  const ds = viv ? [] : [['', m.note], [trad('Divorce'), u.divorce?.note], ['', u.note]].map(([quoi, t]) => ({ ...lireNote(t), quoi })).filter(d => d.niveau);
  const c = cs[0] ? couleur(fam(cs[0])) : '#5b6570';
  const tete = `<div class="ident-fiche" style="--k:${c}">${rel}
    <div class="f-ample"><div class="f-nom"><h2>${noms}</h2></div>${reperes}</div>
    <div class="f-serre" aria-hidden="true"><b>${cs.map(x => esc(x.prenom || nom(x))).join(ET)}</b>${viv ? '' : md(anQ(m))}</div>
    ${og.tabs}</div>`;
  ouvrirVolet(`${doutesHtml(ds)}${og.pan('maries', galerieUnion(u) + kinHtml + cs.map(marieHtml).join(''))}${og.pan('acte', pActe)}${og.pan('enfants', pEnfants)}${og.pan('sources', pSources)}`,
    { tete, pied: () => vuesAutres(dis, ecrireHtml('u', uid, trad('{0} de {1}', quoi, cs.map(nom).join(ET)), trad('{0} de {1}', marie ? trad('le mariage') : trad('l\'union'), cs.map(x => PARENTE.prenom(x.id)).join(ET)))), sorte: 'mariage' });
  brancherPhotosUnion();
  voletId = null; unionId = uid; selActu = { t: 'u', id: uid }; if (modeVue === 'couples') selectionUC(uid); noter();
  volet.querySelectorAll('a[data-id]').forEach(a => a.onclick = (e) => { e.preventDefault(); ouvrirPersonne(a.dataset.id); });
  d3.selectAll('#plan .gare .pt').attr('fill', d => d.id === PIVOT ? '#18212b' : u.conjoints.includes(d.id) ? d.c : '#fff');
  { const ga = u.conjoints.map(x => S.get(x)).filter(Boolean); if (ga.length && modeVue === 'plan') viserCouple(ga); }
  rendreCarte();
}
function rendreCarte() {
  if (!modeCarte || !carte || LI.actif) return;
  majOriginesCarte();   // d'abord la frise : sa hauteur fixe celle de la carte, donc le cadrage
  if (unionId) carteUnion(unionId);
  else if (voletId) carteParcours(voletId);
  else if (focusFam) carteReseau(focusSet);
  else if (portee === 'ancetres') carteReseau(ascendants(ancre, parentsDe), true);
  else carteReseau(null);
}
// --- Barre des origines du volet « Famille » : où sont nés les ancêtres (pays, puis régions) ; un clic cadre la carte sur eux ---
const ORIG = {};
function origines(ids, ou) {
  const nes = [...new Set(ids)].filter(id => anc.has(id) && lieuNaiss(id) && D.lieux[lieuNaiss(id)].pays).map(id => ({ id, l: lieuNaiss(id) }));
  ORIG[ou] = nes;
  if (!nes.length) return '';
  const pays = d3.groups(nes, x => paysDe(x.l)).sort((a, b) => b[1].length - a[1].length);
  const pc = n => Math.round(100 * n / nes.length);
  const regions = d3.groups(nes, x => paysDe(x.l) + '|' + (D.lieux[x.l].region || '')).sort((a, b) => b[1].length - a[1].length);
  return `<div class="origines" data-ou="${ou}"><h3>${trad('Origines')} <small>${tradN(nes.length, '{0} ancêtre au lieu de naissance connu', '{0} ancêtres au lieu de naissance connu', nes.length)}</small></h3>
    <div class="barre-o" role="list">${pays.map(([c, xs]) => `<button type="button" role="listitem" data-o="${c}|" style="flex:${xs.length};--c:${PAYS[c]?.c || '#8a939b'}" title="${paysNom(c)}${trad(' : ')}${xs.length} (${pc(xs.length)} %)" aria-label="${paysNom(c)}, ${pc(xs.length)} %"></button>`).join('')}</div>
    <div class="legende-o">${pays.map(([c, xs]) => `<button type="button" data-o="${c}|">${pastille(c)}${paysNom(c)} <span class="date">${pc(xs.length)}\u00a0%</span></button>`).join('')}</div>
    <div class="regions-o">${regions.map(([k, xs]) => { const [c, r] = k.split('|'); return `<button type="button" class="puce" data-o="${k}">${c !== CHEZ ? pastille(c) : ''}${r || paysNom(c)} <span class="date">${xs.length}</span></button>`; }).join('')}</div></div>`;
}
// --- Frise au pied de la carte : d'où viennent les ancêtres de la personne choisie (portee « ancetres »), ou toute la famille.
// Ordinateur : les pays au-dessus, leurs régions dans la barre. Téléphone : tout dans la barre ; toucher un pays l'agrandit à toute la largeur.
let portee = 'ancetres', paysOuvert = null;   // paysOuvert : codes du pays agrandi
const neesConnues = ids => [...new Set(ids)].map(id => ({ id, l: lieuNaiss(id) })).filter(x => x.l && D.lieux[x.l].pays);
// Noms trop longs pour leur case
const BREF = { 'Bouches-du-Rhône': 'B.-du-Rhône', 'Alpes-Maritimes': 'Alpes-Mar.', 'Alpes-de-Haute-Provence': 'Alpes-Hte-Pr.' }, bref = x => BREF[x] || x;
const nesFamille = neesConnues(D.personnes.map(p => p.id));
// Cadrage de toute la famille : les régions qui comptent ; une naissance isolée au bout du monde ne rétrécit pas la carte
function berceauxFamille() {
  const grandes = new Set(repartir(nesFamille, D.lieux).filter(p => p.codes.length === 1).flatMap(p => p.regions.filter(r => !r.autres).map(r => r.cles[0].join('|'))));
  return nesFamille.filter(x => grandes.has(`${paysDe(x.l)}|${D.lieux[x.l].region || ''}`)).map(x => LL(x.l));
}
const FAMILLES = () => { const xs = (D.meta.titre || '').split(/,\s*/).filter(Boolean); return xs.length > 1 ? xs.slice(0, -1).join(', ') + ET + xs[xs.length - 1] : xs[0] || ''; };
// Les mots de la frise : on tutoie la personne choisie ; en simple visite, les familles de l'arbre
function motsFrise() {
  const pr = PARENTE.prenom(ancre), a = portee === 'ancetres';
  if (tutoie) return { anc: trad('Tes ancêtres'), fam: trad('Ta famille'), q: a ? trad('D\'où viennent tes ancêtres, {0} ?', pr) : trad('D\'où vient ta famille, {0} ?', pr) };
  if (moi?.id && P.has(moi.id)) return { anc: trad('Ses ancêtres'), fam: trad('Sa famille'), q: a ? trad('D\'où viennent les ancêtres {0} ?', deNom(pr)) : trad('D\'où vient la famille {0} ?', deNom(pr)) };
  return { anc: trad('Les ancêtres'), fam: trad('La famille'), q: a ? trad('D\'où viennent les ancêtres des familles {0} ?', FAMILLES()) : trad('D\'où viennent les familles {0} ?', FAMILLES()) };
}
function friseCarte() {
  const tel = innerWidth <= 760, branche = !!focusSet;   // une famille ouverte : ses seuls ancêtres, sans choix
  const asc = branche ? neesConnues([...focusSet].filter(id => anc.has(id))) : neesConnues(ascendants(ancre, parentsDe));
  // Personne sans ancêtre situé (un conjoint, par exemple) : il ne reste que la famille
  const sansAsc = !branche && !asc.some(x => x.id !== ancre);
  if (sansAsc) portee = 'famille';
  const nes = branche || portee === 'ancetres' ? asc : nesFamille;
  ORIG.carte = nes;
  if (!nes.length) return '';
  const pays = repartir(nes, D.lieux), qui = nes === nesFamille ? n => tradN(n, '{0} personne', '{0} personnes', n) : n => tradN(n, '{0} ancêtre', '{0} ancêtres', n);
  const pc = n => { const x = Math.round(100 * n / nes.length); return `${x || '&lt;\u202f1'}\u202f%`; }, nomP = p => p.codes.length > 1 ? trad('Autres pays') : paysNom(p.codes[0]);
  const drap = p => pastille(p.codes.length > 1 ? '--' : p.codes[0]).replace(/ title="[^"]*"/, ''), fond = p => (p.codes.length === 1 && PAYS[p.codes[0]]?.c) || '#6b747c';
  const nomR = ([c, r]) => r || paysNom(c), titreR = (p, r) => r.autres ? trad('{0} autres#régions', r.autres) : p.codes.length > 1 ? paysNom(r.cles[0][0]) : nomR(r.cles[0]);
  const nParCle = d3.rollup(nes, v => v.length, x => `${paysDe(x.l)}|${D.lieux[x.l].region || ''}`);
  // Ce que réunit « 12 autres » se lit dans l'infobulle
  const bulleR = (p, r) => r.autres ? r.cles.map(k => `${nomR(k)} ${nParCle.get(k.join('|'))}`).join(', ') : qui(r.n);
  const cles = ks => esc(JSON.stringify(ks)), clesP = p => cles(p.regions.flatMap(r => r.cles));
  const ouvert = tel && !branche && pays.find(p => p.codes.join() === paysOuvert);
  if (!ouvert) paysOuvert = null;
  let tete = '';
  if (!branche) {
    const m = motsFrise(), nb = nes === nesFamille ? D.personnes.length : ascendants(ancre, parentsDe).size;
    const b = (k, t, n) => `<button type="button" data-portee="${k}" aria-pressed="${portee === k}"${k === 'ancetres' && sansAsc ? ' disabled' : ''}>${t} <span class="date">${n}</span></button>`;
    tete = `<div class="frise-tete"><div class="o-choix" role="group" aria-label="${trad('Origines')}">${b('ancetres', m.anc, sansAsc ? 0 : asc.length)}${b('famille', m.fam, nesFamille.length)}</div>
      ${ouvert ? `<div class="o-q"><button type="button" class="o-retour" data-retour>‹ ${trad('Tous les pays')}</button> <span>${nomP(ouvert)}<i>${trad(' : ')}${qui(ouvert.n)}</i></span></div>`
        : `<h2 class="o-q">${esc(m.q)}</h2><span class="o-detail">${tradN(nes.length, '{0} lieu de naissance connu sur {1}', '{0} lieux de naissance connus sur {1}', nes.length, nb)}</span>`}</div>`;
  }
  if (tel) {
    const cases = ouvert ? detailler(ouvert).map(r => `<button type="button" class="c-region" data-o="${cles(r.cles)}" style="flex-grow:${r.n};--c:${fond(ouvert)}" aria-label="${esc(titreR(ouvert, r))}, ${qui(r.n)}"><span class="c-h" data-nom="${esc(titreR(ouvert, r))}"></span><span class="c-b">${r.n}</span></button>`)
      : pays.map(p => `<button type="button" data-o="${clesP(p)}"${branche ? '' : ` data-ouvrir="${p.codes.join()}"`} data-regions="${cles(p.regions.filter(r => !r.autres).map(r => [titreR(p, r), r.n]))}" style="flex-grow:${p.n};--c:${fond(p)}" aria-label="${nomP(p)}, ${pc(p.n)}"><span class="c-h">${drap(p)}<b>${p.codes.length > 1 ? trad('Autres') : nomP(p)}</b> <span class="c-pc">${pc(p.n)}</span></span><span class="c-b" data-pc="${pc(p.n)}"></span></button>`);
    return `<div class="origines frise frise-tel" data-ou="carte">${tete}<div class="frise-cases">${cases.join('')}</div></div>`;
  }
  const etiq = pays.map(p => `<button type="button" data-o="${clesP(p)}" data-bulle="${esc(p.codes.length > 1 ? p.regions.map(r => `${titreR(p, r)} ${r.n}`).join(', ') : trad('{0} sur {1} au lieu de naissance connu', qui(p.n), nes.length))}">${drap(p)}${nomP(p)} <span class="date">${pc(p.n)}</span></button>`).join('');
  // Les petits pays réunis : une seule case, détaillée dans son infobulle
  const parts = p => p.codes.length > 1 ? `<button type="button" data-o="${clesP(p)}" data-bulle="${esc(p.regions.map(r => `${titreR(p, r)} ${r.n}`).join(', '))}" aria-label="${nomP(p)}, ${qui(p.n)}"><span class="date">${p.n}</span></button>` : p.regions.map(r => `<button type="button" data-o="${cles(r.cles)}" style="flex-grow:${r.n}" data-bulle="${esc(bulleR(p, r))}" data-nom="${esc(titreR(p, r))}"${r.autres ? ' data-liste' : ''} aria-label="${esc(titreR(p, r))}, ${qui(r.n)}"><span class="r-nom">${esc(titreR(p, r))}</span><span class="r-bref">${esc(bref(titreR(p, r)))}</span> <span class="date">${r.n}</span></button>`).join('');
  return `<div class="origines frise" data-ou="carte">${tete}<div class="frise-pays">${etiq}</div>
    <div class="frise-barre">${pays.map(p => `<div style="flex-grow:${p.n};--c:${fond(p)}">${parts(p)}</div>`).join('')}</div></div>`;
}
const deborde = e => e.scrollWidth > e.clientWidth;
// Onglets et question sur une seule ligne autant que possible : textes de plus en plus serrés, puis la question passe dessous
function ajusterTete() {
  const t = panneauO.querySelector('.frise-tete'); if (!t) return;
  for (const c of innerWidth <= 760 ? ['ligne', 'ligne serre', paysOuvert ? 'ligne serre sans-nombre' : 'ligne serre fin', 'deux'] : ['', 'sans-detail', 'sans-detail deux']) { t.className = `frise-tete ${c}`; if (!deborde(t)) break; }
}
// Téléphone : chaque case dit tout ce qui y tient ; drapeau, pays et pourcentage, puis ses premières régions
function ajusterCases() {
  for (const b of panneauO.querySelectorAll('.frise-cases button')) {
    const h = b.querySelector('.c-h'), bas = b.querySelector('.c-b');
    if (b.classList.contains('c-region')) { h.textContent = h.dataset.nom; if (deborde(h)) h.textContent = bref(h.dataset.nom); continue; }
    for (const c of ['', 'sans-drapeau', 'court', 'mini']) { b.className = c; if (!deborde(h)) break; }
    if (b.className === 'court' || b.className === 'mini') { bas.textContent = bas.dataset.pc; continue; }
    const rs = JSON.parse(b.dataset.regions); bas.textContent = '';
    const essais = []; for (let k = Math.min(3, rs.length); k; k--) essais.push(rs.slice(0, k).map(r => r.join(' ')).join(', ')); if (rs.length) essais.push(`${bref(rs[0][0])} ${rs[0][1]}`, bref(rs[0][0]), '');
    for (const x of essais) { bas.textContent = x; if (!deborde(bas)) break; }
  }
}
// Noms des pays au-dessus de leur part, sans se toucher ; noms des régions seulement où ils tiennent en entier
function ajusterFrise() {
  ajusterTete(); ajusterCases();
  const barre = panneauO.querySelector('.frise-barre'); if (!barre || !barre.offsetWidth) return;
  for (const b of barre.querySelectorAll('button')) { b.className = '';
    for (const c of ['court', 'bref', 'nombre', 'muet']) if (b.scrollWidth > b.clientWidth) b.className = c; }
  const noms = [...panneauO.querySelectorAll('.frise-pays button')], g = [...barre.children].map(x => x.offsetLeft - barre.offsetLeft);
  let fin = -16; noms.forEach((b, i) => { g[i] = Math.max(g[i], fin + 16); fin = g[i] + b.offsetWidth; });
  let max = barre.offsetWidth; for (let i = noms.length - 1; i >= 0; i--) { g[i] = Math.min(g[i], max - noms[i].offsetWidth); max = g[i] - 16; noms[i].style.left = g[i] + 'px'; }
}
// La carte s'arrête au-dessus de la frise : rien n'est recouvert, quel que soit le zoom
let hautFrise = 0;
function majFrise() {
  ajusterFrise();
  const h = panneauO.offsetHeight; if (h === hautFrise) return;
  hautFrise = h; document.body.style.setProperty('--frise', h + 'px'); if (carte) carte.invalidateSize({ pan: false });
}
// Infobulle de la frise : celle des épingles (style Leaflet), immédiate, au-dessus de la zone survolée ou atteinte au clavier.
// Une région dont le nom et le nombre sont déjà lisibles dans sa case n'en a pas besoin.
const bulleF = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'leaflet-tooltip leaflet-tooltip-top bulle-frise', hidden: true }));
bulleF.setAttribute('aria-hidden', 'true');
const cacherBulle = () => { bulleF.hidden = true; };
function montrerBulle(b) {
  if (!b?.dataset.bulle || (b.dataset.nom && !b.className && !('liste' in b.dataset))) return cacherBulle();
  bulleF.innerHTML = `${b.dataset.nom ? `<b>${esc(b.dataset.nom)}</b><br>` : ''}${esc(b.dataset.bulle)}`; bulleF.hidden = false;
  const r = b.getBoundingClientRect(), w = bulleF.offsetWidth, x = r.left + r.width / 2, g = Math.max(6, Math.min(innerWidth - w - 6, x - w / 2));
  bulleF.style.left = g + 'px'; bulleF.style.top = r.top - bulleF.offsetHeight - 2 + 'px'; bulleF.style.setProperty('--pointe', x - g + 'px');
}
function brancherOrigines(racineEl) {
  racineEl.querySelectorAll('.origines [data-o]').forEach(b => b.onclick = ev => { ev.stopPropagation();
    const ou = b.closest('.origines').dataset.ou, [c, r] = b.dataset.o.split('|');
    const pts = (ORIG[ou] || []).filter(x => paysDe(x.l) === c && (!r || D.lieux[x.l].region === r)).map(x => LL(x.l));
    if (!pts.length) return;
    const aller = () => carte.flyToBounds(pts, { ...marge(), duration: 0.8, maxZoom: 10 });
    if (!modeCarte) { basculer('carte'); setTimeout(aller, 450); } else aller();
  });
}
const panneauO = document.getElementById('origines');
function majOriginesCarte() {
  if (LI.actif) return;
  const html = !unionId && !voletId ? friseCarte() : '';
  cacherBulle(); panneauO.innerHTML = html; panneauO.hidden = !html; majFrise();
}
// Clics dans la frise : changer de répartition, agrandir un pays (téléphone), et cadrer la carte sur la part touchée
panneauO.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const garderFocus = sel => { const x = panneauO.querySelector(sel); if (x) x.focus({ preventScroll: true }); };
  if (b.dataset.portee) { if (b.dataset.portee === portee) return; portee = b.dataset.portee; paysOuvert = null; rendreCarte(); return garderFocus(`[data-portee="${portee}"]`); }
  if ('retour' in b.dataset) { paysOuvert = null; rendreCarte(); return garderFocus('.frise-cases button'); }
  if (!b.dataset.o) return;
  const cles = new Set(JSON.parse(b.dataset.o).map(k => k.join('|')));
  const pts = (ORIG.carte || []).filter(x => cles.has(`${paysDe(x.l)}|${D.lieux[x.l].region || ''}`)).map(x => LL(x.l));
  if (b.dataset.ouvrir) { paysOuvert = b.dataset.ouvrir; majOriginesCarte(); garderFocus('[data-retour]'); }
  if (pts.length) carte.flyToBounds(pts, { ...marge(), duration: 0.8, maxZoom: 10 });
});
if (document.fonts) document.fonts.ready.then(() => majFrise());   // largeurs mesurées avec la vraie police
new ResizeObserver(majFrise).observe(panneauO);
panneauO.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') montrerBulle(e.target.closest('button')); });
panneauO.addEventListener('pointerleave', cacherBulle);
panneauO.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) montrerBulle(e.target); });
panneauO.addEventListener('focusout', cacherBulle);
// Passage téléphone / ordinateur (rotation, fenêtre redimensionnée) : la frise change de forme
matchMedia('(max-width:760px)').addEventListener('change', () => { if (modeCarte && carte) majOriginesCarte(); });
// Volet « Lieu » : en-tête fixe (lieu, personnes, période), onglets Personnes · Chronologie, carte en pied
function ouvrirLieu(l) {
  const evs = lieuxEv.get(l) || [], lieu = D.lieux[l];
  const groupes = d3.groups(evs, e => fam(e.p)).sort((a, b) => b[1].length - a[1].length);
  const nbP = new Set(evs.map(e => e.p.id)).size, ans = evs.map(e => e.annee).filter(Number.isFinite);
  const a0 = d3.min(ans), a1 = d3.max(ans);
  const region = [lieu.region, paysNom(lieu.pays)].filter(Boolean).join(', ');
  const rel = `<div class="f-rel"><svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/></svg><span>${trad('Lieu')}${region ? '<span class="f-sep">·</span>' : ''}${lieu.pays ? pastille(lieu.pays) : ''}${esc(region)}</span></div>`;
  const reperes = `<div class="f-reperes"><div class="f-rep2">${repere1(trad('Personnes'), md(nbP), tradN(groupes.length, '{0} famille', '{0} familles', groupes.length))}${repere1(trad('Période'), a0 ? md(a0 === a1 ? a0 : `${a0}–${a1}`) : '', tradN(evs.length, '{0} événement', '{0} événements', evs.length))}</div>${lieu.detail && lieu.detail !== lieu.region ? `<div class="f-metiers"><small>${trad('Précision')}</small><p>${esc(lieu.detail)}</p></div>` : ''}</div>`;
  // Personnes, par famille (la plus nombreuse d'abord), chacune avec ce qui s'est passé ici
  const pPers = groupes.map(([fa, list]) => `<section><h3 style="color:${couleur(fa)}">${esc(cap(fa))}</h3><ul class="lieu-liste">${d3.groups(list, e => e.p.id).sort((a, b) => (d3.min(a[1], e => e.annee) ?? 0) - (d3.min(b[1], e => e.annee) ?? 0)).map(([pid, es]) => `<li><button data-id="${pid}">${glyphe(es[0].p.sexe, couleur(fa), 12)}<b>${esc(nom(es[0].p))}</b><span>${es.sort((a, b) => (a.annee ?? 0) - (b.annee ?? 0)).map(e => `${(TYPES[e.type] || e.type).toLowerCase()}${e.annee ? ' ' + md(e.annee) : ''}`).join(', ')}</span></button></li>`).join('')}</ul></section>`).join('');
  // Chronologie : tous les événements du lieu dans l'ordre du temps
  const tri = [...evs].sort((a, b) => (a.annee ?? 1e5) - (b.annee ?? 1e5));
  const pChrono = tri.length ? `<ol class="faits">${tri.map(e => `<li class="fait"><span class="f-an">${e.annee ? md(e.annee) : '—'}</span><div><p class="f-t"><b>${TYPES[e.type] || e.type}</b><span class="f-sep">·</span><a href="#" data-id="${e.p.id}">${esc(nom(e.p))}</a>${e.avec && P.get(e.avec) ? ` ${trad('et')} <a href="#" data-id="${e.avec}">${esc(nom(P.get(e.avec)))}</a>` : ''}</p>${(e.date || '').length > 5 ? `<span class="f-d">${date(e)}</span>` : ''}</div></li>`).join('')}</ol>` : '';
  const nb = { personnes: nbP, chrono: evs.length };
  const og = onglets('lieu', { personnes: trad('Personnes'), chrono: trad('Chronologie') }, nb);
  const tete = `<div class="ident-fiche" style="--k:#18212b">${rel}
    <div class="f-ample"><div class="f-nom"><h2>${esc(lieu.nom)}</h2></div>${reperes}</div>
    <div class="f-serre" aria-hidden="true"><b>${esc(lieu.nom)}</b>${a0 ? md(a0 === a1 ? a0 : `${a0}–${a1}`) : ''}</div>
    ${og.tabs}</div>`;
  const pied = () => `<nav class="vues2" aria-label="${trad('Voir ce lieu sur la carte')}"><span>${trad('Voir sur')}</span><button type="button" data-voir-lieu="${l}">${icoVue('carte')}${modeCarte ? trad('Recentrer la carte sur {0}', esc(lieu.nom)) : trad('Carte')}</button>${ecrireHtml('l', l, lieu.nom)}</nav>`;
  ouvrirVolet(`${og.pan('personnes', pPers)}${og.pan('chrono', pChrono)}`, { tete, pied: geo(l) ? pied : null, sorte: 'lieu' });
  volet.querySelectorAll('a[data-id]').forEach(a => a.onclick = (e) => { e.preventDefault(); ouvrirPersonne(a.dataset.id); });
  voletId = null; selActu = { t: 'l', id: l }; noter();
}
let modeVue = 'plan', couplesFocus = null;
const NOMS_VUES = { plan: trad('Plan'), couples: trad('Couples'), carte: trad('Carte') };
function majVues() {
  // Fiches à en-tête : leurs boutons dépendent de la vue qu'on vient d'ouvrir
  if (piedFiche && volet.classList.contains('fiche')) { const h = piedFiche(); volet.querySelectorAll('.pied').forEach(el => el.innerHTML = h); brancherVues(); }
}
// Frère ou sœur d'un ancêtre, absent du plan tant que sa fratrie est repliée : l'ancêtre qui la porte
const hotePlan = id => S.has(id) ? null : st.find(s => (fratrieDe.get(s.id) || []).includes(id))?.id || null;
// Gare du plan la plus proche d'une personne : elle-même, sinon (en remontant) un parent, puis un conjoint.
// Un frère ou une sœur d'une gare compte (sa fratrie est alors dépliée). → { gare, hote? } ou null
function gareProche(id) {
  const vus = new Set(), file = [id];
  while (file.length) { const x = file.shift(); if (vus.has(x)) continue; vus.add(x);
    if (S.has(x)) return { gare: x };
    const h = hotePlan(x); if (h) return { gare: x, hote: h };
    file.push(...(parentsDe.get(x) || []));
    for (const u of D.unions) if (u.conjoints.includes(x)) file.push(...u.conjoints.filter(c => c !== x && P.has(c)));
  }
  return null;
}
// Repère « Vous êtes ici » : sur la gare de la personne choisie à l'accueil, ou sur la plus proche (« par ta mère Colette »).
// Rien pour une simple visite : la racine a déjà sa gare pleine.
function placerRepere() {
  repere = null;
  if (moi?.id && P.has(moi.id)) {
    const g = gareProche(ancre);
    if (g) {
      if (g.hote && !deplies.has(g.hote)) { deplies.add(g.hote); calculerFratries(); }
      const exact = g.gare === ancre, r = exact ? null : PARENTE.lien(ancre, g.gare, { tu: tutoie });
      const via = r ? min1(r.phrase) : '', pn = PARENTE.prenom(g.gare);
      const qui = tutoie ? trad('Vous') : PARENTE.prenom(ancre);
      // Sur le plan, une ligne courte ; le lien complet (« par ta mère Colette ») se lit au survol
      repere = { gare: g.gare, texte: !exact ? `${qui}${trad(', par {0}', pn)}` : tutoie ? trad('Vous êtes ici') : qui,
        detail: (tutoie ? trad('Vous êtes ici') : trad('Repère : {0}', qui)) + (exact ? '' : ` ${trad('(par {0}{1})', via, via.includes(pn) ? '' : ' ' + pn)}`) };
    }
  }
  etiquettes(d3.zoomTransform(svg.node()));
}
// Gares à montrer au départ : la personne choisie (ou la racine) et ses ancêtres sur le plan
function garesDepart() {
  const g = repere ? repere.gare : racine, s0 = S.get(g) || FR.get(g); if (!s0) return st;
  const out = [s0], vus = new Set();
  (function monter(xs) { for (const x of xs) if (!vus.has(x)) { vus.add(x); const s = S.get(x); if (s) out.push(s); monter(parentsDe.get(x) || []); } })(parentsDe.get(S.has(g) ? g : (FR.get(g)?.de || g)) || []);
  if (FR.has(g)) out.push(S.get(FR.get(g).de));
  return out.length > 1 ? out : st;
}
// Un clic dans la barre : changer de vue, ou recentrer la vue en cours sur la sélection
function voir(v) { if (v === modeVue) appliquerSelection(v); else basculer(v); }
// La sélection (personne ou mariage) suit d'une vue à l'autre
function appliquerSelection(v, avant) {
  const u = unionId && UNIONS.get(unionId);
  if (v === 'couples') {
    const cible = voletId || (u && ([...u.conjoints, ...(u.enfants || [])].includes(couplesFocus) ? couplesFocus : u.conjoints.find(x => P.has(x)))) || couplesFocus || ancre;
    rendreCouples(cible);
  } else if (v === 'plan') {
    if (voletId) {
      const h = hotePlan(voletId); if (h && !deplies.has(h)) { deplies.add(h); calculerFratries(); }
      ouvrirPersonne(voletId);
    } else if (u) { const ga = u.conjoints.map(x => S.get(x)).filter(Boolean); if (ga.length) viserCouple(ga); }
    else if (avant === 'couples' && couplesFocus && couplesFocus !== ancre && couplesFocus !== racine) ouvrirPersonne(couplesFocus);
    etiquettes(d3.zoomTransform(svg.node()));
  } else if (v === 'carte') {
    if (!voletId && !u && avant === 'couples' && couplesFocus && couplesFocus !== ancre && couplesFocus !== racine) ouvrirPersonne(couplesFocus, false);
    initCarte(); setTimeout(() => { carte.invalidateSize(); rendreCarte(); }, 0);
  }
  majVues();
}
function basculer(v) {
  if (LI.actif && v !== 'carte') fermerVolet();
  const avant = modeVue; modeVue = v;
  if (v !== 'plan' && cibleZoom) { const c = cibleZoom; svg.interrupt(); svg.call(zoom.transform, c); }
  modeCarte = v === 'carte';
  document.body.classList.toggle('mode-carte', modeCarte);
  document.body.classList.toggle('mode-couples', v === 'couples');
  titreArbre.classList.remove('vu'); // la vue qui s'ouvre le replace
  document.querySelectorAll('#vue button').forEach(b => { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-selected', b.dataset.v === v); });
  appliquerSelection(v, avant);
  noter();
}
document.querySelectorAll('#vue button').forEach(b => b.onclick = () => basculer(b.dataset.v));


// --- Remonter une lignée (vue Carte) : choisir un ancêtre, puis suivre les moments clés de chaque vie ---
// Comme C pour Couples, LI désigne ici ce qui touche au parcours ; LI (l'état) est déclaré avec la carte.
// Deux temps : LI.etat 'choix' (la liste, dans la fiche) puis 'lecture' (petite fiche de commandes, carte au plus grand).
const cLI = L.layerGroup(), calmeLI = () => matchMedia('(prefers-reduced-motion: reduce)').matches, telLI = () => innerWidth <= 760;
const attendre = ms => new Promise(r => setTimeout(r, ms));
const tracesLI = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="19" r="2.6"/><path d="M8.6 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h8"/><path d="m14.5 2 3 3-3 3"/></svg>';
const PI = { prec: '<path d="M15 5l-7 7 7 7"/>', suiv: '<path d="M9 5l7 7-7 7"/>', jouer: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="3.4"/>', sens: '<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>', liste: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>' };
const pic = k => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PI[k]}</svg>`;
const moiLI = () => tutoie ? trad('toi#lignée') : PARENTE.prenom(ancre), pre = p => p.prenom.split(' ')[0];
const LIGNEE = creerLignee({ parents: parentsDe, vivant: id => !!P.get(id).vivant, famille: id => fam(P.get(id)) });
const lieuMort = id => { const p = P.get(id); return masque(p) ? null : geo(p.deces?.lieu) ? p.deces.lieu : geo(p.inhumation?.lieu) ? p.inhumation.lieu : null; };
const datesLI = p => p.vivant ? naisTxt(p) : [naisTxt(p) || '?', decesTxt(p) || '?'].join(' – ');
// Moments clés d'une vie : naissance, mariages, naissance de l'enfant qui continue la lignée, décès. S'y ajoutent les faits
// datés qui changent de lieu (LIGNEE.moments les trie). Rien pour une personne masquée.
function faitsLI(id) {
  const p = P.get(id), out = []; if (masque(p)) return out;
  const enfant = P.get(LI.chemin[LI.chemin.indexOf(id) - 1]);
  const quand = e => { const y = lireDate(e)?.y; if (y == null) return null; const [, m, j] = String(e.date).match(/^\d{4}-(\d\d)(?:-(\d\d))?/) || []; return y + (m ? (m - 1) / 12 + (j || 15) / 372 : .5); };
  const an1 = e => (e?.date ? date(e) : ''), nNe = enfant && !masque(enfant) ? quand(enfant.naissance) ?? quand(enfant.bapteme) : null;
  const ajouter = (type, titre, e, t, plus = {}) => out.push({ type, titre, quand: an1(e), an: anQ(e), lieu: geo(e?.lieu) ? e.lieu : null, nomLieu: LIEU(e?.lieu), detail: e?.note || '', t, ...plus });
  // Le lieu connu est parfois celui du baptême ou de l'inhumation : on le dit
  const ne = p.naissance?.date || p.naissance?.lieu ? p.naissance : p.bapteme, ln = lieuNaiss(id), lm = lieuMort(id);
  if (ne || naisTxt(p)) ajouter(ne === p.bapteme && ne ? 'bapteme' : 'naissance', ne === p.bapteme && ne ? trad('Baptême') : trad('Naissance'), ne, -1, { cle: true, detail: '', quand: an1(ne) || naisTxt(p), an: naisTxt(p), ...(ln && ln !== ne?.lieu ? { lieu: ln, nomLieu: trad('baptême à {0}', LIEU(ln)) } : {}) });
  for (const u of D.unions) { if (!u.conjoints.includes(id) || !u.mariage) continue;
    const cj = u.conjoints.filter(x => x !== id).map(x => P.get(x)).filter(Boolean); if (cj.some(masque)) continue;
    ajouter('mariage', trad('Mariage'), u.mariage, quand(u.mariage) ?? (enfant && u.enfants?.includes(enfant.id) && nNe ? nNe - .01 : 0), { cle: true, detail: cj.length ? trad('avec {0}', cj.map(nom).join(ET)) : '' }); }
  if (enfant && !masque(enfant)) { const e = enfant.naissance?.date || enfant.naissance?.lieu ? enfant.naissance : enfant.bapteme, l = lieuNaiss(enfant.id);
    if (nNe || l) ajouter('enfant', trad('Naissance {0}', deNom(pre(enfant))), e, nNe ?? .5, { cle: true, lieu: l, nomLieu: LIEU(l), detail: `${accord(enfant, trad('son fils'), trad('sa fille'), trad('son enfant'))}${trad(', qui continue la lignée')}` }); }
  for (const e of p.evenements || []) if (quand(e) != null) ajouter(e.type || 'autre', ['residence', 'recensement', 'emigration'].includes(e.type) ? '' : TYPES[e.type] || trad('Événement'), e, quand(e));
  if (p.deces || p.inhumation) { const d = p.deces?.date || p.deces?.lieu ? p.deces : p.inhumation || p.deces, age = ageDeces(p, p.naissance);
    ajouter(d === p.deces ? 'deces' : 'inhumation', d === p.deces ? trad('Décès') : trad('Inhumation'), d, 1e5, { cle: true, detail: !age ? '' : /^\d/.test(age) ? trad('à {0}#âge', age) : age, ...(lm && lm !== d.lieu ? { lieu: lm, nomLieu: trad('inhumation à {0}', LIEU(lm)) } : {}) }); }
  return out.map((x, i) => ({ ...x, i })).sort((a, b) => a.t - b.t || (b.cle ? 1 : 0) - (a.cle ? 1 : 0) || a.i - b.i);
}
const momentsLI = ch => LIGNEE.moments(ch, faitsLI).map(m => { const p = P.get(m.id); return { ...m, p, c: couleur(fam(p)), titre: m.titre || (m.demenage ? trad('Déménagement') : m.type ? trad('Domicile') : '') }; });
const generation = n => LI.sens > 0 ? LI.ch.length - 1 - n : n;
const lienG = (id, g) => !g ? (tutoie ? trad('Toi') : trad('La personne d\'arrivée')) : g > 3 ? trad('Ancêtre à {0} générations', g) : PARENTE.lien(ancre, id, { tu: tutoie })?.phrase || '';
const sensHtml = () => `<div class="li-sens" role="group" aria-label="${trad('Sens du parcours')}"><button type="button" data-sens="1" aria-pressed="${LI.sens > 0}">${trad('De l\'ancêtre à {0}', esc(moiLI()))}</button><button type="button" data-sens="-1" aria-pressed="${LI.sens < 0}">${trad('De {0} à l\'ancêtre', esc(moiLI()))}</button></div>`;
const miniLI = ch => `<ol class="li-mini">${ch.map((id, n) => { const p = P.get(id); return `<li class="${p.sexe === 'F' ? 'f' : ''}" style="--c:${couleur(fam(p))}"><button type="button" data-pas="${n}" aria-label="${esc(nom(p))}" title="${esc(nom(p))}"><i></i></button></li>`; }).join('')}</ol>`;

// --- Carte ---
const icoLI = (type, t) => ico(type === 'enfant' ? 'naissance' : type || 'autre', t);
function epingleLI(s, ici) {
  if (!ici) return epingle(s.p, s.type === 'enfant' ? 'naissance' : s.type);
  return L.divIcon({ className: '', html: `<div class="ep li-ici" style="--k:${s.c};border-radius:${s.p.sexe === 'F' ? '50%' : '10px'}">${icoLI(s.type, 17)}</div>`, iconSize: [34, 34], iconAnchor: [17, 17] });
}
function nomVillage(l, n) { L.marker(LL(l), { icon: L.divIcon({ className: '', html: `<div class="vil-nom" data-l="${l}" data-n="${n}">${esc(LIEU(l))}</div>`, iconSize: null, iconAnchor: [-25, 8] }), pane: 'noms', interactive: false }).addTo(cLI); }
const traitLI = (a, b, o) => L.polyline(arc(LL(a), LL(b)), { lineCap: 'round', interactive: false, ...o }).addTo(cLI);
// Un déménagement = trait plein de la couleur de la famille ; le passage à la personne suivante = pointillé neutre
const PASSAGE = { color: '#18212b', weight: 2.5, dashArray: '1 8', opacity: .65 };
const styleLI = m => m.passage ? PASSAGE : { color: m.c, weight: 5, opacity: .92 };
// Ce qui est vécu est en couleur, la suite en filigrane. jusqua : dernier moment vécu ; ou : le moment en cours, s'il faut le montrer
function dessinerLI(jusqua = LI.fin ? LI.pas.length - 1 : LI.i, montrer = !LI.fin) {
  cLI.clearLayers(); const noms = new Map(), pins = new Map(), traits = new Set();
  const poser = (m, vu) => { const k = [m.de, m.lieu, m.passage ? '' : m.c, vu].join('>'); if (!m.lieu || !m.de || m.de === m.lieu || traits.has(k)) return; traits.add(k);
    traitLI(m.de, m.lieu, vu ? styleLI(m) : m.passage ? { ...PASSAGE, opacity: .18 } : { color: m.c, weight: 3, opacity: .2 }); };
  LI.pas.forEach((m, i) => i > jusqua && poser(m, false)); LI.pas.forEach((m, i) => i <= jusqua && poser(m, true));
  LI.pas.forEach((m, i) => { if (!m.lieu || i > jusqua) return; pins.delete(m.lieu); pins.set(m.lieu, [m, i, montrer && i === jusqua]); noms.set(m.lieu, Math.max(noms.get(m.lieu) || 0, i === jusqua ? 90 : m.n === LI.pas[jusqua].n ? 60 : 30)); });
  for (const [l, [m, i, ici]] of pins) L.marker(LL(l), { icon: epingleLI(m, ici), title: nom(m.p), zIndexOffset: ici ? 2000 : i }).on('click', e => { L.DomEvent.stopPropagation(e); montrerPas(i); }).addTo(cLI);
  const m = LI.pas[jusqua];
  if (montrer && m?.lieu) L.tooltip({ permanent: true, direction: 'top', offset: [0, -17], className: 'li-bulle' }).setLatLng(LL(m.lieu)).setContent(`<b>${esc(nom(m.p))}</b><br>${esc(m.titre)}${m.quand ? ' ' + md(anLI(m)) : ''}`).addTo(cLI);
  for (const [l, n] of noms) nomVillage(l, n);
  majNomsBientot();
}
const anLI = m => m.an || '';
async function cadrerLI(ls, { duree = .9, force = false } = {}) {
  ls = [...new Set(ls.filter(Boolean))]; if (!ls.length) return; const b = L.latLngBounds(ls.map(LL)), c = carte.getContainer().getBoundingClientRect(), mx = ls.length < 2 ? 9 : 10.5;
  const ouvert = volet.classList.contains('ouvert'), haut = [telLI() ? 96 : 130, 95], bas = ouvert ? c.bottom - volet.offsetTop : 0;
  const choix = telLI() ? [[84, bas + 34]] : ouvert ? [[volet.offsetWidth + 110, 50], ...(volet.classList.contains('suivi') && !volet.classList.contains('etendu') ? [[70, volet.offsetHeight + 60]] : [])] : [[60, 50]];
  const vues = choix.map(d => { const z = Math.min(mx, carte.getBoundsZoom(b, false, L.point(haut[0] + d[0], haut[1] + d[1]))); return { d, z }; }).sort((x, y) => y.z - x.z), { d, z } = vues[0];
  const dedans = ls.every(l => { const p = carte.latLngToContainerPoint(LL(l)); return p.x > haut[0] - 10 && p.y > haut[1] - 10 && p.x < c.width - d[0] + 10 && p.y < c.height - d[1] + 10; });
  if (!force && dedans && carte.getZoom() > z - 1.3) return;
  const anime = !calmeLI(); carte.flyToBounds(b, { paddingTopLeft: haut, paddingBottomRight: d, maxZoom: mx, duration: duree, animate: anime }); if (anime) await attendre(duree * 1000 + 80);
}
async function avancerTrait(a, b, style, t) {
  const pts = arc(LL(a), LL(b)), ligne = L.polyline([pts[0]], { lineCap: 'round', interactive: false, ...style }).addTo(cLI), tete = L.circleMarker(pts[0], { radius: 7, color: '#fff', weight: 3, fillColor: '#18212b', fillOpacity: 1, interactive: false }).addTo(cLI);
  const duree = Math.min(1600, 550 + carte.distance(LL(a), LL(b)) / 400), t0 = performance.now();
  for (;;) { const u = Math.min(1, (performance.now() - t0) / duree), x = d3.easeCubicInOut(u) * (pts.length - 1), j = Math.floor(x), f = x - j, q = pts[j + 1] ? [0, 1].map(k => pts[j][k] + (pts[j + 1][k] - pts[j][k]) * f) : pts.at(-1);
    ligne.setLatLngs([...pts.slice(0, j + 1), q]); tete.setLatLng(q); if (u === 1) return true; await attendre(16); if (t !== LI.tour) return false; }
}
// Un moment : suivre le trait jusqu'à son lieu s'il change, puis laisser le temps de lire
async function vivre(i, t) {
  const m = LI.pas[i], ok = () => t === LI.tour; LI.i = i; LI.fin = false; majLecteur();
  const lire = 1200 + (m.detail ? Math.min(1500, 300 + 18 * m.detail.length) : 0) + (m.k ? 0 : 500);
  if (m.lieu && m.de && m.de !== m.lieu && !calmeLI()) {
    dessinerLI(i - 1, false); await cadrerLI([m.de, m.lieu], { duree: .8 }); if (!ok()) return false;
    if (!await avancerTrait(m.de, m.lieu, styleLI(m), t)) return false;
    dessinerLI();
  } else { dessinerLI(); if (m.lieu) await cadrerLI([m.lieu], { duree: .8 }); }
  if (!ok()) return false;
  await attendre(m.type ? lire : 1100); return ok();
}
async function derouler(i) {
  const t = ++LI.tour; LI.joue = true;
  for (; i < LI.pas.length; i++) if (!await vivre(i, t)) return;
  LI.joue = false; LI.fin = true; dessinerLI(); majLecteur(); cadrerLI(LI.pas.map(m => m.lieu), { duree: 1.3, force: true });
}
const arretLI = () => { LI.tour++; LI.joue = false; carte.stop(); };
function montrerPas(i) { arretLI(); LI.i = i; LI.fin = false; dessinerLI(); majLecteur(); cadrerLI([LI.pas[i].lieu], { duree: .7 }); }

// --- 1. Choisir la personne : chaque lignée part du grand-parent et remonte ---
function choisirLI() {
  const deja = LI.etat === 'choix'; entrerLI('choix'); LI.pas = []; cLI.clearLayers();
  const toutes = LIGNEE.lignees(ancre); if (!toutes.some(l => l.id === LI.filtre)) LI.filtre = '';
  const liste = toutes.filter(l => !LI.filtre || l.id === LI.filtre), chemins = [];
  const fg = l => couleur(l.familles[0].nom);
  const personne = ({ id, ch }) => { const p = P.get(id), l = lieuNaiss(id) || lieuMort(id), g = ch.length - 1; chemins.push(ch);
    return `<li class="${p.sexe === 'F' ? 'f' : ''}"><button type="button" data-vers="${chemins.length - 1}"><i></i><b>${esc(nom(p))}</b><span class="li-dates">${esc(datesLI(p))}</span><span class="li-lieu">${esc(LIEU(l) || trad('lieu inconnu'))}</span><span class="li-lien">${esc(g > 3 ? trad('{0} générations', g) : maj1(PARENTE.court(lienG(id, g))))}</span></button></li>`; };
  const famille = f => `<ol class="li-gens" style="--c:${couleur(f.nom)}">${f.membres.map(personne).join('')}</ol>`;
  const corps = liste.map(l => { const [f0, ...alliees] = l.familles, n = d3.sum(alliees, f => f.membres.length);
    return `<section class="li-lignee"><h3 style="--c:${fg(l)}"><i></i>${esc(cap(f0.nom))}</h3>${famille(f0)}${!n ? '' : LI.filtre
      ? `<h4>${trad('Familles alliées')}</h4>${alliees.map(f => `<details><summary style="--c:${couleur(f.nom)}"><i></i><b>${esc(cap(f.nom))}</b><span>${f.membres.length > 1 ? `${trad('{0} personnes,', f.membres.length)} ` : ''}${trad('dès {0}', esc(nom(P.get(f.membres[0].id))))}</span></summary>${famille(f)}</details>`).join('')}`
      : `<button type="button" class="li-plus" data-br="${l.id}">${trad('Ses familles alliées, {0} personnes', n)}</button>`}</section>`; }).join('');
  ouvrirVolet(corps || `<p>${trad('Aucun ancêtre connu au-dessus de {0}.', esc(PARENTE.prenom(ancre)))}</p>`,
    { tete: `<div class="li-tetec"><h2>${trad('Remonter une lignée')}</h2>${sensHtml()}<div class="li-filtres" role="group" aria-label="${trad('Lignée')}"><button type="button" data-br="" aria-pressed="${!LI.filtre}">${trad('Toutes')}</button>${toutes.map(l => `<button type="button" data-br="${l.id}" aria-pressed="${LI.filtre === l.id}" style="--c:${fg(l)}"><i></i>${esc(cap(l.familles[0].nom))}</button>`).join('')}</div></div>`, sorte: 'lignee' });
  volet.classList.remove('suivi', 'etendu'); volet.classList.add('choix-lignee');
  volet.querySelectorAll('[data-sens]').forEach(b => b.onclick = () => { LI.sens = +b.dataset.sens; volet.querySelectorAll('[data-sens]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  volet.querySelectorAll('[data-br]').forEach(b => b.onclick = () => { LI.filtre = b.dataset.br; choisirLI(); volet.querySelector(`.li-filtres [data-br="${LI.filtre}"]`)?.focus(); });
  if (!deja) volet.querySelector('[data-sens][aria-pressed="true"]').focus({ preventScroll: true });
  // Carte : de naissance en naissance, les lignes affichées ; survoler une personne fait ressortir la sienne
  const vive = L.layerGroup().addTo(cLI), faits = new Set(), poses = new Set();
  const naissances = ch => ch.map(id => ({ p: P.get(id), l: lieuNaiss(id) || lieuMort(id) })).filter(x => x.l);
  const tracer = (ch, g, o) => { const ns = naissances(ch); ns.slice(1).forEach((x, i) => { const de = ns[i].l, k = de + '>' + x.l; if (de === x.l || (g === cLI && faits.has(k))) return; if (g === cLI) faits.add(k); L.polyline(arc(LL(x.l), LL(de)), { color: couleur(fam(x.p)), lineCap: 'round', interactive: false, ...o }).addTo(g); }); };
  const principaux = liste.flatMap(l => l.familles[0].membres);
  principaux.forEach(({ id, ch }) => { tracer(ch, cLI, { weight: 3, opacity: .4 }); const l = lieuNaiss(id); if (!l || poses.has(l)) return; poses.add(l);
    L.marker(LL(l), { icon: epingle(P.get(id), 'naissance'), title: nom(P.get(id)) }).on('click', e => { L.DomEvent.stopPropagation(e); lancerLI(ch); }).addTo(cLI); nomVillage(l, 50); });
  majNomsBientot();
  const vif = (n, o) => { vive.clearLayers(); if (o) tracer(chemins[n], vive, { weight: 5, opacity: .95 }); };
  volet.querySelectorAll('[data-vers]').forEach(b => { const n = +b.dataset.vers; b.onclick = () => lancerLI(chemins[n]); b.onpointerenter = b.onfocus = () => vif(n, 1); b.onpointerleave = b.onblur = () => vif(n, 0); });
  cadrerLI([...poses], { force: true });
}
// La carte ne montre plus que la lignée : ni épingles de l'arbre, ni frise des origines
function entrerLI(etat) {
  arretLI(); LI.actif = true; LI.etat = etat; document.body.classList.add('mode-lignee'); document.body.classList.toggle('mode-lecture', etat === 'lecture');
  calque.clearLayers(); if (grappe) { carte.removeLayer(grappe); grappe = null; }
  cLI.addTo(carte); cacherBulle(); panneauO.innerHTML = ''; panneauO.hidden = true; majFrise(); carte.invalidateSize({ pan: false });
}
// Appelé par tout ce qui ferme ou remplace la fiche ; la carte habituelle est redessinée par l'appelant
function quitterLI() {
  if (!LI.actif) return;
  arretLI(); LI.actif = false; LI.etat = ''; cLI.clearLayers(); document.body.classList.remove('mode-lignee', 'mode-lecture'); volet.classList.remove('suivi', 'etendu', 'choix-lignee');
  carte.invalidateSize({ pan: false });
}

// --- 2. Suivre : carte de lecture réduite ; la ligne entière se déplie à la demande ---
// chemin : de la personne choisie (« toi », Camille) jusqu'à l'ancêtre
function lancerLI(chemin) {
  entrerLI('lecture'); LI.chemin = chemin; LI.ch = LI.sens > 0 ? [...chemin].reverse() : [...chemin]; LI.pas = momentsLI(LI.ch); LI.fin = false;
  // En partant de soi, on commence à la première vie qui a quelque chose à montrer (un vivant est souvent sans date ni lieu)
  LI.i = Math.max(0, LI.pas.findIndex(m => m.type || !m.p.vivant)); poserLecteur(); dessinerLI(LI.i - 1, false);
  const t = LI.tour; cadrerLI(LI.pas.map(m => m.lieu), { force: true }).then(() => attendre(600)).then(() => { if (t === LI.tour) derouler(LI.i); });
}
function poserLecteur() {
  const etendu = volet.classList.contains('etendu') && volet.classList.contains('suivi');
  ouvrirVolet(`<ol class="li-ligne">${LI.ch.map((id, n) => { const p = P.get(id); return `<li style="--c:${couleur(fam(p))}" class="${p.sexe === 'F' ? 'f' : ''}"><button type="button" data-pas="${n}"><i></i><b>${esc(nom(p))}</b><small>${esc([datesLI(p), LIEU(lieuNaiss(id) || lieuMort(id))].filter(Boolean).join(', ')) || accord(p, trad('vivant'), trad('vivante'), trad('vivant·e'))}</small></button></li>`; }).join('')}</ol><button type="button" class="li-autre">${trad('Choisir une autre lignée')}</button>`,
    { tete: `<div class="li-lec"><div class="li-qui" aria-live="polite"></div>${miniLI(LI.ch)}<div class="li-cmd"><button type="button" data-li="sens" class="li-nu" aria-label="${trad('Inverser le sens')}" title="${trad('Inverser le sens')}">${pic('sens')}</button><span><button type="button" data-li="prec" aria-label="${trad('Moment précédent')}" title="${trad('Moment précédent')}">${pic('prec')}</button><button type="button" data-li="jouer" class="li-jouer"></button><button type="button" data-li="suiv" aria-label="${trad('Moment suivant')}" title="${trad('Moment suivant')}">${pic('suiv')}</button></span><button type="button" data-li="liste" class="li-nu" aria-label="${trad('Toute la lignée')}" title="${trad('Toute la lignée')}" aria-expanded="${etendu}">${pic('liste')}</button></div></div>`, sorte: 'lignee' });
  volet.classList.remove('choix-lignee'); volet.classList.add('suivi'); volet.classList.toggle('etendu', etendu);
  volet.querySelectorAll('[data-pas]').forEach(b => b.onclick = () => montrerPas(LI.pas.findIndex(m => m.n === +b.dataset.pas)));
  volet.querySelectorAll('[data-li]').forEach(b => b.onclick = () => ({
    jouer: () => { if (LI.joue) pauseLI(); else derouler(LI.fin || LI.i >= LI.pas.length - 1 ? 0 : LI.i + 1); },
    prec: () => montrerPas(Math.max(0, LI.fin ? LI.i : LI.i - 1)),
    suiv: () => { const i = Math.min(LI.pas.length - 1, LI.i + 1); arretLI(); vivre(i, LI.tour); },
    sens: () => { LI.sens *= -1; lancerLI(LI.chemin); },
    liste: () => { const o = volet.classList.toggle('etendu'); b.setAttribute('aria-expanded', o); defilerLI('auto'); },
  })[b.dataset.li]());
  majLecteur(); volet.querySelector('[data-li="jouer"]').focus({ preventScroll: true });
}
function defilerLI(behavior = 'smooth') { const li = volet.querySelector('.li-ligne .ici'), c = volet.querySelector('.corps'); if (li && volet.classList.contains('etendu')) c.scrollTo({ top: c.scrollTop + li.getBoundingClientRect().top - c.getBoundingClientRect().top - c.clientHeight / 2 + 24, behavior: calmeLI() ? 'auto' : behavior }); }
function majLecteur() {
  if (LI.etat !== 'lecture') return; const m = LI.pas[LI.i], p = m.p, z = volet.querySelector('.li-qui'); if (!z) return;
  const vie = LI.pas.map((x, i) => [x, i]).filter(([x]) => x.n === m.n), dep = P.get(LI.ch[0]), arr = P.get(LI.ch.at(-1)), un = P.get(LI.chemin.at(-1)), ng = LI.ch.length - 1;
  z.innerHTML = LI.fin ? `<h2>${trad('De {0} à {1}', esc(pre(dep)), esc(pre(arr)))}</h2><p>${tradN(ng, '{0} génération', '{0} générations', ng)}${naisTxt(un) ? trad(', depuis {0}', esc(naisTxt(un))) : ''}</p><button type="button" class="li-autre">${trad('Choisir une autre lignée')}</button>`
    : `<h2>${glyphe(p.sexe, m.c, 15)}${esc(nom(p))}</h2><p>${esc(lienG(m.id, generation(m.n)))}${datesLI(p) ? `<span class="li-an">, ${esc(datesLI(p))}</span>` : ''}</p>
      ${m.type ? `<div class="li-fait" style="--c:${m.c}"><span class="li-rond">${icoLI(m.type, 18)}</span><div><b>${esc(m.titre)}</b>${m.quand ? `<span>${m.quand}</span>` : ''}<p>${esc(maj1(m.nomLieu || '') || (m.quand ? trad('Lieu inconnu') : trad('Date et lieu inconnus')))}</p>${m.detail ? `<p class="li-det">${esc(m.detail)}</p>` : ''}</div></div>`
        : `<p class="li-viv">${masque(p) ? trad('Personne vivante : ni date ni lieu ne sont publiés.') : p.vivant ? trad('Personne vivante : date et lieu à compléter.') : trad('Ni date ni lieu connus.')}</p>`}
      ${vie.length > 1 ? `<div class="li-moments" style="--c:${m.c}">${vie.map(([x, i]) => `<button type="button" data-moment="${i}" class="${i < LI.i ? 'passe' : i === LI.i ? 'ici' : ''}" title="${esc(x.titre)}${x.quand ? ' ' + esc(anLI(x)) : ''}" aria-label="${esc(x.titre)}${x.quand ? ' ' + esc(anLI(x)) : ''}"${i === LI.i ? ' aria-current="step"' : ''}>${icoLI(x.type, 14)}</button>`).join('')}</div>` : ''}`;
  z.querySelectorAll('[data-moment]').forEach(b => b.onclick = () => montrerPas(+b.dataset.moment));
  const j = volet.querySelector('[data-li="jouer"]'); j.innerHTML = pic(LI.joue ? 'pause' : 'jouer'); j.title = LI.joue ? trad('Mettre en pause') : LI.fin ? trad('Revoir') : trad('Continuer'); j.setAttribute('aria-label', j.title);
  volet.querySelector('[data-li="prec"]').disabled = LI.i <= 0; volet.querySelector('[data-li="suiv"]').disabled = LI.i >= LI.pas.length - 1;
  volet.querySelectorAll('[data-pas]').forEach(b => { const n = +b.dataset.pas, li = b.parentNode, ici = n === m.n && !LI.fin; li.classList.toggle('passe', n < m.n || LI.fin); li.classList.toggle('ici', ici); b.setAttribute('aria-current', ici ? 'step' : 'false'); });
  if (!m.k) defilerLI();
}
// Fiche d'un ancêtre ouverte sur la carte : un bouton suit sa lignée à partir de lui
const cheminFiche = id => { const ch = !P.get(id).vivant && LIGNEE.chemin(ancre, id); return ch?.length > 1 ? ch : null; };
const suivreHtml = id => modeCarte && cheminFiche(id) ? `<button type="button" class="li-vers" title="${trad('Suivre la lignée jusqu\'à {0}', esc(moiLI()))}" aria-label="${trad('Suivre la lignée jusqu\'à {0}', esc(moiLI()))}">${tracesLI}<span class="long">${trad('Suivre la lignée jusqu\'à {0}', esc(moiLI()))}</span><span class="court">${trad('Lignée')}</span></button>` : '';
function suivreLI(id) { const ch = cheminFiche(id); if (!ch) return; fermerVolet(); LI.sens = 1; lancerLI(ch); }
{ const b = document.getElementById('remonter'); if (b) { b.innerHTML = `${tracesLI}${trad('Remonter une lignée')}`; b.onclick = () => { fermerVolet(); choisirLI(); }; } }
volet.addEventListener('click', e => { if (e.target.closest('.li-autre')) choisirLI(); });
const pauseLI = () => { if (LI.joue) { arretLI(); dessinerLI(); majLecteur(); } };
addEventListener('keydown', e => {
  if (LI.etat !== 'lecture' || accueil || e.target.closest('input') || (e.key === ' ' && e.target.closest('button'))) return;
  const k = { ArrowLeft: 'prec', ArrowRight: 'suiv', ' ': 'jouer' }[e.key]; if (k) { e.preventDefault(); volet.querySelector(`[data-li="${k}"]`)?.click(); }
});


// --- Barre flottante, la même dans Couples et sur le plan : zoom, cadrages, déplier, revenir ---
function barreZoom(id = '', nom = trad('Zoom de l\'arbre'), tRecentrer = trad('Cadrer quatre générations autour de la personne sélectionnée'), tTout = trad('Voir tout l\'arbre affiché')) {
  return `<div class="vc-ctl"${id ? ` id="${id}"` : ''} role="toolbar" aria-label="${nom}">
    <button type="button" data-a="moins" aria-label="${trad('Dézoomer')}" title="${trad('Dézoomer')}"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 8h10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
    <button type="button" data-a="plus" aria-label="${trad('Zoomer')}" title="${trad('Zoomer')}"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 8h10M8 3v10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
    <span class="sep"></span>
    <button type="button" data-a="recentrer" aria-label="${tRecentrer}" title="${tRecentrer}"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="9" r="5.5"/><circle cx="9" cy="9" r="1.6" fill="currentColor"/><path d="M9 1v2.5M9 14.5V17M1 9h2.5M14.5 9H17" stroke-linecap="round"/></svg><span class="txt">${trad('Recentrer')}</span></button>
    <button type="button" data-a="tout" aria-label="${tTout}" title="${tTout}"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6.5V2h4.5M16 6.5V2h-4.5M2 11.5V16h4.5M16 11.5V16h-4.5"/></svg><span class="txt">${trad('Tout voir')}</span></button>
    <span class="sep"></span>
    <button type="button" data-a="deplier"></button>
    <button type="button" data-a="fratries"></button>
    <span class="sep"></span>
    <button type="button" data-a="moi"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="5.5" r="3"/><path d="M2.5 15c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6" stroke-linecap="round"/></svg><span class="txt moi-txt"></span></button>
    <button type="button" data-a="depart"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg><span class="txt depart-txt">${trad('Départ')}</span></button>
  </div>`;
}
// Bouton déplier / replier : l'icône montre ce que fera le clic (flèches qui s'écartent ou se rejoignent),
// verticales pour les générations (a = deplier), horizontales pour les fratries (a = fratries)
function etatDeplier(barre, a, ouvert, lib, titre) {
  const b = barre.querySelector(`[data-a="${a}"]`);
  b.classList.toggle('on', ouvert); b.setAttribute('aria-label', titre); b.title = titre;
  b.innerHTML = `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path${a === 'fratries' ? ' transform="rotate(90 9 9)"' : ''} d="${ouvert
    ? 'M9 1.5V7M6 4.5L9 7l3-2.5M9 16.5V11M6 13.5L9 11l3 2.5' : 'M9 7V1.5M6 4l3-2.5L12 4M9 11v5.5M6 14l3 2.5 3-2.5'}"/></svg><span class="txt">${ouvert ? trad('Replier') : lib}</span>`;
}
// Bouton de la personne choisie à l'accueil : absent si c'est la racine et que la barre a « Départ » (Couples), qui y ramène déjà
function etatMoi(barre, titreDepart) {
  const b = barre.querySelector('[data-a="moi"]'), t = tutoie ? trad('Revenir à toi') : trad('Revenir à {0}', PARENTE.prenom(ancre)), d = barre.querySelector('[data-a="depart"]');
  b.hidden = !!d && ancre === racine; b.title = t; b.setAttribute('aria-label', t);
  b.querySelector('.moi-txt').textContent = tutoie ? trad('Toi') : PARENTE.prenom(ancre);
  if (d) { d.title = titreDepart; d.setAttribute('aria-label', titreDepart); }
}

// --- Vue « Couples » : arbre vertical zoomable, centré sur une personne ---
// Ancêtres au-dessus, descendants en dessous ; au centre, la personne entre ses conjoints et ses frères et sœurs.
// Tuiles toutes de même taille, calculée sur le plus long libellé affiché : rien ne dépasse ni n'est coupé.
// La forme seule dit femme (très arrondie), homme (angles vifs), inconnu (coins moyens).
// Un clic sélectionne (fiche + lignée surlignée) ; double-clic ou « Centrer l'arbre ici » change le centre.
// À gauche, chaque rangée porte sa génération (Baby-boomers, X, Y, Z…) : un clic y amène l'arbre.
// Sous le nœud d'un couple : date, lieu, drapeau, qui ouvrent le mariage comme le nœud.
let rendreCouples, ouvrirC, selectionC, selectionUC, apresVoletC, majMoiC, etatC, restaurerC, departC;
{
const zoneC = document.getElementById('couples');
zoneC.innerHTML = `<div class="vc-vue"><div class="vc-monde"><svg class="vc-liens" aria-hidden="true"></svg><div class="vc-tuiles"></div></div><div class="vc-gens" role="group" aria-label="${trad('Générations')}"></div></div>
  ${barreZoom()}`;
const vue = zoneC.querySelector('.vc-vue'), monde = zoneC.querySelector('.vc-monde'), tuiles = zoneC.querySelector('.vc-tuiles'),
  liens = zoneC.querySelector('.vc-liens'), gens = zoneC.querySelector('.vc-gens'), ctl = zoneC.querySelector('.vc-ctl');

// Année pour ranger et nommer les générations : lue ou estimée (annees.js), sinon celle de l'identifiant
const anneeId = id => +(id.match(/-(\d{4})$/)?.[1] || 0) || null;
const annee = id => ANNEES.get(id)?.annee ?? anneeId(id);
const parAge = (a, b) => (annee(a) ?? 9999) - (annee(b) ?? 9999);
// Mariage affiché sous le nœud : jamais pour un couple où l'un est masqué
function infoUnion(u) {
  const m = u.mariage; if (!m || u.conjoints.some(x => masque(P.get(x)))) return null;
  const dt = (m.date || '').replace(/^[~<>]/, ''), q = QUAL[(m.date || '')[0]] || '';
  const [a, mo, j] = dt.split('-'), quand = j ? `${j}/${mo}/${a}` : mo ? `${mo}/${a}` : a || '';
  return quand || m.lieu ? { quand: quand ? q + quand : '', ou: LIEU(m.lieu), pays: paysDe(m.lieu) } : null;
}

// --- Disposition (js/disposition.js) : g = rangée (0 = centre, négatif = ancêtres), s = position en travers, en cases ---
// Une languette « + » déplie la branche au-delà de la profondeur par défaut ; un bouton déplie tout.
const DOUBLE_MS = 450; let dernierClic = null; // dernier clic sur une tuile, pour reconnaître le double-clic
const ouverts = new Set(); let toutDeplie = false, fratries = false, centre = null, sel = null, LC = null, G = null, T = d3.zoomIdentity;
let selU = null; // mariage choisi : sa fiche est ouverte, le couple et ses enfants sont en valeur ; jamais en même temps que sel
const { disposer: disposerC, branches: branchesC, parentsU, unionsDe, enfantsU, parente: parenteC, centrable } = creerDisposition(D, parAge);
// La ligne entre la personne au centre et celle de « Qui es-tu ? » (le chemin de la fiche) est toujours affichée ; en simple visite, pas de ligne
const ligneVers = id => moi?.id === ancre && id !== ancre && PARENTE.lien(ancre, id)?.etapes.map(e => e.id).reverse() || null;
const disposer = id => disposerC(id, { ouverts, toutDeplie, fratries, ligne: ligneVers(id) });
// Mariage entre parents : { mot, communs } (degrés comptés depuis les ancêtres communs les plus proches), ou null
PARENTS_U = new Map(D.unions.map(u => {
  const r = u.conjoints.length === 2 && u.conjoints.every(x => P.has(x)) && parenteC(...u.conjoints); if (!r) return [u.id, null];
  const [a, b] = r[0] < r[1] ? r : [r[1], r[0]];
  const mot = a === 1 && b === 2 ? (P.get(u.conjoints[r[0] === 1 ? 0 : 1]).sexe === 'F' ? trad('tante et neveu') : trad('oncle et nièce'))
    : a === 2 && b === 2 ? trad('cousins germains') : a === 3 && b === 3 ? trad('cousins issus de germains')
    : a === b ? trad('cousins au {0}e degré', a) : trad('cousins aux {0}e et {1}e degrés', a, b);
  return [u.id, { mot, communs: r[2] }];
}));

// --- Mesures : la tuile prend la taille du plus long libellé affiché (bornée), le prénom passe à la ligne au-delà ---
const toile = document.createElement('canvas').getContext('2d');
const largeur = (txt, police, esp = 0) => { if (!txt) return 0; toile.font = police; return toile.measureText(txt).width + esp * [...txt].length; };
const tel = () => innerWidth <= 760;
const F = { pr: 14, nom: 10.5, dt: 11.5, um: 10.5 };
const POL = { pr: '800 14px Overpass', nom: '700 10.5px Overpass', dt: '400 10.8px "Overpass Mono"', um: '700 10.5px Overpass' };
const PADS = () => tel() ? { F: 11, M: 7, X: 9 } : { F: 16, M: 11, X: 13 }; let PAD = PADS(); const PADV = 8;
// Interlignes (les mêmes dans le CSS) ; le NOM suit le prénom à 75 % quand les libellés grandissent
const LH = { pr: 1.15, nom: 1.4, dt: 1.35 }, RN = .75, AG = 1.2;
const prenomC = p => (p.prenom || nom(p)) + (DOUTEUX.has(p.id) ? ' ?' : '');
// Coupe un texte en lignes de largeur max (aux espaces) ; une ligne d'un seul mot trop long est signalée par trop = true
function couper(txt, police, max) {
  const mots = txt.split(' '), lignes = []; let l = '', trop = false;
  for (const m of mots) { const t = l ? l + ' ' + m : m; if (!l || largeur(t, police) <= max) l = t; else { lignes.push(l); l = m; } }
  if (l) lignes.push(l);
  for (const x of lignes) if (largeur(x, police) > max) trop = true;
  return { lignes, trop };
}
function dimensions(nodes, links) {
  PAD = PADS();
  const ps = [...new Set(nodes.map(n => n.id))].map(id => P.get(id));
  const Wmin = tel() ? 82 : 112, Wmax = tel() ? 132 : 200;
  // Largeur voulue : le plus long des libellés (prénom sur une ligne, NOM, dates) + marges selon la forme
  // (prénom et NOM comptent pour AG fois leur largeur : de la place pour grandir quand les dates s'effacent)
  const veut = Math.max(...ps.map(p => Math.max(AG * largeur(prenomC(p), POL.pr), AG * largeur(p.nom || '', POL.nom, F.nom * .05), largeur(vieTxt(p), POL.dt)) + 2 * PAD[formeC(p)] + 2));
  let W = Math.ceil(Math.min(Wmax, Math.max(Wmin, veut)));
  // Un mot plus long que la tuile (rare) l'élargit quand même : jamais de texte coupé
  for (const p of ps) { const mot = Math.max(AG * Math.max(...prenomC(p).split(' ').map(m => largeur(m, POL.pr)), largeur(p.nom || '', POL.nom, F.nom * .05)), largeur(vieTxt(p), POL.dt)); W = Math.max(W, Math.ceil(mot + 2 * PAD[formeC(p)] + 2)); }
  // Place utile d'une tuile : 2 px de moins que la mesure, pour que le navigateur ne coupe jamais une ligne de plus que prévu
  const utile = p => W - 2 * PAD[formeC(p)] - 2;
  const lignesPr = Math.max(1, ...ps.map(p => couper(prenomC(p), POL.pr, utile(p)).lignes.length));
  const H = Math.ceil(2 * PADV + lignesPr * F.pr * LH.pr + F.nom * LH.nom + F.dt * LH.dt);
  // Entre deux rangées : crochet du couple, nœud, mariage (date, puis lieu sur une ou deux lignes), fourche des enfants
  const lignesUm = Math.max(0, ...links.filter(l => l.par.length === 2).map(l => { const i = infoUnion(l.u) || {}, k = PARENTS_U.get(l.u.id);
    return (k ? couper(k.mot, POL.um, W - 4).lignes.length : 0) + (i.quand ? 1 : 0) + (i.ou ? couper(i.ou, POL.um, W - 22).lignes.length : 0); }));
  const gg = Math.max(tel() ? 56 : 60, 30 + lignesUm * F.um * 1.25 + 18); // les languettes tiennent sous un libellé de mariage
  // De loin, sans les dates : prénom et NOM grandissent ensemble, chaque tuile au plus jusqu'à sa taille limite (fm),
  // où ils tiennent encore avec les mêmes marges (PADV en haut et en bas, PAD sur les côtés). Plus petit, tout tient aussi.
  const tient = (p, s) => { const c = couper(prenomC(p), `800 ${s}px Overpass`, utile(p));
    return !c.trop && largeur(p.nom || '', `700 ${s * RN}px Overpass`, s * RN * .05) <= utile(p) && c.lignes.length * s * LH.pr + (p.nom ? s * RN * LH.nom : 0) <= H - 2 * PADV; };
  const fm = new Map(ps.map(p => { let a = 2 * F.pr, b = 88; // en demi-pixels, de 14 à 44 px, par dichotomie
    while (a < b) { const m = (a + b + 1) >> 1; if (tient(p, m / 2)) a = m; else b = m - 1; }
    return [p.id, a / 2]; }));
  const tri = [...fm.values()].sort((a, b) => a - b);
  // fl : taille commune, celle de la tuile médiane (les rares tuiles plus chargées restent à la leur) ;
  // fBas : celle des 10 % les plus chargées, qui décide quand il ne reste que les formes
  return { W, H, lignesPr, fm, fl: tri[tri.length >> 1], fBas: tri[Math.floor(tri.length / 10)], gg, cg: tel() ? 8 : 12, sp: W + (tel() ? 8 : 12), gp: H + gg, b: 12 };
}
const pos = n => [n.s * G.sp, n.g * G.gp];

// --- Photo dans l'angle haut droit de la tuile : la plus grande possible à côté du texte, à chaque zoom ---
// De loin, le prénom et le NOM d'une tuile à photo grandissent un peu moins que les autres (RETRAIT au plus, et jamais
// sous LISIBLE à l'écran) pour lui laisser la place. Sous VIGN_PX à l'écran, on ne distinguerait rien : pas de photo.
const VIGN_PX = 14, RETRAIT = .75; let vignettes = [];
// Le texte est mesuré tel qu'affiché, une fois par taille : le navigateur seul sait où il passe à la ligne
function lignesTuile(tuile) {
  const t = tuile.getBoundingClientRect(), r = document.createRange();
  return [...tuile.querySelectorAll('b,.n,.d')].flatMap(e => { r.selectNodeContents(e); return [...r.getClientRects()]; }).filter(x => x.width)
    .map(x => ({ droite: (x.right - t.left) / T.k, haut: (x.top - t.top) / T.k, bas: (x.bottom - t.top) / T.k }));
}
function majVignettes(loin) {
  const voulu = vignettes.map(v => { const max = G.fm.get(v.id), plein = Math.min(G.fl, max);
    const s = loin ? Math.ceil(2 * Math.min(plein, Math.max(F.pr, RETRAIT * plein, LISIBLE / T.k))) / 2 : F.pr; return { v, max, s, cle: `${loin} ${s}` }; });
  // Toutes les tailles d'abord, les mesures ensuite : une seule mise en page
  const neufs = voulu.filter(({ v, cle }) => !v.places.has(cle));
  for (const { v, s } of neufs) v.tuile.style.setProperty('--fm', s + 'px');
  for (const { v, cle } of neufs) { v.places.set(cle, placerVignette(lignesTuile(v.tuile), G.W, G.H)); v.etat = null; }
  for (const { v, max, s, cle } of voulu) {
    const r = v.places.get(cle), vue = !!r && r.l * T.k >= VIGN_PX, etat = vue ? cle : '';
    if (etat === v.etat) continue;
    v.etat = etat; v.img.hidden = !vue;
    v.tuile.style.setProperty('--fm', (vue && loin ? s : max) + 'px');
    if (vue) { v.img.style.width = r.l + 'px'; v.img.style.height = r.h + 'px'; }
  }
}

// --- Zone visible : sans la bande des générations, la barre de zoom et, sur téléphone, la fiche ---
function zone() {
  const r = zoneC.getBoundingClientRect(), bande = gens.offsetWidth;
  // hauteur finale de la fiche (pas sa position pendant qu'elle monte)
  const fiche = tel() && volet.classList.contains('ouvert') ? volet.offsetHeight : 0;
  const bas = ctl.offsetHeight + 24;
  return { x: bande + 14, y: 14, w: Math.max(60, r.width - bande - 28), h: Math.max(60, r.height - 14 - bas - fiche) };
}
function boite(ns) {
  const xs = ns.map(n => pos(n)[0]), ys = ns.map(n => pos(n)[1]);
  return { x: Math.min(...xs) - G.W / 2, y: Math.min(...ys) - G.H / 2, w: Math.max(...xs) - Math.min(...xs) + G.W, h: Math.max(...ys) - Math.min(...ys) + G.H + (ns.some(n => n.plusA) ? 0 : 0) };
}
const KMAX = () => tel() ? 1.05 : 1.12;
const ajuste = b => { const z = zone(); return Math.min(z.w / b.w, z.h / b.h, KMAX()); };
// nb rangées autour de x (ses enfants en bas s'il en a, le reste au-dessus, décalées pour rester dans l'arbre) :
// on y cadre sa lignée, ses conjoints et ceux de ses ancêtres et descendants
function rangees(id, nb) {
  const n = LC.nodes.find(x => x.id === id) || LC.nodes[0], gs = LC.nodes.map(m => m.g), gmin = Math.min(...gs), gmax = Math.max(...gs);
  const aEnfants = LC.links.some(l => l.par.includes(n) && l.kids.length);
  let g0 = n.g - (aEnfants ? nb - 2 : nb - 1); g0 = Math.max(gmin, Math.min(g0, gmax - nb + 1));
  // conjoints : ceux de la personne et des ancêtres ; pas ceux des descendants (le cadre resterait trop large)
  const h = lignee(n.id), garde = m => m.g >= g0 && m.g <= g0 + nb - 1 && (h.haut.has(m.id) || h.bas.has(m.id) || (h.allies.has(m.id) && m.g <= n.g));
  const pris = LC.nodes.filter(garde);
  return pris.length ? pris : [n];
}
// Le couple de x (x et ses conjoints), avec ses parents si demandé
function couple(id, parents) {
  const n = LC.nodes.find(x => x.id === id) || LC.nodes[0], pris = [n];
  LC.links.filter(l => l.par.includes(n)).forEach(l => pris.push(...l.par));
  if (parents) pris.push(...(LC.parentLien.get(n.k)?.par || []));
  return pris;
}
// Le plus de générations possible tant que les prénoms restent lisibles (10,5 px au moins) : 4, 3, parents + couple, couple
const LISIBLE = 10.5;
function quatreDe(id) {
  const essais = [() => rangees(id, 4), () => rangees(id, 3), () => couple(id, true), () => couple(id, false)];
  const ns = essais.map(f => f()).find(ns => ajuste(boite(ns)) * F.pr >= LISIBLE) || couple(id, false);
  if (!auCentre(id) || !LC.ligne || LC.ligne.every(x => ns.some(n => n.id === x))) return ns;
  // Au centre, avec une ligne plus longue : toute la ligne, tant que les prénoms, agrandis de loin, restent lisibles
  const tout = [...couple(id, true), ...LC.nodes.filter(n => (n.ligne && !n.fratrie) || LC.ligne.includes(n.id))];
  return ajuste(boite(tout)) * G.fBas >= LISIBLE ? tout : ns;
}

// --- Rendu ---
const zoomC = d3.zoom().scaleExtent([.05, 2.4]).clickDistance(CLIC_PX).wheelDelta(pasMolette).on('zoom', e => { T = e.transform; if (e.sourceEvent) cadreA = -Infinity; appliquer(); });
let cadreA = -Infinity; // moment du dernier cadrage automatique ; oublié dès que l'on déplace l'arbre à la main
d3.select(vue).call(zoomC).on('dblclick.zoom', null);
const anime = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden ? 0 : 520;
const aller = (f, ...a) => { const d = anime(); (d ? d3.select(vue).transition().duration(d) : d3.select(vue).interrupt()).call(f, ...a); };
function cadrer(ns, kmax) {
  cadreA = performance.now();
  const b = boite(ns), z = zone();
  // Tout l'arbre : la place du titre (majTitreArbre) et des languettes du haut est gardée, sauf sur un écran trop bas
  if (ns === LC.nodes && z.h > 480) { const d = titreArbre.offsetHeight + 54; z.y += d; z.h -= d; }
  const k = Math.min(z.w / b.w, z.h / b.h, KMAX(), kmax ?? Infinity);
  aller(zoomC.transform, d3.zoomIdentity.translate(z.x + z.w / 2 - k * (b.x + b.w / 2), z.y + z.h / 2 - k * (b.y + b.h / 2)).scale(k));
}
// Lisibilité au zoom. De près : prénom, NOM, dates, mariages. Quand les dates passeraient sous ~9 px à l'écran,
// dates et mariages s'effacent et prénom et NOM grandissent pour remplir les tuiles avec les mêmes marges : taille
// commune G.fl (--fpr), plafonnée par tuile (--fm, CSS min()). Quand presque toutes passeraient sous 6,5 px à l'écran,
// les formes seules.
// Étiquette des fratries : FRAT_PX à l'écran tant qu'elle tient entre les rangées (13,5 px dans l'arbre au plus) ;
// plus loin elle rétrécit avec l'arbre, puis s'efface sous MINI_PX : la bande jaune suffit.
const K_DATES = .86, MINI_PX = 6.5, FRAT_PX = 9.5; let fprActu = null, fratActu = null;
function appliquer() {
  monde.style.transform = `translate(${T.x}px,${T.y}px) scale(${T.k})`;
  const loin = T.k < K_DATES, fpr = loin ? G.fl : F.pr, tresLoin = loin && T.k * G.fBas < MINI_PX;
  if (fpr !== fprActu) { fprActu = fpr; vue.style.setProperty('--fpr', fpr + 'px'); }
  const frat = Math.round(2 * Math.min(13.5, Math.max(8, FRAT_PX / T.k))) / 2;
  if (frat !== fratActu) { fratActu = frat; vue.style.setProperty('--ffrat', frat + 'px'); }
  vue.classList.toggle('sans-frat', T.k * frat < MINI_PX);
  vue.classList.toggle('loin', loin); vue.classList.toggle('tres-loin', tresLoin);
  // Bouton « centrer » de la tuile : 24 px à l'écran, sans dépasser la moitié de la tuile quand on s'éloigne
  vue.style.setProperty('--kc', Math.min(1 / T.k, G.H / 2 / 24));
  majVignettes(loin);
  etiquettesC();
  if (modeVue === 'couples' && LC) {
    // Les languettes « + » dépassent de 28 px au-dessus des tuiles
    const x = n => T.x + T.k * pos(n)[0], dw = T.k * G.W / 2, bande = gens.offsetWidth, [l, r] = d3.extent(LC.nodes, x);
    const vus = LC.nodes.filter(n => x(n) + dw > bande && x(n) - dw < zoneC.offsetWidth);
    majTitreArbre({ l: l - dw, r: r + dw, haut: HAUT() + Math.min(...vus.map(n => T.y + T.k * (pos(n)[1] - G.H / 2 - (n.plusA ? 28 : 0)))), proche: T.k > 1.15, bande });
  }
}
// Bande des générations : nom de la cohorte d'après l'année de naissance médiane de la rangée
const COHORTES = [[2013, trad('Génération Alpha'), trad('Alpha'), trad('nés depuis 2013')], [1997, trad('Génération Z'), trad('Gén. Z'), trad('nés 1997-2012')], [1981, trad('Génération Y'), trad('Gén. Y'), trad('nés 1981-1996')],
  [1965, trad('Génération X'), trad('Gén. X'), trad('nés 1965-1980')], [1946, trad('Baby-boomers'), trad('Boomers'), trad('nés 1946-1964')], [1928, trad('Génération silencieuse'), trad('Silen&shy;cieuse'), trad('nés 1928-1945')],
  [1901, trad('Grande génération'), trad('Grande gén.'), trad('nés 1901-1927')], [1883, trad('Génération perdue'), trad('Perdue'), trad('nés 1883-1900')]];
// Année de naissance médiane de chaque rangée : rangée → { y, est }
function medianes(nodes) {
  const med = new Map();
  for (const g of new Set(nodes.map(n => n.g))) {
    const ids = nodes.filter(n => n.g === g).map(n => n.id);
    // années lues d'abord ; à défaut, les estimées ; un vivant sans date compte par l'année de son identifiant
    const lues = ids.map(id => ANNEES.get(id)).filter(a => a && a.niveau !== 'estime').map(a => a.annee).concat(ids.filter(id => P.get(id).vivant && !ANNEES.has(id)).map(anneeId).filter(Boolean));
    const ys = (lues.length ? lues : ids.map(id => ANNEES.get(id)?.annee).filter(Boolean)).sort((a, b) => a - b);
    if (ys.length) med.set(g, { y: ys[ys.length >> 1], est: !lues.length });
  }
  return med;
}
function cohortes() {
  const gs = [...new Set(LC.nodes.map(n => n.g))].sort((a, b) => a - b), med = medianes(LC.nodes), connus = [...med.keys()];
  return new Map(gs.map(g => {
    let m = med.get(g);
    if (!m && connus.length) { const g0 = connus.reduce((a, b) => Math.abs(b - g) < Math.abs(a - g) ? b : a); m = { y: med.get(g0).y + (g - g0) * 30, est: true }; }
    if (!m) return [g, null];
    const c = COHORTES.find(x => m.y >= x[0]), r = Math.round(m.y / 10) * 10;
    return [g, c ? { nom: c[1], court: c[2], sous: (m.est ? '≈ ' : '') + c[3] } : { nom: trad('Nés vers {0}', r), court: `≈ ${r}`, sous: m.est ? trad('années estimées') : '' }];
  }));
}
// Créés avec l'arbre, puis seulement déplacés : recréés à chaque mouvement, ils perdraient le clic et le focus
function creerEtiquettesC() {
  const court = tel();
  gens.innerHTML = [...LC.cohortes].filter(x => x[1]).map(([g, c]) => { const t = esc(`${trad('Centrer l\'arbre sur cette génération : {0}', c.nom)}${c.sous ? `, ${c.sous}` : ''}`);
    return `<button type="button" class="${g === 0 ? 'c' : ''}" data-g="${g}" title="${t}" aria-label="${t}"><b>${court ? c.court : esc(c.nom)}</b>${c.sous && !court ? `<small>${esc(c.sous)}</small>` : ''}</button>`; }).join('');
  gens.querySelectorAll('button').forEach(b => b.onclick = e => { e.stopPropagation(); cadrerRangee(+b.dataset.g); });
}
function etiquettesC() {
  if (!LC) return;
  const pas = T.k * G.gp, h = zoneC.clientHeight;
  gens.classList.toggle('serre', pas < 64);
  for (const b of gens.children) { const y = T.y + pas * b.dataset.g; b.style.top = y + 'px'; b.style.visibility = pas < 30 || y < -20 || y > h + 20 ? 'hidden' : ''; }
}
// Une génération au milieu de l'écran : toute la rangée si ses prénoms restent lisibles, sinon la partie la plus proche
// de ce qu'on regardait. Ni le centre de l'arbre ni la sélection ne changent.
function cadrerRangee(g) {
  const ns = LC.nodes.filter(n => n.g === g); if (!ns.length) return;
  const b = boite(ns), z = zone(), k = Math.max(ajuste(b), Math.min(LISIBLE / G.fBas, KMAX()));
  let x = b.x + b.w / 2;
  if (b.w * k > z.w + 1) {
    const vu = (z.x + z.w / 2 - T.x) / T.k, demi = z.w / 2 / k;
    const pres = ns.map(n => pos(n)[0]).reduce((a, c) => Math.abs(c - vu) < Math.abs(a - vu) ? c : a);
    x = Math.min(b.x + b.w - demi, Math.max(b.x + demi, pres));
  }
  aller(zoomC.transform, d3.zoomIdentity.translate(z.x + z.w / 2 - k * x, z.y + z.h / 2 - k * g * G.gp).scale(k));
}
// Languettes au bord des tuiles : « +12 » déplie la branche au-delà de ce qui est affiché, « − » la replie,
// « ↪ » mène à la même branche déjà dessinée ailleurs (implexe).
// Au-dessus d'une tuile : au milieu. En dessous : à gauche du nœud du couple, car la date et le lieu du mariage sont écrits à sa droite
// (de même à gauche du trait d'un parent seul) ; au milieu de la tuile si rien n'en part. Une place prise : la suivante, plus à gauche.
const LANG = { l: 36, m: 22, h: 22, ecart: 6, noeud: 14 }; // noeud : zone cliquable du nœud, du centre au bord
function languettes() {
  const pris = LC.links.filter(l => l.par.length === 2).map(l => { const x = milieu(l), y = l.par[0].g * G.gp + G.H / 2 + G.b; return [x - LANG.noeud, y - LANG.noeud, x + 10 + G.W, y + G.gg - G.b - 14]; });
  const libre = r => !pris.some(p => r[0] < p[2] && r[2] > p[0] && r[1] < p[3] && r[3] > p[1]);
  function place(n, sg, l) {
    const [x, y] = pos(n); if (sg < 0) return [x - l / 2, y - G.H / 2 - LANG.ecart - LANG.h];
    const haut = y + G.H / 2 + G.b + 3, xs = LC.links.filter(k => k.par.includes(n)).map(milieu).sort((a, b) => a - b);
    const essais = xs.length ? [0, 1, 2].flatMap(i => xs.map(v => [v - LANG.noeud - i * (LANG.ecart + LANG.l) - l, haut])) : [[x - l / 2, y + G.H / 2 + LANG.ecart]];
    const p = essais.find(([a, b]) => libre([a, b, a + l, b + LANG.h])) || essais[0];
    pris.push([p[0], p[1], p[0] + l, p[1] + LANG.h]); return p;
  }
  const une = (n, sg, l, classe, data, texte, dedans) => { const [x, y] = place(n, sg, l);
    return `<button type="button" class="vc-plus${classe}" ${data} style="left:${x}px;top:${y}px" title="${texte}" aria-label="${esc(P.get(n.id).prenom || '')}${trad(' : ')}${texte}">${dedans}</button>`; };
  let html = '';
  for (const n of LC.nodes) {
    for (const [c, nb, sg] of [['a', n.plusA, -1], ['d', n.plusD, 1]]) if (nb)
      html += une(n, sg, LANG.l, '', `data-cle="${c}:${n.id}" data-k="${n.k}"`, trad('Afficher {0} {1} de plus', nb, c === 'a' ? trad('ascendants') : trad('descendants')), `<span>+${nb}</span>`);
    for (const [c, oui, sg] of [['a', n.moinsA, -1], ['d', n.moinsD, 1]]) if (oui)
      html += une(n, sg, LANG.m, ' vc-moins', `data-moins="${c}:${n.id}"`, trad('Replier cette branche'), '<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 5h7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>');
    if (n.renvoi) html += une(n, n.sens === 'a' ? -1 : 1, LANG.l, ' vc-renvoi', `data-vers="${n.renvoi.k}"`, trad('{0} déjà affichés ailleurs dans l\'arbre : y aller', n.sens === 'a' ? trad('Ascendants') : trad('Descendants')), '<span>↪</span>');
  }
  return html;
}
function construire() {
  LC = disposer(centre); G = dimensions(LC.nodes, LC.links); LC.cohortes = cohortes(); fprActu = null; creerEtiquettesC();
  let html = '';
  for (const n of LC.nodes) {
    const p = P.get(n.id), [x, y] = pos(n), d = vieTxt(p), f = formeC(p);
    html += `<button type="button" class="vc-t ${f}${n.id === centre ? ' centre' : ''}" data-k="${n.k}" style="left:${x - G.W / 2}px;top:${y - G.H / 2}px;width:${G.W}px;height:${G.H}px;padding:0 ${PAD[f]}px;--fm:${G.fm.get(n.id)}px" aria-label="${esc(nom(p))}${d ? ', ' + esc(d) : ''}"><b>${esc(p.prenom || nom(p))}${DOUTEUX.has(p.id) ? ` <span class="doute" title="${trad('Des faits sont à vérifier : voir sa fiche')}">?</span>` : ''}</b>${p.nom ? `<span class="n">${esc(p.nom)}</span>` : ''}${d ? `<span class="d date">${esc(d)}</span>` : ''}${photosDe(p).length ? `<img class="vc-photo" src="${photosDe(p)[0].fichier}" alt="" draggable="false" decoding="async" hidden>` : ''}</button>`;
    html += CORR.icone(p, x + G.W / 2 - 5, y + G.H / 2 - 3);
  }
  // Nœud de chaque couple (ouvre le mariage), avec date, lieu et drapeau du pays en dessous
  LC.links.forEach((l, i) => {
    if (l.par.length !== 2) return;
    const [x0] = pos(l.par[0]), [x1, y] = pos(l.par[1]), xn = (x0 + x1) / 2, yn = y + G.H / 2 + G.b, inf = infoUnion(l.u), kin = PARENTS_U.get(l.u.id);
    const lib = `${trad('{0} de {1}', l.u.mariage || l.u.divorce || !(l.u.nonMaries || l.u.separation) ? trad('Mariage') : trad('Union'), l.par.map(n => nom(P.get(n.id))).join(ET))}${inf ? ', ' + [inf.quand, inf.ou].filter(Boolean).join(', ') : ''}${kin ? `, ${kin.mot}` : ''}`;
    html += `<button type="button" class="vc-noeud" data-u="${l.u.id}" data-l="${i}" style="left:${xn}px;top:${yn}px" aria-label="${esc(lib)}" title="${esc(lib)}"><i></i></button>`;
    if (inf || kin) html += `<span class="vc-um" data-u="${l.u.id}" data-l="${i}" style="left:${xn + 10}px;top:${yn + 5}px;max-width:${G.W}px">${inf?.pays ? `<i class="drap" style="--drap:${PAYS[inf.pays]?.drap || '#c3c9c3'}" title="${esc(paysNom(inf.pays))}"></i>` : ''}<span>${[kin && `<em>${esc(kin.mot)}</em>`, inf?.quand && `<span class="date">${esc(inf.quand)}</span>`, inf?.ou && esc(inf.ou)].filter(Boolean).join('<br>')}</span></span>`;
  });
  // Enfants d'un même couple : une étiquette sur leur trait commun, à égale distance du premier et du dernier (le couple, lui, a son nœud rond sous ses tuiles)
  LC.links.forEach((l, i) => { if (l.kids.length > 1) html += `<span class="vc-frat" data-l="${i}" style="left:${milieuFratrie(l.kids)}px;top:${(l.par[0].g + 1) * G.gp - G.H / 2 - G.b}px">${motFratrie(l.kids)}</span>`; });
  html += languettes();
  tuiles.innerHTML = html;
  vignettes = [...tuiles.querySelectorAll('.vc-photo')].map(img => { const tuile = img.parentElement; return { img, tuile, id: LC.nodes[+tuile.dataset.k].id, places: new Map(), etat: '' }; });
  tuiles.querySelectorAll('.vc-t').forEach(b => {
    b.onclick = e => { e.stopPropagation(); const id = LC.nodes[+b.dataset.k].id;
      dernierClic = e.detail ? { id, t: e.timeStamp, x: e.clientX, y: e.clientY, nouveau: sel !== id } : null;
      basculerSel('p', id, () => ouvrirPersonne(id, false), e, DOUBLE_MS); };
  });
  CORR.brancher(tuiles);
  tuiles.querySelectorAll('.vc-renvoi').forEach(b => b.onclick = e => { e.stopPropagation(); const n = LC.nodes[+b.dataset.vers]; cadrer([n, ...(LC.parentLien.get(n.k)?.par || []), ...LC.links.filter(l => l.par.includes(n)).flatMap(l => [...l.par, ...l.kids])]); });
  tuiles.querySelectorAll('.vc-plus[data-cle]').forEach(b => b.onclick = e => { e.stopPropagation(); deplier(b.dataset.cle, LC.nodes[+b.dataset.k].id); });
  tuiles.querySelectorAll('.vc-moins').forEach(b => b.onclick = e => { e.stopPropagation(); refermer(b.dataset.moins); });
  tuiles.querySelectorAll('.vc-noeud, .vc-um').forEach(b => b.onclick = e => { e.stopPropagation(); basculerSel('u', b.dataset.u, () => ouvrirUnion(b.dataset.u), e); });
  tracer(); appliquer();
}
// Milieu du couple (ou parent seul) d'où descend le trait des enfants
const milieu = l => { const xs = l.par.map(n => pos(n)[0]); return xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : pos(l.kids[0])[0]; };
const milieuFratrie = ns => { const xs = ns.map(n => pos(n)[0]); return (Math.min(...xs) + Math.max(...xs)) / 2; };
const motFratrie = ns => { const sx = ns.map(n => P.get(n.id).sexe); return sx.every(x => x === 'F') ? trad('sœurs') : sx.every(x => x === 'M') ? trad('frères') : ns.length === 2 && sx.includes('M') && sx.includes('F') ? trad('frère et sœur') : trad('frères et sœurs'); };
// Traits d'une union, en morceaux pour surligner une partie : crochet du couple, tige, une branche par enfant.
// Couple : crochet à angles vifs SOUS les tuiles. Frères et sœurs : bande large et coins ronds AU-DESSUS des tuiles.
function tracer() {
  const h = sel ? lignee(sel) : selU ? ligneeU(selU) : null, unionsH = new Set();
  // Le centre est choisi : la ligne jusqu'à la personne de « Qui es-tu ? » est en valeur aussi
  const L = sel && auCentre(sel) && LC.ligne || [], suivis = (a, b) => { const i = L.indexOf(a.id); return i >= 0 && (L[i + 1] === b.id || (i > 0 && L[i - 1] === b.id)); };
  let bandes = '', bandesH = '', fond = '', dessus = '';
  LC.links.forEach((l, i) => {
    const P2 = l.par.map(pos), yp = (l.par[0] || l.kids[0]).g * G.gp, bas = yp + G.H / 2, e = bas + G.b;
    const xn = milieu(l);
    const f = yp + G.gp - G.H / 2 - G.b; // un conjoint de cousine d'une autre génération est plus bas que sa fratrie : trait plus long
    const hk = l.kids.map(k => !!h && (h.lien(l, k) || l.par.some(p => suivis(p, k)))), hc = !!h && (hk.some(Boolean) || (l.par.length === 2 && suivis(...l.par)) || l.par.some(n => n.id === sel) || l.u.id === selU);
    if (hc) unionsH.add(i);
    const sep = l.u.separation || l.u.divorce ? ' sep' : '';
    const t = (x, d) => { const s = `<path class="l${x ? ' h' : ''}${sep && d.c ? sep : ''}${d.f ? ' fr' : ''}" d="${d.d}"/>`; if (x) dessus += s; else fond += s; };
    // Mariage entre parents : le trait du couple est doublé
    if (P2.length === 2) t(hc, { d: `M${P2[0][0]},${bas}V${e}H${P2[1][0]}V${bas}${PARENTS_U.get(l.u.id) ? `M${P2[0][0] + 4},${bas}V${e - 4}H${P2[1][0] - 4}V${bas}` : ''}`, c: 1 });
    else if (P2.length === 1) t(hc, { d: `M${P2[0][0]},${bas}V${e}` });
    if (l.kids.length) {
      t(hk.some(Boolean), { d: `M${xn},${e}V${f}` });
      const kx = l.kids.map(k => pos(k)[0]), R = 9;
      const ds = kx.map((x, j) => { const w = Math.min(R, Math.abs(x - xn)), c = Math.sign(x - xn); return `M${xn},${f}H${x - c * w}Q${x},${f} ${x},${f + w}V${pos(l.kids[j])[1] - G.H / 2}`; });
      // Un seul tracé par état : superposés, les traits de chaque enfant s'épaissiraient et mangeraient le jaune
      for (const x of [false, true]) { const d = ds.filter((_, j) => hk[j] === x).join(''); if (d) t(x, { d, f: kx.length > 1 }); }
      // La bande suit le même tracé, jusqu'à la tuile de chaque frère et sœur (un seul chemin : pas de surépaisseur)
      // En valeur : même épaisseur qu'au repos, jaune plus franc et trait foncé fin (.fr), sur le seul chemin surligné
      if (kx.length > 1) { bandes += `<path class="frat" d="${ds.join('')}"/>`;
        const dh = ds.filter((d, j) => hk[j]); if (dh.length) bandesH += `<path class="frat h" d="${dh.join('')}"/>`; }
    }
  });
  liens.innerHTML = bandes + fond + bandesH + dessus;
  vue.classList.toggle('lignee', !!h);
  tuiles.querySelectorAll('.vc-noeud, .vc-um, .vc-frat').forEach(x => x.classList.toggle('h', unionsH.has(+x.dataset.l)));
  tuiles.querySelectorAll('.vc-t').forEach(t => { const id = LC.nodes[+t.dataset.k].id;
    t.classList.toggle('sel', id === sel); t.setAttribute('aria-pressed', id === sel); t.classList.toggle('h', !!h && (h.haut.has(id) || h.bas.has(id) || L.includes(id))); t.classList.toggle('h2', !!h && h.allies.has(id)); });
  boutonCentrer();
}
// Petit bouton dans l'angle haut droit de la tuile choisie, si elle n'est pas déjà le centre : la même chose qu'un double-clic
// Sans parents, frères et sœurs ni enfants connus (centrable, js/disposition.js), l'arbre centré sur la personne ne montrerait qu'elle et ses conjoints :
// on ne le propose pas, et s'il faut l'afficher (recherche, autre vue), il est centré sur le conjoint qui a une famille.
// Ni si l'arbre centré sur elle ne montrait personne de plus que ce qui est déjà affiché.
const aCentrer = id => id !== centre && centrable(id) && apporte(id);
function apporte(id) {
  if (!LC) return true;
  const m = LC.apports ||= new Map();
  if (!m.has(id)) { const la = new Set(LC.nodes.map(n => n.id)), cles = new Set(jeunes(id, new Set()).map(x => 'd:' + x));
    m.set(id, disposerC(id, { ouverts: cles, toutDeplie, fratries, ligne: ligneVers(id) }).nodes.some(n => !la.has(n.id))); }
  return m.get(id);
}
const centreUtile = id => centrable(id) ? id : (unionsDe.get(id) || []).flatMap(u => u.conjoints).find(x => x !== id && P.has(x) && centrable(x)) || id;
// Au centre, ou conjoint sans famille connue de la personne au centre
const auCentre = id => id === centre || centreUtile(id) === centre;
const libCentrer = id => trad('Centrer l\'arbre sur {0}', P.get(id).prenom || nom(P.get(id)));
function boutonCentrer() {
  tuiles.querySelectorAll('.vc-centrer').forEach(b => b.remove());
  volet.querySelector('.centrer-c')?.remove(); volet.classList.remove('a-centrer');
  if (!sel || !aCentrer(sel)) return;
  boutonFiche(sel);
  const id = sel, t = esc(libCentrer(id));
  for (const n of LC.nodes) if (n.id === id) {
    const [x, y] = pos(n);
    tuiles.querySelector(`.vc-t[data-k="${n.k}"]`).insertAdjacentHTML('afterend', `<button type="button" class="vc-centrer" style="left:${x + G.W / 2 - 5}px;top:${y - G.H / 2 + 3}px" aria-label="${t}" title="${t} ${trad('(ou double-clic sur la tuile)')}">${icoVue('arbre', 13)}</button>`);
  }
  // Un double-clic sur le bouton ne fait pas plus qu'un clic : le second, l'arbre ayant glissé, tomberait ailleurs
  tuiles.querySelectorAll('.vc-centrer').forEach(b => b.onclick = e => { e.stopPropagation(); clearTimeout(deselDiff);
    dernierClic = e.detail ? { id, t: e.timeStamp, x: e.clientX, y: e.clientY, nouveau: true } : null; centrerSur(id); });
}
// Le même dans la fiche : icône discrète à gauche de la croix
function boutonFiche(id) {
  if (voletId !== id) return;
  const t = libCentrer(id);
  volet.querySelector('.fermer')?.insertAdjacentHTML('afterend', `<button type="button" class="centrer-c" aria-label="${esc(t)}" title="${esc(t)} ${trad('(double-clic sur la tuile)')}">${icoVue('arbre')}</button>`);
  volet.classList.add('a-centrer');
  volet.querySelector('.centrer-c')?.addEventListener('click', () => centrerSur(id));
}
// Lignée de x : ses ascendants et ses descendants ; les conjoints sur le chemin restent nets
function lignee(x) {
  const haut = new Set(), bas = new Set(), allies = new Set();
  (function m(id) { haut.add(id); const u = parentsU.get(id); u && u.conjoints.forEach(m); })(x);
  (function d(id) { bas.add(id); (unionsDe.get(id) || []).forEach(u => enfantsU(u).forEach(d)); })(x);
  const lien = (l, k) => (haut.has(k.id) && parentsU.get(k.id) === l.u) || (k.id !== x && bas.has(k.id) && l.par.some(n => bas.has(n.id)));
  for (const l of LC.links) if (l.kids.some(k => lien(l, k)) || l.par.some(n => n.id === x)) l.par.forEach(n => allies.add(n.id));
  return { haut, bas, allies, lien };
}
// Un mariage choisi : le couple et ses enfants
function ligneeU(uid) { const u = UNIONS.get(uid); return { haut: new Set(u.conjoints), bas: new Set(), allies: new Set(enfantsU(u)), lien: l => l.u.id === uid }; }
// La personne choisie, ou l'un des mariés du mariage choisi, sinon le centre
const choisi = () => sel || (selU && UNIONS.get(selU).conjoints.find(x => LC.nodes.some(n => n.id === x))) || centre;
// Garder une personne à l'écran sans changer le zoom
function visible(id) { const n = LC.nodes.find(x => x.id === id); if (n) montrer(...pos(n)); }
// Un mariage : son nœud, avec la date et le lieu
function unionVisible(uid) { const l = LC.links.find(x => x.u.id === uid && x.par.length === 2); if (l) montrer(milieu(l) + G.W / 2, l.par[0].g * G.gp + G.H / 2 + G.b); }
function montrer(x, y) {
  const z = zone(), sx = T.x + T.k * x, sy = T.y + T.k * y, mw = T.k * G.W / 2 + 8, mh = T.k * G.H / 2 + 8;
  const dx = sx - mw < z.x ? z.x - (sx - mw) : sx + mw > z.x + z.w ? z.x + z.w - (sx + mw) : 0;
  const dy = sy - mh < z.y ? z.y - (sy - mh) : sy + mh > z.y + z.h ? z.y + z.h - (sy + mh) : 0;
  if (dx || dy) aller(zoomC.translateBy, dx / T.k, dy / T.k);
}
// Reconstruire en gardant une personne au même endroit de l'écran, puis cadrer
function reconstruire(id, apres) {
  const n0 = LC?.nodes.find(n => n.id === id), ecran = n0 && [T.x + T.k * pos(n0)[0], T.y + T.k * pos(n0)[1]], k0 = T.k;
  construire();
  const n = LC.nodes.find(x => x.id === id);
  if (ecran && n) d3.select(vue).interrupt().call(zoomC.transform, d3.zoomIdentity.translate(ecran[0] - k0 * pos(n)[0], ecran[1] - k0 * pos(n)[1]).scale(k0));
  apres?.();
}
// « Toutes les fratries » ouvre aussi les enfants des générations Y, Z et Alpha : les cousins, neveux et nièces. Un frère ou une sœur s'ouvre
// si la rangée de ses enfants est de ces générations, ou si l'un d'eux est né depuis 1981 ; plus haut, les branches restent à ouvrir une à une.
// À appeler quand le centre ou les fratries changent ; ensuite chaque branche se referme par son « − ».
const JEUNES = 1981; // début de la génération Y
function jeunes(c, deja) {
  if (!fratries) return [];
  let med = null;
  const rangee = (g, L) => { med ||= medianes(L.nodes); return med.get(g)?.y ?? (med.has(g - 1) ? med.get(g - 1).y + 30 : 0); };
  const annee = id => ANNEES.get(id)?.annee ?? anneeId(id) ?? 0;
  return branchesC(c, { ouverts: deja, toutDeplie }, (n, L) => { const enfants = (unionsDe.get(n.id) || []).flatMap(enfantsU);
    return enfants.length > 0 && (rangee(n.g + 1, L) >= JEUNES || enfants.some(e => annee(e) >= JEUNES)); });
}
function ouvrirJeunes() {
  const ids = jeunes(centre, ouverts); if (!ids.length) return;
  // Avant les branches déjà ouvertes à la main, qui gardent la priorité
  const avant = [...ouverts]; ouverts.clear(); [...ids.map(x => 'd:' + x), ...avant].forEach(x => ouverts.add(x));
}
// remplacer : le premier clic du double-clic a déjà noté une étape, le centrage la complète
function centrerSur(id, remplacer = false) {
  if (!P.has(id)) return;
  if (remplacer) noter(true);
  ouverts.clear(); centre = couplesFocus = id; ouvrirJeunes();
  reconstruire(id, () => cadrer(quatreDe(id)));
  ouvrirPersonne(id, false);
}
function deplier(cle, id) {
  // Frère ou sœur d'un ancêtre : la dernière branche ouverte prend le bord de l'arbre, celles qui n'y tiennent plus se referment.
  // Si un mariage entre parents l'empêche de s'ouvrir là, l'arbre se centre sur la personne.
  // Sur la ligne vers « Qui es-tu ? », la place manque pour ouvrir une branche : l'arbre se centre aussi sur la personne.
  const { refuses } = disposerC(centre, { ouverts: new Set([...ouverts, cle]), toutDeplie, fratries, ligne: LC.ligne });
  if (LC.nodes.some(n => n.id === id && n.ligne && !n.copie)) return centrerSur(id);
  if (cle[0] === 'd' && refuses.includes(id)) return centrerSur(id);
  ouverts.add(cle); refuses.forEach(x => ouverts.delete('d:' + x)); noter(true);
  reconstruire(id, () => {
    // Jusqu'à trois générations de la branche, tant que les prénoms restent lisibles ; trop large, l'arbre reste où il est
    const n = LC.nodes.find(x => x.id === id);
    for (const prof of [3, 2, 1]) {
      const nv = [n];
      (function f(m, d) { if (!d) return; for (const l of LC.links) { if (cle[0] === 'a' && l.kids.includes(m)) l.par.forEach(p => { nv.push(p); f(p, d - 1); }); if (cle[0] === 'd' && l.par.includes(m)) l.kids.forEach(k => { nv.push(k); f(k, d - 1); }); } })(n, prof);
      if (ajuste(boite(nv)) * F.pr >= LISIBLE) return cadrer(nv);
    }
    visible(id);
  });
}

// Refermer une branche : la personne reste au même endroit de l'écran ; ce qui était ouvert plus loin est oublié
function refermer(cle) {
  ouverts.delete(cle); oublierCaches(); noter(true);
  reconstruire(cle.slice(2), () => visible(cle.slice(2)));
}
function oublierCaches() { const vus = new Set(disposer(centre).nodes.map(n => n.id)); for (const x of [...ouverts]) if (!vus.has(x.slice(2))) ouverts.delete(x); }

// --- Branchements avec le reste du site ---
// Centrer l'arbre sur une personne (onglet Couples, « Revenir à toi », adresse #couples/person/…)
rendreCouples = id => {
  if (!P.has(id)) id = ancre;
  if (!zoneC.clientWidth) { centre = couplesFocus = centreUtile(id); return; }
  ouverts.clear(); centre = couplesFocus = centreUtile(id); ouvrirJeunes(); sel = voletId && P.has(voletId) ? voletId : null; selU = unionId;
  if (sel && sel !== id && !disposer(centre).nodes.some(n => n.id === sel)) sel = null;
  construire(); cadrer(quatreDe(sel || id));
};
etatC = () => ({ c: centre, o: [...ouverts], d: toutDeplie, f: fratries });
// Revenir à une étape : même centre, mêmes branches dépliées (d : toutes les générations, f : toutes les fratries) ; la sélection est rétablie ensuite par restaurer()
restaurerC = ({ c, o = [], d = false, f = false, s }) => {
  if (LC && c === centre && d === toutDeplie && f === fratries && o.length === ouverts.size && o.every(x => ouverts.has(x))) return;
  ouverts.clear(); o.forEach(x => ouverts.add(x)); centre = couplesFocus = c; sel = selU = null;
  toutDeplie = d; fratries = f; majDeplier(); construire();
  if (d && !s) cadrer(LC.nodes); else cadrer(quatreDe(s?.t === 'p' && LC.nodes.some(n => n.id === s.id) ? s.id : c));
};
ouvrirC = id => { if (centreUtile(id) !== centre || !LC) rendreCouples(id); ouvrirPersonne(id, false); };
// Appelé par ouvrirPersonne en vue Couples : sélectionner (si la personne est affichée), sinon recentrer l'arbre sur elle
let voletEtait = false;
// Appelé par ouvrirUnion : le mariage prend la place de la personne choisie ; si aucun des mariés n'est affiché, l'arbre va à l'un d'eux
selectionUC = uid => {
  const cs = UNIONS.get(uid).conjoints.filter(x => P.has(x)); sel = null; selU = uid;
  if (cs.length && !(LC && LC.nodes.some(n => cs.includes(n.id)))) { ouverts.clear(); centre = couplesFocus = centreUtile(cs[0]); ouvrirJeunes(); construire(); cadrer(quatreDe(cs[0])); }
  else if (LC) { tracer(); setTimeout(() => unionVisible(uid), 30); }
};
selectionC = id => {
  selU = null;
  if (!LC || !LC.nodes.some(n => n.id === id)) { ouverts.clear(); centre = couplesFocus = centreUtile(id); ouvrirJeunes(); sel = id; construire(); cadrer(quatreDe(id)); }
  else { sel = id; tracer(); }
  // La fiche vient de s'ouvrir : sur téléphone elle couvre le bas, on recadre les quatre générations au-dessus
  const ouvert = document.body.classList.contains('volet-ouvert') || volet.classList.contains('ouvert');
  if (tel() && !voletEtait) setTimeout(() => cadrer(quatreDe(id)), 30); else setTimeout(() => visible(id), 30);
  voletEtait = true;
  return ouvert;
};
// La fiche se ferme : plus de lignée en valeur ; l'arbre reste où il est
apresVoletC = () => {
  if (!LC) return;
  sel = selU = null; voletEtait = false; tracer(); effacerBranche();
};
// Double-clic sur une tuile : reconnu au temps et à l'endroit, pas à l'élément. Le premier clic ouvre la fiche,
// l'arbre glisse et ses tuiles sont recréées : le second clic tombe souvent sur une autre tuile, ou dans le vide.
// De même dans le vide (d.vide) : le premier clic ferme la fiche et l'arbre se recadre.
vue.addEventListener('click', e => {
  const d = dernierClic; dernierClic = null;
  if (!d || !e.detail || e.timeStamp - d.t > DOUBLE_MS || Math.hypot(e.clientX - d.x, e.clientY - d.y) > CLIC_PX) return;
  e.stopPropagation(); clearTimeout(deselDiff); if (d.vide) revenirDepart(d.fermee); else if (d.id === centre || aCentrer(d.id)) centrerSur(d.id, d.nouveau);
}, true);
// Double-clic dans le vide : retour à la personne choisie à l'accueil, arbre replié ; si on y est déjà, on déplie tout.
// Si le premier clic a fermé une fiche, il a déjà noté une étape : on la complète
function revenirDepart(remplacer) {
  if (!toutDeplie && !fratries && centre === centreUtile(ancre) && !ouverts.size) {
    // Fiche fermée par le premier clic : la zone s'est élargie, on évite le recadrage différé sur quatre générations
    clearTimeout(attente); aRecadrer = false; dimsAvant = `${zoneC.clientWidth}x${zoneC.clientHeight}`;
    return basculerTout();
  }
  toutDeplie = fratries = false; majDeplier(); rendreCouples(ancre); noter(remplacer);
}
// Clic dans le vide (pas un glisser) : on désélectionne
let appui = null;
vue.addEventListener('pointerdown', e => appui = [e.clientX, e.clientY]);
vue.addEventListener('click', e => { if (modeVue !== 'couples' || e.target.closest('button') || !appui || Math.hypot(e.clientX - appui[0], e.clientY - appui[1]) > CLIC_PX) return;
  const fermee = !!(voletId || unionId);
  if (e.detail) dernierClic = { vide: true, fermee, t: e.timeStamp, x: e.clientX, y: e.clientY };
  if (fermee) fermerVolet(); });
function majDeplier() {
  etatDeplier(ctl, 'deplier', toutDeplie, trad('Toutes les générations'), toutDeplie ? trad('Replier les générations') : trad('Afficher toutes les générations connues'));
  etatDeplier(ctl, 'fratries', fratries, trad('Toutes les fratries'), fratries ? trad('Replier les frères et sœurs') : trad('Afficher les frères et sœurs de chaque ancêtre, et les cousins des générations Y, Z et Alpha'));
}
// On déplie ou replie l'arbre en cours, sans changer son centre
function basculerTout() {
  const libre = !volet.classList.contains('ouvert');
  toutDeplie = !toutDeplie; if (!toutDeplie) { ouverts.clear(); ouvrirJeunes(); }
  majDeplier(); construire();
  cadrer(libre && !toutDeplie ? quatreDe(centre) : LC.nodes);
  noter(true); // déplier sur place complète l'étape en cours
}
// Frères et sœurs de chaque ancêtre affiché (oncles, tantes, grands-oncles…), avec les enfants des générations récentes ; gardé quand on change de centre
function basculerFratriesC() {
  const libre = !volet.classList.contains('ouvert');
  fratries = !fratries;
  if (fratries) ouvrirJeunes();
  else { // tout se replie, les branches des frères et sœurs du centre (toujours affichés) comprises
    const u = parentsU.get(centre); if (u) enfantsU(u).forEach(x => { if (x !== centre) ouverts.delete('d:' + x); });
    oublierCaches(); }
  majDeplier(); construire();
  cadrer(libre && !fratries && !toutDeplie ? quatreDe(centre) : LC.nodes);
  noter(true);
}
// Vue de départ : arbre de la racine, replié
departC = () => { toutDeplie = fratries = false; majDeplier(); rendreCouples(racine); };
ctl.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !LC) return;
  const a = b.dataset.a;
  if (a === 'plus') aller(zoomC.scaleBy, 1.4);
  else if (a === 'moins') aller(zoomC.scaleBy, 1 / 1.4);
  else if (a === 'recentrer') cadrer(quatreDe(choisi()));
  else if (a === 'tout') cadrer(LC.nodes);
  else if (a === 'deplier') basculerTout();
  else if (a === 'fratries') basculerFratriesC();
  else if (a === 'moi') { fermerVolet(); rendreCouples(ancre); }
  else if (a === 'depart') vueDepart();
});
majMoiC = () => { etatMoi(ctl, trad('Vue de départ : l\'arbre de {0}', PARENTE.prenom(racine)));
  // Une autre personne à « Qui es-tu ? » : la ligne change
  if (LC && modeVue === 'couples') { construire(); cadrer(quatreDe(centre)); } else LC = null; };
majDeplier();
majMoiC();
// La place change. Fenêtre redimensionnée, ou fiche ouverte ou fermée juste après un cadrage (Départ, centrer sur…) :
// tailles recalculées, quatre générations recadrées. Fiche ouverte ou fermée en naviguant : l'arbre ne bouge pas,
// sauf pour garder à l'écran la personne ou le mariage que l'on vient de choisir.
let attente, dimsAvant = '', fenetreAvant = 0, aRecadrer = false;
new ResizeObserver(() => {
  if (modeVue !== 'couples' || !zoneC.clientWidth || !centre) return;
  const d = `${zoneC.clientWidth}x${zoneC.clientHeight}`; if (d === dimsAvant) return; dimsAvant = d;
  aRecadrer ||= !LC || innerWidth !== fenetreAvant || performance.now() - cadreA < 300; fenetreAvant = innerWidth;
  clearTimeout(attente); attente = setTimeout(() => {
    const recadrer = aRecadrer; aRecadrer = false;
    if (recadrer) { construire(); cadrer(quatreDe(choisi())); return; }
    appliquer(); if (voletId) visible(voletId); else if (unionId) unionVisible(unionId);
  }, 120);
}).observe(zoneC);
document.fonts?.ready.then(() => { if (modeVue === 'couples' && centre) { construire(); cadrer(quatreDe(choisi())); } });
// Clavier : ↑ parents, ↓ enfants, ← → voisins de la rangée, Entrée centre l'arbre sur la personne choisie
document.addEventListener('keydown', e => {
  if (modeVue !== 'couples' || !LC || e.altKey || e.ctrlKey || e.metaKey) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
  const n = LC.nodes.find(m => m.id === choisi()); if (!n) return;
  if (e.key === 'Enter' && sel && aCentrer(sel) && document.activeElement?.classList.contains('sel')) { e.preventDefault(); return centrerSur(sel); }
  let c = null;
  if (e.key === 'ArrowUp') c = LC.parentLien.get(n.k)?.par[0];
  else if (e.key === 'ArrowDown') c = LC.links.find(l => l.par.includes(n) && l.kids.length)?.kids[0];
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const r = LC.nodes.filter(m => m.g === n.g).sort((a, b) => a.s - b.s); c = r[r.indexOf(n) + (e.key === 'ArrowLeft' ? -1 : 1)]; }
  else return;
  e.preventDefault();
  if (c) { ouvrirPersonne(c.id, false); tuiles.querySelector(`.vc-t[data-k="${c.k}"]`)?.focus({ preventScroll: true }); }
});
}

// Plan : ↑ parent dans la même branche (à la tête de branche, le parent de l'autre famille), ↓ enfant sur le plan,
// ← → conjoint placé de ce côté ; la fiche, le cadrage et la branche mise en valeur suivent
document.addEventListener('keydown', e => {
  if (modeVue !== 'plan' || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
  e.preventDefault();
  const s = voletId && (S.get(voletId) || FR.get(voletId));
  let cible = null;
  if (!s) {
    // Rien de sélectionné sur le plan : on entre par la branche en valeur (↓ sa tête, ↑ son dernier maillon), sinon par la racine
    const ms = focusFam ? st.filter(x => x.f === focusFam).sort((a, b) => a.y - b.y) : [];
    cible = ms.length ? (e.key === 'ArrowUp' ? ms[ms.length - 1] : ms[0]).id : racine;
  } else if (e.key === 'ArrowUp') {
    const ps = (parentsDe.get(s.id) || []).map(x => S.get(x)).filter(Boolean);
    cible = (ps.find(x => x.f === s.f) || ps[0])?.id;
  } else if (e.key === 'ArrowDown') {
    if (!s.frat) cible = (enfantsDe.get(s.id) || []).find(x => S.has(x));
  } else {
    const sg = e.key === 'ArrowLeft' ? -1 : 1;
    const cs = D.unions.filter(u => u.conjoints.includes(s.id)).flatMap(u => u.conjoints).filter(x => x !== s.id && S.has(x)).map(x => S.get(x))
      .filter(x => Math.sign(x.x - s.x) === sg).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x));
    cible = cs[0]?.id;
  }
  if (cible && cible !== voletId) ouvrirPersonne(cible);
});

// --- Démarrage ---
document.getElementById('legende').innerHTML = `<span>${glyphe('F', 'var(--legF)', 12)}${trad('femme')}</span><span>${glyphe('M', 'var(--legM)', 12)}${trad('homme')}</span><span><svg width="22" height="8"><path d="M1,4H21" stroke="#5b6570" stroke-width="2" stroke-dasharray="4 3"/></svg>${trad('frères et sœurs')}</span><span><svg width="22" height="8"><path d="M2,4H20" stroke="#5b6570" stroke-width="2.6" stroke-linecap="round"/></svg>${trad('couple')}</span><span title="${trad('Aucune date de naissance : année calculée d\'après la famille')}"><svg width="12" height="12" viewBox="-8 -8 16 16"><path d="${forme('M', 6)}" fill="#fff" stroke="#5b6570" stroke-width="2.4" stroke-dasharray="2.4 1.8"/></svg><span class="date estime">≈</span>${trad('année estimée')}</span><span title="${trad('Vrai doute : contradiction, rattachement ou filiation non prouvés')}"><b class="doute">?</b>${trad('à vérifier')}</span>`;
// --- Informations de l'en-tête : combien (en gras), puis l'étendue. Même construction partout, selon la vue et la sélection ---
const pluriel = (n, un, des = un + 's') => `${n} ${tradN(n, un, des)}`;
// Année en toutes lettres pour une phrase : « 1738 environ », « avant 1700 »
const anPhrase = d => ({ '~': trad('{0} environ', d.y), '<': trad('avant {0}', d.y), '>': trad('après {0}', d.y) }[d.q] || String(d.y));
const lueDe = p => lireDate(p.naissance) || lireDate(p.bapteme);
const plusAncienne = ps => ps.map(lueDe).filter(Boolean).sort((a, b) => a.y - b.y)[0];
function ascendance(id) {
  const g = new Map();
  (function monter(x, n) { for (const q of parentsDe.get(x) || []) if (P.has(q) && (g.get(q) || 0) < n) { g.set(q, n); monter(q, n + 1); } })(id, 1);
  const d = plusAncienne([...g.keys()].map(x => P.get(x)));
  return { n: g.size, generations: Math.max(0, ...g.values()), depuis: d ? anPhrase(d) : '' };
}
function infosEntete() {
  const s = selActu, p = s?.t === 'p' ? P.get(s.id) : null;
  if (s?.t === 'f') {
    const m = st.filter(x => x.f === s.id), ys = m.map(x => ({ y: annee.get(x.id), sur: lueDe(x.p) && !lueDe(x.p).q })).filter(x => x.y).sort((a, b) => a.y - b.y);
    const dit = x => x.y + (x.sur ? '' : ` ${trad('environ')}`);
    return [`${pluriel(m.length, 'ancêtre')} ${cap(s.id)}`, ys.length > 1 ? trad('de {0} à {1}', dit(ys[0]), dit(ys[ys.length - 1])) : ys.length ? dit(ys[0]) : ''];
  }
  if (modeVue === 'carte') {
    if (masque(p)) return [trad('Personne vivante'), trad('lieux non affichés')];
    if (p) {
      const ls = new Set([p.naissance, p.bapteme, p.deces, p.inhumation, ...(p.evenements || []), ...D.unions.filter(u => u.conjoints.includes(p.id)).map(u => u.mariage)].map(e => e?.lieu).filter(l => l && geo(l)));
      const a = lueDe(p), b = lireDate(p.deces) || lireDate(p.inhumation);
      const qui = ` ${deNom(PARENTE.prenom(p.id))}`;
      return [ls.size ? `${pluriel(ls.size, 'lieu de vie', 'lieux de vie')}${qui}` : trad('Aucun lieu connu pour {0}', PARENTE.prenom(p.id)), a && b ? trad('de {0} à {1}', anPhrase(a), anPhrase(b)) : a ? trad('naissance : {0}', anPhrase(a)) : ''];
    }
    const ls = Object.keys(D.lieux).filter(geo);
    return [pluriel(ls.length, 'lieu', 'lieux'), trad('dans {0}', pluriel(new Set(ls.map(l => D.lieux[l].pays).filter(Boolean)).size, 'pays', 'pays'))];
  }
  // La personne est toujours nommée ; vue Couples sans fiche ouverte : celle au centre de l'arbre
  const q = p || (modeVue === 'couples' ? P.get(etatC().c || ancre) : null);
  if (q) {
    const a = ascendance(q.id), qui = ` ${deNom(PARENTE.prenom(q.id))}`;
    return a.n ? [`${pluriel(a.n, 'ancêtre')}${qui}`, `${trad('sur {0}', pluriel(a.generations, 'génération'))}${a.depuis ? trad(', depuis {0}', a.depuis) : ''}`] : [`${trad('Aucun ancêtre connu')}${qui}`, ''];
  }
  const d = plusAncienne(st.map(x => x.p));
  return [tradN(st.length, '{0} personne sur le plan', '{0} personnes sur le plan', st.length), `${tradN(new Set(st.map(x => x.f)).size, '{0} famille', '{0} familles', new Set(st.map(x => x.f)).size)}${d ? trad(', depuis {0}', anPhrase(d)) : ''}`];
}
let attenteInfos = null;
function majInfos() {
  clearTimeout(attenteInfos);
  attenteInfos = setTimeout(() => { const z = document.getElementById('infos'); if (!z) return; const [b, t] = infosEntete(), h = `<b>${esc(b)}</b>${t ? ` <span>${esc(t).replace(/, depuis .+$/, '<i>$&</i>')}</span>` : ''}`; if (z.innerHTML !== h) z.innerHTML = h; }, 0);
}
majInfos();
// --- Barre du plan ---
document.getElementById('mini').insertAdjacentHTML('beforebegin', barreZoom('ctl-plan', trad('Zoom du plan'), trad('Remettre la dernière fiche ouverte au milieu (ou clic dans le vide)'), trad('Voir tout le plan (ou double-clic dans le vide, qui ferme aussi la fiche)')));
document.querySelectorAll('#ctl-plan [data-a="depart"], #ctl-plan [data-a="deplier"]').forEach(b => b.remove());
const ctlP = document.getElementById('ctl-plan');
const fratriesOuvertes = () => st.every(s => cachees(s.id).every(x => FR.has(x)));
function majBarrePlan() {
  const o = fratriesOuvertes();
  etatDeplier(ctlP, 'fratries', o, trad('Toutes les fratries'), o ? trad('Replier les frères et sœurs') : trad('Afficher tous les frères et sœurs'));
  etatMoi(ctlP);
}
// Replier garde visibles la personne sélectionnée et celle du repère « Vous êtes ici »
function replierFratries() {
  deplies.clear(); const h = voletId && hotePlan(voletId); if (h) deplies.add(h);
  calculerFratries(); placerRepere();
}
function basculerFratries() {
  if (fratriesOuvertes()) replierFratries();
  else {
    // Une même fratrie n'est dépliée qu'une fois, même si deux de ses membres sont sur le plan
    const vus = new Set(FR.keys());
    for (const s of st) { const ids = cachees(s.id); if (ids.some(x => !vus.has(x))) { deplies.add(s.id); ids.forEach(x => vus.add(x)); } }
    calculerFratries();
  }
  if (voletId) ouvrirPersonne(voletId, false);
}
// Le point d'une personne au milieu de la place libre, au zoom des sélections (téléphone : zoomTel) ; hors du plan : la gare la plus proche
function centrerPlan(id) {
  const g = gareProche(id); if (!g) return cadrer(st);
  if (g.hote && !FR.has(g.gare)) { deplies.add(g.hote); calculerFratries(); }
  const s = S.get(g.gare) || FR.get(g.gare); viser(s.x, s.y, zoomTel() || 1.6);
}
// Recentrer : la fiche ouverte, sinon la dernière ouverte, sinon la personne choisie à l'accueil
function recentrerPlan() {
  const c = selActu && selActu.t !== 'l' ? selActu : selAvant;
  if (c?.t === 'p' && P.has(c.id)) return centrerPlan(c.id);
  if (c?.t === 'u') { const ga = (UNIONS.get(c.id)?.conjoints || []).map(x => S.get(x)).filter(Boolean); if (ga.length) return viserCouple(ga); }
  if (c?.t === 'f' && brancheF) return cadrer(brancheF);
  centrerPlan(ancre);
}
ctlP.addEventListener('click', e => {
  const a = e.target.closest('button')?.dataset.a, duree = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300;
  if (a === 'plus' || a === 'moins') svg.transition().duration(duree).call(zoom.scaleBy, a === 'plus' ? 1.4 : 1 / 1.4);
  else if (a === 'recentrer') recentrerPlan();
  else if (a === 'tout') cadrer(st);
  else if (a === 'fratries') basculerFratries();
  else if (a === 'moi') { fermerVolet(); fermerFamille(); couplesFocus = ancre; selAvant = { t: 'p', id: ancre }; centrerPlan(ancre); }
});
majBarrePlan();
svg.call(zoom.transform, d3.zoomIdentity);
// Cadrage de départ : autour de la personne choisie à l'accueil (son repère), sinon de la racine
placerRepere();
{ const g0 = repere ? repere.gare : racine, base = S.has(g0) ? g0 : FR.get(g0)?.de || racine;
  if (innerWidth <= 760) {
    // Téléphone : la ligne de la personne (même famille), ses parents et son repère
    const fr0 = (S.get(g0) || FR.get(g0) || S.get(racine)).f;
    const ligne = st.filter(s => s.f === fr0 || s.id === base || (parentsDe.get(base) || []).includes(s.id)); if (FR.has(g0)) ligne.push(FR.get(g0));
    cadrer(ligne, 0);
  } else cadrer(repere ? garesDepart() : st, 0); }
// Adresse d'une étape (lien partagé, page rechargée) : on la rouvre ; sinon l'état de départ devient la première étape
// (l'état gardé par le navigateur, s'il correspond à l'adresse, dit aussi le centre de l'arbre)
{ const h0 = history.state, e0 = h0?.v && adresse(h0) === location.hash ? h0 : lireAdresse(location.hash); if (e0) restaurer(e0); history.replaceState(etatActu(), '', e0 ? adresse(etatActu()) : location.pathname + location.search); }
addEventListener('resize', () => etiquettes(d3.zoomTransform(svg.node())));

// --- Accueil « Qui es-tu ? » : à la première visite (sans adresse d'étape), puis par la pastille de l'en-tête ---
// (créée ici si une ancienne page index.html, gardée en cache, ne l'a pas encore)
const pastilleMoi = document.getElementById('moi') || (() => { const b = document.createElement('button'); b.type = 'button'; b.id = 'moi'; b.className = 'moi';
  document.querySelector('.bar').insertBefore(b, document.querySelector('.bar .rech')); return b; })();
function majPastille() {
  const p = moi?.id && P.get(moi.id);
  // Le prénom en entier ; sur téléphone, son initiale dans la forme et la couleur de sa gare (nom complet pour les lecteurs d'écran)
  const pr = p ? PARENTE.prenom(p.id) : '';
  pastilleMoi.innerHTML = p ? `${glyphe(p.sexe, couleur(fam(p)), 11, true)}<span class="moi-nom">${esc(pr)}</span><b class="moi-ini" aria-hidden="true">${esc(pr.charAt(0))}</b>` : `<span class="moi-nom">${trad('Qui es-tu ?')}</span><b class="moi-ini" aria-hidden="true">?</b>`;
  pastilleMoi.style.setProperty('--k', p ? couleur(fam(p)) : 'var(--encre)'); pastilleMoi.dataset.sexe = p?.sexe || '';
  pastilleMoi.classList.toggle('avec', !!p);
  pastilleMoi.title = p ? trad('{0} : {1}. Changer de personne', moi.tu ? trad('Toi') : trad('Depuis'), PARENTE.prenom(p.id)) : trad('Te situer dans l\'arbre');
}
function choisirMoi(m) {
  if (LI.actif) fermerVolet();
  moi = m; garderMoi(m);
  appliquerMoi(); portee = 'ancetres'; paysOuvert = null; majPastille(); fermerAccueil(); placerRepere();
  majMoiC?.(); majBarrePlan(); majInfos();
  // Point de départ : la fiche de la personne choisie, ses branches en valeur sur le plan
  if (m.id) { fermerFamille(); ouvrirPersonne(m.id); } else if (voletId) ouvrirPersonne(voletId, false);
  else rendreCarte();
}
let accueil = null;
function ouvrirAccueil() {
  if (accueil) return;
  // Le lien sans sa précision après la virgule (« Époux de Nora », pas « Époux de Nora, sœur de Camille ») : il tient toujours dans sa case.
  // Sa fin (« de Camille », « de l'arbre ») passe à la ligne sur téléphone, et disparaît quand la hauteur manque (style)
  const lienV = p => { const t = p.id === racine ? trad('Auteur de l\'arbre') : maj1(PARENTE.lien(racine, p.id)?.phrase || '').split(',')[0], [, d, f] = t.match(/^(\S+)( .+)?$/) || [, t]; return esc(d) + (f ? `<span class="de">${esc(f)}</span>` : ''); };
  const carteV = p => { const c = p.id === PIVOT ? '#18212b' : couleur(fam(p));
    return `<button type="button" class="qui" data-moi="${p.id}" style="--k:${c}"${moi?.id === p.id ? ' aria-current="true"' : ''}>${glyphe(p.sexe, c, 18, p.id === PIVOT)}<b${(p.prenom || '').length > 9 ? ' class="long"' : ''}>${esc(p.prenom || '')}</b><span class="qui-nom">${p.nom ? cap(p.nom) : ''}</span><small>${lienV(p)}</small></button>`; };
  const rang = ids => { const col = Math.min(3, ids.length); return `<div class="acc-rang" style="--col:${col};--lig:${Math.ceil(ids.length / col)}">${ids.map(x => carteV(P.get(x))).join('')}</div>`; };
  const nbFam = new Set(D.personnes.map(fam)).size;
  accueil = document.createElement('div');
  accueil.id = 'accueil'; accueil.setAttribute('role', 'dialog'); accueil.setAttribute('aria-modal', 'true'); accueil.setAttribute('aria-labelledby', 'acc-titre');
  accueil.innerHTML = `<div class="acc-boite">
    <div class="acc-tete">
      <button type="button" class="acc-fermer" aria-label="${trad('Fermer')}"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12"/></svg></button>
      <p class="acc-fam">${titreFamilles(D)}</p>
      <p class="acc-sous">${compter(D.personnes.length, nbFam)}<span class="acc-haut">${D.meta.sousTitre ? `. ${esc(D.meta.sousTitre)}` : ''}</span></p>
      <h2 id="acc-titre">${trad('Qui es-tu ?')}</h2>
      <p class="acc-expl">${trad('Choisis ton prénom : chaque fiche te dira son lien avec toi, par exemple')} <span style="white-space:nowrap">${trad('« ton arrière-grand-père »')}</span>.</p>
    </div>
    <div class="acc-noms">${generationsProches(D).map(([t, ids]) => `<h3>${t}</h3>${rang(ids)}`).join('')}</div>
    <div class="acc-pied">
      <p class="acc-aide"><label for="acc-q">${trad('Pas dans la liste ?')}</label> ${trad('Cherche-toi, ou choisis un parent, un ancêtre.')}</p>
      <div class="acc-combo"><input type="search" id="acc-q" role="combobox" aria-expanded="false" aria-controls="acc-res" aria-autocomplete="list" placeholder="${trad('Prénom ou nom')}" autocomplete="off" spellcheck="false" aria-label="${trad('Chercher une personne de l\'arbre')}"><ul id="acc-res" role="listbox" aria-label="${trad('Personnes trouvées')}" hidden></ul></div>
      <button type="button" class="acc-visite">${trad('Juste visiter')}</button>
      <p class="acc-vie">${trad('Ton choix reste sur cet appareil')}<span class="acc-mi">${trad(', rien n\'est envoyé. Tu peux le changer en haut de l\'écran')}</span>.</p>
    </div>
  </div>`;
  document.body.appendChild(accueil); document.body.classList.add('accueil-ouvert');
  // Le clavier reste dans l'accueil (les flèches ne déplacent pas le plan derrière)
  const boite = accueil.querySelector('.acc-boite'), aq = accueil.querySelector('#acc-q'), ar = accueil.querySelector('#acc-res');
  // Recherche : une liste flottante, au-dessus ou en dessous du champ selon la place visible (clavier du téléphone déduit).
  // Rien d'autre ne bouge dans la fenêtre. Clavier : flèches, Entrée, Échap (ferme la liste, puis la fenêtre).
  let actif = -1;
  const placer = () => {
    if (ar.hidden) return;
    const v = window.visualViewport, haut = v ? v.offsetTop : 0, bas = v ? haut + v.height : innerHeight, c = aq.getBoundingClientRect(), b = boite.getBoundingClientRect();
    const dessus = c.top - Math.max(haut, b.top) - 14, dessous = Math.min(bas, b.bottom) - c.bottom - 14, enHaut = dessous < 230 && dessus > dessous; // 230 px : cinq noms ; le côté ne dépend pas du nombre de résultats
    ar.classList.toggle('en-haut', enHaut); ar.style.maxHeight = `${Math.max(48, enHaut ? dessus : dessous)}px`; ar.style.width = `${Math.min(420, b.right - c.left - 14)}px`;
  };
  const fermerListe = () => { ar.hidden = true; ar.innerHTML = ''; actif = -1; aq.setAttribute('aria-expanded', 'false'); aq.removeAttribute('aria-activedescendant'); };
  const viser = i => { const o = [...ar.querySelectorAll('[data-via]')]; if (!o.length) return; actif = (i + o.length) % o.length;
    o.forEach((e, j) => e.setAttribute('aria-selected', j === actif)); aq.setAttribute('aria-activedescendant', o[actif].id); o[actif].scrollIntoView({ block: 'nearest' }); };
  aq.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); viser(e.key === 'ArrowDown' ? actif + 1 : actif < 0 ? -1 : actif - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); ar.querySelectorAll('[data-via]')[Math.max(0, actif)]?.click(); }
  };
  // La liste reste ouverte si le téléphone replie son clavier ; elle se ferme en touchant ailleurs ou en passant au bouton suivant
  aq.onfocus = () => { if (aq.value.trim() && ar.hidden) aq.oninput(); };
  aq.onblur = e => { if (e.relatedTarget) fermerListe(); };
  accueil.addEventListener('pointerdown', e => { if (!e.target.closest('.acc-combo')) fermerListe(); });
  ar.onmousedown = e => e.preventDefault(); // le champ garde le curseur pendant le clic
  const suivi = new AbortController();
  for (const t of ['resize', 'scroll']) window.visualViewport?.addEventListener(t, placer, { signal: suivi.signal });
  addEventListener('resize', placer, { signal: suivi.signal });
  accueil.fin = () => suivi.abort();
  accueil.addEventListener('keydown', e => { if (e.key === 'Escape') { if (ar.hidden) fermerAccueil(); else { e.preventDefault(); fermerListe(); } } e.stopPropagation(); });
  accueil.querySelector('.acc-fermer').onclick = fermerAccueil;
  accueil.addEventListener('click', e => { if (e.target === accueil) fermerAccueil(); });
  accueil.querySelectorAll('[data-moi]').forEach(b => b.onclick = () => choisirMoi({ id: b.dataset.moi, tu: true }));
  accueil.querySelector('.acc-visite').onclick = () => choisirMoi({ visite: true });
  aq.oninput = () => {
    const v = sansAccent(aq.value.trim()); if (!v) { fermerListe(); return; }
    const t = trouver(D.personnes, v, p => [p.prenom, masque(p) ? '' : p.autresPrenoms, p.nom, p.surnom, fam(p)]).slice(0, 8);
    actif = -1; aq.removeAttribute('aria-activedescendant'); aq.setAttribute('aria-expanded', 'true'); ar.hidden = false;
    ar.innerHTML = t.map((p, i) => `<li role="option" id="acc-o${i}" aria-selected="false" data-via="${p.id}" style="--k:${couleur(fam(p))}">${glyphe(p.sexe, couleur(fam(p)), 12)}<b>${esc(nom(p))}</b><small>${md(naisTxt(p)) || (p.vivant ? accord(p, trad('vivant'), trad('vivante'), trad('vivant·e')) : '')}</small></li>`).join('') || `<li class="rien">${trad('Aucun nom trouvé')}</li>`;
    ar.scrollTop = 0; placer();
    ar.querySelectorAll('[data-via]').forEach(b => b.onclick = () => choisirMoi({ id: b.dataset.via, tu: !!P.get(b.dataset.via).vivant }));
  };
  (accueil.querySelector('.qui[aria-current]') || accueil.querySelector('.qui'))?.focus({ preventScroll: true });
}
function fermerAccueil() { if (!accueil) return; accueil.fin(); accueil.remove(); accueil = null; document.body.classList.remove('accueil-ouvert'); pastilleMoi.focus({ preventScroll: true }); setTimeout(() => visite?.proposer(), 0); }
pastilleMoi.onclick = ouvrirAccueil;
majPastille();
// --- Visite guidée (js/visite.js) : sur deux ancêtres décédés du plan, les plus proches de la personne choisie ---
function ancetresVisite() {
  const out = [], file = [ancre], vus = new Set(), bon = id => S.has(id) && !P.get(id).vivant && P.get(id).prenom;
  while (file.length) { const x = file.shift(); if (vus.has(x)) continue; vus.add(x); if (bon(x)) out.push(x); file.push(...(parentsDe.get(x) || [])); }
  for (const s of st) if (bon(s.id) && !vus.has(s.id)) out.push(s.id);
  return [out[0], out.find(x => PARENTE.prenom(x) !== PARENTE.prenom(out[0]))];
}
visite = creerVisite({
  exemples: ancetresVisite, prenom: id => PARENTE.prenom(id), vue: () => modeVue, basculer, fiche: () => volet.classList.contains('ouvert'),
  ouvrir: id => ouvrirPersonne(id), fermer: fermerVolet, toutVoir: () => innerWidth > 760 ? cadrer(st) : centrerPlan(ancre), centrer: centrerPlan,
  gare: id => d3.selectAll('#plan .gare').filter(d => d.id === id).select('.pt').node(),
  chercher: id => { document.body.classList.add('cherche'); q.focus(); q.value = P.get(id).prenom; chercher(); if (!trouves.some(t => t.p?.id === id)) { q.value = nom(P.get(id)); chercher(); } },
  nomTrouve: id => P.get(id).prenom, finirRecherche: () => { q.value = ''; res.hidden = true; document.body.classList.remove('cherche'); q.blur(); },
  rangTrouve: id => trouves.findIndex(t => t.p?.id === id),
  mesurer: () => dispatchEvent(new Event('resize')),
  fin: () => { if (!moi) ouvrirAccueil(); },
});
// L'aide, l'accueil et la page de bienvenue ouvrent la visite par « tree?tour » ; l'adresse l'oublie, pour ne pas la rejouer
{ const u = new URL(location.href), demandee = u.searchParams.has('tour') || u.searchParams.has('visite');
  if (demandee) { u.searchParams.delete('tour'); u.searchParams.delete('visite'); history.replaceState(history.state, '', u); visite.lancer(); }
  else if (!moi && !lireAdresse(location.hash)) ouvrirAccueil(); else visite.proposer(); }
arriver();
