'use client';

/** Answers that students reported in "Ask about this note", newest first. Read-only. */
import { useState } from 'react';
import { adminOpsService, type ChatReport } from '@/services/adminOpsService';
import { formatDateTime } from './format';
import { DataTable, Empty, ErrorBox, Loading, PageHeader, Pager, Panel, useLoad, type Column } from './kit';

const columns: Column<ChatReport>[] = [
  { key: 'time', header: 'Time', primary: true, cell: (r) => formatDateTime(r.createdAt) },
  { key: 'user', header: 'Student', cell: (r) => `user ${r.userId}` },
  { key: 'reason', header: 'What they said', cell: (r) => r.reason || '–', wide: true },
  { key: 'q', header: 'Their question', cell: (r) => <span className="break-words">{r.question}</span>, wide: true },
  { key: 'a', header: 'The answer', cell: (r) => <span className="break-words">{r.answer}</span>, wide: true },
];

export function ChatReportsScreen() {
  const [page, setPage] = useState(0);
  const list = useLoad(() => adminOpsService.chatReports(page, 20), String(page));
  const data = list.data;
  return (
    <>
      <PageHeader eyebrow="Quality" title="Reported answers" />
      <Panel title="Reports" aside={<span className="text-step--1 text-ink-soft">Newest first</span>}>
        {list.error && !data ? <ErrorBox error={list.error} what="the reports" onRetry={list.reload} /> : null}
        {list.loading && !data ? <Loading what="the reports" /> : null}
        {data && data.content.length === 0 ? <Empty title="No reports">When a student reports an answer from the note chat, it appears here.</Empty> : null}
        {data && data.content.length > 0 ? (
          <>
            <DataTable caption="Reported note chat answers" columns={columns} rows={data.content} rowKey={(r) => r.id} />
            <Pager page={page} totalPages={data.totalPages} totalElements={data.totalElements} onPage={setPage} noun="reports" />
          </>
        ) : null}
      </Panel>
    </>
  );
}
