import { describe, expect, it } from 'vitest';
import { anticoagulantResumeText, consentPrintOf, isConsentSigned, isVisible, missingKeys, outstandingOf, rangeError, seedValues, substepStatusOf, withoutHidden } from './spec-values';
import { STEPS, substepOr, INTRA_SUBSTEPS } from '../constants/steps';
import type { DocSpec } from '../types';

const spec: DocSpec = {
  title: 't', version: 1, signature: { heading: 'h', method: 'type', role: 'RN' },
  sections: [{
    id: 's', title: 'S', columns: 2,
    fields: [
      { key: 'timeInRoom', type: 'time', label: 'Time in room', required: true },
      { key: 'verified', type: 'checks', label: 'Verification', required: true, all_required: true,
        options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
      { key: 'anticoagulant', type: 'radio', label: 'Anticoagulant', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }] },
      { key: 'anticoagulantType', type: 'select', label: 'Type of anticoagulant', required: true, show_when: { key: 'anticoagulant', is: 'yes' }, options: [] },
      { key: 'preparation', type: 'select', label: 'Prep', options: [] },
      { key: 'colonPrepResults', type: 'select', label: 'Results', show_when: { key: 'preparation', not_in: ['', 'No preparation'] }, options: [] },
      { key: 'allergyChecks', type: 'checks', label: 'Allergy review', required_options: ['medications'],
        options: [{ value: 'nkda', label: 'NKDA' }, { value: 'medications', label: 'Medications/Allergies reviewed in EMR with patient' }] },
      { key: 'otherAllergies', type: 'text', label: 'Other allergies' },
      { key: 'weightLoss', type: 'radio', label: 'WL', options: [] },
      { key: 'weightLossType', type: 'select', label: 'WLT', options: [], show_when: { key: 'weightLoss', is: 'yes' } },
      { key: 'npoExtended', type: 'check', label: 'Extended fast — GLP-1 protocol', required_when: { key: 'weightLossType', in: ['Ozempic (Semaglutide)'] } },
    ],
  }],
};

describe('seedValues', () => {
  it('fills every key with the stored answer or its empty value', () => {
    const values = seedValues(spec, { timeInRoom: '07:41' });
    expect(values.timeInRoom).toBe('07:41');
    expect(values.verified).toEqual([]);
    expect(values.npoExtended).toBe(false);
    expect(values.preparation).toBe('');
  });
});

describe('missingKeys', () => {
  it('names the visible required keys left blank, and an all-required list not fully ticked', () => {
    const base = seedValues(spec, {});
    expect(missingKeys(spec, base)).toEqual(['timeInRoom', 'verified', 'allergyChecks']);
    expect(missingKeys(spec, { ...base, timeInRoom: '07:41', verified: ['a'], anticoagulant: 'yes', allergyChecks: ['medications'] })).toEqual(['verified', 'anticoagulantType']);
    expect(missingKeys(spec, { ...base, timeInRoom: '07:41', verified: ['a', 'b'], allergyChecks: ['medications'] })).toEqual([]);
  });
});

describe('isVisible', () => {
  it('reads is and not_in rules', () => {
    const f = spec.sections[0].fields;
    expect(isVisible(f[3], { anticoagulant: 'no' })).toBe(false);
    expect(isVisible(f[3], { anticoagulant: 'yes' })).toBe(true);
    expect(isVisible(f[5], { preparation: '' })).toBe(false);
    expect(isVisible(f[5], { preparation: 'No preparation' })).toBe(false);
    expect(isVisible(f[5], { preparation: 'Miralax' })).toBe(true);
  });
});

