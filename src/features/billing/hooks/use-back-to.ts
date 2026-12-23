import { useLocation } from 'react-router-dom';

/** Router state a screen outside Billing hands over when it opens an invoice or claim: where Back returns. */
export interface BackToState {
  backTo?: string;
  /** Open the claim already in Edit (the claims list's Fix Errors). */
  edit?: boolean;
}

/**
 * Back for a Billing record page: to the screen that opened it (the patient chart's Billing tab) when it said
 * so, else to the Billing tab it belongs to. `keep` is the state to pass on when the page moves within itself
 * (View → Edit → View), so Back still knows where to go.
 */
export function useBackTo(fallback: string) {
  const backTo = (useLocation().state as BackToState | null)?.backTo;
  return { to: backTo ?? fallback, keep: backTo ? { backTo } : undefined };
}
