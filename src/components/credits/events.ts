/** Fired after anything that changes the paper-credit balance (e.g. marking started) so the header chip refetches. */
export const CREDITS_CHANGED = 'edify:credits-changed';
export const notifyCreditsChanged = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CREDITS_CHANGED));
};
