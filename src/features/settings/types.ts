import type {
  AuditCategoryEnum,
  AuditLog,
  AuditOutcomeEnum,
  OptionGroup,
  PermissionDefinition,
  TemplateFieldValueTypeEnum,
} from '../../sdk/schemas';
import type { SvgIconComponent } from '@mui/icons-material';
import type { APPOINTMENT_TAB_IDS } from './constants/appointment-constants/appointment-constants';
import type { PRACTICE_TAB_IDS } from './constants/practice-constants/practice-constants';
import type { PROVIDER_TAB_IDS } from './constants/provider-constants/provider-constants';
import type { MASTER_TAB_IDS, RECORD_STATUSES } from './constants/master-constants/master-constants';

/**
 * One navigable row inside a settings card (e.g. "Availability" ->
 * `/settings/appointment/availability`).
 */
export interface SettingsCardItem {
  /** Row label rendered on the left. Keep it short — rows are single-line. */
  label: string;
  /** Router path the row navigates to when clicked. */
  to: string;
}

/**
 * A settings group: one icon + title header and the rows beneath it.
 *
 * This is the shape the settings landing grid maps over, so adding a group to
 * the page means appending an entry to `data/settings-cards.ts` — never
 * touching the page or the card component.
 */
export interface SettingsCard {
  /** Stable key for the grid; also used as the URL segment for the group. */
  id: string;
  /** Header text, e.g. "Appointment". */
  title: string;
  /**
   * MUI icon component (not an element) shown in the tinted tile beside the
   * title. Passing the component lets the card own sizing and colour.
   */
  icon: SvgIconComponent;
  /** Rows rendered under the header divider. */
  items: SettingsCardItem[];
}

/**
 * Master tab ids, derived from the constant rather than restated — adding a tab
 * to `MASTER_TAB_IDS` widens this type automatically, so the two can't drift.
 */
export type MasterTabId = (typeof MASTER_TAB_IDS)[number];

export interface MasterTab {
  id: MasterTabId;
  label: string;
}

/** Lifecycle state shared by every master record. */
export type RecordStatus = (typeof RECORD_STATUSES)[number];

export type SortDirection = 'asc' | 'desc';

export interface SortState<K extends string> {
  key: K;
  direction: SortDirection;
}

/** One row of the Payer master list. */
export interface Payer extends PostalAddress {
  id: string;
  name: string;
  /** The payer's own identifier, e.g. BCBSND or 87726. Not our primary key. */
  payerId: string;
  type: string;
  status: RecordStatus;
  /** Practice-wide, not per user — see `master-favorite.tsx`. */
  isFavorite: boolean;
}

/** Columns the payer list can be ordered by. */
export type PayerSortKey = 'name' | 'payerId' | 'type' | 'status';

/** One repair logged against an instrument. */
export interface InstrumentRepair {
  id: string;
  /** When the repair itself is dated. ISO string; required. */
  repairDate: string;
  /** When the instrument left the practice. ISO string. */
  sentDate?: string;
  /** When it came back. Absent means it is still away. */
  returnedDate?: string;
  details: string;
}

/** One row of the Instrument master list. */
export interface Instrument {
  id: string;
  name: string;
  /** ISO string. Optional — older kit predates the records. */
  dateInService?: string;
  serialNumber: string;
  manufacturer?: string;
  model?: string;
  status: RecordStatus;
  /** Practice-wide, not per user — see `master-favorite.tsx`. */
  isFavorite: boolean;
  /** Newest first. Drives both the repair count and the out-for-repair flag. */
  repairs: InstrumentRepair[];
}

/** Columns the instrument list can be ordered by. */
export type InstrumentSortKey =
  | 'name'
  | 'dateInService'
  | 'serialNumber'
  | 'manufacturer'
  | 'repairs'
  | 'status';

/** An instrument is out for repair while any repair has no return date. */
export const isOutForRepair = (instrument: Instrument): boolean =>
  instrument.repairs.some((repair) => !repair.returnedDate);

/** One row of the Clinician Directory. */
export interface Clinician {
  id: string;
  lastName: string;
  firstName: string;
  middleName?: string;
  /** Credential shown after the name, e.g. MD. */
  title?: string;
  /** Generational suffix, e.g. Jr. Kept apart from `title`: they can both apply. */
  suffix?: string;
  clinicName?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  zip?: string;
  phone?: string;
  fax?: string;
  status: RecordStatus;
  /** Practice-wide, not per user — see `master-favorite.tsx`. */
  isFavorite: boolean;
}

/** Columns the clinician list can be ordered by. */
export type ClinicianSortKey = 'name' | 'clinicName' | 'status';

/**
 * Directory form: "Abbasi, Sadeea, MD" — surname first, because that is how a
 * directory is scanned. Every part after the surname is optional, so each is
 * appended only when present rather than leaving stray commas behind.
 */
