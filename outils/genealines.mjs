// La version de Genealines utilisée par ce site. Le code vient du projet ouvert ; vos arbres, réglages et documents ne sont jamais touchés.
//   node outils/genealines.mjs            version installée, dernière version publiée, fichiers du code modifiés ici
//   node outils/genealines.mjs 1.2.0      installe cette version (« derniere » : la plus récente)
//   node outils/genealines.mjs installer  remet le code de la version notée, sur une copie du dépôt qui ne le contient pas (« Without a copy of the code », README.md)
//   --forcer     remplace aussi les fichiers du code modifiés ici        --depot <adresse ou dossier>     autre source que celle de genealines.json
// genealines.json garde la version, son commit et l'empreinte de chaque fichier. Rien n'est enregistré dans git : relire (git diff), tester, puis enregistrer.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const SUIVI = 'genealines.json', DEPOT = 'https://github.com/eden91940/genealines';
// Le code du projet ; dans ces dossiers, les fichiers A_VOUS ne sont copiés que s'ils manquent
export const CODE = /^(public\/[^/]+|public\/(js|css|langues)\/.+|serveur\/.+|outils\/.+)$/;
export const A_VOUS = new Set(['serveur/arbres.js', 'outils/particularites.mjs', 'public/js/reglages.js', 'public/js/version-site.js', 'public/favicon.svg', 'public/apple-touch-icon.png']);

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }).trim();
const arret = m => { console.error(m); process.exit(1); };
// Fins de ligne de Windows ignorées dans les textes
const empreinte = f => { const b = readFileSync(f); return createHash('sha256').update(/\.(png|jpe?g|webp|ico)$/.test(f) ? b : b.toString('utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 16); };
export const lireSuivi = () => existsSync(SUIVI) ? JSON.parse(readFileSync(SUIVI, 'utf8')) : null;
// Fichiers du code qui ne sont plus ceux de la version installée
export const modifies = s => Object.entries(s.fichiers).filter(([f, e]) => !A_VOUS.has(f) && (!existsSync(f) || empreinte(f) !== e)).map(([f]) => f);
const plusRecente = (a, b) => { const [x, y] = [a, b].map(v => v.split('.').map(Number)), i = x.findIndex((n, k) => n !== y[k]); return i >= 0 && x[i] > y[i]; };
const publiees = depot => [...git('ls-remote', '--tags', depot).matchAll(/refs\/tags\/v(\d+\.\d+\.\d+)$/gm)].map(m => m[1]).sort((a, b) => plusRecente(a, b) ? 1 : -1);

function etat(s, depot) {
  if (!s) return console.log(`Pas de ${SUIVI} : version non suivie. Pour la suivre : node outils/genealines.mjs derniere`);
  const m = modifies(s); let d = null; try { d = publiees(depot).at(-1); } catch { /* sans réseau */ }
  console.log(`Genealines ${s.version} (${s.commit.slice(0, 7)})${!d ? ' ; dernière version inconnue (réseau ?)' : plusRecente(d, s.version) ? ` ; version ${d} disponible : node outils/genealines.mjs ${d}` : ', à jour'}`);
  console.log(m.length ? `${m.length} fichier(s) du code modifié(s) ici, perdus à la prochaine mise à jour :\n  ${m.join('\n  ')}` : 'Aucun fichier du code modifié ici.');
}

// Sans copie du code dans git : le remettre avant un essai, un test ou une mise en ligne. Déjà là : rien à faire, même sans réseau.
function remettreCode(s, depot, forcer) {
  if (!s) arret(`Pas de ${SUIVI} : aucune version notée.`);
  if (!modifies(s).length) return console.log(`Genealines ${s.version} : code déjà en place.`);
  installer(s.version, s, depot, forcer, true);
}

function installer(voulue, s, depot, forcer, remettre = false) {
  const v = voulue === 'derniere' ? publiees(depot).at(-1) : voulue.replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(v || '')) arret('Version attendue : 1.2.0, ou « derniere ».');
  // Un fichier absent n'est pas une modification à perdre : le code peut ne pas être dans git
  const m = s ? modifies(s).filter(existsSync) : [];
  if (m.length && !forcer) arret(`Fichiers du code modifiés ici, rien n'a été touché :\n  ${m.join('\n  ')}\nPropose ces changements au projet ouvert, ou relance avec --forcer pour les remplacer.`);
  const la = mkdtempSync(join(tmpdir(), 'genealines-'));
  try {
    git('clone', '--quiet', '--depth', '1', '--branch', `v${v}`, '-c', 'core.autocrlf=false', '-c', 'advice.detachedHead=false', depot, la);
    if (readFileSync(join(la, 'public/js/version.js'), 'utf8').match(/VERSION = '([^']+)'/)?.[1] !== v) arret(`L'étiquette v${v} et public/js/version.js ne disent pas la même version : rien n'a été touché.`);
    const tous = git('-C', la, 'ls-files').split('\n').filter(f => CODE.test(f)), fichiers = {}, commit = git('-C', la, 'rev-parse', 'HEAD');
    // Tout ce qui sera remplacé doit être dans git : on peut toujours revenir en arrière
    const attente = git('status', '--porcelain', '--', SUIVI, ...tous.filter(f => !A_VOUS.has(f)));
    if (attente && !remettre) arret(`Des modifications attendent dans des fichiers du code : enregistre-les d'abord (git commit).\n${attente}`);
    // La version notée doit être exactement celle d'alors : une étiquette déplacée ou un fichier changé arrête tout
    if (remettre && (commit !== s.commit || Object.entries(s.fichiers).some(([f, e]) => !A_VOUS.has(f) && (!tous.includes(f) || empreinte(join(la, f)) !== e)))) arret(`La version ${v} publiée n'est plus celle notée dans ${SUIVI} : rien n'a été touché.`);
    for (const f of tous) {
      if (A_VOUS.has(f) && existsSync(f)) continue;
      mkdirSync(dirname(f), { recursive: true }); copyFileSync(join(la, f), f); if (!A_VOUS.has(f)) fichiers[f] = empreinte(f);
    }
    if (remettre) return console.log(`Genealines ${v} (${commit.slice(0, 7)}) : ${Object.keys(fichiers).length} fichiers remis, conformes à ${SUIVI}.`);
    const partis = Object.keys(s?.fichiers || {}).filter(f => !tous.includes(f) && CODE.test(f)); for (const f of partis) rmSync(f, { force: true });
    writeFileSync(SUIVI, JSON.stringify({ depot: s?.depot || DEPOT, version: v, commit, fichiers }, null, 1) + '\n');
    console.log(`Genealines ${s ? `${s.version} → ` : ''}${v} : ${tous.length} fichiers, ${partis.length} retiré(s). Relis (git diff), teste (npm test), puis enregistre.`);
  } finally { rmSync(la, { recursive: true, force: true }); }
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('outils/genealines.mjs')) {
  const a = process.argv.slice(2), i = a.indexOf('--depot'), autre = i >= 0 ? a.splice(i, 2)[1] : null, forcer = a.includes('--forcer'), voulue = a.find(x => !x.startsWith('--')), s = lireSuivi();
  try { if (voulue === 'installer') remettreCode(s, autre || s?.depot || DEPOT, forcer); else if (voulue) installer(voulue, s, autre || s?.depot || DEPOT, forcer); else etat(s, autre || s?.depot || DEPOT); } catch (e) { arret(`Échec : ${e.stderr || e.message}`); }
}
