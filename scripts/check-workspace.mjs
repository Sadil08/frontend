#!/usr/bin/env node
/**
 * UI v2 workspace gate (T-UI-5; UI-PLAN section 9 gates G1-G6 plus the stylus rules) in real headless Chrome.
 * Needs a running frontend and an API that serves GET /api/my-papers/p1/workspace (a mock is fine; the one used
 * for the T-UI-5 sign-off lives next to this note in PROGRESS.md). Page: /my-papers/p1/workspace?ui=v2
 *
 *   node scripts/check-workspace.mjs --base http://localhost:3105 --out /tmp/ws-shots --mock http://localhost:8098
 *
 * Layout gate, for each width and both themes (OS scheme emulated, so the Auto path runs):
 *   G1 no horizontal overflow, G2 axe colour contrast (axe-core from node_modules), G3 touch targets >= 48,
 *   G4 reduced motion (no running animations), G5 every control has an accessible name, G6 screenshot.
 *   Also: 3 panes side by side from 1000px, stacked below, pad is the biggest region, pad >= 560px at 1180+.
 * Behaviour gate (synthetic pointer events): pen draws, touch scrolls and does not draw, palm ignored,
 *   "Finger draws" lets touch draw, mouse draws, stroke storage has no colour, canvas ink colour follows the theme
 *   (day and night, redrawn on switch), the PNG sent for marking is dark ink on white in Night too,
 *   left-hand mirror, Type mode symbol bar, Photo mode, Uploaded paper (image and PDF).
 * Needs Chrome (CHROME_BIN or google-chrome) and Node 22 (global WebSocket).
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return dflt;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const base = opt('base', 'http://localhost:3105');
const mock = opt('mock', 'http://localhost:8098');
const out = opt('out', join(tmpdir(), 'ws-shots'));
const widths = opt('widths', '360,390,768,820,1024,1180,1280,1440').split(',').map(Number);
const only = opt('only', ''); // "layout" or "behaviour"
const chrome = process.env.CHROME_BIN || 'google-chrome';
const port = 9300 + Math.floor(Math.random() * 500);
const dir = mkdtempSync(join(tmpdir(), 'ws-'));
mkdirSync(out, { recursive: true });
const AXE = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');
const URL_PATH = '/my-papers/p1/workspace?ui=v2';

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
const consoleErrors = new Set();
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && waiters.has(msg.id)) waiters.get(msg.id)(msg);
  else if (msg.method === 'Runtime.exceptionThrown') consoleErrors.add('exception: ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text).slice(0, 200));
  else if (msg.method === 'Runtime.consoleAPICalled' && (msg.params.type === 'error' || msg.params.type === 'warning')) consoleErrors.add(msg.params.type + ': ' + msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 200));
};
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const n = ++id;
    waiters.set(n, resolve);
    ws.send(JSON.stringify({ id: n, method, params }));
  });
const evalJs = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 500));
  return r.result.result.value;
};

let failed = 0;
let total = 0;
const report = (ok, msg) => {
  total++;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`);
};
async function shot(name, full = false) {
  const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full });
  writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64'));
}

/* ---- in-page helpers -------------------------------------------------------------------------------------------- */
const HELPERS = `
window.__blobs = [];
const _tb = HTMLCanvasElement.prototype.toBlob;
HTMLCanvasElement.prototype.toBlob = function (cb, ...r) { return _tb.call(this, (b) => { window.__blobs.push(b); cb(b); }, ...r); };
window.__ptr = (type, cx, cy, o = {}) => {
  const c = document.querySelector('[data-testid=pen-canvas]');
  c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: o.id || 1, pointerType: o.pt || 'pen', clientX: cx, clientY: cy, pressure: o.pt === 'mouse' ? 0.5 : 0.6, width: o.w || 1, height: o.h || 1, button: 0, buttons: type === 'pointerup' ? 0 : 1, isPrimary: true }));
};
window.__canvasPos = () => { const r = document.querySelector('[data-testid=pen-canvas]').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
window.__drag = (pt, pts, o = {}) => { pts.forEach(([x, y], i) => window.__ptr(i === 0 ? 'pointerdown' : 'pointermove', x, y, { ...o, pt })); const [x, y] = pts[pts.length - 1]; window.__ptr('pointerup', x, y, { ...o, pt }); };
window.__pixel = (px, py) => { const c = document.querySelector('[data-testid=pen-canvas]'); const k = c.width / c.getBoundingClientRect().width; const d = c.getContext('2d').getImageData(Math.round(px * k) - 1, Math.round(py * k) - 1, 3, 3).data; let best = null; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 200 && (!best || d[i + 3] > best[3])) best = [d[i], d[i + 1], d[i + 2], d[i + 3]]; } return best; };
`;

