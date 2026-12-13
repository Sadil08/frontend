#!/usr/bin/env node
/**
 * Mock API for the admin screens (T-UI-9). It follows product/SPEC.md "Admin ops API (B-UI-9)" to the letter: same
 * paths, query rules (page >= 0, size 1..100, `to` inclusive, unknown state/kind -> 400 {"error":..,"code":400}),
 * same JSON shapes, 401 without a bearer token, 403 for a non-admin token, 409/404 rules for retry and cancel, and
 * the stored audit entry (kept in memory, printed at GET /__mock/audit). It also answers the existing endpoints the
 * restyled screens use (me, users, schools, feedback) so the whole admin can be driven in a browser.
 *
 *   node scripts/mock-admin-api.mjs [--port 8081]
 *   token "admin" is an admin, any other token is a student (403 on admin routes), no token is 401.
 *   POST /__mock/scenario/alert  -> slow queue, high failure rate, open AI circuit, over budget
 *   POST /__mock/scenario/calm   -> back to the contract example
 *   POST /__mock/scenario/empty  -> no jobs, no ledger lines
 */
import { createServer } from 'node:http';

const args = process.argv.slice(2);
const port = Number(args[args.indexOf('--port') + 1]) || 8081;

const pad = (n, w = 2) => String(n).padStart(w, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const day = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const NOW = new Date();
const ago = (min) => iso(new Date(NOW.getTime() - min * 60000));

/* ---- data --------------------------------------------------------------------------------------------------- */

const USERS = [
  [7, 'kid@school.test'], [9, 'x@y.test'], [12, 'amara.long.email.address@greenwood-college.example.org'], [15, 'sam@home.test'], [21, 'lee@school.test'],
];
const STATES = ['DONE', 'DONE', 'DONE', 'RUNNING', 'QUEUED', 'AWAITING_REVIEW', 'FAILED', 'DONE', 'FAILED', 'QUEUED'];
const ERRORS = ['Model returned invalid JSON', 'Timed out waiting for the reader', 'Page 3 could not be read'];
let jobs = [];
let audit = [];
let ledger = [];
let scenario = 'calm';

function seed() {
  jobs = Array.from({ length: 47 }, (_, i) => {
    const [userId, userEmail] = USERS[i % USERS.length];
    const state = STATES[i % STATES.length];
    const kind = i % 3 === 0 ? 'PAPER_READ' : 'MARKING';
    const failed = state === 'FAILED';
    const step = kind === 'PAPER_READ' ? 'READ_ANSWERS' : state === 'AWAITING_REVIEW' ? 'REVIEW' : failed ? 'MARK' : state === 'DONE' ? 'DONE' : 'SCHEME';
    const id = `${(0x6f1c0000 + i * 7919).toString(16).padStart(8, '0')}-${pad(i, 4)}-4bcd-9a${pad(i, 2)}-${(0xabc000000000 + i).toString(16)}`;
    return {
      id, paperId: 40 + i, userId, userEmail, kind, step, state, attempts: failed ? 2 : 0, deferCount: 0,
      createdAt: ago(i * 37 + 3), updatedAt: ago(i * 37 + 1), startedAt: state === 'QUEUED' ? null : ago(i * 37 + 2), finishedAt: state === 'DONE' || failed ? ago(i * 37) : null,
      errorCode: failed ? 'FAILED' : null, lastError: failed ? ERRORS[i % ERRORS.length] : null, costMicros: state === 'QUEUED' ? 0 : 20000 + ((i * 13337) % 160000),
      creditHeld: state === 'QUEUED' || state === 'RUNNING' || state === 'AWAITING_REVIEW' || (failed && i % 4 === 0), lockedBy: state === 'RUNNING' ? 'worker-1' : null, lockedUntil: state === 'RUNNING' ? ago(-2) : null,
    };
  });
  audit = [];
  ledger = Array.from({ length: 63 }, (_, i) => {
    const [userId, userEmail] = USERS[i % USERS.length];
    const reasons = ['MARK_HOLD', 'MARK_HOLD', 'REFUND', 'PURCHASE', 'MARK_HOLD', 'SIGNUP_BONUS'];
    const reason = reasons[i % reasons.length];
    const delta = reason === 'PURCHASE' ? 5 : reason === 'REFUND' || reason === 'SIGNUP_BONUS' ? 1 : -1;
    const job = reason === 'MARK_HOLD' || reason === 'REFUND' ? jobs[i % jobs.length].id : null;
    return { id: 400 - i, userId, userEmail, kind: i % 9 === 8 ? 'VIDEO' : 'PAPER', delta, reason, refType: job ? 'JOB' : null, refId: null, jobId: job, createdAt: ago(i * 29 + 5) };
  });
}
seed();

const stepsFor = (j) => {
  const order = j.kind === 'PAPER_READ' ? ['READ_ANSWERS'] : ['READ_ANSWERS', 'REVIEW', 'SCHEME', 'MARK'];
  const at = order.indexOf(j.step);
  return order.map((step, k) => ({
    step,
    status: j.state === 'DONE' || k < at ? 'DONE' : k === at ? (j.state === 'FAILED' ? 'FAILED' : 'CURRENT') : 'PENDING',
    completedAt: j.state === 'DONE' || k < at ? ago(k * 3) : null,
  }));
};
const summary = (j) => ({ id: j.id, paperId: j.paperId, userId: j.userId, userEmail: j.userEmail, kind: j.kind, step: j.step, state: j.state, attempts: j.attempts, createdAt: j.createdAt, updatedAt: j.updatedAt, errorCode: j.errorCode, lastError: j.lastError, costMicros: j.costMicros });
const detail = (j) => ({
  ...summary(j), deferCount: j.deferCount, startedAt: j.startedAt, finishedAt: j.finishedAt, creditHeld: j.creditHeld, lockedBy: j.lockedBy, lockedUntil: j.lockedUntil,
  steps: stepsFor(j), creditEvents: ledger.filter((l) => l.jobId === j.id).slice(0, 3).map((l) => ({ reason: l.reason, delta: l.delta, at: l.createdAt })),
});

const kindCounts = (kind) => {
  const c = { queued: 0, running: 0, awaitingReview: 0, done: 0, failed: 0 };
  for (const j of jobs.filter((x) => x.kind === kind)) c[{ QUEUED: 'queued', RUNNING: 'running', AWAITING_REVIEW: 'awaitingReview', DONE: 'done', FAILED: 'failed' }[j.state]]++;
  return c;
};
function queueHealth() {
  const bad = scenario === 'alert';
  const queued = jobs.filter((j) => j.state === 'QUEUED').length;
  return {
    generatedAt: iso(NOW), queueDepth: scenario === 'empty' ? 0 : queued, active: jobs.filter((j) => j.state === 'RUNNING').length,
    oldestDueSeconds: bad ? 742 : 41.5, failedLast1h: bad ? 9 : 1, failedLast24h: bad ? 31 : 4, finishedLast1h: bad ? 20 : 20, finishedLast24h: 180,
    failRateLast1h: bad ? 0.45 : 0.05, failRateLast24h: bad ? 0.17 : 0.022,
    byKind: { PAPER_READ: kindCounts('PAPER_READ'), MARKING: kindCounts('MARKING') },
    aiGuard: { circuitOpen: bad, circuitOpensInMs: bad ? 45000 : 0, consecutiveFailures: bad ? 5 : 0, slotsAvailable: bad ? 0 : 8, slotsTotal: 8 },
    workersEnabled: true, thresholds: { alertOldestSeconds: 300, alertFailRate: 0.25 },
    alerts: { oldestDueTooOld: bad, failRateTooHigh: bad, aiCircuitOpen: bad },
  };
}
function aiCost() {
  const bad = scenario === 'alert';
  const perDay = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(NOW.getTime() - (29 - i) * 86400000);
    const jobsN = i < 8 ? 0 : 10 + ((i * 7) % 35);
    return { day: day(d), costMicros: jobsN * (60000 + ((i * 3571) % 40000)) + (bad && i === 29 ? 16000000 : 0), jobs: jobsN };
  });
  const todayCost = perDay[29].costMicros;
  const budget = 20000000;
  return {
    generatedAt: iso(NOW), perDay,
    perKind: [{ kind: 'MARKING', costMicros: 3400000, jobs: 120 }, { kind: 'PAPER_READ', costMicros: 410000, jobs: 300 }],
    topUsers: [{ userId: 7, email: 'kid@school.test', costMicros: 900000, jobs: 14 }, { userId: 12, email: USERS[2][1], costMicros: 640000, jobs: 9 }, { userId: 15, email: 'sam@home.test', costMicros: 380000, jobs: 6 }],
    today: { day: perDay[29].day, costMicros: todayCost, budgetMicros: budget, fractionOfBudget: todayCost / budget, overBudget: todayCost > budget, jobsStarted: perDay[29].jobs },
  };
}

