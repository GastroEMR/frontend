/**
 * The clinic visit note, drawn from a Settings note template
 * (Settings → Documents → Note Templates) and the field catalog it is built
 * from.
 *
 * A template's rows are flattened into what the renderer draws: a section is a
 * heading, an optional line of guidance, and the questions under it. A Text or
 * List row (or a titled one-column group) starts a section; every answerable
 * row after it is a question in that section. An answerable row with no
 * heading above it is a section of its own.
 */
import type { NoteTemplate, TemplateField, TemplateFieldValueTypeEnum } from '../../../sdk/schemas';
import { layoutBlocks } from '../../../lib/note-layout';

/** A prose answer is a string; a flowsheet's is its rows. */
export type VisitNoteValue = string | string[][];

export const isTableValue = (value: VisitNoteValue | undefined): value is string[][] => Array.isArray(value);

/** A header row's value: what the clinician typed over it (even blank — they
 *  cleared it), else what the visit says. Untouched is `undefined`, not `''`. */
export const autoFieldValue = (
  field: Pick<VisitNoteField, 'key' | 'source'>, values: Record<string, VisitNoteValue>, facts: Partial<Record<string, string>>,
) => {
  const typed = values[field.key];
  return typeof typed === 'string' ? typed : facts[field.source ?? ''] ?? '';
};

export interface VisitNoteField {
  key: string;
  type: 'select' | 'text' | 'textarea' | 'time' | 'date' | 'table' | 'auto' | 'lookup';
  label: string;
  /** The catalog's `value_type`: the control drawn, the master a lookup reads, the shape stored. */
  control?: TemplateFieldValueTypeEnum;
  /** The label is the heading already — hidden for a section's one prose box. */
  labelHidden?: boolean;
  options?: string[];
  /** A `select` row, or a `choice` header row (Patient Gender) — how the template row asks the note to draw it (`props.choice_style`). */
  choice?: 'dropdown' | 'radio' | 'multiselect';
  placeholder?: string;
  rows?: number;
  /** `table` only — the catalog's column keys, in print order. */
  columns?: string[];
  /** The catalog key: what an `auto` row's facts, a visit's seeds (`withSeeds`) and the clinical rail's Copy are read by. */
  source?: string;
  /** Across both columns. */
  span?: boolean;
  /** A narrative row's default text from the template — what a new note opens with. */
  defaultText?: string;
}

export interface VisitNoteSection {
  id: string;
  title: string;
  note?: string;
  fields: VisitNoteField[];
  /** A `Layout: Group in 2 Columns` block: fields before this index sit on the left, the rest on the right. */
  split?: number;
  /** A Text row's own look (`text_style` / `text_align`), for a section that only prints its words. */
  bold?: boolean;
  align?: 'left' | 'center' | 'right';
}

export interface VisitNoteTemplate {
  /** The Settings template's uuid. */
  id: string;
  title: string;
  type: string;
  sections: VisitNoteSection[];
  /** Marked inactive in Settings: only ever shown because a saved note was written on it. */
  inactive: boolean;
}

/** The `value_type`s whose answer is picked from a master or the chart, not typed. */
export type LookupKind = 'people' | 'providers' | 'clinicians' | 'icd' | 'cpt' | 'vitals';
const LOOKUP = new Set<string>(['people', 'providers', 'clinicians', 'icd', 'cpt', 'vitals']);
export const isLookup = (control?: TemplateFieldValueTypeEnum): control is LookupKind => control !== undefined && LOOKUP.has(control);

/** One template row as a question.
 *
 *  A flowsheet row (the medication tables, the IV rows, the timed vitals) is
 *  drawn as the grid it is: the nurse fills one line per observation, and a
 *  reader can see which reading sat in which column. A lookup row (people,
 *  codes, vitals) is picked from its master; everything else is typed.
 */
/** A pick row's options: the template row's own, one per line (a drop-down, or a header pick like Patient Gender), else the catalog's. */
const rowOptions = (catalog: TemplateField, value = '') => {
  const ownList = catalog.input_kind === 'choice_list' || (catalog.input_kind === 'auto' && catalog.has_value);
  const own = ownList ? value.split('\n').map((line) => line.trim()).filter(Boolean) : [];
  return own.length ? own : catalog.options.flatMap((group) => group.items);
};

const toField = (key: string, label: string, catalog: TemplateField, value = '', choice?: string): VisitNoteField => {
  const control = catalog.value_type;
  const source = catalog.key;
  if (catalog.columns.length > 0) return { key, type: 'table', label, control, source, columns: catalog.columns, span: true };
  if (isLookup(control)) return { key, type: 'lookup', label, control, source, span: true };
  if (control === 'date') return { key, type: 'date', label, control, source };
  const options = rowOptions(catalog, value);
  return options.length
    ? {
      key, type: 'select', label, control, source, options, choice: choice === 'radio' || choice === 'multiselect' ? choice : 'dropdown',
      // A narrative pick (Marital Status) opens on the template's default answer.
      defaultText: catalog.input_kind === 'narrative' && options.includes(value) ? value : undefined,
    }
    : { key, type: 'textarea', label, control, source, rows: 3, span: true, defaultText: catalog.input_kind === 'narrative' ? value : undefined };
};

