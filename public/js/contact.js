// Writing to the administrator of the tree: "mailto:" link with subject and body already filled in (profiles, home page).
// The address comes from meta.contact (data file); if missing or malformed, there is no link (empty string).
// tree: its family names (meta.title); subject: what it is about ("Lucien Valmont"); id and address: to find the profile again; from: first name and surname of the visitor, if known.
import { language, tr } from './language.js';
import { esc } from './text.js';
export function contactLink(contact, { tree = '', subject = '', id = '', address = '', from = '' } = {}) {
  if (!/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(contact || '')) return '';
  const nextPart = subject || tr('a memory to share'), subjectLine = tree ? tr('{0} family tree: {1}', tree, nextPart) : tr('Family tree: {0}', nextPart);
  const body = [tr('Hello,'), '', ...(tree ? [tr('Family tree: {0}', tree)] : []), subject ? tr('About: {0}', subject) : `${tr('About (person, family or place):')} `, '',
    tr('(Fill in only what applies.)'), '',
    tr('Memory or story:'), '', '',
    tr('Correction (what is wrong or missing, and where the information comes from):'), '', '',
    tr('Information or photo to remove:'), '', '',
    tr('Photo or document: attach to this message. Who, where, when:'), '', '',
    tr('From: {0}', from),
    ...(address || id ? ['', '--', ...(address ? [tr('Profile: {0}', address)] : []), ...(id ? [tr('Identifier: {0}', id)] : [])] : [])].join('\r\n');
  return `mailto:${encodeURIComponent(contact).replace('%40', '@')}?subject=${encodeURIComponent(subjectLine)}&body=${encodeURIComponent(body)}`;
}