export function clinicianDisplayName(clinician: Clinician): string {
  const given = [clinician.firstName, clinician.middleName].filter(Boolean).join(' ');
  const credentials = [clinician.suffix, clinician.title].filter(Boolean).join(', ');

  return [`${clinician.lastName}${given ? `, ${given}` : ''}`, credentials]
    .filter(Boolean)
    .join(', ');
}

/** One row of the Pharmacy master list. */
export interface Pharmacy {
  id: string;
  name: string;
  type?: string;
  contactPerson?: string;
  email?: string;
  /** Empty when unanswered — "we have not asked" is not the same as "no". */
  open24Hours?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  zip?: string;
  phone?: string;
  fax?: string;
  /** DrFirst RCopia id, for e-prescribing. Optional. */
  rcopiaId?: string;
  status: RecordStatus;
  /** Practice-wide, not per user — see `master-favorite.tsx`. */
  isFavorite: boolean;
}

/** Columns the pharmacy list can be ordered by. */
export type PharmacySortKey = 'name' | 'type' | 'status';

/** The unit a recall interval is counted in. Weeks/Months/Years, per the design. */
export type RecallUnit = 'week' | 'month' | 'year';

/** One row of the Recall Type master list. */
export interface RecallType {
  id: string;
  name: string;
  description?: string;
  /** The procedure the recall is for, e.g. Colonoscopy. */
  activity: string;
  /** How many `unit`s until the patient is due back. */
  timeframe: number;
  unit: RecallUnit;
  status: RecordStatus;
  /** Practice-wide, not per user — see `master-favorite.tsx`. */
  isFavorite: boolean;
}

/** Columns the recall list can be ordered by. */
export type RecallSortKey = 'name' | 'activity' | 'timeframe' | 'status';

/**
 * "1 year", "3 years", "6 months" — the interval as a phrase.
 *
 * Pluralised on the count so the list reads as prose rather than as data; the
 * unit is stored singular so this is the only place the rule lives.
 */
export function formatRecallTimeframe(recall: Pick<RecallType, 'timeframe' | 'unit'>): string {
  return `${recall.timeframe} ${recall.unit}${recall.timeframe === 1 ? '' : 's'}`;
}

/**
 * The postal fields shared by every master record that has an address.
 *
 * Structural rather than nominal — both `Clinician` and `Pharmacy` satisfy it
 * without declaring that they do, so `addressLines` works on either.
 */
export interface PostalAddress {
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  zip?: string;
}

/**
 * An address as the lines it should be printed on, empties already removed.
 *
 * Built from the parts rather than templated, so a record with no street line or
 * no ZIP closes up instead of leaving a blank line or a trailing comma. Returns
 * an empty array when nothing is on file — the caller decides how to say so.
 */
export function addressLines(address: PostalAddress): string[] {
  const locality = [address.city, address.state].filter(Boolean).join(', ');
  const lastLine = [locality, address.zip].filter(Boolean).join(', ');

  return [address.addressLine1, address.addressLine2, lastLine].filter(Boolean) as string[];
}

/* ------------------------------------------------------------------------- *
 * Appointment settings
 * ------------------------------------------------------------------------- */

/**
 * Appointment tab ids, derived from the constant rather than restated — adding a
 * tab to `APPOINTMENT_TAB_IDS` widens this type automatically.
 */
export type AppointmentTabId = (typeof APPOINTMENT_TAB_IDS)[number];

export interface AppointmentTab {
  id: AppointmentTabId;
  label: string;
}

/** One provider's row in the Availability list. */
export interface ProviderAvailability {
  id: string;
  name: string;
  /** How many availability slots the provider has configured. */
  availabilitySlots: number;
  /** How many days they have blocked out. Zero is a real, common value. */
  blockDays: number;
  /** ISO string. */
  lastUpdatedOn: string;
  /** Who last changed the provider's availability — not the provider. */
  updatedBy: string;
}

/** Columns the availability list can be ordered by. */
export type AvailabilitySortKey = 'name' | 'lastUpdatedOn';

/** The unit an appointment's default duration is counted in. */
export type DurationUnit = 'minute' | 'hour';

/** One appointment type the practice offers. */
export interface AppointmentType {
  id: string;
  title: string;
  /** A `palette.categorical` value. Shown on the calendar and in the type list. */
  color: string;
  duration: number;
  durationUnit: DurationUnit;
  /** Per-provider overrides of the default duration, always in minutes. */
  providerDurations: { providerId: string; providerName: string; minutes: number }[];
  /** Prep instructions, mailed to the patient when this type is booked. */
  instructions: string;
  /** The CPT codes a visit of this type bills — what the booking's cost estimate prices. */
  procedures: { key: string; value: string; chip?: string }[];
}

