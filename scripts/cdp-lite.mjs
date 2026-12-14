/** Tiny Chrome DevTools helper shared by the small headless checks (landing circle, result performance). Node 22 (global WebSocket). */
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch() {
  const chrome = process.env.CHROME_BIN || 'google-chrome';
  const port = 9300 + Math.floor(Math.random() * 400);
  const dir = mkdtempSync(join(tmpdir(), 'cdp-'));
  const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-sandbox', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
  let url = null;
  for (let i = 0; i < 50 && !url; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      url = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl ?? null;
    } catch {
      /* not up yet */
    }
    if (!url) await sleep(200);
  }
  if (!url) throw new Error('Chrome did not start');
  const ws = new WebSocket(url);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const waiters = new Map();
  const listeners = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && waiters.has(msg.id)) waiters.get(msg.id)(msg);
    else if (msg.method) listeners.forEach((l) => l(msg));
  };
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const n = ++id;
      waiters.set(n, resolve);
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const evalJs = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400));
    return r.result.result.value;
  };
  const waitFor = async (selector, ms = 15000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (await evalJs(`!!document.querySelector(${JSON.stringify(selector)})`).catch(() => false)) return true;
      await sleep(150);
    }
    return false;
  };
  return { send, evalJs, waitFor, onEvent: (l) => listeners.push(l), close: () => { try { ws.close(); } catch { /* */ } proc.kill(); } };
}

export function parseArgs(defaults) {
  const out = { ...defaults };
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i += 2) out[a[i].replace(/^--/, '')] = a[i + 1];
  return out;
}
