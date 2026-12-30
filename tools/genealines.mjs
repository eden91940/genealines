// The version of Genealines used by this site. The code comes from the open project; your trees, settings and documents are never touched.
//   node tools/genealines.mjs            installed version, latest published version, code files changed here
//   node tools/genealines.mjs 2.0.0      installs this version ("latest": the most recent one)
//   node tools/genealines.mjs install    puts back the code of the version noted, in a copy of the repository that does not hold it ("Without a copy of the code", README.md)
//   --force      also replaces the code files changed here        --repo <address or folder>     another source than the one in genealines.json
// genealines.json keeps the version, its commit and the hash of each file. Nothing is committed to git: read (git diff), test, then commit.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const TRACKING = 'genealines.json', REPO = 'https://github.com/eden91940/genealines';
// The code of the project; in these folders, the YOURS files are copied only if they are missing
export const CODE = /^(public\/[^/]+|public\/(js|css|languages)\/.+|server\/.+|tools\/.+)$/;
export const YOURS = new Set(['server/trees.js', 'tools/specifics.mjs', 'public/js/settings.js', 'public/js/site-version.js', 'public/favicon.svg', 'public/apple-touch-icon.png']);

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }).trim();
const stop = m => { console.error(m); process.exit(1); };
// Windows line endings ignored in texts
const fingerprint = f => { const b = readFileSync(f); return createHash('sha256').update(/\.(png|jpe?g|webp|ico)$/.test(f) ? b : b.toString('utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 16); };
// Before version 2.0.0, genealines.json and the folders had French names: still read, and the old code files are removed by the update
const OLD_CODE = /^(public\/langues|serveur|outils)\/.+$/;
export function readTracking() {
  if (!existsSync(TRACKING)) return null;
  const { depot, fichiers, ...s } = JSON.parse(readFileSync(TRACKING, 'utf8'));
  return { ...s, repo: s.repo || depot, files: s.files || fichiers };
}
// Code files that are no longer those of the installed version
export const modified = s => Object.entries(s.files).filter(([f, e]) => !YOURS.has(f) && (!existsSync(f) || fingerprint(f) !== e)).map(([f]) => f);
const isNewer = (a, b) => { const [x, y] = [a, b].map(v => v.split('.').map(Number)), i = x.findIndex((n, k) => n !== y[k]); return i >= 0 && x[i] > y[i]; };
const published = repo => [...git('ls-remote', '--tags', repo).matchAll(/refs\/tags\/v(\d+\.\d+\.\d+)$/gm)].map(m => m[1]).sort((a, b) => isNewer(a, b) ? 1 : -1);

function state(s, repo) {
  if (!s) return console.log(`No ${TRACKING}: version not tracked. To track it: node tools/genealines.mjs latest`);
  const m = modified(s); let d = null; try { d = published(repo).at(-1); } catch { /* offline */ }
  console.log(`Genealines ${s.version} (${s.commit.slice(0, 7)})${!d ? '; latest version unknown (network?)' : isNewer(d, s.version) ? `; version ${d} ready: node tools/genealines.mjs ${d}` : ', up to date'}`);
  console.log(m.length ? `${m.length} code file(s) changed here, lost at the next update:\n  ${m.join('\n  ')}` : 'No code file changed here.');
}

// Without a copy of the code in git: puts it back before a trial, a test or a deployment. Already there: nothing to do, even offline.
function restoreCode(s, repo, force) {
  if (!s) stop(`No ${TRACKING}: no version noted.`);
  if (!modified(s).length) return console.log(`Genealines ${s.version}: code already in place.`);
  install(s.version, s, repo, force, true);
}

function install(wantedOne, s, repo, force, putBack = false) {
  const v = wantedOne === 'latest' ? published(repo).at(-1) : wantedOne.replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(v || '')) stop('Expected a version: 1.2.0, or "latest".');
  // A missing file is not a change to lose: the code may not be in git
  const m = s ? modified(s).filter(existsSync) : [];
  if (m.length && !force) stop(`Code files changed here, nothing was touched:\n  ${m.join('\n  ')}\nOffer these changes to the open project, or run again with --force to replace them.`);
  const there = mkdtempSync(join(tmpdir(), 'genealines-'));
  try {
    git('clone', '--quiet', '--depth', '1', '--branch', `v${v}`, '-c', 'core.autocrlf=false', '-c', 'advice.detachedHead=false', repo, there);
    if (readFileSync(join(there, 'public/js/version.js'), 'utf8').match(/VERSION = '([^']+)'/)?.[1] !== v) stop(`The tag v${v} and public/js/version.js do not give the same version: nothing was touched.`);
    const allOf = git('-C', there, 'ls-files').split('\n').filter(f => CODE.test(f)), files = {}, commit = git('-C', there, 'rev-parse', 'HEAD');
    // Everything that will be replaced must be in git: one can always go back
    const waiting = git('status', '--porcelain', '--', TRACKING, ...allOf.filter(f => !YOURS.has(f) && !(existsSync(f) && fingerprint(f) === fingerprint(join(there, f)))));
    if (waiting && !putBack) stop(`Changes are waiting in code files: save them first (git commit).\n${waiting}`);
    // The version noted must be exactly the one of that time: a moved tag or a changed file stops everything
    if (putBack && (commit !== s.commit || Object.entries(s.files).some(([f, e]) => !YOURS.has(f) && (!allOf.includes(f) || fingerprint(join(there, f)) !== e)))) stop(`Version ${v} as published is no longer the one noted in ${TRACKING}: nothing was touched.`);
    for (const f of allOf) {
      if (YOURS.has(f) && existsSync(f)) continue;
      mkdirSync(dirname(f), { recursive: true }); copyFileSync(join(there, f), f); if (!YOURS.has(f)) files[f] = fingerprint(f);
    }
    if (putBack) return console.log(`Genealines ${v} (${commit.slice(0, 7)}): ${Object.keys(files).length} files restored, matching ${TRACKING}.`);
    const gone = Object.keys(s?.files || {}).filter(f => !allOf.includes(f) && (CODE.test(f) || OLD_CODE.test(f))); for (const f of gone) rmSync(f, { force: true });
    writeFileSync(TRACKING, JSON.stringify({ repo: s?.repo || REPO, version: v, commit, files }, null, 1) + '\n');
    console.log(`Genealines ${s ? `${s.version} → ` : ''}${v}: ${allOf.length} files, ${gone.length} removed. Read (git diff), test (npm test), then commit.`);
  } finally { rmSync(there, { recursive: true, force: true }); }
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('tools/genealines.mjs')) {
  const a = process.argv.slice(2), i = a.indexOf('--repo'), other = i >= 0 ? a.splice(i, 2)[1] : null, force = a.includes('--force'), wantedOne = a.find(x => !x.startsWith('--')), s = readTracking();
  try { if (wantedOne === 'install') restoreCode(s, other || s?.repo || REPO, force); else if (wantedOne) install(wantedOne, s, other || s?.repo || REPO, force); else state(s, other || s?.repo || REPO); } catch (e) { stop(`Failed: ${e.stderr || e.message}`); }
}
