import { ApiError } from '../../../../api/client';
import { apiErrorCode, describeApiError } from '../../../../lib/api-error';
import { formatMoney } from '../../../../lib/formatters';
import type { EligibilityBenefit } from '../../../../sdk/schemas';

/** The 271 benefit kinds the tables show; everything else (active, limitation, contact…) is `other`. */
export type BenefitGroup = 'copay' | 'coinsurance' | 'deductible' | 'oop' | 'other';
export type BenefitNetwork = 'in' | 'out';
export type BenefitLevel = 'IND' | 'FAM';

export interface BenefitRow {
  key: string;
  service: string;
  network: string;
  level: string;
  period: string;
  value: string;
  /** The raw figure behind `value` — dollars, or the percent for coinsurance; null when none (or OOP "No limit"). */
  amount: string | null;
  notes: string;
}

const GROUP_OF: Record<string, BenefitGroup> = { B: 'copay', A: 'coinsurance', C: 'deductible', G: 'oop' };
const NETWORK_CODE: Record<BenefitNetwork, string> = { in: 'Y', out: 'N' };
const NETWORK_LABEL: Record<string, string> = { Y: 'In', N: 'Out', W: 'In & Out' };
const LEVEL_LABEL: Record<string, string> = { IND: 'Individual', FAM: 'Family' };
const PERIOD_LABEL: Record<string, string> = { '23': 'Calendar year', '24': 'Year to date', '27': 'Per visit', '29': 'Remaining' };

/** Claim.MD's "no limit" out-of-pocket amount (the server reads it as no cap too). */
const NO_OOP_CAP = 99999;

function valueOf(benefit: EligibilityBenefit, group: BenefitGroup): string {
  const raw = group === 'coinsurance' ? benefit.percent : benefit.amount;
  if (raw === null) return '—';
  const value = Number(raw);
  if (group === 'coinsurance') return `${value}%`;
  if (group === 'oop' && value >= NO_OOP_CAP) return 'No limit';
  return formatMoney(value, { symbol: true });
}

function amountOf(benefit: EligibilityBenefit, group: BenefitGroup): string | null {
  const raw = group === 'coinsurance' ? benefit.percent : benefit.amount;
  if (raw === null || (group === 'oop' && Number(raw) >= NO_OOP_CAP)) return null;
  return String(Number(raw));
}

/**
 * A 271's benefits as the four tables read them: grouped by kind, narrowed to
 * one network side and/or level when asked. A row for both networks (`W`) or
 * none counts for either side, a row with no level for either level — the
 * server's own reading. Sorted by service, then period (total → met → left).
 */
export function groupBenefits(
  benefits: readonly EligibilityBenefit[],
  filter: { network?: BenefitNetwork; level?: BenefitLevel } = {},
): Record<BenefitGroup, BenefitRow[]> {
  const groups: Record<BenefitGroup, BenefitRow[]> = { copay: [], coinsurance: [], deductible: [], oop: [], other: [] };
  const sorted = [...benefits].sort(
    (a, b) => a.service_label.localeCompare(b.service_label) || a.period.localeCompare(b.period),
  );
  sorted.forEach((benefit, index) => {
    if (filter.network && ![NETWORK_CODE[filter.network], 'W', ''].includes(benefit.network)) return;
    if (filter.level && ![filter.level, ''].includes(benefit.level)) return;
    const group = GROUP_OF[benefit.kind] ?? 'other';
    groups[group].push({
      key: String(index),
      service: benefit.service_label ? `${benefit.service_label} (${benefit.service_code})` : benefit.service_code,
      network: NETWORK_LABEL[benefit.network] ?? '',
      level: LEVEL_LABEL[benefit.level] ?? '',
      period: PERIOD_LABEL[benefit.period] ?? benefit.period,
      value: valueOf(benefit, group),
      amount: amountOf(benefit, group),
      notes: benefit.notes,
    });
  });
  return groups;
}

/** What a failed check says to the desk — the payer timeout in plain words, otherwise the API's sentence (`NO_PAYER` included). */
export function eligibilityErrorMessage(error: unknown): string {
  const code = apiErrorCode(error);
  if (code === 'PAYER_TIMEOUT' || (error instanceof ApiError && error.status === 504)) {
    return 'The payer did not answer in time. Try again.';
  }
  return describeApiError(error, 'Eligibility could not be checked. Try again.');
}

/** `PRIMARY` / `SELF` as the report reads them: `Primary` / `Self`; blank stays blank. */
export const codeLabel = (code: string | null | undefined) =>
  code ? code.charAt(0).toUpperCase() + code.slice(1).toLowerCase() : '';

/** A summary figure (decimal string from the API) as money, `N/A` when the payer did not say. */
export const moneyOrNA = (value: string | null | undefined) =>
  value === null || value === undefined || value === '' ? 'N/A' : formatMoney(Number(value), { symbol: true });
