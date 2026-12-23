import { idOf, type Row } from '../fill';
import { rowsOf, type DummyArea } from '../server';
import { at, author, day, patientRef, pick, PROVIDERS, times } from './people';

const LIST = '/api/complications/';
const TYPES = ['bleeding', 'sedation_reaction', 'bleeding', 'infection', 'cardiopulmonary', 'perforation', 'bleeding', 'hospital_admission'];
const NOTES = [
  'Minor bleeding at the polypectomy site, controlled with one clip.', 'Brief desaturation, resolved with a jaw thrust and oxygen.', 'Delayed bleeding on day two, observed overnight.', 'Low-grade fever after the procedure, treated with oral antibiotics.',
  'Transient bradycardia, resolved without medication.', 'Small perforation closed endoscopically. Surgical consult obtained.', 'Oozing after biopsy, stopped on its own.', 'Admitted overnight for abdominal pain. Discharged the next morning.',
];

const rows = () => times(18, (i): Row => {
  const doctor = pick(PROVIDERS, i);
  return {
    uuid: idOf(`complication ${i}`), procedure_name: pick(['Colonoscopy', 'EGD', 'Colonoscopy with polypectomy', 'Flexible sigmoidoscopy'], i), complication_type: pick(TYPES, i), severity: pick(['mild', 'moderate', 'mild', 'mild', 'moderate', 'severe'], i),
    occurred_on: day(-(i * 8 + 3)), encounter_date: day(-(i * 8 + 3)), notes: pick(NOTES, i), created_by: author(i), created_at: at(-(i * 8 + 3), '16:10'), updated_by: null, updated_at: at(-(i * 8 + 3), '16:10'), linked: i % 3 === 0, patient_name: patientRef(i * 2).name,
    physician_name: doctor.name, physician: doctor.uuid,
  };
});

export const complications: DummyArea = {
  lists: { [LIST]: { rows, date: 'occurred_on', make: () => ({ created_by: author(0) }) } },
  handlers: {
    'GET /api/complications/summary/': () => {
      const all = rowsOf(LIST);
      const count = (field: string, value: string) => all.filter((row) => row[field] === value).length;
      return {
        total: all.length, by_severity: { mild: count('severity', 'mild'), moderate: count('severity', 'moderate'), severe: count('severity', 'severe') },
        most_common_type: [...TYPES].sort((a, b) => count('complication_type', b) - count('complication_type', a))[0],
      };
    },
  },
};
