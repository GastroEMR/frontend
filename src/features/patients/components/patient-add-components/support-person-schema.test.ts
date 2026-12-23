import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../../api/client';
import { refusedSupportPhones } from './support-person-schema';

describe('refusedSupportPhones', () => {
  const rows = [{ phone: '(705) 782-4613' }, { phone: '7011112222' }, { phone: '705-782-4613' }];

  it('returns the digits of each row the API marked', () => {
    const error = new ApiError(400, {
      support_persons: [{ phone: ['Support Person contact number already exists.'] }, {}, { phone: ['…'] }],
    });
    expect(refusedSupportPhones(error, rows)).toEqual(['7057824613', '7057824613']);
  });

  it('is empty for any other error', () => {
    expect(refusedSupportPhones(new ApiError(400, { email: ['Email already exists.'] }), rows)).toEqual([]);
    expect(refusedSupportPhones(new Error('network'), rows)).toEqual([]);
  });
});
