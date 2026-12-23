import { Box } from '@mui/material';
import formImage from './cms1500-form.png';
import FIELDS from './cms1500-fields.json';
import { fitFieldFont } from './paper-claim-data';
import { cms1500PageSx, cms1500ValueSx } from './paper-claim-styles';

/** Where each fillable field of the NUCC form sits, as fractions of the page (`left, top, width, height`). */
type Rect = [number, number, number, number];
type Field = { rect: Rect; align?: 'right' | 'center' } | { options: Record<string, Rect> };
const FORM_FIELDS = FIELDS as unknown as Record<string, Field>;

/** The form's points are 1/72 in on an 8.5 × 11 in sheet. */
const PAGE_PT = { width: 612, height: 792 };

const place = ([left, top, width, height]: Rect, text = '') => {
  // Fit the box's height, never larger than the 10 pt the form is designed for — and
  // shrink a long value (an address in Box 5, 7, 32, 33) to fit the width, never clip it.
  const { pt, wrap } = fitFieldFont(text, width * PAGE_PT.width, Math.min(10, height * PAGE_PT.height * 0.82));
  return {
    left: `${left * 100}%`,
    top: `${top * 100}%`,
    width: `${width * 100}%`,
    height: `${height * 100}%`,
    fontSize: `${pt}pt`,
    ...(wrap && { whiteSpace: 'normal', wordBreak: 'break-word' }),
  } as const;
};

/**
 * The CMS-1500 (02/12) exactly as NUCC prints it: the official red form behind,
 * each value at its own fillable field's position. The values come ready from the
 * API (`cms1500_fields`) — NUCC formats, upper case, six lines a sheet, total on
 * the last — so this only places them. One element per sheet for `pagesToPdf`.
 */
export default function Cms1500Sheet({ pages }: { pages: readonly Record<string, string>[] }) {
  return pages.map((values, index) => (
    <Box key={index} data-paper-page sx={cms1500PageSx}>
      <Box component="img" src={formImage} alt="" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      {Object.entries(values).map(([name, value]) => {
        const field = FORM_FIELDS[name];
        if (!field || !value) return null;
        if ('options' in field) {
          const rect = field.options[value];
          return rect ? <Box key={name} sx={{ ...cms1500ValueSx, ...place(rect), justifyContent: 'center', fontWeight: 700 }}>X</Box> : null;
        }
        const justify = field.align === 'right' ? 'flex-end' : field.align === 'center' ? 'center' : 'flex-start';
        return <Box key={name} sx={{ ...cms1500ValueSx, ...place(field.rect, value), justifyContent: justify }}>{value}</Box>;
      })}
    </Box>
  ));
}
