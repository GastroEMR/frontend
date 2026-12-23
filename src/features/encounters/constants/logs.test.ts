import { describe, expect, it } from 'vitest';
import { msg } from '../../../lib/field-schemas';
import '../../../lib/dayjs';
import { LOGS, type LogRow, buildLogSchema, doseOptions, isFutureTime, isReversal, logFormValues, logPayload, logPlaceholder, medTotal, propofolWarning, withdrawalLabel } from './logs';

describe('medTotal', () => {
  it('adds the waste to the dose in the dose unit', () => {
    expect(medTotal({ dose: '4 g', wasted: true, waste_amount: '0.5' })).toBe('4.5 g');
    expect(medTotal({ dose: '78 mL', wasted: true, waste_amount: '60ml' })).toBe('138 mL');
    expect(medTotal({ dose: '0.1 mg', wasted: true, waste_amount: '0.2 mg' })).toBe('0.3 mg');
    expect(medTotal({ dose: '2 mg', wasted: false, waste_amount: '' })).toBe('2 mg');
    expect(medTotal({ dose: '4 mg', wasted: true, waste_amount: '500 mcg' })).toBe('4 mg + 500 mcg');
  });
});

describe('buildLogSchema', () => {
  it('requires the marked fields and checks ranges with msg sentences', () => {
    const schema = buildLogSchema(LOGS.vitals.fields);
    const result = schema.safeParse({ ...logFormValues(LOGS.vitals.fields), systolic: '700', diastolic: '' });
    expect(result.success).toBe(false);
    const messages = Object.fromEntries(result.error!.issues.map((i) => [String(i.path[0]), i.message]));
    expect(messages.systolic).toBe(msg.max('Systolic BP', 300));
    expect(messages.diastolic).toBe(msg.required('Diastolic BP'));
    expect(messages.initials).toBeUndefined(); // stamped by the server
  });

  it('holds a note to the server limits, Content included (KAN-2026)', () => {
    const schema = buildLogSchema(LOGS.letters.fields);
    const result = schema.safeParse({ ...logFormValues(LOGS.letters.fields), kind: 'Patient', initials: 'PB', recipient: 'r'.repeat(151), subject: 's'.repeat(256), body: 'b'.repeat(10001) });
    const messages = Object.fromEntries(result.error!.issues.map((i) => [String(i.path[0]), i.message]));
    expect(messages.recipient).toBe(msg.maxLength('Recipient', 150));
    expect(messages.subject).toBe(msg.maxLength('Subject', 255));
    expect(messages.body).toBe(msg.maxLength('Content', 10000));
  });

  it('wants systolic above diastolic', () => {
    const schema = buildLogSchema(LOGS.vitals.fields);
    const base = { ...logFormValues(LOGS.vitals.fields), initials: 'KB' };
    const systolicError = (systolic: string, diastolic: string) =>
      schema.safeParse({ ...base, systolic, diastolic }).error?.issues.find((i) => i.path[0] === 'systolic')?.message;
    expect(systolicError('80', '120')).toBe('Systolic BP must be greater than Diastolic BP.');
    expect(systolicError('80', '80')).toBe('Systolic BP must be greater than Diastolic BP.');
    expect(systolicError('120', '80')).toBeUndefined();
  });

  it('refuses a vitals time later than now on the encounter day, on the browser clock', () => {
    // Local wall times (no zone suffix): it is 17:40 on 12 Oct 2026, and the case started at 15:30.
    const local = (s: string) => new Date(s).toISOString();
    const day = { start: local('2026-10-12T15:30:00') };
    const now = local('2026-10-12T17:40:00');
    expect(isFutureTime('23:59', day, now)).toBe(true);
    expect(isFutureTime('17:41', day, now)).toBe(true);
    expect(isFutureTime('17:40', day, now)).toBe(false); // the current time saves
    expect(isFutureTime('23:59', { start: local('2026-10-11T15:30:00') }, now)).toBe(false); // yesterday's case
    // A case opened ahead of its date: judged on today's clock, so the current time still saves.
    expect(isFutureTime('17:40', { start: local('2026-10-13T15:30:00') }, now)).toBe(false);
    expect(isFutureTime('23:59', { start: local('2026-10-13T15:30:00') }, now)).toBe(true);

    const schema = buildLogSchema(LOGS.vitals.fields, { start: new Date().toISOString() });
    const base = { ...logFormValues(LOGS.vitals.fields), systolic: '120', diastolic: '80', initials: 'KB' };
    const at = (recorded_at: string) => schema.safeParse({ ...base, recorded_at }).error?.issues.find((i) => i.path[0] === 'recorded_at')?.message;
    expect(at('00:00')).toBeUndefined();
    expect(at(new Date().toTimeString().slice(0, 5))).toBeUndefined(); // the field's default, now
    if (new Date().getHours() < 23) expect(at('23:59')).toBe('Time cannot be in the future.');
  });
});

