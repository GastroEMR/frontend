import { describe, expect, it } from 'vitest';
import type { NoteTemplate, TemplateField } from '../../../sdk/schemas';
import {
  appendNoteLines, applyNoteInsert, carryAnswers, emptySections, hasAnswers, isAnswered, templateForCareType,
  toVisitNoteTemplate, withSeeds,
} from './visit-note-templates';
import type { VisitNoteField } from './visit-note-templates';

const field = (key: string, input_kind: string, items: string[] = [], columns: string[] = [], value_type = 'text') => ({
  key, label: key.toUpperCase(), group: 'clinical', once: false, input_kind, value_type, has_value: false,
  options: items.length ? [{ group: '', items }] : [], columns,
}) as unknown as TemplateField;

const fieldByKey = new Map([
  field('service-date', 'auto', [], [], 'date'), field('text', 'static'), field('section-header', 'static'), field('subjective', 'narrative', [], [], 'multiline'),
  field('labs', 'choice_list', ['Iron Labs'], [], 'choice'), field('assessment', 'narrative', [], [], 'multiline'),
  field('pre-infusion-medications', 'table', [], ['time', 'medication', 'dose']),
  field('patient-gender', 'auto', ['Female', 'Male', 'Intersex', 'Unknown'], [], 'choice'),
  field('impressions-diagnoses', 'codes', [], [], 'icd'), field('nurses', 'people', [], [], 'people'),
].map((row) => [row.key, row]));

const row = (uuid: string, template_type: string, sections: NoteTemplate['sections']) =>
  ({ uuid, name: uuid, template_type, sections }) as NoteTemplate;

const soap = toVisitNoteTemplate(row('soap', 'visit', [
  { field: 'service-date', title: 'Date:' },
  { field: 'assessment', title: '' },
  { field: 'section-header', title: '', value: 'Pre-infusion' },
  { field: 'subjective', title: 'Symptoms' },
  { field: 'labs', title: '' },
  { field: 'pre-infusion-medications', title: '' },
  { field: 'gone-from-catalog', title: '' },
]), fieldByKey);

