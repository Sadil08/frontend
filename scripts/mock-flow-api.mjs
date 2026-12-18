#!/usr/bin/env node
/**
 * Tiny mock of the backend for the headless UI gates (scripts/check-ui-flow.mjs) and for looking at screens without
 * the real stack. Stateful enough to walk the flow: upload -> create paper -> read questions -> mark -> progress ->
 * review -> done. Fixtures only; nothing here is a claim about real marking.
 *
 *   node scripts/mock-api.mjs --port 8099
 *   NEXT_PUBLIC_API_URL=http://localhost:8099 next dev -p 3100
 *
 * Sign in by putting any string in localStorage "token". Add ?credits=0 to GET /api/credits calls by setting
 * localStorage "mockCredits" is not possible from here, so POST /__mock/credits {"paperCredits":0} instead.
 */
import { createServer } from 'node:http';

const args = process.argv.slice(2);
const port = Number(args[args.indexOf('--port') + 1] || 8099);

const state = {
  credits: 3,
  readPolls: 0,
  runPolls: 0,
  papers: {},
  nextFile: 1,
};
const iso = (d) => new Date(Date.now() - d * 3600_000).toISOString();
const paper = (id, title, status, extra = {}) => ({
  id,
  title,
  subject: 'MATHS',
  board: 'EDEXCEL',
  status,
  createdAt: iso(extra.age ?? 30),
  questionCount: extra.q ?? 5,
  latestJobId: extra.job ?? null,
  latestJobState: extra.state ?? null,
  files: [{ fileId: 'f-qp', role: 'QUESTION_PAPER', filename: 'paper-1.pdf', contentType: 'application/pdf', bytes: 410000 }],
});
function reset() {
  state.credits = 3;
  state.readPolls = 0;
  state.runPolls = 0;
  state.papers = Object.fromEntries(
    [
      paper('p-draft', 'Pure Maths 1, June 2023', 'DRAFT', { q: 0 }),
      paper('p-reading', 'Mechanics 1, Jan 2024', 'READING', { q: 0, job: 'j-read', state: 'RUNNING', age: 2 }),
      paper('p-ready', 'Statistics 1, Oct 2023', 'READY', { age: 6 }),
      paper('p-run', 'Pure Maths 2, May 2022', 'MARKING', { job: 'j-run', state: 'RUNNING', age: 1 }),
      paper('p-review', 'Pure Maths 3, Nov 2022', 'MARKING', { job: 'j-review', state: 'AWAITING_REVIEW', age: 3 }),
      paper('p-done', 'Decision Maths, June 2021', 'MARKED', { job: 'j-done', state: 'DONE', age: 90 }),
      paper('p-fail', 'Pure Maths 4, Mar 2023', 'MARKING', { job: 'j-fail', state: 'FAILED', age: 50 }),
    ].map((p) => [p.id, p]),
  );
}
reset();

const QUESTIONS = [
  { id: 'q1', number: '1', partLabel: '', label: '1', text: 'Differentiate y = 2x^3 - 9x^2 + 12x.', maxMarks: 4 },
  { id: 'q2', number: '2', partLabel: 'a', label: '2(a)', text: 'Solve 3x + 2 = 11.', maxMarks: 2 },
  { id: 'q3', number: '2', partLabel: 'b', label: '2(b)', text: 'Hence find x^2.', maxMarks: 2 },
];

