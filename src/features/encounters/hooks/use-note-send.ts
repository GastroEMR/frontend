import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { isEmail, isPhone } from '../../../lib/field-schemas';
import { SAMPLE_PRESCRIPTIONS, SAMPLE_RECEIVERS, type SendReceiver, type VisitPrescription } from '../data/note-send-data';

/** Compared inline so a build on the real API drops the design: nothing there sends a note from the note. */
export const HAS_NOTE_SEND = import.meta.env.VITE_USE_DUMMY_DATA === 'true';

export type SendWhat = 'note' | 'prescription';
export type SendHow = 'fax' | 'email';

export interface SendChoice {
  what: SendWhat;
  how: SendHow;
  /** A receiver's id, or nothing while the address is typed by hand. */
  receiver?: string;
  /** A fax number or an email address. */
  to: string;
  /** The prescriptions to send. Unused for a note. */
  prescriptions: string[];
}

/** One thing that left from this note. */
export interface SentItem extends SendChoice {
  id: string;
  label: string;
  sentAt: string;
}

/** A prescription goes to a pharmacy and only by fax; a note goes to anyone but a pharmacy. */
export const receiversFor = (what: SendWhat, how: SendHow, receivers: SendReceiver[] = SAMPLE_RECEIVERS) =>
  receivers.filter(({ role, email }) => (what === 'prescription' ? role === 'Pharmacy' : role !== 'Pharmacy' && (how === 'fax' || Boolean(email))));

export const addressOf = (receiver: SendReceiver | undefined, how: SendHow) => (how === 'fax' ? receiver?.fax : receiver?.email) ?? '';

/** Why a prescription cannot be chosen, or nothing. */
export const prescriptionLock = ({ name, controlled }: VisitPrescription) =>
  (controlled ? `${name} is a controlled substance (${controlled}). It cannot go by fax from here. Send it by electronic prescribing.` : '');

/** What is wrong with the fax number or the email, or nothing. */
export function addressLock({ how, to }: Pick<SendChoice, 'how' | 'to'>): string {
  if (!to.trim()) return how === 'fax' ? 'Fax Number is required.' : 'Email is required.';
  if (how === 'fax') return isPhone(to) ? '' : 'Enter a valid Fax Number.';
  return isEmail(to) ? '' : 'Enter a valid Email.';
}

/** A choice of what and how, addressed to the first receiver it may go to. */
export function startChoice(what: SendWhat, how: SendHow, prescriptions: string[] = []): SendChoice {
  const [first] = receiversFor(what, how);
  return { what, how, receiver: first?.id, to: addressOf(first, how), prescriptions };
}

/** Why this cannot be sent, or nothing. `signed` is the note's own state: an unsigned note never leaves. */
export function sendLock(choice: SendChoice, signed: boolean, prescriptions: VisitPrescription[] = SAMPLE_PRESCRIPTIONS): string {
  if (!signed) return 'Sign the note first. An unsigned note cannot be sent.';
  if (choice.what === 'prescription') {
    if (choice.how !== 'fax') return 'A prescription goes to the pharmacy by fax only.';
    const chosen = prescriptions.filter(({ id }) => choice.prescriptions.includes(id));
    if (!chosen.length) return 'Select at least one prescription.';
    const blocked = chosen.find(prescriptionLock);
    if (blocked) return prescriptionLock(blocked);
  }
  return addressLock(choice);
}

/** What the history line and the message say was sent. */
export function sentLabel(choice: SendChoice, receivers: SendReceiver[] = SAMPLE_RECEIVERS): string {
  const what = choice.what === 'note' ? 'Signed visit note' : `${choice.prescriptions.length} prescription${choice.prescriptions.length === 1 ? '' : 's'}`;
  const who = receivers.find(({ id }) => id === choice.receiver)?.name;
  return `${what} by ${choice.how} to ${who ? `${who}, ` : ''}${choice.to}`;
}

// Kept for the session, by note: leaving the page and coming back shows what was sent.
let kept: Record<string, SentItem[]> = {};

export function useNoteSend(noteKey: string) {
  const [all, setAll] = useState(kept);
  return {
    sent: all[noteKey] ?? [],
    send: (choice: SendChoice): SentItem => {
      const item = { ...choice, id: `${noteKey}-${(kept[noteKey] ?? []).length + 1}`, label: sentLabel(choice), sentAt: dayjs().toISOString() };
      kept = { ...kept, [noteKey]: [item, ...(kept[noteKey] ?? [])] };
      setAll(kept);
      return item;
    },
  };
}
