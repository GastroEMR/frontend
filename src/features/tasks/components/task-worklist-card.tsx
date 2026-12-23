import { useEffect, type ReactNode } from 'react';
import { Box } from '@mui/material';
import { worklistCardSx } from './task-detail-panel-styles';

export interface TaskWorklistCardProps {
  /** The table (with its paginator). */
  table: ReactNode;
  /** The docked pane; null when no task is open. */
  pane: ReactNode | null;
  onClose: () => void;
}

/**
 * The table region that splits into `table | pane` when a task is open, the
 * way Jira docks an issue beside its list. Escape closes the pane unless a
 * dialog or menu is up.
 */
export default function TaskWorklistCard({ table, pane, onClose }: TaskWorklistCardProps) {
  const open = pane !== null;
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.querySelector('[role="dialog"], [role="menu"]')) return;
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <Box sx={worklistCardSx(open)}>
      <Box sx={{ minWidth: 0, minHeight: 0, height: '100%' }}>{table}</Box>
      {open && pane}
    </Box>
  );
}
