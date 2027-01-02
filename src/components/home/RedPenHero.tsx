'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { HERO_A } from '@/content/marketing';
import { ButtonLink } from '@/ui/v2/Button';
import { tryService } from '@/services/tryService';
import { animate, draw, ease, p, pop, write } from './motion';
import './redpen.css';

const LENGTH = 18000;
const STARTS = [0, 7800, 12800];
const ENDS = [7800, 12800, LENGTH];
const TABS = ['Mark it', 'Fix it', 'What next'];
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const BARS = [['Differentiation', 86, '#1e784c'], ['Integration', 58, '#24408e'], ['Trigonometry', 31, '#b3261e']] as const;

/** Draws one moment of the 18 second story into the sheet. */
function render(root: HTMLElement, t: number) {
  const all = <T extends Element = HTMLElement>(s: string) => Array.from(root.querySelectorAll<T & Element>(s));
  const k = (name: string) => root.querySelector(`[data-k="${name}"]`) as HTMLElement;
  draw(root.querySelector('[data-k="underline"]') as SVGElement, ease(p(t, 300, 1200)));
  const scene = t < STARTS[1] ? 0 : t < STARTS[2] ? 1 : 2;
  all('[data-scene]').forEach((e, i) => {
    const into = i === 0 ? p(t, 0, 300) : ease(p(t, STARTS[i], STARTS[i] + 500));
    const out = p(t, ENDS[i] - 350, ENDS[i]);
    e.style.display = i === scene ? 'block' : 'none';
    e.style.opacity = String(into * (1 - out));
    e.style.transform = `translateY(${(1 - into) * 30 - out * 20}px)`;
  });
  all('[data-tab]').forEach((d, i) => {
    d.setAttribute('aria-current', i === scene ? 'step' : 'false');
    (d.lastElementChild as HTMLElement).style.width = i === scene ? `${p(t, STARTS[i], ENDS[i]) * 100}%` : '0';
  });
  const lines = [[500, 1300], [1400, 2000], [2100, 2600], [2700, 3200]];
  lines.forEach(([a, b], i) => write(k(`a${i}`), p(t, a, b)));
  pop(k('m0'), p(t, 3400, 3800)); pop(k('m1'), p(t, 4100, 4500)); pop(k('m3'), p(t, 4600, 5000));
  draw(root.querySelector('[data-k="circle"]') as SVGElement, ease(p(t, 4800, 5500)));
  write(k('n1'), p(t, 5700, 6700)); pop(k('stamp'), p(t, 6700, 7200), -9);
  write(k('b1'), p(t, 9100, 10100)); pop(k('bm'), p(t, 10300, 10700)); write(k('n2'), p(t, 10800, 11700)); pop(k('stamp2'), p(t, 11500, 12000), -9);
  all('.rp-dots b').forEach((b, i) => { b.style.background = t > [8300, 9000, 10500][i] ? '#1e784c' : '#e6dfcc'; });
  all('.rp-week span').forEach((d, i) => {
    const on = t > 13200 + i * 180 && i < 5;
    const today = i === 4 && t > 14300;
    d.style.background = today ? '#24408e' : on ? '#e3f3ea' : '#f4efdf';
    d.style.color = today ? '#fff' : on ? '#1e784c' : '#6b655b';
    d.textContent = on && i < 4 ? '✓' : DAYS[i];
  });
  all('.rp-bar i').forEach((b, i) => { b.style.width = `${Number(b.dataset.w) * ease(p(t, 14200 + i * 300, 15500 + i * 300))}%`; });
  write(k('n3'), p(t, 16000, 17000));

  // The pen follows the line being written, then leaves.
  const pen = k('pen');
  const now = lines.findIndex(([, b]) => t < b + 100);
  if (scene !== 0 || now < 0) { pen.style.display = 'none'; return; }
  const line = k(`a${now}`);
  const box = line.getBoundingClientRect();
  const sheet = (pen.parentElement as HTMLElement).getBoundingClientRect();
  pen.style.display = 'block';
  pen.style.left = `${box.left - sheet.left + box.width * p(t, lines[now][0], lines[now][1]) + 12}px`;
  pen.style.top = `${box.top - sheet.top + box.height * 0.55}px`;
}

