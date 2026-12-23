import { describe, expect, it } from 'vitest';
import { RemitSourceEnum, RemitStatusEnum, type RemitList } from '../../../../sdk/schemas';
import { REMIT_SOURCE_LABEL, REMIT_SOURCE_TONE, REMIT_STATUS_LABEL, REMIT_STATUS_TONE, toRemitRow, eraControlNumber } from './remits-data';

const apiRemit: RemitList = {
  uuid: 'r-1',
  claimmd_era_id: '979797',
  check_number: '4451236',
  payment_method: 'ACH',
  paid_date: '2026-06-24',
  received_at: '2026-07-12T10:00:00Z',
  payer_name: 'Medica',
  payerid: '94265',
  practice: 'Clinic',
  paid_amount: '3356.70',
  source: 'edi_upload',
  status: 'partially_posted',
  claim_count: 3,
  review_count: 1,
  created_at: '2026-07-12T10:00:00Z',
};

describe('toRemitRow', () => {
  it('maps an API remit onto the table row', () => {
    expect(toRemitRow(apiRemit)).toEqual({
      id: 'r-1',
      controlNumber: '979797',
      eraDate: '2026-07-12T10:00:00Z',
      checkEft: '4451236',
      paymentMethod: 'EFT',
      paymentDate: '2026-06-24',
      payer: 'Medica',
      amount: 3356.7,
      source: 'EDI Upload',
      status: 'Partially Posted',
      claimCount: 3,
      reviewCount: 1,
    });
  });

  it('reads a check, an unknown method as sent, and a missing ERA id as blank', () => {
    expect(toRemitRow({ ...apiRemit, payment_method: 'CHK' }).paymentMethod).toBe('Cheque');
    expect(toRemitRow({ ...apiRemit, payment_method: 'XYZ' }).paymentMethod).toBe('XYZ');
  });

  it('shows the clearing house ERA id, else the uploaded 835 trace / keyed ERA number, else blank', () => {
    expect(toRemitRow(apiRemit).controlNumber).toBe('979797');
    expect(toRemitRow({ ...apiRemit, claimmd_era_id: null }).controlNumber).toBe('4451236');
    expect(eraControlNumber({ claimmd_era_id: null, check_number: '' })).toBe('');
  });
});

describe('remit labels', () => {
  it.each(Object.values(RemitSourceEnum))('labels source %s with a toned chip', (source) => {
    expect(REMIT_SOURCE_TONE[REMIT_SOURCE_LABEL[source]]).toBeDefined();
  });

  it.each(Object.values(RemitStatusEnum))('labels status %s with a toned chip', (status) => {
    expect(REMIT_STATUS_TONE[REMIT_STATUS_LABEL[status]]).toBeDefined();
  });

  it('names the three sources as the Source column does', () => {
    expect(REMIT_SOURCE_LABEL).toEqual({ clearinghouse: 'Clearing House', edi_upload: 'EDI Upload', manual: 'Manual Entry' });
  });

  it('reads a remit keyed in by hand as Manual Entry', () => {
    expect(toRemitRow({ ...apiRemit, source: 'manual' }).source).toBe('Manual Entry');
  });
});
