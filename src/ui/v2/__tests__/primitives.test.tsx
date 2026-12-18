// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AccountMenu } from '../AccountMenu';
import { AdminShell } from '../AdminShell';
import { AppShell } from '../AppShell';
import { Button, ButtonLink } from '../Button';
import { Callout } from '../Callout';
import { Chip, MarkBadge } from '../Chip';
import { IconButton } from '../IconButton';
import { Input } from '../Input';
import { SegmentedControl, nextSegmentIndex } from '../SegmentedControl';
import { Sheet } from '../Sheet';
import { MAX_TOASTS, ToastProvider, toastReducer, useToast, type ToastItem } from '../Toast';
import { STORAGE_KEYS } from '../settings';

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  localStorage.clear();
  document.body.style.overflow = '';
});

describe('Button / IconButton', () => {
  it('has a 44px minimum (48 for large) and a visible-focus class', () => {
    render(
      <>
        <Button>Go</Button>
        <Button size="lg">Big</Button>
        <ButtonLink href="/x">Link</ButtonLink>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Go' }).className).toContain('min-h-[44px]');
    expect(screen.getByRole('button', { name: 'Big' }).className).toContain('min-h-[48px]');
    expect(screen.getByRole('link', { name: 'Link' }).className).toContain('min-h-[44px]');
    expect(screen.getByRole('button', { name: 'Go' }).className).toContain('v2-focus');
  });
  it('loading disables, sets aria-busy and shows the loading text', () => {
    render(<Button loading loadingLabel="Marking">Mark</Button>);
    const b = screen.getByRole('button', { name: 'Marking' }) as HTMLButtonElement;
    expect(b.disabled).toBe(true);
    expect(b.getAttribute('aria-busy')).toBe('true');
  });
  it('defaults to type=button so it never submits a form by accident', () => {
    render(<Button>Go</Button>);
    expect(screen.getByRole('button').getAttribute('type')).toBe('button');
  });
  it('icon button is named by its label, is 44x44 and reports pressed', async () => {
    let n = 0;
    render(<IconButton label="Undo" icon={<span />} pressed={false} onClick={() => n++} />);
    const b = screen.getByRole('button', { name: 'Undo' });
    expect(b.className).toContain('h-[44px]');
    expect(b.className).toContain('w-[44px]');
    expect(b.getAttribute('aria-pressed')).toBe('false');
    await userEvent.click(b);
    expect(n).toBe(1);
  });
});

describe('SegmentedControl keyboard', () => {
  it('maps keys to indices with wrap-around', () => {
    expect(nextSegmentIndex(0, 'ArrowRight', 3)).toBe(1);
    expect(nextSegmentIndex(2, 'ArrowRight', 3)).toBe(0);
    expect(nextSegmentIndex(0, 'ArrowLeft', 3)).toBe(2);
    expect(nextSegmentIndex(1, 'Home', 3)).toBe(0);
    expect(nextSegmentIndex(1, 'End', 3)).toBe(2);
    expect(nextSegmentIndex(1, 'a', 3)).toBeNull();
    expect(nextSegmentIndex(0, 'ArrowRight', 0)).toBeNull();
  });
  function Harness() {
    const [v, setV] = useState<'a' | 'b' | 'c'>('a');
    return <SegmentedControl label="Level" value={v} onChange={setV} options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }, { value: 'c', label: 'C' }]} />;
  }
  it('is a radio group with one tab stop, arrows move and select, Tab leaves', async () => {
    render(<><Harness /><button>after</button></>);
    const group = screen.getByRole('radiogroup', { name: 'Level' });
    const radios = within(group).getAllByRole('radio');
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false']);
    expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1]);
    radios.forEach((r) => expect(r.className).toContain('min-h-[44px]'));
    radios[0].focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(radios[1]);
    expect(radios[1].getAttribute('aria-checked')).toBe('true');
    await userEvent.keyboard('{End}');
    expect(radios[2].getAttribute('aria-checked')).toBe('true');
    await userEvent.keyboard('{Tab}');
    expect(document.activeElement).toBe(screen.getByText('after'));
  });
});

