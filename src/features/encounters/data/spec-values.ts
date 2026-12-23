import { msg } from '../../../lib/field-schemas';
import { DocKeyEnum } from '../../../sdk/schemas';
import type { DocSpec, DocValues, ShowWhen, SpecField, StepStatus } from '../types';

/** The empty answer of a field, by type — what the form starts with and what "blank" means. */
export function emptyValue(field: SpecField): unknown {
  if (field.type === 'checks') return [];
  if (field.type === 'check') return false;
  if (field.type === 'json') return null;
  return '';
}

export const fieldsOf = (spec: DocSpec): SpecField[] => spec.sections.flatMap((s) => s.fields);

/**
 * The discharge Activity / Diet / Warning-signs lists for the procedure filled in the Procedure step (the report
 * last saved), else the booked one: EGD its own, any other kind (sigmoidoscopy too) the colonoscopy one.
 */
export const dischargeSheetOf = (spec: DocSpec, encounter: { procedure_kind: string; report_kind: string | null }) =>
  spec.sheets?.[(encounter.report_kind ?? encounter.procedure_kind) === 'egd' ? 'egd' : 'colonoscopy'];

/** The colon preparation the checklist used to pre-fill; no longer an option, so it must not reopen as typed "Other" text. */
const RETIRED_PREPARATION = 'Split-dose PEG';

/** Every key with its stored answer, or the empty one — the form's default values. */
export function seedValues(spec: DocSpec, data: DocValues | null | undefined): DocValues {
  const out: DocValues = {};
  for (const field of fieldsOf(spec)) {
    const stored = field.key === 'preparation' && data?.[field.key] === RETIRED_PREPARATION ? '' : data?.[field.key];
    // A `checks` answer filed as one string (NPO before it took several, KAN-2004) opens as a one-item list.
    out[field.key] = stored === undefined || stored === null ? emptyValue(field)
      : field.type === 'checks' && typeof stored === 'string' ? [stored] : stored;
  }
  return out;
}

/** The answers as they file: a field hidden by its `show_when` is cleared (design: detail cleared when hidden). */
export function withoutHidden(spec: DocSpec, values: DocValues): DocValues {
  const out: DocValues = { ...values };
  // A key the spec no longer has (a removed field, an old saved default) would be refused as "Unknown field."
  const known = new Set(fieldsOf(spec).map((f) => f.key));
  for (const key of Object.keys(out)) if (!known.has(key)) delete out[key];
  for (const field of fieldsOf(spec)) {
    if (field.show_when && !isVisible(field, values)) out[field.key] = emptyValue(field);
  }
  return out;
}

/**
 * Mirrors `specs.is_visible` on the server — for a document field or a log field alike. A `retired` field is no longer
 * asked: it shows only on a document that already holds an answer for it (an old Pre-Op's history of present illness).
 */
export function isVisible(field: { key?: string; retired?: boolean; show_when?: ShowWhen }, values: DocValues): boolean {
  if (field.retired && isBlank(values[field.key ?? ''])) return false;
  const rule = field.show_when;
  if (!rule) return true;
  const value = values[rule.key];
  if ('is' in rule) return value === rule.is || (Array.isArray(value) && value.includes(rule.is));
  return !(rule.not_in ?? []).some((v) => v === value);
}

/**
 * The placeholder a field without its own gets: "Select" for a dropdown, "Enter systolic BP" otherwise. Only a word with a
 * single leading capital is lowered, so BP / SpO₂ / ASA stay as written. One rule for documents and logs.
 */
export function fieldPlaceholder(label: string, select: boolean): string {
  const name = label.split(' ').map((w) => (/^[A-Z][^A-Z]*$/.test(w) ? w.toLowerCase() : w)).join(' ');
  return select ? 'Select' : `Enter ${name}`;
}

/** A section paragraph with each `{key}` replaced by that answer, or a blank line to write on. */
export const fillParagraph = (text: string, values: DocValues) =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] || '________'));