describe('toVisitNoteTemplate', () => {
  it('heads sections with Section Header rows and nests the questions under them', () => {
    expect(soap.sections.map((section) => section.title)).toEqual(['', 'ASSESSMENT', 'Pre-infusion']);
    expect(soap.sections[2].fields.map((f) => [f.label, f.type])).toEqual([
      ['Symptoms', 'textarea'], ['LABS', 'select'], ['PRE-INFUSION-MEDICATIONS', 'table'],
    ]);
    expect(soap.sections[2].fields[1].options).toEqual(['Iron Labs']);
  });

  it('keeps a header row as a printed field the visit fills, with the control its catalog entry names', () => {
    const [header] = soap.sections[0].fields;
    expect([header.label, header.type, header.source, header.control]).toEqual(['Date:', 'auto', 'service-date', 'date']);
  });

  it('gives a gender row its options, and people / codes rows a lookup from their master', () => {
    const lookups = toVisitNoteTemplate(row('lk', 'visit', [
      { field: 'patient-gender', title: 'Gender:' },
      { field: 'section-header', title: '', value: 'Dx' },
      { field: 'impressions-diagnoses', title: '' },
      { field: 'nurses', title: '' },
      { field: 'labs', title: '' },
    ]), fieldByKey);
    const [gender] = lookups.sections[0].fields;
    expect([gender.type, gender.control, gender.options]).toEqual(['auto', 'choice', ['Female', 'Male', 'Intersex', 'Unknown']]);
    expect(lookups.sections[1].fields.map((f) => [f.type, f.control])).toEqual([
      ['lookup', 'icd'], ['lookup', 'people'], ['select', 'choice'],
    ]);
  });

  it('heads a section with a Section Header, labels a Free Text Area, and gives a Custom Drop-down its own options (KAN-1945)', () => {
    const blocks = new Map([
      ...fieldByKey,
      ['section-header', field('section-header', 'static')],
      ['free-text-area', field('free-text-area', 'narrative', [], [], 'multiline')],
      ['custom-dropdown', { ...field('custom-dropdown', 'choice_list', [], [], 'choice'), has_value: true }],
    ]);
    const note = toVisitNoteTemplate(row('b', 'visit', [
      { field: 'section-header', title: '', value: 'Plan' },
      { field: 'free-text-area', title: 'Follow-up' },
      { field: 'custom-dropdown', title: 'Prep quality', value: 'Good\n Fair \n\nPoor' },
    ]), blocks);
    expect(note.sections.map((s) => s.title)).toEqual(['Plan']);
    expect(note.sections[0].fields.map((f) => [f.label, f.type, f.options])).toEqual([
      ['Follow-up', 'textarea', undefined], ['Prep quality', 'select', ['Good', 'Fair', 'Poor']],
    ]);
  });

  it("gives a drop-down the template row's own options, else the catalog's; a list with none stays free text", () => {
    const lists = new Map([...fieldByKey, ['iron-dosing', { ...field('iron-dosing', 'choice_list', [], [], 'multiline'), has_value: true }]]);
    const note = toVisitNoteTemplate(row('o', 'visit', [
      { field: 'section-header', title: '', value: 'Orders' },
      { field: 'labs', title: 'Own', value: 'A\n B \n' },
      { field: 'labs', title: 'Catalog', value: '' },
      { field: 'iron-dosing', title: 'Free' },
      { field: 'iron-dosing', title: 'Listed', value: 'X\nY' },
    ]), lists);
    expect(note.sections[0].fields.map((f) => [f.label, f.type, f.options])).toEqual([
      ['Own', 'select', ['A', 'B']], ['Catalog', 'select', ['Iron Labs']],
      ['Free', 'textarea', undefined], ['Listed', 'select', ['X', 'Y']],
    ]);
  });

  it('draws a gender row as radio buttons when its row asks, else a dropdown', () => {
    const note = toVisitNoteTemplate(row('g', 'visit', [
      { field: 'patient-gender', title: 'Gender:', props: { choice_style: 'radio' } },
      { field: 'patient-gender', title: 'Sex:' },
      { field: 'service-date', title: 'Date:', props: { choice_style: 'radio' } },
    ]), fieldByKey);
    expect(note.sections[0].fields.map((f) => [f.label, f.type, f.choice])).toEqual([
      ['Gender:', 'auto', 'radio'], ['Sex:', 'auto', 'dropdown'], ['Date:', 'auto', undefined],
    ]);
  });

  it("gives a gender row the template's own genders, else the patient form's", () => {
    const genders = new Map([...fieldByKey, ['patient-gender', { ...fieldByKey.get('patient-gender')!, has_value: true }]]);
    const note = toVisitNoteTemplate(row('o', 'visit', [
      { field: 'patient-gender', title: 'Own:', value: 'F\n M \n' },
      { field: 'patient-gender', title: 'Standard:', value: '' },
    ]), genders);
    expect(note.sections[0].fields.map((f) => [f.label, f.options])).toEqual([
      ['Own:', ['F', 'M']], ['Standard:', ['Female', 'Male', 'Intersex', 'Unknown']],
    ]);
  });

  it("carries a drop-down row's field type, a dropdown unless the row asks for radio or multi-select", () => {
    const note = toVisitNoteTemplate(row('c', 'visit', [
      { field: 'section-header', title: '', value: 'Labs' },
      { field: 'labs', title: 'Plain' },
      { field: 'labs', title: 'Radio', props: { choice_style: 'radio' } },
      { field: 'labs', title: 'Many', props: { choice_style: 'multiselect' } },
      { field: 'labs', title: 'Odd', props: { choice_style: 'chips' } },
    ]), fieldByKey);
    expect(note.sections[0].fields.map((f) => [f.label, f.type, f.choice])).toEqual([
      ['Plain', 'select', 'dropdown'], ['Radio', 'select', 'radio'], ['Many', 'select', 'multiselect'], ['Odd', 'select', 'dropdown'],
    ]);
  });

  it('prints a Text row and an untitled List by their own words, never the component name (KAN-1811)', () => {
    const withList = new Map([...fieldByKey, ['list', field('list', 'static')]]);
    // A List with no heading above it starts its own section: untitled, not "List".
    const note = toVisitNoteTemplate(row('t', 'visit', [
      { field: 'list', title: '', value: 'Bring ID\nFast 8 hours' },
      { field: 'subjective', title: '' },
      { field: 'text', title: '', value: 'Patient Details' },
      { field: 'assessment', title: '' },
    ]), withList);
    expect(note.sections.map((s) => [s.title, s.note])).toEqual([
      ['', 'Bring ID\nFast 8 hours'], ['Patient Details', undefined], ['ASSESSMENT', undefined],
    ]);
  });

  it('prints a Text row as its own line that heads nothing below it, in its style (KAN-1905)', () => {
    const note = toVisitNoteTemplate(row('t', 'endoscopy', [
      { field: 'text', title: '', value: 'EGD Report', props: { text_style: 'bold', text_align: 'center' } },
      { field: 'subjective', title: 'Instrument(s):' },
      { field: 'assessment', title: 'Findings:' },
    ]), fieldByKey);
    expect(note.sections.map((s) => [s.title, s.fields.map((f) => f.label), s.bold, s.align])).toEqual([
      ['EGD Report', [], true, 'center'],
      ['Instrument(s):', ['Instrument(s):'], undefined, undefined],
      ['Findings:', ['Findings:'], undefined, undefined],
    ]);
  });

  it('lays a 2-column group out as one card, its left rows beside its right rows (KAN-1905)', () => {
    const note = toVisitNoteTemplate(row('c', 'endoscopy', [
      { field: 'service-date', title: 'Date:' },
      { field: 'layout-group-in-2-columns', title: '', value: '2|1' },
      { field: 'patient-gender', title: 'Gender:' },
      { field: 'subjective', title: 'Instrument(s):' },
      { field: 'service-date', title: 'DOB:' },
      { field: 'assessment', title: 'Findings:' },
    ]), new Map([...fieldByKey, ['layout-group-in-2-columns', field('layout-group-in-2-columns', 'layout')]]));
    expect(note.sections.map((s) => [s.fields.map((f) => f.label), s.split])).toEqual([
      [['Date:'], undefined], [['Gender:', 'Instrument(s):', 'DOB:'], 2], [['Findings:'], undefined],
    ]);
    // Inside a column a prose box is as wide as its column, not both.
    expect(note.sections[1].fields.map((f) => f.span)).toEqual([false, false, false]);
  });

  it('gives a header row after a 2-column group its own card, not a place in the right column (KAN-1905)', () => {
    const note = toVisitNoteTemplate(row('a', 'infusion', [
      { field: 'layout-group-in-2-columns', title: '', value: '1|1' },
      { field: 'service-date', title: 'Date:' },
      { field: 'patient-gender', title: 'Gender:' },
      { field: 'service-date', title: 'Supervising Clinician' },
      { field: 'layout-blank-line', title: '' },
      { field: 'service-date', title: 'Visit Date' },
    ]), new Map([...fieldByKey, ...['layout-group-in-2-columns', 'layout-blank-line'].map((key) => [key, field(key, 'layout')] as const)]));
    expect(note.sections.map((s) => [s.fields.map((f) => f.label), s.split])).toEqual([
      [['Date:', 'Gender:'], 1], [['Supervising Clinician', 'Visit Date'], undefined],
    ]);
  });

  it('asks a narrative date row with a date picker and a narrative pick with a drop-down opening on its default', () => {
    const history = new Map([
      ...fieldByKey,
      ['procedure-date', field('procedure-date', 'narrative', [], [], 'date')],
      ['marital-status', field('marital-status', 'narrative', ['Single', 'Married'], [], 'choice')],
    ]);
    const note = toVisitNoteTemplate(row('h', 'visit', [
      { field: 'section-header', title: '', value: 'History' },
      { field: 'procedure-date', title: 'Last procedure' },
      { field: 'marital-status', title: '', value: 'Married' },
      { field: 'marital-status', title: 'Spouse', value: 'not an option' },
    ]), history);
    expect(note.sections[0].fields.map((f) => [f.type, f.options, f.defaultText])).toEqual([
      ['date', undefined, undefined], ['select', ['Single', 'Married'], 'Married'], ['select', ['Single', 'Married'], undefined],
    ]);
  });

  it('puts header rows with no heading above them in one card, and stops at the next row (KAN-1905)', () => {
    const letter = toVisitNoteTemplate(row('l', 'visit', [
      { field: 'service-date', title: 'Date:' },
      { field: 'patient-gender', title: 'Gender:' },
      { field: 'assessment', title: '' },
      { field: 'service-date', title: 'Signed:' },
      { field: 'text', title: '', value: 'Dear Colleague,' },
    ]), fieldByKey);
    expect(letter.sections.map((s) => [s.title, s.fields.map((f) => f.label)])).toEqual([
      ['', ['Date:', 'Gender:']], ['ASSESSMENT', ['ASSESSMENT']], ['', ['Signed:']], ['Dear Colleague,', []],
    ]);
    // One row each, as the template prints them — not two to a line.
    expect(letter.sections[0].fields.map((f) => f.span)).toEqual([true, true]);
  });
});

