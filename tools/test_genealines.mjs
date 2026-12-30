// Version tracking: node tools/test_genealines.mjs. Installs two versions of a fake project in a fake site (no network).
// In a site that tracks a version (genealines.json), also checks that its code is that of this version.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { readTracking, modified } from './genealines.mjs';
import { VERSION } from '../public/js/version.js';

test('the site\'s code is that of the tracked version', { skip: !readTracking() && 'no version tracked' }, () => {
  const s = readTracking(); assert.equal(s.version, VERSION);
  assert.deepEqual(modified(s), [], 'code files changed here: change them in the open project, then node tools/genealines.mjs <version>');
});

test('install, update, refuse', () => {
  const T = mkdtempSync(join(tmpdir(), 'trial-genealines-')), P = join(T, 'project'), S = join(T, 'site'), tool = resolve('tools/genealines.mjs');
  const write = (d, f, t) => { mkdirSync(dirname(join(d, f)), { recursive: true }); writeFileSync(join(d, f), t); }, read = f => readFileSync(join(S, f), 'utf8');
  const git = (d, ...a) => execFileSync('git', ['-C', d, '-c', 'user.name=Trial', '-c', 'user.email=a@example.org', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...a], { stdio: 'pipe' });
  const keepItem = d => { git(d, 'add', '-A'); git(d, 'commit', '-qm', 'trial'); };
  const launch = (...a) => spawnSync(process.execPath, [tool, ...a, '--repo', P], { cwd: S, encoding: 'utf8' });
  const publish = v => { write(P, 'public/js/version.js', `export const VERSION = '${v}';\n`); keepItem(P); git(P, 'tag', `v${v}`); };
  try {
    for (const d of [P, S]) { mkdirSync(d); git(d, 'init', '-q'); }
    write(P, 'public/js/a.js', 'one\n'); write(P, 'public/js/oldP.js', 'x\n'); write(P, 'server/trees.js', 'examples\n'); write(P, 'public/js/settings.js', 'fresh\n'); write(P, 'public/trees/example/f.json', '{}'); write(P, 'README.md', 'project'); publish('1.9.0');
    write(S, 'server/trees.js', 'mine\n'); write(S, 'README.md', 'my site'); write(S, 'public/js/a.js', 'old\n'); keepItem(S);
    let r = launch('1.9.0'); assert.equal(r.status, 0, r.stderr); keepItem(S);
    assert.equal(read('public/js/a.js'), 'one\n'); assert.equal(read('server/trees.js'), 'mine\n'); assert.equal(read('README.md'), 'my site'); assert.equal(read('public/js/settings.js'), 'fresh\n'); assert.ok(!existsSync(join(S, 'public/trees')));

    rmSync(join(P, 'public/js/oldP.js')); write(P, 'public/js/a.js', 'two\n'); publish('1.10.0');
    assert.match(launch().stdout, /1\.9\.0.*version 1\.10\.0 ready/);
    // Code file changed here: refusal, then replacement on request
    write(S, 'public/js/a.js', 'my own\n'); assert.equal(launch('latest').status, 1); assert.equal(read('public/js/a.js'), 'my own\n'); keepItem(S);
    r = launch('latest'); assert.equal(r.status, 1); assert.match(r.stderr, /public\/js\/a\.js/); assert.equal(read('public/js/a.js'), 'my own\n');
    r = launch('latest', '--force'); assert.equal(r.status, 0, r.stderr); assert.equal(read('public/js/a.js'), 'two\n'); assert.ok(!existsSync(join(S, 'public/js/oldP.js'))); assert.match(launch().stdout, /1\.10\.0.*up to date\nNo code file/); keepItem(S);
    // Code outside git: a fresh copy of the repository gets it back, identical; already there, nothing to do; a moved tag is refused
    const C = join(T, 'copy'), inCopy = (...a) => spawnSync(process.execPath, [tool, ...a, '--repo', P], { cwd: C, encoding: 'utf8' });
    git(S, 'rm', '-q', '--cached', 'public/js/a.js'); write(S, '.gitignore', '/public/js/a.js\n'); write(S, 'public/js/site-version.js', "export const SITE = '1.0.0';\n"); keepItem(S);
    execFileSync('git', ['clone', '-q', '-c', 'core.autocrlf=false', S, C], { stdio: 'pipe' }); assert.ok(!existsSync(join(C, 'public/js/a.js')));
    r = inCopy('install'); assert.equal(r.status, 0, r.stderr); assert.equal(readFileSync(join(C, 'public/js/a.js'), 'utf8'), 'two\n'); assert.match(inCopy('install').stdout, /already in place/);
    assert.equal(execFileSync('git', ['-C', C, 'status', '--porcelain'], { encoding: 'utf8' }), '');
    write(C, 'public/js/a.js', 'my own\n'); assert.equal(inCopy('install').status, 1); assert.equal(readFileSync(join(C, 'public/js/a.js'), 'utf8'), 'my own\n');
    rmSync(join(C, 'public/js/a.js')); write(P, 'public/js/a.js', 'other\n'); keepItem(P); git(P, 'tag', '-f', 'v1.10.0');
    r = inCopy('install'); assert.equal(r.status, 1); assert.match(r.stderr, /no longer the one noted/); assert.ok(!existsSync(join(C, 'public/js/a.js')));
    // Site from before version 2.0.0: old names read, old code files removed, the site's own file kept
    const s = JSON.parse(read('genealines.json')); write(S, 'outils/verifier.py', 'x\n'); write(S, 'serveur/arbres.js', 'my trees\n');
    const { fichiers } = { fichiers: { ...s.files, 'outils/verifier.py': createHash('sha256').update('x\n').digest('hex').slice(0, 16) } };
    write(S, 'genealines.json', JSON.stringify({ depot: s.repo, version: s.version, commit: s.commit, fichiers })); keepItem(S); write(P, 'public/js/a.js', 'three\n'); publish('2.0.0');
    write(P, 'tools/genealines.mjs', 'y\n'); keepItem(P); git(P, 'tag', '-f', 'v2.0.0'); write(S, 'tools/genealines.mjs', 'y\n');   // the new tool, just downloaded
    r = launch('2.0.0'); assert.equal(r.status, 0, r.stderr); assert.equal(read('public/js/a.js'), 'three\n'); assert.ok(!existsSync(join(S, 'outils/verifier.py'))); assert.equal(read('serveur/arbres.js'), 'my trees\n');
    const n = JSON.parse(read('genealines.json')); assert.equal(n.repo, s.repo); assert.ok(n.files && !n.fichiers && !n.depot); keepItem(S); write(P, 'public/js/a.js', 'two\n'); publish('2.0.1'); assert.equal(launch('latest').status, 0);
    // Unknown version, or a name that is not one: nothing changes
    for (const v of ['3.0.0', '../x']) assert.equal(launch(v).status, 1); assert.equal(read('public/js/a.js'), 'two\n');
  } finally { rmSync(T, { recursive: true, force: true, maxRetries: 5 }); }
});
