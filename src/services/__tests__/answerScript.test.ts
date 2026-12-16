import { describe, expect, it } from 'vitest';
import { scriptSummary } from '../answerScriptService';
import { aiMarkCostLine } from '@/components/v2/flow/MarkPanelV2';

describe('scriptSummary', () => {
  it('says what was filled, left alone and not found', () => {
    const t = scriptSummary({ filled: 3, alreadyAnswered: ['1'], notFound: ['4(b)'], creditsCharged: 0 });
    expect(t).toMatch(/filled in 3 answers/);
    expect(t).toMatch(/left 1 alone/);
    expect(t).toMatch(/no answer for 4\(b\)/);
    expect(t).not.toMatch(/AI credits/);
  });
  it('mentions the charge when there was one', () => {
    expect(scriptSummary({ filled: 1, alreadyAnswered: [], notFound: [], creditsCharged: 2.5 })).toMatch(/used 2.5 AI credits/);
  });
});

describe('aiMarkCostLine', () => {
  const price = { mode: 'AI_CREDITS' as const, estimateCredits: 6, holdCredits: 14, aiBalance: 20, paperCredits: 0 };
  it('shows the estimate, the hold and the balance', () => {
    expect(aiMarkCostLine(price)).toMatch(/about 6.0.*never more than 14.0.*You have 20.0/);
  });
  it('warns when the balance does not cover the hold', () => {
    expect(aiMarkCostLine({ ...price, aiBalance: 3 })).toMatch(/not enough/);
  });
});
