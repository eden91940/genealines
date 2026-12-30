// Petites fonctions de texte communes à toutes les pages : échappement HTML, noms de personnes et de familles, formes et couleurs.
// Test : node outils/tester_texte.mjs
import { trad } from './langue.js';

const ENTITES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
// Tout texte venu des données passe par ici avant innerHTML, y compris dans les infobulles et icônes de Leaflet, qui sont du HTML
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ENTITES[c]);
// Un mot à trait d'union (« dix-neuf », « arrière-grand-père ») n'est jamais coupé en fin de ligne
export const insecable = t => esc(t).replace(/[^\s]+-[^\s]+/g, m => m.length < 24 ? `<span class="mot">${m}</span>` : m);

// Nom de famille, en majuscules dans les données : « DI MONTE » → « Di Monte », « D'ARCO » → « D'Arco »
export const cap = t => (t || '').toLowerCase().replace(/(^|[\s'’(-])(\p{L})/gu, (_, avant, lettre) => avant + lettre.toUpperCase());
export const fam = p => p.famille || p.nom || '';
export const nom = p => `${p.prenom || ''} ${cap(p.nom)}`.trim();

// Date approchée, avant, après : « v. 1850 », « av. 1926 », « ap. 1900 »
export const QUAL = { '~': trad('v.') + '\u00a0', '<': trad('av.') + '\u00a0', '>': trad('ap.') + '\u00a0' };

// Couleur d'une famille : celle des données, sinon une teinte stable tirée du nom
export const teinte = f => { let h = 0; for (const c of f) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
export const couleurDe = D => f => D.meta.familles?.[f]?.couleur || `hsl(${teinte(f)} 38% 42%)`;
// Forme = sexe, comme les gares du plan : rond = femme, carré arrondi = homme, losange = inconnu
const FORMES = { F: 'M-6,0a6,6 0 1,0 12,0a6,6 0 1,0 -12,0Z', M: 'M-3.6-5.6H3.6Q5.6-5.6 5.6-3.6V3.6Q5.6 5.6 3.6 5.6H-3.6Q-5.6 5.6-5.6 3.6V-3.6Q-5.6-5.6-3.6-5.6Z' };
export const tracer = sexe => FORMES[sexe] || 'M0-7L7 0 0 7-7 0Z';