/* ---------------------- Provider availability preferences ---------------- */

/** Days of the week, in the order a working week is read. */
export type Weekday =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

/** One block of bookable time on one day, at one location. */
export interface AvailabilitySlot {
  id: string;
  /** 24-hour `HH:mm`. Empty while a slot is still being filled in. */
  startTime: string;
  endTime: string;
  /** A practice location id. Empty means the slot has no location yet. */
  locationId: string;
  /** The kinds of visit these hours are open for. At least one is required to save. */
  appointmentTypeIds: string[];
}

/**
 * One weekday inside a date range.
 *
 * `slots` survives being switched off, so unchecking a day and changing your
 * mind does not throw the times away.
 */
export interface DayAvailability {
  day: Weekday;
  enabled: boolean;
  slots: AvailabilitySlot[];
}

/**
 * A stretch of the calendar with its own weekly pattern.
 *
 * Providers work one shape for a season and another for the next, so the pattern
 * is scoped to a date range rather than being a single standing rota.
 */
export interface AvailabilityDateRange {
  id: string;
  /** ISO date (`YYYY-MM-DD`). */
  startDate: string;
  endDate: string;
  /** The start the server holds; a start moved before today is only allowed to stay here. */
  savedStartDate?: string;
  /** The end the server holds; a range that has already ended may keep it. */
  savedEndDate?: string;
  /** Always all seven days, so the grid has a row whether or not it is worked. */
  days: DayAvailability[];
}

/**
 * Date-specific hours: one date whose slots replace the weekly pattern.
 *
 * Calendly's "date-specific hours" — the exception lane next to the weekly
 * ranges. A fully unavailable date is a `BlockDay`, not an empty override.
 */
export interface AvailabilityDateOverride {
  id: string;
  /** ISO date (`YYYY-MM-DD`). Empty while the row is still being filled in. */
  date: string;
  /** The date the server holds; an override that has passed may keep it. */
  savedDate?: string;
  slots: AvailabilitySlot[];
}

/** A stretch the provider is unavailable — leave, a conference, a closure. */
export interface BlockDay {
  id: string;
  title: string;
  /** ISO date (`YYYY-MM-DD`). */
  startDate: string;
  endDate: string;
  /** 24-hour `HH:mm`. A whole-day block is `00:00`–`23:59`. */
  startTime: string;
  endTime: string;
  /** Each left empty blocks all: every location, every type, every day of the range. */
  locationId: string;
  locationName: string;
  appointmentTypeIds: string[];
  daysOfWeek: Weekday[];
}

/** Minutes since midnight, for comparing two `HH:mm` values. */
export function minutesFromTime(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return Number.NaN;
  return hours * 60 + minutes;
}

/**
 * Slots on one day that overlap another, by index.
 *
 * Two overlapping slots would offer the same minute twice, which is a
 * double-booking waiting to happen — worth naming at the point of entry rather
 * than discovering on the calendar. Incomplete slots are skipped: a half-typed
 * time is not yet a conflict.
 */
export function overlappingSlotIndexes(slots: AvailabilitySlot[]): Set<number> {
  const clashing = new Set<number>();

  const ranges = slots.map((slot) => ({
    start: minutesFromTime(slot.startTime),
    end: minutesFromTime(slot.endTime),
  }));

  ranges.forEach((a, i) => {
    if (Number.isNaN(a.start) || Number.isNaN(a.end)) return;

    ranges.forEach((b, j) => {
      if (i === j || Number.isNaN(b.start) || Number.isNaN(b.end)) return;
      // Touching ends do not overlap: 09:00–12:00 and 12:00–17:00 are back to
      // back, which is exactly how a morning and an afternoon clinic are set up.
      if (a.start < b.end && b.start < a.end) {
        clashing.add(i);
        clashing.add(j);
      }
    });
  });

  return clashing;
}

/* ----------------------- Appointment status & policy --------------------- */

/** One status an appointment can be in, as the practice defines it. */
export interface AppointmentStatus {
  id: string;
  name: string;
  /** Hex fill behind the status label wherever it is shown. */
  backgroundColor: string;
  /**
   * Hex colour of the label itself.
   *
   * Stored rather than derived from the background: a legible default can be
   * computed, but practices match house styles, and the moment one wants navy on
   * pale blue instead of black, a derived value has nowhere to keep that.
   */
  textColor: string;
  /** The scheduler's meaning (`cancelled`, …); '' for a purely descriptive status. Not editable. */
  systemCode: string;
  /** ISO date (`YYYY-MM-DD`). */
  createdDate: string;
  updatedDate: string;
}

/** Columns the status list can be ordered by. */
export type AppointmentStatusSortKey = 'name' | 'createdDate' | 'updatedDate';

/** What the status drawer hands back on save — everything the user can set. */
export type AppointmentStatusDraft = Pick<AppointmentStatus, 'name' | 'backgroundColor' | 'textColor'>;

