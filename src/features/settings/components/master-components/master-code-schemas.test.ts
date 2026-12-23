import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import dayjs from '../../../../lib/dayjs';
import {
  buildAddCptCodeSchema, currentProfessionalFee, duplicateRates, emptyPayerRate, FEE_MAX_LABEL, NDC_INVALID, payerRateErrors,
} from './add-cpt-code-schema-master';
import { buildAddIcdCodeSchema } from './add-icd10-code-schema-master';
import { buildAddPayerSchema } from './add-payer-schema-master';

const messages = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  result.success ? {} : Object.fromEntries(result.error!.issues.map((i) => [i.path.join('.'), i.message]));

const cpt = { code: '', modifier: ['', '', '', ''], description: '', category: '', ndcNumber: '', quantity: '', unitOfMeasure: '', baseUnits: '', workRvu: '0', feeSchedule: [], payerRates: [] };
const icd = { description: 'x' };

describe('procedure payer rates (saved with the procedure)', () => {
  const ok = { ...cpt, code: '45380', description: 'x', category: 'ENDOSCOPY', feeSchedule: [{ effectiveDate: '2026-01-01', professionalFee: '950', facilityFee: '1350' }] };
  const rate = { ...emptyPayerRate(), payerId: 'p', providerId: 'd', allowedAmount: '800', facilityAllowedAmount: '520', fromDate: '2026-01-01', endDate: '2027-12-31' };

  it('shows a row repeating an earlier one (same payer and provider, overlapping) as it is picked', () => {
    const aetna = { ...rate, payerName: 'Aetna' };
    const rows = [aetna, { ...aetna, fromDate: '2027-06-01', endDate: '2028-05-31' }, { ...aetna, providerId: 'other' }];
    const found = duplicateRates(rows);
    expect([...found.keys()]).toEqual([1]); // another provider is not a duplicate
    expect(found.get(1)).toBe('Duplicate of rate 1: Aetna with the same provider, 01-01-2026 to 12-31-2027 overlaps. Change the dates or remove one.');
    expect(messages(buildAddCptCodeSchema().safeParse({ ...ok, payerRates: rows }))).toEqual({ 'payerRates.1.payerId': found.get(1) });
    // A renewal that starts after the first ends is not one.
    expect(duplicateRates([aetna, { ...aetna, fromDate: '2028-01-01', endDate: '2028-12-31' }]).size).toBe(0);
  });

  it("puts the API's refusals under each row's own box", () => {
    expect(payerRateErrors({ payer_rates: [{}, {}, { payer: ['This procedure already has a rate …'] }, { end_date: ['Bad'] }] })).toEqual([
      { index: 2, field: 'payerId', message: 'This procedure already has a rate …' },
      { index: 3, field: 'endDate', message: 'Bad' },
    ]);
    expect(payerRateErrors({ payer_rates: ['Add a Professional Fee first.'] })).toEqual([]);
    expect(payerRateErrors(null)).toEqual([]);
  });

  it('a complete row is fine; each box says what it is missing', () => {
    expect(messages(buildAddCptCodeSchema().safeParse({ ...ok, payerRates: [rate] }))).toEqual({});
    expect(messages(buildAddCptCodeSchema().safeParse({ ...ok, payerRates: [emptyPayerRate()] }))).toEqual({
      'payerRates.0.payerId': msg.select('Payer'),
      'payerRates.0.providerId': msg.select('Provider'),
      'payerRates.0.allowedAmount': msg.required('Allowed Amount'),
      'payerRates.0.fromDate': msg.required('From Date'),
      'payerRates.0.endDate': msg.required('End Date'),
    });
    expect(messages(buildAddCptCodeSchema().safeParse({ ...ok, payerRates: [{ ...rate, endDate: '2025-12-31' }] })))
      .toEqual({ 'payerRates.0.endDate': msg.after('End Date', 'From Date') });
  });

  it('no payer allows more than the Professional Fee, and rates need one', () => {
    expect(messages(buildAddCptCodeSchema().safeParse({ ...ok, payerRates: [{ ...rate, allowedAmount: '1000' }] })))
      .toEqual({ 'payerRates.0.allowedAmount': msg.max('Allowed Amount', 'the Professional Fee ($950.00)') });
    expect(messages(buildAddCptCodeSchema().safeParse({ ...ok, feeSchedule: [], payerRates: [rate] })))
      .toEqual({ payerRates: 'Add a Professional Fee in the Fee Schedule first — payer rates bill it.' });
    expect(messages(buildAddCptCodeSchema().safeParse({ ...ok, feeSchedule: [{ effectiveDate: '', professionalFee: '', facilityFee: '' }], payerRates: [rate] })))
      .toEqual({ 'feeSchedule.0.effectiveDate': msg.required('Effective Date'), 'feeSchedule.0.professionalFee': msg.required('Professional Fee') });
  });

  it('the Professional Fee in force today: the newest started row, else the soonest to come', () => {
    const today = dayjs('2026-06-01');
    const row = (effectiveDate: string, professionalFee: string) => ({ effectiveDate, professionalFee, facilityFee: '' });
    expect(currentProfessionalFee([row('2026-01-01', '900'), row('2026-05-01', '950'), row('2026-09-01', '1000')], today)).toBe(950);
    expect(currentProfessionalFee([row('2026-09-01', '1000')], today)).toBe(1000);
    expect(currentProfessionalFee([], today)).toBeNull();
  });
});

