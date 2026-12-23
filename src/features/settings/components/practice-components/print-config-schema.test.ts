import { describe, expect, it } from 'vitest';
import { buildPrintConfigSchema, countHeaderLines, parseInches } from './print-config-schema';
import type { PrintConfigFormValues } from './print-config-schema';

describe('parseInches', () => {
  it('reads a plain number', () => {
    expect(parseInches('1.4')).toBe(1.4);
    expect(parseInches(' 0.6 ')).toBe(0.6);
  });

  it('tolerates the unit being typed back in', () => {
    // The field shows "in" as an adornment, so people type it anyway.
    expect(parseInches('1.4 in')).toBe(1.4);
    expect(parseInches('1.4in')).toBe(1.4);
    expect(parseInches('2 inches')).toBe(2);
    expect(parseInches('1"')).toBe(1);
  });

  it('rejects anything that is not a measurement', () => {
    expect(parseInches('')).toBeNaN();
    expect(parseInches('   ')).toBeNaN();
    expect(parseInches('tall')).toBeNaN();
    expect(parseInches('in')).toBeNaN();
  });
});

describe('countHeaderLines', () => {
  it('counts only lines that print', () => {
    expect(countHeaderLines('')).toBe(0);
    expect(countHeaderLines('\n\n  \n')).toBe(0);
    expect(countHeaderLines('Clinic\n\nAddress')).toBe(2);
  });
});

const baseValues: PrintConfigFormValues = {
  name: 'Statement Header',
  description: '',
  headerText: 'Dakota Gastroenterology Clinic',
  isBold: false,
  isItalic: false,
  isUnderlined: false,
  textSize: 'normal',
  layout: 'text_only',
  logoAlignment: 'left',
  textAlignment: 'left',
  logoUrl: '',
  practiceFields: [],
  footerFields: [],
  paperSize: 'letter',
  orientation: 'portrait',
  margin: 'normal',
  headerHeight: '1.4',
  footerHeight: '0.6',
  isDefault: false,
};

/** The paths that failed, so a test names the field rather than the message. */
const failedPaths = (values: PrintConfigFormValues, existingNames: string[] = []) => {
  const result = buildPrintConfigSchema(existingNames).safeParse(values);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
};

describe('buildPrintConfigSchema', () => {
  it('accepts a complete configuration', () => {
    expect(failedPaths(baseValues)).toEqual([]);
  });

  it('refuses a name another configuration already holds', () => {
    expect(failedPaths(baseValues, ['statement header'])).toContain('name');
  });

  it('refuses a text layout with nothing to print', () => {
    expect(failedPaths({ ...baseValues, headerText: '' })).toContain('headerText');
  });

  it('accepts a header built only from ticked practice details', () => {
    // The header text box being empty is fine when the letterhead is composed
    // from the profile instead — that is the version that stays current.
    expect(
      failedPaths({ ...baseValues, headerText: '', practiceFields: ['practiceName', 'address'] }),
    ).toEqual([]);
  });

  it('requires a logo only when the layout prints one', () => {
    expect(failedPaths({ ...baseValues, layout: 'logo_text', logoUrl: '' })).toContain('logoUrl');
    expect(failedPaths({ ...baseValues, layout: 'logo_only', logoUrl: '' })).toContain('logoUrl');
    expect(failedPaths({ ...baseValues, layout: 'text_only', logoUrl: '' })).toEqual([]);
  });

  it('bounds the band heights', () => {
    expect(failedPaths({ ...baseValues, headerHeight: '9' })).toContain('headerHeight');
    expect(failedPaths({ ...baseValues, headerHeight: '0.1' })).toContain('headerHeight');
    expect(failedPaths({ ...baseValues, footerHeight: 'a bit' })).toContain('footerHeight');
  });
});
