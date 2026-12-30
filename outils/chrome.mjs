// Un Chrome sans fenêtre, au profil jetable, pour les tests dans un vrai navigateur (tester_pages.mjs, tester_zoom.mjs). Chrome ailleurs : variable CHROME.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(existsSync) || 'google-chrome';
export const dodo = ms => new Promise(r => setTimeout(r, ms));
export async function lancer() {
  const profil = mkdtempSync(join(tmpdir(), 'arbre-')), chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profil}`, '--no-first-run', 'about:blank']);
  const port = await new Promise((ok, non) => { let s = ''; chrome.on('error', non); chrome.stderr.on('data', b => { const m = /127\.0\.0\.1:(\d+)/.exec(s += b); if (m) ok(m[1]); }); });
  return { port, fin: async () => { chrome.kill(); await dodo(500); try { rmSync(profil, { recursive: true, force: true, maxRetries: 5 }); } catch { /* profil encore tenu par Chrome */ } } };
}
// Un onglet : cdp(méthode, paramètres) pilote Chrome, js(code) évalue dans la page ; dire reçoit les événements
export async function ouvrirOnglet(port, dire = () => {}) {
  const c = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(c.webSocketDebuggerUrl), attente = new Map(); let n = 0;
  await new Promise((ok, non) => { ws.onopen = ok; ws.onerror = () => non(new Error('onglet injoignable')); });
  // Onglet fermé avant d'avoir répondu : ne pas attendre sans fin
  ws.onclose = () => { for (const f of attente.values()) f({ error: { message: 'onglet fermé' } }); attente.clear(); };
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.method) dire(d.method, d.params); else if (attente.has(d.id)) { attente.get(d.id)(d); attente.delete(d.id); } };
  const cdp = (method, params = {}) => new Promise((ok, non) => {
    if (ws.readyState !== WebSocket.OPEN) { non(new Error(method + ' : onglet fermé')); return; }
    const id = ++n, trop = setTimeout(() => { attente.delete(id); non(new Error(method + ' : pas de réponse en 30 s')); }, 30000);
    attente.set(id, d => { clearTimeout(trop); if (d.error) non(new Error(method + ' : ' + d.error.message)); else ok(d.result); });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const js = async e => { const r = await cdp('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  return { cdp, js, fermer: () => ws.close() };
}
