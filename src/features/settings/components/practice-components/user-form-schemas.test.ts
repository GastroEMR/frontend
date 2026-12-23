import { describe, expect, it } from 'vitest';
import { buildAddProviderSchema } from './user-form-schemas';

const provider = (npi: string, label = 'NPI') => ({
  prefix: '', firstName: 'Rafael', middleName: '', lastName: 'Carney', suffix: '', title: '', dateOfBirth: '', gender: '',
  specialty: '', status: 'Active', accessRole: 'role-1', notes: '', isCertified: false, kioskAccess: false, kioskPin: '', kioskPinSet: false, avatarUrl: '', signatureUrl: '',
  addresses: [], contactNumbers: [], emails: [{ id: 'e1', label: 'Work', value: 'rafael@example.com' }], locations: [],
  identifications: [{ id: 'i1', label, value: npi }], licenses: [],
});

const npiError = (npi: string, label?: string) => {
  const result = buildAddProviderSchema().safeParse(provider(npi, label));
  return result.success ? undefined : result.error.issues.find((i) => i.path.join('.') === 'identifications.0.value')?.message;
};

describe('Add Provider NPI (KAN-1898)', () => {
  it('takes exactly ten digits', () => {
    expect(npiError('1234567890')).toBeUndefined();
    expect(npiError('12345')).toBe('NPI must be a 10-digit number.');
    expect(npiError('ABC1234567')).toBe('NPI must be a 10-digit number.');
  });

  it('leaves other identification types to their own rules', () => {
    expect(npiError('AB-123', 'Lic#.')).toBeUndefined();
  });
});
