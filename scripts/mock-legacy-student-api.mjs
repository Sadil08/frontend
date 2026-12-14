#!/usr/bin/env node
/**
 * Tiny mock of the backend for scripts/check-ui-legacy-student.mjs (bundles, old paper bundles, cart, dashboard,
 * classes, feedback). Fixtures only; nothing here is a claim about real marking.
 *
 *   node scripts/mock-legacy-student-api.mjs --port 8131
 *
 * Sign in by putting any string in localStorage "token". GET /__mock/reset?role=SCHOOL_STUDENT picks the role
 * that /api/auth/me returns (default STUDENT). GET /__mock/unmocked lists requests that had no fixture.
 */
import { createServer } from 'node:http';

const args = process.argv.slice(2);
const i = args.indexOf('--port');
const port = Number(i >= 0 ? args[i + 1] : 8131);

const state = { role: 'STUDENT', unmocked: [], draft: [1, 2] };
const iso = (hoursAgo) => new Date(Date.now() - hoursAgo * 3600_000).toISOString();
const page = (content) => ({ content, totalElements: content.length, totalPages: 1, number: 0, size: 12, first: true, last: true, numberOfElements: content.length, empty: content.length === 0 });

const PAPERS = [
  { id: 1, name: 'Pure Mathematics 1, June 2023', description: 'Algebra, coordinate geometry and differentiation.', bundleIds: [1], type: 'MIXED', maxFreeAttempts: 3, totalMarks: 75, pastPaper: true, examTypes: ['Edexcel IAL'] },
  { id: 2, name: 'Mechanics 1: forces and motion on inclined planes, a longer title to wrap', description: 'Kinematics and forces.', bundleIds: [1], type: 'ESSAY', maxFreeAttempts: 2, totalMarks: 50, pastPaper: false },
  { id: 3, name: 'Statistics multiple choice drill', description: 'Twenty quick questions.', bundleIds: [1], type: 'MCQ', maxFreeAttempts: 5, totalMarks: 20, pastPaper: false },
];
const BUNDLES = [
  { id: 1, name: 'Edexcel IAL Pure Maths past papers', description: 'Every recent sitting with marking.', price: 12.5, type: 'MIXED', examType: 'Edexcel IAL', isPastPaper: true },
  { id: 2, name: 'Mechanics essay practice', description: 'Longer written questions.', price: 8, type: 'ESSAY', examType: 'Cambridge', isPastPaper: false },
  { id: 4, name: 'Statistics multiple choice', description: 'Short drills.', price: 5, type: 'MCQ', examType: 'Edexcel IAL', isPastPaper: false },
];
const custom = () => ({ id: 9, creatorId: 1, creatorName: 'Nimali', name: 'My revision pack', description: 'Before the mock exam', status: 'CREATED', paperIds: state.draft, papers: PAPERS.filter((p) => state.draft.includes(p.id)), totalPrice: state.draft.length * 2, createdAt: iso(48) });

const ANSWERS = [
  { id: 1, attemptId: 7, questionId: 1, questionText: 'Differentiate y = 2x^3 - 9x^2 + 12x.', answerText: '6x^2 - 18x + 12', marksAwarded: 4, marksAvailable: 4, aiFeedback: 'Correct. Each term is differentiated properly.', correctAnswerText: '6x^2 - 18x + 12', submittedAt: iso(5) },
  { id: 2, attemptId: 7, questionId: 2, questionText: 'Which is a root of x^2 - 4 = 0?', selectedOptionId: 21, selectedOptionText: '4', marksAwarded: 0, marksAvailable: 1, aiFeedback: 'The roots are 2 and -2.', correctOptionId: 22, correctOptionText: '2', submittedAt: iso(5) },
];
const attempt = () => ({ id: 7, studentId: 1, paperId: 1, originBundleId: 1, attemptNumber: 1, status: 'COMPLETED', startedAt: iso(6), completedAt: iso(5), timeTakenMinutes: 42, totalMarks: 58, paperTotalMarks: 75, overallFeedback: 'Strong differentiation. Revisit quadratic roots.', answers: ANSWERS, analysisCompleted: true, submissionCount: 1 });
const history = [{ id: 7, attemptNumber: 1, status: 'COMPLETED', startedAt: iso(6), completedAt: iso(5), timeTakenMinutes: 42, totalMarks: 58, paperTotalMarks: 75, overallFeedbackSummary: 'Strong differentiation. Revisit quadratic roots.', analysisCompleted: true, submissionCount: 1 }];
const leaderboard = [
  { userId: 2, studentName: 'Kasun Perera', marks: 71, paperTotalMarks: 75, percentage: 94.7, timeTaken: 38 },
  { userId: 1, studentName: 'Nimali', marks: 58, paperTotalMarks: 75, percentage: 77.3, timeTaken: 42 },
  { userId: 3, studentName: 'Anonymous', marks: 50, paperTotalMarks: 75, percentage: 66.7, timeTaken: 55 },
];
const attemptPaper = {
  id: 1, attemptId: 7, bundleIds: [1], originBundleId: 1, name: PAPERS[0].name, description: PAPERS[0].description, type: 'MIXED', maxFreeAttempts: 3, totalMarks: 75,
  attemptsMade: 1, maxAttempts: 3, remainingAttempts: 2, canAttempt: true,
  questions: [
    { id: 1, paperId: 1, text: 'Differentiate y = 2x^3 - 9x^2 + 12x with respect to x.', type: 'ESSAY', marks: 4, options: [], allowImageAnswer: true, answerTypeHint: 'short' },
    { id: 2, paperId: 1, text: 'Which is a root of x^2 - 4 = 0?', type: 'MCQ', marks: 1, options: [{ id: 21, text: '4' }, { id: 22, text: '2' }, { id: 23, text: '8' }] },
  ],
};

