#!/usr/bin/env node
/**
 * UI v2 flow gate (T-UI-6 and T-UI-8; UI-PLAN section 9 gates G1 to G6) in real headless Chrome against a mock API.
 * For every screen, both themes (OS scheme emulated, so the Auto path of the bootstrap is exercised) and the widths
 * 360, 390, 768, 820, 1024, 1180, 1280, 1440, with prefers-reduced-motion emulated:
 *   G1 no horizontal overflow (elements inside [data-scroll-x] are exempt)
 *   G2 axe-core (wcag2a, wcag2aa, wcag21aa, wcag22aa tags, incl. color-contrast): zero violations
 *   G3 every visible interactive element is at least 44x44 CSS px (marked [data-inline-link] text links are exempt)
 *   G4 document.getAnimations() is empty and no element runs a CSS animation
 *   G5 every [data-step] has a status word and an icon; every chip has text (never colour alone)
 *   G6 a full-page screenshot per screen, width and theme is written to --out (baselines are reviewed by eye, not committed)
 * Public pages also assert zero third-party requests and, on "/", the SEO metadata and JSON-LD in the server HTML.
 *
 *   node scripts/mock-flow-api.mjs --port 8099 &
 *   NEXT_PUBLIC_API_URL=http://localhost:8099 npx next start -p 3161 &       (or next dev)
 *   node scripts/check-ui-flow.mjs --base http://localhost:3161 --api http://localhost:8099 --out /tmp/shots
 *
 * Options: --widths 360,390  --only landing,login  --themes day  (comma lists).
 * Needs Chrome (CHROME_BIN or google-chrome on PATH), Node 22 (global WebSocket) and node_modules/axe-core.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return dflt;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const base = opt('base', 'http://localhost:3161');
const api = opt('api', 'http://localhost:8099');
const out = opt('out', join(tmpdir(), 'ui-flow-shots'));
const widths = opt('widths', '360,390,768,820,1024,1180,1280,1440').split(',').map(Number);
const only = opt('only', '').split(',').filter(Boolean);
const themes = opt('themes', 'day,night').split(',');
const chrome = process.env.CHROME_BIN || 'google-chrome';
const port = 9800 + Math.floor(Math.random() * 400);
const dir = mkdtempSync(join(tmpdir(), 'flow-'));
mkdirSync(out, { recursive: true });
const axeSource = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');

/** A small solid PNG (no dependencies) used as an "answer page" so the upload tiles have a real file to show. */
function png(w, h, rgb) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => rgb).flat())]);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const fix = join(dir, 'fixtures');
mkdirSync(fix, { recursive: true });
writeFileSync(join(fix, 'page-small.png'), png(300, 200, [240, 236, 220]));
writeFileSync(join(fix, 'page-large.png'), png(1400, 1000, [250, 250, 244]));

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
async function setFiles(selector, files) {
  const doc = await send('DOM.getDocument', { depth: -1 });
  const q = await send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector });
  await send('DOM.setFileInputFiles', { files, nodeId: q.result.nodeId });
}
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
const G5 = `(() => {
  const bad = [];
  for (const li of document.querySelectorAll('[data-step]')) {
    if (!/\\((Done|In progress|Waiting for you|Next|Stopped)\\)/.test(li.textContent) || !li.querySelector('svg')) bad.push('step ' + li.getAttribute('data-step'));
  }
  for (const c of document.querySelectorAll('[class*="rounded-t-pill"]')) {
    if (!c.textContent.trim() && !c.querySelector('svg') && !c.querySelector('[role=progressbar]') && c.getAttribute('role') !== 'progressbar' && !c.closest('[role=progressbar]')) bad.push('empty pill ' + String(c.className).slice(0, 40));
  }
  return bad;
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

/** Screens. `auth` signs in with a fake token (the mock API accepts anything). `ready` is the selector that means "loaded". */
const SCREENS = [
  { name: 'landing', path: '/', ready: 'h1', public: true },
  { name: 'login', path: '/login', ready: 'form', public: true },
  { name: 'register', path: '/register', ready: 'form', public: true },
  { name: 'about', path: '/about', ready: 'h1', public: true },
  { name: 'privacy', path: '/privacy', ready: 'h1', public: true },
  { name: 'terms', path: '/terms', ready: 'h1', public: true },
  { name: 'students', path: '/students', ready: 'h1', public: true },
  { name: 'parents', path: '/parents', ready: 'h1', public: true },
  { name: 'teachers', path: '/teachers', ready: 'h1', public: true },
  { name: 'start', path: '/start?ui=v2', auth: true, ready: '[data-testid=credit-balance]' },
  { name: 'uploads', path: '/my-papers?ui=v2', auth: true, ready: 'ul[aria-label="My uploads"]' },
  { name: 'upload-new', path: '/my-papers/new?ui=v2', auth: true, ready: '[data-testid=cost-panel]' },
  {
    name: 'upload-files',
    path: '/my-papers/new?ui=v2',
    auth: true,
    ready: '[data-testid=cost-panel]',
    steps: async () => {
      await setFiles('[data-testid=file-input]', [join(fix, 'page-small.png'), join(fix, 'page-large.png')]);
      await waitFor('li[data-status=done]', 8000);
      await sleep(400);
    },
  },
  { name: 'paper-draft', path: '/my-papers/p-draft?ui=v2', auth: true, ready: '[data-step]' },
  { name: 'paper-reading', path: '/my-papers/p-reading?ui=v2', auth: true, ready: '[data-step]' },
  { name: 'paper-ready', path: '/my-papers/p-ready?ui=v2', auth: true, ready: '#questions-heading' },
  { name: 'paper-mark', path: '/my-papers/p-ready?ui=v2&step=mark', auth: true, ready: '[data-testid=mark-cost]' },
  { name: 'job-progress', path: '/jobs/j-run?ui=v2', auth: true, ready: '[data-testid=progress-v2]' },
  { name: 'job-failed', path: '/jobs/j-fail?ui=v2', auth: true, ready: '[data-testid=job-failed]' },
  { name: 'review', path: '/jobs/j-review?ui=v2', auth: true, ready: '[data-testid=review-item]' },
  {
    name: 'review-resolved',
    path: '/jobs/j-review?ui=v2',
    auth: true,
    ready: '[data-testid=review-item]',
    steps: async () => {
      await clickText('18x', '[data-testid=doubt] button');
      await sleep(300);
    },
  },
  {
    name: 'uploads-delete',
    path: '/my-papers?ui=v2',
    auth: true,
    ready: 'ul[aria-label="My uploads"]',
    steps: async () => {
      await clickText('Delete', 'ul[aria-label="My uploads"] button');
      await waitFor('[data-testid=sheet]');
      await sleep(300);
    },
  },
  {
    name: 'landing-sheet',
    path: '/',
    ready: 'h1',
    public: true,
    steps: async () => {
      await click('[data-testid=example-compact] button[aria-label*="M1"]');
      await waitFor('[data-testid=sheet]');
      await sleep(300);
    },
  },
];

function allowedHost(url) {
  try {
    const h = new URL(url);
    if (h.protocol === 'data:' || h.protocol === 'blob:' || h.protocol === 'about:') return true;
    return [new URL(base).host, new URL(api).host].includes(h.host);
  } catch {
    return true;
  }
}

async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64'));
}

async function seo() {
  const html = await (await fetch(`${base}/`)).text();
  const has = (re) => re.test(html);
  report(has(/<title>[^<]{20,}<\/title>/), `SEO / title present`);
  report(has(/<meta name="description" content="[^"]{60,}"/), `SEO / meta description present`);
  report(has(/<link rel="canonical" href="https:\/\/[^"]+"/), `SEO / canonical present`);
  report(has(/<meta property="og:title"/) && has(/<meta name="twitter:card"/), `SEO / OpenGraph and Twitter tags present`);
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const types = ld.map((d) => d['@type']);
  report(['Organization', 'WebSite', 'SoftwareApplication', 'FAQPage'].every((t) => types.includes(t)), `SEO / JSON-LD types ${types.join(',')}`);
  report(!/aggregateRating|"review"|"offers"/.test(JSON.stringify(ld)), `SEO / no aggregateRating, review or offers in JSON-LD`);
  const faq = ld.find((d) => d['@type'] === 'FAQPage');
  const visible = (html.match(/<details/g) || []).length;
  report(faq && faq.mainEntity.length === visible, `SEO / FAQPage has ${faq?.mainEntity.length} questions, page shows ${visible}`);
  report((html.match(/<h1[ >]/g) || []).length === 1, `SEO / exactly one h1`);
  report(has(/<html lang="en"/), `SEO / html lang`);
  const robots = await (await fetch(`${base}/robots.txt`)).text();
  report(/Disallow: \/my-papers/.test(robots) && /Sitemap:/.test(robots), `SEO / robots.txt disallows signed-in areas and names the sitemap`);
  const sm = await (await fetch(`${base}/sitemap.xml`)).text();
  report(/<loc>https:\/\/[^<]+<\/loc>/.test(sm) && !/my-papers|jobs|notebook/.test(sm), `SEO / sitemap lists public pages only`);
  const start = await (await fetch(`${base}/start`)).text();
  report(/<meta name="robots" content="noindex/.test(start), `SEO / signed-in page /start is noindex`);
}

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('DOM.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  if (!only.length || only.includes('seo')) await seo();
  let authScript = null;
  const selected = SCREENS.filter((s) => !only.length || only.includes(s.name));
  for (const theme of themes) {
    for (const w of widths) {
      await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme === 'night' ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 1000 });
      for (const s of selected) {
        await fetch(`${api}/__mock/reset`);
        if (authScript) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: authScript });
        authScript = s.auth ? (await send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('token', 'mock'); } catch (e) {}` })).result.identifier : null;
        events.length = 0;
        await send('Page.navigate', { url: base + '/robots.txt' });
        await sleep(150);
        await evalJs("localStorage.clear(); localStorage.setItem('edify.theme','auto')").catch(() => {}); // Auto = follow the emulated OS scheme
        if (s.auth) await evalJs(`localStorage.setItem('token','mock')`).catch(() => {});
        await send('Page.navigate', { url: base + s.path });
        const label = `${theme.padEnd(5)} ${String(w).padStart(4)}px ${s.name}`;
        const ready = await waitFor(s.ready, 15000);
        if (!ready) {
          report(false, `${label} did not load (${s.ready} missing) at ${await evalJs('location.href')}`);
          await shot(`${s.name}-${theme}-${w}-FAILED.png`);
          continue;
        }
        await sleep(700);
        if (s.steps) await s.steps();
        const st = await evalJs(`JSON.stringify({ ui: document.documentElement.getAttribute('data-ui'), t: document.documentElement.getAttribute('data-theme'), lang: document.documentElement.lang })`).then(JSON.parse);
        report(st.ui === 'v2' && st.t === theme, `${label} theme data-ui=${st.ui} data-theme=${st.t}`);
        const o = await evalJs(OVERFLOW(w));
        report(o.sw <= w && o.off.length === 0, `${label} G1 overflow scrollWidth=${o.sw}${o.off.length ? ' offenders=' + o.off.join(',') : ''}`);
        const t = await evalJs(TARGETS);
        report(t.bad.length === 0, `${label} G3 touch targets (${t.count} checked)${t.bad.length ? ' too small: ' + t.bad.join('; ') : ''}`);
        const a = await evalJs(ANIMATING);
        report(a.running === 0 && a.n === 0, `${label} G4 reduced motion: getAnimations()=${a.running}, animated elements=${a.n}${a.n ? ' ' + a.els.join(',') : ''}`);
        const g5 = await evalJs(G5);
        report(g5.length === 0, `${label} G5 shape+word on status${g5.length ? ': ' + g5.join('; ') : ''}`);
        const v = await evalJs(AXE);
        report(v.length === 0, `${label} G2 axe${v.length ? ': ' + v.join(' || ') : ''}`);
        if (s.public) {
          const bad = events
            .filter((e) => e.method === 'Network.requestWillBeSent')
            .map((e) => e.params.request.url)
            .filter((u) => !allowedHost(u));
          report(bad.length === 0, `${label} no third-party requests${bad.length ? ': ' + [...new Set(bad)].slice(0, 3).join(', ') : ''}`);
        }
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
