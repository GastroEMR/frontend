
/** One stocked drug, as the screens read it. `id` carries the API's `uuid`. */
export interface Medication {
  id: string;
  name: string;
  /** The number alone, as the API's decimal string. Null when unrecorded. */
  strength: string | null;
  /** Free text on the backend; `MEDICATION_UNIT_OPTIONS` is only a picklist. */
  unit: string;
  category: string;
  /** What is on the shelf now — whatever the count sheet last confirmed. */
  startCount: number;
  /** Who added the drug. Blank for rows seeded outside the API. */
  createdBy: string;
  isActive: boolean;
}

export type MedicationSortKey = 'name' | 'startCount';

/**
 * One line of a count sheet — or one row of a drug's history.
 *
 * `id` is null until the line has actually been filed: the sheet shows a row
 * for every live medication, and most of them are questions nobody has answered
 * yet.
 */
export interface CountSheetRow {
  id: string | null;
  filed: boolean;
  medicationId: string;
  medicationName: string;
  medicationStrength: string;
  unit: string;
  medicationCategory: string;
  medicationIsActive: boolean;
  /** The drug's current shelf figure, not this line's own start count. */
  countDate: string;
  startCount: number | null;
  added: number;
  given: number;
  givenBy: string;
  wasted: number;
  witness: string;
  endCount: number | null;
  expectedEnd: number;
  discrepancy: number | null;
  /** Two nurses against each end of the day. Blank until they sign. */
  startNurse1: string;
  startNurse2: string;
  startConfirmedAt: string | null;
  endNurse1: string;
  endNurse2: string;
  endConfirmedAt: string | null;
  /** Null while the line is a draft; set once it has been confirmed. */
  lockedAt: string | null;
  /** Who ran Confirm & Lock — a name, not a uuid. */
  lockedBy: string;
  note: string;
}

/**
 * The sheet's signatures, read off its first line.
 *
 * They are stored per line and identical across all of them, so one row answers
 * for the whole day — see `docs/inventory.md` on why they are not a table.
 */
export interface CountVerification {
  startNurse1: string;
  startNurse2: string;
  startConfirmedAt: string | null;
  endNurse1: string;
  endNurse2: string;
  endConfirmedAt: string | null;
  /** Who ran Confirm & Lock and when — blank/null while the sheet is open. */
  lockedBy: string;
  lockedAt: string | null;
}
