import { describe, expect, it } from 'vitest';
import type { IncomingFax, IncomingFaxPatient } from '../../../sdk/schemas';
import { FAX_VIEWS, entryPages, faxBadge, faxPatientName, faxPatientNames, syncMessage } from './use-referral-faxes';

const quiet = { checked: 0, sent: 0, failed: 0, pending: 0, discovered: 0 };
const base = { received: 3, new: 3, duplicates_skipped: 0, stored: 3, rejected: 0, retrying: 0, failed: 0, outbox: quiet };

describe('syncMessage', () => {
  it('says so when SRFax has nothing new', () => {
    expect(syncMessage({ ...base, received: 0, new: 0, stored: 0 })).toBe('No new faxes on SRFax today.');
  });

  it('counts what was added and what was not', () => {
    expect(syncMessage(base)).toBe('Fax sync complete — 3 faxes added.');
    expect(syncMessage({ ...base, stored: 1, rejected: 1, retrying: 1 })).toBe(
      'Fax sync complete — 1 fax added, 1 rejected, 1 will retry.',
    );
  });

  it('adds the outbox when something moved there', () => {
    expect(syncMessage({ ...base, outbox: { ...quiet, sent: 2, discovered: 1 } })).toBe(
      'Fax sync complete — 3 faxes added. Outbox: 2 sent, 1 new.',
    );
  });

  it('reports a retried fax stored with nothing new in the inbox', () => {
    expect(syncMessage({ ...base, received: 0, new: 0, stored: 1 })).toBe('Fax sync complete — 1 fax added.');
  });
});

const entry = (fields: Partial<IncomingFaxPatient> = {}) => ({ patient: null, rejected_at: null, ...fields });
const stored = (...patients: ReturnType<typeof entry>[]) => ({ status: 'COMPLETED' as const, patients });

describe('faxBadge', () => {
  it('reads the pipeline until the fax is stored', () => {
    expect(faxBadge({ status: 'RECEIVED', patients: [] }).label).toBe('Fetching');
    expect(faxBadge({ status: 'PROCESSING', patients: [] }).label).toBe('Fetching');
    expect(faxBadge({ status: 'FAILED', patients: [] }).tone).toBe('critical');
    expect(faxBadge({ status: 'REJECTED', patients: [] }).label).toBe('Rejected');
  });

  it('then how far the desk has got with the patients in it', () => {
    expect(faxBadge(stored(entry()))).toEqual({ label: 'New', tone: 'info' });
    expect(faxBadge(stored(entry({ patient: 'p' }), entry(), entry()))).toEqual({ label: '1 of 3 done', tone: 'warning' });
    expect(faxBadge(stored(entry({ patient: 'p' }), entry({ rejected_at: 'x' })))).toEqual({ label: 'Converted', tone: 'success' });
    expect(faxBadge(stored(entry({ rejected_at: 'x' })))).toEqual({ label: 'Rejected', tone: 'critical' });
  });
});

describe('patients in a fax', () => {
  const extracted = (first: string, last: string) => ({
    fields: { firstName: { value: first, confidence: 0.9 }, lastName: { value: last, confidence: 0.9 } },
  });

  it('names each patient by their chart, else by what OCR read', () => {
    const fax = {
      patients: [
        { patient_name: 'Ann Avery', extracted: extracted('Anne', 'Avery') },
        { patient_name: '', extracted: extracted('Henna', 'West') },
        { patient_name: '', extracted: {} },
      ],
    } as unknown as IncomingFax;
    expect(faxPatientNames(fax)).toEqual(['Ann Avery', 'Henna West']);
    expect(faxPatientName(null)).toBe('');
  });

  it("finds one patient's pages, to the end of the fax when open-ended", () => {
    expect(entryPages({ page_count: 6 }, { first_page: 3, last_page: 4 })).toEqual({ first: 3, last: 4 });
    expect(entryPages({ page_count: 6 }, { first_page: 5, last_page: null })).toEqual({ first: 5, last: 6 });
    expect(entryPages({ page_count: null }, null)).toEqual({ first: 1, last: 1 });
  });
});

describe('FAX_VIEWS', () => {
  it('sends nothing for All, so the default list is unfiltered', () => {
    expect(FAX_VIEWS.find((v) => v.id === 'all')?.params).toEqual({});
  });
});
