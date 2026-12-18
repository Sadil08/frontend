#!/usr/bin/env node
/**
 * Headless gate for the restyled student screens that replaced the old template (bundles, paper bundles, cart,
 * dashboard, account recovery, classes, payment return), in real Chrome against scripts/mock-legacy-student-api.mjs.
 * Same method as scripts/check-ui-flow.mjs: every screen, day and night, widths 360 to 1440, reduced motion on.
 *   G1 no horizontal overflow (elements inside [data-scroll-x] are exempt)
 *   G2 axe-core (WCAG 2.x A and AA incl. color-contrast): zero violations
 *   G3 every visible interactive element is at least 44x44 CSS px ([data-inline-link] text links are exempt)
 *   G4 no running animation under prefers-reduced-motion
 *   G6 a screenshot per screen, width and theme in --out
 * Also: exactly one h1, no uncaught page exception, and no request the mock has no fixture for.
 *
 *   node scripts/mock-legacy-student-api.mjs --port 8131 &
 *   NEXT_PUBLIC_API_URL=http://localhost:8131 npm run build && npx next start -p 3171 &
 *   node scripts/check-ui-legacy-student.mjs --base http://localhost:3171 --api http://localhost:8131 --out /tmp/shots
 *
 * Options: --widths 360,390  --only bundles,cart  --themes day  (comma lists).
 * Needs Chrome (CHROME_BIN or google-chrome on PATH), Node 22 (global WebSocket) and node_modules/axe-core.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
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
const base = opt('base', 'http://localhost:3171');
const api = opt('api', 'http://localhost:8131');
const out = opt('out', join(tmpdir(), 'ui-legacy-student-shots'));
const widths = opt('widths', '360,390,768,820,1024,1180,1280,1440').split(',').map(Number);
const only = opt('only', '').split(',').filter(Boolean);
const themes = opt('themes', 'day,night').split(',');
const chrome = process.env.CHROME_BIN || 'google-chrome';
const port = 9800 + Math.floor(Math.random() * 400);
const dir = mkdtempSync(join(tmpdir(), 'legacy-'));
mkdirSync(out, { recursive: true });
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${join(dir, 'profile')}`, '--no-sandbox', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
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
const events = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && waiters.has(msg.id)) waiters.get(msg.id)(msg);
  else if (msg.method) events.push(msg);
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
const waitFor = async (selector, ms = 9000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await evalJs(`!!document.querySelector(${JSON.stringify(selector)})`)) return true;
    await sleep(150);
  }
  return false;
};
const click = (selector) => evalJs(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) throw new Error('missing ${selector}'); e.click(); return true; })()`);
const clickText = (text, scope = 'button') => evalJs(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(scope)})].find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)})); if (!e) throw new Error('missing ${text}'); e.click(); return true; })()`);

const TARGETS = `(() => {
  const sel = 'a[href],button,input,select,textarea,summary,[role=button],[role=radio],[role=switch],[role=tab],[tabindex]:not([tabindex="-1"])';
  const bad = [];
  let count = 0;
  for (const el of document.querySelectorAll(sel)) {
    if (el.closest('[data-inline-link]') || el.hasAttribute('data-inline-link')) continue;
    if (el.classList.contains('v2-skip')) continue;
    const t = el.closest('label') || el;
    const r = t.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.right <= 0 || r.bottom <= 0) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    if (el.type === 'hidden' || el.getAttribute('aria-hidden') === 'true') continue;
    count++;
    if (r.width < 43.5 || r.height < 43.5) bad.push((el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 30) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
  }
  return { count, bad };
})()`;
const ANIMATING = `(() => {
  const running = document.getAnimations().length;
  const els = [];
  for (const el of document.querySelectorAll('*')) for (const pseudo of [null, '::before', '::after']) {
    const cs = getComputedStyle(el, pseudo);
    if (cs.animationName !== 'none' && parseFloat(cs.animationDuration) > 0.001) els.push(el.tagName.toLowerCase() + '.' + String(el.className).slice(0, 40) + (pseudo || ''));
  }
  return { running, n: els.length, els: els.slice(0, 5) };
})()`;
const OVERFLOW = (w) => `(() => {
  const sw = document.documentElement.scrollWidth;
  const off = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > ${w} + 1 && !e.closest('[data-scroll-x]') && !e.closest('[aria-hidden=true]') && getComputedStyle(e).position !== 'fixed' && !e.classList.contains('v2-skip'); }).slice(0, 5).map((e) => e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 40));
  return { sw, off };
})()`;
const AXE = `(async () => {
  ${axeSource}
  const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] });
  return r.violations.map((v) => v.id + ' (' + v.impact + ') x' + v.nodes.length + ': ' + v.nodes.slice(0, 2).map((n) => n.target.join(' ') + ' [' + (n.any[0] && n.any[0].message || n.all[0] && n.all[0].message || n.none[0] && n.none[0].message || '').slice(0, 110) + ']').join(' | '));
})()`;

let failed = 0;
let total = 0;
const report = (ok, msg) => {
  total++;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`);
};

/** `text` is what means "loaded" (the fixture data is on screen). `anon` signs nobody in. */
const SCREENS = [
  { name: 'bundles-public', path: '/bundles', anon: true, text: 'Mechanics essay practice' },
  { name: 'bundles', path: '/bundles', text: 'Mechanics essay practice' },
  { name: 'bundles-filtered', path: '/bundles?type=MCQ&isPastPaper=true', text: 'Filtered results' },
  { name: 'bundle-detail', path: '/bundles/1', text: 'Mechanics 1: forces' },
  { name: 'bundle-papers', path: '/bundles/1/papers', text: 'Mechanics 1: forces' },
  { name: 'custom-create', path: '/bundles/create-custom', text: 'My revision pack' },
  { name: 'custom-delete-sheet', path: '/bundles/create-custom', text: 'My revision pack', steps: async () => { await clickText('Delete draft'); await waitFor('[data-testid=sheet]'); await sleep(300); } },
  { name: 'custom-detail', path: '/custom-bundles/9', text: 'Mechanics 1: forces' },
  { name: 'paper', path: '/papers/1?bundleId=1', text: 'My attempts (1)' },
  { name: 'attempt', path: '/papers/1/attempt?bundleId=1', text: 'Which is a root' },
  { name: 'results', path: '/papers/1/results?attemptId=7', text: 'Strong differentiation' },
  { name: 'past-attempts', path: '/papers/1/past-attempts?bundleId=1', text: 'Strong differentiation' },
  { name: 'attempt-detail', path: '/papers/1/attempts/7?bundleId=1', text: 'Which is a root' },
  { name: 'paper-leaderboard', path: '/papers/1/leaderboard', text: 'Kasun Perera' },
  { name: 'cart', path: '/cart', text: 'Mechanics essay practice' },
  { name: 'dashboard', path: '/dashboard', text: 'My revision pack' },
  { name: 'leaderboard', path: '/leaderboard', text: 'Leaderboard' },
  { name: 'progress', path: '/progress', text: 'Progress' },
  { name: 'feedback', path: '/feedback', text: 'Feedback' },
  { name: 'forgot-password', path: '/forgot-password', anon: true, text: 'password' },
  { name: 'set-password', path: '/set-password?token=t1', anon: true, text: 'password' },
  { name: 'invite', path: '/invite/accept?token=t1', anon: true, text: 'invit' },
  { name: 'unauthorized', path: '/unauthorized', anon: true, text: 'permission' },
  { name: 'classes', path: '/student', role: 'SCHOOL_STUDENT', text: '12 Maths A' },
  { name: 'class-join', path: '/student/join', role: 'SCHOOL_STUDENT', text: 'code' },
  { name: 'class', path: '/student/classes/1', role: 'SCHOOL_STUDENT', text: 'Unit 2 test' },
  { name: 'school-attempt', path: '/student/papers/1/attempt', role: 'SCHOOL_STUDENT', text: 'Which unit measures force' },
  { name: 'payment-return', path: '/payment/return?order=o1', text: 'Payment' },
  { name: 'payment-cancelled', path: '/payment/cancelled', text: 'ayment' },
  { name: 'wallet', path: '/wallet', text: 'redit' },
  { name: 'account-menu', path: '/dashboard', text: 'My revision pack', steps: async () => { await click('button[aria-haspopup]'); await sleep(300); } },
];

