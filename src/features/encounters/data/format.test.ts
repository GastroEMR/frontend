import { describe, expect, it } from 'vitest';
import { pdfFileName } from '../hooks/use-pdf-actions';
import { breakLongWords, formatSignedAt, noteTitle, signerLabel } from './format';
import { fieldPlaceholder } from './spec-values';

describe('shared wording', () => {
  it('words a signature time the same on screen and on paper', () => {
    expect(formatSignedAt('2026-09-24T09:14:00')).toBe('09-24-2026 09:14 AM');
    expect(formatSignedAt(null)).toBe('');
  });

  it('appends the credential once (KAN-1924)', () => {
    expect(signerLabel('Adam Smith', 'MD')).toBe('Adam Smith, MD');
    expect(signerLabel('Adam Smith, MD', 'MD')).toBe('Adam Smith, MD');
    expect(signerLabel('Adam Smith, MD', 'Physician')).toBe('Adam Smith, MD');
    expect(signerLabel('Adam Smith', '')).toBe('Adam Smith');
    expect(signerLabel('Adam Smith', null)).toBe('Adam Smith');
  });

  it('says Note once in the heading (KAN-1923)', () => {
    expect(noteTitle('GI Comprehensive Visit & Injection Note')).toBe('GI Comprehensive Visit & Injection Note');
    expect(noteTitle('SOAP')).toBe('SOAP Note');
    expect(noteTitle('Progress note')).toBe('Progress note');
  });

  it('names every encounter PDF by one rule', () => {
    expect(pdfFileName('Pre-op history and physical', '00042')).toBe('pre-op-history-and-physical-00042.pdf');
    expect(pdfFileName('Colonoscopy Report', 'MRN-7')).toBe('colonoscopy-report-mrn-7.pdf');
  });

  it('builds a placeholder that keeps BP and SpO₂ as written', () => {
    expect(fieldPlaceholder('Procedure Phase', true)).toBe('Select');
    expect(fieldPlaceholder('Systolic BP', false)).toBe('Enter systolic BP');
    expect(fieldPlaceholder('SpO₂ (%)', false)).toBe('Enter SpO₂ (%)');
  });
});

describe('breakLongWords (KAN-1975: a long unbroken value no longer pushes the printed table off the page)', () => {
  const ZW = '\u200B';
  it('chunks a run longer than the size and leaves ordinary words whole', () => {
    expect(breakLongWords('Informed by phone')).toBe('Informed by phone');
    expect(breakLongWords('abcdefghij', 4)).toBe(`abcd${ZW}efgh${ZW}ij`);
    expect(breakLongWords('ok testfhgvgvfgjgviygyiy x', 10)).toBe(`ok testfhgvgv${ZW}fgjgviygyi${ZW}y x`);
  });
  it('keeps a word of exactly the size, and line breaks in the text', () => {
    expect(breakLongWords('abcd\nefgh', 4)).toBe('abcd\nefgh');
  });
});
