// All the tests at once: node tools/test_all.mjs (or npm test)
//   --browser   adds the tests in a real Chrome (test_pages, test_zoom), with a local server started for them; Internet needed
// Shows only the failures, with their output. Python and Pillow: for adding photos and checking the data.
import { FIRST } from '../server/trees.js';
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
// Not a test: this file itself, which would launch itself for ever
const SELF = 'test_all.mjs';
const PY = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), CHROME = ['test_pages.mjs', 'test_zoom.mjs'];
const env = { ...process.env, PYTHONIOENCODING: 'utf-8' };
const trees = readdirSync('public/trees'), tests = [];
for (const f of readdirSync('tools').filter(f => /^test_.*\.(mjs|py)$/.test(f) && f !== SELF && !CHROME.includes(f)).sort()) {
  const cmd = [f.endsWith('.py') ? PY : process.execPath, `tools/${f}`];
  // The longest one: one process per tree, and shares for the large ones
  if (f === 'test_layout.mjs') for (const a of trees) { const n = JSON.parse(readFileSync(`public/trees/${a}/family-${a}.json`, 'utf8')).people.length > 200 ? 6 : 1; for (let i = 1; i <= n; i++) tests.push([...cmd, a, `${i}/${n}`]); }
  else tests.push(cmd);
}
for (const a of trees) tests.push([PY, 'tools/check.py', `public/trees/${a}/family-${a}.json`]);
let ko = 0;
const launch = ([cmd, ...args]) => new Promise(end => {
  const start = Date.now(), p = spawn(cmd, args, { env }); let s = '';
  p.stdout.on('data', d => s += d); p.stderr.on('data', d => s += d); p.on('error', e => { s += e.message; });
  p.on('close', code => { const name = args.join(' '), t = ((Date.now() - start) / 1000).toFixed(1); if (code) { ko++; console.log(`ERROR ${name} (${t} s)\n${s.replace(/^/gm, '    ')}`); } else console.log(`ok     ${name} (${t} s)`); end(); });
});
const start = Date.now(), file = [...tests].sort((a, b) => b.join().includes('layout') - a.join().includes('layout')), n = Math.max(2, Math.min(6, availableParallelism() - 1));
await Promise.all(Array.from({ length: n }, async () => { while (file.length) await launch(file.shift()); }));
if (process.argv.includes('--browser')) {
  const port = +process.env.PORT || 8791, base = `http://localhost:${port}`, site = spawn(PY, ['tools/serve.py', String(port)], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let said = ''; site.stderr.on('data', d => { said = (said + d).slice(-2000); });
  const isReady = await new Promise(r => { site.stdout.once('data', () => r(true)); site.once('exit', () => r(false)); });
  if (isReady) for (const f of CHROME) await launch([process.execPath, `tools/${f}`, f === 'test_zoom.mjs' ? `${base}/${FIRST}/` : base]);
  else { ko++; console.log(`ERROR local server: port ${port} already in use?\n${said}`); }
  site.kill();
}
console.log(`=> ${tests.length} tests in ${((Date.now() - start) / 1000).toFixed(0)} s, ${ko} failed.`); process.exit(ko ? 1 : 0);
