// Les langues du site : la seule liste à compléter pour en ajouter une. Sans dépendance ; lisible sans invitation (page d'entrée).
// Une langue, c'est : une ligne ici ; langues/<code>.json, { "texte français": "traduction" } ;
// ses mots de la parenté dans parente-grammaires.js (en attendant, ceux de l'anglais) ; ses formules de doute dans certitude.js.
// Contrôle : node outils/tester_langues.mjs ; textes à traduire : node outils/traductions.mjs --interface <code>
// Drapeaux 24 × 16 : dessinés ici, car Windows n'affiche pas les drapeaux en emoji
const bandes = (cs, debout) => cs.map((c, i) => debout ? `<path fill="${c}" d="M${i * 8} 0h8v16h-8z"/>` : `<path fill="${c}" d="M0 ${i * 16 / 3}h24v${16 / 3}H0z"/>`).join('');
export const LANGUES = {
  fr: { nom: 'Français', drapeau: bandes(['#002654', '#fff', '#ce1126'], true) },
  en: { nom: 'English', drapeau: '<path fill="#012169" d="M0 0h24v16H0z"/><path stroke="#fff" stroke-width="3.2" d="m0 0 24 16M24 0 0 16"/><path stroke="#c8102e" stroke-width="1.3" d="m0 0 24 16M24 0 0 16"/><path stroke="#fff" stroke-width="5.4" d="M12 0v16M0 8h24"/><path stroke="#c8102e" stroke-width="3.2" d="M12 0v16M0 8h24"/>' },
  it: { nom: 'Italiano', drapeau: bandes(['#009246', '#fff', '#ce2b37'], true) },
  de: { nom: 'Deutsch', drapeau: bandes(['#000', '#d00', '#ffce00']) },
};
// Langue d'un visiteur dont le navigateur n'en demande aucune de la liste
export const SECOURS = 'en';
export const connue = l => typeof l === 'string' && Object.hasOwn(LANGUES, l);
const CLE = 'arbre.langue';
export const lireChoix = () => { try { return localStorage.getItem(CLE); } catch { return null; /* navigation privée */ } };
// Vrai si l'appareil a gardé le choix
export const garderChoix = l => { try { localStorage.setItem(CLE, l); return localStorage.getItem(CLE) === l; } catch { return false; } };
// demandee : langue de l'adresse (?lang=de), sinon celle de l'appareil, sinon celle du navigateur
export const langueVoulue = demandee => [demandee, lireChoix(), ...(globalThis.navigator?.languages || []).map(x => String(x).slice(0, 2).toLowerCase())].find(connue) || SECOURS;

// Page d'entrée et choix de l'arbre, hors de tout arbre. Sans réponse, la page reste en français. Ailleurs : langue.js
const lus = { fr: {} };
export const textesEntree = async l => lus[l] ??= await fetch(`/langues/${l}.json`, { cache: 'no-cache' }).then(r => r.ok ? r.json() : undefined).catch(() => undefined) ?? {};
// Lieux d'un arbre (serveur/arbres.js) : un texte, ou un par langue
export const lieuxDe = (c, l) => typeof c?.lieux === 'object' && c.lieux ? c.lieux[l] ?? Object.values(c.lieux)[0] : c?.lieux || '';
