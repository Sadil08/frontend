'use client';

import { useState } from 'react';
import { DEFAULT_BRAND } from '@/config/brand';
import {
  AccountMenu,
  AdminShell,
  AppShell,
  Button,
  ButtonLink,
  Callout,
  Card,
  Chip,
  Circle,
  Icon,
  IconButton,
  Input,
  MarginNote,
  MarkBadge,
  MarkCode,
  MarkGlyph,
  SegmentedControl,
  Sheet,
  ToastProvider,
  useToast,
  type AdminGroup,
  type NavItem,
} from '@/ui/v2';

const NAV: NavItem[] = [
  { href: '/dev/ui', label: 'Start', icon: 'home', current: true },
  { href: '/dev/ui#papers', label: 'Papers', icon: 'doc' },
  { href: '/dev/ui#notebook', label: 'Notebook', icon: 'book' },
  { href: '/dev/ui#credits', label: 'Credits', icon: 'coin' },
];

const ADMIN: AdminGroup[] = [
  { title: 'Overview', items: [{ href: '/dev/ui#a-dash', label: 'Dashboard', icon: 'chart', current: true }] },
  { title: 'Operations', items: [{ href: '/dev/ui#a-jobs', label: 'Uploads and jobs', icon: 'queue' }, { href: '/dev/ui#a-rev', label: 'Reviews and feedback', icon: 'wave' }] },
  { title: 'Money', items: [{ href: '/dev/ui#a-cred', label: 'Credits ledger', icon: 'coin' }] },
  { title: 'People', items: [{ href: '/dev/ui#a-users', label: 'Users', icon: 'people' }, { href: '/dev/ui#a-schools', label: 'Schools', icon: 'people' }] },
  { title: 'Content', items: [{ href: '/dev/ui#a-papers', label: 'Papers and schemes', icon: 'doc' }] },
  { title: 'System', items: [{ href: '/dev/ui#a-set', label: 'Settings', icon: 'settings' }] },
];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="mb-8">
      <h2 id={`${id}-h`} className="mb-3 font-serif text-step-2 font-semibold">
        {title}
      </h2>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}

function ToastButtons() {
  const toast = useToast();
  return (
    <Row>
      <Button variant="secondary" onClick={() => toast.push({ title: 'Saved', tone: 'positive' })}>Show saved toast</Button>
      <Button variant="secondary" onClick={() => toast.push({ title: 'Upload failed', body: 'Page 2 could not be read. Try again.', tone: 'pen', duration: 0 })}>Show error toast</Button>
    </Row>
  );
}

