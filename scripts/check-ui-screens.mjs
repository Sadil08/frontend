#!/usr/bin/env node
/**
 * UI v2 screen gate (T-UI-4 result, T-UI-7 notebook and credits; UI-PLAN section 9 gates G1 to G5 and screenshots for G6)
 * in real headless Chrome against the mock API (scripts/mock-api.mjs), so no backend is needed.
 *
 * For every scenario, width (360 390 768 820 1024 1180 1280 1440) and theme (day, night):
 *   G1 no horizontal overflow (elements inside [data-scroll-x] exempt) and exactly one horizontal scroller on the notebook
 *   G2 text contrast >= 4.5 (3 for large text), computed from the rendered colours over the real background stack
 *   G3 every visible interactive element is >= 44x44 CSS px (inline text links marked [data-inline-link] exempt)
 *   G4 with prefers-reduced-motion emulated: document.getAnimations() empty and no element with a running CSS animation
 *   G5 every control and image-like element has an accessible name; no unlabelled non-decorative svg; no console errors
 * plus layout assertions per screen (why-panel is side / below / sheet by width; sheet sits above the tab bar).
 * It also drives the interactions (select a mark, add to notebook, retry, filters) and re-checks after each.
 *
 *   node scripts/check-ui-screens.mjs --base http://localhost:3141 --out /tmp/shots
 * The frontend must run with NEXT_PUBLIC_API_URL=http://localhost:4441 (the mock API port; this script starts it).
 * Options: --widths 360,820  --themes day  --only result-partial,notebook  --rm-widths 360,820,1280  --skip-rm
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startMockApi } from './mock-api.mjs';

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return dflt;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const flag = (name) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return false;
  args.splice(i, 1);
  return true;
};
const base = opt('base', 'http://localhost:3141');
const out = opt('out', join(tmpdir(), 'ui-screens-shots'));
const WIDTHS = opt('widths', '360,390,768,820,1024,1180,1280,1440').split(',').map(Number);
const THEMES = opt('themes', 'day,night').split(',');
const onlyArg = opt('only', '');
const only = onlyArg ? onlyArg.split(',') : null;
const RM_WIDTHS = opt('rm-widths', '360,820,1280').split(',').map(Number);
const skipRm = flag('skip-rm');
const apiPort = Number(opt('api-port', '4441'));
const chrome = process.env.CHROME_BIN || 'google-chrome';
const port = 9800 + Math.floor(Math.random() * 500);
const dir = mkdtempSync(join(tmpdir(), 'screens-'));
mkdirSync(out, { recursive: true });

/* ---- in-page probes ------------------------------------------------------------------------------------------ */

const TARGETS = `(() => {
  const sel = 'a[href],button,input,select,textarea,summary,[role=button],[role=radio],[role=switch],[role=tab],[tabindex]:not([tabindex="-1"])';
  const bad = []; let count = 0;
  for (const el of document.querySelectorAll(sel)) {
    if (el.closest('[data-inline-link]') || el.hasAttribute('data-inline-link')) continue;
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
  const running = document.getAnimations().length;
  const els = [];
  for (const el of document.querySelectorAll('*')) for (const pseudo of [null, '::before', '::after']) {
    const cs = getComputedStyle(el, pseudo);
    if (cs.animationName !== 'none' && parseFloat(cs.animationDuration) > 0.001) els.push(el.tagName.toLowerCase() + '.' + String(el.className.baseVal ?? el.className).slice(0, 40) + (pseudo || ''));
  }
  return { running, els: els.slice(0, 5), n: els.length };
})()`;

