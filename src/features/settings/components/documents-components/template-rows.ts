import { msg } from '../../../../lib/field-schemas';
import { ONE_COLUMN_KEY, TWO_COLUMN_KEY, columnsValue, layoutBlocks } from '../../../../lib/note-layout';
import { SECTION_PROP_OPTIONS } from '../../constants/documents-constants/note-template-constants';
import type { TemplateField, TemplateSectionProps, TemplateSectionRow } from '../../types';

/**
 * The builder's own shape of a template: a tree, where the two layout groups
 * hold the rows they wrap. The API stores the same thing flat (`value` is the
 * row count — see `note-layout.ts`); `flatten`/`expand` convert at the edges.
 */
export interface PlacedRow {
  /** The same field can be placed twice, so each placement has its own id. */
  instanceId: string;
  field: TemplateField;
  title: string;
  value: string;
  props: TemplateSectionProps;
  /** `Layout: Group in 1 Column` — the rows under its heading. */
  group?: PlacedRow[];
  /** `Layout: Group in 2 Columns` — left and right. */
  columns?: [PlacedRow[], PlacedRow[]];
}

/** Where a row can be dropped: a list inside the tree. */
export type ListTarget =
  | { kind: 'root' }
  | { kind: 'group'; id: string }
  | { kind: 'column'; id: string; index: 0 | 1 };

/** A row card's DOM id, so a failed save can scroll to it. */
export const rowDomId = (instanceId: string) => `template-row-${instanceId}`;

export const targetKey = (target: ListTarget) =>
  target.kind === 'root' ? 'root' : `${target.kind}:${target.id}${'index' in target ? `:${target.index}` : ''}`;

/** A drop-down row's own options: its value's lines. */
export const optionLines = (value: string) => value.split('\n').map((line) => line.trim()).filter(Boolean);

/**
 * A row whose value is its own option list: a drop-down, or a header pick
 * (Patient Gender — the chart still fills it; the template only lists the choices).
 */
export const takesOwnOptions = (field: TemplateField) =>
  field.hasValue && (field.inputKind === 'choice_list' || (field.inputKind === 'auto' && field.valueType === 'choice'));

/**
 * The field types a row may be drawn as on the note, or none. A drop-down
 * takes all three; a header pick from a fixed list (Patient Gender) is one
 * value of a few, so a dropdown or radio buttons — never a multi-select.
 */
export function choiceStylesFor(field: TemplateField) {
  const items = SECTION_PROP_OPTIONS.choice_style.items;
  if (field.inputKind === 'choice_list' && field.hasValue) return items;
  if (field.inputKind === 'auto' && field.valueType === 'choice' && field.options.length > 0) {
    return items.filter((item) => item.value !== 'multiselect');
  }
  return [];
}

/** The row's picked field type among those it may take, else the first (a dropdown). */
export const choiceStyleOf = (row: Pick<PlacedRow, 'field' | 'props'>) => {
  const items = choiceStylesFor(row.field);
  return items.find((item) => item.value === row.props.choice_style) ?? items[0];
};

export const OPTION_MAX = 255;

/**
 * One option typed into the chip editor: appended, or replacing index `at`.
 * A blank entry changes nothing; a repeat of another option (any case) or an
 * over-long one comes back as the message instead.
 */
export function putOption(options: string[], text: string, at?: number): { options: string[]; error: string | null } {
  const option = text.trim();
  if (!option) return { options, error: null };
  if (option.length > OPTION_MAX) return { options, error: msg.maxLength('Option', OPTION_MAX) };
  const lower = option.toLowerCase();
  if (options.some((other, index) => index !== at && other.toLowerCase() === lower)) {
    return { options, error: msg.exists('Option') };
  }
  return {
    options: at === undefined ? [...options, option] : options.map((other, index) => (index === at ? option : other)),
    error: null,
  };
}

/** A drop-down that takes its own options and needs some: it has no catalog list to fall back on. */
export const needsOptions = (field: TemplateField) =>
  field.inputKind === 'choice_list' && field.valueType === 'choice' && field.options.length === 0;

/**
 * Each row's save error, by instance id, so the builder can mark the row and
 * scroll to it (KAN-2104): a Custom Drop-down with no options, plus whatever
 * the API said per section — its `sections` list is in `flatten`'s order,
 * which is `allRows`'. Rows with nothing wrong are absent.
 */
export function rowErrors(rows: PlacedRow[], apiBody?: unknown): Record<string, string> {
  const every = allRows(rows);
  const errors: Record<string, string> = {};
  for (const row of every) {
    if (needsOptions(row.field) && !row.value.trim()) errors[row.instanceId] = 'Enter at least one option.';
  }
  const sections = (apiBody as { sections?: unknown } | null | undefined)?.sections;
  if (Array.isArray(sections)) {
    sections.forEach((entry, index) => {
      const message = entry && typeof entry === 'object'
        ? Object.values(entry).flat().find((line): line is string => typeof line === 'string')
        : undefined;
      if (message && every[index]) errors[every[index].instanceId] = message;
    });
  }
  return errors;
}

