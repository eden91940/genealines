// Test des photos dans les tuiles de la vue Couples : node outils/tester_vignettes.mjs
// Échoue (code 1) si une photo touche le texte ou déborde de la tuile, ou si elle n'est pas la plus grande possible.
import { placerVignette } from '../public/js/photos.js';
let ko = 0; const dire = (ok, quoi) => { if (!ok) { ko++; console.log(`ERREUR : ${quoi}`); } };
const W = 140, H = 64, m = 5, ecart = 5, L = (...t) => t.map(([droite, haut, bas]) => ({ droite, haut, bas }));

const court = placerVignette(L([50, 10, 26], [60, 26, 40], [70, 40, 55]), W, H);
dire(court.h === H - 2 * m && court.l === H - 2 * m, `texte court : carré de toute la hauteur attendu, reçu ${JSON.stringify(court)}`);
const etroit = placerVignette(L([50, 10, 26], [60, 26, 40], [95, 40, 55]), W, H);
dire(etroit.l === 35 && etroit.h === 43.75, `à côté des dates : portrait 4:5 de 35 px attendu, reçu ${JSON.stringify(etroit)}`);
const dessus = placerVignette(L([40, 10, 26], [130, 40, 55]), W, H);
dire(dessus.h === 34 && dessus.l === 34, `ligne du bas trop longue : photo au-dessus attendue, reçu ${JSON.stringify(dessus)}`);
dire(!placerVignette(L([134, 4, 60]), W, H), 'tuile pleine : aucune photo attendue');

// Tirages : jamais hors de la tuile, ni sur le texte ; proportions entre le carré et le 4:5
let g = 7; const alea = (a, b) => a + (g = g * 16807 % 2147483647) / 2147483647 * (b - a);
for (let i = 0; i < 5000; i++) {
  const w = alea(80, 210), h = alea(50, 100), n = 1 + Math.floor(alea(0, 4)), pas = (h - 16) / n;
  const ls = Array.from({ length: n }, (_, j) => ({ droite: alea(20, w - 8), haut: 8 + j * pas, bas: 8 + (j + 1) * pas })), r = placerVignette(ls, w, h);
  if (!r) continue;
  dire(m + r.h <= h - m + 1e-6 && w - m - r.l >= m - 1e-6, `tirage ${i} : photo hors de la tuile`);
  dire(!ls.some(l => l.haut < m + r.h && l.bas > m && l.droite + ecart > w - m - r.l + 1e-6), `tirage ${i} : photo sur le texte`);
  dire(r.h <= r.l * 1.25 + 1e-6, `tirage ${i} : photo trop haute`);
}
console.log(ko ? `=> ${ko} erreur(s).` : '=> tout est bon.');
process.exit(ko ? 1 : 0);
