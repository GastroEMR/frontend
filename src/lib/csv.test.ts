import { describe, it, expect } from 'vitest';
import { toCsv } from './csv';

describe('toCsv', () => {
  const columns = [
    { header: 'Name', value: (row: { name: string; age: number }) => row.name },
    { header: 'Age', value: (row: { name: string; age: number }) => row.age },
  ];

  it('writes the headings even with no rows', () => {
    expect(toCsv([], columns)).toBe('Name,Age');
  });

  it('writes one CRLF-separated line per row', () => {
    const csv = toCsv([{ name: 'Ada', age: 36 }, { name: 'Grace', age: 45 }], columns);
    expect(csv).toBe('Name,Age\r\nAda,36\r\nGrace,45');
  });

  it('escapes values as it goes', () => {
    const csv = toCsv([{ name: 'McCoy, Arlene', age: 1 }], columns);
    expect(csv).toBe('Name,Age\r\n"McCoy, Arlene",1');
  });

  it('quotes spaces, doubles inner quotes, keeps newlines, blanks null', () => {
    const col = { header: 'V', value: (row: { v: string | null }) => row.v };
    expect(toCsv([{ v: 'Arlene McCoy' }], [col])).toBe('V\r\n"Arlene McCoy"');
    expect(toCsv([{ v: 'Robert "Bob" Ellis' }], [col])).toBe('V\r\n"Robert ""Bob"" Ellis"');
    expect(toCsv([{ v: 'line one\nline two' }], [col])).toBe('V\r\n"line one\nline two"');
    expect(toCsv([{ v: null }], [col])).toBe('V\r\n');
  });
});