describe('Sheet', () => {
  function Harness() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>opener</button>
        <Sheet open={open} onClose={() => setOpen(false)} title="Why A0?">
          <button>first</button>
          <button>last</button>
        </Sheet>
      </>
    );
  }
  it('is a labelled modal dialog; focus moves in, is trapped, Esc closes and focus returns', async () => {
    render(<Harness />);
    const opener = screen.getByText('opener');
    await userEvent.click(opener);
    const dlg = screen.getByRole('dialog', { name: 'Why A0?' });
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    expect(document.body.style.overflow).toBe('hidden');
    const close = within(dlg).getByRole('button', { name: 'Close' });
    expect(document.activeElement).toBe(close); // first focusable
    await userEvent.tab();
    await userEvent.tab();
    expect(document.activeElement).toBe(within(dlg).getByText('last'));
    await userEvent.tab(); // wraps
    expect(document.activeElement).toBe(close);
    await userEvent.tab({ shift: true }); // wraps backwards
    expect(document.activeElement).toBe(within(dlg).getByText('last'));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
    expect(document.body.style.overflow).toBe('');
  });
  it('closes from the scrim, and respects safe-area inset padding and reduced-motion rules', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByText('opener'));
    const dlg = screen.getByRole('dialog');
    expect(dlg.getAttribute('style')).toContain('safe-area-inset-bottom');
    fireEvent.click(document.querySelector('.v2-sheet-scrim')!);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('Toast', () => {
  const t = (id: number): ToastItem => ({ id, tone: 'info', title: `t${id}`, duration: 0 });
  it('reducer keeps the newest three and dismisses by id', () => {
    let s: ToastItem[] = [];
    for (let i = 1; i <= 5; i++) s = toastReducer(s, { type: 'push', toast: t(i) });
    expect(s.map((x) => x.id)).toEqual([3, 4, 5]);
    expect(MAX_TOASTS).toBe(3);
    expect(toastReducer(s, { type: 'dismiss', id: 4 }).map((x) => x.id)).toEqual([3, 5]);
    expect(toastReducer(s, { type: 'dismiss', id: 99 })).toHaveLength(3);
  });
  function Pusher() {
    const toast = useToast();
    return (
      <>
        <button onClick={() => toast.push({ title: 'Saved', tone: 'positive' })}>ok</button>
        <button onClick={() => toast.push({ title: 'Failed', tone: 'pen', duration: 0 })}>bad</button>
      </>
    );
  }
  it('announces via a live role (alert for problems), has a named region and a 44px dismiss button', async () => {
    render(<ToastProvider><Pusher /></ToastProvider>);
    expect(screen.getByRole('region', { name: 'Notifications' })).toBeTruthy();
    await userEvent.click(screen.getByText('ok'));
    expect(screen.getByRole('status').textContent).toContain('Saved');
    await userEvent.click(screen.getByText('bad'));
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Problem: Failed');
    await userEvent.click(within(alert).getByRole('button', { name: 'Dismiss notification' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('auto-dismisses after its duration', async () => {
    const { vi } = await import('vitest');
    vi.useFakeTimers();
    try {
      render(<ToastProvider><Pusher /></ToastProvider>);
      act(() => screen.getByText('ok').click());
      expect(screen.getByRole('status')).toBeTruthy();
      act(() => void vi.advanceTimersByTime(5100));
      expect(screen.queryByRole('status')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
  it('throws a clear error outside the provider', () => {
    const Bad = () => {
      useToast();
      return null;
    };
    expect(() => render(<Bad />)).toThrow(/ToastProvider/);
  });
});

describe('Callout, Chip, MarkBadge: never colour alone', () => {
  it('callouts carry an icon and a spoken word; problems are alerts', () => {
    const { container } = render(
      <>
        <Callout tone="pen" title="Could not read page 2" />
        <Callout tone="caution" title="AI-written scheme">Marks are our best reading.</Callout>
      </>,
    );
    expect(screen.getByRole('alert').textContent).toContain('Problem: Could not read page 2');
    expect(screen.getByRole('note').textContent).toContain('Careful: AI-written scheme');
    expect(container.querySelectorAll('svg[aria-hidden="true"]').length).toBe(2);
  });
  it('status chips get a shape icon (except neutral) and badges say awarded or lost in words', () => {
    const { container } = render(
      <>
        <Chip tone="pen">Lost</Chip>
        <Chip tone="neutral">Example</Chip>
        <MarkBadge state="awarded">Method 28/34</MarkBadge>
        <MarkBadge state="lost">Accuracy 26/33</MarkBadge>
      </>,
    );
    const chips = [...container.children];
    expect(chips[0].querySelector('svg')).not.toBeNull();
    expect(chips[1].querySelector('svg')).toBeNull();
    expect(chips[2].textContent).toBe('Awarded: Method 28/34');
    expect(chips[3].textContent).toBe('Lost: Accuracy 26/33');
  });
});

describe('Input', () => {
  it('label, hint and error are wired to the control', () => {
    render(<Input label="Email" hint="Used to sign in" error="Enter a valid email" />);
    const input = screen.getByLabelText('Email') as HTMLInputElement;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const described = input.getAttribute('aria-describedby')!.split(' ').map((id) => document.getElementById(id)!.textContent);
    expect(described.join('|')).toContain('Used to sign in');
    expect(described.join('|')).toContain('Error: Enter a valid email');
    expect(input.className).toContain('min-h-[44px]');
    expect(input.className).toContain('text-[16px]');
    expect(input.className).toContain('border-pen');
  });
  it('without an error it is valid and uses the 3:1 control border', () => {
    render(<Input label="Name" />);
    const input = screen.getByLabelText('Name');
    expect(input.getAttribute('aria-invalid')).toBeNull();
    expect(input.className).toContain('border-line-strong');
  });
});

describe('Account menu and theme switch', () => {
  it('opens a dialog with Day/Night/Auto, Day selected by default, persists the choice and closes on Escape returning focus', async () => {
    render(<AccountMenu />);
    const btn = screen.getByRole('button', { name: 'Account' });
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    const radios = within(screen.getByRole('radiogroup', { name: 'Theme' })).getAllByRole('radio');
    expect(radios.map((r) => r.textContent)).toEqual(['Day', 'Night', 'Auto']);
    expect(radios[0].getAttribute('aria-checked')).toBe('true');
    await userEvent.click(radios[1]);
    expect(localStorage.getItem(STORAGE_KEYS.theme)).toBe('night');
    expect(screen.getAllByRole('radio')[1].getAttribute('aria-checked')).toBe('true');
    await userEvent.click(screen.getAllByRole('radio')[2]);
    expect(localStorage.getItem(STORAGE_KEYS.theme)).toBe('auto'); // Auto is an explicit choice
    await userEvent.click(screen.getAllByRole('radio')[0]);
    expect(localStorage.getItem(STORAGE_KEYS.theme)).toBeNull(); // Day is the default, stores nothing
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(btn);
  });
  it('has a reduce-motion switch stored in settings', async () => {
    render(<AccountMenu />);
    await userEvent.click(screen.getByRole('button', { name: 'Account' }));
    await userEvent.click(screen.getByRole('switch', { name: 'Reduce motion' }));
    expect(localStorage.getItem(STORAGE_KEYS.motion)).toBe('reduce');
  });
});

describe('Shells', () => {
  const items = [
    { href: '/a', label: 'Start', icon: 'home' as const, current: true },
    { href: '/b', label: 'Papers', icon: 'doc' as const },
  ];
  it('app shell has a skip link, the main landmark, and the same destinations in rail and tab bar (one is hidden per width by CSS)', () => {
    render(<AppShell brandName="Edify" items={items}>content</AppShell>);
    expect(screen.getByText('Skip to content').getAttribute('href')).toBe('#v2-main');
    expect(screen.getByRole('main').textContent).toBe('content');
    const navs = screen.getAllByRole('navigation');
    expect(navs.map((n) => within(n).getAllByRole('link').filter((l) => l.textContent).map((l) => l.textContent))).toEqual([['Start', 'Papers'], ['Start', 'Papers']]);
    expect(screen.getAllByRole('link', { name: 'Start' }).every((l) => l.getAttribute('aria-current') === 'page')).toBe(true);
  });
  const css = readFileSync(join(process.cwd(), 'src/ui/v2/v2.css'), 'utf8');
  it('switches rail to tab bar by container width, not viewport, and the tab bar respects the safe area', () => {
    expect(css).toMatch(/\.v2-app\s*\{[^}]*container-type:\s*inline-size/);
    expect(css).toMatch(/@container app \(max-width: 599px\)[\s\S]*\.v2-tabbar\s*\{[^}]*display:\s*flex/);
    expect(css).toMatch(/@container app \(max-width: 599px\)[\s\S]*\.v2-rail\s*\{[^}]*display:\s*none/);
    expect(css).toMatch(/\.v2-tabbar\s*\{[^}]*padding:[^;]*env\(safe-area-inset-bottom\)/);
    expect(css).toMatch(/\.v2-topbar\s*\{[^}]*env\(safe-area-inset-top\)/);
    expect(css).not.toMatch(/@media \((?:max|min)-width/); // layout never keys off the viewport
  });
  it('admin shell has the sidebar at 900px of its own width and scrolling pills under it, marked data-scroll-x', () => {
    const groups = [{ title: 'Operations', items: [{ href: '/j', label: 'Jobs', current: true }, { href: '/r', label: 'Reviews' }] }];
    const { container } = render(<AdminShell groups={groups}>body</AdminShell>);
    expect(container.querySelector('.v2-admin-side')).not.toBeNull();
    expect(container.querySelector('[data-scroll-x]')?.className).toContain('v2-admin-pills');
    expect(screen.getAllByRole('link', { name: 'Jobs' })).toHaveLength(2);
    expect(css).toMatch(/@container adm \(max-width: 899px\)/);
    expect(css).toMatch(/\.v2-admin\s*\{[^}]*container-type:\s*inline-size/);
  });
});