describe('outstandingOf', () => {
  it('counts required answers only where visible, and every unticked all_required option', () => {
    const base = seedValues(spec, { timeInRoom: '07:41', verified: ['a'], allergyChecks: ['medications'] });
    expect(outstandingOf(spec, base)).toEqual(['B']);
    expect(outstandingOf(spec, { ...base, anticoagulant: 'yes' })).toEqual(['B', 'Type of anticoagulant']);
    expect(outstandingOf(spec, { ...base, verified: ['a', 'b'], anticoagulant: 'yes', anticoagulantType: 'Savaysa' })).toEqual([]);
  });

  it('counts a required text of only spaces as still to answer (KAN-1967)', () => {
    const hpi: DocSpec = { title: 'x', version: 1, signature: null, sections: [{ id: 's', title: 'S', columns: 1, fields: [
      { key: 'hpi', type: 'textarea', label: 'History of present illness', required: true },
    ] }] };
    expect(outstandingOf(hpi, { hpi: '   ' })).toEqual(['History of present illness']);
    expect(missingKeys(hpi, { hpi: ' \n' })).toEqual(['hpi']);
    expect(outstandingOf(hpi, { hpi: 'Rectal bleeding' })).toEqual([]);
  });

  it('applies the rules the fields state: required options and required-when', () => {
    const base = seedValues(spec, { timeInRoom: '07:41', verified: ['a', 'b'] });
    expect(outstandingOf(spec, base)).toEqual(['Medications/Allergies reviewed in EMR with patient']);
    expect(outstandingOf(spec, { ...base, allergyChecks: ['medications', 'nkda'] })).toEqual([]);
    const glp1 = { ...base, allergyChecks: ['medications'], weightLoss: 'yes', weightLossType: 'Ozempic (Semaglutide)' };
    expect(outstandingOf(spec, glp1)).toEqual(['Extended fast — GLP-1 protocol']);
    expect(outstandingOf(spec, { ...glp1, npoExtended: true })).toEqual([]);
    // Weight loss answered No hides the drug, so nothing is asked of the extended fast.
    expect(outstandingOf(spec, { ...glp1, weightLoss: 'no' })).toEqual([]);
  });
});

describe('steps', () => {
  it('lists the seven steps in day order, and a substep falls back to its step\'s first', () => {
    expect(STEPS.map((s) => s.id)).toEqual(['checklist', 'intra', 'pre-anaesthesia', 'post-anaesthesia', 'procedure', 'checkout', 'post-procedure']);
    expect(substepOr(INTRA_SUBSTEPS, 'aldrete')).toBe('aldrete');
    expect(substepOr(INTRA_SUBSTEPS, 'nope')).toBe('times');
  });
});

describe('design checks', () => {
  const sugar = { key: 'lastBloodSugar', type: 'number' as const, label: 'Last Blood Sugar', min: 20, max: 800 };
  it('flags a number out of range with the server sentence, and lists it as outstanding', () => {
    expect(rangeError(sugar, '900')).toBe('Last Blood Sugar must be between 20 and 800.');
    expect(rangeError(sugar, '120')).toBeNull();
    expect(rangeError({ ...sugar, max: undefined }, '5')).toBe('Last Blood Sugar must be at least 20.');
    expect(rangeError({ ...sugar, min: undefined }, '900')).toBe('Last Blood Sugar must be at most 800.');
    const spec: DocSpec = { title: 'x', version: 1, signature: null, sections: [{ id: 's', title: 'S', columns: 1, fields: [sugar] }] };
    expect(outstandingOf(spec, { lastBloodSugar: '900' })).toEqual(['Last Blood Sugar must be between 20 and 800']);
  });

  it('marks substeps from the header: filed, draft, report status, logs carry none', () => {
    const encounter = { documents: [{ doc_key: 'pre-op', filed: true }, { doc_key: 'orders', filed: false }, { doc_key: 'discharge', filed: true }], report_status: 'draft' };
    expect(substepStatusOf(encounter, 'pre-op')).toBe('complete');
    expect(substepStatusOf(encounter, 'orders')).toBe('in-progress');
    expect(substepStatusOf(encounter, 'discharge')).toBe('complete');
    expect(substepStatusOf(encounter, 'procedure-report')).toBe('in-progress');
    expect(substepStatusOf(encounter, 'patient-consent')).toBe('todo');
    expect(substepStatusOf(encounter, 'vitals')).toBeNull();
  });
});

describe('filing a document', () => {
  it('clears an answer whose show_when parent hides it', () => {
    const spec: DocSpec = { title: 'x', version: 1, signature: null, sections: [{ id: 's', title: 'S', columns: 1, fields: [
      { key: 'complications', type: 'radio', label: 'C' },
      { key: 'complicationDetail', type: 'textarea', label: 'D', show_when: { key: 'complications', is: 'Complications occurred' } },
    ] }] };
    expect(withoutHidden(spec, { complications: 'None', complicationDetail: 'Bleed' }).complicationDetail).toBe('');
    expect(withoutHidden(spec, { complications: 'Complications occurred', complicationDetail: 'Bleed' }).complicationDetail).toBe('Bleed');
  });

  it('keeps a detail while its option is among several ticked (KAN-2004 NPO)', () => {
    const spec: DocSpec = { title: 'x', version: 1, signature: null, sections: [{ id: 's', title: 'S', columns: 1, fields: [
      { key: 'npoStatus', type: 'checks', label: 'NPO' },
      { key: 'npoOtherText', type: 'text', label: 'D', show_when: { key: 'npoStatus', is: 'other' } },
    ] }] };
    expect(withoutHidden(spec, { npoStatus: ['standard', 'other'], npoOtherText: 'Clear' }).npoOtherText).toBe('Clear');
    expect(withoutHidden(spec, { npoStatus: ['standard'], npoOtherText: 'Clear' }).npoOtherText).toBe('');
    expect(seedValues(spec, { npoStatus: 'standard' }).npoStatus).toEqual(['standard']);
  });
});

