#!/usr/bin/env node
/**
 * Tiny mock of the backend endpoints the v2 result / notebook / credits screens read, so they can be loaded in a
 * browser (and in the headless gate) without Spring, Postgres or Redis. Fixtures follow product/SPEC.md.
 *
 *   node scripts/mock-api.mjs --port 4441        then run the frontend with NEXT_PUBLIC_API_URL=http://localhost:4441
 *
 * Scenario by URL: /jobs/<id> where <id> is one of full | partial | review | empty | none | failed | running.
 * Scenario by token (localStorage "token"): mock-ok | mock-zero | mock-low (credits), mock-nonotes (empty notebook).
 * Read-only apart from POST/DELETE /api/mistakes, which answer as the real API does and change nothing.
 */
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const q = (questionId, label, awarded, max, schemeLines, reasons, feedback, flags = []) => ({ questionId, label, awarded, max, schemeLines, reasons, feedback, confidence: 0.9, flags });

const COACH = {
  summary: 'You set up the problems well. Most lost marks came from slips when simplifying, so slow down on the last line.',
  practiceTopics: [{ topic: 'Differentiation', subject: 'MATHS', reason: 'lost marks on the gradient step' }],
  diagrams: [{ questionId: 'q2', type: 'graph', spec: { points: [[0, 0], [1, 1], [2, 4], [3, 9]] } }],
};

export const RESULTS = {
  full: {
    schemeSource: 'UPLOADED',
    totalAwarded: 8,
    totalAvailable: 8,
    percent: 100,
    perQuestion: [
      q('q1', '1', 3, 3, ['M1 expands the bracket', 'M1 collects terms', 'A1 correct simplified form'], ['M1 earned: you expanded correctly', 'M1 earned: you collected terms', 'A1 earned: the form is correct'], 'Clean and complete.'),
      q('q2', '2(a)', 5, 5, ['M1 differentiates', 'A1 gradient 6x', 'M1 sets equal to zero', 'A1 x = 0', 'B1 states minimum'], [], 'Full marks. Well done.'),
    ],
    coach: { summary: 'Full marks on everything you submitted. Try a harder paper next.', practiceTopics: [], diagrams: [] },
  },
  partial: {
    schemeSource: 'AI',
    totalAwarded: 9,
    totalAvailable: 18,
    percent: 50,
    perQuestion: [
      q('q1', '1', 3, 3, ['M1 expands the bracket', 'M1 collects terms', 'A1 correct simplified form'], ['M1 earned: you expanded correctly', 'M1 earned: you collected terms', 'A1 earned: the form is correct'], 'Clean and complete.'),
      q('q2', '2(a)', 2, 5, ['M1 differentiates correctly', 'A1 gradient = 6x', 'M1 sets gradient to zero', 'A1 x = 3', 'B1 states the nature'], ['M1 earned: you differentiated $x^3$ correctly', 'A1 lost: arithmetic slip, 6x not 3x', 'M1 lost: you did not set the gradient to zero', 'A1 lost: x = 3 does not follow', 'B1 earned: you stated the nature'], 'You differentiated well but slipped on the arithmetic. Check each line before moving on.'),
      q('q3', '2(b)', 1, 4, ['M1 forms equation', 'M1 solves quadratic', 'A1 first root', 'A1 second root'], [], 'Good set up, then the working stops. Show the solving step.'),
      q('q4', '3', 0, 3, ['M1 states the formula'], [], 'You left this one out.', ['NOT_SUBMITTED']),
      q('q5', '4', 3, 7, ['B2 diagram shows both forces', 'M1 moments about A'], [], 'Moments taken about the wrong point. Pick the point where the unknown force acts. Then try again.', ['NEEDS_REVIEW']),
      q('q6', '5', 0, 4, ['M1 sets up', 'A1 value'], [], 'Not enough shown to award the marks.', ['ERROR_CARRIED_FORWARD']),
    ],
    coach: COACH,
  },
  review: {
    schemeSource: 'UPLOADED',
    totalAwarded: 4,
    totalAvailable: 6,
    percent: 67,
    perQuestion: [
      q('q1', '1', 3, 3, ['M1 method', 'A1 answer', 'A1 units'], [], 'Good.', ['FULL_MARKS_LOW_CONFIDENCE']),
      q('q2', '2', 1, 3, ['M1 method', 'M1 second step', 'A1 answer'], ['M1 earned: ok', 'M1 lost: step missing', 'A1 lost: no answer'], 'Part of your working was hard to read, so a person should check this mark.', ['UNCLEAR_READING', 'NEEDS_REVIEW']),
    ],
    coach: { summary: 'Two marks need a second look; the rest is solid.', practiceTopics: [], diagrams: [] },
  },
  empty: {
    schemeSource: 'AI',
    totalAwarded: 0,
    totalAvailable: 0,
    percent: 0,
    perQuestion: [q('q1', '1', 0, 3, ['M1 a'], [], '', ['NOT_SUBMITTED']), q('q2', '2', 0, 4, ['M1 b'], [], '', ['NOT_SUBMITTED'])],
    coach: { summary: '', practiceTopics: [], diagrams: [] },
  },
  none: {
    schemeSource: 'UPLOADED',
    totalAwarded: 0,
    totalAvailable: 5,
    percent: 0,
    perQuestion: [q('q1', '1', 0, 5, ['M1 a', 'M1 b', 'A1 c', 'A1 d', 'B1 e'], ['M1 lost: nothing relevant', 'M1 lost: nothing relevant', 'A1 lost: no answer', 'A1 lost: no answer', 'B1 lost: no statement'], 'Nothing here earned a mark yet. Start from the formula book.')],
    coach: { summary: 'Start with the basics of this topic.', practiceTopics: [{ topic: 'Algebra', reason: 'no marks on the first question' }], diagrams: [] },
  },
};

