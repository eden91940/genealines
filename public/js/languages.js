// The languages of the site: the only list to complete to add one. Without dependencies; readable without an invitation (entry page).
// A language is: one line here; languages/<code>.json, { "English text": "translation" };
// its kinship words in kinship-grammars.js (until then, the English ones); its phrases of doubt in certainty.js.
// Check: node tools/test_languages.mjs; texts to translate: node tools/translations.mjs --interface <code>
import { FALLBACK } from './settings.js';
// Flags 24 × 16: drawn here, because Windows does not show flag emojis
const bands = (cs, standing) => cs.map((c, i) => standing ? `<path fill="${c}" d="M${i * 8} 0h8v16h-8z"/>` : `<path fill="${c}" d="M0 ${i * 16 / 3}h24v${16 / 3}H0z"/>`).join('');
export const LANGUAGES = {
  en: { name: 'English', flagOf: '<path fill="#012169" d="M0 0h24v16H0z"/><path stroke="#fff" stroke-width="3.2" d="m0 0 24 16M24 0 0 16"/><path stroke="#c8102e" stroke-width="1.3" d="m0 0 24 16M24 0 0 16"/><path stroke="#fff" stroke-width="5.4" d="M12 0v16M0 8h24"/><path stroke="#c8102e" stroke-width="3.2" d="M12 0v16M0 8h24"/>' },
  fr: { name: 'Français', flagOf: bands(['#002654', '#fff', '#ce1126'], true) },
  it: { name: 'Italiano', flagOf: bands(['#009246', '#fff', '#ce2b37'], true) },
  de: { name: 'Deutsch', flagOf: bands(['#000', '#d00', '#ffce00']) },
  es: { name: 'Español', flagOf: '<path fill="#aa151b" d="M0 0h24v16H0z"/><path fill="#f1bf00" d="M0 4h24v8H0z"/>' },
};
export const isKnown = l => typeof l === 'string' && Object.hasOwn(LANGUAGES, l);
export const KEY = 'genealines.language';
export const readChoice = () => { try { return localStorage.getItem(KEY) ?? localStorage.getItem('arbre.langue'); } catch { return null; /* private browsing */ } };
// "arbre.langue": key from before version 2.0.0, still read. True if the device kept the choice
export const saveChoice = l => { try { localStorage.setItem(KEY, l); return localStorage.getItem(KEY) === l; } catch { return false; } };
// requested: language of the address (?lang=de), otherwise that of the device, otherwise that of the browser
export const wantedLanguage = requested => [requested, readChoice(), ...(globalThis.navigator?.languages || []).map(x => String(x).slice(0, 2).toLowerCase())].find(isKnown) || FALLBACK;

// Entry page and choice of the tree, outside any tree. Without an answer, the page stays in English. Elsewhere: language.js
const loaded = { en: {} };
export const entryTexts = async l => loaded[l] ??= await fetch(`/languages/${l}.json`, { cache: 'no-cache' }).then(r => r.ok ? r.json() : undefined).catch(() => undefined) ?? {};
// Places of a tree (server/trees.js): one text, or one per language
export const placesOf = (c, l) => typeof c?.places === 'object' && c.places ? c.places[l] ?? Object.values(c.places)[0] : c?.places || '';