const schoolPaper = { id: 1, schoolId: 1, classId: 1, name: 'Unit 3 test', description: 'Forty minutes.', type: 'MIXED', status: 'ASSIGNED', timeLimitMinutes: 40, examWindowStart: iso(24), examWindowEnd: null, resultsReleased: false };

const ROUTES = [
  ['GET', /^\/api\/public\/brand$/, () => ({})],
  ['GET', /^\/api\/auth\/me$/, () => ({ id: 1, role: state.role, email: 'nimali@example.test', name: 'Nimali', schoolId: state.role === 'SCHOOL_STUDENT' ? 1 : null, referralCode: 'NIM123' })],
  ['GET', /^\/api\/credits$/, () => ({ paperCredits: 3, freeCredits: 1, purchasedCredits: 2, ledger: [] })],
  ['GET', /^\/api\/carts\/my-cart$/, () => ({ id: 1, userId: 1, bundles: [BUNDLES[1], BUNDLES[2]] })],
  ['GET', /^\/api\/paper-bundles$/, () => page(BUNDLES)],
  ['GET', /^\/api\/paper-bundles\/\d+$/, () => ({ ...BUNDLES[0], examTypeId: 1, examTypeName: 'Edexcel IAL', papers: PAPERS })],
  ['GET', /^\/api\/subjects$/, () => [{ id: 1, name: 'Mathematics', description: '' }, { id: 2, name: 'Physics', description: '' }]],
  ['GET', /^\/api\/lessons$/, () => [{ id: 1, name: 'Differentiation', description: '', subjectId: 1 }]],
  ['GET', /^\/api\/exam-types$/, () => [{ id: 1, name: 'Edexcel IAL', description: '' }, { id: 2, name: 'Cambridge', description: '' }]],
  ['GET', /^\/api\/student-bundle-accesses\/my-bundles$/, () => [{ accessId: 1, bundleId: 1, bundleName: BUNDLES[0].name, bundleDescription: BUNDLES[0].description, price: 12.5, type: 'MIXED', examTypeId: 1, examTypeName: 'Edexcel IAL', isPastPaper: true, subjectName: 'Mathematics', purchasedAt: iso(200), paperCount: 3 }]],
  ['GET', /^\/api\/custom-bundles\/public$/, () => [{ ...custom(), id: 10, status: 'APPROVED', paperIds: [1, 3], papers: [PAPERS[0], PAPERS[2]] }]],
  ['GET', /^\/api\/custom-bundles\/my-bundles$/, () => [{ ...custom(), status: 'PURCHASED', purchasedAt: iso(30) }]],
  ['GET', /^\/api\/custom-bundles\/my-draft$/, () => custom()],
  ['GET', /^\/api\/custom-bundles\/price-per-paper$/, () => ({ pricePerPaper: 2 })],
  ['GET', /^\/api\/custom-bundles\/\d+$/, () => ({ ...custom(), status: 'PURCHASED' })],
  ['GET', /^\/api\/papers\/search$/, () => page(PAPERS)],
  ['GET', /^\/api\/papers\/attempt-info$/, () => ({ 1: { attemptsMade: 1, maxAttempts: 3, remainingAttempts: 2, canAttempt: true }, 2: { attemptsMade: 0, maxAttempts: 2, remainingAttempts: 2, canAttempt: true, inProgressAttemptId: 12 }, 3: { attemptsMade: 5, maxAttempts: 5, remainingAttempts: 0, canAttempt: false } })],
  ['GET', /^\/api\/papers\/attempts\/\d+$/, () => attempt()],
  ['GET', /^\/api\/papers\/\d+\/attempt$/, () => attemptPaper],
  ['GET', /^\/api\/papers\/\d+$/, () => PAPERS[0]],
  ['GET', /^\/api\/student-paper-attempts\/paper\/1\/history$/, () => history],
  ['GET', /^\/api\/student-paper-attempts\/paper\/\d+\/history$/, () => []],
  ['GET', /^\/api\/student-answers\/attempts\/\d+\/draft-answers$/, () => []],
  ['POST', /^\/api\/student-answers\/attempts\/\d+\/save-draft$/, () => ({ success: true, saved: 1, message: 'ok' })],
  ['GET', /^\/api\/leaderboard\/paper\/\d+$/, () => leaderboard],
  ['GET', /^\/api\/progress$/, () => [{ id: 1, userId: 1, bundleId: 1, paperId: 1, status: 'COMPLETED', completionPercentage: 100, timeSpentMinutes: 42, updatedAt: iso(5) }, { id: 2, userId: 1, bundleId: 1, paperId: 2, status: 'IN_PROGRESS', completionPercentage: 40, timeSpentMinutes: 12, updatedAt: iso(2) }]],
  ['GET', /^\/api\/reviews\/my$/, () => [{ id: 1, userId: 1, userName: 'Nimali', userEmail: 'nimali@example.test', rating: 4, reviewText: 'The feedback on my working helped me.', status: 'PENDING', createdAt: iso(100) }]],
  ['GET', /^\/api\/reviews\/public$/, () => []],
  ['GET', /^\/api\/improvements\/my$/, () => [{ id: 1, userId: 1, userName: 'Nimali', userEmail: 'nimali@example.test', improvementText: 'A dark mode for the exam screen', status: 'UNDER_REVIEW', adminNotes: 'Looking at it.', createdAt: iso(200), updatedAt: iso(10) }]],
  ['GET', /^\/api\/enrolments\/mine$/, () => [{ id: 1, classId: 1, studentId: 1, className: '12 Maths A', status: 'ACTIVE' }, { id: 2, classId: 2, studentId: 1, className: '12 Physics', status: 'PENDING' }]],
  ['GET', /^\/api\/student\/classes$/, () => [{ id: 1, schoolId: 1, teacherId: 5, teacherIds: [5], name: '12 Maths A', subject: 'Mathematics', yearGroup: '12', classCode: 'MATHS12' }]],
  ['GET', /^\/api\/student\/papers$/, () => [schoolPaper, { ...schoolPaper, id: 2, name: 'Unit 2 test', resultsReleased: true }]],
  ['GET', /^\/api\/student\/papers\/\d+$/, () => schoolPaper],
  ['GET', /^\/api\/student\/papers\/\d+\/questions$/, () => [
    { id: 1, text: 'State Newton’s second law.', type: 'ESSAY', marks: 3 },
    { id: 2, text: 'Which unit measures force?', type: 'MCQ', marks: 1, options: [{ id: 31, keyLabel: 'A', text: 'Joule' }, { id: 32, keyLabel: 'B', text: 'Newton' }] },
  ]],
  ['POST', /^\/api\/student\/attempts\/start$/, () => ({ id: 3, studentId: 1, schoolPaperId: 1, status: 'IN_PROGRESS', startedAt: new Date().toISOString() })],
  ['GET', /^\/api\/payments\/orders\/.+$/, () => ({ orderId: 'o1', status: 'PAID', kind: 'CART', amount: 13, currency: 'USD' })],
];

createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS', 'Content-Type': 'application/json' };
  const send = (code, body) => {
    res.writeHead(code, headers);
    res.end(body === undefined ? '' : JSON.stringify(body));
  };
  if (req.method === 'OPTIONS') return send(204);
  if (url.pathname === '/__mock/reset') {
    state.role = url.searchParams.get('role') || 'STUDENT';
    state.unmocked = [];
    state.draft = [1, 2];
    return send(200, { ok: true });
  }
  if (url.pathname === '/__mock/unmocked') return send(200, state.unmocked);
  if (url.pathname === '/api/auth/me' && !req.headers.authorization) return send(401, {});
  const route = ROUTES.find(([m, re]) => m === req.method && re.test(url.pathname));
  if (!route) {
    state.unmocked.push(`${req.method} ${url.pathname}`);
    return send(404, {});
  }
  send(200, route[2]());
}).listen(port, () => console.log(`legacy student mock API on ${port}`));
