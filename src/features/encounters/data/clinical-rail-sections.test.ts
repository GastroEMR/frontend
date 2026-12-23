import { describe, expect, it } from 'vitest';
import type { PatientAllergy, PatientClinicalSummary, PatientDiagnosis, PatientMedicalHistory, PatientSocialHistory, PatientVital } from '../../../sdk/schemas';
import type { VisitNoteField } from '../constants/visit-note-templates';
import { allergyItems, copyPlan, diagnosisItems, findNoteField, medicalItems, medicationSource, railSections, sectionText, socialItems, vitalItems } from './clinical-rail-sections';

const vital = { uuid: 'v1', recorded_on: '2026-09-24', recorded_time: '08:02:00', blood_pressure: '118/74', pulse: 72, pain_score: null, height_in: null, weight_lb: '135.4', bmi: null, weight_note: 'Down 4 lb' } as PatientVital;

describe('clinical rail sections', () => {
  it('lists one row per recorded measurement and skips blanks', () => {
    const items = vitalItems(vital);
    expect(items.map((i) => i.text)).toEqual(['BP 118/74 mmHg', 'Pulse 72 bpm', 'Weight 135.4 lb']);
    expect(items[2].meta).toContain('Down 4 lb');
    expect(vitalItems(undefined)).toEqual([]);
  });

  it('shows a resolved diagnosis as resolved, an open one as since onset', () => {
    const [open, resolved] = diagnosisItems([
      { uuid: 'a', icd_code: 'K50.00', icd_description: 'Crohn', diagnosis_type: 'Chronic', status: 'Active', onset_date: '2019-04-12' },
      { uuid: 'b', icd_code: 'K60.3', icd_description: 'Fistula', diagnosis_type: 'Acute', status: 'Historical', onset_date: '2022-03-10', resolve_date: '2022-09-01' },
    ] as PatientDiagnosis[]);
    expect(open.meta).toMatch(/^K50\.00 · Chronic · Active since /);
    expect(resolved.meta).toMatch(/Resolved /);
  });

  it('copies a section as one line', () => {
    expect(sectionText({ label: 'Allergies', items: [{ key: '1', text: 'Latex' }, { key: '2', text: 'Egg', meta: 'hives' }] })).toBe('Allergies: Latex; Egg — hives.');
  });

  it('reads an allergy as allergen with type, severity and reaction', () => {
    const [row] = allergyItems([{ uuid: 'a', allergen: 'Penicillin', allergy_type: 'Drug', severity: 'Severe', reaction: 'Hives' } as PatientAllergy]);
    expect(row).toEqual({ key: 'a', text: 'Penicillin', meta: 'Drug · Severe · Hives' });
  });

  it('says whose triage the medication list is', () => {
    const meds = { source_appointment: 'visit', source_date: '2026-09-01T10:00:00Z', results: [] };
    expect(medicationSource(meds, 'visit')).toBe('This visit');
    expect(medicationSource(meds, 'other')).toMatch(/^From triage on /);
    expect(medicationSource({ source_appointment: null, source_date: null, results: [] }, 'visit')).toBeUndefined();
  });

  describe('railSections', () => {
    const page = <T,>(results: T[], count = results.length) => ({ count, results });
    const summary = (over: Partial<PatientClinicalSummary> = {}): PatientClinicalSummary => ({
      diagnoses: page([{ uuid: 'd', icd_code: 'K21.9', icd_description: 'GERD', diagnosis_type: 'Chronic', status: 'Active', onset_date: '2024-01-01' } as PatientDiagnosis], 25),
      allergies: page([]),
      medical_history: page([]),
      surgical_history: page([]),
      social_history: page([]),
      medications: { source_appointment: 'visit', source_date: null, results: [{ name: 'Omeprazole', dose: '20 mg', frequency: 'daily' }] },
      vitals: page([vital], 7),
      documents: page([]),
      ...over,
    } as PatientClinicalSummary);

    it('counts what the chart holds beyond the page, except vitals and medications', () => {
      const byId = Object.fromEntries(railSections(summary(), 'visit').map((s) => [s.id, s]));
      expect(byId.diagnosis.more).toBe(24);
      expect(byId.vitals.more).toBeUndefined();
      expect(byId.medications.more).toBeUndefined();
      expect(byId.medications.note).toBe('This visit');
    });

    it('leaves out a section the role may not read', () => {
      const ids = railSections(summary({ vitals: null, documents: null }), 'visit').map((s) => s.id);
      expect(ids).toEqual(['diagnosis', 'allergies', 'medications', 'medical', 'surgical', 'social']);
    });
  });
});