// On a computer, "mailto:" often leads to a useless choice of application: a small menu offers the web mail services, already filled in.
// With a finger (phone, tablet), the link opens the mail application directly.
export function mailServices(mailto) {
  const [, a, su, body] = mailto.match(/^mailto:([^?]*)\?subject=([^&]*)&body=(.*)$/) || []; if (!a) return null;
  const to = encodeURIComponent(decodeURIComponent(a));
  return {
    contact: decodeURIComponent(a), message: decodeURIComponent(body),
    web: onTheWeb(to, su, body),
  };
}
// Compose addresses of the web mail services; recipient, subject and body already encoded
const onTheWeb = (to, su, body) => [
  ['Gmail', `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${su}&body=${body}`],
  ['Outlook, Hotmail', `https://outlook.live.com/mail/0/deeplink/compose?to=${to}&subject=${su}&body=${body}`],
  ['Yahoo Mail', `https://compose.mail.yahoo.com/?to=${to}&subject=${su}&body=${body}`],
];
// Admin page: the invitation to send. contact: what the person asking wrote (email, phone, both), or nothing; link: their access; signature: first name of the administrator; trees: the titles of the open trees ("Valmont, Aubrac, Keller, Delorme").
export function invitation(contact, link, trees = [], signature = '') {
  const c = contact || '', email = (c.match(/[^\s@<>,;:?&()"]+@[^\s@<>,;:?&()"/]+\.[a-z]{2,}/i) || [''])[0];
  const digits = ((c.replace(email, ' ').match(/(?:\+|\b)\d[\d\s.()-]{6,}\d/) || [''])[0]).replace(/\(0\)/, '').replace(/[^\d+]/g, '');
  const phone = digits.replace(/^\+|^00/, '').replace(/^0(?=\d{9}$)/, '33');   // international form; a leading 0: French number
  // One tree: its families in the sentence; several: one line per tree
  const nl = '\r\n', families = t => new Intl.ListFormat(language, { type: 'conjunction' }).format(t.split(', '));
  const access = trees.length > 1 ? [tr('Here is your access to the family trees of these families'), ...trees.map(t => `- ${t}`), '', tr('Your link:')].join(nl)
    : trees.length ? tr('Here is your access to the family tree of the {0} families:', families(trees[0])) : tr('Here is your access to the family tree:');
  const message = [tr('Hello,'), '', access, link, '', tr('Open this link on your phone or computer. The device will then be recognised, with nothing to type again.'),
    tr('This link is personal, please do not share it.'), ...(signature ? ['', signature] : [])].join(nl);
  const to = encodeURIComponent(email), su = encodeURIComponent((trees.length > 1 ? tr('Your access to the family trees {0}', trees.join(' / ')) : tr('Your access to the family tree {0}', trees.join(''))).trim()), body = encodeURIComponent(message), short = encodeURIComponent(message.replace(/\r/g, ''));
  return {
    email, phone, message, web: onTheWeb(to, su, body),
    mailto: `mailto:${to.replace('%40', '@')}?subject=${su}&body=${body}`,
    sms: phone && `sms:+${phone}?body=${short}`, whatsapp: phone && `https://wa.me/${phone}?text=${short}`,
  };
}
// data-on, on the link: what the menu is about ("Lucien", "the Keller family"); without it, "the family"
// admin: who is written to (meta.contactName, otherwise the address)
export const recipient = D => D.meta.contactName || D.meta.contact || '';
export function wireContact(admin) {
  document.addEventListener('click', e => {
    const link = e.target.closest?.('a[href^="mailto:"]');
    if (!link || link.closest('.mailServices') || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    const m = mailServices(link.getAttribute('href')); if (!m) return;
    e.preventDefault(); openMenu(link, m, admin);
  });
}
// Clipboard; if the browser refuses it, the old method (text selected in the menu, then copied)
export async function copyText(text, d) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* refused: try another way */ }
  const z = document.createElement('textarea'); z.value = text; z.style.cssText = 'position:absolute;opacity:0;height:1px'; d.append(z); z.select();
  const ok = document.execCommand('copy'); z.remove(); return ok;
}
function openMenu(link, m, admin) {
  const d = document.createElement('dialog'); d.className = 'mailServices'; d.setAttribute('aria-labelledby', 'msg-title');
  d.innerHTML = `<h2 id="msg-title">${tr('Do you know more about {0}?', esc(link.dataset.on || tr('the family')))}</h2>
    <p>${tr('A story, a photo, a detail to add? Send them to {0} with…', esc(admin))}</p>
    ${m.web.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${n}</a>`).join('')}
    <a href="${esc(link.getAttribute('href'))}">${tr('App on this computer')}</a>
    <div><p>${tr('Another mail service? Copy, then paste into a new message.')}</p><b>${esc(m.contact)}</b>
    <button type="button" data-copy="contact">${tr('Copy the address')}</button><button type="button" data-copy="message">${tr('Copy the message')}</button></div>`;
  d.addEventListener('click', async e => {
    const b = e.target.closest('[data-copy]');
    if (b) { const t = b.textContent; b.textContent = await copyText(m[b.dataset.copy], d) ? tr('Copied') : tr('Could not copy'); b.focus(); setTimeout(() => b.textContent = t, 1600); return; }
    const c = d.getBoundingClientRect(), out = e.target === d && (e.clientX < c.left || e.clientX > c.right || e.clientY < c.top || e.clientY > c.bottom);
    if (out || e.target.closest('a')) d.close();   // click beside it, or service chosen
  });
  d.addEventListener('keydown', e => e.stopPropagation());   // Escape closes the menu, not the profile; the arrows do not change story
  d.addEventListener('close', () => { d.remove(); link.focus(); });
  document.body.append(d); d.showModal();
  // Above the link, without leaving the screen
  const r = link.getBoundingClientRect(), clampTo = (v, max) => Math.max(8, Math.min(v, max - 8));
  d.style.left = `${clampTo(r.right - d.offsetWidth, innerWidth - d.offsetWidth)}px`;
  d.style.top = `${clampTo(r.top - d.offsetHeight - 8, innerHeight - d.offsetHeight)}px`;
}
