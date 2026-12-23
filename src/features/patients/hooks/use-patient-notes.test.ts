import { describe, expect, it } from 'vitest';
import type { PatientAlertNote, PatientNote } from '../../../sdk/schemas';
import type { AlertNoteRow } from '../types';
import { activeByPriority, toAlertNoteRow, toNoteRow } from './use-patient-notes';

describe('toNoteRow / toAlertNoteRow', () => {
  it('names the author and formats the date', () => {
    const row = toNoteRow({ uuid: 'n', text: 'Hi', created_by_name: 'Amara', created_at: '2026-09-01T10:00:00Z', updated_at: '' } as PatientNote);
    expect(row.author).toBe('Amara');
    expect(row.date).toBe('09-01-2026');
  });

  it('dashes a missing author and carries the alert fields', () => {
    const row = toAlertNoteRow({
      uuid: 'a', text: 'Call first', created_by_name: '', created_at: '2026-09-01T10:00:00Z', updated_at: '',
      visible_at: 'Check-In', priority: 'High', is_active: false, inactive_reason: 'Resolved',
    } as PatientAlertNote);
    expect(row.author).toBe('—');
    expect(row.visibleAt).toBe('Check-In');
    expect(row.priority).toBe('High');
    expect(row.isActive).toBe(false);
    expect(row.inactiveReason).toBe('Resolved');
  });
});

describe('activeByPriority', () => {
  it('drops inactive rows and orders High → Medium → Low', () => {
    const row = (uuid: string, priority: AlertNoteRow['priority'], isActive = true) =>
      ({ uuid, priority, isActive } as AlertNoteRow);
    const rows = [row('l', 'Low'), row('m', 'Medium'), row('off', 'High', false), row('h', 'High'), row('l2', 'Low')];
    expect(activeByPriority(rows).map((r) => r.uuid)).toEqual(['h', 'm', 'l', 'l2']);
  });
});
