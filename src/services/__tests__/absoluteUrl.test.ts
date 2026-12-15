import { describe, expect, it } from 'vitest';
import { absoluteUrl } from '../uploadService';

describe('absoluteUrl', () => {
  it('leaves a full address alone and puts a backend path on the backend', () => {
    expect(absoluteUrl('https://s3.example/a?sig=1')).toBe('https://s3.example/a?sig=1');
    expect(absoluteUrl('/api/uploads/x/content?exp=1&sig=2')).toMatch(/^https?:\/\/.+\/api\/uploads\/x\/content\?exp=1&sig=2$/);
    expect(absoluteUrl('api/uploads/x/content')).toMatch(/\/api\/uploads\/x\/content$/);
  });
});
