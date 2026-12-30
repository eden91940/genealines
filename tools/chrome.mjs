// A windowless Chrome, with a throwaway profile, for tests in a real browser (test_pages.mjs, test_zoom.mjs). Chrome elsewhere: CHROME variable.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(existsSync) || 'google-chrome';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function launch() {
  const profileDir = mkdtempSync(join(tmpdir(), 'tree-')), chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profileDir}`, '--no-first-run', 'about:blank']);
  const port = await new Promise((ok, no) => { let s = ''; chrome.on('error', no); chrome.stderr.on('data', b => { const m = /127\.0\.0\.1:(\d+)/.exec(s += b); if (m) ok(m[1]); }); });
  return { port, end: async () => { chrome.kill(); await sleep(500); try { rmSync(profileDir, { recursive: true, force: true, maxRetries: 5 }); } catch { /* profile still held by Chrome */ } } };
}
// A tab: cdp(method, parameters) drives Chrome, js(code) evaluates in the page; say receives the events
export async function openTab(port, say = () => {}) {
  const c = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(c.webSocketDebuggerUrl), waiting = new Map(); let n = 0;
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('tab unreachable')); });
  // Tab closed before it answered: do not wait forever
  ws.onclose = () => { for (const f of waiting.values()) f({ error: { message: 'tab closed' } }); waiting.clear(); };
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.method) say(d.method, d.params); else if (waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } };
  const cdp = (method, params = {}) => new Promise((ok, no) => {
    if (ws.readyState !== WebSocket.OPEN) { no(new Error(method + ': tab closed')); return; }
    const id = ++n, tooBig = setTimeout(() => { waiting.delete(id); no(new Error(method + ': no answer in 30 s')); }, 30000);
    waiting.set(id, d => { clearTimeout(tooBig); if (d.error) no(new Error(method + ': ' + d.error.message)); else ok(d.result); });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const js = async e => { const r = await cdp('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  return { cdp, js, close: () => ws.close() };
}
