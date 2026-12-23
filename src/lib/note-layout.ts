/**
 * Turns a note's flat row list into the blocks it prints as.
 *
 * Templates and visit notes store their sections flat, the way gGastro exports
 * them: `Layout: Group in 2 Columns` with value `2|2` wraps the next two rows
 * on the left and the two after on the right (a plain `4` splits in halves),
 * `Layout: Group in 1 Column` with a title wraps the next N rows under that
 * heading. Every consumer — the builder, its preview, the print — walks the
 * same tree, so the split lives here once.
 */
export const TWO_COLUMN_KEY = 'layout-group-in-2-columns';
export const ONE_COLUMN_KEY = 'layout-group-in-1-column';

export type LayoutBlock<Row> =
  | { kind: 'row'; row: Row }
  | { kind: 'columns'; row: Row; left: Row[]; right: Row[] }
  | { kind: 'group'; row: Row; rows: Row[] };

/** `"2|2"` → 4 rows, 2 on the left; `"4"` → 4 rows, halves; anything else → nothing wrapped. */
export function groupSize(value: string): { count: number; left: number | null } {
  const [first, second] = value.split('|').map((part) => Number.parseInt(part, 10));
  if (!Number.isFinite(first) || first < 0) return { count: 0, left: null };
  if (Number.isFinite(second) && second >= 0) return { count: first + second, left: first };
  return { count: first, left: null };
}

/** The inverse of `groupSize` for a two-column group. */
export const columnsValue = (left: number, right: number) => `${left}|${right}`;

export function layoutBlocks<Row>(
  rows: readonly Row[],
  read: (row: Row) => { fieldKey: string; value: string },
): LayoutBlock<Row>[] {
  const blocks: LayoutBlock<Row>[] = [];
  let index = 0;
  while (index < rows.length) {
    const row = rows[index];
    const { fieldKey, value } = read(row);
    const { count, left } = groupSize(value);
    if ((fieldKey === TWO_COLUMN_KEY || fieldKey === ONE_COLUMN_KEY) && count > 0) {
      const wrapped = rows.slice(index + 1, index + 1 + count);
      if (fieldKey === TWO_COLUMN_KEY) {
        const split = Math.min(left ?? Math.ceil(wrapped.length / 2), wrapped.length);
        blocks.push({ kind: 'columns', row, left: wrapped.slice(0, split), right: wrapped.slice(split) });
      } else {
        blocks.push({ kind: 'group', row, rows: wrapped });
      }
      index += 1 + wrapped.length;
    } else {
      blocks.push({ kind: 'row', row });
      index += 1;
    }
  }
  return blocks;
}


/** The column headings a table section prints, by the catalog's column key
 *  (gGastro's wording). Shared by the template preview and the visit note, so
 *  a nurse reading the note and a clinic editing the template see one set of
 *  words. */
export const TABLE_COLUMN_LABELS: Record<string, string> = {
  time: 'Time',
  medication: 'Medication Name',
  dose: 'Dose',
  unit: 'Unit',
  route: 'Route',
  lot: 'Lot#',
  notes: 'Notes',
  iv_site: 'IV site',
  type: 'Type',
  success: 'Success',
  attempts: 'No. of attempts',
  iv_site_checked: 'IV site checked',
  blood_pressure: 'BP',
  pulse: 'Pulse',
  temperature: 'Temp',
  respiration: 'Resp',
  spo2: 'SpO2',
  note: 'Notes',
};

export const columnLabel = (column: string) => TABLE_COLUMN_LABELS[column] ?? column;