describe('logPlaceholder', () => {
  it('reads "Select …" / "Enter …", lowering only a leading capital', () => {
    const f = LOGS.vitals.fields;
    expect(logPlaceholder(f.find((x) => x.key === 'phase')!)).toBe('Select');
    expect(logPlaceholder(f.find((x) => x.key === 'systolic')!)).toBe('Enter systolic BP');
    expect(logPlaceholder(f.find((x) => x.key === 'spo2')!)).toBe('Enter SpO₂ (%)');
  });

  it('asks for waste details only while the waste toggle is on', () => {
    const schema = buildLogSchema(LOGS['meds-given'].fields);
    const base = { ...logFormValues(LOGS['meds-given'].fields), name: 'Propofol', given_count: '1', given_by: 'KB' };
    expect(schema.safeParse(base).success).toBe(true);
    const wasted = schema.safeParse({ ...base, wasted: true });
    expect(wasted.success).toBe(false);
    expect(wasted.error!.issues.map((i) => String(i.path[0])).sort()).toEqual(['waste_amount', 'waste_witness']); // the reason defaults to "Part-dose discarded"
  });

  it('requires a whole Given count of at least 1, and no Dose field (KAN-2605)', () => {
    const f = LOGS['meds-given'].fields;
    expect(f.some((x) => x.key === 'dose' || x.key === 'custom_dose')).toBe(false);
    const base = { ...logFormValues(f), name: 'Propofol', given_by: 'KB' };
    expect(logFormValues(f).given_count).toBe('');
    expect(buildLogSchema(f).safeParse({ ...base, given_count: '' }).success).toBe(false);
    expect(buildLogSchema(f).safeParse({ ...base, given_count: '0' }).success).toBe(false);
    expect(buildLogSchema(f).safeParse({ ...base, given_count: '2' }).success).toBe(true);
    expect(logPayload(f, { ...base, given_count: '2' }).given_count).toBe(2);
  });
});

describe('logPayload', () => {
  it('sends numbers as numbers, blanks as null and clears hidden waste fields', () => {
    const payload = logPayload(LOGS['meds-given'].fields, { name: 'Midazolam', given_count: '1', route: 'IV', given_at: '08:06', given_by: 'KB', wasted: false, waste_amount: '1 mg', waste_reason: 'Spillage', waste_witness: 'JL' });
    expect(payload.wasted).toBe(false);
    expect(payload.waste_amount).toBe('');
    const vitals = logPayload(LOGS.vitals.fields, { ...logFormValues(LOGS.vitals.fields), systolic: '120', diastolic: '80', heart_rate: '' });
    expect(vitals.systolic).toBe(120);
    expect(vitals.heart_rate).toBeNull();
    expect(vitals.ramsay).toBeNull(); // a blank optional Ramsay is null, not "" (the server refused "")
  });

  it('opens a new IV as NS 250 ml wide open', () => {
    expect(logFormValues(LOGS.iv.fields)).toMatchObject({ solution: 'NS', volume_ml: '250', rate_ml_h: 'Wide open' });
  });

  it('round-trips a stored row into form values', () => {
    const values = logFormValues(LOGS.iv.fields, { uuid: 'x', initials: 'KB', note: '', created_at: '', solution: 'NS', volume_ml: 500, rate_ml_h: 125, started_at: '07:50:00' });
    expect(values).toMatchObject({ solution: 'NS', volume_ml: '500', rate_ml_h: '125', started_at: '07:50:00', initials: 'KB' }); // a hidden stamp keeps its seconds
  });
});