type TemplateRow = NoteTemplate['sections'][number];

/** A header row is filled from the visit, not by the clinician — printed where the template puts it,
 *  so the note on screen reads as the note that prints rather than as the answerable half of it. */
const autoField = (key: string, label: string, catalog: TemplateField, row: TemplateRow): VisitNoteField => ({
  key, type: 'auto', label, source: catalog.key, control: catalog.value_type,
  options: rowOptions(catalog, row.value),
  // A header pick (Patient Gender) is one of a few: a dropdown, or radio buttons when the row asks.
  ...(catalog.value_type === 'choice' ? { choice: row.props?.choice_style === 'radio' ? 'radio' as const : 'dropdown' as const } : {}),
});

export function toVisitNoteTemplate(
  template: NoteTemplate,
  fieldByKey: Map<string, TemplateField>,
): VisitNoteTemplate {
  const sections: VisitNoteSection[] = [];
  let heading: VisitNoteSection | null = null;

  const place = (row: TemplateRow, index: number) => {
    const catalog = fieldByKey.get(row.field);
    if (!catalog) return;
    const id = `s${index}`;
    const title = row.title?.trim() ?? '';

    if (catalog.input_kind === 'static') {
      // A Section Header prints its value as a heading. A List prints its items
      // under the heading above it — an untitled one titled "List" is the
      // catalog's name for the row leaking onto the page.
      // KAN-1905: a Text row is a line of the template's own words ("EGD Report", "Dear Colleague,"):
      // it prints where it stands and owns nothing after it. Only a Section Header heads the rows below.
      if (catalog.key === 'text') {
        heading = null;
        sections.push({
          id, title: row.value || title, fields: [],
          bold: row.props?.text_style === 'bold',
          align: (['center', 'right'] as const).find((align) => align === row.props?.text_align),
        });
        return;
      }
      const isHeading = catalog.key === 'section-header';
      if (!isHeading && heading && !title) {
        heading.note = [heading.note, row.value].filter(Boolean).join('\n');
        return;
      }
      heading = isHeading
        ? { id, title: row.value || title, fields: [] }
        // An untitled List prints its items alone: "List" is the catalog's name, not the template's words (KAN-1811).
        : { id, title, note: row.value, fields: [] };
      sections.push(heading);
      return;
    }
    if (catalog.key === 'layout-group-in-1-column' && title) {
      heading = { id, title, fields: [] };
      sections.push(heading);
      return;
    }
    // Layout only shapes print; it asks nothing.
    if (catalog.input_kind === 'layout') return;

    const label = title || catalog.label;
    if (catalog.input_kind === 'auto') {
      // Outside a 2-column group a row has the line to itself, as the template prints it — not half of one.
      const auto = { ...autoField(id, label, catalog, row), span: true };
      if (heading) {
        heading.fields.push(auto);
        return;
      }
      // KAN-1905: header rows with no heading share one card, one row each — not a card each.
      const last = sections[sections.length - 1];
      // A 2-column group's card is closed: a header row after it starts its own card, not a third row in its right column.
      if (last && !last.title && last.split === undefined && last.fields.every((field) => field.type === 'auto')) last.fields.push(auto);
      else sections.push({ id, title: '', fields: [auto] });
      return;
    }
    if (heading) {
      heading.fields.push(toField(id, label, catalog, row.value, row.props?.choice_style));
    } else {
      sections.push({ id, title: label, fields: [{ ...toField(id, label, catalog, row.value, row.props?.choice_style), labelHidden: true, span: true }] });
    }
  };

  // KAN-1905: a 2-column group is one card laid out as the template draws it — its left rows over
  // its right rows, side by side — not its rows poured into whatever section came before.
  const read = (entry: { row: TemplateRow }) => ({ fieldKey: entry.row.field, value: entry.row.value ?? '' });
  layoutBlocks(template.sections.map((row, index) => ({ row, index })), read).forEach((block) => {
    if (block.kind !== 'columns') {
      [block.row, ...(block.kind === 'group' ? block.rows : [])].forEach(({ row, index }) => place(row, index));
      return;
    }
    const asField = ({ row, index }: { row: TemplateRow; index: number }): VisitNoteField[] => {
      const catalog = fieldByKey.get(row.field);
      if (!catalog || catalog.input_kind === 'layout' || catalog.input_kind === 'static') return [];
      const label = row.title?.trim() || catalog.label;
      const field = catalog.input_kind === 'auto'
        ? autoField(`s${index}`, label, catalog, row)
        : toField(`s${index}`, label, catalog, row.value, row.props?.choice_style);
      return [{ ...field, span: false }];
    };
    const left = block.left.flatMap(asField);
    const right = block.right.flatMap(asField);
    heading = null;
    if (left.length + right.length) sections.push({ id: `s${block.row.index}`, title: '', fields: [...left, ...right], split: left.length });
  });

  return { id: template.uuid, title: template.name, type: template.template_type, sections, inactive: !template.is_active };
}

