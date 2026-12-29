import { useQueryClient } from '@tanstack/react-query';
import { documentBlobQuery, documentSignedUrlQuery } from '../../../components/common';
import { printPdfBlob } from '../../../lib/print-to-pdf';
import { detectTimezone } from '../../../lib/timezones';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import type {
  IncomingFax,
  IncomingFaxForward,
  IncomingFaxPatient,
  SRFaxSyncResult,
  ReferralsFaxInboundDocumentsListParams as ListParams,
} from '../../../sdk/schemas';
import {
  getReferralsFaxInboundDocumentsContentRetrieveUrl,
  getReferralsFaxInboundDocumentsListQueryKey,
  referralsFaxInboundDocumentsList,
  useReferralsFaxInboundDocumentsForwardCreate,
  useReferralsFaxInboundDocumentsOcrCreate,
  useReferralsFaxInboundDocumentsPatientsPartialUpdate,
  useReferralsFaxInboundDocumentsRejectCreate,
  useReferralsFaxInboundDocumentsReadCreate,
  useReferralsFaxInboundDocumentsSyncCreate,
} from '../../../sdk/referrals-fax';
import type { BadgeTone, OcrField } from '../types';
import { listParams, rangeParams, usePagedList, type DateRange } from './use-paged-list';

/** The fax's document endpoint — the only address its bytes are read through. */
export const faxContentUrl = (uuid: string) => getReferralsFaxInboundDocumentsContentRetrieveUrl(uuid);

/** What the fax is called on screen: SRFax's file name, else its id. */
export const faxName = (fax: Pick<IncomingFax, 'original_file_name' | 'srfax_fax_id'>) =>
  fax.original_file_name || `Fax ${fax.srfax_fax_id}`;

export const isStored = (fax: Pick<IncomingFax, 'status'>) => fax.status === 'COMPLETED';

/** What OCR read off the fax (`srfax/ocr.py`); empty until it has run. */
export interface FaxExtract {
  fields: Partial<Record<string, OcrField>>;
  documents: string[];
  urgent: boolean;
}

export function faxExtract(entry: Pick<IncomingFaxPatient, 'extracted'> | null): FaxExtract {
  const raw = (entry?.extracted ?? {}) as Partial<FaxExtract>;
  return { fields: raw.fields ?? {}, documents: raw.documents ?? [], urgent: Boolean(raw.urgent) };
}

/** Whose referral it is: the linked chart, else the name OCR read, else nobody yet. */
export function faxPatientName(entry: Pick<IncomingFaxPatient, 'patient_name' | 'extracted'> | null): string {
  if (entry?.patient_name) return entry.patient_name;
  const { fields } = faxExtract(entry);
  return [fields.firstName?.value, fields.lastName?.value].filter(Boolean).join(' ');
}

/** Every patient named in the fax, in page order — filed chart names, else what OCR read. */
export const faxPatientNames = (fax: Pick<IncomingFax, 'patients'>): string[] =>
  fax.patients.map((entry) => faxPatientName(entry)).filter(Boolean);

/** One patient's pages in the fax PDF (1-based, inclusive); the whole fax without one. */
export function entryPages(fax: Pick<IncomingFax, 'page_count'>, entry: Pick<IncomingFaxPatient, 'first_page' | 'last_page'> | null) {
  const total = Math.max(1, fax.page_count ?? 1);
  const first = Math.min(entry?.first_page ?? 1, total);
  return { first, last: Math.max(first, Math.min(entry?.last_page ?? total, total)) };
}

export const isDecided = (entry: Pick<IncomingFaxPatient, 'patient' | 'rejected_at'>) =>
  Boolean(entry.patient || entry.rejected_at);

/**
 * The badge a fax wears: where it is in the pipeline until stored, then how
 * far the desk has got with the patients in it.
 */
export function faxBadge(
  fax: Pick<IncomingFax, 'status'> & { patients: readonly Pick<IncomingFaxPatient, 'patient' | 'rejected_at'>[] },
): { label: string; tone: BadgeTone } {
  switch (fax.status) {
    case 'FAILED':
      return { label: 'Failed', tone: 'critical' };
    case 'REJECTED':
      return { label: 'Rejected', tone: 'warning' };
    case 'COMPLETED':
      break;
    default:
      return { label: 'Fetching', tone: 'neutral' };
  }
  const total = fax.patients.length;
  const decided = fax.patients.filter(isDecided).length;
  if (!total || !decided) return { label: 'New', tone: 'info' };
  if (decided < total) return { label: `${decided} of ${total} done`, tone: 'warning' };
  return fax.patients.some((entry) => entry.patient)
    ? { label: 'Converted', tone: 'success' }
    : { label: 'Rejected', tone: 'critical' };
}

/**
 * Quick views over the fax queue — each one a server filter, so paging stays honest. `approval` to `filtered`
 * belong to the fax agent (`use-fax-agent.ts`) and the last three to the fax desk (`use-fax-desk.ts`): designs on
 * the dummy data, never sent.
 */
export type FaxView = 'all' | 'unread' | 'unassigned' | 'attention' | 'approval' | 'alone' | 'person' | 'filtered' | 'mine' | 'dueToday' | 'nobody';

