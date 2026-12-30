// Écrire à l'administrateur de l'arbre : lien « mailto: » à l'objet et au corps préremplis (fiches, page d'accueil).
// L'adresse vient de meta.contact (famille.json) ; absente ou mal formée, il n'y a pas de lien (chaîne vide).
// arbre : ses quatre noms de famille (meta.titre) ; sujet : ce dont on parle (« Lucien Valmont ») ; id et adresse : pour retrouver la fiche ; de : prénom et nom du visiteur, s'il est connu.
import { langue, trad } from './langue.js';
import { esc } from './texte.js';
export function lienContact(contact, { arbre = '', sujet = '', id = '', adresse = '', de = '' } = {}) {
  if (!/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(contact || '')) return '';
  const suite = sujet || trad('un souvenir à partager'), objet = arbre ? trad('Arbre généalogique {0} : {1}', arbre, suite) : trad('Arbre généalogique : {0}', suite);
  const corps = [trad('Bonjour,'), '', ...(arbre ? [trad('Arbre généalogique : {0}', arbre)] : []), sujet ? trad('À propos de : {0}', sujet) : `${trad('À propos de (personne, famille ou lieu) :')} `, '',
    trad('(Remplir seulement ce qui convient.)'), '',
    trad('Souvenir ou anecdote :'), '', '',
    trad('Correction (ce qui est faux ou manque, et d\'où vient l\'information) :'), '', '',
    trad('Information ou photo à retirer :'), '', '',
    trad('Photo ou document : à joindre à ce message. Qui, où, quand :'), '', '',
    trad('De la part de : {0}', de),
    ...(adresse || id ? ['', '--', ...(adresse ? [trad('Fiche : {0}', adresse)] : []), ...(id ? [trad('Identifiant : {0}', id)] : [])] : [])].join('\r\n');
  return `mailto:${encodeURIComponent(contact).replace('%40', '@')}?subject=${encodeURIComponent(objet)}&body=${encodeURIComponent(corps)}`;
}

