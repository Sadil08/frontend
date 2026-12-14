#!/usr/bin/env node
/**
 * Result page performance gate (regression for "Chrome's screenshot call timed out on /jobs/<id>").
 * Loads the v2 result in headless Chrome against scripts/mock-api.mjs and, over a window after the page is ready, measures:
 *   - requestAnimationFrame callbacks (a count-up that never stops, or a rAF loop, shows as a number that keeps growing)
 *   - long tasks (> 50 ms) and the main-thread busy time (Performance.getMetrics TaskDuration) in the idle window
 *   - API requests (a re-fetch loop or a poll that never stops)
 *   - DOM mutations (React re-rendering forever)
 *   - that Page.captureScreenshot returns in under 5 s
 * A crash on the page (for example a context provider missing) is a failure too: that was the original bug.
 * Limits are deliberately loose against noise but far below what a loop produces. First view (count-up and draw-on) is
 * measured separately from a repeat view, and the window is taken AFTER the count-up has had time to finish.
 *
 *   node scripts/mock-api.mjs --port 4441 &
 *   NEXT_PUBLIC_API_URL=http://localhost:4441 npx next build && NEXT_PUBLIC_API_URL=http://localhost:4441 npx next start -p 3161 &
 *   node scripts/check-result-perf.mjs --base http://localhost:3161 --path /jobs/partial --window 3000 [--throttle 4]
 * (the last visit is always /jobs/big, a 40-question paper, with the CPU slowed at least 4x; --throttle slows the others)
 */
import { launch, parseArgs, sleep } from './cdp-lite.mjs';

const o = parseArgs({ base: 'http://localhost:3161', path: '/jobs/partial', window: '3000', settle: '2500', throttle: '1' });
const WINDOW = Number(o.window);
const c = await launch();
const exceptions = [];
c.onEvent((m) => { if (m.method === 'Runtime.exceptionThrown') exceptions.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] ?? 'exception'); });
let fail = 0;
const report = (ok, msg) => { if (!ok) fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); };

const INSTRUMENT = `(() => {
  if (window.__perf) return;
  const p = (window.__perf = { raf: 0, long: 0, longMs: 0, muts: 0, fetches: 0 });
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => { p.raf++; cb(t); });
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) { p.long++; p.longMs += e.duration; } }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
  const f = window.fetch; window.fetch = (...a) => { p.fetches++; return f.apply(window, a); };
  const X = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (...a) { p.fetches++; return X.apply(this, a); };
  document.addEventListener('DOMContentLoaded', () => new MutationObserver((m) => { p.muts += m.length; }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true }));
})()`;
const metric = async (name) => (await c.send('Performance.getMetrics')).result.metrics.find((m) => m.name === name)?.value ?? 0;

async function visit(label, { clearSeen, width, path = o.path }) {
  await c.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 });
  await c.send('Page.navigate', { url: o.base + '/robots.txt' });
  await sleep(200);
  await c.evalJs(`localStorage.setItem('token','mock-ok'); ${clearSeen ? "Object.keys(localStorage).filter(k=>k.startsWith('edify.result.seen')).forEach(k=>localStorage.removeItem(k));" : ''}`);
  const n0 = Date.now();
  await c.send('Page.navigate', { url: o.base + path });
  const ready = await c.waitFor('[data-testid="result-v2"] [data-testid="question-tile"]', 30000);
  const readyMs = Date.now() - n0;
  report(ready && !exceptions.length, `${label} result rendered without uncaught errors${exceptions.length ? ': ' + exceptions[0] : ''}`);
  if (!ready) return;
  await sleep(Number(o.settle)); // the 800 ms count-up and the draw-on are over by now
  const m0 = await metric('TaskDuration');
  const loadMs = Date.now() - n0;
  const a = await c.evalJs(`JSON.stringify(window.__perf)`).then(JSON.parse);
  const t0 = Date.now();
  await sleep(WINDOW);
  const dt = (Date.now() - t0) / 1000;
  const b = await c.evalJs(`JSON.stringify(window.__perf)`).then(JSON.parse);
  const busy = ((await metric('TaskDuration')) - m0) / dt; // seconds of main-thread work per second
  const d = (k) => b[k] - a[k];
  console.log(`     ${label}: ready+settle ${loadMs}ms; in ${dt.toFixed(1)}s idle: raf=${d('raf')} longTasks=${d('long')} (${Math.round(d('longMs'))}ms) mutations=${d('muts')} requests=${d('fetches')} mainThreadBusy=${(busy * 100).toFixed(1)}%`);
  console.log(`     ${label}: load: ready in ${readyMs}ms, raf=${a.raf} longTasks=${a.long} (${Math.round(a.longMs)}ms)`);
  report(a.raf <= 200, `${label} the count-up is bounded (${a.raf} raf callbacks in total <= 200)`);
  report(d('raf') <= 3, `${label} no animation-frame loop after the count-up (raf callbacks ${d('raf')} <= 3)`);
  report(d('long') === 0, `${label} no long tasks while idle (${d('long')})`);
  report(d('muts') <= 20, `${label} DOM is not re-rendering while idle (${d('muts')} mutations <= 20)`);
  report(d('fetches') === 0, `${label} no requests while idle (${d('fetches')})`);
  report(busy < 0.25, `${label} main thread mostly idle (${(busy * 100).toFixed(1)}% < 25%)`);
  const s0 = Date.now();
  const shot = await Promise.race([c.send('Page.captureScreenshot', { format: 'png' }), sleep(8000).then(() => null)]);
  const ms = Date.now() - s0;
  report(!!shot && !shot.error && ms < 5000, `${label} screenshot returned in ${ms}ms`);
}

try {
  await c.send('Page.enable');
  await c.send('Runtime.enable');
  await c.send('Performance.enable');
  await c.send('Page.addScriptToEvaluateOnNewDocument', { source: INSTRUMENT });
  await c.send('Emulation.setCPUThrottlingRate', { rate: Number(o.throttle) });
  await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await visit('first view 390', { clearSeen: true, width: 390 });
  await visit('repeat view 1280', { clearSeen: false, width: 1280 });
  await visit('first view 1280', { clearSeen: true, width: 1280 });
  // a long paper (40 questions, many pen circles) on a slower machine
  const slow = Math.max(Number(o.throttle), 4);
  await c.send('Emulation.setCPUThrottlingRate', { rate: slow });
  await visit(`long paper, CPU/${slow}, 1280`, { clearSeen: true, width: 1280, path: '/jobs/big' });
} finally {
  c.close();
}
console.log(fail ? `\n${fail} FAILED` : '\nall ok');
process.exit(fail ? 1 : 0);