describe('design fields', () => {
  it('sends "Verified aloud" as a boolean and labels the IV bag by name', () => {
    const values = logFormValues(LOGS.times.fields);
    expect(values.verified).toBe('yes');
    expect(logPayload(LOGS.times.fields, { ...values, verified: 'no' }).verified).toBe(false);
    expect(LOGS.iv.columns[0].render({ uuid: 'x', initials: '', note: '', created_at: '', solution: 'HALF_NS' })).toBe('Sodium chloride 0.45%');
  });

  it('offers the chosen drug\'s doses, and every dose for a drug off the list', () => {
    expect(doseOptions('Fentanyl').map((o) => o.value)).toEqual(['25 mcg', '50 mcg', '75 mcg', '100 mcg', '125 mcg', '150 mcg', '175 mcg', '200 mcg', '250 mcg', '300 mcg', 'custom']);
    expect(doseOptions('Ketamine').length).toBeGreaterThan(10);
  });

  it('puts the cart vial\'s strength first and keeps an off-list drug to its vial\'s unit', () => {
    expect(doseOptions('Midazolam', '1 mg').map((o) => o.value)).toEqual(['1 mg', '0.5 mg', '2 mg', '3 mg', '5 mg', 'custom']);
    expect(doseOptions('Test', '12 mcg').every((o) => o.value.endsWith(' mcg') || o.value === 'custom')).toBe(true);
    expect(doseOptions('Test', '12 mcg')[0].value).toBe('12 mcg');
  });

  it('loads a medication row for edit and sends its cart link back', () => {
    const f = LOGS['meds-given'].fields;
    const row = { uuid: 'r', initials: '', note: '', created_at: '', medication: 'm-uuid', name: 'Fentanyl', dose: '37.5 mcg', route: 'SL', given_at: '08:06:00', given_by: 'KB', given_count: 2 };
    const values = logFormValues(f, row);
    expect(values).toMatchObject({ medication: 'm-uuid', name: 'Fentanyl', route: 'SL', given_at: '08:06', given_by: 'KB', given_count: '2' });
    // An older row's dose is never sent back, so the server keeps it.
    expect('dose' in logPayload(f, values)).toBe(false);
    expect(logPayload(f, { ...values, medication: '' }).medication).toBeNull();
    expect(LOGS['meds-given'].columns.find((c) => c.id === 'route')?.render({ uuid: 'x', initials: '', note: '', created_at: '', route: 'INH' })).toBe('Inhalation');
  });

  it('flags an Aldrete below the discharge threshold', () => {
    expect(LOGS.aldrete.flagged?.({ uuid: 'x', initials: '', note: '', created_at: '', total: 7 })).toBe(true);
    expect(LOGS.aldrete.flagged?.({ uuid: 'x', initials: '', note: '', created_at: '', total: 9 })).toBe(false);
  });

  it('dates every Aldrete score and marks only a discharge one as latest (KAN-1872)', () => {
    const recorded = LOGS.aldrete.columns.find((c) => c.id === 'created_at')!;
    const row = { uuid: 'x', initials: '', note: '', created_at: '2026-10-14T09:00:00.100Z' };
    // An edited score shows its update time instead of the recorded one.
    expect(recorded.render({ ...row, updated_at: '2026-10-14T10:15:00Z' })).toBe(recorded.render({ ...row, created_at: '2026-10-14T10:15:00Z' }));
    expect(recorded.render({ ...row, updated_at: '2026-10-14T10:15:00Z' })).not.toBe(recorded.render(row));
    // Date on the first line, time on the second.
    expect(recorded.render(row).split('\n')).toHaveLength(2);
    const latest = LOGS.aldrete.latest as (r: LogRow) => boolean;
    expect(latest({ uuid: 'x', initials: '', note: '', created_at: '', phase: 'Baseline' })).toBe(false);
    expect(latest({ uuid: 'x', initials: '', note: '', created_at: '', phase: 'Post Procedure' })).toBe(false);
    expect(latest({ uuid: 'x', initials: '', note: '', created_at: '', phase: 'Discharge' })).toBe(true);
  });
});