/* ---- helpers ------------------------------------------------------------------------------------------------ */

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const send = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS' });
  res.end(body === undefined ? '' : JSON.stringify(body));
};
const bad = (res, msg) => send(res, 400, { error: msg, code: 400 });
function paging(q) {
  const page = Math.max(0, Math.floor(Number(q.get('page')) || 0));
  const raw = q.get('size');
  const size = raw === null ? 20 : Math.min(100, Math.max(1, Math.floor(Number(raw)) || 20));
  return { page, size };
}
function wrap(all, q) {
  const { page, size } = paging(q);
  return { content: all.slice(page * size, page * size + size), page, size, totalElements: all.length, totalPages: Math.ceil(all.length / size) };
}
const springPage = (all, q) => {
  const { page, size } = paging(q);
  const content = all.slice(page * size, page * size + size);
  return { content, number: page, size, totalElements: all.length, totalPages: Math.max(1, Math.ceil(all.length / size)), first: page === 0, last: (page + 1) * size >= all.length, numberOfElements: content.length, empty: !content.length };
};
const inRange = (created, from, to) => (!from || created.slice(0, 10) >= from) && (!to || created.slice(0, 10) <= to);
async function body(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const t = Buffer.concat(chunks).toString();
  try { return t ? JSON.parse(t) : {}; } catch { return {}; }
}

