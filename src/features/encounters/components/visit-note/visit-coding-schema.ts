import { z } from 'zod';
import { modifierValid } from '../../../../lib/billing-formats';
import { msg, optionalShape, requiredShape } from '../../../../lib/field-schemas';
import type { VisitCoding, VisitCodingWrite } from '../../../../sdk/schemas';
import { fourBoxes, MAX_MODIFIERS, MAX_UNITS } from '../../constants/report';

/** Server limits (`VisitCodingWriteSerializer`): 12 diagnoses, 50 lines, 4 modifiers and 4 pointers a line, units 0.01–99. */
export const MAX_DIAGNOSES = 12;
export const MAX_LINES = 50;
export const MAX_POINTERS = 4;
/** CMS-1500 box 21 letters, one per diagnosis — billing's claim lines show pointers the same way. */
export const POINTER_LETTERS = 'ABCDEFGHIJKL';

/** The coding card's anchor: Sign and Lock scrolls here when the server says codes are missing. */
export const VISIT_CODING_ID = 'visit-coding';
export const scrollToCoding = () => window.document.getElementById(VISIT_CODING_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

const UNITS = /^\d{1,2}(\.\d{1,2})?$/;

const diagnosisSchema = z.object({
  /** The ICD code's uuid in the code master. */
  uuid: z.string(),
  code: z.string(),
  description: z.string(),
});

const lineSchema = z.object({
  /** The CPT / HCPCS code's uuid in the code master. */
  procedure: z.string().min(1, msg.select('Procedure')),
  code: z.string(),
  description: z.string(),
  units: requiredShape((v) => UNITS.test(v), 'Units')
    .refine((v) => Number(v) > 0 && Number(v) <= MAX_UNITS, msg.between('Units', '0.01', MAX_UNITS)),
  /** Always four boxes; blanks are dropped on save. */
  modifiers: z.array(optionalShape(modifierValid, 'Modifier')).max(MAX_MODIFIERS, msg.max('Modifiers', MAX_MODIFIERS)),
  /** Diagnosis uuids, so a reorder or a removal above keeps the line pointing at the same codes. */
  pointers: z.array(z.string()).max(MAX_POINTERS, msg.max('Diagnosis Pointers', MAX_POINTERS)),
});

export const visitCodingSchema = z
  .object({
    diagnoses: z.array(diagnosisSchema).max(MAX_DIAGNOSES, msg.max('Diagnoses', MAX_DIAGNOSES)),
    lines: z.array(lineSchema).max(MAX_LINES, msg.max('Lines', MAX_LINES)),
  })
  .superRefine((values, ctx) => {
    const known = new Set(values.diagnoses.map((d) => d.uuid));
    values.lines.forEach((line, index) => {
      if (line.pointers.some((uuid) => !known.has(uuid))) {
        ctx.addIssue({ code: 'custom', path: ['lines', index, 'pointers'], message: msg.invalid('Diagnosis Pointer') });
      }
    });
  });

export type VisitCodingValues = z.infer<typeof visitCodingSchema>;
export type VisitCodingLineValues = VisitCodingValues['lines'][number];

/** "1.00" → "1": what the box shows. */
const unitsText = (units: string) => String(Number(units) || 1);

/** The read as the card's form holds it; pointers (1-based sequences) become diagnosis uuids. */
export function fromCoding(coding: Pick<VisitCoding, 'diagnoses' | 'lines'>): VisitCodingValues {
  const diagnoses = [...coding.diagnoses]
    .sort((a, b) => a.sequence - b.sequence)
    .map((d) => ({ uuid: d.code, code: d.code_value, description: d.description }));
  return {
    diagnoses,
    lines: coding.lines.map((line) => ({
      procedure: line.procedure,
      code: line.code,
      description: line.description,
      units: unitsText(line.units),
      modifiers: fourBoxes(line.modifiers),
      pointers: line.diagnosis_pointers.flatMap((n) => (diagnoses[n - 1] ? [diagnoses[n - 1].uuid] : [])),
    })),
  };
}

/** The bare codes of a note's codes field, in order: its picks are stored one per line as `CODE - Description`. */
export const noteCodes = (value: unknown): string[] => (typeof value === 'string'
  ? [...new Set(value.split('\n').flatMap((line) => /^\s*(\S+) - /.exec(line)?.[1] ?? []))] : []);

/**
 * What the card opens with (KAN-2050): the saved codes, else — a visit never coded and still editable — the
 * note's own picks: its impressions as the diagnoses and its procedure codes as one-unit lines pointing at the
 * first diagnosis. Autosave then files them, so the card shows what the encounter already names.
 */
export function initialCoding(
  // `procedures` is optional until the SDK is regenerated with it.
  coding: Pick<VisitCoding, 'diagnoses' | 'lines' | 'editable' | 'impressions'> & { procedures?: VisitCoding['impressions'] },
): VisitCodingValues {
  if (coding.diagnoses.length || coding.lines.length || !coding.editable) return fromCoding(coding);
  const diagnoses = coding.impressions.slice(0, MAX_DIAGNOSES).map(({ uuid, code, description }) => ({ uuid, code, description }));
  const lines = (coding.procedures ?? []).slice(0, MAX_LINES).map((p) => ({
    procedure: p.uuid, code: p.code, description: p.description, units: '1', modifiers: fourBoxes([]),
    pointers: diagnoses[0] ? [diagnoses[0].uuid] : [],
  }));
  return { diagnoses, lines };
}

/** A line from a CPT pick: one unit, the master's modifiers, pointing at the first diagnosis when there is one. */
export const lineFromPick = (
  pick: { key: string; value: string; chip?: string; modifier?: string },
  firstDiagnosis?: string,
): VisitCodingLineValues => ({
  procedure: pick.key,
  code: pick.chip ?? pick.value.split(' - ')[0],
  description: pick.value.split(' - ').slice(1).join(' - '),
  units: '1',
  modifiers: fourBoxes((pick.modifier ?? '').split(',').map((m) => m.trim().toUpperCase()).filter(Boolean)),
  pointers: firstDiagnosis ? [firstDiagnosis] : [],
});

/** The PUT body: diagnoses in claim order; pointers back to 1-based sequences; blank modifiers dropped. */
export function toCodingPayload(values: VisitCodingValues): VisitCodingWrite {
  const sequence = new Map(values.diagnoses.map((d, i) => [d.uuid, i + 1]));
  return {
    diagnoses: values.diagnoses.map((d) => d.uuid),
    lines: values.lines.map((line) => ({
      procedure: line.procedure,
      units: line.units.trim(),
      modifiers: line.modifiers.map((m) => m.trim().toUpperCase()).filter(Boolean),
      diagnosis_pointers: line.pointers.flatMap((uuid) => (sequence.has(uuid) ? [sequence.get(uuid)!] : [])),
    })),
  };
}
