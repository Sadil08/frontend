import { describe, expect, it } from 'vitest';
import { isV2FirstRoute } from '../routes';

describe('/try', () => {
  it('uses the public shell, so the old header is not drawn on top of it', () => {
    expect(isV2FirstRoute('/try')).toBe(true);
  });
});
