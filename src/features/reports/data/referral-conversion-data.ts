/**
 * Referral conversion by referring provider, as a design: referrals received, how many were scheduled, and the rate.
 * Sample rows of its own, on the dummy data only. The real report reads the referral list.
 */
export interface ConversionRow { provider: string; practice: string; received: number; scheduled: number }

export const CONVERSION_PERIODS = ['Previous week', 'Previous month'] as const;
export type ConversionPeriod = (typeof CONVERSION_PERIODS)[number];

export const SAMPLE_CONVERSION: Record<ConversionPeriod, ConversionRow[]> = {
  'Previous week': [
    { provider: 'Helen Park, MD', practice: 'Valley Internal Medicine', received: 9, scheduled: 7 },
    { provider: 'Samuel Ortega, DO', practice: 'Riverside Family Practice', received: 6, scheduled: 3 },
    { provider: 'Anita Desai, MD', practice: 'Dublin Primary Care', received: 4, scheduled: 4 },
    { provider: 'Robert Klein, MD', practice: 'Westerville Medical Group', received: 3, scheduled: 1 },
    { provider: 'Grace Whitfield, NP', practice: 'Northside Family Health', received: 2, scheduled: 0 },
    { provider: 'Thomas Brandt, MD', practice: 'Grove City Internal Medicine', received: 0, scheduled: 0 },
  ],
  'Previous month': [
    { provider: 'Helen Park, MD', practice: 'Valley Internal Medicine', received: 38, scheduled: 31 },
    { provider: 'Samuel Ortega, DO', practice: 'Riverside Family Practice', received: 24, scheduled: 15 },
    { provider: 'Anita Desai, MD', practice: 'Dublin Primary Care', received: 19, scheduled: 17 },
    { provider: 'Robert Klein, MD', practice: 'Westerville Medical Group', received: 12, scheduled: 6 },
    { provider: 'Grace Whitfield, NP', practice: 'Northside Family Health', received: 7, scheduled: 2 },
    { provider: 'Thomas Brandt, MD', practice: 'Grove City Internal Medicine', received: 3, scheduled: 3 },
  ],
};

/** Scheduled out of received, as a whole percent. No referrals received has no rate. */
export const conversionOf = ({ received, scheduled }: Pick<ConversionRow, 'received' | 'scheduled'>) =>
  (received ? `${Math.round((scheduled / received) * 100)}%` : '-');

export const conversionTotal = (rows: ConversionRow[]) => rows.reduce(
  (sum, row) => ({ received: sum.received + row.received, scheduled: sum.scheduled + row.scheduled }), { received: 0, scheduled: 0 },
);