/** The unit a cancellation window is counted in. */
export type CancellationWindowUnit = 'hour' | 'day';

/** How a cancellation fee is expressed. */
export type CancellationFeeKind = 'percent' | 'amount';

/**
 * The practice's cancellation policy. One record, not a list — a practice has a
 * single rule, and every appointment is measured against it.
 */
export interface CancellationPolicy {
  /** How long before the appointment the fee starts to apply. */
  window: number;
  windowUnit: CancellationWindowUnit;
  /** Percent of the visit fee, or a flat amount in dollars. */
  fee: number;
  feeKind: CancellationFeeKind;
}

/* ------------------------------- Practice -------------------------------- */

/** Practice tab ids, derived from the constant rather than restated. */
export type PracticeTabId = (typeof PRACTICE_TAB_IDS)[number];

export interface PracticeTab {
  id: PracticeTabId;
  label: string;
}

/** A full street address, as the practice profile stores one. */
export interface PracticeAddress extends PostalAddress {
  addressLine1: string;
  city: string;
  state: string;
  zip: string;
}

/**
 * One secondary identifier a payer knows the practice by.
 *
 * A list rather than fields, because which qualifiers apply is decided by the
 * payers a practice bills — there is no fixed set to make columns out of.
 */
export interface PracticeIdQualifier {
  id: string;
  /** The qualifier code, e.g. `0B` (State Licence). */
  qualifier: string;
  number: string;
}

/** One weekday's opening hours. */
export interface OfficeHours {
  day: Weekday;
  /** Closed days keep their times, so reopening does not cost you them. */
  isOpen: boolean;
  /** 24-hour `HH:mm`. */
  openTime: string;
  closeTime: string;
}

/**
 * One practice profile.
 *
 * A practice can bill as more than one entity — the clinic raises the
 * professional fee and the surgery centre raises the facility fee for the same
 * case — so this is a list the user switches between, not a single record.
 */
export interface PracticeProfile {
  id: string;
  /** Short label on the switcher card, e.g. "Clinic". */
  shortName: string;
  /** One line under it, e.g. "Professional practice". */
  kind: string;
  name: string;
  specialty: string;
  logoUrl?: string;
  groupNpi: string;
  website: string;
  contactNumber: string;
  faxNumber: string;
  email: string;
  contactPerson: string;
  timeZone: string;
  ehrSystem: string;
  /** Free text shown on the profile and edited as a textarea. */
  information: string;
  /** How many appointment types are offered at this entity. */
  appointmentTypeCount: number;
  physicalAddress: PracticeAddress;
  billingAddress: PracticeAddress;
  /** True when the billing address just mirrors the physical one. */
  billingSameAsPhysical: boolean;
  idQualifiers: PracticeIdQualifier[];
  /** Always all seven days, so the list has a row whether or not it is open. */
  officeHours: OfficeHours[];
  billingType: string;
  claimForm: string;
  placeOfService: string;
  feeSchedule: string;
  taxonomyCode: string;
  taxId: string;
  /** `E` EIN or `S` SSN — Claim.MD's `bill_taxid_type`. */
  taxIdType: string;
  /** Only ambulatory surgery centres carry one. */
  cmsCertificationNumber: string;
  /** Only entities running a lab carry one. */
  cliaNumber: string;
  acceptsAssignment: boolean;
}

/* --------------------------- Practice locations -------------------------- */

/** One phone or fax number a location is reachable on. */
export interface LocationContactNumber {
  id: string;
  /** Main, Fax, Scheduling, After Hours… */
  type: string;
  number: string;
}

/** How one business unit bills at this location. */
export interface LocationBillingType {
  id: string;
  businessUnit: string;
  billingType: string;
}

/** A cost centre the location books against, for a period. */
export interface LocationCostCenter {
  id: string;
  name: string;
  /** ISO dates. An open-ended centre has no expiry. */
  effectiveDate: string;
  expirationDate: string;
}

/** A person assigned to this location. */
export interface LocationUser {
  id: string;
  firstName: string;
  middleName: string;
  lastName: string;
}

/** How an outside interface refers to this location. */
export interface LocationConnectionMapping {
  id: string;
  interfaceName: string;
  vendorItem: string;
}

/** Which billing type a DFT message carries, by source. */
export interface LocationDftBillingType {
  id: string;
  source: string;
  billingType: string;
}

/**
 * The identifiers a location is known by outside the practice.
 *
 * Grouped into one object rather than a dozen loose fields: they are all "what
 * somebody else calls this place", they are all optional, and they are edited
 * and read as a block.
 */
