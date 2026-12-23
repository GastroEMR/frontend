import { useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ReportActionsSlot } from './report-actions-slot';

/**
 * A report's period, filter, export and print controls. The report owns their
 * state; they render up in the page head, across from the "Reports" title.
 */
export default function ReportHeaderActions({ children }: { children: ReactNode }) {
  const slot = useContext(ReportActionsSlot);
  return slot && createPortal(children, slot);
}