describe('copyPlan (the rail Copy into the note)', () => {
  const fields = (steps: ReturnType<typeof copyPlan>) => steps.map((step) => [step.items.map((i) => i.text), step.tries.map((t) => t.field)]);

  it('sends a section to its own note section, a diagnosis as a code line', () => {
    const diagnosis = diagnosisItems([{ uuid: 'd1', icd_code: 'K21.9', icd_description: 'GERD' } as PatientDiagnosis]);
    const [step] = copyPlan({ id: 'diagnosis' }, diagnosis, () => '');
    expect(step.tries).toEqual([{ field: 'impressions-diagnoses', insert: { lines: ['K21.9 - GERD'] } }]);
    expect(fields(copyPlan({ id: 'allergies' }, [{ key: 'a', text: 'Latex' }], () => ''))).toEqual([[['Latex'], ['allergies']]]);
  });

  it('splits social history by answer, each falling back to a "Social History" text box', () => {
    const social = socialItems([
      { uuid: 's1', problem_type: 'Tobacco Use', response: 'Never' },
      { uuid: 's2', problem_type: 'Education Level', response: 'College' },
    ] as PatientSocialHistory[]);
    expect(fields(copyPlan({ id: 'social' }, social, () => ''))).toEqual([
      [['Tobacco Use · Never'], ['tobacco', 'social-history-text']],
      [['Education Level · College'], ['social-history-text']],
    ]);
    const box = { key: '3', type: 'textarea', label: 'Social History' } as VisitNoteField;
    expect(findNoteField([box], 'social-history-text')).toBe(box);
  });

  it('sends a vitals set whole: the single entry first, else a table row, else a vitals text box', () => {
    const set = { uuid: 'v1', recorded_time: '08:00:00', blood_pressure: '120/80' } as PatientVital;
    const [step] = copyPlan({ id: 'vitals', vitals: set }, [{ key: 'bp', text: 'BP' }], () => 'line');
    expect(step.tries.map((t) => t.field)).toEqual(['vital-signs-single-entry', 'vital-signs-multiple-entries', 'vitals-text']);
    expect(step.tries[0].insert).toEqual({ line: 'line' });
    expect(step.tries[2].insert).toEqual({ lines: ['line'] });
  });

  it('finds the note field Copy writes into: by catalog key, by title, and a vitals text box for vitals only (KAN-1951)', () => {
    const plan: VisitNoteField = { key: 's1', type: 'textarea', label: 'Plan', source: 'plan' };
    const vitals: VisitNoteField = { key: 's2', type: 'textarea', label: 'Vital Signs:', source: 'subjective' };
    const fields = [plan, vitals];
    expect(findNoteField(fields, 'plan')).toBe(plan);
    expect(findNoteField(fields, 'Plan')).toBe(plan);
    expect(findNoteField(fields, 'vitals-text')).toBe(vitals);
    expect(findNoteField([{ ...vitals, label: 'Vitality' }], 'vitals-text')).toBeUndefined();
    expect(findNoteField(fields, 'allergies')).toBeUndefined();
  });

  it('a past visit answer goes to the section of the same name; Documents go nowhere', () => {
    expect(fields(copyPlan({ id: 'note-1' }, [{ key: 'p', text: 'Plan', noteField: 'Plan', noteLine: 'Rest' }], () => ''))).toEqual([[['Plan'], ['Plan']]]);
    expect(fields(copyPlan({ id: 'documents' }, [{ key: 'd', text: 'Scan.pdf' }], () => ''))).toEqual([[['Scan.pdf'], []]]);
  });
});

describe('medicalItems', () => {
  it('lists current conditions first and marks Resolved ones', () => {
    const items = medicalItems([
      { uuid: 'm1', condition: 'QA814 Migraine', status: 'Resolved' },
      { uuid: 'm2', condition: 'Hypothyroidism', status: 'Active' },
      { uuid: 'm3', condition: 'IBS', status: 'Chronic' },
    ] as PatientMedicalHistory[]);
    expect(items.map((i) => [i.text, i.pastTag])).toEqual([['Hypothyroidism', undefined], ['IBS', undefined], ['QA814 Migraine', 'Resolved']]);
  });
});