const OVERFLOW = (w) => `(() => {
  const sw = document.documentElement.scrollWidth;
  const off = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > ${w} + 1 && !e.closest('[data-scroll-x]') && !e.closest('[aria-hidden=true]') && !e.closest('.v2-sr-only') && !e.classList.contains('v2-sr-only') && !e.classList.contains('v2-skip'); }).slice(0, 5).map((e) => e.tagName.toLowerCase() + '.' + String(e.className.baseVal ?? e.className).slice(0, 40));
  const scrollers = [...document.querySelectorAll('body *')].filter((e) => { const o = getComputedStyle(e).overflowX; return (o === 'auto' || o === 'scroll') && e.scrollWidth > e.clientWidth + 1 && !e.closest('[data-scroll-x]'); }).slice(0, 3).map((e) => e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 30));
  return { sw, off, scrollers, marked: document.querySelectorAll('[data-scroll-x]').length };
})()`;

const CONTRAST = `(() => {
  const parse = (c) => { const m = /rgba?\\(([^)]+)\\)/.exec(c); if (!m) return null; const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] }; };
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const lum = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  const bgOf = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage !== 'none' && !/^linear-gradient\\(.*transparent/.test(cs.backgroundImage) && e !== el) return null;
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
    }
    let acc = layers.length && layers[layers.length - 1].a >= 1 ? layers.pop() : { r: 255, g: 255, b: 255, a: 1 };
    while (layers.length) acc = over(layers.pop(), acc);
    return acc;
  };
  const bad = []; let n = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    if (!t.nodeValue.trim()) continue;
    const el = t.parentElement;
    if (!el || seen.has(el)) continue;
    seen.add(el);
    if (el.closest('.v2-sr-only,[hidden],option,script,style')) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    let dim = false;
    for (let e = el; e; e = e.parentElement) { if (parseFloat(getComputedStyle(e).opacity) < 1 || e.disabled || e.getAttribute('aria-disabled') === 'true') dim = true; }
    if (dim) continue;
    const fg0 = parse(cs.color); const bg = bgOf(el);
    if (!fg0 || !bg) continue;
    const fg = over(fg0, bg);
    const L1 = lum(fg), L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const px = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight, 10) >= 700;
    const need = px >= 24 || (px >= 18.66 && bold) ? 3 : 4.5;
    n++;
    if (ratio < need) bad.push(t.nodeValue.trim().slice(0, 24) + ' ' + ratio.toFixed(2) + '<' + need);
  }
  return { n, bad: bad.slice(0, 6), total: bad.length };
})()`;

const NAMES = `(() => {
  const name = (el) => {
    const aria = el.getAttribute('aria-label'); if (aria && aria.trim()) return aria;
    const lb = el.getAttribute('aria-labelledby'); if (lb && lb.split(' ').some((id) => (document.getElementById(id)?.textContent || '').trim())) return 'x';
    if (el.labels && el.labels.length && [...el.labels].some((l) => l.textContent.trim())) return 'x';
    if (el.closest('label') && el.closest('label').textContent.trim()) return 'x';
    return (el.textContent || '').trim() || el.getAttribute('title') || '';
  };
  const bad = [];
  for (const el of document.querySelectorAll('button,a[href],[role=button],[role=radio],input:not([type=hidden]),textarea,select')) {
    const r = el.getBoundingClientRect(); if (!r.width) continue;
    if (!name(el)) bad.push('control ' + el.tagName.toLowerCase() + '.' + String(el.className).slice(0, 30));
  }
  for (const el of document.querySelectorAll('[role=img]')) if (!(el.getAttribute('aria-label') || '').trim()) bad.push('img without name');
  for (const el of document.querySelectorAll('svg')) {
    if (el.getAttribute('aria-hidden') === 'true' || el.getAttribute('role') === 'img' || el.closest('[aria-hidden=true],[role=img]')) continue;
    bad.push('unlabelled svg');
  }
  for (const el of document.querySelectorAll('img')) if (!el.hasAttribute('alt')) bad.push('img without alt');
  return bad.slice(0, 6);
})()`;

/* ---- scenarios ------------------------------------------------------------------------------------------------ */

const clickJs = (sel) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return 'missing ${sel.replace(/'/g, '')}'; e.click(); return null; })()`;
const expectJs = (sel, what) => `(() => document.querySelector(${JSON.stringify(sel)}) ? null : 'expected ${what}')()`;

