import { useRef, useState } from 'react';
import { downloadBlob, viewPdf } from '../../../lib/download';
import { MSG } from '../constants/messages';

export type PdfAction = 'print' | 'view' | 'download';

/** "Pre-op history and physical — MRN 00042.pdf" → "pre-op-history-and-physical-00042.pdf": one naming rule for every encounter PDF. */
export const pdfFileName = (title: string, mrn: string) =>
  `${`${title} ${mrn}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}.pdf`;

/**
 * A print sheet mounted for one job: `make(job)` mounts it and resolves with the PDF its `onDone` hands back.
 * Render `{job && <Sheet job={job} onDone={done} />}`.
 */
export function useSheetJob<T>() {
  const [job, setJob] = useState<T | null>(null);
  const resolve = useRef<((pdf: Blob | null) => void) | null>(null);
  const make = (next: T) => new Promise<Blob | null>((r) => { resolve.current = r; setJob(next); });
  const done = (pdf: Blob | null) => { setJob(null); resolve.current?.(pdf); resolve.current = null; };
  return { job, make, done };
}

/**
 * Print / View / Download of a generated PDF — the three buttons every encounter frame carries. `action` says
 * which one is building (the frame shows it on that button only).
 */
export function usePdfActions({ onSuccess, onError }: { onSuccess: (m: string) => void; onError: (m: string) => void }) {
  const [action, setAction] = useState<PdfAction | null>(null);
  const run = async (kind: PdfAction, make: () => Promise<Blob | null>, fileName: string) => {
    setAction(kind);
    try {
      const pdf = await make();
      if (!pdf) { onError(MSG.pdfFailed); return; }
      if (kind === 'print') (await import('../../../lib/print-to-pdf')).printPdfBlob(pdf);
      else if (kind === 'view') viewPdf(pdf, fileName.replace(/\.pdf$/i, ''));
      else { downloadBlob(fileName, pdf); onSuccess(MSG.pdfDownloaded); }
    } finally { setAction(null); }
  };
  return { action, run };
}