describe('templateForCareType', () => {
  const infusion = toVisitNoteTemplate(row('inf', 'infusion', []), fieldByKey);
  it('opens an infusion visit on an infusion template, others on a visit template', () => {
    expect(templateForCareType([soap, infusion], 'infusion')).toBe(infusion);
    expect(templateForCareType([infusion, soap], 'clinical')).toBe(soap);
    expect(templateForCareType([], 'clinical')).toBeNull();
  });
});

describe('emptySections', () => {
  it('counts the answerable sections nothing has been written into', () => {
    expect(emptySections(soap, {})).toEqual(['ASSESSMENT', 'Pre-infusion']);
    expect(emptySections(soap, { s4: 'Iron Labs' })).toEqual(['ASSESSMENT']);
  });
});


describe('flowsheet answers', () => {
  const table = soap.sections[2].fields[2];

  it('draws a table row as the grid its catalog columns declare', () => {
    expect(table.columns).toEqual(['time', 'medication', 'dose']);
    expect(table.span).toBe(true);
  });

  it('counts a table as answered only once a cell holds something', () => {
    expect(isAnswered([['', '', '']])).toBe(false);
    expect(isAnswered([['08:00', '', '']])).toBe(true);
    expect(isAnswered('')).toBe(false);
    expect(isAnswered(' text ')).toBe(true);
  });

  it('leaves a section empty for a table nobody filled in', () => {
    expect(emptySections(soap, { [table.key]: [['', '', '']] })).toContain('Pre-infusion');
    expect(emptySections(soap, { [table.key]: [['08:00', 'Actemra', '8 mg/kg']] })).not.toContain('Pre-infusion');
  });
});