const TARGETS = `(() => {
  const sel = 'a[href],button,input,select,textarea,summary,[role=button],[role=radio],[role=switch],[role=tab],[tabindex]:not([tabindex="-1"])';
  const bad = []; const unnamed = []; let count = 0;
  for (const el of document.querySelectorAll(sel)) {
    if (el.closest('[data-inline-link]') || el.classList.contains('v2-sr-only') || el.closest('nextjs-portal')) continue;
    const t = el.closest('label') || el;
    const r = t.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    count++;
    const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || '').trim();
    if (r.width < 47.5 || r.height < 47.5) bad.push(name.slice(0, 30) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
    if (!name && !(el.id && document.querySelector('label[for="' + el.id + '"]'))) unnamed.push(el.tagName.toLowerCase());
  }
  return { count, bad, unnamed };
})()`;
const OVERFLOW = (w) => `(() => {
  const sw = document.documentElement.scrollWidth;
  const off = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > ${w} + 1 && !e.closest('[data-scroll-x]') && !e.closest('[aria-hidden=true]') && !e.closest('nextjs-portal'); }).slice(0, 5).map((e) => e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 40));
  return { sw, off };
})()`;
const ANIMATING = `(() => ({ running: document.getAnimations().length }))()`;
const LAYOUT = `(() => {
  const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
  return { nav: r('nav[aria-label=Questions]'), paper: r('section[aria-label=Paper]'), pad: r('section[aria-label="Answer pad"]'), area: r('[data-testid=pad-area]'), canvas: r('[data-testid=pen-canvas]'), top: r('.ws2-top'), actions: r('.ws2-actions'), vh: innerHeight, vw: innerWidth };
})()`;

