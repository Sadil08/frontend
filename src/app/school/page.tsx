"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, Icon, type IconName } from '@/ui/v2';
import { schoolClassService, schoolInviteService } from '@/services/schoolService';

function Tile({ href, icon, label, value, note }: { href?: string; icon: IconName; label: string; value: string | number; note?: string }) {
  const body = (
    <>
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-step--1 font-semibold uppercase tracking-wide text-ink-soft">
          <Icon name={icon} size={18} />
          {label}
        </p>
        <p className="mt-1 font-serif text-step-3 font-semibold tabular-nums" data-testid={`tile-${label}`}>
          {value}
        </p>
        {note ? <p className="text-step--1 text-ink-soft">{note}</p> : null}
      </div>
    </>
  );
  return href ? (
    <Link href={href} className="v2-focus v2-state stf-tile block rounded-t-lg border border-line bg-surface-raised p-4 no-underline" style={{ textDecoration: 'none' }}>
      {body}
    </Link>
  ) : (
    <Card>{body}</Card>
  );
}

export default function SchoolDashboard() {
  const [classCount, setClassCount] = useState<number | null>(null);
  const [inviteCount, setInviteCount] = useState<number | null>(null);

  useEffect(() => {
    schoolClassService.list().then((c) => setClassCount(c.length)).catch(() => setClassCount(null));
    schoolInviteService.list().then((i) => setInviteCount(i.length)).catch(() => setInviteCount(null));
  }, []);

  return (
    <>
      <div>
        <p className="text-step--1 font-semibold uppercase tracking-wide text-ink-soft">Overview</p>
        <h1 className="font-serif text-step-3 font-semibold">School administration</h1>
        <p className="mt-1 text-ink-soft">Manage your classes, teachers and papers.</p>
      </div>
      <div className="stf-grid">
        <Tile href="/school/classes" icon="people" label="Classes" value={classCount ?? '–'} />
        <Tile href="/school/teachers" icon="user" label="Teacher invites" value={inviteCount ?? '–'} />
        <Tile href="/school/papers" icon="doc" label="Papers" value="Open" note="Papers your teachers set" />
      </div>
    </>
  );
}
