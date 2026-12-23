import { describe, expect, it } from 'vitest';
import { msg } from '../../../lib/field-schemas';
import { countRowSchema } from './count-schema';

const row = (start: string) => ({
  medicationId: 'm1', medicationName: 'Midazolam', start, added: '', given: '', givenBy: '',
  wasted: '', witness: '', end: '', note: '',
});

describe('countRowSchema start', () => {
  it('requires a start count', () => {
    const result = countRowSchema.safeParse(row(''));
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(msg.required('Start Count'));
  });

  it('accepts a whole number', () => {
    expect(countRowSchema.safeParse(row('5')).success).toBe(true);
  });
});

describe('countRowSchema witness', () => {
  it('requires a witness once anything is wasted', () => {
    const result = countRowSchema.safeParse({ ...row('5'), wasted: '1' });
    expect(result.error?.issues.map((issue) => issue.path.join('.'))).toEqual(['witness']);
  });

  it('needs no witness when nothing is wasted', () => {
    expect(countRowSchema.safeParse({ ...row('5'), wasted: '0' }).success).toBe(true);
    expect(countRowSchema.safeParse({ ...row('5'), wasted: '1', witness: 'RN' }).success).toBe(true);
  });
});

describe('countRowSchema names', () => {
  it('refuses digits in Given By and Witness', () => {
    const result = countRowSchema.safeParse({ ...row('5'), givenBy: '123', witness: 'RN 2' });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      'Enter a valid name.',
      'Enter a valid name.',
    ]);
  });

  it('accepts names and initials', () => {
    expect(countRowSchema.safeParse({ ...row('5'), givenBy: "A. O'Brien-Lee", witness: 'Renée' }).success).toBe(true);
  });
});
