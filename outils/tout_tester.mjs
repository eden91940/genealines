// Tous les tests à la fois : node outils/tout_tester.mjs (ou npm test)
//   --navigateur   ajoute les tests dans un vrai Chrome (tester_pages, tester_zoom), avec un serveur local lancé pour eux ; Internet nécessaire
// N'affiche que les échecs, avec leur sortie. Python et Pillow : pour l'ajout de photos et le contrôle des données.
import { PREMIER } from '../serveur/arbres.js';
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
const PY = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), CHROME = ['tester_pages.mjs', 'tester_zoom.mjs'];
const env = { ...process.env, PYTHONIOENCODING: 'utf-8' };
const arbres = readdirSync('public/arbres'), tests = [];
for (const f of readdirSync('outils').filter(f => /^tester_.*\.(mjs|py)$/.test(f) && !CHROME.includes(f)).sort()) {
  const cmd = [f.endsWith('.py') ? PY : process.execPath, `outils/${f}`];
  // Le plus long : un processus par arbre, et des parts pour les gros
  if (f === 'tester_disposition.mjs') for (const a of arbres) { const n = JSON.parse(readFileSync(`public/arbres/${a}/famille-${a}.json`, 'utf8')).personnes.length > 200 ? 6 : 1; for (let i = 1; i <= n; i++) tests.push([...cmd, a, `${i}/${n}`]); }
  else tests.push(cmd);
}
for (const a of arbres) tests.push([PY, 'outils/verifier.py', `public/arbres/${a}/famille-${a}.json`]);
let ko = 0;
const lancer = ([cmd, ...args]) => new Promise(fin => {
  const debut = Date.now(), p = spawn(cmd, args, { env }); let s = '';
  p.stdout.on('data', d => s += d); p.stderr.on('data', d => s += d); p.on('error', e => { s += e.message; });
  p.on('close', code => { const nom = args.join(' '), t = ((Date.now() - debut) / 1000).toFixed(1); if (code) { ko++; console.log(`ERREUR ${nom} (${t} s)\n${s.replace(/^/gm, '    ')}`); } else console.log(`ok     ${nom} (${t} s)`); fin(); });
});
const debut = Date.now(), file = [...tests].sort((a, b) => b.join().includes('disposition') - a.join().includes('disposition')), n = Math.max(2, Math.min(6, availableParallelism() - 1));
await Promise.all(Array.from({ length: n }, async () => { while (file.length) await lancer(file.shift()); }));
if (process.argv.includes('--navigateur')) {
  const port = +process.env.PORT || 8791, base = `http://localhost:${port}`, site = spawn(PY, ['outils/servir.py', String(port)], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let dit = ''; site.stderr.on('data', d => { dit = (dit + d).slice(-2000); });
  const pret = await new Promise(r => { site.stdout.once('data', () => r(true)); site.once('exit', () => r(false)); });
  if (pret) for (const f of CHROME) await lancer([process.execPath, `outils/${f}`, f === 'tester_zoom.mjs' ? `${base}/${PREMIER}/` : base]);
  else { ko++; console.log(`ERREUR serveur local : port ${port} déjà pris ?\n${dit}`); }
  site.kill();
}
console.log(`=> ${tests.length} tests en ${((Date.now() - debut) / 1000).toFixed(0)} s, ${ko} en échec.`); process.exit(ko ? 1 : 0);
