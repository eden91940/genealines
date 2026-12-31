// Language of the site: English (the source language), and those of languages.js.
//   tr('See {0} on the map', name)                 interface text; the key is the English text itself
//   trN(n, '{0} child', '{0} children', n)        singular or plural
// Translations are in languages/<language>.json (interface) and data/translations/<language>.json (data of the tree shown, see translate.js).
// A text without a translation is shown as written. "#…" at the end of a key specifies the meaning and is not shown.
// The choice comes from the address (?lang=de), otherwise from the device (localStorage "genealines.language"), otherwise from the browser; changing it reloads the page.
// Outside the browser (node tests), the language is English.
import { KEY, isKnown, saveChoice, wantedLanguage } from './languages.js';
import { sourceLanguage, translateData } from './translate.js';

export let language = 'en';
let UI = {};

const fillIn = (m, args) => m.replace(/\{(\d)\}/g, (_, i) => args[i] ?? '');
export const tr = (key, ...args) => fillIn(UI[key] ?? key.replace(/#[^#{}]*$/, ''), args);
export function trN(n, one, several, ...args) {
  const m = UI[`${one}|${several}`];
  if (m === undefined) return fillIn(n === 1 ? one : several, args);
  const [u, d] = m.split('|'); return fillIn((language === 'fr' ? n < 2 : n === 1) ? u : d ?? u, args);   // French: 0 is singular
}
// Sentence in the middle of another: lower case for the first word, except a German common noun ("Großvater", but "dein Großvater")
export const min1 = s => !s || (language === 'de' && !/^(Dein|Der|Die|Das|Ein)(e|es|er|em|en)?\s/.test(s)) ? s : s.charAt(0).toLowerCase() + s.slice(1);
// "12 April 1890", "12. April 1890", "12 de abril de 1890"; without a day or a month, what is known
export const dateInWords = (day, month, year) => [day && language === 'de' ? `${day}.` : day, month, year].filter(Boolean).join(language === 'es' ? ' de ' : ' ');
const read = f => fetch(f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); });
// A tree not translated yet is shown as written, with the interface in the chosen language
export const translateFamily = async D => language === sourceLanguage(D) ? D : translateData(D, await read(`data/translations/${language}.json`).catch(() => ({})), language);

// Texts written in the HTML page: text nodes and readable attributes
const READABLES = ['title', 'aria-label', 'placeholder', 'alt'];
function translatePage(root = document.documentElement) {
  if (language === 'en') return;
  const one = s => { const c = s.trim(); return c && UI[c] !== undefined ? s.replace(c, () => UI[c]) : s; };
  const nodeList = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = nodeList.nextNode())) if (!/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) { const v = one(n.data); if (v !== n.data) n.data = v; }
  for (const a of READABLES) for (const e of root.querySelectorAll(`[${a}]`)) e.setAttribute(a, one(e.getAttribute(a)));
}

function addressLanguage() {
  const url = new URL(location.href), requested = url.searchParams.get('lang');
  if (requested !== null) { url.searchParams.delete('lang'); history.replaceState(history.state, '', url); }
  if (isKnown(requested)) saveChoice(requested);
  return wantedLanguage(requested);
}
export function changeLanguage(l) {
  if (l === language) return;
  if (saveChoice(l)) return location.reload();
  const url = new URL(location.href); url.searchParams.set('lang', l); location.replace(url);
}

if (globalThis.document && globalThis.location) {
  const l = addressLanguage();
  if (l !== 'en') {
    // Without its translations, the site stays readable in English
    try { UI = await read(`languages/${l}.json`); language = l; } catch (e) { console.error('Translations not available', e); }
  }
  document.documentElement.lang = language; translatePage();
  addEventListener('storage', e => { if (e.key === KEY && isKnown(e.newValue)) location.reload(); });
}
