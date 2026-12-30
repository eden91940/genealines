// Lien « mailto: » prérempli : node outils/tester_contact.mjs
import assert from 'node:assert/strict';
import { invitation, lienContact, messageries } from '../public/js/contact.js';
const lire = l => { const u = new URL(l); return { a: decodeURIComponent(u.pathname), objet: decodeURIComponent(l.match(/subject=([^&]*)/)[1]), corps: decodeURIComponent(l.match(/body=(.*)$/)[1]) }; };
for (const x of [undefined, '', 'pas une adresse', 'a@b', 'a@b.fr?cc=x@y.fr']) assert.equal(lienContact(x, {}), '', `adresse refusée : ${x}`);
const l = lienContact('admin@exemple.fr', { sujet: 'Zoé & Basile Aubrac', id: 'aubrac-zoe-1900', adresse: 'https://exemple.fr/arbre.html#plan/personne/aubrac-zoe-1900', de: 'Anne Essai' });
assert.ok(!/[\s#]/.test(l) && (l.match(/&/g) || []).length === 1, 'accents, espaces, « & » et « # » encodés');
const m = lire(l);
assert.equal(m.a, 'admin@exemple.fr'); assert.equal(m.objet, 'Arbre généalogique : Zoé & Basile Aubrac');
for (const t of ['À propos de : Zoé & Basile Aubrac', 'Souvenir', 'Correction', 'Information ou photo à retirer', 'Photo ou document', 'De la part de : Anne Essai', '#plan/personne/aubrac-zoe-1900', 'Identifiant : aubrac-zoe-1900']) assert.ok(m.corps.includes(t), t);
assert.ok(!/[^\r]\n/.test(m.corps), 'fins de ligne CRLF');
const seul = lire(lienContact('admin@exemple.fr'));
assert.ok(!seul.corps.includes('Fiche :') && !seul.corps.includes('undefined')); assert.ok(seul.objet.includes('souvenir'));
assert.ok(lienContact('a.b+arbre@exemple.fr').startsWith('mailto:a.b%2Barbre@exemple.fr?'));
const w = messageries(l); assert.equal(w.contact, 'admin@exemple.fr'); assert.equal(w.message, m.corps);
for (const [n, u] of w.web) { const q = new URL(u).searchParams;
  assert.equal(q.get('to'), 'admin@exemple.fr', n); assert.equal(q.get('su') ?? q.get('subject'), m.objet, n); assert.equal(q.get('body'), m.corps, n); }
assert.equal(new URL(messageries(lienContact('a.b+arbre@exemple.fr')).web[0][1]).searchParams.get('to'), 'a.b+arbre@exemple.fr');
// Invitation à envoyer (page de gestion)
const acces = 'https://exemple.fr/entrer#ABCD-EFGH';
for (const [c, email, tel] of [['alice@exemple.fr', 'alice@exemple.fr', ''], ['06 12 34 56 78', '', '33612345678'], ['+33 (0)6.12.34.56.78', '', '33612345678'], ['0043 512 123456', '', '43512123456'],
  ['Mail : l.o+a@exemple.fr / 06-12-34-56-78', 'l.o+a@exemple.fr', '33612345678'], ['alice1234567890@exemple.fr', 'alice1234567890@exemple.fr', ''], ['par ma sœur', '', ''], [undefined, '', '']]) {
  const i = invitation(c, acces); assert.equal(i.email, email, c); assert.equal(i.tel, tel, c);
  for (const [n, u] of i.web) { const q = new URL(u).searchParams; assert.equal(q.get('to'), email, n); assert.equal(q.get('body'), i.message, n); }
  assert.ok(i.message.includes(acces)); assert.equal(!!i.sms, !!tel);
  if (tel) assert.ok(new URL(i.whatsapp).searchParams.get('text').includes(acces));
}
assert.equal(new URL(invitation('a@b.fr&bcc=x@y.fr', acces).web[0][1]).searchParams.get('bcc'), null, 'pas de destinataire caché');
// Signature : le prénom de l'administrateur, ou rien
assert.ok(invitation('', acces, [], 'Zoé').message.endsWith('\r\n\r\nZoé')); assert.ok(invitation('', acces).message.endsWith('partager.'));
// Les quatre familles de chaque arbre, dans l'objet et le message
const T = ['Valmont, Aubrac, Keller, Delorme', 'Riou, Tanguy, Kermarec, Lanval'], objet = i => new URL(i.web[0][1]).searchParams.get('su');
const un = invitation('', acces, T.slice(0, 1)), deux = invitation('', acces, T);
assert.equal(objet(un), `Ton accès à l'arbre généalogique ${T[0]}`); assert.match(un.message, /à l'arbre généalogique des familles Valmont, Aubrac, Keller et Delorme :\r\nhttps/);
assert.equal(objet(deux), `Ton accès aux arbres généalogiques ${T[0]} / ${T[1]}`); for (const t of T) assert.ok(deux.message.includes(`\r\n- ${t}\r\n`)); assert.ok(!/[^\r]\n/.test(deux.message));
const fiche = lire(lienContact('admin@exemple.fr', { arbre: T[0], sujet: 'Zoé Aubrac' }));
assert.equal(fiche.objet, `Arbre généalogique ${T[0]} : Zoé Aubrac`); assert.ok(fiche.corps.includes(`Arbre généalogique : ${T[0]}\r\nÀ propos de : Zoé Aubrac`));
console.log('Contact : tout est bon.');