/* ---- non-ops data for the restyled screens ------------------------------------------------------------------ */

const appUsers = Array.from({ length: 34 }, (_, i) => ({ id: i + 1, username: i === 0 ? 'Admin' : `Student ${i}`, email: i === 0 ? 'admin@dev.test' : `student${i}@school.test`, role: i === 0 ? 'ADMIN' : 'STUDENT', createdAt: ago(i * 2000), totalBundlesPurchased: i % 4, totalAttempts: (i * 3) % 17 }));
const schools = Array.from({ length: 5 }, (_, i) => ({ id: i + 1, name: ['Greenwood College', 'St Anne Academy', 'Riverside High School', 'Lakeview Grammar', 'Hillcrest International School of Mathematics'][i], country: 'LK', contactEmail: `office@school${i + 1}.example.org`, status: i === 3 ? 'SUSPENDED' : 'ACTIVE', planTier: i % 2 ? 'PRO' : 'STARTER' }));
const reviews = Array.from({ length: 13 }, (_, i) => ({ id: i + 1, userId: i + 2, userName: `Student ${i + 1}`, userEmail: `student${i + 1}@school.test`, rating: 3 + (i % 3), reviewText: 'The marking explained exactly where I lost the accuracy mark, and the notebook made me redo it. ' + 'Really helpful for revision before the exam. '.repeat(1 + (i % 3)), status: ['PENDING', 'APPROVED', 'REJECTED'][i % 3], createdAt: ago(i * 900), reviewedAt: i % 3 ? ago(i * 800) : undefined }));
const ideas = Array.from({ length: 7 }, (_, i) => ({ id: i + 1, userId: i + 2, userName: `Student ${i + 1}`, userEmail: `student${i + 1}@school.test`, improvementText: 'Let me export my notebook as a PDF so I can print it for revision week.', issueDescription: i % 2 ? 'The button is missing on mobile.' : undefined, status: ['PENDING', 'UNDER_REVIEW', 'IMPLEMENTED', 'REJECTED'][i % 4], adminNotes: i % 3 === 0 ? 'Planned for next term.' : undefined, createdAt: ago(i * 1200), updatedAt: ago(i * 1000) }));

