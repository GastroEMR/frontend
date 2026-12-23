import { useQueryClient } from '@tanstack/react-query';
import { documentSignedUrlQuery } from '../../../components/common';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import type { IncomingEmail, IncomingEmailForward, IncomingEmailPatient, ReferralsMailInboundListParams as ListParams } from '../../../sdk/schemas';
import {
  getReferralsMailInboundAttachmentsContentRetrieveUrl,
  getReferralsMailInboundListQueryKey,
  referralsMailInboundList,
  useReferralsMailInboundForwardCreate,
  useReferralsMailInboundOcrCreate,
  useReferralsMailInboundPatientsPartialUpdate,
  useReferralsMailInboundReadCreate,
  useReferralsMailInboundRejectCreate,
} from '../../../sdk/referrals-mail';
import type { BadgeTone } from '../types';
import { faxPatientName, isDecided } from './use-referral-faxes';
import { listParams, usePagedList, rangeParams, type DateRange } from './use-paged-list';

/** An attachment's bytes are only read through this address. */
export const emailAttachmentUrl = (uuid: string, index: number) => getReferralsMailInboundAttachmentsContentRetrieveUrl(uuid, index);

/** Who it is from, as a person reads it. */
export const emailSender = (email: Pick<IncomingEmail, 'from_name' | 'from_email'>) =>
  email.from_name || email.from_email || 'Unknown sender';

/** Every patient named in the email, in order — filed chart names, else what was read. */
export const emailPatientNames = (email: Pick<IncomingEmail, 'patients'>): string[] =>
  email.patients.map((entry) => faxPatientName(entry)).filter(Boolean);

/** Rejected, converted, forwarded on, or still new — what the desk has done with it. */
export function emailBadge(
  email: Pick<IncomingEmail, 'rejected_at' | 'outgoing'> & { patients: readonly Pick<IncomingEmailPatient, 'patient' | 'rejected_at'>[] },
): { label: string; tone: BadgeTone } {
  if (email.rejected_at) return { label: 'Rejected', tone: 'critical' };
  const total = email.patients.length;
  const decided = email.patients.filter(isDecided).length;
  if (total && decided && decided < total) return { label: `${decided} of ${total} done`, tone: 'warning' };
  if (total && email.patients.every((entry) => entry.patient)) return { label: 'Converted', tone: 'success' };
  if (email.outgoing.some((row) => row.kind === 'FORWARD' && row.status === 'SENT')) return { label: 'Forwarded', tone: 'success' };
  return { label: 'New', tone: 'info' };
}

export type EmailView = 'all' | 'unread' | 'unassigned' | 'rejected';

export const EMAIL_VIEWS: { id: EmailView; label: string; params: ListParams }[] = [
  { id: 'all', label: 'All', params: {} },
  { id: 'unread', label: 'Unread', params: { unread: true } },
  { id: 'unassigned', label: 'Unassigned', params: { unassigned: true } },
  { id: 'rejected', label: 'Rejected', params: { rejected: true } },
];

const LIST_KEY = getReferralsMailInboundListQueryKey();

/** Document In → Email: what Resend delivered to the referrals address, newest first, a page at a time. */
/** The Status filter: the badge labels `emailBadge` gives, each a server `state`. */
export const EMAIL_STATES = [
  { value: 'new', label: 'New' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'converted', label: 'Converted' },
  { value: 'forwarded', label: 'Forwarded' },
  { value: 'rejected', label: 'Rejected' },
] as const;

export function useReferralEmails(search: string, view: EmailView, state: string, range: DateRange, enabled = true) {
  const params = { ...listParams(search, EMAIL_VIEWS, view), ...rangeParams(range, 'received'), ...(state ? { state } : {}) };
  return usePagedList(getReferralsMailInboundListQueryKey(params), referralsMailInboundList, params, enabled);
}

/** Read/unread, reject (with an optional notice to the sender), forward; each refreshes the queue. */
export function useEmailActions() {
  const queryClient = useQueryClient();
  const read = useInvalidatingMutation(useReferralsMailInboundReadCreate, LIST_KEY);
  const reject = useInvalidatingMutation(useReferralsMailInboundRejectCreate, LIST_KEY);
  const forward = useInvalidatingMutation(useReferralsMailInboundForwardCreate, LIST_KEY);
  const ocr = useInvalidatingMutation(useReferralsMailInboundOcrCreate, LIST_KEY);
  const link = useInvalidatingMutation(useReferralsMailInboundPatientsPartialUpdate, LIST_KEY);
  return {
    /** Read the email for patients now (one already read comes straight back) → the email with `patients`. */
    readText: (uuid: string) => ocr.mutateAsync({ emailUuid: uuid }).then((r) => r.data),
    /** File one patient's referral in the email to a chart, or unlink it. */
    link: (uuid: string, entryUuid: string, patient: string | null) =>
      link.mutateAsync({ emailUuid: uuid, entryUuid, data: { patient } }).then((r) => r.data),
    markRead: (uuid: string, isRead: boolean) => read.mutateAsync({ emailUuid: uuid, data: { read: isRead } }),
    reject: (uuid: string, reason: string, note: string, notifySender: boolean) =>
      reject.mutateAsync({ emailUuid: uuid, data: { reason, note, notify_sender: notifySender } }).then((r) => r.data),
    forward: (uuid: string, data: IncomingEmailForward) => forward.mutateAsync({ emailUuid: uuid, data }).then((r) => r.data),
    isForwarding: forward.isPending,
    /** A signed URL that saves the attachment under its own name. */
    download: (uuid: string, index: number) =>
      queryClient.fetchQuery(documentSignedUrlQuery(emailAttachmentUrl(uuid, index))).then(({ url }) => window.location.assign(url)),
  };
}
