import type { AutoCompleteOption } from '../components/common';

/**
 * Payer vocabulary shared by every insurance form — the desk's Add Patient
 * and chart drawer, the patient portal's Add Insurance, and the Settings
 * payer master.
 */

/** Every payer type the master holds (Claim.MD's categories). Extend it here when a category is missing. */
export const PAYER_TYPES = [
  'Commercial', 'Medicare', 'Medicare Advantage', 'Medicaid',
  'Blue Cross Blue Shield', "Workers' Compensation", 'TRICARE (CHAMPUS)', 'Other',
];

/**
 * The Insurance Name picker's value for an insurer that is not in the payer
 * master: its Payer ID and Payer Name are typed instead, and stored on the
 * policy (`other_payer_id` / `other_payer_name`) with no payer row.
 */
export const OTHER_PAYER = 'other';

/** "Other", listed last under every search. */
export const OTHER_PAYER_OPTION: AutoCompleteOption = { key: OTHER_PAYER, value: 'Other' };

/** Every type — the fixed list plus any a saved policy carries — each once, sorted. */
export const allPayerTypes = (...seen: (string | null | undefined)[]): string[] =>
  [...new Set([...PAYER_TYPES, ...seen].filter((type): type is string => Boolean(type)))].sort();

/**
 * Insurers as autocomplete options: the practice's favorites first (in their
 * given order, starred), then the rest — each payer once.
 */
export function payerOptions(payers: { uuid: string; name: string; is_favorite?: boolean }[]): AutoCompleteOption[] {
  const unique = [...new Map(payers.map((payer) => [payer.uuid, payer])).values()];
  return [...unique.filter((p) => p.is_favorite), ...unique.filter((p) => !p.is_favorite)]
    .map((payer) => ({ key: payer.uuid, value: payer.name, favorite: payer.is_favorite }));
}

/** `payerOptions`, each reading "Name · Payer ID", so a card's or fax's ID can be checked in the list. */
export const payerOptionsWithId = (payers: { uuid: string; name: string; payer_id: string; is_favorite?: boolean }[]): AutoCompleteOption[] =>
  payerOptions(payers).map((option) => {
    const id = payers.find((payer) => payer.uuid === option.key)?.payer_id;
    return id ? { ...option, value: `${option.value} · ${id}` } : option;
  });