const STEPS = ['READ_ANSWERS', 'REVIEW', 'SCHEME', 'MARK', 'CHECK', 'COACH'];
function job(id) {
  const base = { id, kind: 'MARKING', totalSteps: 6, createdAt: iso(1), updatedAt: iso(0), paperId: 'p-run' };
  if (id === 'j-read') {
    state.readPolls++;
    const done = state.readPolls > 3;
    if (done && state.papers['p-reading']) Object.assign(state.papers['p-reading'], { status: 'READY', questionCount: 3 });
    return { ...base, kind: 'PAPER_READ', paperId: 'p-reading', state: done ? 'DONE' : 'RUNNING', step: 'READ', stepIndex: 1 };
  }
  if (id === 'j-read-new') {
    state.readPolls++;
    const done = state.readPolls > 3;
    if (done) Object.assign(state.papers['p-new'], { status: 'READY', questionCount: 3 });
    return { ...base, kind: 'PAPER_READ', paperId: 'p-new', state: done ? 'DONE' : 'RUNNING', step: 'READ', stepIndex: 1 };
  }
  if (id === 'j-review') return { ...base, paperId: 'p-review', state: 'AWAITING_REVIEW', step: 'REVIEW', stepIndex: 2 };
  if (id === 'j-fail') return { ...base, paperId: 'p-fail', state: 'FAILED', step: 'MARK', stepIndex: 4, error: 'step failed' };
  if (id === 'j-done') return { ...base, paperId: 'p-done', state: 'DONE', step: 'COACH', stepIndex: 6 };
  // j-run and the job created by POST /mark: moves one step every 3 polls so a screenshot can catch any step
  const n = id === 'j-run' || id === 'j-new' ? Math.min(5, Math.floor(state.runPolls++ / 3)) : 0;
  return { ...base, paperId: id === 'j-new' ? 'p-ready' : 'p-run', state: 'RUNNING', step: STEPS[n === 1 ? 2 : n], stepIndex: n === 1 ? 3 : n + 1 };
}

