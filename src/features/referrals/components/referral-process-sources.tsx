import type { IncomingEmail, IncomingFax, IncomingFaxPatient } from '../../../sdk/schemas';
import { getReferralsFaxInboundDocumentsListQueryKey } from '../../../sdk/referrals-fax';
import { getReferralsMailInboundListQueryKey } from '../../../sdk/referrals-mail';
import { emailAttachmentUrl, type useEmailActions } from '../hooks/use-referral-emails';
import { entryPages, type useFaxActions } from '../hooks/use-referral-faxes';
import ReferralEmailContent from './referral-email-content';
import { FaxDocument } from './referral-fax-pane';
import type { ProcessSource } from './referral-process';

/** The patients a read found, or why there are none to process. */
function patientsOf<T>(read: { ocr_status: string; ocr_error: string; patients: readonly T[] }, noun: string) {
  if (read.ocr_status !== 'DONE') throw new Error(read.ocr_error || `The ${noun} could not be read.`);
  if (!read.patients.length) throw new Error(`No patient was found in this ${noun}.`);
  return read.patients;
}

/** Process document over a fax: OCR the PDF, show the entry's pages beside the form. */
export function faxProcessSource(
  fax: IncomingFax,
  actions: ReturnType<typeof useFaxActions>,
  onError: (message: string) => void,
): ProcessSource {
  let entries: readonly IncomingFaxPatient[] = fax.patients;
  const report = (action: (uuid: string) => Promise<void>) => () => void action(fax.uuid).catch(() => onError('Could not open the fax.'));
  return {
    uuid: fax.uuid,
    listKey: getReferralsFaxInboundDocumentsListQueryKey(),
    read: () =>
      actions.readText(fax.uuid).then((read) => (entries = patientsOf(read, 'fax'))),
    link: (entryUuid, patientUuid) => actions.link(fax.uuid, entryUuid, patientUuid).then((r) => r.data),
    document: (entry) => {
      const { first, last } = entryPages(fax, entries.find((e) => e.uuid === entry?.uuid) ?? null);
      return (
        <FaxDocument key={`${first}-${last}`} fax={fax} first={first} last={last} busy={false} onDownload={report(actions.download)} onPrint={report(actions.openForPrint)} />
      );
    },
  };
}

/** Process document over an email: read the text and any PDF attached; the message stays beside the form. */
export function emailProcessSource(
  email: IncomingEmail,
  actions: ReturnType<typeof useEmailActions>,
  onError: (message: string) => void,
): ProcessSource {
  return {
    uuid: email.uuid,
    listKey: getReferralsMailInboundListQueryKey(),
    read: () =>
      actions.readText(email.uuid).then((read) => patientsOf(read, 'email')),
    link: (entryUuid, patientUuid) => actions.link(email.uuid, entryUuid, patientUuid),
    document: () => (
      <ReferralEmailContent
        subject={email.subject}
        text={email.text}
        attachments={email.attachments}
        contentUrl={(index) => emailAttachmentUrl(email.uuid, index)}
        onError={onError}
      />
    ),
  };
}