describe('letters', () => {
  it('files a note with the moment it is recorded (the server requires sent_at)', () => {
    const payload = logPayload(LOGS.letters.fields, { ...logFormValues(LOGS.letters.fields), kind: 'Patient', recipient: 'A', subject: 'S', body: 'B', initials: 'CT' });
    expect(String(payload.sent_at)).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('sends the name typed under "Other" as the recipient, and requires it', () => {
    const f = LOGS.letters.fields;
    const base = { ...logFormValues(f), kind: 'Clinician', subject: 'S', body: 'B', initials: 'CT' };
    const payload = logPayload(f, { ...base, recipient: 'Other', recipient_other: 'Dr Lee' });
    expect(payload.recipient).toBe('Dr Lee');
    expect(payload).not.toHaveProperty('recipient_other');
    expect(logPayload(f, { ...base, recipient: 'Dr Kim', recipient_other: 'stale' }).recipient).toBe('Dr Kim');
    const issues = buildLogSchema(f).safeParse({ ...base, recipient: 'Other' }).error?.issues.map((i) => i.path[0]);
    expect(issues).toContain('recipient_other');
  });

  it('sends the Way of media as `routes` with where each went, for Clinician and Patient notes', () => {
    const f = LOGS.letters.fields;
    const base = { ...logFormValues(f), recipient: 'A', subject: 'S', body: 'B', initials: 'CT' };
    const both = logPayload(f, { ...base, kind: 'Patient', routes: 'both', fax_to: '555-0100', email_to: 'a@b.co' });
    expect(both.routes).toEqual([{ via: 'fax', to: '555-0100' }, { via: 'email', to: 'a@b.co' }]);
    expect(both).not.toHaveProperty('email_to');
    expect(logPayload(f, { ...base, kind: 'Clinician', routes: 'fax', fax_to: '555-0199' }).routes).toEqual([{ via: 'fax', to: '555-0199' }]);
    // An older Recall note never went out.
    expect(logPayload(f, { ...base, kind: 'Recall', routes: 'email', email_to: 'a@b.co' }).routes).toEqual([]);

    const issues = (values: Record<string, unknown>) => buildLogSchema(f).safeParse({ ...base, ...values }).error?.issues.map((i) => i.path[0]) ?? [];
    expect(issues({ kind: 'Patient' })).toContain('routes');
    expect(issues({ kind: 'Clinician' })).toContain('routes');
    expect(issues({ kind: 'Clinician', routes: 'both' })).toEqual(expect.arrayContaining(['email_to', 'fax_to']));
    expect(issues({ kind: 'Patient', routes: 'email', email_to: 'nope' })).toContain('email_to');
    expect(issues({ kind: 'Patient', routes: 'email', email_to: 'a@b.co' })).toEqual([]);
    // Each Type checks the shape: an email address, a 10-digit fax number.
    for (const kind of ['Clinician', 'Patient']) {
      expect(issues({ kind, routes: 'both', email_to: 'a@b', fax_to: '555-0100' })).toEqual(['email_to', 'fax_to']);
      expect(issues({ kind, routes: 'both', email_to: 'a@b.co', fax_to: '(701) 555-0100' })).toEqual([]);
    }
    // Labelled by the note's Type: "Clinician Fax number", "Patient Email".
    const messages = (values: Record<string, unknown>) => buildLogSchema(f).safeParse({ ...base, ...values }).error!.issues.map((i) => i.message);
    expect(messages({ kind: 'Clinician', routes: 'fax' })).toContain(msg.required('Clinician Fax number'));
    expect(messages({ kind: 'Patient', routes: 'email', email_to: 'nope' })).toContain(msg.invalid('Patient Email'));
  });
});

describe('medication rules', () => {
  it('flags reversal agents and the propofol egg/soy conflict', () => {
    expect(isReversal('Naloxone')).toBe(true);
    expect(isReversal('Propofol')).toBe(false);
    expect(propofolWarning('Propofol', ['Egg'])).not.toBeNull();
    expect(propofolWarning('Propofol', ['Penicillin'])).toBeNull();
    expect(propofolWarning('Midazolam', ['Egg'])).toBeNull();
  });
});

describe('withdrawalLabel (KAN-2098)', () => {
  it('is End of Procedure Time minus Cecum Time, once both are recorded', () => {
    expect(withdrawalLabel('09:05:00', '09:17')).toBe('12.0 min');
    expect(withdrawalLabel('22:15:00', '22:30:00')).toBe('15.0 min'); // QA saw 705 min from an IST browser
    expect(withdrawalLabel('09:05', undefined)).toBe('—');
  });
});
