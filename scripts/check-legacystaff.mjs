#!/usr/bin/env node
/**
 * Staff gate (ui10b): the admin, school-admin and teacher pages that sit on the existing endpoints, in real headless
 * Chrome against scripts/mock-legacystaff-api.mjs. For every screen, at 360 390 768 820 1024 1180 1280 1440, in Day and
 * Night (OS scheme emulated, no ui=v2 flag in the URL: staff routes are v2 by default), reduced motion emulated:
 *   G1 no horizontal overflow (elements inside [data-scroll-x] and antd table scrollers are exempt) and tables are cards
 *      under 600px of page width
 *   G2 axe-core (wcag2a, wcag2aa, wcag21aa, wcag22aa) reports zero violations, colour-contrast included
 *   G3 every visible interactive element is at least 44x44 CSS px
 *   G4 no running animation or transition under reduced motion
 *   G6 a screenshot per screen, width and theme is saved to --out
 * Plus role guards: a student token is sent to /unauthorized from every console, a teacher cannot open /school, and a
 * logged-out visitor is sent to /login.
 *
 *   node scripts/mock-legacystaff-api.mjs --port 8091 &
 *   NEXT_PUBLIC_API_URL=http://127.0.0.1:8091 npx next dev -p 3110 &
 *   node scripts/check-legacystaff.mjs --base http://localhost:3110 --mock http://127.0.0.1:8091 --out /tmp/shots
 *   options: --widths 360,1280  --screens papers,school  --themes day
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? dflt : args[i + 1];
};
const base = opt('base', 'http://localhost:3100');
const mock = opt('mock', 'http://127.0.0.1:8091');
const out = opt('out', join(tmpdir(), 'legacystaff-shots'));
const widths = opt('widths', '360,390,768,820,1024,1180,1280,1440').split(',').map(Number);
const themes = opt('themes', 'day,night').split(',');
const only = opt('screens', '').split(',').filter(Boolean);
const chrome = process.env.CHROME_BIN || 'google-chrome';
const port = 9800 + Math.floor(Math.random() * 150);
const dir = mkdtempSync(join(tmpdir(), 'legacystaff-gate-'));
mkdirSync(out, { recursive: true });
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

const SCREENS = [
  { key: 'admin-papers', token: 'admin', path: '/admin/papers' },
  { key: 'admin-paper-edit', token: 'admin', path: '/admin/papers/100/edit' },
  { key: 'admin-bundles', token: 'admin', path: '/admin/bundles' },
  { key: 'admin-bundle-stats', token: 'admin', path: '/admin/bundles/1/stats' },
  { key: 'admin-custom-bundles', token: 'admin', path: '/admin/custom-bundles' },
  { key: 'admin-analytics', token: 'admin', path: '/admin/analytics' },
  { key: 'admin-settings', token: 'admin', path: '/admin/settings' },
  { key: 'admin-exam-types', token: 'admin', path: '/admin/exam-types' },
  { key: 'admin-subjects', token: 'admin', path: '/admin/subjects' },
  { key: 'admin-lessons', token: 'admin', path: '/admin/lessons' },
  { key: 'admin-batch', token: 'admin', path: '/admin/batch-import' },
  { key: 'admin-user', token: 'admin', path: '/admin/users/7' },
  { key: 'school-home', token: 'school', path: '/school' },
  { key: 'school-classes', token: 'school', path: '/school/classes' },
  { key: 'school-class', token: 'school', path: '/school/classes/1' },
  { key: 'school-teachers', token: 'school', path: '/school/teachers' },
  { key: 'school-papers', token: 'school', path: '/school/papers' },
  { key: 'school-paper', token: 'school', path: '/school/papers/1' },
  { key: 'teacher-home', token: 'teacher', path: '/teacher' },
  { key: 'teacher-class', token: 'teacher', path: '/teacher/classes/1' },
  { key: 'teacher-papers', token: 'teacher', path: '/teacher/papers' },
  { key: 'teacher-paper', token: 'teacher', path: '/teacher/papers/1' },
].filter((s) => !only.length || only.includes(s.key));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const api = async (path, method = 'POST') => (await fetch(mock + path, { method })).json();

const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-sandbox', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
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
let consoleErrors = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && waiters.has(msg.id)) waiters.get(msg.id)(msg);
  if (msg.method === 'Runtime.exceptionThrown') consoleErrors.push(msg.params.exceptionDetails?.exception?.description?.slice(0, 160) ?? 'exception');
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
  const bad = []; let count = 0;
  for (const el of document.querySelectorAll(sel)) {
    if (el.closest('[data-inline-link]') || el.hasAttribute('data-inline-link')) continue;
    if (el.classList.contains('v2-skip')) continue;
    const t = el.closest('label') || el;
    const r = t.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || r.right <= 0 || r.bottom <= 0) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    count++;
    if (r.width < 43.5 || r.height < 43.5) bad.push((el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 30) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' .' + String(el.className).slice(0, 40));
  }
  return { count, bad };
})()`;
const ANIMATING = `(() => {
  const running = document.getAnimations().length; let n = 0; const els = [];
  for (const el of document.querySelectorAll('*')) for (const pseudo of [null, '::before', '::after']) {
    const cs = getComputedStyle(el, pseudo);
    if (cs.animationName !== 'none' && parseFloat(cs.animationDuration) > 0.001) { n++; els.push(el.tagName.toLowerCase() + '.' + String(el.className).slice(0, 40)); }
  }
  return { running, n, els: els.slice(0, 5) };
})()`;
const OVERFLOW = (w) => `(() => {
  const sw = document.documentElement.scrollWidth;
  const off = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > ${w} + 1 && !e.closest('[data-scroll-x]') && !e.closest('.ant-table-content') && !e.closest('.ant-tabs-nav-wrap') && !e.closest('.recharts-wrapper') && !e.closest('[aria-hidden=true]') && !e.closest('.v2-skip'); }).slice(0, 5).map((e) => e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 40));
  return { sw, off };
})()`;
const STATUS = `(() => {
  const bad = []; let n = 0;
  for (const el of document.querySelectorAll('[data-status]')) {
    n++;
    const chip = el.parentElement;
    if (!el.textContent.trim() || !chip.querySelector('svg')) bad.push(el.textContent.trim() || 'empty');
  }
  return { n, bad };
})()`;
const TABLES = `(() => [...document.querySelectorAll('.adm-table, table.stf-cards')].filter((t) => t.offsetParent !== null).map((t) => getComputedStyle(t).display))()`;
const AXE = `(async () => { ${axeSource}\n const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }, rules: { 'target-size': { enabled: false } } }); return r.violations.map((v) => v.id + ' x' + v.nodes.length + ' ' + v.nodes.slice(0, 2).map((n) => n.target.join(' ') + ' :: ' + (n.any[0]?.message || n.failureSummary || '').slice(0, 140)).join(' | ')); })()`;

let failed = 0;
let total = 0;
const report = (ok, msg) => {
  total++;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`);
};
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64'));
}
async function checks(label, w, file, { tables = true } = {}) {
  const o = await evalJs(OVERFLOW(w));
  report(o.sw <= w && o.off.length === 0, `${label} G1 overflow scrollWidth=${o.sw}/${w}${o.off.length ? ' ' + o.off.join(',') : ''}`);
  if (tables) {
    const t = await evalJs(TABLES);
    
    // container width = viewport minus the rail (76) and page padding, so 600+ viewports can still be cards when narrow; require cards under 600 only
    report(w >= 600 || t.every((d) => d === 'block'), `${label} G1 tables are cards on phones (${t.join(',') || 'no table'})`);
    if (w >= 768) report(t.every((d) => d === 'table'), `${label} G1 tables are tables from 768 (${t.join(',') || 'no table'})`);
  }
  const g3 = await evalJs(TARGETS);
  report(g3.bad.length === 0, `${label} G3 touch targets (${g3.count})${g3.bad.length ? ' too small: ' + g3.bad.slice(0, 6).join('; ') : ''}`);
  const g4 = await evalJs(ANIMATING);
  report(g4.running === 0 && g4.n === 0, `${label} G4 reduced motion: animations=${g4.running} css=${g4.n}${g4.n ? ' ' + g4.els.join(',') : ''}`);
  const g2 = await evalJs(AXE);
  report(g2.length === 0, `${label} G2 axe${g2.length ? ': ' + g2.join(' ;; ') : ''}`);
  await shot(file);
}
async function load(path, w) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 1000 });
  await send('Page.navigate', { url: base + path });
  for (let i = 0; i < 80; i++) {
    await sleep(250);
    const ready = await evalJs(`!!document.querySelector('[data-testid=staff-root]') && !document.querySelector('[role=status]') && !document.querySelector('.ant-spin-spinning') && !document.querySelector('[class*=animate-pulse]') && (document.querySelector('h1,h2,[role=region]') !== null)`).catch(() => false);
    if (ready) break;
  }
  await sleep(500);
}
const click = (text, scope = 'document') => evalJs(`(() => { const b = [...${scope}.querySelectorAll('button, a')].find((x) => x.textContent.trim() === ${JSON.stringify(text)}); if (!b) return false; b.click(); return true; })()`);

try {
  await send('Page.enable');
  await send('Runtime.enable');
  let scriptId = null;
  const setToken = async (t) => {
    if (scriptId) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: scriptId });
    const r = await send('Page.addScriptToEvaluateOnNewDocument', { source: t ? `try { localStorage.setItem('token', '${t}'); } catch (e) {}` : `try { localStorage.removeItem('token'); } catch (e) {}` });
    scriptId = r.result.identifier;
  };
  await api('/__mock/reset');

  for (const theme of themes) {
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme === 'night' ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
    for (const w of widths) {
      const L = (s) => `${theme} ${String(w).padStart(4)}px ${s}`;
      for (const s of SCREENS) {
        consoleErrors = [];
        await setToken(s.token);
        await load(s.path, w);
        const st = await evalJs(`JSON.stringify({ ui: document.documentElement.dataset.ui, t: document.documentElement.dataset.theme, root: !!document.querySelector('[data-testid=staff-root]'), legacy: !!document.querySelector('header nav a[href="/dashboard"], footer'), h1: (document.querySelector('h1') || {}).textContent, path: location.pathname })`).then(JSON.parse);
        report(st.ui === 'v2' && st.t === theme && st.root && !st.legacy && st.path === s.path, `${L(s.key)} v2 theme=${st.t} staffRoot=${st.root} legacyChrome=${st.legacy} h1="${(st.h1 || '').slice(0, 40)}"`);
        await checks(L(s.key), w, `${s.key}-${theme}-${w}.png`);
        report(consoleErrors.length === 0, `${L(s.key)} no uncaught errors${consoleErrors.length ? ': ' + consoleErrors[0] : ''}`);
      }
    }
  }

  // empty states (once per theme, phone and desktop)
  await api('/__mock/empty');
  for (const theme of themes) {
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme === 'night' ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
    for (const w of widths.filter((x) => x === 390 || x === 1280)) {
      for (const s of SCREENS.filter((x) => ['admin-papers', 'admin-bundles', 'school-classes', 'teacher-home', 'school-teachers'].includes(x.key))) {
        await setToken(s.token);
        await load(s.path, w);
        await checks(`${theme} ${String(w).padStart(4)}px ${s.key} (empty)`, w, `${s.key}-empty-${theme}-${w}.png`);
      }
    }
  }
  await api('/__mock/reset');

  // role guards
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
  for (const [token, path, expect] of [['student', '/admin', '/unauthorized'], ['student', '/school', '/unauthorized'], ['student', '/teacher', '/unauthorized'], ['teacher', '/school/classes', '/unauthorized'], ['school', '/teacher', '/unauthorized'], ['school', '/admin/papers', '/unauthorized'], [null, '/admin/papers', '/login'], [null, '/teacher', '/login']]) {
    await setToken(token);
    await send('Page.navigate', { url: base + path });
    let loc = '';
    for (let i = 0; i < 40; i++) {
      await sleep(250);
      loc = await evalJs('location.pathname').catch(() => '');
      if (loc === expect) break;
    }
    report(loc === expect, `guard: ${token ?? 'logged out'} on ${path} goes to ${expect} (at ${loc})`);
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
console.log(failed ? `${failed} of ${total} FAILED` : `all ${total} checks ok`);
process.exit(failed ? 1 : 0);
