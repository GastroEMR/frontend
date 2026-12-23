import { describe, expect, it } from 'vitest';
import { msg } from '../../../lib/field-schemas';
import {
  COLON_REGIONS, EGD_REGIONS, MAX_UNITS, SIGMOID_REGIONS, doseText, doseTotal, findingDetails, findingFieldChoices, findingFieldShown, findingsImpression, followedImpression, recallChoices, hemostasisText, modifiersOf,
  performedFromMaster, polypectomyNote, procedureRowProblem, recallText, sesCdGrade, sesCdText, typedProcedure, type FindingField, type HemostasisMethod, type SesCdRow,
} from './report';

/** The served catalog lives on the server (`findings.py`, tested there); these fixtures exercise the form's helpers. */
const field = (f: Partial<FindingField> & { id: string }): FindingField => ({ kind: 'text', label: f.id, ...f });
const METHODS: HemostasisMethod[] = [
  { label: 'Epinephrine injection', outcome: true, inputs: [
    { id: 'count', label: 'No. of injections', kind: 'number' }, { id: 'volume', label: 'Volume / injection (mL)', kind: 'decimal' },
    { id: 'total', label: 'Total volume (mL)', kind: 'total' },
  ] },
  { label: 'Observation — self-limited', outcome: false, inputs: [] },
];
const ROWS: SesCdRow[] = [
  { id: 'ulcerSize', label: 'Ulcer size', options: ['None', 'Aphthous (0.1–0.5 cm)', 'Large (0.5–2 cm)', 'Very large (>2 cm)'] },
  { id: 'affectedSurface', label: 'Affected surface', options: ['Unaffected', '<50%', '50–75%', '>75%'] },
  { id: 'narrowings', label: 'Narrowings (strictures)', options: ['None', 'Single, passable', 'Multiple, passable', 'Cannot be passed'] },
];

describe('recallText', () => {
  it('words the interval like the server letters do', () => {
    expect(recallText(1, 'years')).toBe('1 year');
    expect(recallText(3, 'years')).toBe('3 years');
    expect(recallText(1, 'months')).toBe('1 month');
    expect(recallText(6, 'months')).toBe('6 months');
  });

  it('is empty while "Repeat procedure in" is unticked', () => {
    expect(recallText(null, 'years')).toBe('');
    expect(recallText(undefined, undefined)).toBe('');
  });
});

describe('diagram regions', () => {
  it('has one polygon per segment the server serves', () => {
    expect(Object.keys(COLON_REGIONS)).toEqual([
      'terminal_ileum', 'cecum', 'appendix', 'ascending', 'hepatic_flexure', 'transverse',
      'splenic_flexure', 'descending', 'sigmoid', 'rectum', 'anus',
    ]);
    expect(Object.keys(EGD_REGIONS)).toEqual([
      'esophagus_upper', 'esophagus_mid', 'esophagus_lower', 'gej', 'fundus', 'gastric_body', 'antrum', 'pylorus',
      'duodenal_bulb', 'duodenum_d2', 'duodenum_d3', 'duodenum_d4',
    ]);
    expect(Object.keys(SIGMOID_REGIONS)).toEqual(['splenic_flexure', 'descending_proximal', 'descending_mid', 'descending_distal', 'sigmoid', 'rectum']);
  });
});

describe('polypectomyNote', () => {
  it('words the procedure note from the polypectomy answers', () => {
    expect(polypectomyNote({})).toBe('');
    expect(polypectomyNote({ removalMethods: ['Cold biopsy forceps', 'Hot snare polypectomy', 'Endoscopic mucosal resection (EMR)'], tissueRetrieved: 'Yes', resection: 'Piecemeal', removal: 'Complete' }))
      .toBe('Polypectomy performed using Cold biopsy forceps, Hot snare polypectomy and Endoscopic mucosal resection (EMR). Specimen retrieved. Piecemeal resection. Complete removal.');
    expect(polypectomyNote({ removalMethods: ['Cold snare polypectomy'], tissueRetrieved: 'No' })).toBe('Polypectomy performed using Cold snare polypectomy. Specimen not retrieved.');
  });
});