// Sur ordinateur, « mailto: » mène souvent à un choix d'application sans effet : un petit menu propose les messageries web, déjà préremplies.
// Au doigt (téléphone, tablette), le lien ouvre directement l'application de messagerie.
export function messageries(mailto) {
  const [, a, su, body] = mailto.match(/^mailto:([^?]*)\?subject=([^&]*)&body=(.*)$/) || []; if (!a) return null;
  const to = encodeURIComponent(decodeURIComponent(a));
  return {
    contact: decodeURIComponent(a), message: decodeURIComponent(body),
    web: surLeWeb(to, su, body),
  };
}
// Adresses de rédaction des messageries web ; destinataire, objet et corps déjà encodés
const surLeWeb = (to, su, body) => [
  ['Gmail', `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${su}&body=${body}`],
  ['Outlook, Hotmail', `https://outlook.live.com/mail/0/deeplink/compose?to=${to}&subject=${su}&body=${body}`],
  ['Yahoo Mail', `https://compose.mail.yahoo.com/?to=${to}&subject=${su}&body=${body}`],
];
// Page de gestion : l'invitation à envoyer. contact : ce que le demandeur a écrit (e-mail, téléphone, les deux), ou rien ; lien : son accès ; signature : prénom de l'administrateur ; arbres : les titres des arbres ouverts (« Valmont, Aubrac, Keller, Delorme »).
export function invitation(contact, lien, arbres = [], signature = '') {
  const c = contact || '', email = (c.match(/[^\s@<>,;:?&()"]+@[^\s@<>,;:?&()"/]+\.[a-z]{2,}/i) || [''])[0];
  const chiffres = ((c.replace(email, ' ').match(/(?:\+|\b)\d[\d\s.()-]{6,}\d/) || [''])[0]).replace(/\(0\)/, '').replace(/[^\d+]/g, '');
  const tel = chiffres.replace(/^\+|^00/, '').replace(/^0(?=\d{9}$)/, '33');   // forme internationale ; un 0 au début : numéro français
  // Un arbre : ses familles dans la phrase ; plusieurs : une ligne par arbre
  const nl = '\r\n', familles = t => new Intl.ListFormat(langue, { type: 'conjunction' }).format(t.split(', '));
  const acces = arbres.length > 1 ? [trad('Voici ton accès aux arbres généalogiques des familles'), ...arbres.map(t => `- ${t}`), '', trad('Ton lien :')].join(nl)
    : arbres.length ? trad('Voici ton accès à l\'arbre généalogique des familles {0} :', familles(arbres[0])) : trad('Voici ton accès à l\'arbre généalogique :');
  const message = [trad('Bonjour,'), '', acces, lien, '', trad('Ouvre ce lien sur ton téléphone ou ton ordinateur. L\'appareil sera ensuite reconnu, sans rien à retaper.'),
    trad('Ce lien est personnel, merci de ne pas le partager.'), ...(signature ? ['', signature] : [])].join(nl);
  const to = encodeURIComponent(email), su = encodeURIComponent((arbres.length > 1 ? trad('Ton accès aux arbres généalogiques {0}', arbres.join(' / ')) : trad('Ton accès à l\'arbre généalogique {0}', arbres.join(''))).trim()), body = encodeURIComponent(message), court = encodeURIComponent(message.replace(/\r/g, ''));
  return {
    email, tel, message, web: surLeWeb(to, su, body),
    mailto: `mailto:${to.replace('%40', '@')}?subject=${su}&body=${body}`,
    sms: tel && `sms:+${tel}?body=${court}`, whatsapp: tel && `https://wa.me/${tel}?text=${court}`,
  };
}
// data-sur, sur le lien : ce dont parle le menu (« Lucien », « la famille Keller ») ; sans lui, « la famille »
// admin : à qui l'on écrit (meta.contactNom, sinon l'adresse)
export const destinataire = D => D.meta.contactNom || D.meta.contact || '';
export function brancherContact(admin) {
  document.addEventListener('click', e => {
    const lien = e.target.closest?.('a[href^="mailto:"]');
    if (!lien || lien.closest('.messageries') || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    const m = messageries(lien.getAttribute('href')); if (!m) return;
    e.preventDefault(); ouvrirMenu(lien, m, admin);
  });
}
// Presse-papiers ; s'il est refusé par le navigateur, l'ancienne méthode (texte sélectionné dans le menu, puis copié)
export async function copier(texte, d) {
  try { await navigator.clipboard.writeText(texte); return true; } catch { /* refusé : on essaie autrement */ }
  const z = document.createElement('textarea'); z.value = texte; z.style.cssText = 'position:absolute;opacity:0;height:1px'; d.append(z); z.select();
  const ok = document.execCommand('copy'); z.remove(); return ok;
}
function ouvrirMenu(lien, m, admin) {
  const d = document.createElement('dialog'); d.className = 'messageries'; d.setAttribute('aria-labelledby', 'msg-titre');
  d.innerHTML = `<h2 id="msg-titre">${trad('Tu en sais plus sur {0} ?', esc(lien.dataset.sur || trad('la famille')))}</h2>
    <p>${trad('Une anecdote, une photo, une précision à apporter. Envoie-les à {0} avec…', esc(admin))}</p>
    ${m.web.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${n}</a>`).join('')}
    <a href="${esc(lien.getAttribute('href'))}">${trad('Application de l\'ordinateur')}</a>
    <div><p>${trad('Une autre messagerie ? Copie, puis colle dans un nouveau message.')}</p><b>${esc(m.contact)}</b>
    <button type="button" data-copie="contact">${trad('Copier l\'adresse')}</button><button type="button" data-copie="message">${trad('Copier le message')}</button></div>`;
  d.addEventListener('click', async e => {
    const b = e.target.closest('[data-copie]');
    if (b) { const t = b.textContent; b.textContent = await copier(m[b.dataset.copie], d) ? trad('Copié') : trad('Copie impossible'); b.focus(); setTimeout(() => b.textContent = t, 1600); return; }
    const c = d.getBoundingClientRect(), dehors = e.target === d && (e.clientX < c.left || e.clientX > c.right || e.clientY < c.top || e.clientY > c.bottom);
    if (dehors || e.target.closest('a')) d.close();   // clic à côté, ou messagerie choisie
  });
  d.addEventListener('keydown', e => e.stopPropagation());   // Échap ferme le menu, pas la fiche ; les flèches ne changent pas de récit
  d.addEventListener('close', () => { d.remove(); lien.focus(); });
  document.body.append(d); d.showModal();
  // Au-dessus du lien, sans sortir de l'écran
  const r = lien.getBoundingClientRect(), borne = (v, max) => Math.max(8, Math.min(v, max - 8));
  d.style.left = `${borne(r.right - d.offsetWidth, innerWidth - d.offsetWidth)}px`;
  d.style.top = `${borne(r.top - d.offsetHeight - 8, innerHeight - d.offsetHeight)}px`;
}
