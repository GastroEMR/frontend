import { z } from 'zod';
import { msg } from '../../../../lib/field-schemas';
import {
  FOOTER_HEIGHT_RANGE,
  HEADER_HEIGHT_RANGE,
  MAX_HEADER_LINES,
  PRINT_DESCRIPTION_MAX_LENGTH,
  PRINT_NAME_MAX_LENGTH,
} from '../../constants/practice-constants/print-constants';

export interface PrintConfigFormValues {
  name: string;
  description: string;
  headerText: string;
  isBold: boolean;
  isItalic: boolean;
  isUnderlined: boolean;
  textSize: string;
  layout: string;
  logoAlignment: string;
  textAlignment: string;
  logoUrl: string;
  practiceFields: string[];
  footerFields: string[];
  paperSize: string;
  orientation: string;
  margin: string;
  /** Kept as typed, in inches. Parsed with `parseInches` on the way out. */
  headerHeight: string;
  footerHeight: string;
  isDefault: boolean;
}

/** Non-empty lines, which is what actually prints. */
export const countHeaderLines = (text: string) =>
  text.split('\n').filter((line) => line.trim()).length;

/** `NaN` for anything that is not a measurement, which the schema then rejects. */
export const parseInches = (value: string) => {
  const trimmed = value.trim().replace(/(in|inch|inches|")$/i, '').trim();
  return trimmed === '' ? Number.NaN : Number(trimmed);
};

/** A height field, bounded. The message names the unit — the input does not. */
const heightField = (label: string, range: { min: number; max: number }) =>
  z
    .string()
    .trim()
    .refine((value) => {
      const inches = parseInches(value);
      return Number.isFinite(inches) && inches >= range.min && inches <= range.max;
    }, msg.between(label, `${range.min} in`, `${range.max} in`));

/**
 * Validation for one print configuration.
 *
 * The two rules that matter are about the *combination*: a name that repeats an
 * existing one makes the picker ambiguous, and a layout that promises text or a
 * logo it does not have prints a blank letterhead.
 */
export function buildPrintConfigSchema(existingNames: string[]) {
  const taken = new Set(existingNames.map((name) => name.trim().toLowerCase()));

  return z
    .object({
      name: z
        .string()
        .trim()
        .min(1, msg.required('Header Name'))
        .max(PRINT_NAME_MAX_LENGTH, msg.maxLength('Header Name', PRINT_NAME_MAX_LENGTH))
        .refine(
          (value) => !taken.has(value.toLowerCase()),
          msg.exists('Header Name'),
        ),
      description: z
        .string()
        .trim()
        .max(
          PRINT_DESCRIPTION_MAX_LENGTH,
          msg.maxLength('Description', PRINT_DESCRIPTION_MAX_LENGTH),
        ),
      headerText: z
        .string()
        .refine(
          (value) => countHeaderLines(value) <= MAX_HEADER_LINES,
          msg.max('Header Text', `${MAX_HEADER_LINES} lines`),
        ),
      isBold: z.boolean(),
      isItalic: z.boolean(),
      isUnderlined: z.boolean(),
      textSize: z.string(),
      layout: z.string().min(1, msg.select('Layout')),
      logoAlignment: z.string(),
      textAlignment: z.string(),
      logoUrl: z.string(),
      practiceFields: z.array(z.string()),
      footerFields: z.array(z.string()),
      paperSize: z.string().min(1, msg.select('Paper Size')),
      orientation: z.string().min(1, msg.select('Orientation')),
      margin: z.string().min(1, msg.select('Margins')),
      headerHeight: heightField('Header Height', HEADER_HEIGHT_RANGE),
      footerHeight: heightField('Footer Height', FOOTER_HEIGHT_RANGE),
      isDefault: z.boolean(),
    })
    .superRefine((values, ctx) => {
      /*
       * A layout that includes text with none entered prints an empty
       * letterhead — the failure nobody notices until a stack of statements
       * comes off the printer blank at the top.
       *
       * The ticked practice details count as text. Composing a header purely
       * out of them, with the box left empty, is a legitimate way to build one
       * and the only way to build one that stays current with the profile.
       */
      const hasHeaderContent =
        countHeaderLines(values.headerText) > 0 || values.practiceFields.length > 0;

      if (values.layout !== 'logo_only' && !hasHeaderContent) {
        ctx.addIssue({
          code: 'custom',
          path: ['headerText'],
          message: msg.required('Header Text'),
        });
      }

      if (values.layout !== 'text_only' && !values.logoUrl.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['logoUrl'],
          message: msg.required('Practice Logo'),
        });
      }
    });
}