describe('findingFieldShown', () => {
  it('shows a follow-up once its parent is answered', () => {
    const site = field({ id: 'tattooSite', show_if: 'tattooType' });
    expect(findingFieldShown(site, {})).toBe(false);
    expect(findingFieldShown(site, { tattooType: 'India ink' })).toBe(true);
    expect(findingFieldShown(site, { tattooType: [] })).toBe(false);
  });

  it('with show_is, only for that answer — or, for a checklist, that box ticked', () => {
    const resection = field({ id: 'resection', show_if: 'tissueRetrieved', show_is: 'Yes' });
    expect(findingFieldShown(resection, { tissueRetrieved: 'No' })).toBe(false);
    expect(findingFieldShown(resection, { tissueRetrieved: 'Yes' })).toBe(true);
    const hemostasis = field({ id: 'hemostasis', show_if: 'characteristics', show_is: 'Bleeding' });
    expect(findingFieldShown(hemostasis, { characteristics: ['Ulcerated'] })).toBe(false);
    expect(findingFieldShown(hemostasis, { characteristics: ['Ulcerated', 'Bleeding'] })).toBe(true);
  });
});

describe('doses', () => {
  it('totals only when both halves are in, and words it as the server sentence does', () => {
    expect(doseTotal({ count: '2', volume: '1.5' })).toBe('3');
    expect(doseTotal({ count: '2' })).toBe('');
    expect(doseTotal(undefined)).toBe('');
    expect(doseText({ count: '2', volume: '1' })).toBe('2 × 1 mL, 2 mL total');
    expect(doseText({ count: '4' })).toBe('4 injections');
    expect(doseText(undefined)).toBe('');
  });
});

describe('hemostasisText', () => {
  it('words the ticked methods in checklist order, with only their answered inputs', () => {
    expect(hemostasisText(undefined, METHODS)).toBe('');
    expect(hemostasisText({ 'Observation — self-limited': {}, 'Epinephrine injection': { count: '3', volume: '1', outcome: 'Successful' } }, METHODS))
      .toBe('Epinephrine injection (No. of injections: 3, Volume / injection (mL): 1, Total volume (mL): 3, Outcome: Successful); Observation — self-limited');
  });
});

describe('SES-CD', () => {
  it('sums the scored rows out of 12 and grades the segment', () => {
    expect(sesCdText({}, ROWS)).toBe('');
    expect(sesCdText({ ulcerSize: 2, narrowings: 0, affectedSurface: 3 }, ROWS)).toBe('5 / 12 (Mild) — Ulcer size: Large (0.5–2 cm), Affected surface: >75%, Narrowings (strictures): None');
    expect([2, 3, 6, 7].map(sesCdGrade)).toEqual(['Remission', 'Mild', 'Mild', 'Moderate']);
  });
});

describe('findingDetails', () => {
  it('lists only the answered fields, in the served order, as text', () => {
    const options = {
      finding_fields: { polyp: [
        field({ id: 'count', kind: 'number', label: 'Number of polyps' }), field({ id: 'size', kind: 'range', label: 'Size (mm)' }),
        field({ id: 'diminutive', kind: 'check', label: 'Diminutive (≤5 mm)' }),
        field({ id: 'removalMethods', kind: 'checks', label: 'Removal method (select all that apply)' }),
        field({ id: 'tattooDose', kind: 'dose', label: 'Tattoo dose' }),
      ] },
      hemostasis_methods: METHODS, ses_cd_rows: ROWS,
    };
    expect(findingDetails('polyp', { count: '2', size: { from: '4', to: '6' }, diminutive: false, removalMethods: ['Cold snare polypectomy'], tattooDose: { count: '2', volume: '1' } }, options)).toEqual([
      ['Number of polyps', '2'], ['Size (mm)', '4–6'], ['Removal method (select all that apply)', 'Cold snare polypectomy'],
      ['Tattoo dose', '2 × 1 mL, 2 mL total'],
    ]);
    expect(findingDetails('nope', { a: 1 }, options)).toEqual([]);
  });
});

