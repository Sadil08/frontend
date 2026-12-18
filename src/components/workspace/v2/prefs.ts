/** Phones below this page width start a blank answer in Photo or Type instead of Write (UI-PLAN 7.4, S). */
export const PHONE_MAX_WIDTH = 599;

/**
 * Mode for an answer that has nothing saved yet. Wide screens: Write. Phones: the mode the student used last
 * (a remembered Write is honoured too), else Photo.
 */
export function defaultModeFor(width: number, stored: string | null): 'STYLUS' | 'PHOTO' | 'TYPED' {
  if (width > PHONE_MAX_WIDTH) return 'STYLUS';
  return stored === 'STYLUS' || stored === 'PHOTO' || stored === 'TYPED' ? stored : 'PHOTO';
}
