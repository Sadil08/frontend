import { describe, expect, it } from 'vitest';
import { BOOTSTRAP_FORCED_SCRIPT, BOOTSTRAP_SCRIPT } from '@/ui/v2/bootstrap';
import { isV2FirstRoute, isV2FlowRoute } from '@/ui/v2/routes';
import type { MyPaperSummary } from '@/types/marking';
import { initialSpans } from '@/components/jobs/helpers';
import { homeFor } from '../home';
import { authErrorMessage, validate } from '../auth/AuthFormV2';
import { displayStatus, nextAction, statusLook } from '../flow/status';
import { pickResume } from '../flow/StartV2';
import { filterPapers } from '../flow/MyUploadsV2';
import { costSummary } from '../flow/NewPaperV2';
import { markCostLine } from '../flow/MarkPanelV2';
import { journeySteps } from '../flow/PaperDetailV2';
import { SLOW_AFTER_MS, isSlow, progressSteps } from '../flow/ProgressV2';
import { segments } from '../flow/reviewHighlight';
import { isLowRes, formatBytes } from '../flow/uploadQueue';

const paper = (o: Partial<MyPaperSummary>): MyPaperSummary => ({ id: 'p', title: 'T', subject: 'MATHS', board: 'EDEXCEL', status: 'READY', createdAt: '2026-01-01T00:00:00Z', questionCount: 3, ...o });

describe('routes and bootstrap', () => {
  it('v2-first routes are the public pages and the restyled student screens; flow routes exclude the workspace', () => {
    for (const p of ['/', '/login', '/register', '/about', '/privacy', '/terms', '/students', '/parents', '/teachers', '/about/']) expect(isV2FirstRoute(p)).toBe(true);
    for (const p of ['/start', '/my-papers', '/admin', '/bundlesx', '/aboutus']) expect(isV2FirstRoute(p)).toBe(false);
    expect(isV2FlowRoute('/start')).toBe(true);
    expect(isV2FlowRoute('/my-papers/p1')).toBe(true);
    expect(isV2FlowRoute('/jobs/j1')).toBe(true);
    expect(isV2FlowRoute('/my-papers/p1/workspace')).toBe(false);
    expect(isV2FlowRoute('/notebook')).toBe(false);
  });
  it('forced bootstrap turns the flag on without storage; the normal one is unchanged', () => {
    expect(BOOTSTRAP_FORCED_SCRIPT).toContain('var on=true;');
    expect(BOOTSTRAP_SCRIPT).toContain("get('edify.ui')!=='off'");
    expect(BOOTSTRAP_FORCED_SCRIPT.replace(/var on=[^;]*;/, '')).toBe(BOOTSTRAP_SCRIPT.replace(/var on=[^;]*;/, ''));
  });
  it('students go to Start, other roles keep their home', () => {
    expect(homeFor('STUDENT')).toBe('/start');
    expect(homeFor('ADMIN')).toBe('/admin');
    expect(homeFor('TEACHER')).toBe('/teacher');
    expect(homeFor('SCHOOL_STUDENT')).toBe('/student');
  });
});

describe('auth form logic', () => {
  it('validates required fields and email shape', () => {
    expect(validate({ name: '', email: '', password: '' }, true)).toEqual({ name: expect.any(String), email: expect.any(String), password: expect.any(String) });
    expect(validate({ name: '', email: 'a@b.co', password: 'x' }, false)).toEqual({});
    expect(validate({ name: 'A', email: 'nope', password: 'x' }, true).email).toMatch(/email/);
  });
  it('repeats why a password or a sign-in was refused', () => {
    const refused = (status: number, error: string) => ({ response: { status, data: { error } } });
    expect(authErrorMessage(refused(400, 'Choose a password that is harder to guess; this one is very common.'))).toMatch(/harder to guess/);
    expect(authErrorMessage(refused(429, 'Too many tries for this account. Wait 2 minutes, or reset your password.'))).toMatch(/2 minutes/);
    expect(authErrorMessage(refused(429, 'internal detail'))).not.toMatch(/internal/);
    expect(validate({ name: 'A', email: 'a@b.co', password: 'short' }, true).password).toMatch(/8/);
  });
  it('maps failures to fixed words, never raw bodies', () => {
    expect(authErrorMessage({ response: { status: 401, data: 'secret' } })).toMatch(/do not match/);
    expect(authErrorMessage({})).toMatch(/reach the server/);
    expect(authErrorMessage({ response: { status: 409 } })).toMatch(/already exists/);
    expect(authErrorMessage({ response: { status: 500, data: 'stack' } })).not.toMatch(/stack/);
  });
});

