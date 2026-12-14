import { EXAMPLE_REPORT as R } from '@/content/marketing';
import { Chip } from '@/ui/v2/Chip';
import HeroStage from './HeroStage';

/** An illustrative report on the same 3D paper stack as the hero. Static, labelled "Example". */
export default function ReportPreview() {
  return (
    <HeroStage>
      <figure className="m-0" aria-label="Example report">
        <div className="flex flex-col gap-4 rounded-t-lg border border-line-strong bg-paper p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Chip tone="neutral" icon={false}>Example</Chip>
            <p className="m-0 font-serif text-step-4 font-bold text-ink">
              {R.score} <span className="text-step-1 text-ink-soft">/ {R.outOf}</span>
            </p>
          </div>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {R.bars.map((b) => (
              <li key={b.label}>
                <p className="m-0 flex justify-between gap-3 text-step--1 font-semibold text-ink-soft">
                  <span>{b.label}</span>
                  <span>{b.got} of {b.of}</span>
                </p>
                <span className="mt-1 block h-3 overflow-hidden rounded-t-pill bg-surface-sunken" aria-hidden="true">
                  <span className="bar3d block h-full rounded-t-pill bg-accent" style={{ width: `${Math.round((b.got / b.of) * 100)}%` }} />
                </span>
              </li>
            ))}
          </ul>
          <div className="border-t border-line pt-3">
            <h3 className="font-serif text-step-1 font-semibold text-ink">Practise next</h3>
            <ol className="mt-1 list-decimal space-y-1 pl-5 text-step-0 text-ink">
              {R.next.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ol>
          </div>
        </div>
      </figure>
    </HeroStage>
  );
}
