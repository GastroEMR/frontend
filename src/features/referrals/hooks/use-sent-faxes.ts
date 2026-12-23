import { useQueryClient } from '@tanstack/react-query';
import { documentBlobQuery, documentSignedUrlQuery } from '../../../components/common';
import { printPdfBlob } from '../../../lib/print-to-pdf';
import type {
  OutboundSyncResult,
  ResendFax,
  OutgoingFax,
  ReferralsFaxOutboundListParams as ListParams,
} from '../../../sdk/schemas';
import {
  getReferralsFaxOutboundContentRetrieveUrl,
  getReferralsFaxOutboundListQueryKey,
  referralsFaxOutboundList,
  useReferralsFaxOutboundResendCreate,
  useReferralsFaxOutboundSyncCreate,
} from '../../../sdk/referrals-fax';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import { detectTimezone } from '../../../lib/timezones';
import { listParams, rangeParams, usePagedList, type DateRange } from './use-paged-list';
import type { BadgeTone } from '../types';

export const sentContentUrl = (uuid: string) => getReferralsFaxOutboundContentRetrieveUrl(uuid);

export type SentView = 'all' | 'queued' | 'sent' | 'failed';

/** Quick views over what left: everything, still dialing, delivered, not delivered. */
export const SENT_VIEWS: { id: SentView; label: string; params: ListParams }[] = [
  { id: 'all', label: 'All', params: {} },
  { id: 'queued', label: 'Queued', params: { status: 'QUEUED' } },
  { id: 'sent', label: 'Sent', params: { status: 'SENT' } },
  { id: 'failed', label: 'Failed', params: { status: 'FAILED' } },
];

/** What kind of fax it is — nouns, never a status word: a failed fax must not also read "Sent". */
export const KIND_LABEL: Record<OutgoingFax['kind'], string> = {
  SEND: 'New fax',
  FORWARD: 'Forward',
  REJECT_NOTICE: 'Rejection notice',
};

/** Queued = SRFax took it and dials on its own schedule; Sent = delivered; Failed carries SRFax's reason. */
export function sentBadge(fax: Pick<OutgoingFax, 'status'>): { label: string; tone: BadgeTone } {
  if (fax.status === 'FAILED') return { label: 'Failed', tone: 'critical' };
  if (fax.status === 'SENT') return { label: 'Sent', tone: 'success' };
  return { label: 'Queued', tone: 'info' };
}

/** The toast after an outbox sync: what moved on, and what SRFax sent that was not listed here. */
export function statusSyncMessage(r: OutboundSyncResult): string {
  const found = r.discovered ? `${r.discovered} new from SRFax` : '';
  if (!r.checked) return found ? `Outbox synced — ${found}.` : 'Outbox synced — nothing queued to check.';
  const parts = [r.sent && `${r.sent} sent`, r.failed && `${r.failed} failed`, r.pending && `${r.pending} still in progress`, found];
  return `Outbox synced — ${parts.filter(Boolean).join(', ')}.`;
}

/** `12125550100` → the 10 digits a person reads. */
export const localNumber = (number: string) => number.replace(/\D/g, '').slice(-10);

/** Document Out → Fax: what left through SRFax, newest first, a page at a time. */
export function useSentFaxes(search: string, view: SentView, range: DateRange, enabled = true) {
  const params = { ...listParams(search, SENT_VIEWS, view), ...rangeParams(range, 'sent') };
  return usePagedList(getReferralsFaxOutboundListQueryKey(params), referralsFaxOutboundList, params, enabled);
}

/** Download / print the PDF as it was sent — print opens the dialog on this screen. */
export function useSentFaxActions() {
  const queryClient = useQueryClient();
  const sync = useInvalidatingMutation(useReferralsFaxOutboundSyncCreate, getReferralsFaxOutboundListQueryKey());
  const resend = useInvalidatingMutation(useReferralsFaxOutboundResendCreate, getReferralsFaxOutboundListQueryKey());
  return {
    /** Reconcile with SRFax's outbox — statuses, and faxes sent outside the app; the list refreshes after. */
    syncStatuses: () => sync.mutateAsync({ data: { timezone: detectTimezone() } }).then((response) => response.data),
    isSyncing: sync.isPending,
    /** Send a failed fax again as a new linked fax; resolves with it. The list refreshes after. */
    resend: (uuid: string, data: ResendFax) => resend.mutateAsync({ uuid, data }).then((response) => response.data),
    isResending: resend.isPending,
    download: (uuid: string) =>
      queryClient.fetchQuery(documentSignedUrlQuery(sentContentUrl(uuid))).then(({ url }) => window.location.assign(url)),
    print: (uuid: string) =>
      queryClient.fetchQuery(documentBlobQuery(sentContentUrl(uuid))).then((blob) => printPdfBlob(blob, `sent-fax-${uuid}`)),
  };
}
