import { describe, expect, it, vi } from 'vitest';
import { COMPRESSION_PRESETS, shrinkForUpload } from '@/utils/imageCompressor';

const file = (bytes: number, type = 'image/jpeg') => new File([new Uint8Array(bytes)], 'a', { type });
const returning = (bytes: number) =>
  vi.fn(async () => ({ file: file(bytes), originalSize: 0, compressedSize: bytes, compressionRatio: 0 }));
const shrink = (input: File, compress: ReturnType<typeof returning>) =>
  shrinkForUpload(input, COMPRESSION_PRESETS.ANSWER, compress);

describe('shrinkForUpload', () => {
  it('sends the smaller version of a photo', async () => {
    expect((await shrink(file(8_000), returning(900))).size).toBe(900);
  });

  it('keeps the original when compressing would make it bigger', async () => {
    const original = file(500);
    expect(await shrink(original, returning(900))).toBe(original);
  });

  it('sends the original when the browser cannot read the image', async () => {
    const original = file(8_000, 'image/heic');
    const failing = vi.fn(async () => {
      throw new Error('cannot decode');
    });
    expect(await shrinkForUpload(original, COMPRESSION_PRESETS.ANSWER, failing)).toBe(original);
  });

  it('does not touch files that are not images', async () => {
    const pdf = file(8_000, 'application/pdf');
    const compress = returning(1);
    expect(await shrink(pdf, compress)).toBe(pdf);
    expect(compress).not.toHaveBeenCalled();
  });
});
