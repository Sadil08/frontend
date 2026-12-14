#!/usr/bin/env node
/**
 * UI v2 gallery gate (T-UI-1..3; UI-PLAN section 9 gates G1, G3, G4 for the /dev/ui page) in real headless Chrome.
 * For every width and both themes, with the OS scheme emulated (so the Auto path of the theme bootstrap is exercised):
 *   G1 no horizontal overflow (document scrollWidth <= width; elements inside [data-scroll-x] are exempt)
 *   G3 every visible interactive element is at least 44x44 CSS px (inline text links marked [data-inline-link] are exempt)
 *   G4 under prefers-reduced-motion: document.getAnimations() is empty and no element has a running CSS animation
 * It also opens the account menu and the sheet and re-checks, and saves screenshots.
 *
 *   NODE_ENV!=production server required (the gallery 404s in production), e.g. `next dev -p 3100`:
 *   node scripts/check-ui-gallery.mjs --base http://localhost:3100 --out /tmp/shots
 *
 * Needs Chrome (CHROME_BIN or google-chrome on PATH) and Node 22 (global WebSocket). Same CDP approach as check-overflow.mjs.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
const base = opt('base', 'http://localhost:3100');
const out = opt('out', join(tmpdir(), 'ui-gallery-shots'));
const widths = opt('widths', '360,390,768,820,1024,1180,1280,1440').split(',').map(Number);
const path = opt('path', '/dev/ui?ui=v2');
const chrome = process.env.CHROME_BIN || 'google-chrome';
const port = 9300 + Math.floor(Math.random() * 500);
const dir = mkdtempSync(join(tmpdir(), 'gallery-'));
mkdirSync(out, { recursive: true });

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
const evalJs = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  return r.result.result.value;
};

const TARGETS = `(() => {
  const sel = 'a[href],button,input,select,textarea,summary,[role=button],[role=radio],[role=switch],[role=tab],[tabindex]:not([tabindex="-1"])';
  const bad = [];
  let count = 0;
  for (const el of document.querySelectorAll(sel)) {
    if (el.closest('[data-inline-link]') || el.hasAttribute('data-inline-link')) continue;
    const t = el.closest('label') || el;
    const r = t.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;                 // not rendered
    if (r.right <= 0 || r.bottom <= 0) continue;                    // skip link parked off screen until focused
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    count++;
    if (r.width < 43.5 || r.height < 43.5) bad.push((el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 30) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
  }
  return { count, bad };
})()`;

const ANIMATING = `(() => {
  const running = document.getAnimations().length;
  const els = [];
  for (const el of document.querySelectorAll('*')) {
    for (const pseudo of [null, '::before', '::after']) {
      const cs = getComputedStyle(el, pseudo);
      if (cs.animationName !== 'none' && parseFloat(cs.animationDuration) > 0.001) els.push(el.tagName.toLowerCase() + '.' + String(el.className).slice(0, 40) + (pseudo || ''));
    }
  }
  return { running, els: els.slice(0, 5), n: els.length };
})()`;

const OVERFLOW = (w) => `(() => {
  const sw = document.documentElement.scrollWidth;
  const off = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > ${w} + 1 && !e.closest('[data-scroll-x]') && !e.closest('[aria-hidden=true]'); }).slice(0, 5).map((e) => e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 40));
  return { sw, off };
})()`;

let failed = 0;
const rows = [];
const report = (ok, msg) => {
  if (!ok) failed++;
  rows.push(`${ok ? 'ok  ' : 'FAIL'} ${msg}`);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`);
};
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64'));
}
async function checkState(label, w, { reduced, theme, tag }) {
  const o = await evalJs(OVERFLOW(w));
  report(o.sw <= w && o.off.length === 0, `${label} overflow scrollWidth=${o.sw} limit=${w}${o.off.length ? ' offenders=' + o.off.join(',') : ''}`);
  const t = await evalJs(TARGETS);
  report(t.bad.length === 0, `${label} touch targets (${t.count} checked)${t.bad.length ? ' too small: ' + t.bad.join('; ') : ''}`);
  if (reduced) {
    const a = await evalJs(ANIMATING);
    report(a.running === 0 && a.n === 0, `${label} reduced motion: getAnimations()=${a.running}, elements with animation=${a.n}${a.n ? ' ' + a.els.join(',') : ''}`);
  }
  await shot(`${theme}-${w}${reduced ? '-rm' : ''}${tag}.png`);
}

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `document.addEventListener('DOMContentLoaded', () => { window.__themeAtDcl = document.documentElement.getAttribute('data-theme'); });` });
  for (const theme of ['day', 'night']) {
    for (const reduced of [true, false]) {
      await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme === 'night' ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
      for (const w of widths) {
        await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 1000 });
        await evalJs("localStorage.clear(); localStorage.setItem('edify.theme','auto')").catch(() => {}); // Auto = follow the emulated OS scheme (Day is the default now)
        await send('Page.navigate', { url: base + path });
        await sleep(Number(process.env.SETTLE_MS || 1800));
        const label = `${theme} ${String(w).padStart(4)}px${reduced ? ' rm' : '   '}`;
        const state = await evalJs(`JSON.stringify({ t: document.documentElement.getAttribute('data-theme'), ui: document.documentElement.getAttribute('data-ui'), dcl: window.__themeAtDcl, bg: getComputedStyle(document.body.querySelector('.v2-app') || document.body).backgroundColor, fonts: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family).join('|'), tab: getComputedStyle(document.querySelector('.v2-tabbar')).display, rail: getComputedStyle(document.querySelector('.v2-rail')).display, adm: getComputedStyle(document.querySelector('.v2-admin-side')).display })`).then(JSON.parse);
        report(state.ui === 'v2' && state.t === theme && state.dcl === theme, `${label} bootstrap data-ui=${state.ui} data-theme=${state.t} at DOMContentLoaded=${state.dcl}`);
        const shellOk = w < 600 ? state.tab === 'flex' && state.rail === 'none' : state.tab === 'none' && state.rail === 'flex';
        report(shellOk, `${label} shell: tabbar=${state.tab} rail=${state.rail} adminSidebar=${state.adm}`);
        if (reduced && w === widths[0]) report(/Inter/.test(state.fonts) , `${label} fonts loaded: ${state.fonts}`);
        await checkState(label, w, { reduced, theme, tag: '' });
        if (reduced) {
          // account menu
          await evalJs(`document.querySelector('button[aria-label="Account"]').click()`);
          await sleep(300);
          await checkState(`${label} +menu`, w, { reduced, theme, tag: '-menu' });
          await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
          await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
          await sleep(200);
          // sheet
          await evalJs(`document.querySelector('[data-testid="open-sheet"]').click()`);
          await sleep(300);
          await checkState(`${label} +sheet`, w, { reduced, theme, tag: '-sheet' });
        }
      }
    }
  }
} finally {
  ws.close();
  proc.kill();
  await sleep(500);
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    /* Chrome may still be flushing */
  }
}
console.log(failed ? `${failed} FAILED` : `all ${rows.length} checks ok`);
process.exit(failed ? 1 : 0);