/** The form a visit opens on before anyone picks another: an infusion opens on
 *  the first infusion template, everything else on the first visit template. */
export const templateForCareType = (templates: VisitNoteTemplate[], careType?: string) =>
  templates.find((template) => template.type === (careType === 'infusion' ? 'infusion' : 'visit'))
  ?? templates[0]
  ?? null;

/** The visit's own facts, by catalog key — what an `auto` row prints. */
export type VisitNoteFacts = Partial<Record<string, string>>;

/** Anything written into a field — a non-blank line, or a filled table cell. */
export const isAnswered = (value: VisitNoteValue | undefined) =>
  (isTableValue(value)
    ? value.some((row) => row.some((cell) => cell.trim() !== ''))
    : (value ?? '').trim() !== '');

const fieldsOf = (template: VisitNoteTemplate) => template.sections.flatMap((section) => section.fields);

/** Anything the clinician wrote. A header row holds a value only once it was touched
 *  (untouched it shows the visit's fact), so a corrected header counts too (KAN-1913). */
export const hasAnswers = (template: VisitNoteTemplate, values: Record<string, VisitNoteValue>) =>
  fieldsOf(template).some((field) => isAnswered(values[field.key]));

/** "Chief Complaint:" → `chief-complaint`: a row's title read as the catalog key it names. */
const labelKey = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * Each unanswered question filled from the visit's seeds (KAN-1910 / KAN-1911): by catalog key, else by
 * its title — a Free Text Area titled "Chief Complaint" asks the same question. The template's own
 * default text is not an answer, so it gives way to the visit's.
 */
export const withSeeds = (template: VisitNoteTemplate, values: Record<string, VisitNoteValue>, seeds: VisitNoteFacts) => ({
  ...values,
  ...Object.fromEntries(fieldsOf(template).flatMap((field) => {
    const seed = seeds[field.source ?? ''] || seeds[labelKey(field.label)];
    const value = values[field.key];
    return field.type !== 'auto' && seed && (!isAnswered(value) || value === field.defaultText) ? [[field.key, seed]] : [];
  })),
});

/** Answers moved to another template by question: keys are row positions, so a question it lacks is dropped (KAN-1913). */
export const carryAnswers = (from: VisitNoteTemplate, to: VisitNoteTemplate, values: Record<string, VisitNoteValue>) => {
  const byLabel = new Map(fieldsOf(from).map((field) => [field.label, values[field.key]]));
  return Object.fromEntries(fieldsOf(to).flatMap((field) => {
    const value = byLabel.get(field.label);
    return value === undefined ? [] : [[field.key, value]];
  }));
};

/** Which sections nobody has written anything into yet — what the footer counts. */
export const emptySections = (template: VisitNoteTemplate, values: Record<string, VisitNoteValue>) =>
  template.sections
    // A section of nothing but header rows is filled by the chart, so it is
    // never one of the sections the footer asks the clinician to write.
    .filter((section) => section.fields.some((field) => field.type !== 'auto'))
    .filter((section) => section.fields.every((field) => field.type === 'auto' || !isAnswered(values[field.key])))
    .map((section) => section.title || section.fields[0]?.label || '');

/**
 * `lines` added under what a text answer already holds, one per line, skipping any already
 * there — so pressing the rail's Add twice does not write the diagnosis twice.
 */
export function appendNoteLines(existing: string, lines: string[]): string {
  const held = existing.split('\n').map((line) => line.trim()).filter(Boolean);
  const added = lines.flatMap((line) => line.split('\n')).map((line) => line.trim()).filter((line) => line && !held.includes(line));
  return [...held, ...added].join('\n');
}

/** What the clinical rail's Copy writes into a note section: lines under a text answer, the one
 *  answer of a picker (a vitals entry), or a row added to a table. */
export type NoteInsert = { lines: string[] } | { line: string } | { row: string[] };

/** `insert` applied to a section's current value; null when it does not fit that kind of field. */
export function applyNoteInsert(field: VisitNoteField, current: VisitNoteValue | undefined, insert: NoteInsert): VisitNoteValue | null {
  if ('row' in insert) {
    if (field.type !== 'table') return null;
    const rows = isTableValue(current) ? current.filter((cells) => cells.some((cell) => cell.trim() !== '')) : [];
    return [...rows, insert.row];
  }
  if (field.type === 'table') return null;
  if ('line' in insert) return insert.line;
  const held = typeof current === 'string' ? current : '';
  if (field.type === 'select') {
    // A picker takes only its own options: the longest one a copied line names, as a whole word.
    const optionIn = (line: string) => (field.options ?? [])
      .filter((option) => new RegExp(`(^|\\W)${option.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\W|$)`, 'i').test(line))
      .sort((a, b) => b.length - a.length)[0];
    const picked = insert.lines.map(optionIn).filter((option): option is string => Boolean(option));
    if (!picked.length) return null;
    return field.choice === 'multiselect' ? appendNoteLines(held, picked) : picked[0];
  }
  return appendNoteLines(held, insert.lines);
}