/* ---- server ------------------------------------------------------------------------------------------------- */

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  const p = url.pathname;
  const q = url.searchParams;
  if (req.method === 'OPTIONS') return send(res, 204);
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');

  if (p === '/__mock/audit') return send(res, 200, audit);
  if (p.startsWith('/__mock/scenario/')) {
    scenario = p.split('/').pop();
    seed();
    if (scenario === 'empty') { jobs = []; ledger = []; }
    return send(res, 200, { scenario });
  }
  if (p === '/__mock/reset') { seed(); scenario = 'calm'; return send(res, 200, {}); }

  if (p === '/api/auth/me') {
    if (!token) return send(res, 401);
    return send(res, 200, { id: 1, name: 'Admin', email: 'admin@dev.test', role: token === 'admin' ? 'ADMIN' : 'STUDENT', schoolId: null });
  }
  if (!p.startsWith('/api/admin/')) return send(res, 404);
  if (!token) return send(res, 401);
  if (token !== 'admin') return send(res, 403);

  /* existing endpoints */
  if (p === '/api/admin/users') {
    const s = (q.get('search') || '').toLowerCase();
    return send(res, 200, springPage(appUsers.filter((u) => !s || u.username.toLowerCase().includes(s) || u.email.toLowerCase().includes(s)), q));
  }
  if (p === '/api/admin/schools' && req.method === 'GET') return send(res, 200, springPage(schools, q));
  if (p === '/api/admin/schools' && req.method === 'POST') {
    const b = await body(req);
    const s = { id: schools.length + 1, name: b.name, country: b.country, contactEmail: b.contactEmail, status: 'ACTIVE', planTier: 'STARTER' };
    schools.unshift(s);
    return send(res, 201, s);
  }
  if (/^\/api\/admin\/schools\/\d+\/resend-admin-invite$/.test(p)) return send(res, 200, { emails: ['principal@school.example.org'], count: 1 });
  if (p === '/api/admin/feedback/stats') return send(res, 200, { pendingReviews: reviews.filter((r) => r.status === 'PENDING').length, approvedReviews: reviews.filter((r) => r.status === 'APPROVED').length, rejectedReviews: reviews.filter((r) => r.status === 'REJECTED').length, totalReviews: reviews.length, pendingImprovements: ideas.filter((r) => r.status === 'PENDING').length, totalImprovements: ideas.length });
  if (p === '/api/admin/feedback/reviews') { const st = q.get('status'); return send(res, 200, springPage(reviews.filter((r) => !st || r.status === st), q)); }
  let m = /^\/api\/admin\/feedback\/reviews\/(\d+)\/(approve|reject)$/.exec(p);
  if (m) { const r = reviews.find((x) => x.id === Number(m[1])); if (!r) return send(res, 404); r.status = m[2] === 'approve' ? 'APPROVED' : 'REJECTED'; r.reviewedAt = iso(new Date()); return send(res, 200, r); }
  if (p === '/api/admin/feedback/improvements') { const st = q.get('status'); return send(res, 200, springPage(ideas.filter((r) => !st || r.status === st), q)); }
  m = /^\/api\/admin\/feedback\/improvements\/(\d+)(\/status)?$/.exec(p);
  if (m) {
    const i = ideas.findIndex((x) => x.id === Number(m[1]));
    if (i < 0) return send(res, 404);
    if (req.method === 'DELETE') { ideas.splice(i, 1); return send(res, 204); }
    const b = await body(req); ideas[i] = { ...ideas[i], status: b.status, adminNotes: b.adminNotes }; return send(res, 200, ideas[i]);
  }

  /* ---- /api/admin/ops ------------------------------------------------------------------------------------- */
  if (!p.startsWith('/api/admin/ops/')) return send(res, 404);
  const route = p.slice('/api/admin/ops/'.length);

  if (route === 'jobs' && req.method === 'GET') {
    const state = q.get('state'), kind = q.get('kind');
    if (state && !['QUEUED', 'RUNNING', 'AWAITING_REVIEW', 'DONE', 'FAILED'].includes(state)) return bad(res, 'Unknown state');
    if (kind && !['PAPER_READ', 'MARKING'].includes(kind)) return bad(res, 'Unknown kind');
    const from = q.get('from'), to = q.get('to');
    if ((from && !DATE.test(from)) || (to && !DATE.test(to))) return bad(res, 'Bad date');
    const uid = q.get('userId');
    const rows = jobs.filter((j) => (!state || j.state === state) && (!kind || j.kind === kind) && (!uid || j.userId === Number(uid)) && inRange(j.createdAt, from, to));
    return send(res, 200, wrap(rows.map(summary), q));
  }
  m = /^jobs\/([^/]+)(?:\/(retry|cancel))?$/.exec(route);
  if (m) {
    const j = jobs.find((x) => x.id === m[1]);
    if (!j) return send(res, 404);
    if (!m[2] && req.method === 'GET') return send(res, 200, detail(j));
    if (m[2] && req.method === 'POST') {
      const b = await body(req);
      if (b.reason !== undefined && (typeof b.reason !== 'string' || b.reason.length > 200)) return bad(res, 'Reason too long');
      if (m[2] === 'retry') {
        if (j.state !== 'FAILED') return send(res, 409);
        const clash = jobs.some((x) => x !== j && x.paperId === j.paperId && x.kind === j.kind && ['QUEUED', 'RUNNING', 'AWAITING_REVIEW'].includes(x.state));
        if (clash) return send(res, 409);
        const refunded = !j.creditHeld;
        Object.assign(j, { state: j.step === 'REVIEW' ? 'AWAITING_REVIEW' : 'QUEUED', attempts: 0, errorCode: null, lastError: null, finishedAt: null, creditHeld: false, updatedAt: iso(new Date()) });
        audit.push({ action: 'JOB_RETRY', targetType: 'JOB', targetId: j.id, detail: `${b.reason ?? ''} (was FAILED)`, adminUserId: 1 });
        return send(res, 200, { jobId: j.id, action: 'RETRY', state: j.state, refunded });
      }
      if (!['QUEUED', 'RUNNING', 'AWAITING_REVIEW'].includes(j.state)) return send(res, 409);
      const was = j.state, refunded = j.creditHeld;
      Object.assign(j, { state: 'FAILED', errorCode: 'CANCELLED', lastError: 'Cancelled by an administrator', creditHeld: false, finishedAt: iso(new Date()), updatedAt: iso(new Date()) });
      if (refunded) ledger.unshift({ id: ledger[0]?.id + 1 || 1, userId: j.userId, userEmail: j.userEmail, kind: 'PAPER', delta: 1, reason: 'REFUND', refType: 'JOB', refId: null, jobId: j.id, createdAt: iso(new Date()) });
      audit.push({ action: 'JOB_CANCEL', targetType: 'JOB', targetId: j.id, detail: `${b.reason ?? ''} (was ${was})`, adminUserId: 1 });
      return send(res, 200, { jobId: j.id, action: 'CANCEL', state: 'FAILED', refunded });
    }
  }
  if (route === 'queue-health') return send(res, 200, queueHealth());
  if (route === 'ai-cost') return send(res, 200, aiCost());
  if (route === 'credits/ledger') {
    const kind = q.get('kind');
    if (kind && !['PAPER', 'VIDEO'].includes(kind)) return bad(res, 'Unknown kind');
    const from = q.get('from'), to = q.get('to');
    if ((from && !DATE.test(from)) || (to && !DATE.test(to))) return bad(res, 'Bad date');
    const uid = q.get('userId'), reason = (q.get('reason') || '').toLowerCase();
    return send(res, 200, wrap(ledger.filter((l) => (!kind || l.kind === kind) && (!uid || l.userId === Number(uid)) && (!reason || l.reason.toLowerCase() === reason) && inRange(l.createdAt, from, to)), q));
  }
  if (route === 'credits/reconciliation') {
    const bad1 = scenario === 'alert';
    const all = bad1 ? [
      { type: 'NEGATIVE_BALANCE', userId: 9, userEmail: 'x@y.test', kind: 'PAPER', jobId: null, ledgerSum: -4, detail: 'Ledger sum is below zero' },
      { type: 'HOLD_MISSING', userId: 7, userEmail: 'kid@school.test', kind: 'PAPER', jobId: jobs[1]?.id ?? null, ledgerSum: null, detail: 'Marking job has no MARK: line in the ledger' },
      { type: 'FAILED_JOB_NOT_REFUNDED', userId: 12, userEmail: USERS[2][1], kind: 'PAPER', jobId: jobs[6]?.id ?? null, ledgerSum: null, detail: 'Job failed, still holds its credit, no REFUND: line' },
    ] : [];
    const uid = q.get('userId');
    const rows = uid ? all.filter((x) => x.userId === Number(uid)) : all;
    return send(res, 200, { generatedAt: iso(NOW), accountsChecked: 530, jobsChecked: 410, mismatchCount: rows.length, ok: rows.length === 0, truncated: false, mismatches: rows, note: 'Balances are derived from the ledger (sum of deltas), not stored; findings are ledger inconsistencies.' });
  }
  return send(res, 404);
});

server.listen(port, '127.0.0.1', () => console.log(`mock admin API on http://127.0.0.1:${port}`));