// 'big': a long paper (40 questions, most with lost marks, so many pen circles) for the performance gate
RESULTS.big = {
  schemeSource: 'UPLOADED',
  totalAwarded: 60,
  totalAvailable: 160,
  percent: 37.5,
  perQuestion: Array.from({ length: 40 }, (_, i) =>
    q(`q${i + 1}`, String(i + 1), i % 5 === 0 ? 4 : 1, 4, ['M1 sets up', 'M1 differentiates', 'A1 gradient', 'A1 solves'], ['M1 earned: set up well', 'M1 lost: wrong power', 'A1 lost: follows the slip', 'A1 lost: no answer'], `Check the working on line ${i + 1}. The sign changes in the second step.`, i % 7 === 0 ? ['LOW_CONFIDENCE'] : []),
  ),
  coach: COACH,
};

const QUESTIONS = [
  { id: 'q1', number: '1', partLabel: '', label: '1', text: 'Expand and simplify $(x+2)(x-3)$.', maxMarks: 3 },
  { id: 'q2', number: '2', partLabel: 'a', label: '2(a)', text: 'Find the stationary point of $y = x^3 - 9x$.', maxMarks: 5 },
  { id: 'q3', number: '2', partLabel: 'b', label: '2(b)', text: 'Hence solve $x^2 - 3 = 0$, giving surds.', maxMarks: 4 },
];
const ANSWERS = [
  { questionId: 'q1', mode: 'TYPED', text: 'x^2 - x - 6', version: 1 },
  { questionId: 'q2', mode: 'TYPED', text: 'dy/dx = 3x^2 - 9 so x = 3', version: 1 },
  { questionId: 'q3', mode: 'STYLUS', strokesJson: '[]', version: 1 },
];

export const MISTAKES = [
  { id: 'm1', jobId: 'partial', questionId: 'q2', label: '2(a)', questionText: 'Find the stationary point of $y = x^3 - 9x$ and state its nature, showing every line of your working.', awarded: 2, max: 5, topic: 'Differentiation', subject: 'MATHS', board: 'CAMBRIDGE', tag: 'CARELESS', note: 'Check the arithmetic on the last line.', createdAt: '2026-12-10T10:00:00' },
  { id: 'm2', jobId: 'partial', questionId: 'q3', label: '2(b)', questionText: 'Hence solve $x^2 - 3 = 0$, giving your answers as surds.', awarded: 1, max: 4, topic: 'Quadratics', subject: 'MATHS', board: 'CAMBRIDGE', tag: 'METHOD', note: null, createdAt: '2026-12-10T10:01:00' },
  { id: 'm3', jobId: 'partial', questionId: 'q5', label: '4', questionText: 'A uniform beam rests horizontally on two supports. Find the force at each support.', awarded: 3, max: 7, topic: 'Moments', subject: 'MATHS', board: 'EDEXCEL', tag: 'CONCEPT', note: null, createdAt: '2026-12-11T09:00:00' },
  { id: 'm4', jobId: 'review', questionId: 'q2', label: '2', questionText: 'Test the hypothesis at the 5% significance level, stating your conclusion in context.', awarded: 1, max: 3, topic: 'Hypothesis testing', subject: 'MATHS', board: 'EDEXCEL', tag: 'TIME', note: 'Ran out of time.', createdAt: '2026-12-12T09:00:00' },
  { id: 'm5', jobId: 'partial', questionId: 'q6', label: '5', questionText: 'Supercalifragilisticexpialidocious_unbroken_identifier_to_test_wrapping_in_a_narrow_card_0123456789 find the value.', awarded: 0, max: 4, topic: 'A topic with a rather long name to test the filter strip', subject: 'MATHS', board: 'CAMBRIDGE', tag: 'CARELESS', note: null, createdAt: '2026-12-12T10:00:00' },
];

