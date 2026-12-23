import { Box } from '@mui/material';
import formImage from './ub04-form.png';
import FIELDS from './ub04-fields.json';
import { pageLines, UB04_LINES_PER_PAGE, ub04Values, type Ub04Boxes, type Ub04Line } from './paper-claim-data';
import { cms1500PageSx, cms1500ValueSx } from './paper-claim-styles';

/** Where each value sits, as fractions of the page (`left, top, width, height`), measured on `ub04-form.png`. */
type Rect = [number, number, number, number];
type Field = { rect: Rect; align?: 'right' | 'center' };
/** Boxes 42–48: one row per service line, `top + row × pitch`; each column is `[left, width]`. */
interface LineGrid { top: number; pitch: number; height: number; cols: Record<'rev' | 'desc' | 'hcpcs' | 'date' | 'units' | 'charge', [number, number]> }
const { lines: LINES, ...BOXES } = FIELDS as unknown as Record<string, Field> & { lines: LineGrid };

const PAGE_HEIGHT_PT = 792;
/** FL50–62 lines A/B/C sit one row (0.015 of the page) apart; line B (`50_B`…) is line A's box one row down. */
const PAYER_ROW = 0.015;
const fieldFor = (name: string): Field | undefined => {
  if (!name.endsWith('_B')) return BOXES[name];
  const a = BOXES[name.slice(0, -2)];
  return a && { ...a, rect: [a.rect[0], a.rect[1] + PAYER_ROW, a.rect[2], a.rect[3]] };
};

const place = ([left, top, width, height]: Rect, align?: Field['align']) => ({
  ...cms1500ValueSx,
  left: `${left * 100}%`,
  top: `${top * 100}%`,
  width: `${width * 100}%`,
  height: `${height * 100}%`,
  fontSize: `${Math.min(9, height * PAGE_HEIGHT_PT * 0.8)}pt`,
  justifyContent: align === 'right' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start',
});

const LINE_VALUES: [keyof LineGrid['cols'], keyof Ub04Line, Field['align']?][] = [
  ['rev', 'revenue_code'], ['desc', 'description'], ['hcpcs', 'hcpcs'],
  ['date', 'date', 'center'], ['units', 'units', 'right'], ['charge', 'charge', 'right'],
];

/**
 * The UB-04 (CMS-1450) as NUBC prints it: the red form behind, each value at
 * its form locator. The values come from the API (`ub04_boxes`); revenue lines
 * run 22 a sheet, with the total and payments on the last. One element per
 * sheet for `pagesToPdf`.
 */
export default function Ub04Sheet({ boxes }: { claimNumber?: string; boxes: Ub04Boxes }) {
  const pages = pageLines(boxes['42-47'] ?? [], UB04_LINES_PER_PAGE);

  return pages.map((lines, pageIndex) => (
    <Box key={pageIndex} data-paper-page sx={cms1500PageSx}>
      <Box component="img" src={formImage} alt="" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      {Object.entries(ub04Values(boxes, pageIndex + 1, pages.length)).map(([name, value]) => {
        const field = fieldFor(name);
        return field ? <Box key={name} sx={place(field.rect, field.align)}>{value}</Box> : null;
      })}
      {lines.map((line, row) => line && LINE_VALUES.map(([col, key, align]) => {
        const [left, width] = LINES.cols[col];
        return (
          <Box key={`${row}-${col}`} sx={place([left, LINES.top + row * LINES.pitch, width, LINES.height], align)}>
            {line[key]}
          </Box>
        );
      }))}
    </Box>
  ));
}
