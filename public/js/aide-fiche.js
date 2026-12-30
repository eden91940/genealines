// Aide, onglet « La fiche » : la fiche d'une personne de la famille d'exemple (jamais un vivant), en réduction. Chaque partie se touche
// et s'explique ; sur ordinateur toutes les explications sont à côté, sur téléphone une seule à la fois, sous la fiche.
// Elles s'enchaînent seules, comme les étapes de « Je voudrais… », jusqu'au premier geste.
import { trad } from './langue.js';
import { destinataire } from './contact.js';
import { creerParente } from './parente.js';
import { trouverMoi } from './arbre.js';
import { photosDe } from './photos.js';
const ONGLETS = ['histoire', 'faits', 'famille', 'sources'];
// Clé, titre, ce qu'on y voit ou ce qu'elle fait ; de haut en bas de la fiche
const parties = admin => [
  ['lien', trad('Votre lien'), trad('Qui est cette personne pour toi, en toutes lettres.')],
  ['nom', trad('Son nom, ses parents'), trad('Touche le nom d\'un parent pour ouvrir sa fiche.')],
  ['vie', trad('Sa vie en bref'), trad('Naissance, mort, métier. « ≈ » : année estimée.')],
  ['histoire', trad('Histoire'), trad('Ses récits, ses photos et les notes de recherche.')],
  ['faits', trad('Faits'), trad('Sa vie, année par année. Touche un lieu pour le voir sur la carte.')],
  ['famille', trad('Famille'), trad('Mariages, enfants, frères et sœurs. Touche un nom pour ouvrir sa fiche.')],
  ['sources', trad('Sources'), trad('Les actes et documents d\'où vient chaque information.')],
  ['vues', trad('Voir sur'), trad('La même personne dans une autre vue de l\'arbre.')],
  ['ecrire', trad('L\'enveloppe'), trad('Écrire à {0} : un souvenir, une photo, une correction.', admin)],
  ['fermer', trad('La croix'), trad('Fermer la fiche et retrouver l\'arbre.')],
];
// La plus parlante : un récit, un métier, une mort connue, une photo ; toujours quelqu'un dont les parents sont dans l'exemple
function choisirFiche(F) {
  const note = p => 4 * !!p.anecdotes?.length + 3 * !!p.profession + 2 * !!p.deces?.date + 2 * !!p.photos?.length + !!p.naissance?.acte;
  return F.couples.filter(c => c.vers).map(c => F.gens.find(g => g.id === c.vers).p).sort((a, b) => note(b) - note(a))[0];
}
export async function afficherFiche(pan, D, F, { rythme, esc, ic, I, cap, annee, couleur, fam }) {
  const PARTIES = parties(destinataire(D)), p = choisirFiche(F), qui = id => F.gens.find(g => g.id === id)?.p, c = couleur(fam(p)), nom = x => `${x.prenom || ''} ${cap(x.nom || '')}`.trim();
  const parents = F.couples.find(x => x.vers === p.id).de.map(qui), u = F.couples.find(x => x.de.includes(p.id)), proches = [...u.de.filter(x => x !== p.id), ...(u.vers ? [u.vers] : [])].map(qui);
  const m = await trouverMoi(D); if (!pan.classList.contains('fiche')) return;   // un autre onglet a été choisi entre-temps
  const moi = D.personnes.some(x => x.id === m?.id) ? m : null, lien = creerParente(D).lien(moi?.id || D.meta.racine, p.id, { tu: !!moi?.tu })?.phrase || trad('Ligne {0}', cap(fam(p)));
  const lieu = e => D.lieux[e?.lieu]?.nom || '', nais = p.naissance?.date ? p.naissance : p.bapteme, photo = photosDe(p)[0];
  const metier = (p.profession || '').split(/[;,(]/)[0].trim();
  const G = x => `<i class="g ${x.sexe === 'F' ? 'f' : ''}" style="--c:${couleur(fam(x))}"></i>`, traits = '<span class="tr"></span><span class="tr"></span><span class="tr court"></span>';
  const rep = (t, e) => `<span><small>${t}</small><b>${esc(annee(e)) || trad('inconnue')}</b>${lieu(e) ? `<em>${esc(lieu(e))}</em>` : ''}</span>`;
  const faits = [[trad('Naissance'), nais], [trad('Mariage'), u.u.mariage], [trad('Décès'), p.deces]].filter(([, e]) => annee(e));
  const PAN = {
    histoire: `<strong>${esc(p.anecdotes?.[0]?.titre || trad('Notes de recherche'))}</strong>${traits}`,
    faits: faits.map(([t, e]) => `<span class="ft"><small>${esc(annee(e))}</small><span><b>${t}</b>${lieu(e) ? ` ·\u00a0 <u>${esc(lieu(e))}</u>` : ''}</span></span>`).join(''),
    famille: proches.map(x => `<span class="pu">${G(x)}${esc(nom(x))}</span>`).join(''),
    sources: faits.slice(0, 2).map(([t]) => `<span class="so"><b>${t}</b><span class="tr"></span><u>${trad('voir')}</u></span>`).join(''),
  };
  const T = Object.fromEntries(PARTIES.map(([k, t]) => [k, t])), z = (k, html, cls = '') => `<button type="button" class="z-${k} ${cls}" data-z="${k}" aria-label="${T[k]}">${html}</button>`;
  pan.innerHTML = `<div class="parties">${PARTIES.map(([k, t, d], n) => `<button type="button" data-z="${k}"><i class="num">${n + 1}</i><span><b>${t}</b><small>${esc(d)}</small></span>${ic('<path d="M9 5l7 7-7 7"/>', 18)}</button>`).join('')}</div>
    <div class="modele" style="--k:${c}">
      ${z('lien', `${G(p)}<span>${esc(lien)}</span>`)}${z('fermer', ic(I.croix, 16))}
      ${z('nom', `${photo ? `<img src="${esc(photo.fichier)}" alt="">` : ''}<span><strong>${esc(nom(p))}</strong><small>${trad('{0} de {1}', p.sexe === 'F' ? trad('Fille') : p.sexe === 'M' ? trad('Fils') : trad('Enfant'), parents.map(x => `<u>${esc(nom(x))}</u>`).join(` ${trad('et')} `))}</small></span>`)}
      ${z('vie', `${rep(trad('Naissance'), nais)}${rep(trad('Mort'), p.deces)}${metier ? `<span class="me"><small>${trad('Métier')}</small><b>${esc(metier[0].toUpperCase() + metier.slice(1))}</b></span>` : ''}`)}
      <div class="ong">${ONGLETS.map(k => z(k, T[k])).join('')}</div>
      <div class="pans" aria-hidden="true">${ONGLETS.map(k => `<div data-p="${k}">${PAN[k]}</div>`).join('')}</div>
      <div class="pie">${z('vues', `<span>${ic(I.couples, 16)}${trad('Couples')}</span><span>${ic(I.carte, 16)}${trad('Carte')}</span>`)}${z('ecrire', ic(I.enveloppe, 18))}</div>
    </div>
    <div class="legende"><h2><i class="num"></i><span></span></h2><p></p><button type="button" class="go suite" data-suite>${trad('Suivant')}</button><a class="go" href="arbre.html#plan/personne/${encodeURIComponent(p.id)}">${trad('Ouvrir cette fiche')}</a></div>`;
  let i = 0, minuteur = 0; const modele = pan.querySelector('.modele'), suivre = () => pan.querySelector('.modele .ici')?.scrollIntoView({ block: 'nearest' });
  // Au premier geste, l'enchaînement s'arrête ; les explications sont alors lues par les lecteurs d'écran
  const arreter = () => { clearInterval(minuteur); pan.querySelector('.legende p').setAttribute('aria-live', 'polite'); };
  const montrer = n => { i = n; const [k, t, d] = PARTIES[i], o = ONGLETS.includes(k) ? k : null;
    for (const b of pan.querySelectorAll('[data-z]')) { const on = b.dataset.z === k; b.setAttribute('aria-pressed', on); b.classList.toggle('ici', on && !!b.closest('.modele')); }
    // L'onglet reste ouvert quand on passe à une autre partie, comme dans l'arbre
    const ouvert = o || pan.dataset.ong || 'histoire'; pan.dataset.ong = ouvert;
    for (const b of pan.querySelectorAll('.ong button')) b.classList.toggle('on', b.dataset.z === ouvert);
    for (const x of pan.querySelectorAll('[data-p]')) x.classList.toggle('on', x.dataset.p === ouvert);
    pan.querySelector('.legende .num').textContent = i + 1; pan.querySelector('.legende h2 span').textContent = t; pan.querySelector('.legende p').textContent = d;
    pan.querySelector('.legende').classList.toggle('fin', i === PARTIES.length - 1); };
  delete pan.dataset.ong;
  pan.onclick = e => { const b = e.target.closest('[data-z],[data-suite]'); if (!b) return; arreter();
    if (b.dataset.z) return montrer(PARTIES.findIndex(x => x[0] === b.dataset.z));
    montrer(Math.min(PARTIES.length - 1, i + 1)); suivre(); };
  montrer(0);
  if (rythme) minuteur = setInterval(() => { if (!modele.isConnected) return clearInterval(minuteur); if (i === PARTIES.length - 1) pan.dataset.ong = 'histoire'; montrer((i + 1) % PARTIES.length); suivre(); }, rythme); else arreter();
}