export default function RedPenHero() {
  const root = useRef<HTMLElement>(null);
  const jump = useRef(0);
  const [canTry, setCanTry] = useState(false);

  useEffect(() => {
    let gone = false;
    tryService.page().then((x) => { if (!gone) setCanTry(x.enabled); }).catch(() => {});
    return () => { gone = true; };
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let last = 0;
    return animate(el, (ms) => { last = ms; render(el, (ms + jump.current) % LENGTH); jumpTo.current = (i) => { jump.current = STARTS[i] - last; if (!ms) render(el, STARTS[i] + 4000); }; }, 7300);
  }, []);
  const jumpTo = useRef<(i: number) => void>(() => {});

  return (
    <section ref={root} className="rp" aria-labelledby="hero-h">
      <div className="flex flex-col gap-4">
        <h1 id="hero-h" className="font-serif text-[2.6rem] font-bold leading-[1.08] text-ink md:text-[3.6rem]">
          Every lost mark,{' '}
          <em>
            found.
            <svg viewBox="0 0 200 22" preserveAspectRatio="none" aria-hidden="true">
              <path data-k="underline" d="M4 14 C60 4 130 4 196 10" fill="none" stroke="#b3261e" strokeWidth="5" strokeLinecap="round" pathLength={1} />
            </svg>
          </em>
        </h1>
        <p className="max-w-prose text-step-1 text-ink-soft">Write your past paper the way you would in the hall. We go through it with a red pen.</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-start">
          <ButtonLink id="hero-cta" href={canTry ? '/try' : '/register'} size="lg">{canTry ? 'Try a question →' : HERO_A.cta}</ButtonLink>
          {canTry && <Link href="/register" className="v2-focus inline-flex min-h-[44px] items-center justify-center font-semibold text-accent underline">{HERO_A.cta}</Link>}
        </div>
        <p className="text-step--1 text-ink-soft">{HERO_A.small}</p>
        <div className="rp-tabs">
          {TABS.map((label, i) => (
            <button key={label} type="button" data-tab className="v2-focus text-ink-soft aria-[current=step]:bg-surface-raised aria-[current=step]:text-ink" onClick={() => jumpTo.current(i)}>
              {label}<i />
            </button>
          ))}
        </div>
      </div>

      <div className="rp-sheet" role="img" aria-label="A handwritten answer being marked: two lines are ticked, the wrong root is circled, and the note explains that x minus 3 equals zero gives x equals 3. Score 3 out of 4.">
        <div data-scene aria-hidden="true">
          <span className="rp-tag">Your answer · 4 marks</span>
          <p className="rp-q">Find the x-coordinates of the stationary points of y = x³ − 6x² + 9x + 2</p>
          <div className="rp-hw"><span data-k="a0">dy/dx = 3x² − 12x + 9</span><b data-k="m0">✓✓</b></div>
          <div className="rp-hw"><span data-k="a1">3x² − 12x + 9 = 0</span><b data-k="m1">✓</b></div>
          <div className="rp-hw"><span data-k="a2">(x − 1)(x − 3) = 0</span></div>
          <div className="rp-hw">
            <span>
              <span data-k="a3">x = 1 or x = −3</span>
              <svg className="rp-circle" viewBox="0 0 70 60"><path data-k="circle" pathLength={1} d="M52 8 C20 -4 -2 14 6 34 C14 56 66 56 68 30 C70 10 44 4 30 10" /></svg>
            </span>
            <b data-k="m3" className="x">✗</b>
          </div>
          <p className="rp-note" data-k="n1">(x − 3) = 0 gives x = 3, not −3. Put each root back in to check.</p>
          <div className="rp-stamp" data-k="stamp">3 / 4</div>
        </div>
        <div data-scene aria-hidden="true" style={{ display: 'none' }}>
          <span className="rp-tag">2-minute fix · roots from brackets</span>
          <div className="rp-dots"><b /><b /><b /></div>
          <p className="rp-q">A bracket is zero when what is inside it is zero.</p>
          <div className="rp-box">
            <p className="font-bold">Your turn: solve (x + 2)(x − 5) = 0</p>
            <div className="rp-hw"><span data-k="b1">x = −2 or x = 5</span><b data-k="bm">✓</b></div>
          </div>
          <p className="rp-note" data-k="n2">Both signs right. That is the mark you dropped.</p>
          <div className="rp-stamp" data-k="stamp2" style={{ borderColor: '#1e784c', color: '#1e784c' }}>got it</div>
        </div>
        <div data-scene aria-hidden="true" style={{ display: 'none' }}>
          <span className="rp-tag">Your week</span>
          <p className="rp-q">Next: trigonometry, 12 minutes</p>
          <div className="rp-week">{DAYS.map((d, i) => <span key={i}>{d}</span>)}</div>
          {BARS.map(([name, w, colour]) => (
            <div key={name}>
              <p className="font-bold">{name}</p>
              <div className="rp-bar"><i data-w={w} style={{ background: colour }} /></div>
            </div>
          ))}
          <p className="rp-note" data-k="n3">Start where the most marks are waiting.</p>
        </div>
        <div className="rp-pen" data-k="pen" aria-hidden="true" style={{ display: 'none' }} />
      </div>
    </section>
  );
}
