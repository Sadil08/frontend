#!/usr/bin/env node
/**
 * Mock API for the staff gate (check-legacystaff.mjs): the admin, school-admin and teacher pages that are built on the
 * existing endpoints (papers, bundles, subjects, lessons, exam types, analytics, users, classes, invites, school papers).
 * It is a separate file from mock-admin-api.mjs (which owns the ops endpoints) so the two never collide.
 *
 *   node scripts/mock-legacystaff-api.mjs [--port 8091]
 *   token "admin" = ADMIN, "school" = SCHOOL_ADMIN, "teacher" = TEACHER, "student" = STUDENT, no token = 401.
 *   Endpoints this file does not know answer 200 with an empty list (never a 404), so a page never shows a raw error.
 *   POST /__mock/empty  -> every list empty (empty states);  POST /__mock/reset -> seeded data again
 */
import { createServer } from 'node:http';

const args = process.argv.slice(2);
const port = Number(args[args.indexOf('--port') + 1]) || 8091;
const iso = (d) => d.toISOString().slice(0, 19);
const NOW = new Date();
const ago = (days) => iso(new Date(NOW.getTime() - days * 86400000));
const LONG = 'Amara-Chukwuemeka Wijesundara-Fernando';

let empty = false;
const page = (arr, q) => {
  const size = Number(q.get('size')) || 20;
  const n = Number(q.get('page')) || 0;
  const list = empty ? [] : arr;
  return { content: list.slice(n * size, n * size + size), totalElements: list.length, totalPages: Math.max(1, Math.ceil(list.length / size)), number: n, size, first: n === 0, last: (n + 1) * size >= list.length };
};
const arr = (a) => (empty ? [] : a);

const ROLES = { admin: 'ADMIN', school: 'SCHOOL_ADMIN', teacher: 'TEACHER', student: 'STUDENT' };
const subjects = [{ id: 1, name: 'Mathematics', description: 'Pure and applied mathematics' }, { id: 2, name: 'Physics', description: 'Mechanics, waves and fields, long description to test wrapping on narrow phones' }];
const lessons = [{ id: 1, name: 'Quadratics', description: 'Factorising and the formula', subjectId: 1 }, { id: 2, name: 'Kinematics', description: 'Motion in a line', subjectId: 2 }];
const examTypes = [{ id: 1, name: 'Cambridge IGCSE', description: 'International GCSE' }, { id: 2, name: 'Edexcel A level', description: 'Pearson Edexcel' }];
const papers = Array.from({ length: 23 }, (_, i) => ({
  id: 100 + i, name: i === 2 ? 'Cambridge IGCSE Mathematics Paper 4 Extended Higher Tier November 2023 Variant 2' : `Past paper ${i + 1}`, description: 'Marked against the official scheme', type: ['MCQ', 'ESSAY', 'MIXED'][i % 3], bundleIds: [1], subjectId: 1 + (i % 2), subjectName: ['Mathematics', 'Physics'][i % 2], maxFreeAttempts: 3, totalMarks: 60, createdAt: ago(i), updatedAt: ago(i), createdBy: 1, totalAttempts: 10 + i, averageScore: 52 + i, questions: [{ id: 900 + i, paperId: 100 + i, text: 'Solve x^2 - 5x + 6 = 0', type: i % 2 ? 'ESSAY' : 'MCQ', correctAnswerText: 'x = 2 or 3', marks: 4, options: [] }],
}));
const bundles = Array.from({ length: 7 }, (_, i) => ({ id: 1 + i, name: `Bundle ${i + 1}: IGCSE Mathematics`, description: 'Ten papers with schemes', price: 1500 + i * 250, type: ['MCQ', 'ESSAY', 'MIXED'][i % 3], examTypeId: 1, examTypeName: 'Cambridge IGCSE', subjectId: 1, lessonId: null, isPastPaper: i % 2 === 0, createdAt: ago(i), updatedAt: ago(i), createdBy: 1, stats: { bundleId: 1 + i, bundleName: `Bundle ${i + 1}`, totalPapers: 10, totalQuestions: 120, totalStudentsWithAccess: 40 + i, totalAttempts: 200 + i } }));
const users = [[7, 'kid', 'kid@school.test'], [9, 'x', 'x@y.test'], [12, LONG, 'amara.long.email.address@greenwood-college.example.org'], [15, 'sam', 'sam@home.test']].map(([id, username, email], i) => ({ id, username, email, role: i === 3 ? 'ADMIN' : 'STUDENT', createdAt: ago(40 + i), totalBundlesPurchased: i, totalAttempts: 3 * i }));
const classes = [
  { id: 1, schoolId: 1, teacherId: 5, teacherIds: [5], name: '10A Mathematics', subject: 'Mathematics', yearGroup: 'Year 10', classCode: 'MA10A1' },
  { id: 2, schoolId: 1, teacherId: 5, teacherIds: [5, 6], name: '11B Physics (extended group with a very long class name that must wrap)', subject: 'Physics', yearGroup: 'Year 11', classCode: 'PH11B2' },
  { id: 3, schoolId: 1, teacherId: 6, teacherIds: [6], name: '9C Science', classCode: 'SC9C3' },
];
const teachers = [{ id: 5, name: 'Ms Perera', email: 'perera@greenwood.example.org', role: 'TEACHER' }, { id: 6, name: LONG, email: 'long.teacher.address@greenwood-college.example.org', role: 'TEACHER' }];
const invites = [{ id: 1, email: 'new.teacher@greenwood.example.org', role: 'TEACHER', status: 'PENDING', token: 'tok1', expiresAt: ago(-5) }, { id: 2, email: 'old@greenwood.example.org', role: 'TEACHER', status: 'ACCEPTED', token: 'tok2', expiresAt: ago(-1) }];
const enrolments = (classId) => [
  { id: 1, classId, studentId: 7, studentName: 'Kid One', studentEmail: 'kid@school.test', className: 'Class', status: 'PENDING' },
  { id: 2, classId, studentId: 9, studentName: LONG, studentEmail: 'x@y.test', className: 'Class', status: 'ACCEPTED' },
];
const schoolPapers = [
  { id: 1, schoolId: 1, classId: 1, name: 'Term 1 test: quadratics', description: 'Calculator allowed', type: 'MIXED', status: 'DRAFT', timeLimitMinutes: 45, examWindowStart: null, examWindowEnd: null, resultsReleased: false },
  { id: 2, schoolId: 1, classId: 2, name: 'Mechanics mock', type: 'ESSAY', status: 'ASSIGNED', timeLimitMinutes: 60, examWindowStart: ago(1), examWindowEnd: ago(-1), resultsReleased: true },
  { id: 3, schoolId: 1, classId: null, name: 'Approved bank paper with a long name that wraps on phones', type: 'MCQ', status: 'APPROVED', resultsReleased: false },
];
const days = (n, f) => Array.from({ length: n }, (_, i) => f(ago(n - i).slice(0, 10), i));