describe('papers and status', () => {
  it('every paper status has a word, a tone and an icon', () => {
    for (const s of ['DRAFT', 'READING', 'READY', 'FAILED', 'MARKING', 'AWAITING_REVIEW', 'MARKED', 'SOMETHING_NEW']) {
      const l = statusLook(s);
      expect(l.label.length).toBeGreaterThan(2);
      expect(l.icon).toBeTruthy();
    }
  });
  it('a marking paper waiting on the student shows "Needs your check"', () => {
    expect(statusLook(displayStatus(paper({ status: 'MARKING', latestJobState: 'AWAITING_REVIEW' }))).label).toBe('Needs your check');
  });
  it('a marking paper whose job failed shows "Needs attention"', () => {
    expect(statusLook(displayStatus(paper({ status: 'MARKING', latestJobState: 'FAILED' }))).label).toBe('Needs attention');
  });
  it('links back to the stepper from My uploads for every job state', () => {
    const j = (state: MyPaperSummary['latestJobState'], status = 'MARKING') => nextAction(paper({ id: 'p1', status, latestJobId: 'j9', latestJobState: state }));
    expect(j('RUNNING')).toEqual({ href: '/jobs/j9', label: 'See progress' });
    expect(j('QUEUED')).toEqual({ href: '/jobs/j9', label: 'See progress' });
    expect(j('AWAITING_REVIEW')).toEqual({ href: '/jobs/j9', label: 'Check what we read' });
    expect(j('DONE', 'MARKED')).toEqual({ href: '/jobs/j9', label: 'See result' });
    expect(j('FAILED')).toEqual({ href: '/jobs/j9', label: 'See what happened' });
    expect(nextAction(paper({ id: 'p1', status: 'READY' })).href).toBe('/my-papers/p1/workspace');
    expect(nextAction(paper({ id: 'p1', status: 'READING', latestJobId: 'j1' })).href).toBe('/my-papers/p1');
  });
  it('Start resumes what is waiting on the student first', () => {
    const list = [paper({ id: 'a', status: 'MARKED', createdAt: '2026-03-01T00:00:00Z' }), paper({ id: 'b', status: 'READY' }), paper({ id: 'c', status: 'MARKING', latestJobState: 'AWAITING_REVIEW', createdAt: '2025-01-01T00:00:00Z' })];
    expect(pickResume(list)?.id).toBe('c');
    expect(pickResume([])).toBeNull();
  });
  it('search matches title and board, ignoring case', () => {
    const list = [paper({ id: '1', title: 'Pure Maths 1' }), paper({ id: '2', title: 'Mechanics', board: 'CAMBRIDGE' })];
    expect(filterPapers(list, 'pure').map((p) => p.id)).toEqual(['1']);
    expect(filterPapers(list, 'cambridge').map((p) => p.id)).toEqual(['2']);
    expect(filterPapers(list, '  ')).toHaveLength(2);
  });
});

describe('cost before confirm', () => {
  it('upload screen: free to create, marking uses the free paper or credits, says what is left', () => {
    expect(costSummary(3).free).toMatch(/free/);
    expect(costSummary(3).marking).toMatch(/free paper \(you have 3\)/);
    expect(costSummary(0).marking).toMatch(/uses credits/);
    expect(costSummary(null).marking).toMatch(/free paper, or credits/);
  });
  it('mark panel: says the free paper is what pays', () => {
    expect(markCostLine(3)).toMatch(/This is your free paper/);
    expect(markCostLine(0)).toMatch(/free paper is used/);
    expect(markCostLine(null)).toMatch(/free paper is used first/);
  });
});

describe('journey and progress', () => {
  it('journey steps follow the paper status', () => {
    const states = (status: string, jobState?: MyPaperSummary['latestJobState']) => journeySteps({ status, latestJobState: jobState }, false).map((s) => s.state);
    expect(states('DRAFT')).toEqual(['done', 'waiting', 'upcoming', 'upcoming', 'upcoming']);
    expect(states('READING')).toEqual(['done', 'current', 'upcoming', 'upcoming', 'upcoming']);
    expect(states('READY')).toEqual(['done', 'done', 'current', 'upcoming', 'upcoming']);
    expect(states('MARKING', 'AWAITING_REVIEW')[4]).toBe('waiting');
    expect(states('MARKED')).toEqual(['done', 'done', 'done', 'done', 'done']);
    expect(states('FAILED')[1]).toBe('failed');
  });
  it('progress is six named steps, each with a state', () => {
    const s = progressSteps({ state: 'RUNNING', step: 'MARK', stepIndex: 4 });
    expect(s.map((x) => x.state)).toEqual(['done', 'done', 'done', 'current', 'upcoming', 'upcoming']);
    expect(progressSteps({ state: 'FAILED', step: 'MARK', stepIndex: 4 })[3].state).toBe('failed');
    expect(progressSteps({ state: 'DONE', stepIndex: 6 }).every((x) => x.state === 'done')).toBe(true);
  });
  it('slow only for a running job that has not changed for a while', () => {
    const now = Date.parse('2026-01-01T01:00:00Z');
    const upd = (ms: number) => new Date(now - ms).toISOString();
    expect(isSlow({ state: 'RUNNING', updatedAt: upd(SLOW_AFTER_MS + 1000) }, now)).toBe(true);
    expect(isSlow({ state: 'RUNNING', updatedAt: upd(1000) }, now)).toBe(false);
    expect(isSlow({ state: 'FAILED', updatedAt: upd(SLOW_AFTER_MS * 5) }, now)).toBe(false);
  });
});

describe('review highlight and uploads', () => {
  it('underlines doubtful pieces and survives edits', () => {
    const t = 'y = 18x or 13x';
    const spans = initialSpans(t, [{ id: 'd1', text: '18x' }, { id: 'd2', text: 'or' }]);
    const segs = segments(t, spans, new Set(['d2']));
    expect(segs.map((s) => s.text).join('')).toBe(t);
    expect(segs.filter((s) => s.doubtId).map((s) => [s.text, !!s.resolved])).toEqual([['18x', false], ['or', true]]);
    expect(segments('zz y = 18x or 13x', spans, new Set()).filter((s) => s.doubtId)).toHaveLength(2);
    expect(segments('nothing here', spans, new Set()).filter((s) => s.doubtId)).toHaveLength(0);
  });
  it('flags small photos and formats sizes', () => {
    expect(isLowRes(640, 480)).toBe(true);
    expect(isLowRes(4000, 3000)).toBe(false);
    expect(isLowRes(1200, 800)).toBe(true);
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.0 MB');
  });
});
