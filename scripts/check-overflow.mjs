#!/usr/bin/env node
/**
 * Real-browser layout check (RV3 H1, H2): opens each path in headless Chrome at phone and tablet widths and
 * fails if the page is wider than the requested window width (document.documentElement.scrollWidth > width).
 *
 *   node scripts/check-overflow.mjs --base http://localhost:3000 --token <jwt> /my-papers/ID/workspace /login
 *
 * Needs: Chrome (CHROME_BIN or google-chrome on PATH), Node 22 (global WebSocket), a running app and API.
 * --token is stored as localStorage "token" before the page loads (signed-in layout). --widths 360,390,768,820,1024,1180,1280
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return dflt;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const base = opt('base', 'http://localhost:3000');
const token = opt('token', '');
const widths = opt('widths', '360,390,768,820,1024,1180,1280').split(',').map(Number);
const paths = args.length ? args : ['/'];
const chrome = process.env.CHROME_BIN || 'google-chrome';
const port = 9300 + Math.floor(Math.random() * 500);
const dir = mkdtempSync(join(tmpdir(), 'overflow-'));

const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-sandbox', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function connect() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      /* not up yet */
    }
    await sleep(200);
  }
  throw new Error('Chrome did not start');
}

const ws = new WebSocket(await connect());
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waiters = new Map();
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && waiters.has(msg.id)) waiters.get(msg.id)(msg);
};
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const n = ++id;
    waiters.set(n, resolve);
    ws.send(JSON.stringify({ id: n, method, params }));
  });

let failed = 0;
try {
  await send('Page.enable');
  if (token) {
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('token', ${JSON.stringify(token)})` });
  }
  for (const path of paths) {
    for (const w of widths) {
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 1000 });
      await send('Page.navigate', { url: base + path });
      await sleep(Number(process.env.SETTLE_MS || 2500));
      const r = await send('Runtime.evaluate', {
        expression: 'JSON.stringify({sw: document.documentElement.scrollWidth, iw: window.innerWidth})',
        returnByValue: true,
      });
      const { sw, iw } = JSON.parse(r.result.result.value);
      // compare with the requested width: on mobile emulation Chrome widens the layout viewport (innerWidth) to fit overflowing content
      const ok = sw <= w;
      if (!ok) {
        failed++;
        // name the widest offenders so the failing element is easy to find
        const o = await send('Runtime.evaluate', {
          expression: `JSON.stringify([...document.querySelectorAll('body *')].map((e) => ({ e, r: e.getBoundingClientRect() })).filter((x) => x.r.right > ${w} + 1 && x.r.width > 0 && !(() => { for (let p = x.e.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true; return false; })()).sort((a, b) => b.r.width - a.r.width).slice(0, 5).map((x) => x.e.tagName.toLowerCase() + '.' + String(x.e.className).slice(0, 60) + ' w=' + Math.round(x.r.width)))`,
          returnByValue: true,
        });
        console.log('     widest:', o.result.result.value);
        if (process.env.DEBUG_CHAIN) {
          const c = await send('Runtime.evaluate', {
            expression: `(() => { let e = document.querySelector(${JSON.stringify(process.env.DEBUG_CHAIN)}); const out = []; while (e) { out.push(e.tagName.toLowerCase() + ' w=' + Math.round(e.getBoundingClientRect().width) + ' sw=' + e.scrollWidth + ' ov=' + getComputedStyle(e).overflowX + ' ' + String(e.className).slice(0, 50)); e = e.parentElement; } return out.join('\\n'); })()`,
            returnByValue: true,
          });
          console.log(c.result.result.value);
        }
      }
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${String(w).padStart(4)}px ${path} scrollWidth=${sw} innerWidth=${iw} (limit ${w})`);
    }
  }
} finally {
  ws.close();
  proc.kill();
  await sleep(500);
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    /* Chrome may still be flushing its profile; the OS cleans /tmp */
  }
}
process.exit(failed ? 1 : 0);