const resultLayout = (w) => `(() => {
  const script = document.querySelector('[data-testid="marked-script"]');
  const why = document.querySelector('[data-testid="why-inline"]');
  if (!script) return 'marked script missing';
  const s = script.getBoundingClientRect();
  ${
    w < 600
      ? `return why ? 'inline why-panel must not render on phones (bottom sheet instead)' : null;`
      : w >= 1000
        ? `if (!why) return 'why-panel missing'; const r = why.getBoundingClientRect(); return r.left >= s.right - 2 && Math.abs(r.width - 340) < 3 ? null : 'why-panel should sit right of the script (340px), got left=' + Math.round(r.left) + ' width=' + Math.round(r.width) + ' scriptRight=' + Math.round(s.right);`
        : `if (!why) return 'why-panel missing'; const r = why.getBoundingClientRect(); return r.top >= s.bottom - 2 ? null : 'why-panel should sit below the script at this width';`
  }
})()`;

const sheetOnTop = `(() => {
  const dlg = document.querySelector('[data-testid="sheet"] [role=dialog]');
  if (!dlg) return 'sheet did not open';
  const r = dlg.getBoundingClientRect();
  if (Math.abs(r.bottom - innerHeight) > 1.5) return 'sheet should sit on the bottom edge, bottom=' + Math.round(r.bottom) + ' of ' + innerHeight;
  const tab = document.querySelector('.v2-tabbar');
  if (tab && getComputedStyle(tab).display !== 'none') {
    const t = tab.getBoundingClientRect();
    const hit = document.elementFromPoint(innerWidth / 2, Math.min(innerHeight - 4, t.top + t.height / 2));
    if (!hit || !hit.closest('[data-testid="sheet"]')) return 'tab bar is above the sheet';
  }
  return dlg.getAttribute('aria-modal') === 'true' ? null : 'sheet is not modal';
})()`;

const SCENARIOS = [
  {
    name: 'result-partial',
    path: '/jobs/partial',
    ready: '[data-testid="result-v2"] [data-testid="question-tile"]',
    layout: resultLayout,
    states: (w) => [
      { tag: 'pick', do: [w < 600 ? clickJs('[data-testid="question-tile"]:nth-child(1)') : '', clickJs('button[aria-label^="Why question 2(a)"]')].filter(Boolean), expect: [w < 600 ? sheetOnTop : `(() => (document.querySelector('[data-testid="why-inline"] h2')?.textContent || '').includes('2(a)') ? null : 'panel did not switch to question 2(a)')()`] },
      { tag: 'form', do: [clickJs('[data-testid="add-to-notebook"]'), clickJs('[data-tag="CARELESS"]')], expect: [expectJs('[data-testid="notebook-form"]', 'the add-to-notebook form')] },
      { tag: 'saved', do: [clickJs('[data-testid="notebook-form"] button:not([role=radio]):not([disabled])')], expect: [`(() => new Promise((res) => setTimeout(() => res(document.querySelector('[data-testid="notebook-saved"]') ? null : 'expected the saved status'), 600)))()`] },
    ],
    pageAssert: [expectJs('[data-testid="score-marks"]', 'score numerals'), expectJs('[data-testid="scheme-source"]', 'scheme chip')],
  },
  { name: 'result-full', path: '/jobs/full', ready: '[data-testid="result-v2"]', layout: resultLayout },
  { name: 'result-review', path: '/jobs/review', ready: '[data-testid="result-v2"]', layout: resultLayout },
  { name: 'result-empty', path: '/jobs/empty', ready: '[data-testid="result-v2"]', layout: resultLayout },
  { name: 'result-none', path: '/jobs/none', ready: '[data-testid="result-v2"]', layout: resultLayout },
  { name: 'result-failed', path: '/jobs/failed', ready: '[data-testid="job-failed"]' },
  { name: 'result-running', path: '/jobs/running', ready: 'main h1, main [role=status]' },
  {
    name: 'notebook',
    path: '/notebook',
    ready: '[data-testid="notebook-v2"] [data-testid="mistake"]',
    pageAssert: [`(() => { const n = document.querySelectorAll('[data-scroll-x]').length; return n === 1 ? null : 'expected exactly one [data-scroll-x] filter row, found ' + n; })()`, expectJs('[data-testid="recovered-meter"]', 'marks recovered meter')],
    states: () => [
      { tag: 'retry', do: [clickJs('button[aria-label^="Retry question"]')], expect: [expectJs('[data-testid="retry-sheet"]', 'retry sheet')] },
      { tag: 'fixed', do: [clickJs('[data-testid="retry-sheet"] button:not([disabled])')], expect: [`(() => new Promise((res) => setTimeout(() => res(document.querySelector('[data-testid="recovered-meter"]')?.getAttribute('aria-valuenow') === '3' ? null : 'expected 3 marks recovered after fixing 2(a)'), 400)))()`] },
    ],
  },
  { name: 'notebook-empty', path: '/notebook', token: 'mock-nonotes', ready: '[data-testid="notebook-empty"]' },
  {
    name: 'notebook-allfixed',
    path: '/notebook',
    init: `localStorage.setItem('edify.notebook.fixed', JSON.stringify(['m1','m2','m3','m4','m5']));`,
    ready: '[data-testid="notebook-all-fixed"]',
    pageAssert: [expectJs('[data-testid="recovered-meter"]', 'marks recovered meter')],
  },
  { name: 'credits-ok', path: '/wallet', ready: '[data-testid="balance-card"]' },
  { name: 'credits-low', path: '/wallet', token: 'mock-low', ready: '[data-testid="balance-card"][data-level="low"]' },
  { name: 'credits-zero', path: '/wallet', token: 'mock-zero', ready: '[data-testid="balance-card"][data-level="zero"]' },
  { name: 'payment-return', path: '/payment/return?order=o1', ready: '[data-testid="payment-status"][data-view="paid"]' },
  { name: 'payment-cancelled', path: '/payment/cancelled', ready: '[data-testid="payment-status"]' },
];