export interface LocationIdentifiers {
  locationNpi: string;
  cliaNumber: string;
  stateId: string;
  immunizationRegistryId: string;
  immunizationLocationId: string;
  syndromicSurveillanceId: string;
  externalErxLocationId: string;
  location340bId: string;
  cahpsId: string;
  ccn: string;
  ccnName: string;
}

/** One place the practice sees patients, runs procedures, or bills from. */
export interface PracticeLocation {
  id: string;
  name: string;
  /** Which entity the location belongs to — a `PracticeProfile` short name. */
  businessUnit: string;
  /** Hex. Colours the location wherever it appears on a schedule. */
  color: string;
  description: string;
  status: RecordStatus;
  placeOfService: string;
  /** Direct-secure-messaging address, not a street address. */
  directAddress: string;
  /** True when specimens are sent out rather than run in-house. */
  isOutsideLab: boolean;
  /** Percent, 0–100. */
  taxRate: number;
  contactFirstName: string;
  contactMiddleName: string;
  contactLastName: string;
  address: PracticeAddress;
  /** The name that goes on a claim, when it differs from the internal one. */
  facilityName: string;
  contactNumbers: LocationContactNumber[];
  billingTypes: LocationBillingType[];
  costCenters: LocationCostCenter[];
  users: LocationUser[];
  connectionMappings: LocationConnectionMapping[];
  dftBillingTypes: LocationDftBillingType[];
  identifiers: LocationIdentifiers;
}

/** Columns the location list can be ordered by. */
export type LocationSortKey = 'name' | 'status';

/** "5049 33rd Ave S, Fargo, North Dakota 58104" — the address on one line. */
export const locationAddressLine = (location: PracticeLocation): string =>
  addressLines(location.address).join(', ');

/* ----------------------------- Practice users ---------------------------- */

/**
 * Whether the account belongs to someone who treats patients.
 *
 * The distinction is not cosmetic: a provider is billable, appears on a
 * schedule and carries an NPI; a user is staff.
 */
export type PracticeUserType = 'provider' | 'user';

/**
 * Where an account stands.
 *
 * Five states rather than active/inactive, because they are reached differently
 * and undone differently. `pending` has never been used; `inactive` was switched
 * off deliberately; `locked` was locked out by failed sign-ins and clears
 * itself; `suspended` was stopped by an administrator and does not.
 */
export type PracticeUserStatus = 'active' | 'pending' | 'inactive' | 'locked' | 'suspended';

/** One labelled entry in a provider's list of numbers, emails or identifiers. */
export interface LabelledEntry {
  id: string;
  /** Home, Work, Mobile, NPI… — what kind of entry this is. */
  label: string;
  value: string;
}

/** One of a provider's addresses: a labelled row in the shared address table. */
export interface ProviderAddress extends Required<PostalAddress> {
  /** The API's `uuid`, or a client-side row id before the first save. */
  id: string;
  /** Home, Work, Billing, Mailing. */
  label: string;
}

/**
 * One licence a provider practises under.
 *
 * Dated, because a licence is only good for a period — an expired one is the
 * commonest reason a credentialled provider stops being billable, and a record
 * with no end date cannot warn anyone about it.
 */
export interface ProviderLicense {
  id: string;
  /** The taxonomy the licence is held under, e.g. 207RG0100X. */
  taxonomyNumber: string;
  licenseNumber: string;
  /** ISO dates. An open-ended licence has no end. */
  startDate: string;
  endDate: string;
}

/**
 * Where a provider stands with the practice's credentialing process.
 *
 * Tracked because it gates billing: a provider who is not credentialed with a
 * payer cannot be paid by that payer, however qualified they are.
 */
export type CredentialingStatus =
  | 'not-started'
  | 'in-progress'
  | 'credentialed'
  | 'expired'
  | 'denied';

/**
 * One payer this provider is enrolled with.
 *
 * Enrolment is per payer, not per practice — a provider can be live with
 * Medicare and still pending with a commercial plan, and a claim to the second
 * will be rejected while a claim to the first is paid.
 */
export interface ProviderPayerEnrolment {
  id: string;
  /** A `Payer` id from the master list. */
  payerId: string;
  /** The number this payer knows the provider by, which is rarely the NPI. */
  providerNumber: string;
  /** ISO dates. An open enrolment has no termination date. */
  effectiveDate: string;
  terminationDate: string;
}

/**
 * The detail a provider carries and a staff account does not.
 *
 * A separate object rather than a dozen optional fields on `PracticeUser`,
 * because its presence *is* the distinction: a record with this is billable,
 * appears on a schedule and can sign; a record without it is staff.
 */
