// The families of the tree as a title (meta.title, "Valmont, Aubrac, Keller, Delorme"): home page, slideshow and "Who are you?".
// Each name is underlined in the colour of its line on the chart; a title that is not a list of families stays plain text.
import { tr, trN } from './language.js';
import { esc } from './text.js';
export function familiesTitle(D) {
  return (D.meta.title || tr('Family tree')).split(/,\s*/).map(n => {
    const c = D.meta.families?.[n.toUpperCase()]?.color;
    return c ? `<span class="nf" style="--nf:${esc(c)}">${esc(n)}</span>` : esc(n);
  }).join(', ');
}
export const counting = (n, f) => `${trN(n, '{0} person', '{0} people', n)}, ${trN(f, '{0} family', '{0} families', f)}`;
