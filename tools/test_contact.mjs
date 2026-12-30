// Filled-in "mailto:" link: node tools/test_contact.mjs
import assert from 'node:assert/strict';
import { invitation, contactLink, mailServices } from '../public/js/contact.js';
const read = l => { const u = new URL(l); return { a: decodeURIComponent(u.pathname), subjectLine: decodeURIComponent(l.match(/subject=([^&]*)/)[1]), body: decodeURIComponent(l.match(/body=(.*)$/)[1]) }; };
for (const x of [undefined, '', 'not an address', 'a@b', 'a@b.fr?cc=x@y.fr']) assert.equal(contactLink(x, {}), '', `address refused: ${x}`);
const l = contactLink('admin@example.fr', { subject: 'Zoé & Basile Aubrac', id: 'aubrac-zoe-1900', address: 'https://example.fr/tree#chart/person/aubrac-zoe-1900', from: 'Anne Trial' });
assert.ok(!/[\s#]/.test(l) && (l.match(/&/g) || []).length === 1, 'accents, spaces, "&" and "#" encoded');
const m = read(l);
assert.equal(m.a, 'admin@example.fr'); assert.equal(m.subjectLine, 'Family tree: Zoé & Basile Aubrac');
for (const t of ['About: Zoé & Basile Aubrac', 'Memory or story', 'Correction', 'Information or photo to remove', 'Photo or document', 'From: Anne Trial', '#chart/person/aubrac-zoe-1900', 'Identifier: aubrac-zoe-1900']) assert.ok(m.body.includes(t), t);
assert.ok(!/[^\r]\n/.test(m.body), 'CRLF line endings');
const alone = read(contactLink('admin@example.fr'));
assert.ok(!alone.body.includes('Profile:') && !alone.body.includes('undefined')); assert.ok(alone.subjectLine.includes('a memory to share'));
assert.ok(contactLink('a.b+tree@example.fr').startsWith('mailto:a.b%2Btree@example.fr?'));
const w = mailServices(l); assert.equal(w.contact, 'admin@example.fr'); assert.equal(w.message, m.body);
for (const [n, u] of w.web) { const q = new URL(u).searchParams;
  assert.equal(q.get('to'), 'admin@example.fr', n); assert.equal(q.get('su') ?? q.get('subject'), m.subjectLine, n); assert.equal(q.get('body'), m.body, n); }
assert.equal(new URL(mailServices(contactLink('a.b+tree@example.fr')).web[0][1]).searchParams.get('to'), 'a.b+tree@example.fr');
// Invitation to send (admin page)
const access = 'https://example.fr/enter#ABCD-EFGH';
for (const [c, email, phone] of [['alice@example.fr', 'alice@example.fr', ''], ['06 12 34 56 78', '', '33612345678'], ['+33 (0)6.12.34.56.78', '', '33612345678'], ['0043 512 123456', '', '43512123456'],
  ['Mail : l.o+a@example.fr / 06-12-34-56-78', 'l.o+a@example.fr', '33612345678'], ['alice1234567890@example.fr', 'alice1234567890@example.fr', ''], ['by my sister', '', ''], [undefined, '', '']]) {
  const i = invitation(c, access); assert.equal(i.email, email, c); assert.equal(i.phone, phone, c);
  for (const [n, u] of i.web) { const q = new URL(u).searchParams; assert.equal(q.get('to'), email, n); assert.equal(q.get('body'), i.message, n); }
  assert.ok(i.message.includes(access)); assert.equal(!!i.sms, !!phone);
  if (phone) assert.ok(new URL(i.whatsapp).searchParams.get('text').includes(access));
}
assert.equal(new URL(invitation('a@b.fr&bcc=x@y.fr', access).web[0][1]).searchParams.get('bcc'), null, 'no hidden recipient');
// Signature: the first name of the administrator, or nothing
assert.ok(invitation('', access, [], 'Zoé').message.endsWith('\r\n\r\nZoé')); assert.ok(invitation('', access).message.endsWith('do not share it.'));
// The four families of each tree, in the subject and the message
const T = ['Valmont, Aubrac, Keller, Delorme', 'Riou, Tanguy, Kermarec, Lanval'], subjectLine = i => new URL(i.web[0][1]).searchParams.get('su');
const one = invitation('', access, T.slice(0, 1)), two = invitation('', access, T);
assert.equal(subjectLine(one), `Your access to the family tree ${T[0]}`); assert.match(one.message, /family tree of the Valmont, Aubrac, Keller,? and Delorme families:\r\nhttps/);
assert.equal(subjectLine(two), `Your access to the family trees ${T[0]} / ${T[1]}`); for (const t of T) assert.ok(two.message.includes(`\r\n- ${t}\r\n`)); assert.ok(!/[^\r]\n/.test(two.message));
const profile = read(contactLink('admin@example.fr', { tree: T[0], subject: 'Zoé Aubrac' }));
assert.equal(profile.subjectLine, `${T[0]} family tree: Zoé Aubrac`); assert.ok(profile.body.includes(`Family tree: ${T[0]}\r\nAbout: Zoé Aubrac`));
console.log('Contact: all good.');