const CREDITS = { 'mock-ok': { paperCredits: 3, videoCredits: 0 }, 'mock-low': { paperCredits: 1, videoCredits: 0 }, 'mock-zero': { paperCredits: 0, videoCredits: 0 } };

function jobFor(id) {
  const state = id === 'failed' ? 'FAILED' : id === 'running' ? 'RUNNING' : 'DONE';
  return { id, kind: 'MARKING', state, step: state === 'RUNNING' ? 'MARK' : 'COACH', stepIndex: state === 'RUNNING' ? 4 : 6, totalSteps: 6, error: id === 'failed' ? 'java.lang.IllegalStateException: secret internal detail' : null, paperId: `paper-${id}`, createdAt: '2026-12-13T09:00:00', updatedAt: '2026-12-13T09:05:00' };
}

export function handle(method, url, token) {
  const u = new URL(url, 'http://x');
  const p = u.pathname;
  let m;
  if (p === '/api/auth/me') return [200, { id: 1, role: 'STUDENT', email: 'student@example.test', name: 'Test Student', schoolId: null, referralCode: 'X' }];
  if (p === '/api/public/brand') return [200, { name: 'Ediwell', tagline: 'Get your exam papers marked, and learn from every mistake.', supportEmail: 'support@edifylabs.app', domain: 'edifylabs.app' }];
  if (p === '/api/carts/my-cart') return [200, { items: [] }];
  if (p === '/api/credits') return [200, CREDITS[token] ?? CREDITS['mock-ok']];
  if ((m = /^\/api\/jobs\/([^/]+)$/.exec(p))) return [200, jobFor(m[1])];
  if ((m = /^\/api\/jobs\/([^/]+)\/result$/.exec(p))) {
    const r = RESULTS[m[1]];
    return r ? [200, { jobId: m[1], paperId: `paper-${m[1]}`, ...r }] : [404, { message: 'not found' }];
  }
  if ((m = /^\/api\/my-papers\/paper-([^/]+)\/workspace$/.exec(p))) {
    const rich = m[1] === 'partial';
    return [200, { paper: { id: `paper-${m[1]}`, title: 'Mock paper', subject: 'MATHS', board: 'CAMBRIDGE', status: 'MARKED', createdAt: '2026-12-13', questionCount: 3, files: [] }, questions: rich ? QUESTIONS : [], answers: rich ? ANSWERS : [], fileUrls: {} }];
  }
  if (p === '/api/mistakes' && method === 'GET') return [200, token === 'mock-nonotes' ? [] : MISTAKES];
  if (p === '/api/mistakes' && method === 'POST') return [201, {}];
  if (p === '/api/mistakes/topics') return [200, []];
  if (/^\/api\/mistakes\/[^/]+$/.test(p) && method === 'DELETE') return [204, null];
  if (/^\/api\/payments\/orders\//.test(p)) return [200, { id: 'o1', status: 'PAID', kind: 'BUNDLE' }];
  return [404, { message: `no mock for ${method} ${p}` }];
}

export function startMockApi(port = 4441) {
  const server = createServer((req, res) => {
    const cors = { 'Access-Control-Allow-Origin': req.headers.origin || '*', 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS', Vary: 'Origin' };
    if (req.method === 'OPTIONS') {
      res.writeHead(204, cors);
      return res.end();
    }
    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    const [status, body] = handle(req.method, req.url, token);
    res.writeHead(status, { ...cors, 'Content-Type': 'application/json' });
    res.end(body === null ? undefined : JSON.stringify(body));
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const i = process.argv.indexOf('--port');
  const port = i > 0 ? Number(process.argv[i + 1]) : 4441;
  await startMockApi(port);
  console.log(`mock api on http://127.0.0.1:${port}`);
}