export interface ProviderDetail {
  prefix: string;
  suffix: string;
  middleName: string;
  title: string;
  dateOfBirth: string;
  gender: string;
  /**
   * What kind of personnel this is — "Provider", "Nurse", "Radiologist"…
   *
   * Distinct from `PracticeUser.type`, which is the provider/staff split: an
   * anesthesiologist is a provider *and* an Anesthesiologist. This says what
   * they do; that says which half of the directory they live in.
   */
  providerType: string;
  specialty: string;
  /** Ten digits. The number every claim this provider raises is filed under. */
  npi: string;
  /** Prescribing registration. Only providers who prescribe carry one. */
  dea: string;
  notes: string;
  isCertified: boolean;
  /**
   * A data URL or hosted URL of the provider's signature.
   *
   * Distinct from the avatar: this is what gets stamped onto a signed note or
   * an order, so it is the provider's *mark* rather than their photograph.
   */
  signatureUrl: string;

  /* -------------------------- credentialing --------------------------- */

  /** ISO dates. An employment with no end is current. */
  employmentStartDate: string;
  employmentEndDate: string;
  credentialingStatus: CredentialingStatus;
  /**
   * ISO date the credentialing has to be renewed by.
   *
   * The field that turns credentialing from a status into something anybody
   * acts on — a status alone never tells you it is about to lapse.
   */
  recredentialingDueDate: string;
  /** The provider's CAQH profile number, which most payers credential from. */
  caqhId: string;
  boardCertifications: string[];

  /* ------------------------ supervision & scope ------------------------ */

  /**
   * The `PracticeUser` id of the supervising provider.
   *
   * Required in practice for PAs, NPs and residents — a claim for supervised
   * work carries the supervisor's number, so the record has to know who that is.
   */
  supervisingProviderId: string;
  languages: string[];
  /** `AppointmentType` ids this provider is scoped to perform. */
  appointmentTypeIds: string[];

  payerEnrolments: ProviderPayerEnrolment[];

  addresses: ProviderAddress[];
  contactNumbers: LabelledEntry[];
  emails: LabelledEntry[];
  identifications: LabelledEntry[];
  licenses: ProviderLicense[];
}

/** One person with an account on the portal. */
export interface PracticeUser {
  /** The account's id. Stable identity for the person; what an invite uses. */
  id: string;
  /**
   * The id of the profile row behind the account — a provider's or a staff
   * member's. What `providers/` and `staff/` are addressed by when *editing the
   * record*, which is not the account id above.
   *
   * Empty string for an account with no profile at all, which is why status and
   * archive go through the account instead: those must reach every row.
   */
  profileId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  type: PracticeUserType;
  /** A label from `USER_ROLES`, e.g. "Physician" or "Billing Staff". */
  role: string;
  /**
   * The uuid of the access role this account holds, or '' for none.
   *
   * A different thing from `role` above, which is the job title the directory
   * prints. This one decides what the account may do — see `Role`.
   */
  accessRole: string;
  /** That role's name, so a list need not resolve the uuid per row. */
  accessRoleName: string;
  /** May use kiosk mode (and so has a kiosk PIN). */
  kioskAccess: boolean;
  status: PracticeUserStatus;
  /** ISO datetime, or empty for an account that has never signed in. */
  lastLoginAt: string;
  createdBy: string;
  /** What they sign in with, when it is not their email. */
  username?: string;
  /** A data URL or hosted URL. Absent means the initials are shown instead. */
  avatarUrl?: string;
  /**
   * The person's signature, off the row rather than out of `provider`.
   *
   * Beside `avatarUrl` because it is the same kind of thing: a picture of
   * the person that a list, a card or a drawer shows without caring which
   * kind of profile is underneath. Blank for staff, who have no signature.
   * `provider.signatureUrl` still carries it too — that is the copy the
   * edit drawer prefills its form from.
   */
  signatureUrl?: string;
  /**
   * Ids of the locations this account works at.
   *
   * On the account rather than inside `provider`, because staff are assigned to
   * sites too — a receptionist belongs to a front desk somewhere.
   */
  locations: string[];
  /** Present only on provider accounts. */
  provider?: ProviderDetail;
}

/** Columns the user list can be ordered by. */
export type PracticeUserSortKey = 'name' | 'type' | 'role' | 'status' | 'lastLoginAt';

/** "Arlene McCoy" — the name as the list shows it. */
export const practiceUserName = (user: PracticeUser): string =>
  `${user.firstName} ${user.lastName}`.trim();

/* ----------------------------- Roles & permissions ----------------------- */

/**
 * What kind of work a role is for, which decides its default permission set.
 *
 * `clinical` starts able to read everywhere and to write in the clinical
 * modules; `staff` starts able to view and no more — a new role should never
 * grant more than whoever created it meant to.
 *
 * Two, not four. `admin` and `restricted` were dropped (backend migration
 * `0028`) because both described how *much* a role granted, which is what the
 * 203 toggles say and say exactly. This field is for the one thing the toggles
 * cannot say: whether the person is seeing patients. Must match `RoleType` in
 * the backend's `settings/practice/enums.py`.
 */