describe('procedure rows (units / modifiers)', () => {
  it('starts a master pick on one unit with the master modifiers', () => {
    expect(performedFromMaster('45380', { description: 'Colonoscopy w/ biopsy', modifier: '26, PT' })).toEqual({
      code: '45380', label: 'Colonoscopy w/ biopsy', modifier: '26,PT', units: 1, modifiers: ['26', 'PT'],
    });
    expect(performedFromMaster('99999')).toEqual({ code: '99999', label: '99999', modifier: '', units: 1, modifiers: [] });
  });

  it('reads an older row (no modifiers list) from its comma string', () => {
    expect(modifiersOf({ code: '45378', modifier: '26,LT' })).toEqual(['26', 'LT']);
    expect(modifiersOf({ code: '45378', modifier: '26', modifiers: ['PT'] })).toEqual(['PT']);
  });

  it('never repeats a modifier, from a row or a master pick (KAN-2065)', () => {
    expect(modifiersOf({ code: '43235', modifiers: ['11', '11', '12', '12'] })).toEqual(['11', '12']);
    expect(modifiersOf({ code: '43235', modifier: 'QU,QU' })).toEqual(['QU']);
    expect(performedFromMaster('43235', { description: 'EGD', modifier: '11, 11, 12' }).modifiers).toEqual(['11', '12']);
  });

  it('refuses units outside 1–99 and malformed modifiers, as the server does', () => {
    expect(procedureRowProblem('1', ['26', '', '', ''])).toBe('');
    expect(procedureRowProblem('99', ['lt', 'PT'])).toBe('');
    expect(procedureRowProblem('0', [])).toBe(msg.between('Units', 1, MAX_UNITS));
    expect(procedureRowProblem('100', [])).toBe(msg.between('Units', 1, MAX_UNITS));
    expect(procedureRowProblem('1.5', [])).toBe(msg.between('Units', 1, MAX_UNITS));
    expect(procedureRowProblem('', [])).toBe(msg.between('Units', 1, MAX_UNITS));
    expect(procedureRowProblem('2', ['2'])).toBe(msg.invalid('Modifier'));
  });
});

describe('typedProcedure', () => {
  it('splits a typed line into code and description, kept as typed', () => {
    expect(typedProcedure('  99999 Manual QA procedure ')).toEqual({ code: '99999', label: 'Manual QA procedure', modifier: '', modifiers: [], units: 1, typed: true });
    expect(typedProcedure('0999t')).toMatchObject({ code: '0999T', label: '0999T', typed: true });
    expect(typedProcedure('   ')).toBeNull();
    expect(typedProcedure('g0105 Screening')).toMatchObject({ code: 'G0105', typed: true });
  });

  it('offers nothing for a search word that is not a code (KAN-1900)', () => {
    expect(typedProcedure('biopsy')).toBeNull();
    expect(typedProcedure('biopzzz')).toBeNull();
    expect(typedProcedure('1234')).toBeNull();
  });
});

describe('retired finding answers (change requests #17, #19, #20)', () => {
  it('shows a retired field only on a finding that already holds an answer for it', () => {
    const tattoo = field({ id: 'tattooType', kind: 'select', retired: true });
    expect(findingFieldShown(tattoo, {})).toBe(false);
    expect(findingFieldShown(tattoo, { tattooType: 'India ink' })).toBe(true);
    expect(findingFieldShown(field({ id: 'coldBiopsyTaken', kind: 'check', retired: true }), { coldBiopsyTaken: false })).toBe(false);
  });

  it('offers the served options plus a saved answer no longer offered, so it can be seen and cleared', () => {
    const count = field({ id: 'count', kind: 'select', options: ['1', '2', '6-10'] });
    expect(findingFieldChoices(count, undefined)).toEqual(['1', '2', '6-10']);
    expect(findingFieldChoices(count, 7)).toEqual(['1', '2', '6-10', '7']);
    const agents = field({ id: 'injectionAgents', kind: 'checks', options: ['Normal Saline (NS)'] });
    expect(findingFieldChoices(agents, ['Botox (Botulinum toxin)', 'Normal Saline (NS)'])).toEqual(['Normal Saline (NS)', 'Botox (Botulinum toxin)']);
  });
});

describe('impression from findings (change requests #24 / #25)', () => {
  it('lists each finding summary on its own line', () => {
    expect(findingsImpression([{ summary: '3 polyps in the sigmoid colon.' }, { summary: '' }, { summary: 'Rectum normal.' }]))
      .toBe('3 polyps in the sigmoid colon.\nRectum normal.');
  });

  it('follows the findings while blank or untouched, never over typed text', () => {
    expect(followedImpression('', '', 'A.')).toBe('A.');
    expect(followedImpression('A.', 'A.', 'A.\nB.')).toBe('A.\nB.');
    expect(followedImpression('A. Typed by the endoscopist.', 'A.', 'A.\nB.')).toBeNull();
    expect(followedImpression('A.', 'A.', 'A.')).toBeNull();
  });
});

describe('repeat procedure choices (change request #26)', () => {
  it('offers the standard intervals and keeps an older report interval that is not one of them', () => {
    expect(recallChoices(null, 'years').map((c) => c.label)).toEqual(['3 months', '6 months', '1 year', '3 years', '5 years', '7 years', '10 years']);
    expect(recallChoices(3, 'years')).toHaveLength(7);
    expect(recallChoices(4, 'years').at(-1)).toEqual({ key: '4 years', interval: 4, unit: 'years', label: '4 years' });
  });
});