describe('master code / payer forms', () => {
  it('ICD-10 must have the ICD-10-CM shape; blank is "required", not "invalid"', () => {
    expect(messages(buildAddIcdCodeSchema().safeParse({ ...icd, code: 'not-icd' }))).toEqual({ code: msg.invalid('ICD-10 Code') });
    expect(messages(buildAddIcdCodeSchema().safeParse({ ...icd, code: 'DSLKJSD' }))).toEqual({ code: msg.invalid('ICD-10 Code') });
    expect(messages(buildAddIcdCodeSchema().safeParse({ ...icd, code: 'k21.9' }))).toEqual({});
    expect(messages(buildAddIcdCodeSchema().safeParse({ ...icd, code: 'U07.1' }))).toEqual({});
    expect(messages(buildAddIcdCodeSchema().safeParse({ code: '', description: '' }))).toEqual({ code: msg.required('ICD-10 Code'), description: msg.required('Description') });
  });

  it('Procedure code is CPT or HCPCS; modifiers are two letters or digits; NDC is 10 or 11 digits', () => {
    const ok = { ...cpt, code: '45378', description: 'x', category: 'ENDOSCOPY' };
    const drug = { quantity: '1', unitOfMeasure: 'ML' };
    expect(messages(buildAddCptCodeSchema().safeParse({ ...ok, ...drug, modifier: ['26', 'lt', '', ''], ndcNumber: '57894-030-01' }))).toEqual({});
    expect(messages(buildAddCptCodeSchema().safeParse({ ...ok, ...drug, code: 'g0121', ndcNumber: '57894-0300-01' }))).toEqual({});
    expect(messages(buildAddCptCodeSchema().safeParse({ ...ok, code: 'SKLAL' }))).toEqual({ code: msg.invalid('Procedure Code') });
    expect(messages(buildAddCptCodeSchema().safeParse({ ...ok, code: '' }))).toEqual({ code: msg.required('Procedure Code') });
    expect(messages(buildAddCptCodeSchema().safeParse({ ...ok, modifier: ['$', 'L', '', ''] }))).toEqual({ 'modifier.0': msg.invalid('Modifier'), 'modifier.1': msg.invalid('Modifier') });
    expect(messages(buildAddCptCodeSchema().safeParse({ ...ok, ndcNumber: '12' }))).toEqual({ ndcNumber: NDC_INVALID });
  });

  it('each fee says its own limit on its own box', () => {
    const ok = { ...cpt, code: '45378', description: 'x', category: 'ENDOSCOPY' };
    const fees = (professionalFee: string, facilityFee = '') =>
      messages(buildAddCptCodeSchema().safeParse({ ...ok, feeSchedule: [{ effectiveDate: '2026-01-01', professionalFee, facilityFee }] }));
    expect(fees('99999999.99', '120')).toEqual({});
    expect(fees('123456789012', '100000000')).toEqual({
      'feeSchedule.0.professionalFee': msg.max('Professional Fee', FEE_MAX_LABEL),
      'feeSchedule.0.facilityFee': msg.max('Facility Fee', FEE_MAX_LABEL),
    });
    expect(fees('12.345')).toEqual({ 'feeSchedule.0.professionalFee': 'Enter a valid Professional Fee (up to 2 decimal places).' });
  });

  it('an NDC needs its quantity and unit of measure, so a claim line is never sent without a dosage and measure', () => {
    const ok = { ...cpt, code: '45378', description: 'x', category: 'ENDOSCOPY', ndcNumber: '57894-030-01' };
    expect(messages(buildAddCptCodeSchema().safeParse(ok))).toEqual({ quantity: msg.required('Quantity'), unitOfMeasure: msg.select('Unit of Measure') });
    expect(messages(buildAddCptCodeSchema().safeParse({ ...ok, quantity: '0', unitOfMeasure: 'ML' }))).toEqual({ quantity: msg.required('Quantity') });
    expect(messages(buildAddCptCodeSchema().safeParse({ ...ok, quantity: '2.5', unitOfMeasure: 'ML' }))).toEqual({});
    expect(messages(buildAddCptCodeSchema().safeParse({ ...ok, ndcNumber: '' }))).toEqual({}); // not a drug: nothing to ask for
  });
  it('NDC follows the 5-4-2 rules and is sent as 11-digit 5-4-2 (KAN-1734)', () => {
    const ok = { ...cpt, code: '45378', description: 'x', category: 'ENDOSCOPY', quantity: '1', unitOfMeasure: 'ML' };
    const ndc = (ndcNumber: string) => buildAddCptCodeSchema().safeParse({ ...ok, ndcNumber });
    for (const [given, sent] of [
      ['1234-5678-90', '01234-5678-90'],
      ['12345-678-90', '12345-0678-90'],
      ['12345-6789-0', '12345-6789-00'],
      ['12345-6789-01', '12345-6789-01'],
      ['12345678901', '12345-6789-01'],
      ['', ''],
    ]) expect(ndc(given).data?.ndcNumber).toBe(sent);
    for (const bad of ['1234', 'ABCDE-1234-12', '123-45678-90', '1234567890', '12345-6789-012', '00000-0000-00']) {
      expect(messages(ndc(bad))).toEqual({ ndcNumber: NDC_INVALID });
    }
  });

  it('Payer has no duplicate check of its own', () => {
    expect(messages(buildAddPayerSchema().safeParse({ name: 'A', payerId: 'dup', type: 'COMMERCIAL' }))).toEqual({});
  });
});
