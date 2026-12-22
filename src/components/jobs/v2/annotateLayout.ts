/**
 * Vertical positions for the marks in the margin of a piece of work. `centres` are where each mark would like to be
 * (px from the top of the image); marks keep their order, are at least `gap` apart, and stay inside [0, height].
 * Returns the adjusted centres in the same order as the input.
 */
export function stackCentres(centres: number[], gap: number, height: number): number[] {
  const order = centres.map((c, i) => ({ c, i })).sort((a, b) => a.c - b.c || a.i - b.i);
  const half = gap / 2;
  const placed: number[] = [];
  let prev = -Infinity;
  for (const o of order) {
    const y = Math.max(o.c, prev + gap, half);
    placed.push(y);
    prev = y;
  }
  // too close to the bottom: pull each mark up from the last one, keeping the gap, then make sure none sits above the top
  const limit = Math.max(half, height - half);
  for (let k = placed.length - 1; k >= 0; k--) {
    placed[k] = Math.min(placed[k], k === placed.length - 1 ? limit : placed[k + 1] - gap);
  }
  let top = half - gap;
  for (let k = 0; k < placed.length; k++) {
    placed[k] = Math.max(placed[k], top + gap);
    top = placed[k];
  }
  const out = new Array<number>(centres.length);
  order.forEach((o, k) => {
    out[o.i] = placed[k];
  });
  return out;
}

/** Centre of a box ([yMin, xMin, yMax, xMax], 0 to 1000) as a fraction of the image height. */
export const boxCentreY = (box: [number, number, number, number]): number => (box[0] + box[2]) / 2 / 1000;
