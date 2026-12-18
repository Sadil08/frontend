import { Callout } from '@/ui/v2';
import { Panel } from '../kit';

/** The marks on the questions against the paper's total, and what that does to scores. */
export default function MarksSummary({ allocated, total }: { allocated: number; total?: number }) {
  const scale = total && allocated ? ((total / allocated) * 100).toFixed(1) : '';
  const [tone, title, body] = !total
    ? (['caution', 'Total marks not set', 'Set the paper’s total marks in the paper settings. Without it, final scores cannot be worked out.'] as const)
    : allocated === 0
      ? (['info', 'No marks allocated yet', 'Add questions to see how scores will scale.'] as const)
      : allocated === total
        ? (['positive', 'No scaling', 'The questions add up to the paper total, so scores are not scaled.'] as const)
        : ([
            'caution',
            allocated > total ? 'Scores will scale down' : 'Scores will scale up',
            `The questions add up to ${allocated} and the paper total is ${total}, so scores are scaled to ${scale}% of the raw score. Full marks become ${total}/${total}.`,
          ] as const);
  return (
    <Panel title="Marks">
      <p className="mb-2">
        On the questions: <strong>{allocated}</strong>. Paper total: <strong>{total ?? 'not set'}</strong>.
      </p>
      <Callout tone={tone} title={title}>
        {body}
      </Callout>
    </Panel>
  );
}
