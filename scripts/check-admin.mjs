#!/usr/bin/env node
/**
 * Admin gate (T-UI-9; UI-PLAN section 9 gates G1-G6) in real headless Chrome against the mock API.
 * For every admin screen, at 360 390 768 820 1024 1180 1280 1440, in Day and Night (OS scheme emulated, so the Auto
 * path of the bootstrap runs), with reduced motion emulated:
 *   G1 no horizontal overflow (elements inside [data-scroll-x] are exempt) and tables are cards under 600px
 *   G2 axe-core (wcag2a, wcag2aa, wcag21aa, wcag22aa) reports zero violations, colour-contrast included
 *      (axe's 24px target-size rule is off: it flags inputs that sit under the sticky tab bar at scroll 0; G3 below enforces 44px)
 *   G3 every visible interactive element is at least 44x44 CSS px
 *   G4 document.getAnimations() is empty and no element has a running CSS animation
 *   G5 every [data-status] element has visible text and an icon next to it
 *   G6 a screenshot per screen, width and theme is saved to --out (baselines are reviewed by eye, not pixel-diffed)
 * It also opens the jobs drawer and its retry and cancel confirm steps, the AI cost table view, the ledger check, and
 * one screen in the alert scenario, and re-checks each. One end-to-end case retries a job through the confirm step
 * and reads the audit entry from the mock.
 *
 *   node scripts/mock-admin-api.mjs --port 8081 &
 *   NEXT_PUBLIC_API_URL=http://127.0.0.1:8081 npx next dev -p 3100 &
 *   node scripts/check-admin.mjs --base http://localhost:3100 --mock http://127.0.0.1:8081 --out /tmp/shots
 *   options: --widths 360,1280  --screens dash,jobs  --themes day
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
const mock = opt('mock', 'http://127.0.0.1:8081');
const out = opt('out', join(tmpdir(), 'admin-shots'));
const widths = opt('widths', '360,390,768,820,1024,1180,1280,1440').split(',').map(Number);
const themes = opt('themes', 'day,night').split(',');
const only = opt('screens', '').split(',').filter(Boolean);
const chrome = process.env.CHROME_BIN || 'google-chrome';
const port = 9800 + Math.floor(Math.random() * 150);
const dir = mkdtempSync(join(tmpdir(), 'admin-gate-'));
mkdirSync(out, { recursive: true });
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

const SCREENS = [
  { key: 'dash', path: '/admin', ready: 'Recent jobs' },
  { key: 'jobs', path: '/admin/jobs', ready: 'Jobs, newest first' },
  { key: 'credits', path: '/admin/credits', ready: 'Credit ledger' },
  { key: 'users', path: '/admin/users', ready: 'Users' },
  { key: 'schools', path: '/admin/schools', ready: 'Schools' },
  { key: 'feedback', path: '/admin/feedback', ready: 'Reviews' },
].filter((s) => !only.length || only.includes(s.key));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const api = async (path, method = 'GET') => (await fetch(mock + path, { method, headers: { Authorization: 'Bearer admin' } })).json();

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
    if (r.width < 43.5 || r.height < 43.5) bad.push((el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 30) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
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
  const off = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > ${w} + 1 && !e.closest('[data-scroll-x]') && !e.closest('[aria-hidden=true]') && !e.closest('.v2-skip'); }).slice(0, 5).map((e) => e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 40));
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
const TABLES = `(() => [...document.querySelectorAll('.adm-table')].map((t) => getComputedStyle(t).display))()`;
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
    const want = w < 600 ? 'block' : 'table';
    // container width = viewport minus the rail (76) and page padding, so 600+ viewports can still be cards when narrow; require cards under 600 only
    report(w >= 600 || t.every((d) => d === 'block'), `${label} G1 tables are cards on phones (${t.join(',') || 'no table'})`);
    if (w >= 768) report(t.every((d) => d === 'table'), `${label} G1 tables are tables from 768 (${t.join(',') || 'no table'})`);
    void want;
  }
  const g3 = await evalJs(TARGETS);
  report(g3.bad.length === 0, `${label} G3 touch targets (${g3.count})${g3.bad.length ? ' too small: ' + g3.bad.slice(0, 6).join('; ') : ''}`);
  const g4 = await evalJs(ANIMATING);
  report(g4.running === 0 && g4.n === 0, `${label} G4 reduced motion: animations=${g4.running} css=${g4.n}${g4.n ? ' ' + g4.els.join(',') : ''}`);
  const g5 = await evalJs(STATUS);
  report(g5.bad.length === 0, `${label} G5 status word+icon (${g5.n})${g5.bad.length ? ' missing: ' + g5.bad.join(',') : ''}`);
  const g2 = await evalJs(AXE);
  report(g2.length === 0, `${label} G2 axe${g2.length ? ': ' + g2.join(' ;; ') : ''}`);
  await shot(file);
}
async function load(path, w) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 1000 });
  await send('Page.navigate', { url: base + path + (path.includes('?') ? '&' : '?') + 'ui=v2' });
  for (let i = 0; i < 60; i++) {
    await sleep(250);
    const ready = await evalJs(`!!document.querySelector('[data-testid=admin-shell]') && !document.querySelector('[role=status]') && document.querySelectorAll('[aria-busy=true]').length === 0`).catch(() => false);
    if (ready) break;
  }
  await sleep(300);
}
const click = (text, scope = 'document') => evalJs(`(() => { const b = [...${scope}.querySelectorAll('button, a')].find((x) => x.textContent.trim() === ${JSON.stringify(text)}); if (!b) return false; b.click(); return true; })()`);

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('token', 'admin'); localStorage.setItem('edify.theme', 'auto'); } catch (e) {}` });
  await api('/__mock/reset', 'POST');
  const all = (await api('/api/admin/ops/jobs?size=100')).content;
  const failedJob = all.find((j) => j.state === 'FAILED' && j.kind === 'MARKING');
  const reviewJob = all.find((j) => j.state === 'AWAITING_REVIEW');

  for (const theme of themes) {
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme === 'night' ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
    for (const w of widths) {
      const L = (s) => `${theme} ${String(w).padStart(4)}px ${s}`;
      for (const s of SCREENS) {
        consoleErrors = [];
        await load(s.path, w);
        const st = await evalJs(`JSON.stringify({ ui: document.documentElement.dataset.ui, t: document.documentElement.dataset.theme, shell: !!document.querySelector('[data-testid=admin-shell]'), legacy: !!document.querySelector('header nav a[href="/dashboard"]'), side: getComputedStyle(document.querySelector('.v2-admin-side')).display, pills: getComputedStyle(document.querySelector('.v2-admin-pills')).display, h1: document.querySelector('h1')?.textContent })`).then(JSON.parse);
        report(st.ui === 'v2' && st.t === theme && st.shell && !st.legacy, `${L(s.key)} shell v2 theme=${st.t} legacyHeader=${st.legacy} sidebar=${st.side} pills=${st.pills} h1="${st.h1}"`);
        await checks(L(s.key), w, `${s.key}-${theme}-${w}.png`);
        report(consoleErrors.length === 0, `${L(s.key)} no uncaught errors${consoleErrors.length ? ': ' + consoleErrors[0] : ''}`);
      }
      // states
      if (!only.length || only.includes('jobs')) {
        await load(`/admin/jobs?job=${failedJob.id}`, w);
        await checks(L('jobs drawer (failed job)'), w, `jobs-drawer-${theme}-${w}.png`, { tables: false });
        await click('Retry…');
        await sleep(200);
        await checks(L('jobs retry confirm'), w, `jobs-retry-${theme}-${w}.png`, { tables: false });
        await load(`/admin/jobs?job=${reviewJob.id}`, w);
        await click('Cancel job…');
        await sleep(200);
        await checks(L('jobs cancel confirm'), w, `jobs-cancel-${theme}-${w}.png`, { tables: false });
      }
      if (!only.length || only.includes('dash')) {
        await load('/admin', w);
        await click('Show as table');
        await sleep(200);
        await checks(L('dashboard cost table'), w, `dash-table-${theme}-${w}.png`);
      }
      if (!only.length || only.includes('credits')) {
        await load('/admin/credits', w);
        await click('Run check');
        await sleep(600);
        await checks(L('credits check ok'), w, `credits-check-${theme}-${w}.png`);
      }
      if (!only.length || only.includes('schools')) {
        await load('/admin/schools', w);
        await click('Create school');
        await sleep(200);
        await checks(L('schools create sheet'), w, `schools-create-${theme}-${w}.png`, { tables: false });
      }
    }
    // alert scenario (once per theme, at a phone and a desktop width)
    await api('/__mock/scenario/alert', 'POST');
    for (const w of widths.filter((x) => x === 390 || x === 1280)) {
      const L = (s) => `${theme} ${String(w).padStart(4)}px ${s}`;
      await load('/admin', w);
      const alerts = await evalJs(`document.querySelectorAll('[data-testid=alert-strip] [role=alert], [data-testid=alert-strip] [role=note]').length`);
      report(alerts >= 4, `${L('alert dashboard')} shows ${alerts} alert callouts`);
      await checks(L('alert dashboard'), w, `dash-alert-${theme}-${w}.png`);
      await load('/admin/credits', w);
      await click('Run check');
      await sleep(600);
      await checks(L('credits findings'), w, `credits-findings-${theme}-${w}.png`);
    }
    await api('/__mock/scenario/empty', 'POST');
    for (const w of widths.filter((x) => x === 390 || x === 1280)) {
      await load('/admin/jobs', w);
      await checks(`${theme} ${String(w).padStart(4)}px jobs empty`, w, `jobs-empty-${theme}-${w}.png`, { tables: false });
    }
    await api('/__mock/reset', 'POST');
  }

  // end to end: retry through the confirm step, read the audit entry
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
  await api('/__mock/reset', 'POST');
  const fresh = (await api('/api/admin/ops/jobs?size=100')).content;
  const target = fresh.find((j) => j.state === 'FAILED' && j.kind === 'MARKING' && !fresh.some((x) => x.paperId === j.paperId && x.kind === j.kind && ['QUEUED', 'RUNNING', 'AWAITING_REVIEW'].includes(x.state)));
  await load(`/admin/jobs?job=${target.id}`, 1280);
  await click('Retry…');
  await sleep(150);
  const before = (await api('/__mock/audit')).length;
  await evalJs(`(() => { const i = document.querySelector('[role=dialog] input[maxlength="200"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'gate: model outage'); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await sleep(100);
  report((await api('/__mock/audit')).length === before, 'e2e nothing is sent before the confirm button');
  await click('Retry job');
  await sleep(800);
  const audit = await api('/__mock/audit');
  const last = audit[audit.length - 1];
  const after = await api(`/api/admin/ops/jobs/${target.id}`);
  report(audit.length === before + 1 && last?.action === 'JOB_RETRY' && /gate: model outage/.test(last.detail) && after.state !== 'FAILED', `e2e retry wrote one audit entry (${last?.action}, "${last?.detail}") and job is now ${after.state}`);
  const toast = await evalJs(`document.body.textContent.includes('Job queued again')`);
  report(toast, 'e2e success toast shown');

  // roles: a non-admin token never sees admin data
  const r403 = await fetch(`${mock}/api/admin/ops/queue-health`, { headers: { Authorization: 'Bearer student' } });
  const r401 = await fetch(`${mock}/api/admin/ops/queue-health`);
  report(r403.status === 403 && r401.status === 401, `mock contract: 403 for non-admin, 401 without login (${r403.status}/${r401.status})`);
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('token', 'student'); localStorage.setItem('edify.theme', 'auto'); } catch (e) {}` });
  await send('Page.navigate', { url: base + '/admin/jobs?ui=v2' });
  await sleep(5000);
  const loc = await evalJs('location.pathname');
  report(loc === '/unauthorized', `a student token is sent to /unauthorized (at ${loc})`);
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
