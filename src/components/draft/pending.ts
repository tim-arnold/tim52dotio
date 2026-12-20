/** Class the root layout's head script puts on <html> until drawings settle. See globals.scss. */
export const DRAFT_PENDING = 'draft-pending';

/** Reveals inline drawings hidden by the head script. Safe to call repeatedly. */
export function revealDrafts(): void {
  document.documentElement.classList.remove(DRAFT_PENDING);
}