describe('isConsentSigned (KAN-1826: the checklist waits for it)', () => {
  const enc = (checkin_consent: unknown, status?: string) => ({
    checkin_consent, documents: status ? [{ doc_key: 'patient-consent', status }] : [],
  });
  it('is signed by the check-in consent or the encounter\'s own signed Patient consent', () => {
    expect(isConsentSigned(enc(null))).toBe(false);
    expect(isConsentSigned(enc(null, 'draft'))).toBe(false);
    expect(isConsentSigned(enc(null, 'signed'))).toBe(true);
    expect(isConsentSigned(enc({ signed_name: 'Ana' }))).toBe(true);
  });
});

describe('consentPrintOf (KAN-2077: the consent PDF prints what the screen shows)', () => {
  const doc = { title: 'Procedure Consent Form', version: 'v2.0', paragraphs: ['I acknowledge…', 'By signing below…'] };
  const enc = (checkin: { signed_name: string; signed_at: string; document_version: string } | null) =>
    ({ consent_document: doc, checkin_consent: checkin, patient: { name: 'Kiayada Briggs' } });
  const unsigned = { filed: false };

  it('quotes the consent wording and carries the mark filed at check-in', () => {
    const out = consentPrintOf({ quotes_checkin_consent: true }, enc({ signed_name: 'Kiayada Briggs', signed_at: '2026-10-26T20:12:00Z', document_version: 'v1.0' }), unsigned);
    expect(out.quote).toEqual({ title: 'Procedure Consent Form', version: 'v1.0', paragraphs: doc.paragraphs });
    expect(out.patient).toEqual({ name: 'Kiayada Briggs', at: '2026-10-26T20:12:00Z', via: 'checkin' });
  });

  it('with no check-in mark, takes the one made on the document, else none', () => {
    const own = consentPrintOf({ quotes_checkin_consent: true }, enc(null), { filed: true, name: '', at: '2026-10-21T17:30:00Z' });
    expect(own.quote?.version).toBe('v2.0');
    expect(own.patient).toEqual({ name: 'Kiayada Briggs', at: '2026-10-21T17:30:00Z', via: 'encounter' });
    expect(consentPrintOf({ quotes_checkin_consent: true }, enc(null), unsigned).patient).toBeNull();
  });

  it('any other document prints no quote and only its own mark', () => {
    const out = consentPrintOf({}, enc({ signed_name: 'X', signed_at: 'y', document_version: 'v1' }), { filed: true, name: 'Pat', at: 'z' });
    expect(out).toEqual({ quote: null, patient: { name: 'Pat', at: 'z', via: 'encounter' } });
  });
});

describe('retired document fields (change request #11)', () => {
  it('shows a retired field only on a document that already holds an answer for it', () => {
    const hpi = { key: 'hpi', retired: true };
    expect(isVisible(hpi, {})).toBe(false);
    expect(isVisible(hpi, { hpi: '  ' })).toBe(false);
    expect(isVisible(hpi, { hpi: 'Rectal bleeding' })).toBe(true);
  });
});

describe('anticoagulant resume statement (change request #29)', () => {
  const block = {
    resume_date: 'You may resume your anticoagulant on {date}.', resume_hours: 'You may resume your anticoagulant {n} hours after your procedure.',
    resume_days: 'You may resume your anticoagulant {n} days after your procedure.', resume_physician: 'Resume your anticoagulant as directed by your prescribing physician.',
  };
  const day = (iso: string) => `day ${iso}`;
  it('words each choice, and nothing until its answer is given', () => {
    expect(anticoagulantResumeText(block, { anticoagulantResumeMode: 'hours', anticoagulantResumeHours: 48 }, day)).toBe('You may resume your anticoagulant 48 hours after your procedure.');
    expect(anticoagulantResumeText(block, { anticoagulantResumeMode: 'days', anticoagulantResumeDays: '' }, day)).toBeNull();
    expect(anticoagulantResumeText(block, { anticoagulantResumeMode: 'physician' }, day)).toBe(block.resume_physician);
    expect(anticoagulantResumeText(block, {}, day)).toBeNull();
  });
  it('reads an older sheet holding only a date as "On a specific date"', () => {
    expect(anticoagulantResumeText(block, { anticoagulantResumeMode: 'date', anticoagulantResumeOn: '2026-11-20' }, day)).toBe('You may resume your anticoagulant on day 2026-11-20.');
  });
});