/**
 * A drop-down (or gender) row with no options of its own opens on the
 * catalog's, one per line, so they can be seen and edited — on a fresh drop
 * and on an older template alike.
 */
export function place(field: TemplateField, title = '', value = '', props: TemplateSectionProps = {}): PlacedRow {
  const seeded = !value && takesOwnOptions(field)
    ? field.options.flatMap((group) => group.items).join('\n')
    : value;
  const row: PlacedRow = { instanceId: `${field.key}-${crypto.randomUUID()}`, field, title, value: seeded, props };
  if (field.key === ONE_COLUMN_KEY) row.group = [];
  if (field.key === TWO_COLUMN_KEY) row.columns = [[], []];
  return row;
}

/** Every row of the tree, depth first — the print order. */
export function allRows(rows: PlacedRow[]): PlacedRow[] {
  return rows.flatMap((row) => [row, ...allRows(row.group ?? []), ...allRows(row.columns?.flat() ?? [])]);
}

/** The API rows, in print order, with each group's `value` set to what it wraps. */
export function flatten(rows: PlacedRow[]): TemplateSectionRow[] {
  return rows.flatMap((row) => {
    const own = { field: row.field.key, title: row.title, props: row.props };
    if (row.columns) {
      const [left, right] = row.columns;
      return [{ ...own, value: columnsValue(left.length, right.length) }, ...flatten(left), ...flatten(right)];
    }
    if (row.group) return [{ ...own, value: String(row.group.length) }, ...flatten(row.group)];
    return [{ ...own, value: row.value }];
  });
}

/** The tree from the API rows. Rows whose field left the catalog are dropped. */
export function expand(sections: TemplateSectionRow[], fieldByKey: Map<string, TemplateField>): PlacedRow[] {
  const known = sections.filter((row) => fieldByKey.has(row.field));
  const toRow = (row: TemplateSectionRow) => place(fieldByKey.get(row.field)!, row.title, row.value, row.props);
  return layoutBlocks(known, (row) => ({ fieldKey: row.field, value: row.value })).map((block) => {
    const row = toRow(block.row);
    // Inside a group, a nested group is just a row: the flat format cannot say where it ends.
    if (block.kind === 'group') row.group = block.rows.map(toRow);
    if (block.kind === 'columns') row.columns = [block.left.map(toRow), block.right.map(toRow)];
    return row;
  });
}

/** The list a target names inside `rows` (the live array, so callers may splice a clone). */
function listAt(rows: PlacedRow[], target: ListTarget): PlacedRow[] | undefined {
  if (target.kind === 'root') return rows;
  const owner = allRows(rows).find((row) => row.instanceId === target.id);
  return target.kind === 'group' ? owner?.group : owner?.columns?.[target.index];
}

/** A deep copy: every edit below mutates the copy and returns it, so React sees a new tree. */
const clone = (rows: PlacedRow[]): PlacedRow[] => structuredClone(rows);

/**
 * A new tree with `row` inserted at `index` of `target`; unchanged when the
 * target is gone — or when a group is dropped inside a group, which the flat
 * format could not say where it ends.
 */
export function insertAt(rows: PlacedRow[], target: ListTarget, index: number, row: PlacedRow): PlacedRow[] {
  if (target.kind !== 'root' && (row.group || row.columns)) return rows;
  const next = clone(rows);
  listAt(next, target)?.splice(index, 0, row);
  return next;
}

/** A new tree without the row, wherever it sits. */
export function remove(rows: PlacedRow[], id: string): PlacedRow[] {
  const prune = (list: PlacedRow[]) => {
    const index = list.findIndex((row) => row.instanceId === id);
    if (index >= 0) list.splice(index, 1);
    for (const row of list) {
      if (row.group) prune(row.group);
      row.columns?.forEach(prune);
    }
  };
  const next = clone(rows);
  prune(next);
  return next;
}

/** A new tree with the row moved to `index` of `target` — the drop, and the arrows. */
export function move(rows: PlacedRow[], id: string, target: ListTarget, index: number): PlacedRow[] {
  const row = allRows(rows).find((current) => current.instanceId === id);
  // Refused by `insertAt` too, but checked before the row is lifted out.
  if (!row || (target.kind !== 'root' && (row.group || row.columns))) return rows;
  // Dropping below its own spot in the same list lands one short once the row is lifted out.
  const from = listAt(rows, target)?.indexOf(row) ?? -1;
  const at = from >= 0 && from < index ? index - 1 : index;
  if (at === from) return rows;
  return insertAt(remove(rows, id), target, at, row);
}

/** The row with `patch` applied, wherever it sits. */
export function edit(rows: PlacedRow[], id: string, patch: Partial<Pick<PlacedRow, 'title' | 'value' | 'props'>>): PlacedRow[] {
  const next = clone(rows);
  const row = allRows(next).find((current) => current.instanceId === id);
  if (row) Object.assign(row, patch);
  return next;
}
