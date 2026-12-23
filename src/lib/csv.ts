import { downloadBlob } from './download';

/**
 * Turning rows into a CSV file the browser downloads.
 *
 * Written here rather than pulled in: the whole job is one escaping rule and one
 * object URL, and the escaping is the part worth owning — a name with a comma in
 * it silently shifts every later column of that row into the wrong one.
 */

/** One output column: its heading, and how to read it off a row. */
export interface CsvColumn<T> {
  header: string;
  value: (row: T) => string | number | boolean | null | undefined;
}

/**
 * Escapes one field.
 *
 * Quoted whenever it contains a comma, a quote, a newline — the three things
 * that would otherwise end the field early — or a space. The space is for
 * LibreOffice, whose import dialog remembers "Space" as a separator once it
 * has been ticked and then splits "First Name" and "(701) 555-0100" into two
 * cells each; quotes hold the field together under any separator. Inner quotes
 * are doubled, which is how CSV escapes them.
 */
function escapeCsvField(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';

  const text = String(value);
  if (!/[",\n\r\s]/.test(text)) return text;

  return `"${text.replace(/"/g, '""')}"`;
}

/** Rows and columns to one CSV string, headings included. */
export function toCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const lines = [
    columns.map((column) => escapeCsvField(column.header)).join(','),
    ...rows.map((row) => columns.map((column) => escapeCsvField(column.value(row))).join(',')),
  ];

  // CRLF: Excel treats a bare LF as one long line on Windows, which is where
  // most of these get opened.
  return lines.join('\r\n');
}

/**
 * Hands the file to the browser.
 *
 * The BOM is what makes Excel read the file as UTF-8; without it an accented
 * name arrives mangled, which is the commonest complaint about exported CSVs.
 */
export function downloadCsv(filename: string, csv: string) {
  // `\ufeff` as an escape, not a literal BOM — the raw character is invisible
  // in a diff and trips the repo's irregular-whitespace rule.
  downloadBlob(filename, new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8;' }));
}