const PAGE_FACTS = `({ h1: document.querySelectorAll('h1').length, ui: document.documentElement.getAttribute('data-ui'), t: document.documentElement.getAttribute('data-theme'), path: location.pathname })`;

async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64'));
}

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  const selected = SCREENS.filter((s) => !only.length || only.includes(s.name));
  for (const theme of themes) {
    for (const w of widths) {
      await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme === 'night' ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 1000 });
      for (const s of selected) {
        await fetch(`${api}/__mock/reset?role=${s.role || 'STUDENT'}`);
        await send('Page.navigate', { url: base + '/robots.txt' });
        for (let n = 0; n < 60 && !(await evalJs(`location.pathname === '/robots.txt' && location.origin === ${JSON.stringify(new URL(base).origin)}`).catch(() => false)); n++) await sleep(100);
        // the theme is set explicitly, so the run does not depend on which theme is the default
        await evalJs(`localStorage.clear(); localStorage.setItem('edify.theme', '${theme}'); ${s.anon ? '' : "localStorage.setItem('token', 'mock');"}`);
        events.length = 0;
        await send('Page.navigate', { url: base + s.path });
        const label = `${theme.padEnd(5)} ${String(w).padStart(4)}px ${s.name}`;
        const loaded = `(() => { const m = document.querySelector('main') || document.body; return location.pathname !== '/robots.txt' && !!m && m.innerText.includes(${JSON.stringify(s.text)}) && !!document.querySelector('h1'); })()`;
        let ready = false;
        for (let n = 0; n < 80 && !ready; n++) {
          ready = await evalJs(loaded).catch(() => false);
          if (!ready) await sleep(150);
        }
        if (!ready) {
          report(false, `${label} did not load ("${s.text}" missing) at ${await evalJs('location.href')}`);
          await shot(`${s.name}-${theme}-${w}-FAILED.png`);
          continue;
        }
        await sleep(900);
        if (s.steps) await s.steps();
        const st = await evalJs(PAGE_FACTS);
        report(st.ui === 'v2' && st.t === theme && st.path === s.path.split('?')[0], `${label} theme data-ui=${st.ui} data-theme=${st.t} at ${st.path}`);
        report(st.h1 === 1, `${label} exactly one h1 (${st.h1})`);
        const o = await evalJs(OVERFLOW(w));
        report(o.sw <= w && o.off.length === 0, `${label} G1 overflow scrollWidth=${o.sw}${o.off.length ? ' offenders=' + o.off.join(',') : ''}`);
        const t = await evalJs(TARGETS);
        report(t.bad.length === 0, `${label} G3 touch targets (${t.count} checked)${t.bad.length ? ' too small: ' + t.bad.join('; ') : ''}`);
        const a = await evalJs(ANIMATING);
        report(a.running === 0 && a.n === 0, `${label} G4 reduced motion: getAnimations()=${a.running}, animated elements=${a.n}${a.n ? ' ' + a.els.join(',') : ''}`);
        // axe at the full page height, so the fixed tab bar sits below the footer instead of covering content mid-page
        const full = await evalJs('document.documentElement.scrollHeight');
        await send('Emulation.setDeviceMetricsOverride', { width: w, height: Math.max(900, full), deviceScaleFactor: 1, mobile: w < 1000 });
        const v = await evalJs(AXE);
        await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 1000 });
        report(v.length === 0, `${label} G2 axe${v.length ? ': ' + v.join(' || ') : ''}`);
        // mid-page, nothing (a sticky action bar, say) may cover the phone tab bar
        const covered = await evalJs(`(async () => {
          window.scrollTo(0, Math.floor((document.documentElement.scrollHeight - innerHeight) / 2));
          await new Promise((r) => setTimeout(r, 100));
          const bad = [...document.querySelectorAll('.v2-tabbar a')].filter((a) => { const r = a.getBoundingClientRect(); if (!r.width) return false; const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !a.contains(hit) && !(hit && hit.closest('.v2-portal')); }).map((a) => a.textContent.trim());
          window.scrollTo(0, 0);
          return bad;
        })()`);
        report(covered.length === 0, `${label} tab bar not covered${covered.length ? ': ' + covered.join(', ') : ''}`);
        const errors = events.filter((e) => e.method === 'Runtime.exceptionThrown').map((e) => (e.params.exceptionDetails.exception?.description || e.params.exceptionDetails.text || '').split('\n')[0].slice(0, 160));
        report(errors.length === 0, `${label} no uncaught exception${errors.length ? ': ' + [...new Set(errors)].join(' | ') : ''}`);
        const missing = await (await fetch(`${api}/__mock/unmocked`)).json();
        report(missing.length === 0, `${label} every request has a fixture${missing.length ? ': ' + [...new Set(missing)].join(', ') : ''}`);
        await shot(`${s.name}-${theme}-${w}.png`);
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
console.log(failed ? `${failed} FAILED of ${total}` : `all ${total} checks ok`);
process.exit(failed ? 1 : 0);
