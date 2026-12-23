import { PAPER_INCHES } from '../../../../lib/print-to-pdf';
import type {
  FooterFieldKey,
  PaperMargin,
  PaperOrientation,
  PaperSize,
  PracticeFieldKey,
  PrintAlignment,
  PrintConfiguration,
  PrintLayout,
} from '../../types';

export { PAPER_INCHES };

/** Rows the list opens on. Matches the design's paginator. */
export const PRINT_ROWS_PER_PAGE = 10;

/**
 * A header longer than this stops being a letterhead and becomes a page.
 *
 * Six lines is about what fits above the fold on Letter with normal margins
 * before the document itself gets pushed down the page.
 */
export const MAX_HEADER_LINES = 6;

export const PRINT_NAME_MAX_LENGTH = 80;
export const PRINT_DESCRIPTION_MAX_LENGTH = 160;

/** What the letterhead is built from. */
export const PRINT_LAYOUT_OPTIONS: { value: PrintLayout; label: string }[] = [
  { value: 'logo_text', label: 'Logo + Text' },
  { value: 'logo_only', label: 'Logo Only' },
  { value: 'text_only', label: 'Text Only' },
];

export const PRINT_LAYOUT_LABELS: Record<PrintLayout, string> = {
  logo_text: 'Logo + Text',
  logo_only: 'Logo Only',
  text_only: 'Text Only',
};

export const ALIGNMENT_OPTIONS: { value: PrintAlignment; label: string }[] = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' },
];

export const ALIGNMENT_LABELS: Record<PrintAlignment, string> = {
  left: 'Left-aligned',
  center: 'Center-aligned',
  right: 'Right-aligned',
};

/**
 * How the letterhead's logo and text blocks sit relative to each other.
 *
 * Same side (or only one of them showing): stacked, logo above text. Different
 * sides — a centred logo with right-aligned text, say — share one row: three
 * equal columns (left | centre | right), each block in its own. The column
 * numbers are `gridColumn` values; the stacked layout ignores them.
 */
export const ALIGNMENT_COLUMN: Record<PrintAlignment, number> = { left: 1, center: 2, right: 3 };

const ALIGN_ITEMS: Record<PrintAlignment, string> = {
  left: 'flex-start',
  center: 'center',
  right: 'flex-end',
};

