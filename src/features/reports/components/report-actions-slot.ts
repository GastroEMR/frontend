import { createContext } from 'react';

/** The Reports page head's actions box, set by `ReportsPage` once it mounts. */
export const ReportActionsSlot = createContext<HTMLElement | null>(null);
