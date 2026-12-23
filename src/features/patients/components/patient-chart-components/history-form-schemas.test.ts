import { describe, expect, it } from 'vitest';
import dayjs from '../../../../lib/dayjs';
import { msg } from '../../../../lib/field-schemas';
import { byConditionStatus } from '../../constants/patient-chart-constants';
import { buildMedicalHistorySchema, buildSocialHistorySchema, buildSurgicalHistorySchema } from './history-form-schemas';

const medicalHistorySchema = buildMedicalHistorySchema('');
const surgicalHistorySchema = buildSurgicalHistorySchema('');
const socialHistorySchema = buildSocialHistorySchema('');

const noQuantity = { packsPerDay: '', yearsSmoked: '', drinksPerWeek: '' };
const firstError = (result: { success: boolean; error?: { issues: { message: string }[] } }) => result.error?.issues[0]?.message;

describe('history form schemas', () => {
  it('requires a condition and status, and rejects a future onset', () => {
    expect(firstError(medicalHistorySchema.safeParse({ condition: '', status: 'Active', onsetDate: '', resolvedDate: '', note: '' }))).toBe(msg.required('Condition'));
    expect(firstError(medicalHistorySchema.safeParse({ condition: 'Asthma', status: '', onsetDate: '', resolvedDate: '', note: '' }))).toBe(msg.select('Status'));
    const tomorrow = dayjs().add(1, 'day').format('YYYY-MM-DD');
    expect(firstError(medicalHistorySchema.safeParse({ condition: 'Asthma', status: 'Active', onsetDate: tomorrow, resolvedDate: '', note: '' }))).toBe(msg.notFuture('Onset Date'));
    expect(medicalHistorySchema.safeParse({ condition: 'Asthma', status: 'Active', onsetDate: '', resolvedDate: '', note: '' }).success).toBe(true);
  });

  it('refuses a condition with no letters', () => {
    const row = { status: 'Active', onsetDate: '', resolvedDate: '', note: '' };
    for (const condition of ['12345', '@@@', '1-2 #']) expect(firstError(medicalHistorySchema.safeParse({ ...row, condition }))).toBe(msg.invalid('Condition'));
    expect(medicalHistorySchema.safeParse({ ...row, condition: 'Type 2 diabetes' }).success).toBe(true);
  });

  it('refuses a resolved date before the onset date', () => {
    const resolved = { condition: 'Gastritis', status: 'Resolved', onsetDate: '2020-03-01', resolvedDate: '2020-02-01', note: '' };
    expect(firstError(medicalHistorySchema.safeParse(resolved))).toBe(msg.after('Resolved Date', 'Onset Date'));
    expect(medicalHistorySchema.safeParse({ ...resolved, resolvedDate: '2020-03-01' }).success).toBe(true);
    expect(medicalHistorySchema.safeParse({ ...resolved, status: 'Active' }).success).toBe(true);
    expect(firstError(medicalHistorySchema.safeParse({ ...resolved, resolvedDate: '' }))).toBe(msg.required('Resolved Date'));
    expect(medicalHistorySchema.safeParse({ ...resolved, status: 'Active', resolvedDate: '' }).success).toBe(true);
    expect(firstError(buildMedicalHistorySchema('2020-02-15').safeParse({ ...resolved, onsetDate: '' }))).toBe(msg.notBeforeBirth('Resolved Date'));
  });

  it('orders medical history Active, Chronic, Resolved, newest first within each', () => {
    const row = (uuid: string, status: 'Active' | 'Chronic' | 'Resolved', recordedDate: string) => ({ uuid, status, recordedDate });
    const rows = [row('1', 'Resolved', '2024-03-01'), row('2', 'Active', '2024-01-01'), row('3', 'Chronic', '2024-02-01'), row('4', 'Active', '2024-05-01')];
    expect(byConditionStatus(rows).map((r) => r.uuid)).toEqual(['4', '2', '3', '1']);
  });

  it('requires a procedure date', () => {
    expect(firstError(surgicalHistorySchema.safeParse({ procedure: 'Tonsillectomy', date: '', surgeon: '', facility: '', note: '' }))).toBe(msg.required('Date'));
  });

  it('rejects onset and procedure dates before the date of birth', () => {
    const born = '1979-02-02';
    const medical = buildMedicalHistorySchema(born);
    const surgical = buildSurgicalHistorySchema(born);
    expect(firstError(medical.safeParse({ condition: 'Probe', status: 'Active', onsetDate: '1970-01-01', resolvedDate: '', note: '' }))).toBe(msg.notBeforeBirth('Onset Date'));
    expect(medical.safeParse({ condition: 'Probe', status: 'Active', onsetDate: born, resolvedDate: '', note: '' }).success).toBe(true);
    expect(firstError(surgical.safeParse({ procedure: 'Tonsillectomy', date: '1979-02-01', surgeon: '', facility: '', note: '' }))).toBe(msg.notBeforeBirth('Date'));
    expect(surgical.safeParse({ procedure: 'Tonsillectomy', date: '1990-01-01', surgeon: '', facility: '', note: '' }).success).toBe(true);
  });

  it('requires the procedure to be specified when Other is picked', () => {
    const other = { procedure: 'Other', otherProcedure: '  ', date: '2020-01-01', surgeon: '', facility: '', note: '' };
    expect(firstError(surgicalHistorySchema.safeParse(other))).toBe(msg.required('Specify Procedure'));
    expect(surgicalHistorySchema.safeParse({ ...other, otherProcedure: 'Pilonidal cyst excision' }).success).toBe(true);
    expect(surgicalHistorySchema.safeParse({ ...other, procedure: 'Appendectomy', otherProcedure: '' }).success).toBe(true);
  });

  it('takes a surgeon name with letters and . \' - only', () => {
    const row = { procedure: 'Tonsillectomy', date: '2020-01-01', surgeon: '', facility: '', note: '' };
    for (const surgeon of ['', "Dr. Renée O'Brien-Smith"]) expect(surgicalHistorySchema.safeParse({ ...row, surgeon }).success).toBe(true);
    for (const surgeon of ['12345 !!@@##', '12345', '!!@@##', '. -', 'Dr 2'])
      expect(firstError(surgicalHistorySchema.safeParse({ ...row, surgeon }))).toBe(msg.invalid('Surgeon'));
  });

  it('rejects a response that belongs to another question', () => {
    expect(socialHistorySchema.safeParse({ ...noQuantity, problemType: 'Stress', response: 'Only a little', detail: '' }).success).toBe(true);
    expect(firstError(socialHistorySchema.safeParse({ ...noQuantity, problemType: 'Stress', response: 'Never', detail: '' }))).toBe(msg.select('Response'));
    const other = { ...noQuantity, problemType: 'Nutrition History', response: 'Other' };
    expect(firstError(socialHistorySchema.safeParse({ ...other, detail: '  ' }))).toBe(msg.required('Detail'));
    expect(socialHistorySchema.safeParse({ ...other, detail: 'Keto' }).success).toBe(true);
  });

  it('bounds the tobacco and alcohol quantities', () => {
    const smoker = { ...noQuantity, problemType: 'Tobacco Use', response: 'Current every day smoker', detail: '' };
    const smoked = { ...smoker, packsPerDay: '1.5', yearsSmoked: '20' };
    expect(socialHistorySchema.safeParse(smoked).success).toBe(true);
    expect(firstError(socialHistorySchema.safeParse({ ...smoked, packsPerDay: '' }))).toBe(msg.required('Packs per Day'));
    expect(firstError(socialHistorySchema.safeParse({ ...smoked, yearsSmoked: '' }))).toBe(msg.required('Years Smoked'));
    expect(socialHistorySchema.safeParse({ ...smoker, response: 'Never smoker' }).success).toBe(true);
    expect(firstError(socialHistorySchema.safeParse({ ...smoked, packsPerDay: '0' }))).toBe(msg.between('Packs per Day', 0.1, 10));
    expect(firstError(socialHistorySchema.safeParse({ ...smoked, yearsSmoked: '2.5' }))).toBe(msg.between('Years Smoked', 0, 100));
    expect(firstError(socialHistorySchema.safeParse({ ...smoked, drinksPerWeek: '201' }))).toBe(msg.between('Drinks per Week', 0, 200));
  });

  it("caps years smoked at the patient's age", () => {
    const schema = buildSocialHistorySchema(dayjs().subtract(27, 'year').format('YYYY-MM-DD'));
    const smoked = { ...noQuantity, problemType: 'Tobacco Use', response: 'Current every day smoker', detail: '', packsPerDay: '1' };
    expect(firstError(schema.safeParse({ ...smoked, yearsSmoked: '50' }))).toBe("Years Smoked cannot be more than the patient's age.");
    expect(schema.safeParse({ ...smoked, yearsSmoked: '27' }).success).toBe(true);
  });
});
