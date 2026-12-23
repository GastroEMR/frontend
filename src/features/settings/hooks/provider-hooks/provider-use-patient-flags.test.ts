import { describe, expect, it } from 'vitest';
import { fromApiFlag } from './provider-use-patient-flags';
import type { PatientFlag as ApiPatientFlag } from '../../../../sdk/schemas';

const row = (created_at: string, updated_at: string) =>
  ({
    uuid: 'f1',
    name: 'Fall Risk',
    color: '#ff0000',
    description: '',
    created_by_name: '',
    created_at,
    updated_at,
  }) as ApiPatientFlag;

describe('fromApiFlag updated date', () => {
  it('is blank on a flag that was only ever created', () => {
    // KAN-676: `auto_now` stamps updated_at on the insert, microseconds after
    // created_at — that is not an edit.
    const flag = fromApiFlag(row('2026-09-23T10:15:30.123456Z', '2026-09-23T10:15:30.123789Z'));
    expect(flag.updatedDate).toBe('');
    expect(flag.createdDate).toBe('2026-09-23');
  });

  it('shows the date once the flag is actually edited', () => {
    const flag = fromApiFlag(row('2026-09-23T10:15:30Z', '2026-09-25T08:00:00Z'));
    expect(flag.updatedDate).toBe('2026-09-25');
  });

  it('counts an edit made the same day as an edit', () => {
    const flag = fromApiFlag(row('2026-09-23T10:15:30Z', '2026-09-23T10:16:40Z'));
    expect(flag.updatedDate).toBe('2026-09-23');
  });
});