const send = (res, code, data) => {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' });
  res.end(data === undefined ? '' : JSON.stringify(data));
};
const body = (req) => new Promise((r) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => { try { r(JSON.parse(b || '{}')); } catch { r({}); } }); });

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  const p = url.pathname;
  const q = url.searchParams;
  if (req.method === 'OPTIONS') return send(res, 204);
  if (p === '/__mock/empty') { empty = true; return send(res, 200, {}); }
  if (p === '/__mock/reset') { empty = false; return send(res, 200, {}); }
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (p === '/api/auth/me') {
    if (!token) return send(res, 401);
    return send(res, 200, { id: token === 'teacher' ? 5 : 1, name: token === 'admin' ? 'Admin' : 'Staff user', email: `${token}@dev.test`, role: ROLES[token] ?? 'STUDENT', schoolId: 1 });
  }
  if (!token) return send(res, 401);
  const m = (re) => re.exec(p);
  const get = req.method === 'GET';

  if (p === '/api/custom-bundles/price-per-paper') return send(res, 200, { pricePerPaper: 2 });
  if (p.startsWith('/api/admin/')) {
    if (token !== 'admin') return send(res, 403);
    if (get && p === '/api/admin/bundles/stats') return send(res, 200, { totalBundles: 7, totalPapers: 23, totalQuestions: 310, totalUsers: 412, totalAttempts: 2210, totalRevenue: 184500 });
    if (get && p === '/api/admin/bundles') return send(res, 200, page(bundles, q));
    if (get && (m(/^\/api\/admin\/bundles\/(\d+)$/))) return send(res, 200, bundles.find((b) => b.id === Number(m(/(\d+)$/)[1])).stats);
    if (get && p === '/api/admin/papers') return send(res, 200, page(papers, q));
    if (get && m(/^\/api\/admin\/papers\/(\d+)$/)) return send(res, 200, papers.find((x) => x.id === Number(m(/(\d+)$/)[1])) ?? papers[0]);
    if (get && /^\/api\/admin\/custom-bundles\/(pending|approved)$/.test(p)) return send(res, 200, page(bundles.slice(0, 3).map((b) => ({ ...b, creatorId: 7, creatorName: 'Kid', status: 'PURCHASED', paperIds: [1, 2, 3], papers: [], totalPrice: 20, createdAt: ago(2) })), q));
    if (get && p === '/api/admin/users') return send(res, 200, page(users, q));
    if (get && m(/^\/api\/admin\/users\/(\d+)$/)) return send(res, 200, users[0]);
    if (get && /\/users\/\d+\/(bundles|attempts)$/.test(p)) return send(res, 200, []);
    if (get && p === '/api/admin/analytics/overview') return send(res, 200, { totalUsers: 412, activeUsersToday: 31, activeUsersThisMonth: 190, totalRevenue: 184500, revenueToday: 3500, revenueThisMonth: 42000, totalExtractions: 880, extractionsToday: 12, totalBundlesSold: 96, totalCountries: 7 });
    if (get && p === '/api/admin/analytics/geographical') return send(res, 200, arr([{ country: 'Sri Lanka', userCount: 300, activeUsers: 120, revenue: 120000, totalExtractions: 500 }, { country: 'United Kingdom', userCount: 60, activeUsers: 30, revenue: 40000, totalExtractions: 200 }]));
    if (get && p === '/api/admin/analytics/revenue/daily') return send(res, 200, arr(days(14, (d, i) => ({ date: d, revenue: 1000 + i * 150, transactions: 2 + (i % 5), uniqueUsers: 2 + (i % 4) }))));
    if (get && p === '/api/admin/analytics/extractions') return send(res, 200, { totalExtractions: 880, uniqueUsersWithExtractions: 150, extractionsToday: 12, extractionsByUser: {}, usersHitLimit: 4 });
    if (get && p === '/api/admin/analytics/bundles') return send(res, 200, arr(bundles.slice(0, 4).map((b) => ({ bundleId: b.id, bundleName: b.name, totalPurchases: 20, totalRevenue: 30000, averageCompletionRate: 62, averageScore: 58 }))));
    if (get && p === '/api/admin/analytics/user-activity/daily') return send(res, 200, arr(days(14, (d, i) => ({ date: d, newRegistrations: 3 + (i % 4), activeUsers: 20 + i, totalLogins: 40 + i }))));
    if (get && p === '/api/admin/analytics/users') return send(res, 200, page(users.map((u) => ({ userId: u.id, username: u.username, email: u.email, country: 'Sri Lanka', registrationDate: u.createdAt, lastLoginTime: ago(1), totalBundlesPurchased: u.totalBundlesPurchased, totalSpent: 1500, totalExtractions: 4 })), q));
    if (p.startsWith('/api/admin/analytics')) return send(res, 200, []);
    if (!get) return send(res, 200, await body(req));
    return send(res, 200, []);
  }
  if (p === '/api/subjects') return send(res, 200, get ? arr(subjects) : await body(req));
  if (p === '/api/lessons') return send(res, 200, get ? arr(lessons) : await body(req));
  if (p === '/api/exam-types') return send(res, 200, get ? arr(examTypes) : await body(req));
  if (p.startsWith('/api/school/')) {
    if (token !== 'school' && token !== 'teacher') return send(res, 403);
    if (get && p === '/api/school/classes') return send(res, 200, arr(classes));
    if (get && m(/^\/api\/school\/classes\/(\d+)$/)) return send(res, 200, classes.find((c) => c.id === Number(m(/(\d+)$/)[1])) ?? classes[0]);
    if (get && /\/enrolments$/.test(p)) { const st = q.get('status'); return send(res, 200, arr(enrolments(Number(p.split('/')[4])).filter((e) => !st || e.status === st))); }
    if (get && p === '/api/school/teachers') return send(res, 200, arr(teachers));
    if (get && p === '/api/school/invites') return send(res, 200, arr(invites));
    if (get && p === '/api/school/papers') return send(res, 200, arr(schoolPapers));
    if (get && m(/^\/api\/school\/papers\/(\d+)$/)) return send(res, 200, schoolPapers.find((x) => x.id === Number(m(/(\d+)$/)[1])) ?? schoolPapers[0]);
    if (get && /\/papers\/\d+\/questions$/.test(p)) return send(res, 200, arr([{ id: 1, text: 'Solve x^2 - 5x + 6 = 0', type: 'ESSAY', marks: 4, correctAnswerText: 'x = 2 or 3' }]));
    if (!get) return send(res, 200, await body(req));
    return send(res, 200, []);
  }
  return send(res, 200, get ? [] : {});
}).listen(port, '127.0.0.1', () => console.log(`mock-legacystaff-api on ${port}`));
