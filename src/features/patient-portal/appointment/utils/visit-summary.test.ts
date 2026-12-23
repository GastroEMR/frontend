import { describe, expect, it } from 'vitest';
import type { SummaryProcedure } from '../../../../sdk/schemas';
import type { VisitNoteTemplate } from '../../../encounters';
import { buildVisitSummary, isWideBand } from './visit-summary';

// A note template as `toVisitNoteTemplate` hands it over: fields carry their catalog key as `source`.
const template = {
  id: 't', title: 'GI Follow-up Visit', type: 'visit', inactive: false,
  sections: [
    { id: 'h', title: '', fields: [{ key: 's0', type: 'auto', label: 'Patient Name', source: 'patient-name' }] },
    { id: 'a', title: 'Chief Complaint', fields: [{ key: 's1', type: 'textarea', label: 'Chief Complaint', source: 'chief-complaint' }] },
    { id: 'b', title: 'Assessment', fields: [{ key: 's2', type: 'textarea', label: 'Assessment', source: 'assessment' }] },
    { id: 'c', title: 'Vitals', fields: [{ key: 's3', type: 'lookup', label: 'Vitals', source: 'vital-signs-single-entry', control: 'vitals' }] },
    { id: 'd', title: 'Diagnoses', fields: [{ key: 's4', type: 'lookup', label: 'Impressions/Diagnoses', source: 'impressions-diagnoses', control: 'icd' }] },
    { id: 'e', title: 'Plan', fields: [{ key: 's5', type: 'textarea', label: 'Additional Notes', source: 'additional-notes' }] },
    { id: 'f', title: 'Orders', fields: [{ key: 's6', type: 'textarea', label: 'Orders', source: 'orders' }] },
    { id: 'g', title: 'Odd one', fields: [{ key: 's7', type: 'textarea', label: 'Free Text', source: 'free-text-area' }] },
  ],
} as unknown as VisitNoteTemplate;