export type RoleType = 'clinical' | 'staff';

/** One role, and what it can do. */
export interface PracticeRole {
  id: string;
  name: string;
  type: RoleType;
  description: string;
  /** How many accounts currently hold this role. */
  userCount: number;
  createdBy: string;
  /** ISO datetimes. */
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
  /**
   * Every permission code this role grants.
   *
   * A set of granted codes rather than a map of code to boolean: absence is
   * "not granted", which means a code added to the catalog tomorrow is off for
   * every existing role without anyone having to backfill a `false`.
   */
  permissions: string[];
  /**
   * The super-admin role bypasses every check and cannot be edited or deleted.
   *
   * Exactly one exists. Without it, revoking `users.edit_role_permissions` from the
   * last admin would lock the practice out of its own permissions screen.
   */
  isProtected: boolean;
}

/**
 * The catalog grouped for the editor: module → section → permissions.
 *
 * A view shape, not an API one — the API serves a flat list and the rail needs
 * it nested. Built by `usePermissionCatalog()`.
 */
export interface PermissionModule {
  /** The code prefix, e.g. `patients`. */
  id: string;
  label: string;
  sections: { name: string; permissions: PermissionDefinition[] }[];
  total: number;
}

/* --------------------------- Print configuration ------------------------- */

/** What the letterhead is built from. */
export type PrintLayout = 'logo_text' | 'logo_only' | 'text_only';

export type PrintAlignment = 'left' | 'center' | 'right';

export type PaperSize = 'letter' | 'a4' | 'legal';

export type PaperOrientation = 'portrait' | 'landscape';

/** Named margin presets, because nobody types "0.5in" from memory. */
export type PaperMargin = 'narrow' | 'normal' | 'wide';

/**
 * A practice detail the letterhead can carry, over and above the typed header.
 *
 * These are toggles rather than free text because the values already exist on
 * the practice profile — retyping the NPI into forty headers is how forty
 * headers end up disagreeing about the NPI.
 */
export type PracticeFieldKey =
  | 'practiceName'
  | 'address'
  | 'phone'
  | 'fax'
  | 'email'
  | 'website'
  | 'npi'
  | 'taxId'
  | 'licenseNumber'
  | 'providerName'
  | 'cliaNumber'
  | 'ccn'
  | 'placeOfService'
  | 'billingAddress'
  | 'contactPerson'
  | 'specialty';

/** A line the foot of the page can carry. Mostly regulatory boilerplate. */
export type FooterFieldKey =
  | 'practiceDisclaimer'
  | 'hipaaStatement'
  | 'website'
  | 'confidentialFooter'
  | 'electronicSignatureLine'
  | 'pageNumber'
  | 'appointmentLine'
  | 'billingEnquiries'
  | 'patientPortal'
  | 'interpreterNotice'
  | 'nonDiscriminationNotice';

/** Emphasis applied to the whole header block. */
export interface PrintTextStyle {
  isBold: boolean;
  isItalic: boolean;
  isUnderlined: boolean;
  /** `small` | `normal` | `large` — a preset, not a point size. */
  size: string;
}

/**
 * One letterhead the practice can print a document under.
 *
 * A practice has several: a clinical note goes out on a different header from a
 * statement, and a continuation sheet carries the logo without the address
 * block. Exactly one is the default.
 */
export interface PrintConfiguration {
  id: string;
  name: string;
  description: string;
  /** The letterhead lines, newline-separated. Capped at `MAX_HEADER_LINES`. */
  headerText: string;
  textStyle: PrintTextStyle;
  layout: PrintLayout;
  logoAlignment: PrintAlignment;
  textAlignment: PrintAlignment;
  /** A data URL or hosted URL. Empty means no logo uploaded. */
  logoUrl: string;
  /** Practice details printed under the header text, in catalogue order. */
  practiceFields: PracticeFieldKey[];
  /** Lines printed at the foot of every page. */
  footerFields: FooterFieldKey[];
  paperSize: PaperSize;
  orientation: PaperOrientation;
  margin: PaperMargin;
  /**
   * Inches reserved for the header band, whatever it ends up holding.
   *
   * Reserved rather than measured, because the document below has to start at
   * the same height on page one and page four — a band that shrank to fit its
   * contents would make continuation sheets step up the page.
   */
  headerHeight: number;
  /** Inches reserved at the foot of every page. */
  footerHeight: number;
  /** The one used when a document does not name a configuration. */
  isDefault: boolean;
  /** How many times this configuration has been saved. */
  versions: number;
  createdBy: string;
  /** ISO date. */
  updatedAt: string;
}

/* ------------------------- Provider settings ----------------------------- */

/** Provider tab ids, derived from the constant rather than restated. */
export type ProviderTabId = (typeof PROVIDER_TAB_IDS)[number];