/** Mirrors the server's number check (`msg.invalid` / `msg.between`), or null. */
export function rangeError(field: SpecField, value: unknown): string | null {
  if (field.type !== 'number' || value === '' || value === null || value === undefined) return null;
  const number = Number(value);
  if (Number.isNaN(number)) return msg.invalid(field.label);
  const { min, max } = field;
  if (min !== undefined && max !== undefined) return number < min || number > max ? msg.between(field.label, min, max) : null;
  if (min !== undefined && number < min) return msg.min(field.label, min);
  if (max !== undefined && number > max) return msg.max(field.label, max);
  return null;
}

/** One "blank" for every answer kind — the server's `specs._blank` (0 is an answer, `false` and only spaces are not). */
export const isBlank = (value: unknown) =>
  value === undefined || value === null || value === false
  || (typeof value === 'string' && value.trim() === '') || (Array.isArray(value) && value.length === 0);

/** `required`, or `required_when` its (visible) parent holds one of the listed answers — the server's `specs.is_required`. */
export function isRequired(field: SpecField, values: DocValues, spec: DocSpec): boolean {
  if (field.required) return true;
  const rule = field.required_when;
  if (!rule) return false;
  const parent = fieldsOf(spec).find((f) => f.key === rule.key);
  return Boolean(parent) && isVisible(parent!, values) && rule.in.includes(String(values[rule.key] ?? ''));
}

/** A checklist's `required_options` still unticked, by label. */
const missingOptions = (field: SpecField, value: unknown) => {
  const chosen = Array.isArray(value) ? (value as string[]) : [];
  return (field.required_options ?? []).filter((v) => !chosen.includes(v)).map((v) => field.options?.find((o) => o.value === v)?.label ?? v);
};

/**
 * What is still to answer, judged only where the field is visible — the same
 * walk as the server's `specs._outstanding`, so the footer count and the
 * disabled sign button agree with the 409 the server would send. An
 * out-of-range number is listed too (something left to fix).
 */
export function outstandingOf(spec: DocSpec, values: DocValues): string[] {
  const out: string[] = [];
  for (const field of fieldsOf(spec)) {
    if (field.type === 'lines' || !isVisible(field, values)) continue;
    const value = values[field.key];
    const range = rangeError(field, value);
    if (range) { out.push(range.replace(/\.$/, '')); continue; }
    out.push(...missingOptions(field, value));
    if (!isRequired(field, values, spec)) continue;
    if (field.all_required) {
      const chosen = Array.isArray(value) ? (value as string[]) : [];
      out.push(...(field.options ?? []).filter((o) => !chosen.includes(o.value)).map((o) => o.label));
    } else if (isBlank(value)) {
      out.push(field.label);
    }
  }
  return out;
}

/** The keys a blocked sign marks red: visible required answers still blank, all-required lists not fully ticked, required options unticked. */
export function missingKeys(spec: DocSpec, values: DocValues): string[] {
  return fieldsOf(spec).filter((field) => {
    if (!isVisible(field, values)) return false;
    const value = values[field.key];
    if (missingOptions(field, value).length) return true;
    if (!isRequired(field, values, spec)) return false;
    if (field.all_required) {
      const chosen = Array.isArray(value) ? (value as string[]) : [];
      return (field.options ?? []).some((o) => !chosen.includes(o.value));
    }
    return isBlank(value);
  }).map((field) => field.key);
}

/** The substeps that are one form-shaped document each (the rest are logs or the typed report). */
const DOC_SUBSTEPS: readonly string[] = Object.values(DocKeyEnum);

/**
 * A substep's marker, read off the encounter header: a document substep is
 * complete once filed (signed — or saved, for one with no signature), in
 * progress while a draft exists; the report reads `report_status`. Log
 * substeps carry no status.
 */
