#!/usr/bin/env node
/**
 * Landing example gate: the red pen ring round "(x + 2)" must enclose only that factor. For widths 360 to 1440 and
 * both themes, in headless Chrome, it measures the ring's real geometry and asserts:
 *   - the ring's box contains the circled text and sticks out of it by no more than 16px (a small gap, not a halo)
 *   - the ring does not touch the text before it (the closing bracket of "(x - 1)") nor the text after it
 *   - the ring does not leave the page sideways (no horizontal overflow)
 *   node scripts/check-landing-circle.mjs --base http://localhost:3161
 */
import { launch, parseArgs, sleep } from './cdp-lite.mjs';

const { base } = parseArgs({ base: 'http://localhost:3161' });
const WIDTHS = [360, 390, 414, 600, 768, 1024, 1280, 1440];
const MEASURE = `(() => {
  const ring = document.querySelector('[data-testid=example-compact] svg[data-circle], [data-testid=example-full] svg[data-circle]');
  if (!ring) return { error: 'no ring' };
  const box = ring.parentElement; // the Circle wrapper
  const path = ring.querySelector('path');
  const li = box.closest('li');
  const textRects = (node) => { const r = document.createRange(); r.selectNodeContents(node); return [...r.getClientRects()].filter((x) => x.width > 0.5); };
  const prev = box.previousSibling, next = box.nextSibling;
  const rr = path.getBoundingClientRect();
  // the circled glyphs are the box's text node that is not the visually hidden label
  const inner = [...box.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
  const ir = textRects(inner)[0];
  const pr = prev ? textRects(prev) : [];
  const nr = next ? textRects(next) : [];
  const sameLine = (a, b) => Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) < ir.height;
  const before = pr.filter((r) => sameLine(r, ir)).map((r) => r.right);
  const after = nr.filter((r) => sameLine(r, ir)).map((r) => r.left);
  const rot = rr; // path rect already includes the svg rotation
  return {
    circled: inner.textContent,
    ring: { l: rr.left, r: rr.right, t: rr.top, b: rr.bottom },
    text: { l: ir.left, r: ir.right, t: ir.top, b: ir.bottom },
    prevRight: before.length ? Math.max(...before) : null,
    nextLeft: after.length ? Math.min(...after) : null,
    prevText: prev ? prev.textContent : null,
    scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth,
  };
})()`;

const c = await launch();
let fail = 0;
const report = (ok, msg) => { if (!ok) fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); };
try {
  await c.send('Page.enable');
  await c.send('Runtime.enable');
  for (const theme of ['day', 'night']) {
    await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
    for (const w of WIDTHS) {
      await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 1000 });
      await c.send('Page.navigate', { url: base + '/' });
      await sleep(400);
      await c.evalJs(`localStorage.setItem('edify.theme', '${theme}')`);
      await c.send('Page.navigate', { url: base + '/' });
      const found = await c.waitFor('svg[data-circle]');
      await sleep(500);
      const L = `${theme} ${String(w).padStart(4)}px`;
      if (!found) { report(false, `${L} example not found`); continue; }
      const m = await c.evalJs(`JSON.stringify(${MEASURE})`).then(JSON.parse);
      if (m.error) { report(false, `${L} ${m.error}`); continue; }
      const pad = 16;
      report(m.circled.trim() === '(x + 2)', `${L} circled text is "${m.circled.trim()}"`);
      report(m.ring.l <= m.text.l && m.ring.r >= m.text.r && m.ring.t <= m.text.t && m.ring.b >= m.text.b, `${L} ring contains the circled text`);
      report(m.text.l - m.ring.l <= pad && m.ring.r - m.text.r <= pad && m.text.t - m.ring.t <= pad && m.ring.b - m.text.b <= pad, `${L} ring is close (<= ${pad}px): left ${(m.text.l - m.ring.l).toFixed(1)} right ${(m.ring.r - m.text.r).toFixed(1)}`);
      report(m.prevRight === null || m.ring.l - m.prevRight >= 1, `${L} clear of the text before ("${(m.prevText || '').slice(-3)}"): gap ${m.prevRight === null ? 'n/a (wrapped)' : (m.ring.l - m.prevRight).toFixed(1) + 'px'}`);
      report(m.nextLeft === null || m.nextLeft - m.ring.r >= 1, `${L} clear of the text after: gap ${m.nextLeft === null ? 'n/a (wrapped)' : (m.nextLeft - m.ring.r).toFixed(1) + 'px'}`);
      report(m.scrollW <= m.innerW, `${L} no horizontal overflow (${m.scrollW} <= ${m.innerW})`);
    }
  }
} finally {
  c.close();
}
console.log(fail ? `\n${fail} FAILED` : '\nall ok');
process.exit(fail ? 1 : 0);