describe('buildVisitSummary', () => {
  it('sorts every answered field into the design sections, in the design order', () => {
    const cards = buildVisitSummary(template, {
      s0: 'Grace Nolan',
      s1: 'Heartburn after dinner.',
      s2: 'GERD, improving.',
      s3: '08-08-2026 11:05 AM · BP 118/76 · Pulse 76 · Temp — · RR — · Ht 68 in · Wt 175 lb · BMI 26.6 · Pain —',
      s4: 'K21.9 - GERD without esophagitis\nK44.9 - Diaphragmatic hernia',
      s5: 'Take the pantoprazole before breakfast.\nKeep a food diary.',
      s6: 'Iron studies',
      s7: 'Anything else',
    });
    expect(cards.map((card) => card.title)).toEqual([
      'What we talked about', 'What we measured', 'What we are treating', 'How to look after yourself', 'Tests we ordered', 'More from your visit',
    ]);
    expect(cards[0].blocks).toEqual([{ kind: 'prose', items: [
      { label: 'Chief Complaint', text: 'Heartburn after dinner.' }, { label: 'Assessment', text: 'GERD, improving.' },
    ] }]);
    // Readings the nurse did not take ("—") are left out, not printed as blanks.
    expect(cards[1].blocks).toEqual([{ kind: 'band', cells: [
      { label: 'Recorded', value: '08-08-2026 11:05 AM' }, { label: 'Blood pressure', value: '118/76' }, { label: 'Pulse', value: '76' },
      { label: 'Height', value: '68 in' }, { label: 'Weight', value: '175 lb' }, { label: 'BMI', value: '26.6' },
    ] }]);
    expect(cards[2].blocks).toEqual([{ kind: 'band', cells: [
      { label: 'K21.9', value: 'GERD without esophagitis' }, { label: 'K44.9', value: 'Diaphragmatic hernia' },
    ] }]);
    expect(cards[3].blocks).toEqual([{ kind: 'list', groups: [
      { label: 'Additional Notes', lines: ['Take the pantoprazole before breakfast.', 'Keep a food diary.'] },
    ] }]);
  });

  it('leaves out sections the note says nothing about, and the patient identity header rows', () => {
    expect(buildVisitSummary(template, { s0: 'Grace Nolan', s1: '   ' })).toEqual([]);
  });

  it('opens with a card per signed report, every field the report form holds (KAN-2656)', () => {
    const report = (over: Partial<SummaryProcedure>): SummaryProcedure => ({
      kind: 'colonoscopy', title: 'Colonoscopy', procedures: [], indication: '', diagnoses: [], rows: [], findings: [], biopsies: [],
      impression: '', recommendations: [], photos: [], signed_name: '', signed_at: null, ...over,
    });
    const colonoscopy = report({
      procedures: [{ code: '45380', name: 'Colonoscopy, with biopsy', modifiers: ['59', 'PT'], units: 2 }, { code: '45385', name: 'Colonoscopy, with snare', modifiers: [], units: 1 }],
      indication: 'Screening', diagnoses: [{ code: 'Z12.11', description: 'Screening for colon cancer' }],
      rows: [{ label: 'Depth Reached', value: 'Cecum' }], findings: ['A 4 mm polyp in the cecum.'],
      biopsies: [{ label: 'A', location: 'Cecum', instruments: [] }], impression: 'Small polyp removed.',
      recommendations: ['Follow up biopsy results'], photos: [{ uuid: 'p1', caption: 'Cecum' }], signed_name: 'Dr Ethan Anderson',
    });
    const [colon, egd, ...rest] = buildVisitSummary(null, {}, [colonoscopy, report({ kind: 'egd', title: 'EGD', indication: 'Reflux' }), report({ title: 'Sigmoidoscopy' })]);
    expect(rest).toEqual([]); // a report with nothing filled in has no card
    expect(colon.title).toBe('Your procedure — Colonoscopy');
    expect(colon.blocks).toEqual([
      { kind: 'table', label: 'Procedures performed', columns: ['Code', 'Procedure', 'Modifiers', 'Units'], rows: [
        ['45380', 'Colonoscopy, with biopsy', '59, PT', '2'], ['45385', 'Colonoscopy, with snare', '—', '1'],
      ] },
      { kind: 'band', cells: [{ label: 'Diagnostic Indication', value: 'Screening', full: true }] },
      { kind: 'table', label: 'Diagnosis Codes (ICD-10)', columns: ['Code', 'Description'], rows: [['Z12.11', 'Screening for colon cancer']] },
      { kind: 'band', cells: [{ label: 'Depth Reached', value: 'Cecum' }] },
      { kind: 'list', labelled: true, groups: [{ label: 'Findings', lines: ['A 4 mm polyp in the cecum.'] }] },
      { kind: 'table', label: 'Biopsies / Specimens', columns: ['Label', 'Location', 'Instruments'], rows: [['A', 'Cecum', '—']] },
      { kind: 'band', cells: [{ label: 'Impression / Summary', value: 'Small polyp removed.', full: true }] },
      { kind: 'list', labelled: true, groups: [{ label: 'Recommendations', lines: ['Follow up biopsy results'] }] },
      { kind: 'photos', label: 'Procedure Photos', photos: [{ uuid: 'p1', caption: 'Cecum' }] },
      { kind: 'band', cells: [{ label: 'Endoscopist', value: 'Dr Ethan Anderson' }] },
    ]);
    expect(egd).toEqual({ id: 'procedure-1', title: 'Your procedure — EGD', blocks: [{ kind: 'band', cells: [{ label: 'Diagnostic Indication', value: 'Reflux', full: true }] }] });
  });

  it('keeps several vitals entries as a table', () => {
    const value = '08-08-2026 · BP 118/76 · Pulse 76\n08-08-2026 · BP 120/80 · Pulse 80';
    const [card] = buildVisitSummary(template, { s3: value });
    expect(card.blocks).toEqual([{ kind: 'table', label: 'Vitals', columns: ['Recorded', 'Blood pressure', 'Pulse'], rows: [['08-08-2026', '118/76', '76'], ['08-08-2026', '120/80', '80']] }]);
  });
});

describe('isWideBand', () => {
  it('gives a band holding a sentence the wider track', () => {
    expect(isWideBand([{ label: 'Pulse', value: '76' }])).toBe(false);
    expect(isWideBand([{ label: 'Orders', value: 'Iron studies and ferritin, before your September visit' }])).toBe(true);
  });
});