export const FAX_VIEWS: { id: FaxView; label: string; params: ListParams }[] = [
  { id: 'all', label: 'All', params: {} },
  { id: 'unread', label: 'Unread', params: { unread: true } },
  { id: 'unassigned', label: 'Unassigned', params: { status: 'COMPLETED', unassigned: true } },
  { id: 'attention', label: 'Needs attention', params: { status: 'RECEIVED,PROCESSING,FAILED,REJECTED' } },
];

const LIST_KEY = getReferralsFaxInboundDocumentsListQueryKey();

/** Document In → Fax: SRFax faxes, newest first, a page at a time. */
/** The Status filter: the badge labels `faxBadge` gives, each a server `state`. */
export const FAX_STATES = [
  { value: 'new', label: 'New' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'converted', label: 'Converted' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'fetching', label: 'Fetching' },
  { value: 'failed', label: 'Failed' },
] as const;

export function useReferralFaxes(search: string, view: FaxView, range: DateRange, state: string, enabled = true) {
  const params = { ...listParams(search, FAX_VIEWS, view), ...rangeParams(range, 'received'), ...(state ? { state } : {}) };
  return usePagedList(getReferralsFaxInboundDocumentsListQueryKey(params), referralsFaxInboundDocumentsList, params, enabled);
}

/** The toast after a sync: what arrived, anything that did not make it into the queue, and the outbox. */
export function syncMessage(r: SRFaxSyncResult): string {
  const outbox = r.outbox
    ? [r.outbox.sent && `${r.outbox.sent} sent`, r.outbox.failed && `${r.outbox.failed} failed`, r.outbox.discovered && `${r.outbox.discovered} new`]
        .filter(Boolean)
        .join(', ')
    : '';
  const tail = outbox ? ` Outbox: ${outbox}.` : '';
  if (r.received === 0 && r.stored === 0) return `No new faxes on SRFax today.${tail}`;
  const parts = [`${r.stored} fax${r.stored === 1 ? '' : 'es'} added`];
  if (r.rejected) parts.push(`${r.rejected} rejected`);
  if (r.retrying) parts.push(`${r.retrying} will retry`);
  if (r.failed) parts.push(`${r.failed} failed`);
  return `Fax sync complete — ${parts.join(', ')}.${tail}`;
}

/** Sync the SRFax inbox, link/unlink a patient, read/unread, reject (all refresh the queue), download the PDF. */
export function useFaxActions() {
  const queryClient = useQueryClient();
  const link = useInvalidatingMutation(useReferralsFaxInboundDocumentsPatientsPartialUpdate, LIST_KEY);
  const sync = useInvalidatingMutation(useReferralsFaxInboundDocumentsSyncCreate, LIST_KEY);
  const forward = useInvalidatingMutation(useReferralsFaxInboundDocumentsForwardCreate, LIST_KEY);
  const ocr = useInvalidatingMutation(useReferralsFaxInboundDocumentsOcrCreate, LIST_KEY);
  const read = useInvalidatingMutation(useReferralsFaxInboundDocumentsReadCreate, LIST_KEY);
  const reject = useInvalidatingMutation(useReferralsFaxInboundDocumentsRejectCreate, LIST_KEY);
  return {
    /** Today so far, in the browser's timezone. */
    // A Sync covers midnight today on the app's clock up to now.
    sync: () => sync.mutateAsync({ data: { timezone: detectTimezone() } }).then((response) => response.data),
    isSyncing: sync.isPending,
    /** File one patient's referral in the fax to a chart, or unlink it. */
    link: (faxUuid: string, entryUuid: string, patient: string | null) =>
      link.mutateAsync({ faxUuid, entryUuid, data: { patient } }),
    isLinking: link.isPending,
    /** Run OCR now (a fax already read comes straight back) → the fax with `extracted`. */
    readText: (faxUuid: string) => ocr.mutateAsync({ faxUuid }).then((response) => response.data),
    /** Practice-wide, like a shared inbox: read for everyone once anyone opens it. */
    markRead: (faxUuid: string, isRead: boolean) => read.mutateAsync({ faxUuid, data: { read: isRead } }),
    /** Reject the fax: every patient in it not filed yet — and, when asked, fax the sender a notice. The fax stays in the queue. */
    reject: (faxUuid: string, reason: string, note: string, notifySender: boolean) =>
      reject.mutateAsync({ faxUuid, data: { reason, note, notify_sender: notifySender } }).then((response) => response.data),
    /** Send the fax on to another number through SRFax. */
    forward: (faxUuid: string, data: IncomingFaxForward) => forward.mutateAsync({ faxUuid, data }),
    isForwarding: forward.isPending,
    /** A signed URL that saves the PDF; the browser downloads it natively. */
    download: (faxUuid: string) =>
      queryClient.fetchQuery(documentSignedUrlQuery(faxContentUrl(faxUuid))).then(({ url }) => window.location.assign(url)),
    /** The PDF in a new tab — the browser's viewer prints it (the frame is another origin). */
    /** The browser's print dialog, on this screen, for the fax PDF — the same cached bytes the viewer shows. */
    openForPrint: (faxUuid: string) =>
      queryClient
        .fetchQuery(documentBlobQuery(faxContentUrl(faxUuid)))
        .then((blob) => printPdfBlob(blob, `fax-${faxUuid}`)),
  };
}
