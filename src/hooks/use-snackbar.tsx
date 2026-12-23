import { useCallback, useState } from 'react';
import { ACCESS_DENIED_MESSAGE } from '../api/client';
import CommonSnackbar, {
  type SnackbarStatus,
} from '../components/common/common-snackbar/common-snackbar';

interface SnackbarState {
  /* Bumped per call so the toast remounts: its 6 s drain only runs from mount,
     and a second message inside that window used to die at the first's deadline. */
  id: number;
  isOpen: boolean;
  message: string;
  status: SnackbarStatus;
}

/**
 * Small helper for one-off toasts via the shared `CommonSnackbar`.
 *
 * `showSuccess` / `showError` are the two most screens raise; `showInfo` is a
 * hint that is not a result ("Choose Save as PDF…"), `showWarning` a result
 * that only partly worked ("Signed, but filing the PDF failed").
 *
 * STATE IS PER CALL SITE, not a context: whoever calls this must render the
 * `snackbar` it returns. A hook that calls it and keeps `snackbar` to itself
 * raises messages onto an element nobody draws — take `showSuccess`/`showError`
 * from the page instead.
 */
export function useSnackbar() {
  const [state, setState] = useState<SnackbarState>({
    id: 0,
    isOpen: false,
    message: '',
    status: 'success',
  });

  const showSuccess = useCallback((message: string) => {
    setState((prev) => ({ id: prev.id + 1, isOpen: true, message, status: 'success' }));
  }, []);

  const showError = useCallback((message: string) => {
    // A role refusal already has the centred "Access Denied" dialog; the same
    // sentence again in a corner toast would only be noise.
    if (message === ACCESS_DENIED_MESSAGE) return;
    setState((prev) => ({ id: prev.id + 1, isOpen: true, message, status: 'error' }));
  }, []);

  const showInfo = useCallback((message: string) => {
    setState((prev) => ({ id: prev.id + 1, isOpen: true, message, status: 'info' }));
  }, []);

  const showWarning = useCallback((message: string) => {
    setState((prev) => ({ id: prev.id + 1, isOpen: true, message, status: 'warning' }));
  }, []);

  const close = useCallback(() => {
    setState((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const snackbar = (
    <CommonSnackbar
      key={state.id}
      isOpen={state.isOpen}
      message={state.message}
      status={state.status}
      onClose={close}
    />
  );

  return { showSuccess, showError, showInfo, showWarning, snackbar };
}
