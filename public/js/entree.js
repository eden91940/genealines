// Page d'entrée (entree.html). Visible sans invitation, comme les deux modules qu'elle emploie : aucun nom de personne ici.
import { LANGUES, garderChoix, langueVoulue, lieuxDe, textesEntree } from './langues.js';
import { decor } from './paysages.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const arbre = location.pathname.match(/^\/([a-z0-9-]+)\//)?.[1] || '';   // l'arbre demandé, s'il y en a un
const CARTES = JSON.parse($('#arbres').textContent);                      // écrites par le serveur : tous les arbres, ou celui de l'adresse
// Langue : même choix que le reste du site (js/langues.js) ; ici elle change sans recharger, pour garder ce qui est déjà écrit.
// Les refus du serveur (serveur/acces.js) arrivent en français : leur texte exact est une clé.

// Titre posé par le serveur au nom de l'arbre demandé : « Arbre généalogique Valmont, … »
const familles = document.title.match(/^Arbre généalogique (.+)$/)?.[1];
const LIENS = ["J'en fais partie", "Je suis en couple avec quelqu'un de la famille", "Je suis un proche, une amie, un ami", "Un autre lien"];
const etat = { choisis: new Set(), inconnu: false, lien: -1, ouverts: [], jeton: '', entree: null, retour: null };
const seul = !!arbre && CARTES.length === 1;                              // à l'adresse d'un arbre : lui seul, déjà choisi
if (seul) etat.choisis.add(CARTES[0].id);
let langue = 'fr', TEXTES = {};
// Espace insécable avant « ? » et dans les guillemets : ni l'un ni les autres ne passent seuls à la ligne
const trad = t => (TEXTES[t] ?? t).replace(/ ([?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
const enListe = l => new Intl.ListFormat(langue, { type: 'conjunction' }).format(l);
// Phrase avec les noms des arbres en gras. Un seul arbre : tous ses noms ; plusieurs : deux noms chacun, pour rester lisible
function phrase(p, cartes, un, plusieurs, aucun) {
  if (!cartes.length) { p.textContent = trad(aucun); return; }
  const [avant, apres] = trad(cartes.length > 1 ? plusieurs : un).split('{0}'), b = document.createElement('b');
  b.textContent = cartes.length > 1 ? enListe(cartes.map(c => c.famille)) : cartes[0].noms.join(', '); p.replaceChildren(avant, b, apres);
}
const paysage = (z, c) => { const [ciel, d] = decor(c); z.style.background = ciel; if (z.dataset.d !== ciel) { z.innerHTML = d; z.dataset.d = ciel; } };
const presse = (b, oui) => b.setAttribute('aria-pressed', oui);

// Portes et liens, posés une fois ; leurs textes suivent la langue dans dessiner()
const portes = CARTES.map(c => {
  const b = document.createElement('button'), s = document.createElement('span'), n = document.createElement('b'), l = document.createElement('small'), i = document.createElement('i');
  b.type = 'button'; b.className = 'porte'; b.style.background = decor(c)[0];
  const m = Math.ceil(c.noms.length / 2); n.append(c.noms.slice(0, m).join(', ') + ',', document.createElement('br'), c.noms.slice(m).join(', '));
  i.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l6 6L20 6"/></svg>';
  s.append(n, l); b.append(s, i); b.insertAdjacentHTML('beforeend', decor(c)[1]);
  b.addEventListener('click', () => { etat.choisis.has(c.id) ? etat.choisis.delete(c.id) : etat.choisis.add(c.id); etat.inconnu = false; dessiner(); });
  return { c, b, l };
});
if (!seul) $('#portes').append(...portes.map(p => p.b));
$('#portes').hidden = $('#inconnu').parentNode.hidden = seul;
$('#arrivee .cadre').classList.add(seul ? 'corps' : 'large');
if (seul) {
  $('#arrivee').classList.add('duo', 'seul'); $('#arrivee .fond').hidden = false; $('#arrivee .tete').className = 'champs';
  $('#reserve').textContent = "Cet arbre généalogique est privé, réservé à la famille et aux proches. Présente-toi pour demander à entrer.";
  $('#continuer span').textContent = 'Demander à entrer'; $('#continuer').style.margin = 0; $('.pied').prepend($('#continuer'));
}
const liens = LIENS.map((t, i) => { const b = document.createElement('button'); b.type = 'button'; b.addEventListener('click', () => { etat.lien = etat.lien === i ? -1 : i; dessiner(); }); $('#liens').append(b); return b; });
$('#inconnu').addEventListener('click', () => { etat.inconnu = !etat.inconnu; etat.choisis.clear(); dessiner(); });

function dessiner() {
  const l = CARTES.filter(c => etat.choisis.has(c.id)), e = etat.entree;
  for (const { c, b, l: lieux } of portes) { const ouvert = etat.ouverts.includes(c.id); b.disabled = ouvert; presse(b, etat.choisis.has(c.id)); lieux.textContent = ouvert ? trad('Déjà ouvert pour toi') : lieuxDe(c, langue); }
  presse($('#inconnu'), etat.inconnu);
  if (etat.inconnu || l.length) $('#manque').textContent = '';
  liens.forEach((b, i) => { b.textContent = trad(LIENS[i]); presse(b, etat.lien === i); });
  $('#changer').textContent = trad(seul ? 'Retour' : 'Changer de famille');
  phrase($('#demande .phrase'), l, "Tu demandes l'accès à l'arbre {0}.", "Tu demandes l'accès aux arbres {0}.", 'Tu ne sais pas encore quel arbre demander, on le trouvera ensemble.');
  phrase($('#merci .phrase'), l, "Tu as demandé l'accès à l'arbre {0}.", "Tu as demandé l'accès aux arbres {0}.", "Tu n'as pas choisi d'arbre, on le trouvera ensemble.");
  $('#partie').hidden = l.length < 2;
  $('#merci h1').textContent = trad("C'est envoyé, {0}").replace('{0}', () => $('#f-demande').prenom.value.trim());
  for (const z of $$('#arrivee .fond, #demande .fond, #merci .fond')) paysage(z, l[0]);
  if (etat.retour) $('#retour').textContent = trad("Revenir à l'arbre {0}").replace('{0}', () => etat.retour);
  if (e) {
    $('#bienvenue h1').textContent = e.prenom ? trad('Bienvenue, {0}').replace('{0}', () => e.prenom) : trad('Bienvenue');
    phrase($('#bienvenue .phrase'), e.cartes, "L'arbre {0} t'est ouvert.", 'Les arbres {0} te sont ouverts.', '');
    $('#dis').textContent = trad("et dis à {0} ce qu'il faut changer ou retirer.").replace('{0}', () => e.admin);
    $('#voir span').textContent = trad(e.cartes.length > 1 ? 'Voir mes arbres' : 'Voir mon arbre'); $('#autre').hidden = !seul && CARTES.every(c => e.arbres.includes(c.id)); paysage($('#bienvenue .fond'), e.cartes.find(c => c.id === arbre) || e.cartes[0]);
  }
}
// Le choix de langue est repris dans la barre de chaque étape
$('.barre select').append(...Object.entries(LANGUES).map(([l, { nom }]) => new Option(nom, l)));
for (const b of $$('.barre')) if (!b.querySelector('select')) b.append($('.barre select').cloneNode(true));
const noeuds = []; for (const t = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); t.nextNode();) if (/\p{L}{2}/u.test(t.currentNode.data) && !/^(SCRIPT|OPTION)$/.test(t.currentNode.parentNode.nodeName)) noeuds.push([t.currentNode, t.currentNode.data.trim()]);
const etiquettes = $$('[aria-label]').map(e => [e, e.getAttribute('aria-label')]);
let voulue;
async function parler(l) {
  voulue = l; const t = await textesEntree(l); if (voulue !== l) return;   // une autre langue choisie entre-temps
  langue = l; TEXTES = t; document.documentElement.lang = l;
  for (const [n, t] of noeuds) n.data = trad(t);
  for (const [e, t] of etiquettes) e.setAttribute('aria-label', trad(t));
  document.title = familles ? trad('Arbre généalogique {0}').replace('{0}', () => familles) : trad('Arbres de famille');
  for (const s of $$('.barre select')) s.value = l;
  for (const a of $$('[role=alert]')) a.textContent = '';
  dessiner();
}
await parler(langueVoulue(new URLSearchParams(location.search).get('lang')));
for (const s of $$('.barre select')) s.addEventListener('change', () => { garderChoix(s.value); parler(s.value); });

// Étapes. Le bouton « retour » du téléphone ramène de la demande au choix de la famille.
const ETAPES = ['arrivee', 'demande', 'merci', 'bienvenue'];
function montrer(e) { dessiner(); for (const x of ETAPES) $('#' + x).hidden = x !== e; scrollTo(0, 0); $(`#${e} h1`).focus({ preventScroll: true }); }
const demander = () => { history.pushState({ etape: 'demande' }, ''); montrer('demande'); };
addEventListener('popstate', e => { if (!etat.entree) montrer(e.state?.etape === 'demande' ? 'demande' : 'arrivee'); });
$('#continuer').addEventListener('click', () => { if (!etat.inconnu && !etat.choisis.size) $('#manque').textContent = trad('Choisis une famille, ou « Je ne sais pas ».'); else demander(); });
$('#changer').addEventListener('click', () => history.state?.etape === 'demande' ? history.back() : montrer('arrivee'));
$('#modifier').addEventListener('click', () => montrer('demande'));
const voirCode = oui => { $('#f-code').hidden = !oui; $('#vers-code').hidden = oui; };
$('#vers-code').addEventListener('click', () => { voirCode(true); $('#code').focus(); });
$('#sans-code').addEventListener('click', () => { voirCode(false); $('#vers-code').focus(); });

async function envoyer(form, adresse, corps) {
  const b = form.querySelector('.go'), a = form.querySelector('[role=alert]');
  b.disabled = true; a.textContent = '';
  try {
    const r = await fetch(adresse, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
    if (r.ok) return await r.json();
    a.textContent = trad((await r.json()).message);
  } catch { a.textContent = trad('Pas de réponse du site. Vérifie ta connexion, puis réessaie.'); }
  finally { b.disabled = false; }
  return false;
}
// Un lien vers une fiche y mène après le code
function visiter(arbres) { if (location.pathname === '/entrer' || (arbre && !arbres.includes(arbre))) location.replace('/'); else location.reload(); }
async function ouvrir() {
  const d = await envoyer($('#f-code'), '/acces/entrer', { code: $('#code').value }); if (!d) return;
  if (d.connu) return visiter(d.arbres);                                  // appareil déjà entré avec ce code : pas de deuxième accueil
  etat.entree = d; $('#voir').onclick = () => visiter(d.arbres);
  $('#guidee').onclick = () => location.assign(`/${d.arbres.includes(arbre) ? arbre : d.arbres[0]}/arbre.html?visite`); montrer('bienvenue');
}
$('#f-code').addEventListener('submit', e => { e.preventDefault(); ouvrir(); });
$('#f-demande').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f)), a = f.querySelector('[role=alert]');
  const faux = [['prenom', 'Il manque ton prénom.', d.prenom.trim()], ['nom', 'Il manque ton nom.', d.nom.trim()], ['contact', "Il manque un e-mail valable, pour t'envoyer ton accès.", /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.contact.trim())]].find(x => !x[2]);
  if (faux) { a.textContent = trad(faux[1]); f[faux[0]].focus(); return; }
  const r = d.site ? {} : await envoyer(f, '/acces/demander', { prenom: d.prenom, nom: d.nom, qui: d.qui, contact: d.contact, lien: LIENS[etat.lien] || '', arbres: [...etat.choisis], remplace: etat.jeton }); if (!r) return;
  etat.jeton = r.jeton || ''; montrer('merci');
});
// Lien d'invitation /entrer#CODE : le code quitte aussitôt l'adresse, puis ouvre le site
function lien() {
  if (location.pathname !== '/entrer' || location.hash.length < 2) return;
  $('#code').value = decodeURIComponent(location.hash.slice(1)); history.replaceState(null, '', '/entrer'); voirCode(true); ouvrir();
}
lien(); addEventListener('hashchange', lien);
// Déjà invité : ses arbres sont marqués, et on peut revenir à celui d'où il vient (js/correspondance.js), sinon au sien
fetch('/acces/arbres').then(r => r.ok ? r.json() : null).then(d => {
  if (!d?.arbres.length || etat.entree) return;
  let vers = null; try { vers = sessionStorage.getItem('arbre.retour'); } catch { /* navigation privée */ }
  const de = d.arbres.find(a => vers?.startsWith(`/${a.id}/`)), a = de || d.arbres[0];
  etat.ouverts = d.arbres.map(x => x.id); for (const id of etat.ouverts) if (!seul) etat.choisis.delete(id);
  $('#retour').href = de ? vers : `/${a.id}/`; etat.retour = a.titre; if (!seul) $('#ailleurs p').hidden = true; else $('#reserve').hidden = true; $('#ailleurs').hidden = false; dessiner();
}).catch(() => { /* la page d'entrée suffit */ });
