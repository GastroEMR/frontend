import { describe, expect, it } from 'vitest';
import dayjs from '../../../lib/dayjs';
import { findDuplicates, missingFields } from '../data/leads-mock-data';
import type { Lead as ApiLead } from '../../../sdk/schemas';
import type { DirectoryPatient, Lead } from '../types';
import { EMPTY_LEAD_FILTERS, dateRangeFor, fromApi, toggleSort } from './use-leads-table';

/*
 * Search / status / sort now run server-side (`GET /api/leads/`); what stays
 * client-side — and tested here — is the date-preset → instant-range math the
 * hook sends as params, the API-row adapter, the sort cycle, and the still-mock
 * duplicate check.
 */

const lead = (over: Partial<Lead> = {}): Lead => ({
  id: 'a0000000-0000-0000-0000-000000000001',
  firstName: 'Jane',
  lastName: 'Roe',
  dob: '1980-01-02',
  phone: '(701) 555-0101',
  email: 'jane.roe@example.com',
  source: 'Website',
  submittedAt: '2026-09-01T10:00:00Z',
  status: 'new',
  ...over,
});

const NOW = dayjs('2026-09-02T12:00:00');

describe('dateRangeFor', () => {
  it('sends nothing when no preset is chosen', () => {
    expect(dateRangeFor(EMPTY_LEAD_FILTERS, NOW)).toEqual({});
  });

  it('resolves "today" to the local day, both ends', () => {
    const range = dateRangeFor({ ...EMPTY_LEAD_FILTERS, date: 'today' }, NOW);
    expect(range.date_from).toBe(NOW.startOf('day').toISOString());
    expect(range.date_to).toBe(NOW.endOf('day').toISOString());
  });

  it('resolves "7"/"30" to an open-ended lookback from start of day', () => {
    const range = dateRangeFor({ ...EMPTY_LEAD_FILTERS, date: '7' }, NOW);
    expect(range.date_from).toBe(NOW.startOf('day').subtract(7, 'day').toISOString());
    expect(range.date_to).toBeUndefined();
  });

  it('resolves a custom range, tolerating an open end', () => {
    const range = dateRangeFor(
      { ...EMPTY_LEAD_FILTERS, date: 'custom', from: '2026-08-01', to: null },
      NOW,
    );
    expect(range.date_from).toBe(dayjs('2026-08-01').startOf('day').toISOString());
    expect(range.date_to).toBeUndefined();
  });
});

describe('fromApi', () => {
  const apiRow = (over: Partial<ApiLead> = {}): ApiLead =>
    ({
      uuid: 'a0000000-0000-0000-0000-000000000001',
      first_name: 'Jane',
      last_name: 'Roe',
      dob: '1980-01-02',
      phone: '(701) 555-0101',
      email: 'jane.roe@example.com',
      status: 'new',
      rejection: null,
      conversion: null,
      created_at: '2026-09-01T10:00:00Z',
      updated_at: '2026-09-01T10:00:00Z',
      ...over,
    }) as unknown as ApiLead;

  it('renames snake_case, carries uuid as id, blanks phone to null', () => {
    const row = fromApi(apiRow({ phone: '' }));
    expect(row.id).toBe('a0000000-0000-0000-0000-000000000001');
    expect(row.firstName).toBe('Jane');
    expect(row.submittedAt).toBe('2026-09-01T10:00:00Z');
    expect(row.phone).toBeNull();
    expect(row.source).toBe('Website');
    expect(row.rejection).toBeUndefined();
    expect(row.conversion).toBeUndefined();
  });

  it('adapts the lifecycle blocks when present', () => {
    const row = fromApi(
      apiRow({
        status: 'converted',
        conversion: {
          patient_uuid: 'b0000000-0000-0000-0000-000000000001',
          patient_name: 'Jane Roe',
          mrn: '100001',
          by: 'Amara',
          at: '2026-09-02T09:00:00Z',
        },
      } as unknown as Partial<ApiLead>),
    );
    expect(row.conversion).toEqual({
      patientUuid: 'b0000000-0000-0000-0000-000000000001',
      patientName: 'Jane Roe',
      mrn: '100001',
      by: 'Amara',
      at: '2026-09-02T09:00:00Z',
    });
  });
});

describe('fromApi draft and rejection rows', () => {
  it('keeps a draft status and the rejection note', () => {
    const base = {
      uuid: 'a0000000-0000-0000-0000-000000000002',
      first_name: 'Dana', last_name: 'Roe', dob: '1980-01-02', phone: '', email: 'd@example.com',
      conversion: null, created_at: '2026-09-01T10:00:00Z', updated_at: '2026-09-01T10:00:00Z',
    };
    const draft = fromApi({ ...base, status: 'draft', rejection: null } as unknown as ApiLead);
    expect(draft.status).toBe('draft');
    const rejected = fromApi({
      ...base,
      status: 'rejected',
      rejection: { reason: 'Other', note: 'Moved abroad', by: 'Amara', at: '2026-09-02T09:00:00Z' },
    } as unknown as ApiLead);
    expect(rejected.rejection?.note).toBe('Moved abroad');
  });
});

describe('toggleSort', () => {
  it('cycles unsorted -> asc -> desc -> unsorted and restarts on a new column', () => {
    const asc = toggleSort(null, 'name');
    expect(asc).toEqual({ key: 'name', direction: 'asc' });
    const desc = toggleSort(asc, 'name');
    expect(desc).toEqual({ key: 'name', direction: 'desc' });
    expect(toggleSort(desc, 'name')).toBeNull();
    expect(toggleSort(desc, 'status')).toEqual({ key: 'status', direction: 'asc' });
  });
});

describe('missingFields', () => {
  it('names the blanks in form order', () => {
    expect(missingFields(lead({ phone: null, email: ' ' }))).toEqual(['Phone', 'Email']);
    expect(missingFields(lead())).toEqual([]);
  });
});

describe('findDuplicates', () => {
  const directory: DirectoryPatient[] = [
    { mrn: '1', name: 'Jane Roe', dob: '1980-01-02', phone: '(701) 555-0101', email: 'jane.roe@example.com' },
    { mrn: '2', name: 'Jane Roe', dob: '1999-12-31', phone: null, email: null },
    { mrn: '3', name: 'Someone Else', dob: '1955-05-05', phone: '(701) 555-9999', email: 'x@example.com' },
  ];

  it('scores name+dob+contacts and keeps only 3+, strongest first', () => {
    const matches = findDuplicates(lead(), directory);
    expect(matches.map((m) => m.mrn)).toEqual(['1']);
  });

  it('name alone (score 2) is not a match', () => {
    const matches = findDuplicates(lead({ dob: '1970-01-01', phone: null, email: 'other@x.com' }), directory);
    expect(matches).toEqual([]);
  });
});
