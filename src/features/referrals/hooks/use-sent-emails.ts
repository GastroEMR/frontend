import type { OutgoingEmail, ReferralsMailOutboundListParams as ListParams } from '../../../sdk/schemas';
import {
  getReferralsMailOutboundAttachmentsContentRetrieveUrl,
  getReferralsMailOutboundListQueryKey,
  referralsMailOutboundList,
} from '../../../sdk/referrals-mail';
import type { BadgeTone } from '../types';
import { listParams, rangeParams, usePagedList, type DateRange } from './use-paged-list';

export const sentEmailAttachmentUrl = (uuid: string, index: number) => getReferralsMailOutboundAttachmentsContentRetrieveUrl(uuid, index);

export type SentEmailView = 'all' | 'sent' | 'failed';

export const SENT_EMAIL_VIEWS: { id: SentEmailView; label: string; params: ListParams }[] = [
  { id: 'all', label: 'All', params: {} },
  { id: 'sent', label: 'Sent', params: { status: 'SENT' } },
  { id: 'failed', label: 'Failed', params: { status: 'FAILED' } },
];

/** What kind of email it is — nouns, never a status word: a failed email must not also read "Sent". */
export const EMAIL_KIND_LABEL: Record<OutgoingEmail['kind'], string> = {
  SEND: 'New email',
  FORWARD: 'Forward',
  REJECT_NOTICE: 'Rejection notice',
};

/** Sent = the email service accepted it; Failed carries its reason. */
export const sentEmailBadge = (email: Pick<OutgoingEmail, 'status'>): { label: string; tone: BadgeTone } =>
  email.status === 'FAILED' ? { label: 'Failed', tone: 'critical' } : { label: 'Sent', tone: 'success' };

/** Document Out → Email: everything sent, newest first, a page at a time. */
export function useSentEmails(search: string, view: SentEmailView, range: DateRange, enabled = true) {
  const params = { ...listParams(search, SENT_EMAIL_VIEWS, view), ...rangeParams(range, 'sent') };
  return usePagedList(getReferralsMailOutboundListQueryKey(params), referralsMailOutboundList, params, enabled);
}
