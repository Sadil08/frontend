'use client';

import { useEffect, useRef } from 'react';
import { animate, ease, p, pop, write } from './motion';
import './redpen.css';

/** Three small demos, each looping every 7 seconds. */
function render(root: HTMLElement, t: number) {
  const c = t % 7000;
  const k = (name: string) => root.querySelector(`[data-k="${name}"]`) as HTMLElement;
  const move = (el: HTMLElement, path: number[][]) => {
    let i = 0;
    while (i < path.length - 2 && c > path[i + 1][0]) i++;
    const [a, b] = [path[i], path[i + 1]];
    const v = ease(p(c, a[0], b[0]));
    el.style.left = `${a[1] + (b[1] - a[1]) * v}px`;
    el.style.top = `${a[2] + (b[2] - a[2]) * v}px`;
  };
  k('scan').style.top = `${30 + ease(p(c, 500, 2800)) * 268}px`;
  k('scan').style.opacity = c > 500 && c < 2900 ? '1' : '0';
  pop(k('result'), p(c, 3000, 3500));

  move(k('cursor2'), [[0, 250, 300], [900, 250, 300], [2100, 160, 184], [7000, 160, 184]]);
  const on = c > 2300;
  const option = k('option');
  option.style.borderColor = on ? '#1e784c' : '#e4ddcc';
  option.style.background = on ? '#e3f3ea' : '#fffdf8';
  k('tick').style.opacity = on ? '1' : '0';
  write(k('why'), p(c, 2600, 3800));

  move(k('cursor3'), [[0, 250, 300], [700, 250, 300], [1500, 92, 126], [2400, 92, 126], [3800, 212, 226], [7000, 212, 226]]);
  k('ask').textContent = c > 1700 ? 'Link copied ✓' : 'Ask a parent';
  k('phone').style.transform = `translateY(${(1 - ease(p(c, 2000, 2600))) * 300}px)`;
  k('pay').style.transform = `scale(${c > 4000 && c < 4200 ? 0.93 : 1})`;
  k('done').style.opacity = c > 4500 ? '1' : '0';
}

const CARD = 'rounded-t-lg border border-line bg-surface-raised p-3 md:p-4';
const TITLE = 'mt-3 font-serif text-step-1 font-bold text-ink';

export default function WatchItWork() {
  const root = useRef<HTMLUListElement>(null);
  useEffect(() => (root.current ? animate(root.current, (ms) => render(root.current as HTMLElement, ms), 5000) : undefined), []);
  return (
    <ul ref={root} className="mt-5 grid list-none gap-4 p-0 md:grid-cols-3">
      <li className={CARD}>
        <div className="wk-stage" aria-hidden="true">
          <div className="wk-sh" style={{ left: 40, top: 24, width: 208, height: 282, padding: 22, transform: 'rotate(-2deg)', font: '600 27px var(--font-hand)', color: '#24408e', lineHeight: 1.9 }}>
            2 sin x = 1<br />sin x = 0.5<br />x = 30°<br />x = 150°
          </div>
          <div data-k="scan" style={{ position: 'absolute', left: 30, width: 228, height: 4, background: '#1e784c', boxShadow: '0 0 18px 6px #1e784c55' }} />
          <div data-k="result" className="wk-sh" style={{ right: 12, bottom: 16, padding: '12px 18px', font: '700 26px var(--font-serif)', color: '#1e784c' }}>3 / 3 ✓</div>
        </div>
        <h3 className={TITLE}>Photograph your page</h3>
        <p className="text-step-0 text-ink-soft">Write on real paper. We read your working line by line.</p>
      </li>
      <li className={CARD}>
        <div className="wk-stage" aria-hidden="true">
          <div className="wk-sh" style={{ left: 14, right: 14, top: 20, padding: '14px 16px', font: '600 17px var(--font-serif)' }}>Where is the gradient of y = x² − 8x zero?</div>
          <div className="wk-opt" style={{ top: 106 }}>x = 8</div>
          <div data-k="option" className="wk-opt" style={{ top: 166 }}>x = 4<b data-k="tick" style={{ color: '#1e784c' }}>✓</b></div>
          <div className="wk-opt" style={{ top: 226 }}>x = −4</div>
          <p data-k="why" style={{ position: 'absolute', left: 24, right: 12, bottom: 14, font: '600 21px var(--font-hand)', color: '#1e784c' }}>Yes: 2x − 8 = 0, so x = 4.</p>
          <div data-k="cursor2" className="wk-cur" style={{ left: 250, top: 300 }} />
        </div>
        <h3 className={TITLE}>Answer while you learn</h3>
        <p className="text-step-0 text-ink-soft">A small question after every step, before the exam-style ones.</p>
      </li>
      <li className={CARD}>
        <div className="wk-stage" aria-hidden="true">
          <div className="wk-sh" style={{ left: 14, top: 22, width: 185, padding: 16 }}>
            <b>Exam year</b>
            <div style={{ font: '700 36px var(--font-serif)', margin: '4px 0 52px' }}>$40</div>
          </div>
          <div data-k="ask" className="wk-btn" style={{ position: 'absolute', left: 22, top: 108, width: 124 }}>Ask a parent</div>
          <div data-k="phone" className="wk-sh" style={{ right: 8, top: 64, width: 132, height: 252, border: '5px solid #1e1b16', borderRadius: 24, padding: 12, textAlign: 'center' }}>
            <p style={{ fontSize: 13, fontWeight: 600, color: '#6b655b', marginTop: 8 }}>Amaya asked you to pay</p>
            <div style={{ font: '700 34px var(--font-serif)', margin: '18px 0' }}>$40</div>
            <div data-k="pay" className="wk-btn">Pay</div>
            <p data-k="done" style={{ font: '700 30px var(--font-hand)', color: '#1e784c', marginTop: 12 }}>Done!</p>
          </div>
          <div data-k="cursor3" className="wk-cur" style={{ left: 250, top: 300 }} />
        </div>
        <h3 className={TITLE}>A parent can pay</h3>
        <p className="text-step-0 text-ink-soft">Copy a link. They pay by card, with no account.</p>
      </li>
    </ul>
  );
}