describe('appendNoteLines', () => {
  it('adds under what is there, once per line', () => {
    expect(appendNoteLines('', ['K21.9 - GERD'])).toBe('K21.9 - GERD');
    expect(appendNoteLines('K21.9 - GERD\n', ['K21.9 - GERD', 'K50.9 - Crohn'])).toBe('K21.9 - GERD\nK50.9 - Crohn');
  });
});

describe('applyNoteInsert', () => {
  const text = { key: 'a', type: 'textarea', label: 'Allergies' } as const;
  const table = { key: 'v', type: 'table', label: 'Vitals', columns: ['time', 'blood_pressure'] } as const;
  it('adds lines to text, a row to a table, and refuses the wrong kind', () => {
    expect(applyNoteInsert(text, 'Penicillin', { lines: ['Latex'] })).toBe('Penicillin\nLatex');
    expect(applyNoteInsert(text, 'old', { line: 'new' })).toBe('new');
    expect(applyNoteInsert(table, [['', '']], { row: ['08:00', '120/80'] })).toEqual([['08:00', '120/80']]);
    expect(applyNoteInsert(table, undefined, { lines: ['x'] })).toBeNull();
    expect(applyNoteInsert(text, '', { row: ['x'] })).toBeNull();
  });

  it('puts only its own option into a picker, by whole word', () => {
    const pick = { key: '1', type: 'select', label: 'Tobacco', options: ['No', 'Never', 'Never smoker', 'Current'], choice: 'dropdown' } as VisitNoteField;
    expect(applyNoteInsert(pick, '', { lines: ['Tobacco Use · Never smoker'] })).toBe('Never smoker');
    expect(applyNoteInsert(pick, '', { lines: ['Alcohol Use · None'] })).toBeNull();
    expect(applyNoteInsert({ ...pick, choice: 'multiselect' }, 'Current', { lines: ['Tobacco Use · Never'] })).toBe('Current\nNever');
  });
});

describe('seeds and template switches (KAN-1911 / KAN-1913)', () => {
  const visit = toVisitNoteTemplate(row('visit', 'visit', [
    { field: 'service-date', title: 'Date:' }, { field: 'subjective', title: 'Symptoms' }, { field: 'impressions-diagnoses', title: 'Diagnoses' },
  ]), fieldByKey);
  const other = toVisitNoteTemplate(row('other', 'visit', [{ field: 'impressions-diagnoses', title: 'Diagnoses' }]), fieldByKey);

  it('fills only unanswered questions, by catalog key, never a header row', () => {
    const seeds = { subjective: 'Heartburn', 'impressions-diagnoses': 'K21.9 - GERD', 'service-date': '2026-10-14' };
    expect(withSeeds(visit, {}, seeds)).toEqual({ s1: 'Heartburn', s2: 'K21.9 - GERD' });
    expect(withSeeds(visit, { s1: 'Typed' }, seeds).s1).toBe('Typed');
  });

  it('fills a question by its title, over the template default text (KAN-1911)', () => {
    const titled = toVisitNoteTemplate(row('titled', 'visit', [{ field: 'assessment', title: 'Chief Complaint:', value: 'Describe…' }]), fieldByKey);
    const seeds = { 'chief-complaint': 'Heartburn' };
    expect(withSeeds(titled, {}, seeds)).toEqual({ s0: 'Heartburn' });
    expect(withSeeds(titled, { s0: 'Describe…' }, seeds)).toEqual({ s0: 'Heartburn' });
    expect(withSeeds(titled, { s0: 'Typed' }, seeds)).toEqual({ s0: 'Typed' });
  });

  it('counts written answers and carries them to a template by question', () => {
    expect(hasAnswers(visit, {})).toBe(false);
    expect(hasAnswers(visit, { s1: '  ' })).toBe(false);
    expect(hasAnswers(visit, { s1: 'Heartburn' })).toBe(true);
    // A header row typed over (KAN-1913): what was written there is lost too.
    expect(hasAnswers(visit, { s0: '2026-10-14' })).toBe(true);
    expect(carryAnswers(visit, other, { s1: 'Heartburn', s2: 'K21.9 - GERD' })).toEqual({ s0: 'K21.9 - GERD' });
  });
});
