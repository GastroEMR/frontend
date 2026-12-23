import { describe, expect, it } from 'vitest';
import { icdValid, modifierValid, npiOk, procedureValid, taxonomyValid } from './billing-formats';

// The same cases as the backend's settings/test_billing_formats.py — the two
// files guard one rule.
describe('billing formats', () => {
  it('NPI: check-digit-valid NPIs pass, the dev DB ones fail', () => {
    for (const value of ['1234567893', '1215455217', '1111111112']) expect(npiOk(value), value).toBe(true);
    // 2365987458 is the seeded Clinic group NPI: ten digits, wrong check digit.
    for (const value of ['2365987458', 'MODIDOLOR', '37837873W', '', '123456789']) expect(npiOk(value), value).toBe(false);
  });

  it('taxonomy code, alone or inside a label', () => {
    expect(taxonomyValid('261QA1903X — Ambulatory Surgical Center')).toBe(true);
    expect(taxonomyValid('207rg0100x')).toBe(true);
    expect(taxonomyValid('Gastroenterology')).toBe(false);
  });

  it('ICD', () => {
    for (const code of ['K21.9', 'K219', 'Z12.11', 'K63.5', 'U07.1', 'k57.30']) expect(icdValid(code), code).toBe(true);
    for (const code of ['DSLKJSD', 'not-icd', '', '219', 'K2']) expect(icdValid(code), code).toBe(false);
  });

  it('procedure', () => {
    for (const code of ['45378', '0075T', 'G0121', 'G0105', '3008F', '0001U', '99213']) expect(procedureValid(code), code).toBe(true);
    for (const code of ['SKLAL', '4537', '453788', 'Z0121', '']) expect(procedureValid(code), code).toBe(false);
  });

  it('modifier', () => {
    for (const code of ['26', 'LT', 'XS', 'pt']) expect(modifierValid(code), code).toBe(true);
    for (const code of ['D!', 'L', '123', '']) expect(modifierValid(code), code).toBe(false);
  });
});