export interface ProviderTab {
  id: ProviderTabId;
  label: string;
}

/** The three ways a provider can be told about something. */
export const NOTIFICATION_CHANNELS = ['push', 'text', 'email'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

/** One event, and the channels it goes out on. */
export interface NotificationPreference extends Record<NotificationChannel, boolean> {
  id: string;
  title: string;
}

/** Events grouped the way the provider thinks about them (Form, Note, …). */
export interface NotificationGroup {
  id: string;
  title: string;
  rows: NotificationPreference[];
}

/**
 * A label a provider can pin to a patient record — "Anticoagulated", "Difficult
 * Airway". The colour is the point: flags are read at a glance off a schedule,
 * not one at a time.
 */
export interface PatientFlag {
  id: string;
  name: string;
  /** Hex fill of the flag chip. */
  color: string;
  /** What the flag asks of whoever reads it. Optional, one line. */
  description: string;
  /** ISO dates (`YYYY-MM-DD`). */
  createdDate: string;
  updatedDate: string;
}

export type PatientFlagSortKey = 'name' | 'createdDate' | 'updatedDate';

/* ---------------------- Documents: note templates ------------------------ */

/**
 * A saved note layout — an ordered list of sections the note prints.
 *
 * Not the same record as a `Macro`: a macro is a stored paragraph, a template is
 * a structure, and the two are built and listed differently.
 */
export interface NoteTemplate {
  /** The API's `uuid`. */
  id: string;
  name: string;
  type: TemplateType;
  isActive: boolean;
  /** A visit note was opened from it: it can be marked inactive, never deleted. */
  inUse: boolean;
  /** ISO timestamp. */
  createdAt: string;
  createdBy: string;
  /** Catalog rows, in the order they print. Repeats are allowed. */
  sections: TemplateSectionRow[];
}

/** The six kinds of note — the API's `template_type`. */
export type TemplateType = 'visit' | 'endoscopy' | 'manometry' | 'order' | 'injection' | 'infusion';

/** One placed row of a template: which catalog field, printed under what heading. */
export interface TemplateSectionRow {
  field: string;
  title: string;
  /** Text/List content, or the rows a layout group wraps (`"6"`, or `"2|2"` for two columns). */
  value: string;
  /** Presentation choices — text style/size/alignment, list type, title position. */
  props: TemplateSectionProps;
}

/** Keys the API validates; values are one of the choices in `SECTION_PROP_OPTIONS`. */
export type TemplateSectionProps = Partial<
  Record<'title_position' | 'text_style' | 'text_size' | 'text_align' | 'list_type' | 'choice_style', string>
>;

/** The two tabs the Documents screen has. */
export type NoteTemplateKind = 'visit-note' | 'macro';

/**
 * A stored paragraph a clinician drops into a note.
 *
 * Free text, not sections: a macro is the wording itself — "standing paragraph
 * for a hypertensive patient" — which is why it has a description and no layout.
 */
export interface Macro {
  id: string;
  title: string;
  description: string;
  createdBy: string;
  /** ISO date (`YYYY-MM-DD`). Not shown in the list, but a record is dated. */
  createdAt: string;
}

export type MacroSortKey = 'title' | 'createdAt' | 'createdBy';

export type NoteTemplateSortKey = 'name' | 'type' | 'createdAt' | 'createdBy';

/** One catalog field a template can be built from — the API's `TemplateField`. */
export interface TemplateField {
  key: string;
  label: string;
  group: TemplateSectionGroup;
  /** May be placed once per template. */
  once: boolean;
  inputKind: TemplateFieldInputKind;
  /** The control the note draws and the shape of its answer. */
  valueType: TemplateFieldValueTypeEnum;
  /** Carries a value: printed text (Text, List), default text, or a drop-down's own options. */
  hasValue: boolean;
  options: OptionGroup[];
  columns: string[];
}

export type TemplateFieldInputKind =
  | 'auto'
  | 'people'
  | 'layout'
  | 'static'
  | 'narrative'
  | 'choice_list'
  | 'codes'
  | 'vitals_single'
  | 'vitals_multiple'
  | 'table';

export type TemplateSectionGroup = 'header' | 'layout' | 'clinical' | 'history' | 'infusion';

/* -------------------------------- Audit log ------------------------------ */

/**
 * One recorded action, exactly as the API returns it.
 *
 * The row a HIPAA audit is actually read from: who did what, to whose record,
 * from where, and whether it worked. The user fields are snapshots taken at the
 * time, so a row reads the same after the person is renamed or removed.
 */
export type AuditEntry = AuditLog;

export type AuditCategory = AuditCategoryEnum;

export type AuditOutcome = AuditOutcomeEnum;

/** The API's `ordering` keys, not display labels. */
export type AuditSortKey = 'timestamp' | 'user_name' | 'event';