export function substepStatusOf(
  encounter: { documents: readonly { doc_key: string; filed: boolean }[]; report_status: string | null },
  id: string,
): StepStatus | null {
  if (id === 'procedure-report') {
    return encounter.report_status === 'signed' ? 'complete' : encounter.report_status ? 'in-progress' : 'todo';
  }
  if (!DOC_SUBSTEPS.includes(id)) return null;
  const doc = encounter.documents.find((d) => d.doc_key === id);
  if (!doc) return 'todo';
  return doc.filed ? 'complete' : 'in-progress';
}

export const stepStatusOf = (raw: unknown, id: string): StepStatus => {
  const status = (raw as Record<string, StepStatus> | null | undefined)?.[id];
  return status === 'complete' || status === 'in-progress' ? status : 'todo';
};

/**
 * The patient's procedure consent is signed — at check-in (desk or kiosk) or as
 * the encounter's own Patient consent document. The pre-procedure checklist
 * waits for it (the API refuses the checklist's signature until then).
 */
export const isConsentSigned = (encounter: {
  checkin_consent: unknown;
  documents: readonly { doc_key: string; status: string }[];
}) => Boolean(encounter.checkin_consent) || encounter.documents.some((d) => d.doc_key === 'patient-consent' && d.status === 'signed');

/** What a document's PDF quotes and whose patient mark it carries — the screen's own sources (KAN-2077). */
export interface ConsentPrint {
  /** The consent wording the screen quotes above the form (`ConsentQuote`), with the version that was signed. */
  quote: { title: string; version: string; paragraphs: readonly string[] } | null;
  patient: { name: string; at: string; via: 'checkin' | 'encounter' } | null;
}

/**
 * A document that quotes the check-in consent (the patient consent) prints that wording, and the patient's
 * mark filed at check-in — desk or kiosk — when there is one, as the screen shows it; otherwise the mark made
 * on the document itself. Every other document prints only its own mark.
 */
export const consentPrintOf = (
  spec: { quotes_checkin_consent?: boolean },
  encounter: {
    consent_document: { title?: string | null; version: string; paragraphs: readonly string[] };
    checkin_consent: { signed_name: string; signed_at: string; document_version: string } | null;
    patient: { name: string };
  },
  own: { filed: boolean; name?: string | null; at?: string | null },
): ConsentPrint => {
  const ownMark = own.filed ? { name: own.name || encounter.patient.name, at: own.at ?? '', via: 'encounter' as const } : null;
  if (!spec.quotes_checkin_consent) return { quote: null, patient: ownMark };
  const doc = encounter.consent_document;
  const filed = encounter.checkin_consent;
  return {
    quote: { title: doc.title ?? 'Procedure Consent Form', version: filed?.document_version ?? doc.version, paragraphs: doc.paragraphs },
    patient: filed ? { name: filed.signed_name, at: filed.signed_at, via: 'checkin' } : ownMark,
  };
};

/** A document of the encounter is filed (signed, or saved for one with no signature). */
export const isFiled = (encounter: { documents: readonly { doc_key: string; filed: boolean }[] }, docKey: string) =>
  encounter.documents.some((d) => d.doc_key === docKey && d.filed);

/**
 * The discharge sheet's "when to resume" sentence (change request #29) from the spec's `anticoagulant_block` wording —
 * on a date, after N hours / days, or as the prescriber directs; null until the choice and its answer are given.
 * An older sheet holding only a date is served with the mode set to "date" (`specs.upgrade_resume`).
 */
export function anticoagulantResumeText(block: Record<string, string>, values: DocValues, formatDay: (iso: string) => string): string | null {
  const mode = String(values.anticoagulantResumeMode ?? '');
  const template = block[`resume_${mode}`];
  if (!template) return null;
  const n = String((mode === 'hours' ? values.anticoagulantResumeHours : values.anticoagulantResumeDays) ?? '');
  const date = values.anticoagulantResumeOn ? formatDay(String(values.anticoagulantResumeOn)) : '';
  if ((mode === 'date' && !date) || ((mode === 'hours' || mode === 'days') && !n)) return null;
  return template.replace('{date}', date).replace('{n}', n);
}