/* ---- Chrome plumbing ------------------------------------------------------------------------------------------- */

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
const mock = await startMockApi(apiPort);
const ws = new WebSocket(await connect());
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waiters = new Map();
let consoleErrors = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && waiters.has(msg.id)) waiters.get(msg.id)(msg);
  else if (msg.method === 'Runtime.exceptionThrown') consoleErrors.push(String(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text).slice(0, 160));
  else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 160));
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

let failed = 0;
let total = 0;
const report = (ok, msg) => {
  total++;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`);
};
async function shot(name) {
  // full page by growing the viewport height only: captureBeyondViewport also changes the width for a moment, which flips media queries
  const w = await evalJs('innerWidth');
  const h = await evalJs('Math.min(6000, Math.max(innerHeight, document.documentElement.scrollHeight))');
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 1000 });
  await sleep(120);
  const r = await send('Page.captureScreenshot', { format: 'png' });
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 1000 });
  writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64'));
}

async function checkState(label, w, o) {
  const ov = await evalJs(OVERFLOW(w));
  report(ov.sw <= w && ov.off.length === 0 && ov.scrollers.length === 0, `${label} G1 overflow scrollWidth=${ov.sw} limit=${w}${ov.off.length ? ' offenders=' + ov.off.join(',') : ''}${ov.scrollers.length ? ' stray scrollers=' + ov.scrollers.join(',') : ''}`);
  const t = await evalJs(TARGETS);
  report(t.bad.length === 0, `${label} G3 touch targets (${t.count} checked)${t.bad.length ? ' too small: ' + t.bad.join('; ') : ''}`);
  const c = await evalJs(CONTRAST);
  report(c.total === 0, `${label} G2 contrast (${c.n} text runs)${c.total ? ' low: ' + c.bad.join('; ') : ''}`);
  const nm = await evalJs(NAMES);
  report(nm.length === 0, `${label} G5 accessible names${nm.length ? ': ' + nm.join('; ') : ''}`);
  if (o.reduced) {
    const a = await evalJs(ANIMATING);
    report(a.running === 0 && a.n === 0, `${label} G4 reduced motion: getAnimations()=${a.running}, animated elements=${a.n}${a.n ? ' ' + a.els.join(',') : ''}`);
  }
  await shot(`${o.name}-${o.theme}-${w}${o.reduced ? '-rm' : ''}${o.tag}.png`);
}

async function runScenario(sc, theme, w, reduced) {
  const label = `${sc.name.padEnd(17)} ${theme.padEnd(5)} ${String(w).padStart(4)}px${reduced ? ' rm' : '   '}`;
  consoleErrors = [];
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme === 'night' ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 1000 });
  if (runScenario.script) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: runScenario.script });
  const src = `try { localStorage.clear(); localStorage.setItem('token', ${JSON.stringify(sc.token || 'mock-ok')}); localStorage.setItem('edify.ui', 'v2'); localStorage.setItem('edify.theme', ${JSON.stringify(theme)}); ${sc.init || ''} } catch (e) {}`;
  runScenario.script = (await send('Page.addScriptToEvaluateOnNewDocument', { source: src })).result.identifier;
  await send('Page.navigate', { url: base + sc.path });
  let ready = false;
  for (let i = 0; i < 80 && !ready; i++) {
    await sleep(250);
    ready = await evalJs(`!!document.querySelector(${JSON.stringify(sc.ready)})`).catch(() => false);
  }
  report(ready, `${label} loaded (${sc.ready})`);
  if (!ready) {
    await shot(`${sc.name}-${theme}-${w}${reduced ? '-rm' : ''}-NOTREADY.png`);
    return;
  }
  await sleep(reduced ? 300 : 1300); // let the first-view count-up and draw-on finish
  const state = await evalJs(`JSON.stringify({ t: document.documentElement.getAttribute('data-theme'), ui: document.documentElement.getAttribute('data-ui'), legacy: !!document.querySelector('header.bg-white, nav.bg-white, footer'), shell: !!document.querySelector('.v2-app') })`).then(JSON.parse);
  report(state.ui === 'v2' && state.t === theme && state.shell && !state.legacy, `${label} v2 shell on, theme=${state.t}, old header/footer hidden=${!state.legacy}`);
  for (const js of [...(sc.pageAssert || []), ...(sc.layout ? [sc.layout(w)] : [])]) {
    const msg = await evalJs(js);
    report(msg === null, `${label} layout${msg ? ': ' + msg : ''}`);
  }
  const common = { reduced, theme, name: sc.name };
  await checkState(label, w, { ...common, tag: '' });
  for (const st of sc.states ? sc.states(w) : []) {
    let problem = null;
    for (const js of st.do) problem = problem || (await evalJs(js));
    await sleep(reduced ? 250 : 450);
    for (const js of st.expect) problem = problem || (await evalJs(js));
    report(problem === null, `${label} +${st.tag}${problem ? ': ' + problem : ''}`);
    await checkState(`${label} +${st.tag}`, w, { ...common, tag: `-${st.tag}` });
  }
  const errs = consoleErrors.filter((e) => !/favicon|Failed to load resource|element\.ref was removed in React 19/.test(e));
  report(errs.length === 0, `${label} G5 no console errors${errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''}`);
}

try {
  await send('Page.enable');
  await send('Runtime.enable');
  const list = SCENARIOS.filter((s) => !only || only.includes(s.name));
  for (const theme of THEMES) {
    for (const sc of list) {
      for (const w of WIDTHS) await runScenario(sc, theme, w, false);
      if (!skipRm) for (const w of RM_WIDTHS) await runScenario(sc, theme, w, true);
    }
  }
} finally {
  ws.close();
  proc.kill();
  mock.close();
  await sleep(500);
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    /* Chrome may still be flushing */
  }
}
console.log(failed ? `${failed} of ${total} FAILED` : `all ${total} checks ok`);
process.exit(failed ? 1 : 0);
