// Choice of language: a flag button (home page, tree, slideshow), which opens the list of languages (languages.js). Style: css/language.css.
import { changeLanguage, language, tr } from './language.js';
import { LANGUAGES } from './languages.js';
const flagOf = l => `<svg class="flagOf" viewBox="0 0 24 16" width="24" height="16" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${LANGUAGES[l].flagOf}</svg>`;

// Puts the button just before or after an element of the header (where: 'beforebegin', 'afterend')
export function setUpLanguageChoice(landmark, whereAt) {
  const box = document.createElement('div'), title = `${tr('Change language')} (${LANGUAGES[language].name})`;
  box.className = 'language';
  box.innerHTML = `<button type="button" class="language-button" aria-expanded="false" aria-controls="languages" aria-label="${title}" title="${title}">${flagOf(language)}<span>${language.toUpperCase()}</span>
      <svg class="language-arrow" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="m2 3.5 3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <ul id="languages" hidden>${Object.entries(LANGUAGES).map(([l, { name }]) => `<li><button type="button" lang="${l}" data-language="${l}"${l === language ? ' aria-current="true"' : ''}>${flagOf(l)}<span>${name}</span></button></li>`).join('')}</ul>`;
  const button = box.querySelector('.language-button'), listEl = box.querySelector('ul'), choice = [...listEl.querySelectorAll('button')];
  const openIt = o => { listEl.hidden = !o; button.setAttribute('aria-expanded', o); };
  button.onclick = () => { openIt(listEl.hidden); if (!listEl.hidden) listEl.querySelector('[aria-current]').focus({ preventScroll: true }); };
  listEl.onclick = e => { const b = e.target.closest('[data-language]'); if (b) { openIt(false); button.focus(); changeLanguage(b.dataset.language); } };
  // The keys stay with the list: Escape does not also close the profile, the arrows do not change story
  box.addEventListener('keydown', e => {
    if (listEl.hidden) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], i = choice.indexOf(document.activeElement);
    if (e.key === 'Escape') { openIt(false); button.focus(); } else if (step) choice[(i + step + choice.length) % choice.length].focus();
    if (e.key !== 'Tab') e.stopPropagation();
    if (step || e.key === 'Escape') e.preventDefault();
  });
  box.addEventListener('focusout', e => { if (e.relatedTarget && !box.contains(e.relatedTarget)) openIt(false); });
  document.addEventListener('pointerdown', e => { if (!box.contains(e.target)) openIt(false); }, true);
  landmark.insertAdjacentElement(whereAt, box);
}
