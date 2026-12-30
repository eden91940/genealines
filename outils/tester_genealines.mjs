// Suivi de version : node outils/tester_genealines.mjs. Installe deux versions d'un faux projet dans un faux site (aucun réseau).
// Dans un site qui suit une version (genealines.json), vérifie aussi que son code est bien celui de cette version.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { lireSuivi, modifies } from './genealines.mjs';
import { VERSION } from '../public/js/version.js';

test('le code du site est celui de la version suivie', { skip: !lireSuivi() && 'version non suivie' }, () => {
  const s = lireSuivi(); assert.equal(s.version, VERSION);
  assert.deepEqual(modifies(s), [], 'fichiers du code modifiés ici : les changer dans le projet ouvert, puis node outils/genealines.mjs <version>');
});

test('installer, mettre à jour, refuser', () => {
  const T = mkdtempSync(join(tmpdir(), 'essai-genealines-')), P = join(T, 'projet'), S = join(T, 'site'), outil = resolve('outils/genealines.mjs');
  const ecrire = (d, f, t) => { mkdirSync(dirname(join(d, f)), { recursive: true }); writeFileSync(join(d, f), t); }, lire = f => readFileSync(join(S, f), 'utf8');
  const git = (d, ...a) => execFileSync('git', ['-C', d, '-c', 'user.name=Essai', '-c', 'user.email=a@example.org', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...a], { stdio: 'pipe' });
  const garder = d => { git(d, 'add', '-A'); git(d, 'commit', '-qm', 'essai'); };
  const lancer = (...a) => spawnSync(process.execPath, [outil, ...a, '--depot', P], { cwd: S, encoding: 'utf8' });
  const publier = v => { ecrire(P, 'public/js/version.js', `export const VERSION = '${v}';\n`); garder(P); git(P, 'tag', `v${v}`); };
  try {
    for (const d of [P, S]) { mkdirSync(d); git(d, 'init', '-q'); }
    ecrire(P, 'public/js/a.js', 'un\n'); ecrire(P, 'public/js/vieux.js', 'x\n'); ecrire(P, 'serveur/arbres.js', 'exemples\n'); ecrire(P, 'public/js/reglages.js', 'neuf\n'); ecrire(P, 'public/arbres/exemple/f.json', '{}'); ecrire(P, 'README.md', 'projet'); publier('1.9.0');
    ecrire(S, 'serveur/arbres.js', 'les miens\n'); ecrire(S, 'README.md', 'mon site'); ecrire(S, 'public/js/a.js', 'ancien\n'); garder(S);
    let r = lancer('1.9.0'); assert.equal(r.status, 0, r.stderr); garder(S);
    assert.equal(lire('public/js/a.js'), 'un\n'); assert.equal(lire('serveur/arbres.js'), 'les miens\n'); assert.equal(lire('README.md'), 'mon site'); assert.equal(lire('public/js/reglages.js'), 'neuf\n'); assert.ok(!existsSync(join(S, 'public/arbres')));

    rmSync(join(P, 'public/js/vieux.js')); ecrire(P, 'public/js/a.js', 'deux\n'); publier('1.10.0');
    assert.match(lancer().stdout, /1\.9\.0.*version 1\.10\.0 disponible/);
    // Fichier du code changé ici : refus, puis remplacement demandé
    ecrire(S, 'public/js/a.js', 'à moi\n'); assert.equal(lancer('derniere').status, 1); assert.equal(lire('public/js/a.js'), 'à moi\n'); garder(S);
    r = lancer('derniere'); assert.equal(r.status, 1); assert.match(r.stderr, /public\/js\/a\.js/); assert.equal(lire('public/js/a.js'), 'à moi\n');
    r = lancer('derniere', '--forcer'); assert.equal(r.status, 0, r.stderr); assert.equal(lire('public/js/a.js'), 'deux\n'); assert.ok(!existsSync(join(S, 'public/js/vieux.js'))); assert.match(lancer().stdout, /1\.10\.0.*à jour\nAucun fichier/); garder(S);
    // Code hors de git : une copie neuve du dépôt le retrouve, identique ; déjà là, rien à faire ; une étiquette déplacée est refusée
    const C = join(T, 'copie'), dans = (...a) => spawnSync(process.execPath, [outil, ...a, '--depot', P], { cwd: C, encoding: 'utf8' });
    git(S, 'rm', '-q', '--cached', 'public/js/a.js'); ecrire(S, '.gitignore', '/public/js/a.js\n'); ecrire(S, 'public/js/version-site.js', "export const SITE = '1.0.0';\n"); garder(S);
    execFileSync('git', ['clone', '-q', '-c', 'core.autocrlf=false', S, C], { stdio: 'pipe' }); assert.ok(!existsSync(join(C, 'public/js/a.js')));
    r = dans('installer'); assert.equal(r.status, 0, r.stderr); assert.equal(readFileSync(join(C, 'public/js/a.js'), 'utf8'), 'deux\n'); assert.match(dans('installer').stdout, /déjà en place/);
    assert.equal(execFileSync('git', ['-C', C, 'status', '--porcelain'], { encoding: 'utf8' }), '');
    ecrire(C, 'public/js/a.js', 'à moi\n'); assert.equal(dans('installer').status, 1); assert.equal(readFileSync(join(C, 'public/js/a.js'), 'utf8'), 'à moi\n');
    rmSync(join(C, 'public/js/a.js')); ecrire(P, 'public/js/a.js', 'autre\n'); garder(P); git(P, 'tag', '-f', 'v1.10.0');
    r = dans('installer'); assert.equal(r.status, 1); assert.match(r.stderr, /n'est plus celle notée/); assert.ok(!existsSync(join(C, 'public/js/a.js')));
    // Version inconnue, ou nom qui n'en est pas une : rien ne change
    for (const v of ['3.0.0', '../x']) assert.equal(lancer(v).status, 1); assert.equal(lire('public/js/a.js'), 'deux\n');
  } finally { rmSync(T, { recursive: true, force: true, maxRetries: 5 }); }
});
