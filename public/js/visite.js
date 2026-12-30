// Visite guidée de l'arbre : cinq arrêts, sur les vrais boutons. Un cercle montre où toucher ; « Montre-moi » le fait à la place.
// Proposée une fois par appareil, sous l'arbre, sans rien cacher ; ensuite par l'aide (arbre.html?visite). Style : css/visite.css.
// a : ce que l'arbre prête (js/site.js), sans que la visite connaisse son fonctionnement.
import { trad } from './langue.js';
import { esc } from './texte.js';
const CLE = 'arbre.visite', ARRETS = 5;
let vueIci = false;                                           // navigation privée : le souvenir vaut pour cette page
const dejaVue = () => { try { return vueIci || !!localStorage.getItem(CLE); } catch { return vueIci; } };
const retenir = () => { vueIci = true; try { localStorage.setItem(CLE, '1'); } catch { /* navigation privée */ } };
const visible = e => { const r = e?.getBoundingClientRect(); return r && r.width && r.height ? r : null; };

export function creerVisite(a) {
  let boite = null, cercle = null, i = -1, boucle = 0;
  const q = document.getElementById('q'), res = document.getElementById('res'), loupe = document.getElementById('loupe');
  const bouton = v => document.querySelector(`#vue [data-v="${v}"]`), croix = () => document.querySelector('#volet.ouvert .fermer');
  const fermee = () => { if (a.fiche()) a.fermer(); }, sur = v => { if (a.vue() !== v) a.basculer(v); };
  const [un, deux] = a.exemples();
  // arret : où en est la ligne ; avant : met l'arbre dans l'état voulu ; cible : quoi entourer ; fini : le visiteur l'a fait
  const PAS = [
    { arret: 0, t: () => trad('Voici ta famille'), p: trad('Une couleur par famille, les plus anciens en haut.'), avant() { sur('plan'); fermee(); a.toutVoir(); } },
    { arret: 1, t: () => trad('Touche {0}', a.prenom(un)), p: trad('Un carré est un homme, un rond est une femme.'), avant() { sur('plan'); fermee(); a.centrer(un); }, cible: () => a.gare(un), fini: () => a.fiche() },
    { arret: 1, t: () => trad('Voici sa fiche'), p: trad('Son histoire et sa famille. La croix la referme.'), avant() { sur('plan'); if (!a.fiche()) a.ouvrir(un); }, cible: croix, fini: () => !a.fiche() },
    { arret: 2, t: () => trad('Touche Couples'), p: trad('Les mêmes personnes, rangées autrement.'), avant() { sur('plan'); fermee(); }, cible: () => bouton('couples'), fini: () => a.vue() === 'couples' },
    { arret: 2, t: () => trad('Touche Carte'), p: trad('Ici, les parents sont au-dessus de leurs enfants.'), avant() { sur('couples'); fermee(); }, cible: () => bouton('carte'), fini: () => a.vue() === 'carte' },
    { arret: 3, t: () => trad('Voilà où ils ont vécu'), p: trad('Touche un chiffre pour voir qui est passé là.'), avant() { sur('carte'); fermee(); } },
    { arret: 4, t: () => visible(loupe) ? trad('Touche la loupe') : trad('Touche la recherche'), p: trad('Elle trouve un prénom, un village ou une année.'), avant() { fermee(); }, cible: () => visible(loupe) ? loupe : q, fini: () => document.activeElement === q },
    { arret: 4, t: () => trad('Choisis {0}', a.nomTrouve(deux)), p: trad('Touche son nom dans la liste.'), avant() { fermee(); a.chercher(deux); }, cible: () => res.hidden ? null : res.children[a.rangTrouve(deux)] || res.children[0], fini: () => a.fiche() },
    { arret: 5, t: () => trad('À toi de jouer'), p: trad('Tu ne peux rien abîmer. L\'aide reste en haut.'), avant() { a.finirRecherche(); if (!a.fiche()) a.ouvrir(deux); } },
  ];
  // Hauteur prise en bas de l'écran (bandeau, ou visite sur téléphone) : l'arbre et ses boutons remontent d'autant
  function place() {
    const bas = boite && (boite.classList.contains('invite') || innerWidth <= 760);
    boite?.classList.toggle('bas', !!bas); document.body.classList.toggle('guide-bas', !!bas); document.body.classList.toggle('guidee', i >= 0);
    const h = bas ? `${boite.offsetHeight}px` : '0px'; if (document.body.style.getPropertyValue('--guide') === h) return;
    document.body.style.setProperty('--guide', h); a.mesurer();
  }
  function poser(classe, html) {
    if (!boite) { boite = document.createElement('section'); boite.setAttribute('aria-label', trad('Visite guidée')); document.body.append(boite);
      boite.addEventListener('mousedown', e => e.preventDefault()); }   // le champ de recherche garde le curseur
    boite.className = `guide ${classe}`; boite.innerHTML = html; place();
  }
  function retirer() { cancelAnimationFrame(boucle); boite?.remove(); cercle?.remove(); boite = cercle = null; i = -1; place(); }
  // Le cercle suit sa cible (le plan glisse, la fiche monte) ; un geste réussi mène à l'étape suivante
  function suivre() {
    const P = PAS[i]; if (!P) return;
    if (P.fini?.()) return aller(i + 1);
    const c = P.cible?.(), r = visible(c), ouvert = x => document.body.classList.contains(x);
    const libre = r && !ouvert('accueil-ouvert') && (!ouvert('cherche') || c.matches('li'));   // la recherche ouverte couvre les vues
    cercle.hidden = !libre; if (libre) { const m = 7, rond = c.matches('li') ? 12 : 999; Object.assign(cercle.style, { left: `${r.left - m}px`, top: `${r.top - m}px`, width: `${r.width + 2 * m}px`, height: `${r.height + 2 * m}px`, borderRadius: `${rond}px` }); }
    boucle = requestAnimationFrame(suivre);
  }
  function aller(n) {
    cancelAnimationFrame(boucle); i = n; const P = PAS[i], fin = i === PAS.length - 1;
    const ligne = Array.from({ length: ARRETS }, (_, k) => `${k ? '<u></u>' : ''}<i class="${k < P.arret ? 'g-fait' : k === P.arret ? 'g-la' : ''}"></i>`).join('');
    poser('visite', `<div class="g-haut"><div class="g-ligne" role="img" aria-label="${trad('Arrêt {0} sur {1}', Math.min(P.arret + 1, ARRETS), ARRETS)}">${ligne}</div>${fin ? '' : `<button type="button" class="g-lien" data-g="fin">${trad('Passer')}</button>`}</div>
      <div aria-live="polite"><h2>${esc(P.t())}</h2><p>${P.p}</p></div>
      <div class="g-suites">${fin ? `<button type="button" class="g-go" data-g="fin">${trad('Explorer l\'arbre')}</button><a class="g-lien" href="aide.html">${trad('Aide')}</a>`
        : `<button type="button" class="g-go" data-g="suite">${P.cible ? trad('Montre-moi') : trad('Suivant')}</button>${i ? `<button type="button" class="g-lien" data-g="avant">${trad('Retour')}</button>` : ''}`}</div>`);
    P.avant(); boucle = requestAnimationFrame(suivre);
  }
  function lancer() {
    retenir(); if (!un || !deux) return;                      // arbre sans ancêtre à montrer
    if (!cercle) { cercle = document.createElement('div'); cercle.className = 'cercle'; cercle.hidden = true; cercle.setAttribute('aria-hidden', 'true'); document.body.append(cercle); }
    aller(0);
  }
  function proposer() {
    if (boite || dejaVue() || !un || !deux || a.fiche() || document.body.classList.contains('accueil-ouvert')) return;
    poser('invite', `<p>${trad('Première fois ?')} <span>${trad('On te montre en une minute.')}</span></p><div class="g-suites"><button type="button" class="g-go" data-g="oui">${trad('Me montrer')}</button><button type="button" class="g-lien" data-g="non">${trad('Non merci')}</button></div>`);
  }
  document.addEventListener('click', e => {
    const g = e.target.closest?.('.guide [data-g]')?.dataset.g; if (!g) return;
    if (g === 'oui') lancer(); else if (g === 'suite') aller(i + 1); else if (g === 'avant') aller(i - 1);
    else if (g === 'fin') { retirer(); a.fin(); }
    else { retenir(); poser('invite', `<p>${trad('D\'accord. Tu la retrouveras dans Aide.')}</p>`); setTimeout(() => { if (i < 0) retirer(); }, 3500); }
  });
  addEventListener('resize', place);
  // Ouvrir une fiche, c'est déjà se servir de l'arbre : le bandeau s'efface
  return { lancer, proposer, ficheOuverte() { if (boite?.classList.contains('invite')) { retenir(); retirer(); } } };
}
