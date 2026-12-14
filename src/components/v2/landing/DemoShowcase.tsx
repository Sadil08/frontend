import { DEMOS_HEAD } from '@/content/marketing';
import DemoCard from './DemoCard';

/** All three at once, so a visitor who only scrolls still sees the whole product. The note has the most to show, so it is widest. */
export default function DemoShowcase() {
  return (
    <>
      <ul className="m-0 grid list-none gap-10 p-0 lg:grid-cols-2 lg:gap-x-6">
        <li className="min-w-0 lg:col-span-2">
          <DemoCard id="notes" wide linked />
        </li>
        <li className="demo-fan-paper min-w-0">
          <DemoCard id="paper" linked />
        </li>
        <li className="min-w-0">
          <DemoCard id="video" linked />
        </li>
      </ul>
      <p className="mt-4 text-step--1 text-ink-soft">{DEMOS_HEAD.costNote}</p>
    </>
  );
}
