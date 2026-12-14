// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CODE_PATTERN, SUPPORTED_CODE_CHARS, circlePath, codeMeaning, codeShape, glyphShape, markLabel, seededRandom } from '../pen/glyphs';
import { MarkGlyph } from '../pen/MarkGlyph';
import { MarkCode } from '../pen/MarkCode';
import { MarginNote } from '../pen/MarginNote';
import { Circle } from '../pen/Circle';

afterEach(cleanup);

describe('deterministic paths', () => {
  it('same input, same path; different seed, different path', () => {
    expect(glyphShape('tick', 'q1')).toEqual(glyphShape('tick', 'q1'));
    expect(glyphShape('tick', 'q1').d).not.toBe(glyphShape('tick', 'q2').d);
    expect(codeShape('M1', 'a')).toEqual(codeShape('M1', 'a'));
    expect(circlePath('x')).toEqual(circlePath('x'));
    const a = seededRandom('s');
    const b = seededRandom('s');
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('rotation stays within -4..+2 degrees for marks and codes, and coordinates stay inside the 24 grid', () => {
    for (let i = 0; i < 200; i++) {
      for (const kind of ['tick', 'cross', 'wave'] as const) {
        const g = glyphShape(kind, `s${i}`);
        expect(g.rotate).toBeGreaterThanOrEqual(-4);
        expect(g.rotate).toBeLessThanOrEqual(2);
        for (const n of g.d.match(/-?\d+(?:\.\d+)?/g)!.map(Number)) {
          expect(n).toBeGreaterThanOrEqual(0);
          expect(n).toBeLessThanOrEqual(24);
        }
      }
      const c = codeShape('A1', `s${i}`);
      expect(c.rotate).toBeGreaterThanOrEqual(-4);
      expect(c.rotate).toBeLessThanOrEqual(2);
    }
  });

  it('has a stroke path for every character of M/A/B/C marks and digits, and rejects others', () => {
    for (const code of ['M1', 'A0', 'B1', 'C2', 'M12', 'A9']) {
      expect(CODE_PATTERN.test(code)).toBe(true);
      expect(codeShape(code, 's').d.startsWith('M')).toBe(true);
    }
    expect(SUPPORTED_CODE_CHARS).toContain('M');
    expect(CODE_PATTERN.test('X1')).toBe(false);
    expect(CODE_PATTERN.test('M')).toBe(false);
    expect(() => codeShape('Z1', 's')).toThrow();
  });
});

describe('accessible labels', () => {
  it('spells out code, state and meaning', () => {
    expect(markLabel({ code: 'M1', state: 'awarded' })).toBe('M1 awarded, method mark');
    expect(markLabel({ code: 'A0', state: 'lost', interactive: true })).toBe('A0 lost, accuracy mark. Open explanation');
    expect(markLabel({ code: 'B1', state: 'review', reason: 'reading unclear' })).toBe('B1 needs review, independent mark: reading unclear');
    expect(codeMeaning('C1')).toBe('communication mark');
    expect(codeMeaning('Q1')).toBe('mark');
  });

  it('MarkGlyph is decorative without a label and an image with one', () => {
    const { container, rerender } = render(<MarkGlyph kind="tick" />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('role')).toBeNull();
    rerender(<MarkGlyph kind="cross" label />);
    expect(screen.getByRole('img', { name: 'Cross: mark lost' })).toBeTruthy();
    rerender(<MarkGlyph kind="wave" label="Needs a human look" />);
    expect(screen.getByRole('img', { name: 'Needs a human look' })).toBeTruthy();
  });

  it('MarkCode without a handler is one image carrying the whole name; its drawing is hidden', () => {
    const { container } = render(<MarkCode code="M1" state="awarded" reason="you factorised correctly" />);
    expect(screen.getByRole('img', { name: 'M1 awarded, method mark: you factorised correctly' })).toBeTruthy();
    expect(container.querySelectorAll('svg[aria-hidden="true"]').length).toBe(2);
  });

  it('MarkCode with a handler is a button with a 44px hit area that fires and exposes pressed', async () => {
    const onActivate = vi.fn();
    const { rerender } = render(<MarkCode code="A0" state="lost" onActivate={onActivate} pressed={false} />);
    const btn = screen.getByRole('button', { name: 'A0 lost, accuracy mark. Open explanation' });
    expect(btn.className).toContain('min-h-[44px]');
    expect(btn.className).toContain('min-w-[44px]');
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    await userEvent.click(btn);
    await userEvent.keyboard('{Enter}');
    expect(onActivate).toHaveBeenCalledTimes(2);
    rerender(<MarkCode code="A0" state="lost" onActivate={onActivate} pressed />);
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('true');
  });

  it('every state uses a different shape, not only a different colour', () => {
    const { container } = render(
      <>
        <MarkCode code="M1" state="awarded" />
        <MarkCode code="M0" state="lost" />
        <MarkCode code="M1" state="review" />
      </>,
    );
    expect([...container.querySelectorAll('[data-glyph]')].map((e) => e.getAttribute('data-glyph'))).toEqual(['tick', 'cross', 'wave']);
  });

  it('falls back to readable text for a code outside the stroke set, still labelled', () => {
    render(<MarkCode code="ft1" state="awarded" />);
    expect(screen.getByRole('img', { name: /ft1 awarded/ })).toBeTruthy();
  });

  it('MarginNote is a named aside with real text', () => {
    render(<MarginNote seed="q1">Check the second root.</MarginNote>);
    expect(screen.getByRole('complementary', { name: 'Examiner note' }).textContent).toBe('Check the second root.');
  });

  it('Circle announces what is circled and hides the ring', () => {
    const { container } = render(<Circle label="wrong value">3.4</Circle>);
    expect(container.textContent).toBe('Circled, wrong value: 3.4');
    expect(container.querySelector('svg[data-circle]')!.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('Circle clearance (landing example)', () => {
  it('encloses only the (x + 2) factor: the fixture splits the text around it and the ring keeps a side margin', async () => {
    const { MARKED_EXAMPLE } = await import('@/content/markedExample');
    const l3 = MARKED_EXAMPLE.lines.find((l) => l.circle)!;
    expect(l3.circle!.circled).toBe('(x + 2)');
    expect(l3.circle!.before.endsWith(')')).toBe(true); // the closing bracket the ring used to hit
    const { container } = render(<Circle label="x">(x + 2)</Circle>);
    const box = container.firstElementChild as HTMLElement;
    expect(box.className).toMatch(/\bmx-2\b/);
    expect(container.querySelector('svg')!.getAttribute('class')).toContain('-inset-1 ');
  });
});

describe('draw-on animation', () => {
  it('only marks asked to draw get the draw class', () => {
    const { container, rerender } = render(<MarkGlyph kind="tick" />);
    expect(container.querySelector('.v2-draw')).toBeNull();
    rerender(<MarkGlyph kind="tick" draw />);
    expect(container.querySelector('.v2-draw')).not.toBeNull();
  });

  const css = readFileSync(join(process.cwd(), 'src/ui/v2/v2.css'), 'utf8');
  it('is switched off by prefers-reduced-motion and by the in-app setting', () => {
    const media = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(media).toMatch(/\.v2-draw\s*\{[^}]*animation:\s*none/);
    expect(css).toMatch(/:root\[data-motion='reduce'\] \.v2-draw\s*\{[^}]*animation:\s*none/);
  });

  it('is 200ms and animates the stroke only, within the allowed motion budget', () => {
    expect(css).toMatch(/\.v2-draw\s*\{[^}]*animation:\s*v2-draw 200ms ease-out/);
    expect(css).not.toMatch(/infinite|bounce/);
  });
});
