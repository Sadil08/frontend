import { describe, expect, it } from 'vitest';
import { isV2FirstRoute } from '../routes';

describe('public content pages drop the old header', () => {
  it('guides and every feature page use the new shell only', () => {
    for (const p of ['/guides', '/guides/how-to-mark-your-own-maths-past-paper', '/features/past-paper-marking', '/features/anything-else', '/guides/']) {
      expect(isV2FirstRoute(p)).toBe(true);
    }
  });
  it('does not catch look-alike paths', () => {
    expect(isV2FirstRoute('/guidesx')).toBe(false);
    expect(isV2FirstRoute('/start')).toBe(false);
  });
});
