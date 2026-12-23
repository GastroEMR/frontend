import { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Box } from '@mui/material';
import { CommonSnackbar } from '../../../components/common';

interface ToastItem {
  id: number;
  message: string;
  status: 'success' | 'error';
}

/**
 * The Referrals toast region: a fixed column at the bottom left — the same
 * corner and offsets as the house CommonSnackbar everywhere else — where
 * repeated actions STACK their reports instead of overwriting one another.
 * Each toast is the house CommonSnackbar with its own positioning stood down
 * (`inline`) so the column owns the geometry; the column is portalled to
 * `document.body` like the snackbar itself, so no page ancestor can offset it.
 */
const toastRegionSx = {
  position: 'fixed',
  bottom: 24,
  left: 24,
  zIndex: (theme: { zIndex: { snackbar: number } }) => theme.zIndex.snackbar,
  display: 'flex',
  // Newest first in the list, drawn at the bottom: the anchor is the corner.
  flexDirection: 'column-reverse',
  alignItems: 'flex-start',
  gap: '10px',
  pointerEvents: 'none',
  '& > *': { pointerEvents: 'auto' },
} as const;

export function useReferralToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const push = useCallback((message: string, status: 'success' | 'error') => {
    const id = nextId.current++;
    // Newest lands at the anchor point — the bottom corner — and older
    // reports are pushed up out of the way.
    setToasts((prev) => [{ id, message, status }, ...prev]);
  }, []);

  const showSuccess = useCallback((message: string) => push(message, 'success'), [push]);
  const showError = useCallback((message: string) => push(message, 'error'), [push]);
  const remove = useCallback(
    (id: number) => setToasts((prev) => prev.filter((t) => t.id !== id)),
    [],
  );

  const toastRegion = createPortal(
    <Box sx={toastRegionSx}>
      {toasts.map((toast) => (
        <CommonSnackbar
          key={toast.id}
          isOpen
          message={toast.message}
          status={toast.status}
          inline
          onClose={() => remove(toast.id)}
        />
      ))}
    </Box>,
    document.body,
  );

  return { showSuccess, showError, toastRegion };
}