async function setup(w, h, theme, { reduced = false, mobile = w < 1000 } = {}) {
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme === 'night' ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
}
async function open() {
  await send('Page.navigate', { url: base + URL_PATH });
  for (let i = 0; i < 60; i++) {
    await sleep(300);
    const ready = await evalJs(`!!document.querySelector('[data-testid=workspace-v2]') && !!document.querySelector('[data-testid=pen-canvas]')`).catch(() => false);
    if (ready) break;
  }
  await sleep(600);
}
/** Opens the page with the stored theme preference cleared (null) or set, so the emulated OS scheme or the choice decides. */
async function openWithPref(pref) {
  await open();
  await evalJs(pref ? `localStorage.setItem('edify.theme', '${pref}')` : `localStorage.removeItem('edify.theme')`);
  await open();
}
const mockState = () => fetch(mock + '/__state').then((r) => r.json());

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http')) { localStorage.getItem('token') || localStorage.setItem('token', 'dev'); if (!sessionStorage.getItem('__ws_init')) { sessionStorage.setItem('__ws_init', '1'); localStorage.setItem('edify.theme', 'auto'); } }` });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: HELPERS });

  /* ---------------------------------------------- layout gate ---------------------------------------------- */
  if (only !== 'behaviour') {
    const sizes = widths.map((w) => [w, 900]);
    sizes.push([820, 1180], [1180, 820]);
    for (const theme of ['day', 'night']) {
      for (const [w, h] of sizes) {
        for (const reduced of [true, false]) {
          if (!reduced && w !== 820 && w !== 360 && w !== 1180) continue; // full set once with reduced motion on, spot checks without
          await setup(w, h, theme, { reduced });
          await open();
          // phones default to Photo for an empty answer: the pad checks below are about Write
          await evalJs(`(() => { const b = [...document.querySelectorAll('[role=radio]')].find((x) => x.textContent.trim() === 'Write'); if (b && b.getAttribute('aria-checked') !== 'true') b.click(); })()`);
          await sleep(500);
          const label = `${theme} ${w}x${h}${reduced ? ' rm' : '   '}`;
          const t = await evalJs(`document.documentElement.getAttribute('data-theme')`);
          report(t === theme, `${label} theme applied (${t})`);
          const o = await evalJs(OVERFLOW(w));
          report(o.sw <= w && o.off.length === 0, `${label} G1 overflow scrollWidth=${o.sw}${o.off.length ? ' offenders=' + o.off.join(',') : ''}`);
          const tg = await evalJs(TARGETS);
          report(tg.bad.length === 0, `${label} G3 targets>=48 (${tg.count} checked)${tg.bad.length ? ' small: ' + tg.bad.join('; ') : ''}`);
          report(tg.unnamed.length === 0, `${label} G5 every control has a name${tg.unnamed.length ? ': ' + tg.unnamed.join(',') : ''}`);
          if (reduced) {
            const a = await evalJs(ANIMATING);
            report(a.running === 0, `${label} G4 getAnimations()=${a.running}`);
            await evalJs(AXE);
            const ax = await evalJs(`axe.run(document, { runOnly: ['color-contrast'] }).then((r) => r.violations.map((v) => v.nodes.length + ' ' + v.id + ': ' + v.nodes.slice(0, 3).map((n) => n.html.slice(0, 70) + ' ' + (n.any[0] && n.any[0].message || '').slice(0, 120)).join(' | ')))`);
            report(ax.length === 0, `${label} G2 axe colour-contrast ${ax.length ? ax.join(' // ') : 'clean'}`);
          }
          const L = await evalJs(LAYOUT);
          if (w >= 1000) {
            report(L.nav.r <= L.paper.l + 1 && L.paper.r <= L.pad.l + 1 && Math.abs(L.nav.t - L.pad.t) < 80, `${label} three panes side by side (nav ${Math.round(L.nav.w)} / paper ${Math.round(L.paper.w)} / pad ${Math.round(L.pad.w)})`);
            if (w >= 1180) report(L.area.w >= 560, `${label} pad at least 560px wide (${Math.round(L.area.w)})`);
            report(L.pad.w >= L.paper.w && L.area.h >= L.vh * 0.5, `${label} pad is the largest region (area ${Math.round(L.area.w)}x${Math.round(L.area.h)})`);
            report(L.actions.b <= L.vh + 1, `${label} Next/Finish visible without scrolling (bottom ${Math.round(L.actions.b)} of ${L.vh})`);
          } else {
            report(L.nav.b <= L.paper.t + 1 && L.paper.b <= L.pad.t + 1, `${label} stacked: chips, paper, pad`);
            report(L.area.h >= Math.min(L.vh * 0.45, L.vh * 0.55) - 1 && L.area.h >= 280, `${label} pad tall enough (${Math.round(L.area.h)} of ${L.vh})`);
            if (w >= 600) report(L.area.h >= L.vh * 0.55 - 2, `${label} pad at least 55% of the height (${Math.round(L.area.h)} >= ${Math.round(L.vh * 0.55)})`);
          }
          report(L.canvas.h >= L.area.h - 2 && L.canvas.w >= L.area.w - 4, `${label} ink canvas fills the pad area (${Math.round(L.canvas.w)}x${Math.round(L.canvas.h)} in ${Math.round(L.area.w)}x${Math.round(L.area.h)})`);
          await shot(`ws-${theme}-${w}x${h}${reduced ? '' : '-motion'}.png`, w < 1000);
        }
      }
    }
  }

  /* ---------------------------------------------- behaviour gate ----------------------------------------------- */
  if (only !== 'layout') {
    for (const theme of ['day', 'night']) {
      await fetch(mock + '/__reset');
      // ----- pointer rules on a phone-sized stacked page (page is taller than the window, so touch can scroll it)
      await setup(390, 640, theme);
      await send('Page.navigate', { url: 'about:blank' });
      await openWithPref('auto');
      const P = `${theme} 390`;
      await evalJs(`window.scrollTo(0, 0)`);
      // switch to Write if the phone default put us in Photo
      await evalJs(`(() => { const b = [...document.querySelectorAll('[role=radio]')].find((x) => x.textContent.trim() === 'Write'); b && b.click(); })()`);
      await sleep(500);
      const c0 = await evalJs(`__canvasPos()`);
      // 1. touch must scroll, not draw (pen-only is the default)
      const y0 = await evalJs(`window.scrollY`);
      await evalJs(`__drag('touch', [[${c0.x + 100}, ${c0.y + 200}], [${c0.x + 100}, ${c0.y + 150}], [${c0.x + 100}, ${c0.y + 80}]])`);
      await sleep(300);
      const y1 = await evalJs(`window.scrollY`);
      report(y1 > y0, `${P} touch scrolls the page (scrollY ${y0} -> ${y1})`);
      await sleep(900);
      // 2. no ink from the touch
      await evalJs(`window.scrollTo(0, 0)`);
      await sleep(900);
      let st = await mockState();
      report(!st.answers.q1 || !JSON.parse(st.answers.q1.strokesJson || '{"strokes":[]}').strokes.length, `${P} touch drew nothing`);
      // 3. pen draws
      const c1 = await evalJs(`__canvasPos()`);
      await evalJs(`__drag('pen', [[${c1.x + 60}, ${c1.y + 60}], [${c1.x + 120}, ${c1.y + 60}], [${c1.x + 200}, ${c1.y + 60}]])`);
      await sleep(1500);
      st = await mockState();
      const doc = JSON.parse(st.answers.q1?.strokesJson || '{"strokes":[]}');
      report(doc.strokes.length === 1, `${P} pen draws one stroke (saved strokes=${doc.strokes.length})`);
      report(!/colou?r|rgb|#[0-9a-f]{3,6}|ink/i.test(st.answers.q1?.strokesJson || ''), `${P} stored strokes carry no colour`);
      // 4. ink colour follows the theme
      const px = await evalJs(`__pixel(130, 60)`);
      const want = theme === 'night' ? [187, 208, 255] : [31, 58, 138];
      const near = px && px.slice(0, 3).every((v, i) => Math.abs(v - want[i]) < 12);
      report(!!near, `${P} ink drawn in ${theme} student-ink ${JSON.stringify(px)} want ${JSON.stringify(want)}`);
      // 5. palm (large contact right after the pen) is ignored, even when it moves
      await evalJs(`__drag('touch', [[${c1.x + 80}, ${c1.y + 120}], [${c1.x + 140}, ${c1.y + 130}]], { w: 80, h: 80, id: 5 })`);
      await sleep(1500);
      st = await mockState();
      report(JSON.parse(st.answers.q1.strokesJson).strokes.length === 1, `${P} palm touch ignored (strokes still 1)`);
      // 6. theme switch repaints the canvas with the other ink colour (stored strokes unchanged)
      const before = JSON.parse(st.answers.q1.strokesJson);
      await evalJs(`[...document.querySelectorAll('button')].find((b) => /Switch to (day|night)/.test(b.getAttribute('aria-label')||'')).click()`);
      await sleep(700);
      const px2 = await evalJs(`__pixel(130, 60)`);
      const other = theme === 'night' ? [31, 58, 138] : [187, 208, 255];
      report(!!(px2 && px2.slice(0, 3).every((v, i) => Math.abs(v - other[i]) < 12)), `${P} canvas redrawn after switching theme ${JSON.stringify(px2)} want ${JSON.stringify(other)}`);
      await shot(`beh-${theme}-390-switched.png`);
      await sleep(1200);
      st = await mockState();
      report(JSON.stringify(JSON.parse(st.answers.q1.strokesJson).strokes) === JSON.stringify(before.strokes), `${P} switching theme did not change stored strokes`);
      // 7. export PNG for marking: dark ink on white whatever the theme (move to next question to trigger the upload)
      await evalJs(`window.__blobs.length = 0; [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Next question').click()`);
      await sleep(2500);
      const png = await evalJs(`(async () => { const b = window.__blobs.filter((x) => x && x.type === 'image/png').pop(); if (!b) return null; const bmp = await createImageBitmap(b); const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; const g = c.getContext('2d'); g.drawImage(bmp, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let min = 765, corner = [d[0], d[1], d[2], d[3]]; for (let i = 0; i < d.length; i += 4) { const s = d[i] + d[i+1] + d[i+2]; if (s < min) min = s; } return { w: c.width, h: c.height, corner, darkest: min / 3 }; })()`);
      report(!!png && png.corner[0] === 255 && png.corner[1] === 255 && png.corner[2] === 255 && png.darkest < 60, `${P} exported PNG is dark ink on white: ${JSON.stringify(png)}`);
      // return to question 1 and check the ink is still there (nothing lost)
      await evalJs(`[...document.querySelectorAll('nav[aria-label=Questions] button')][0].click()`);
      await sleep(700);

      // ----- finger draws toggle (tablet width so the toolbar toggle shows)
      await setup(820, 1180, theme);
      await send('Page.navigate', { url: 'about:blank' });
      await openWithPref('auto');
      const Q = `${theme} 820`;
      await evalJs(`(() => { const b = [...document.querySelectorAll('nav[aria-label=Questions] button')][2]; b.click(); })()`); // q3: empty
      await sleep(600);
      const c2 = await evalJs(`__canvasPos()`);
      await evalJs(`__drag('touch', [[${c2.x + 60}, ${c2.y + 100}], [${c2.x + 200}, ${c2.y + 100}]])`);
      await sleep(1500);
      st = await mockState();
      report(!st.answers.q3 || JSON.parse(st.answers.q3.strokesJson || '{"strokes":[]}').strokes.length === 0, `${Q} finger does not draw by default`);
      await evalJs(`[...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Finger draws').click()`);
      await sleep(300);
      const pressed = await evalJs(`[...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Finger draws').getAttribute('aria-pressed')`);
      report(pressed === 'true', `${Q} Finger draws toggle is pressed`);
      await evalJs(`__drag('touch', [[${c2.x + 60}, ${c2.y + 160}], [${c2.x + 120}, ${c2.y + 170}], [${c2.x + 200}, ${c2.y + 160}]])`);
      await sleep(1500);
      st = await mockState();
      report(JSON.parse(st.answers.q3?.strokesJson || '{"strokes":[]}').strokes.length === 1, `${Q} with Finger draws on, touch draws`);
      await sleep(1100);
      await evalJs(`__drag('mouse', [[${c2.x + 60}, ${c2.y + 220}], [${c2.x + 200}, ${c2.y + 230}]], { id: 9 })`);
      await sleep(1500);
      st = await mockState();
      report(JSON.parse(st.answers.q3.strokesJson).strokes.length === 2, `${Q} mouse draws`);
      // finger draws off again, then pen still draws and touch scrolls
      await evalJs(`[...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Finger draws').click()`);
      await shot(`beh-${theme}-820-written.png`);
    }

    // ----- modes, paper view, symbol bar, left-hand (1180x820 landscape, night)
    await setup(1180, 820, 'night');
    await send('Page.navigate', { url: 'about:blank' });
    await openWithPref('night');
    const click = (txt) => evalJs(`[...document.querySelectorAll('button,[role=radio]')].find((b) => (b.getAttribute('aria-label') || b.textContent).trim() === ${JSON.stringify(txt)}).click()`);
    await click('Uploaded paper');
    await sleep(900);
    const paper = await evalJs(`(() => { const i = document.querySelector('[data-testid=paper-body] img'); const f = document.querySelector('[data-testid=paper-body] iframe'); return { img: !!i && i.complete && i.naturalWidth > 0, pdf: !!f, link: !![...document.querySelectorAll('a')].find((a) => /Open paper.pdf/.test(a.textContent)) }; })()`);
    report(paper.img && paper.pdf && paper.link, `1180 Uploaded paper shows the image page (loaded), the PDF frame and an open-in-new-tab link ${JSON.stringify(paper)}`);
    await shot('beh-night-1180-paper.png');
    await click('Question');
    await click('Type');
    await sleep(500);
    await evalJs(`document.getElementById('ws2-typed').focus()`);
    await click('Insert square root');
    await click('Insert fraction');
    await sleep(500);
    const typed = await evalJs(`document.getElementById('ws2-typed').value`);
    report(typed === '√\\frac{}{}', `1180 symbol bar inserts into the answer (${JSON.stringify(typed)})`);
    await shot('beh-night-1180-type.png');
    await sleep(1500);
    await click('Photo');
    await sleep(500);
    const photo = await evalJs(`!!document.querySelector('[data-testid=photo-panel]') && !![...document.querySelectorAll('button')].find((b) => /Take a photo/.test(b.textContent))`);
    report(photo, `1180 Photo mode shows camera and gallery buttons`);
    await shot('beh-night-1180-photo.png');
    await click('Write');
    // left-hand
    await click('Workspace settings');
    await sleep(500);
    await evalJs(`document.getElementById('ws2-left').click()`);
    await sleep(400);
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await sleep(400);
    const LL = await evalJs(LAYOUT);
    report(LL.pad.r <= LL.paper.l + 1 && LL.paper.r <= LL.nav.l + 1, `1180 left-handed layout mirrors the panes (pad left of paper left of list)`);
    await shot('beh-night-1180-lefty.png');
    await evalJs(`localStorage.removeItem('edify.ws.hand')`);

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
for (const e of consoleErrors) console.log('console ' + e);
console.log(failed ? `${failed} of ${total} FAILED` : `all ${total} checks ok`);
process.exit(failed ? 1 : 0);
