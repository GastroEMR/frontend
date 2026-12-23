import { formatPhoneNumber } from '../../../../../lib/formatters';
import type { ClaimKindEnum, FormEnum } from '../../../../../sdk/schemas';

/** Service lines a printed CMS-1500 holds (box 24, rows 1–6). */
export const CMS1500_LINES_PER_PAGE = 6;
/** Service lines a printed UB-04 holds (boxes 42–47, rows 1–22). */
export const UB04_LINES_PER_PAGE = 22;

/**
 * A claim's service lines cut into printed pages, each padded with blanks to
 * the form's row count — a claim with more lines than one form holds prints
 * on several, and an empty row still draws its boxes.
 */
export function pageLines<T>(lines: readonly T[], perPage = CMS1500_LINES_PER_PAGE): (T | null)[][] {
  const pages: (T | null)[][] = [];
  for (let start = 0; start === 0 || start < lines.length; start += perPage) {
    const page: (T | null)[] = lines.slice(start, start + perPage);
    while (page.length < perPage) page.push(null);
    pages.push(page);
  }
  return pages;
}

/** Courier's glyphs are 0.6 em wide; the 0.95 leaves room for the field's 1px padding. */
const COURIER_EM = 0.6 / 0.95;
/** Below this a typed value stops being legible on the printed form, so it wraps instead. */
export const MIN_FIELD_PT = 6;

/**
 * The font size (pt) that fits `text` on one line of a field `widthPt` wide, capped
 * at `maxPt`. NUCC asks for a smaller font rather than a cut-off value; past
 * `MIN_FIELD_PT` the value wraps onto a second line (`wrap`).
 */
export function fitFieldFont(text: string, widthPt: number, maxPt: number): { pt: number; wrap: boolean } {
  const fit = widthPt / (COURIER_EM * Math.max(text.length, 1));
  return fit >= MIN_FIELD_PT ? { pt: Math.min(maxPt, fit), wrap: false } : { pt: Math.min(maxPt, MIN_FIELD_PT), wrap: true };
}

/** The form a claim prints on: the ASC's facility claim on a UB-04, everything else on a CMS-1500. */
export const paperFormFor = (kind: ClaimKindEnum): FormEnum => (kind === 'facility' ? 'ub04' : 'cms1500');

export const PAPER_FORM_LABEL: Record<FormEnum, string> = { cms1500: 'CMS 1500', ub04: 'UB 04' };

/* The `boxes` of `GET claims/<uuid>/paper-form/` (backend `billing/paper_forms.py`), already formatted for paper. */

export interface PaperAddress {
  street: string;
  city: string;
  state: string;
  zip: string;
}

/** The CMS-1500 from the API: one map per sheet of NUCC fillable-form field name → value (`billing/paper_forms.py`). */
export interface Cms1500Form {
  pages: Record<string, string>[];
}

export interface Ub04Line {
  revenue_code: string;
  description: string;
  hcpcs: string;
  date: string;
  units: string;
  charge: string;
}

/** An attending / operating / other provider box; `{}` when there is none. */
export interface Ub04Provider {
  name?: string;
  last?: string;
  first?: string;
  npi?: string;
  /** FL78/79 provider type qualifier, e.g. DN for the referring provider. */
  qualifier?: string;
}

/** The UB-04 from the API, form locator by form locator (`billing/paper_forms.py`). */
export interface Ub04Boxes {
  '1': PaperAddress & { name: string; phone: string };
  '3a': string;
  '3b': string;
  '4': string;
  '5': string;
  '6': { from: string; through: string };
  '8': string;
  '9': PaperAddress;
  '10': string;
  '11': string;
  '12': string;
  '14': string;
  '15': string;
  '17': string;
  '42-47': Ub04Line[];
  /** FL29: the state of the auto accident. */
  '29'?: string;
  /** FL31–34: an occurrence code and its date per accident box ticked on the claim (auto 01, employment 04, other 05). */
  '31-34'?: { code: string; date: string }[];
  '47_total': string;
  creation_date?: string;
  '50': string;
  '51': string;
  '52'?: string;
  '53': string;
  '54'?: string;
  '55': string;
  '56': string;
  '58': string;
  '59': string;
  '60': string;
  '61': string;
  '62': string;
  /** FL50–62 line B: the patient's other insurance (KAN-2582), `{}` when there is none. */
  B?: Partial<Record<'50' | '51' | '52' | '53' | '55' | '58' | '59' | '60' | '61' | '62', string>>;
  '63': string;
  '64'?: string;
  '66': string;
  '67': string;
  '67A': string[];
  '76': Ub04Provider;
  '77'?: Ub04Provider;
  '78'?: Ub04Provider;
  '81'?: { qualifier?: string; taxonomy?: string };
}

