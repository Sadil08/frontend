/**
 * Screens that hold unsaved work (the answer workspace) "hold" the session: while any hold is active a 401
 * does not hard-navigate to /login and does not discard the token, so in-memory ink and drafts survive.
 * The screen shows its own "sign in again" message and retries once the student signed in (another tab).
 */
let holds = 0;
export function holdSession(): () => void {
  holds += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holds = Math.max(0, holds - 1);
  };
}
export const isSessionHeld = () => holds > 0;
