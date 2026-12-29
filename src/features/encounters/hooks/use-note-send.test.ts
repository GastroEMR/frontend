import { describe, expect, it } from 'vitest';
import { SAMPLE_PRESCRIPTIONS, SAMPLE_RECEIVERS } from '../data/note-send-data';
import { addressOf, HAS_NOTE_SEND, startChoice, prescriptionLock, receiversFor, sendLock, sentLabel, type SendChoice } from './use-note-send';

const note: SendChoice = { what: 'note', how: 'fax', receiver: 'referrer', to: '(555) 555-0510', prescriptions: [] };
const rx: SendChoice = { what: 'prescription', how: 'fax', receiver: 'pharmacy', to: '(555) 555-0190', prescriptions: ['omeprazole'] };

describe('sending from the note design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_NOTE_SEND).toBe(false);
  });

  it('never sends an unsigned note', () => {
    expect(sendLock(note, false)).toBe('Sign the note first. An unsigned note cannot be sent.');
    expect(sendLock(note, true)).toBe('');
  });

  it('offers a note to clinicians and a prescription to pharmacies only', () => {
    expect(receiversFor('note', 'fax').map(({ id }) => id)).toEqual(['referrer', 'pcp']);
    expect(receiversFor('note', 'email').map(({ id }) => id)).toEqual(['referrer']);
    expect(receiversFor('prescription', 'fax').map(({ id }) => id)).toEqual(['pharmacy']);
  });

  it('fills the address of the receiver for the way it is sent', () => {
    expect(addressOf(SAMPLE_RECEIVERS[0], 'email')).toBe('referrals@lakeside.example');
    expect(addressOf(SAMPLE_RECEIVERS[1], 'email')).toBe('');
    expect(addressOf(undefined, 'fax')).toBe('');
  });

  it('checks the fax number and the email', () => {
    expect(sendLock({ ...note, to: ' ' }, true)).toBe('Fax Number is required.');
    expect(sendLock({ ...note, to: '555-01' }, true)).toBe('Enter a valid Fax Number.');
    expect(sendLock({ ...note, how: 'email', to: 'front desk' }, true)).toBe('Enter a valid Email.');
    expect(sendLock({ ...note, how: 'email', to: 'referrals@lakeside.example' }, true)).toBe('');
  });

  it('needs a prescription, and sends it by fax only', () => {
    expect(sendLock(rx, true)).toBe('');
    expect(sendLock({ ...rx, prescriptions: [] }, true)).toBe('Select at least one prescription.');
    expect(sendLock({ ...rx, how: 'email', to: 'rx@pharmacy.example' }, true)).toBe('A prescription goes to the pharmacy by fax only.');
  });

  it('never faxes a controlled substance', () => {
    const controlled = SAMPLE_PRESCRIPTIONS.find(({ controlled: schedule }) => schedule)!;
    expect(prescriptionLock(controlled)).toContain('controlled substance (Schedule V)');
    expect(sendLock({ ...rx, prescriptions: ['omeprazole', controlled.id] }, true)).toBe(prescriptionLock(controlled));
    expect(prescriptionLock(SAMPLE_PRESCRIPTIONS[0])).toBe('');
  });

  it('says what went where', () => {
    expect(sentLabel(note)).toBe('Signed visit note by fax to Dr. Helen Marsh, Lakeside Family Medicine, (555) 555-0510');
    expect(sentLabel({ ...rx, prescriptions: ['omeprazole', 'prep'] })).toBe('2 prescriptions by fax to Demo Corner Pharmacy, (555) 555-0190');
    expect(sentLabel({ ...note, receiver: undefined, to: '5555550123' })).toBe('Signed visit note by fax to 5555550123');
  });

  it('opens addressed to the first receiver it may go to', () => {
    expect(startChoice('note', 'fax')).toEqual(note);
    expect(startChoice('prescription', 'fax', ['omeprazole'])).toEqual(rx);
    expect(startChoice('note', 'email').to).toBe('referrals@lakeside.example');
  });
});