/**
 * One UB-04 sheet's values by field name (`ub04-fields.json`), service lines aside.
 * Payments and the total belong to the last sheet only; the others say the claim goes on.
 */
export function ub04Values(boxes: Ub04Boxes, page: number, pages: number): Record<string, string> {
  const last = page === pages;
  const billing = boxes['1'];
  const providers = (['76', '77', '78'] as const).flatMap((box) => {
    const p = boxes[box] ?? {};
    return [[`${box}_npi`, p.npi], [`${box}_last`, p.last], [`${box}_first`, p.first]];
  });
  const diagnoses = (boxes['67A'] ?? []).map((code, i) => [`67${'ABCDEFGHIJKLMNOPQ'[i]}`, code]);
  // FL31a–34a, then 31b–34b: four occurrences to a row.
  const occurrences = (boxes['31-34'] ?? []).slice(0, 8).flatMap((occurrence, i) => {
    const at = `${31 + (i % 4)}${i < 4 ? 'a' : 'b'}`;
    return [[`${at}_code`, occurrence.code], [`${at}_date`, occurrence.date]];
  });
  return Object.fromEntries(([
    ['1_1', billing?.name], ['1_2', billing?.street],
    ['1_3', [billing?.city, [billing?.state, billing?.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ')],
    ['1_4', billing?.phone && formatPhoneNumber(billing.phone)],
    ['3a', boxes['3a']], ['3b', boxes['3b']], ['4', boxes['4']], ['5', boxes['5']],
    ['6_from', boxes['6']?.from], ['6_through', boxes['6']?.through],
    ['8b', boxes['8']], ['9a', boxes['9']?.street], ['9b', boxes['9']?.city], ['9c', boxes['9']?.state], ['9d', boxes['9']?.zip],
    ['10', boxes['10']], ['11', boxes['11']], ['12', boxes['12']], ['14', boxes['14']], ['15', boxes['15']], ['17', boxes['17']], ['29', boxes['29']],
    ...occurrences,
    ['page', String(page)], ['of', String(pages)], ['creation_date', boxes.creation_date],
    ['total', last ? boxes['47_total'] : ''],
    ['50', boxes['50']], ['51', boxes['51']], ['52', boxes['52']], ['53', boxes['53']],
    ['54', last ? boxes['54'] : ''], ['55', last ? boxes['55'] : ''], ['56', boxes['56']],
    ['58', boxes['58']], ['59', boxes['59']], ['60', boxes['60']], ['61', boxes['61']], ['62', boxes['62']],
    ...Object.entries(boxes.B ?? {}).map(([box, value]) => [`${box}_B`, box === '55' && !last ? '' : value]),
    ['63', boxes['63']], ['64', boxes['64']], ['66', boxes['66']], ['67', boxes['67']],
    ...diagnoses, ...providers, ['78_qual', boxes['78']?.qualifier],
    ['81a_qual', boxes['81']?.qualifier], ['81a_code', boxes['81']?.taxonomy],
  ] as [string, string | undefined][]).filter((entry): entry is [string, string] => Boolean(entry[1])));
}

/** "919 Fairbanks Ave, Fargo ND 58103" — blank parts dropped. */
export const addressLine = (address: Partial<PaperAddress> | undefined) =>
  [address?.street, [address?.city, [address?.state, address?.zip].filter(Boolean).join(' ')].filter(Boolean).join(' ')]
    .filter(Boolean)
    .join(', ');