export const letterheadRowSx = (config: PrintConfiguration) =>
  config.layout === 'logo_text' && config.logoAlignment !== config.textAlignment
    ? ({ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', alignItems: 'center' } as const)
    : ({ display: 'flex', flexDirection: 'column', alignItems: ALIGN_ITEMS[config.textAlignment] } as const);

/**
 * Paper, with its real dimensions.
 *
 * The size is spelled out because a practice that also prints for a European
 * referral needs to tell Letter and A4 apart at a glance — they differ by a few
 * millimetres and look identical in a list of bare names.
 */
export const PAPER_SIZE_LABELS: Record<PaperSize, string> = {
  letter: 'Letter (8.5 × 11 in)',
  a4: 'A4 (210 × 297 mm)',
  legal: 'Legal (8.5 × 14 in)',
};

/** Aspect ratio, for drawing the preview sheet at the right shape. */
export const PAPER_RATIOS: Record<PaperSize, number> = {
  letter: PAPER_INCHES.letter.width / PAPER_INCHES.letter.height,
  a4: PAPER_INCHES.a4.width / PAPER_INCHES.a4.height,
  legal: PAPER_INCHES.legal.width / PAPER_INCHES.legal.height,
};

export const PAPER_SIZE_OPTIONS = (Object.keys(PAPER_SIZE_LABELS) as PaperSize[]).map((value) => ({
  value,
  label: PAPER_SIZE_LABELS[value],
}));

export const ORIENTATION_LABELS: Record<PaperOrientation, string> = {
  portrait: 'Portrait',
  landscape: 'Landscape',
};

export const ORIENTATION_OPTIONS = (
  Object.keys(ORIENTATION_LABELS) as PaperOrientation[]
).map((value) => ({ value, label: ORIENTATION_LABELS[value] }));

/** Named presets with the measurement alongside — nobody recalls "0.75 in". */
export const MARGIN_LABELS: Record<PaperMargin, string> = {
  narrow: 'Narrow (0.5 in)',
  normal: 'Normal (0.75 in)',
  wide: 'Wide (1 in)',
};

export const MARGIN_OPTIONS = (Object.keys(MARGIN_LABELS) as PaperMargin[]).map((value) => ({
  value,
  label: MARGIN_LABELS[value],
}));

/** Margin as a fraction of the sheet width, for the preview. */
export const MARGIN_FRACTIONS: Record<PaperMargin, number> = {
  narrow: 0.5 / 8.5,
  normal: 0.75 / 8.5,
  wide: 1 / 8.5,
};

/* ------------------------ Practice information ---------------------------- */

/**
 * The practice details a letterhead can carry, in the order they print.
 *
 * Order is fixed rather than following the order they were ticked: a header
 * where the fax sits above the address reads as a mistake, and nobody ticking
 * boxes is thinking about sequence.
 */
export const PRACTICE_FIELD_OPTIONS: { value: PracticeFieldKey; label: string }[] = [
  { value: 'practiceName', label: 'Practice Name' },
  { value: 'address', label: 'Address' },
  { value: 'phone', label: 'Phone' },
  { value: 'fax', label: 'Fax' },
  { value: 'email', label: 'Email' },
  { value: 'website', label: 'Website' },
  { value: 'npi', label: 'NPI' },
  { value: 'taxId', label: 'Tax ID' },
  { value: 'licenseNumber', label: 'License Number' },
  { value: 'providerName', label: 'Provider Name' },
  { value: 'cliaNumber', label: 'CLIA Number' },
  { value: 'ccn', label: 'CCN' },
  { value: 'placeOfService', label: 'Place of Service' },
  { value: 'billingAddress', label: 'Billing Address' },
  { value: 'contactPerson', label: 'Contact Person' },
  { value: 'specialty', label: 'Specialty' },
];

/**
 * What each toggle actually puts on the paper.
 *
 * Standing in for the practice profile until the endpoint exists. Labelled
 * where the number would otherwise be an unexplained string of digits — "NPI:
 * 2365987458" is readable on a claim; "2365987458" alone is not.
 */
export const PRACTICE_FIELD_SAMPLES: Record<PracticeFieldKey, string> = {
  practiceName: 'GastroEMR Gastroenterology Clinic',
  address: 'Address: 8642 Yule Street, Arvada, CO 80007',
  phone: 'Phone: 303-555-0110',
  fax: 'Fax: 303-555-0111',
  email: 'Email: reception@dakotagastro.example',
  website: 'www.dakotagastro.example',
  npi: 'Group NPI: 2365987458',
  taxId: 'Tax ID: 84-3920184',
  licenseNumber: 'State Licence: ND-4471',
  providerName: 'Dr. Amara Mensah, MD FACG',
  cliaNumber: 'CLIA: 34D2109887',
  ccn: 'CCN: 34-C0012',
  placeOfService: 'Place of Service: Office (11)',
  billingAddress: 'Billing: 2678 East 875th Road, Oglesby, ND 61348',
  contactPerson: 'Contact: Priya Nair',
  specialty: 'Gastroenterology',
};

/* ------------------------------- Footer ----------------------------------- */

export const FOOTER_FIELD_OPTIONS: { value: FooterFieldKey; label: string }[] = [
  { value: 'practiceDisclaimer', label: 'Practice disclaimer' },
  { value: 'hipaaStatement', label: 'HIPAA statement' },
  { value: 'website', label: 'Website' },
  { value: 'confidentialFooter', label: 'Confidential footer' },
  { value: 'electronicSignatureLine', label: 'Electronic signature line' },
  { value: 'pageNumber', label: 'Page number' },
  { value: 'appointmentLine', label: 'Appointment line' },
  { value: 'billingEnquiries', label: 'Billing enquiries' },
  { value: 'patientPortal', label: 'Patient portal' },
  { value: 'interpreterNotice', label: 'Interpreter notice' },
  { value: 'nonDiscriminationNotice', label: 'Non-discrimination notice' },
];

export const FOOTER_FIELD_SAMPLES: Record<FooterFieldKey, string> = {
  practiceDisclaimer: 'This document is intended for the named patient only.',
  hipaaStatement: 'Protected health information — disclosed under 45 CFR §164.',
  website: 'www.dakotagastro.example',
  confidentialFooter: 'CONFIDENTIAL',
  electronicSignatureLine: 'Electronically signed by Dr. Amara Mensah, MD FACG',
  pageNumber: 'Page 1 of 1',
  appointmentLine: 'Appointments: 303-555-0110',
  billingEnquiries: 'Billing enquiries: 303-555-0112',
  patientPortal: 'Patient portal: portal.dakotagastro.example',
  interpreterNotice: 'Interpreter services are available at no cost to you.',
  nonDiscriminationNotice: 'This practice complies with applicable civil rights laws.',
};

/**
 * The PDF footer a configuration asks for — its picked lines (in option order)
 * and whether to number pages — or `undefined` when it asks for none. Shared by
 * every printed sheet that goes through `elementToPdf`.
 */
export function footerOf(config: PrintConfiguration | null | undefined) {
  if (!config) return undefined;
  const lines = FOOTER_FIELD_OPTIONS
    .filter((o) => config.footerFields.includes(o.value) && o.value !== 'pageNumber')
    .map((o) => FOOTER_FIELD_SAMPLES[o.value]);
  const showPageNumber = config.footerFields.includes('pageNumber');
  return lines.length || showPageNumber ? { lines, showPageNumber } : undefined;
}

/* ---------------------------- Band heights -------------------------------- */

/**
 * How much of the page the header and footer may reserve.
 *
 * The ceilings are the point: a 4-inch header on Letter leaves less than half
 * the sheet for the document, and the floors stop a band too short to hold the
 * lines that were ticked for it.
 */
export const HEADER_HEIGHT_RANGE = { min: 0.5, max: 3 };
export const FOOTER_HEIGHT_RANGE = { min: 0.3, max: 2 };

/**
 * Pixels per inch in the drawer's preview.
 *
 * That preview is a fragment, not a sheet, so an inch has no scale of its own —
 * this is the rate that makes a 1.4 in header look like 1.4 in of a page beside
 * it. The dialog's sheet ignores it and works in percentages of real paper.
 */
export const PREVIEW_PX_PER_INCH = 54;

export const TEXT_SIZE_OPTIONS = [
  { value: 'small', label: 'Small' },
  { value: 'normal', label: 'Normal' },
  { value: 'large', label: 'Large' },
];

/** Rendered point size per preset, in the preview. */
export const TEXT_SIZE_PX: Record<string, number> = { small: 12, normal: 14, large: 16 };

const MARGIN_INCHES: Record<PrintConfiguration['margin'], number> = { narrow: 0.5, normal: 0.75, wide: 1 };

/** The margin, in inches, the practice's default print template sets. */
export const marginInchesOf = (config: PrintConfiguration | null) =>
  config ? MARGIN_INCHES[config.margin] : 0.5;

/** The list's layout filter, and its sort. */
export const PRINT_FILTER_OPTIONS = [
  { value: 'all', label: 'All' },
  ...PRINT_LAYOUT_OPTIONS.map((option) => ({ value: option.value, label: option.label })),
  { value: 'default', label: 'Default only' },
];

export const PRINT_SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'name', label: 'Name A–Z' },
];
