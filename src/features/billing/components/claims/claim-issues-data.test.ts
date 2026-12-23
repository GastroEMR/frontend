import { describe, expect, it } from 'vitest';
import type { ClaimDetail } from '../../../../sdk/schemas';
import { claimIssues, issueSections, sectionOf } from './claim-issues-data';

type Claim = Pick<ClaimDetail, 'status' | 'events' | 'payer_denials'>;
const event = (kind: string, status: string, message: string, codes: string[] = [], message_status = '') =>
  ({ uuid: message, kind, status, source: 'CLAIM.MD', message, codes, message_status, occurred_at: '2026-11-02T10:00:00Z', actor_name: '' });

describe('sectionOf', () => {
  it('points a message at the section it names', () => {
    expect(sectionOf('Insured ID is invalid.')).toBe('claim-insurance');
    expect(sectionOf('NCCI - Procedure Code [43236] requires an appropriate modifier')).toBe('claim-cpt');
    expect(sectionOf('Rendering provider NPI not on file')).toBe('claim-providers');
    expect(sectionOf('Diagnosis code is invalid')).toBe('claim-icd');
    expect(sectionOf('NDC Measure required when NDC Code given. (5010 Requirement)')).toBe('claim-cpt');
    expect(sectionOf('Something else went wrong')).toBeNull();
  });
});

describe('claimIssues', () => {
  it('lists the warnings Claim.MD gave the latest send of a CH Accepted claim, once each', () => {
    const claim = {
      status: 'ch_accepted',
      payer_denials: [],
      events: [
        event('clearinghouse', 'ch_accepted', 'NCCI - Procedure Code [99213] requires an appropriate modifier', ['NCCI-05'], 'W'),
        event('clearinghouse', 'ch_accepted', 'Warning NDC Code [1] is not on the FDA.gov list.', ['NDC-08'], 'W'),
        event('clearinghouse', 'ch_accepted', 'Warning NDC Code [1] is not on the FDA.gov list.', ['NDC-08'], 'W'),
        event('clearinghouse', 'ch_accepted', 'Noted on upload: Warning NDC Code [1] is not on the FDA.gov list.'),
        event('submitted', 'submitted', 'Sent in claims-2.json.'),
        event('clearinghouse', 'ch_accepted', 'Warning from the first send', ['NDC-08'], 'W'),
      ],
    } as unknown as Claim;
    const found = claimIssues(claim)!;
    expect(found.kind).toBe('ch_warnings');
    expect(found.issues.map((issue) => issue.codes)).toEqual([['NCCI-05'], ['NDC-08']]);
    expect(found.issues[0].section).toBe('claim-cpt');
    expect(issueSections(claim).has('claim-cpt')).toBe(true);
  });

  it('shows nothing for a CH Accepted claim whose messages are not warnings', () => {
    const claim = {
      status: 'ch_accepted',
      payer_denials: [],
      events: [event('clearinghouse', 'ch_accepted', 'Acknowledged', ['ACK']), event('submitted', 'submitted', 'Sent in claims-1.json.')],
    } as unknown as Claim;
    expect(claimIssues(claim)).toBeNull();
  });

  it('lists the clearing house rejection of the latest send only, once each', () => {
    const claim = {
      status: 'ch_rejected',
      payer_denials: [],
      events: [
        event('clearinghouse', 'ch_rejected', 'Insured ID is invalid.', ['R']),
        event('clearinghouse', 'submitted', 'Rejected on upload: Insured ID is invalid.', ['R']),
        event('submitted', 'submitted', 'Sent in claims-2.json.'),
        event('clearinghouse', 'ch_rejected', 'Payer ID is unknown.'),
        event('submitted', 'submitted', 'Sent in claims-1.json.'),
      ],
    } as unknown as Claim;
    const found = claimIssues(claim)!;
    expect(found.kind).toBe('ch_rejected');
    expect(found.issues).toEqual([{ message: 'Insured ID is invalid.', codes: ['R'], section: 'claim-insurance' }]);
  });

  it('shows each clearing house message once, not again joined into the upload\'s one long line', () => {
    const claim = {
      status: 'ch_rejected',
      payer_denials: [],
      events: [
        event('clearinghouse', 'ch_rejected', 'NDC Measure required when NDC Code given. (5010 Requirement)', ['NDC5010-02']),
        event('clearinghouse', 'ch_rejected', 'NDC Dosage required when NDC Code given. (5010 Requirement)', ['NDC5010-01']),
        event('clearinghouse', 'ch_rejected', 'Warning NDC Code [11548522222] is not on the FDA.gov list.', ['NDC-08']),
        event('clearinghouse', 'submitted',
          'Rejected on upload: Warning NDC Code [11548522222] is not on the FDA.gov list. NDC Dosage required when NDC Code given. (5010 Requirement) NDC Measure required when NDC Code given. (5010 Requirement)',
          ['NDC-08', 'NDC5010-01', 'NDC5010-02']),
        event('submitted', 'submitted', 'Sent in claims-1.json.'),
      ],
    } as unknown as Claim;
    const { issues } = claimIssues(claim)!;
    expect(issues.map((issue) => issue.codes)).toEqual([['NDC5010-02'], ['NDC5010-01'], ['NDC-08']]);
    expect(issues.every((issue) => issue.section === 'claim-cpt')).toBe(true);
  });

  it('still shows the upload\'s own line while the clearing house has not answered yet', () => {
    const claim = {
      status: 'ch_rejected',
      payer_denials: [],
      events: [event('clearinghouse', 'submitted', 'Rejected on upload: Insured ID is invalid.', ['R']), event('submitted', 'submitted', 'Sent.')],
    } as unknown as Claim;
    expect(claimIssues(claim)!.issues.map((issue) => issue.message)).toEqual(['Insured ID is invalid.']);
  });

  it('turns the payer denials into lines with their reason and section', () => {
    const claim = {
      status: 'denied',
      events: [event('era', 'denied', 'ERA EFT-1: paid $0 of $500 (status 4).')],
      payer_denials: [{ line_number: 1, procedure_code: '45378', group: 'CO', code: '50', amount: '500.00' }],
    } as unknown as Claim;
    const found = claimIssues(claim)!;
    expect(found.kind).toBe('denied');
    expect(found.issues[0].codes).toEqual(['CO-50']);
    expect(found.issues[0].message.startsWith('Line 1 · 45378 — ')).toBe(true);
    expect(issueSections(claim)).toEqual(new Set(['claim-icd']));
  });

  it('flags a paid claim only when lines were denied', () => {
    const paid = { status: 'processed', events: [], payer_denials: [] } as unknown as Claim;
    expect(claimIssues(paid)).toBeNull();
    const partly = { ...paid, payer_denials: [{ line_number: 2, procedure_code: '45380', group: 'CO', code: '4', amount: '600.00' }] } as unknown as Claim;
    expect(claimIssues(partly)?.kind).toBe('partially_denied');
  });
});
