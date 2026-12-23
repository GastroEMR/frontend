import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import { fourBoxes } from '../../constants/report';
import {
  fromCoding, initialCoding, lineFromPick, MAX_DIAGNOSES, noteCodes, toCodingPayload, visitCodingSchema, type VisitCodingLineValues, type VisitCodingValues,
} from './visit-coding-schema';

const dx = (n: number) => ({ uuid: `icd-${n}`, code: `K${n}`, description: `Dx ${n}` });
const line = (patch: Partial<VisitCodingLineValues> = {}): VisitCodingLineValues => ({
  procedure: 'cpt-1', code: '99213', description: 'Office visit', units: '1', modifiers: fourBoxes([]), pointers: ['icd-1'], ...patch,
});
const values = (patch: Partial<VisitCodingValues> = {}): VisitCodingValues => ({ diagnoses: [dx(1), dx(2)], lines: [line()], ...patch });
const messages = (v: VisitCodingValues) => {
  const r = visitCodingSchema.safeParse(v);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe('noteCodes', () => {
  it('reads the picked codes of a note codes field, once each, skipping typed text', () => {
    expect(noteCodes('K21.9 - GERD\nsee referral letter\nI10 - Essential hypertension\nK21.9 - GERD')).toEqual(['K21.9', 'I10']);
    expect(noteCodes(undefined)).toEqual([]);
  });
});

describe('initialCoding', () => {
  const noted = { editable: true, impressions: [dx(1), dx(2)], procedures: [{ uuid: 'cpt-1', code: '99213', description: 'Office visit' }] };

  it("opens a visit never coded with the note's codes (KAN-2050)", () => {
    expect(initialCoding({ ...noted, diagnoses: [], lines: [] })).toEqual({ diagnoses: [dx(1), dx(2)], lines: [line()] });
  });

  it('keeps saved codes, and never fills a locked visit', () => {
    const saved = [{ code: 'icd-3', code_value: 'K3', description: 'Dx 3', sequence: 1 }];
    expect(initialCoding({ ...noted, diagnoses: saved, lines: [] }).diagnoses).toEqual([dx(3)]);
    expect(initialCoding({ ...noted, editable: false, diagnoses: [], lines: [] })).toEqual({ diagnoses: [], lines: [] });
  });
});

describe('visitCodingSchema', () => {
  it('accepts a coded visit', () => {
    expect(messages(values())).toEqual([]);
  });

  it(`caps diagnoses at ${MAX_DIAGNOSES}`, () => {
    expect(messages(values({ diagnoses: Array.from({ length: 12 }, (_, i) => dx(i + 1)) }))).toEqual([]);
    expect(messages(values({ diagnoses: Array.from({ length: 13 }, (_, i) => dx(i + 1)) }))).toContain(msg.max('Diagnoses', 12));
  });

  it('allows at most four pointers, each naming a listed diagnosis', () => {
    const five = Array.from({ length: 5 }, (_, i) => dx(i + 1));
    expect(messages(values({ diagnoses: five, lines: [line({ pointers: five.slice(0, 4).map((d) => d.uuid) })] }))).toEqual([]);
    expect(messages(values({ diagnoses: five, lines: [line({ pointers: five.map((d) => d.uuid) })] }))).toContain(msg.max('Diagnosis Pointers', 4));
    expect(messages(values({ lines: [line({ pointers: ['icd-9'] })] }))).toContain(msg.invalid('Diagnosis Pointer'));
  });

  it('takes up to four two-character modifiers, blanks allowed', () => {
    expect(messages(values({ lines: [line({ modifiers: ['26', 'lt', '', ''] })] }))).toEqual([]);
    expect(messages(values({ lines: [line({ modifiers: ['2', '', '', ''] })] }))).toContain(msg.invalid('Modifier'));
    expect(messages(values({ lines: [line({ modifiers: ['26', 'LT', 'XS', '59', '25'] })] }))).toContain(msg.max('Modifiers', 4));
  });

  it('needs units above zero', () => {
    expect(messages(values({ lines: [line({ units: '1.5' })] }))).toEqual([]);
    expect(messages(values({ lines: [line({ units: '0' })] }))).toContain(msg.between('Units', '0.01', 99));
    expect(messages(values({ lines: [line({ units: '' })] }))).toContain(msg.required('Units'));
    expect(messages(values({ lines: [line({ units: 'x' })] }))).toContain(msg.invalid('Units'));
  });
});

describe('payload mapping', () => {
  it('sends diagnoses in order, pointers as sequences and only the filled modifiers', () => {
    const v = values({ diagnoses: [dx(2), dx(1)], lines: [line({ units: ' 2 ', modifiers: ['lt', '', '59', ''], pointers: ['icd-1', 'icd-2'] })] });
    expect(toCodingPayload(v)).toEqual({
      diagnoses: ['icd-2', 'icd-1'],
      lines: [{ procedure: 'cpt-1', units: '2', modifiers: ['LT', '59'], diagnosis_pointers: [2, 1] }],
    });
  });

  it('reads the server shape back into the form, sorted by sequence', () => {
    const form = fromCoding({
      diagnoses: [
        { code: 'icd-2', code_value: 'K2', description: 'Dx 2', sequence: 2 },
        { code: 'icd-1', code_value: 'K1', description: 'Dx 1', sequence: 1 },
      ],
      lines: [{ procedure: 'cpt-1', code: '99213', description: 'Office visit', units: '1.00', modifiers: ['25'], diagnosis_pointers: [2] }],
    });
    expect(form.diagnoses.map((d) => d.code)).toEqual(['K1', 'K2']);
    expect(form.lines[0]).toEqual(line({ modifiers: ['25', '', '', ''], pointers: ['icd-2'] }));
    expect(toCodingPayload(form).lines[0].diagnosis_pointers).toEqual([2]);
  });

  it('starts a picked line on one unit, the master modifiers and the first diagnosis', () => {
    expect(lineFromPick({ key: 'cpt-9', value: '45378 - Colonoscopy - diagnostic', chip: '45378', modifier: '26, lt' }, 'icd-1')).toEqual({
      procedure: 'cpt-9', code: '45378', description: 'Colonoscopy - diagnostic', units: '1', modifiers: ['26', 'LT', '', ''], pointers: ['icd-1'],
    });
    expect(lineFromPick({ key: 'cpt-9', value: '99213 - Visit', chip: '99213' }).pointers).toEqual([]);
  });
});