function GalleryBody() {
  const [seg, setSeg] = useState<'gcse' | 'alevel' | 'ib'>('gcse');
  const [sheet, setSheet] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [email, setEmail] = useState('');
  return (
    <>
      <h1 className="mb-6 font-serif text-step-4 font-semibold">UI v2 gallery</h1>
      <p className="mb-6 max-w-prose text-ink-soft">Development only. Every primitive and the pen layer, in the current theme. Switch Day, Night or Auto from the account button.</p>

      <Section id="buttons" title="Buttons">
        <Row>
          <Button>Mark a paper</Button>
          <Button variant="secondary">Choose file</Button>
          <Button variant="quiet">Cancel</Button>
          <Button variant="danger">Delete paper</Button>
          <Button disabled>Disabled</Button>
          <Button loading loadingLabel="Marking">Mark</Button>
          <Button size="lg">Large (48)</Button>
          <ButtonLink href="/dev/ui#buttons" variant="secondary">Link button</ButtonLink>
        </Row>
        <Row>
          <IconButton label="Undo" icon={<Icon name="close" />} tone="bordered" />
          <IconButton label="Pen" icon={<Icon name="pen" />} pressed={pressed} onClick={() => setPressed((p) => !p)} tone="bordered" />
        </Row>
      </Section>

      <Section id="chips" title="Chips and mark badges">
        <Row>
          <Chip tone="neutral" icon={false}>Example</Chip>
          <Chip tone="accent" icon="doc">Official scheme</Chip>
          <Chip tone="caution">AI-written scheme</Chip>
          <Chip tone="review">Needs review</Chip>
          <MarkBadge state="awarded">Method 28/34</MarkBadge>
          <MarkBadge state="lost">Accuracy 26/33</MarkBadge>
          <MarkBadge state="review">Independent 3/5</MarkBadge>
        </Row>
      </Section>

      <Section id="cards" title="Card, segmented control, input">
        <Card>
          <h3 className="mb-2 font-serif text-step-1 font-semibold">Exam board</h3>
          <SegmentedControl label="Level" value={seg} onChange={setSeg} options={[{ value: 'gcse', label: 'GCSE' }, { value: 'alevel', label: 'A-level' }, { value: 'ib', label: 'IB' }]} />
        </Card>
        <Card elevated>
          <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} hint="We only use it to sign you in." placeholder="you@example.com" autoComplete="email" />
        </Card>
        <Card>
          <Input label="Paper name" error="Give the paper a name" defaultValue="" />
        </Card>
      </Section>

      <Section id="callouts" title="Callouts">
        <Callout tone="info" title="First paper free">Your first marked paper does not use a credit.</Callout>
        <Callout tone="caution" title="This scheme was written by AI">No official scheme was uploaded, so marks are our best reading.</Callout>
        <Callout tone="pen" title="We could not read page 2">Retake the photo in better light.</Callout>
        <Callout tone="positive" title="Saved to notebook" />
        <Callout tone="review" title="A person will check this" />
      </Section>

      <Section id="overlays" title="Sheet and toast">
        <Row>
          <Button variant="secondary" data-testid="open-sheet" onClick={() => setSheet(true)}>Open sheet</Button>
        </Row>
        <ToastButtons />
        <Sheet open={sheet} onClose={() => setSheet(false)} title="Why A0?">
          <p className="mb-3">The accuracy mark needs the exact value. You wrote 3.4 where the scheme gives 3.46.</p>
          <Row>
            <Button onClick={() => setSheet(false)}>Add to notebook</Button>
            <Button variant="quiet" onClick={() => setSheet(false)}>Close</Button>
          </Row>
        </Sheet>
      </Section>

      <Section id="pen" title="Pen layer">
        <Card>
          <div className="v2-ruled rounded-t-md p-4 font-serif text-step-1 text-student" aria-label="Example marked line">
            <p className="mb-2">
              x² − 5x + 6 = (x − 2)(x − 3)
              <MarkCode code="M1" state="awarded" reason="you factorised correctly" />
            </p>
            <p className="mb-2">
              x = <Circle label="wrong value" seed="q1">3.4</Circle>
              <MarkCode code="A0" state="lost" reason="the value should be 3.46" onActivate={() => undefined} />
            </p>
            <MarginNote seed="q1">Check the second root with your calculator.</MarginNote>
          </div>
        </Card>
        <Row>
          <MarkGlyph kind="tick" label />
          <MarkGlyph kind="cross" label />
          <MarkGlyph kind="wave" label />
          <MarkGlyph kind="tick" seed="drawn" label="Tick drawn on" draw />
          <MarkCode code="B1" state="awarded" />
          <MarkCode code="A1" state="review" reason="reading unclear" />
          <MarkCode code="M0" state="lost" onActivate={() => undefined} />
        </Row>
      </Section>

      <Section id="shell" title="Admin shell">
        <AdminShell groups={ADMIN}>
          <Card>
            <h3 className="mb-1 font-serif text-step-1 font-semibold">Dashboard</h3>
            <p className="text-ink-soft">Sidebar from 900px of container width, scrolling pill tabs under it.</p>
          </Card>
        </AdminShell>
      </Section>
    </>
  );
}

export default function Gallery() {
  return (
    <ToastProvider>
      <AppShell
        brandName={DEFAULT_BRAND.name}
        items={NAV}
        account={
          <AccountMenu>
            <ThemeNote />
          </AccountMenu>
        }
      >
        <GalleryBody />
      </AppShell>
    </ToastProvider>
  );
}

function ThemeNote() {
  return <p className="text-step--1 text-ink-soft">Signed in as a gallery user.</p>;
}
