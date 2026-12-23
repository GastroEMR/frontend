import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSnackbar } from './use-snackbar';

interface NoticeState {
  notice?: string;
  /** How it reads. Success unless the sender says otherwise — a dead link is
   *  not good news, and green is the wrong colour for it. */
  noticeTone?: 'success' | 'error';
}

/**
 * Toast helper for pages that can be *arrived at* with something to say.
 *
 * An action that finishes by redirecting — sign in, sign out, password reset —
 * can't toast its own result: the page unmounts before the snackbar renders. So
 * the action hands the message to its destination through router state:
 *
 *     navigate('/login', { replace: true, state: { notice: 'Signed out.' } })
 *
 * and the destination calls this hook. On top of `useSnackbar` it shows that
 * notice exactly once, then strips it from the history entry so pressing Back
 * doesn't replay a stale message.
 *
 * Returns `showSuccess`/`showError` too, so a page needing both arrival notices
 * and its own toasts only has to call one hook.
 */
export function useNoticeToast() {
  const location = useLocation();
  const navigate = useNavigate();
  const { showSuccess, showError, snackbar } = useSnackbar();

  const state = location.state as NoticeState | null;
  const notice = state?.notice;
  const tone = state?.noticeTone ?? 'success';
  const shown = useRef(false);

  useEffect(() => {
    // Re-armed once the notice is cleared: the layout calling this stays mounted, so the next one must show too.
    if (!notice) { shown.current = false; return; }
    if (shown.current) return;
    shown.current = true;
    (tone === 'error' ? showError : showSuccess)(notice);
    // Clear the notice from this history entry, keeping the rest of its state (a page's `from`). The effect
    // re-runs with `notice` undefined and only re-arms, so this can't loop.
    const rest: Record<string, unknown> = { ...state };
    delete rest.notice;
    delete rest.noticeTone;
    navigate(location.pathname + location.search, { replace: true, state: Object.keys(rest).length ? rest : null });
  }, [notice, tone, state, showSuccess, showError, navigate, location.pathname, location.search]);

  return { showSuccess, showError, snackbar };
}