const svg = (label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="220" viewBox="0 0 640 220"><rect width="640" height="220" fill="#fffef9"/><g fill="none" stroke="#1f3a8a" stroke-width="3" stroke-linecap="round"><path d="M20 70 q40 -30 70 0 t70 0 t70 0"/><path d="M20 140 l60 -40 l60 40 l60 -40"/><path d="M260 150 q30 -60 80 -10 t90 0"/></g><text x="20" y="205" font-family="sans-serif" font-size="16" fill="#47453b">${label}</text></svg>`;

const REVIEW = {
  items: [
    { questionId: 'q1', label: '1', imageUrls: ['/api/uploads/img/a1', '/api/uploads/img/a2'], transcript: 'dy/dx = 6x^2 - 18x + 12, then 6x^2 - 18x + 12 = 0', confidence: 0.9, doubts: [] },
    {
      questionId: 'q2',
      label: '2(a)',
      imageUrls: ['/api/uploads/img/b1'],
      transcript: 'x = 3 ? 5 and then 3x = 9',
      confidence: 0.5,
      doubts: [{ id: 'd1', text: '?', prompt: 'Is this a plus sign, or a minus sign?', options: ['+', '-'] }],
    },
    { questionId: 'q3', label: '2(b)', imageUrl: null, imageUrls: null, transcript: 'x^2 = 9', confidence: 0.99, doubts: [] },
    {
      questionId: 'q4',
      label: '3',
      imageUrls: ['/api/uploads/img/c1'],
      transcript: 'y = 18x or 13x',
      confidence: 0.4,
      doubts: [
        { id: 'd2', text: '18x', prompt: 'Is this 18x or 13x?', options: ['18x', '13x'] },
        { id: 'd3', text: 'or', prompt: 'Is this the word "or"?', options: ['or', 'on'] },
      ],
    },
  ],
};

const RESULT = {
  jobId: 'j-done',
  paperId: 'p-done',
  schemeSource: 'AI',
  totalAwarded: 7,
  totalAvailable: 8,
  percent: 87.5,
  perQuestion: [{ questionId: 'q1', label: '1', awarded: 3, max: 4, reasons: ['Correct method'], schemeLines: ['M1 differentiate'], flags: [] }],
  coach: { summary: 'Check your factorising.', practiceTopics: [], diagrams: [] },
};

function send(res, code, body, headers = {}) {
  res.writeHead(code, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    ...(typeof body === 'string' ? { 'Content-Type': 'image/svg+xml' } : { 'Content-Type': 'application/json' }),
    ...headers,
  });
  res.end(body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body));
}
const readBody = (req) =>
  new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}'));
      } catch {
        resolve({});
      }
    });
  });

const log = [];
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  const m = req.method;
  log.push(`${m} ${p}`);
  if (m === 'OPTIONS') return send(res, 204);
  if (p === '/__mock/reset') return reset(), send(res, 200, { ok: true });
  if (p === '/__mock/log') return send(res, 200, log);
  if (p === '/__mock/credits') {
    state.credits = (await readBody(req)).paperCredits ?? 0;
    return send(res, 200, { ok: true });
  }
  if (p === '/api/auth/me') return send(res, 200, { id: 1, name: 'Test Student', email: 'kid@example.test', role: 'STUDENT', schoolId: null });
  if (p === '/api/auth/google/config') return send(res, 200, { enabled: false, clientId: '' });
  if (p === '/api/auth/login') return send(res, 200, { token: 'mock-token', type: 'Bearer' });
  if (p === '/api/auth/register') return send(res, 201, { id: 2 });
  if (p === '/api/public/brand') return send(res, 200, {});
  if (p === '/api/credits') return send(res, 200, { paperCredits: state.credits, videoCredits: 0 });
  if (p === '/api/uploads' && m === 'POST') {
    const id = `f-${state.nextFile++}`;
    return send(res, 200, { fileId: id, uploadUrl: `/api/uploads/${id}/content`, method: 'PUT', headers: {}, expiresInSeconds: 600 });
  }
  let r;
  if ((r = p.match(/^\/api\/uploads\/([^/]+)\/content$/))) return send(res, 204);
  if ((r = p.match(/^\/api\/uploads\/([^/]+)\/complete$/))) return send(res, 200, { fileId: r[1], kind: 'QUESTION_PAPER', contentType: 'image/jpeg', bytes: 1000, status: 'READY' });
  if ((r = p.match(/^\/api\/uploads\/img\/(.+)$/))) return send(res, 200, svg(`handwriting crop ${r[1]}`));
  if (p === '/api/my-papers' && m === 'GET') return send(res, 200, Object.values(state.papers).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  if (p === '/api/my-papers' && m === 'POST') {
    const b = await readBody(req);
    state.papers['p-new'] = paper('p-new', b.title || 'New paper', 'DRAFT', { q: 0, age: 0 });
    state.papers['p-new'].board = b.board || 'EDEXCEL';
    return send(res, 201, { id: 'p-new', status: 'DRAFT' });
  }
  if ((r = p.match(/^\/api\/my-papers\/([^/]+)$/))) {
    if (m === 'DELETE') return delete state.papers[r[1]], send(res, 204);
    return state.papers[r[1]] ? send(res, 200, state.papers[r[1]]) : send(res, 404, { error: 'not found' });
  }
  if ((r = p.match(/^\/api\/my-papers\/([^/]+)\/read-questions$/))) {
    state.readPolls = 0;
    Object.assign(state.papers[r[1]], { status: 'READING', latestJobId: 'j-read-new', latestJobState: 'RUNNING' });
    return send(res, 202, { jobId: 'j-read-new' });
  }
  if ((r = p.match(/^\/api\/my-papers\/([^/]+)\/questions$/))) return send(res, 200, QUESTIONS);
  if ((r = p.match(/^\/api\/my-papers\/([^/]+)\/mark$/))) {
    if (state.credits <= 0) return send(res, 402, { error: 'no credit' });
    state.credits -= 1;
    state.runPolls = 0;
    Object.assign(state.papers[r[1]], { status: 'MARKING', latestJobId: 'j-new', latestJobState: 'RUNNING' });
    return send(res, 202, { jobId: 'j-new' });
  }
  if ((r = p.match(/^\/api\/jobs\/([^/]+)$/))) return send(res, 200, job(r[1]));
  if ((r = p.match(/^\/api\/jobs\/([^/]+)\/review$/))) {
    if (m === 'PUT') {
      Object.assign(state.papers['p-review'], { latestJobId: 'j-run', latestJobState: 'RUNNING' });
      state.runPolls = 0;
      return send(res, 202, {});
    }
    return send(res, 200, REVIEW);
  }
  if ((r = p.match(/^\/api\/jobs\/([^/]+)\/result$/))) return send(res, 200, RESULT);
  send(res, 404, { error: 'not found' });
}).listen(port, () => console.log(`mock api on ${port}`));
