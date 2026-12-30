/**
 * Settings > Estimate Rules as a design: what the insurance agent has to be told before it can price a visit, in the
 * biller's own terms. Sample values on the dummy data only; the screen is dropped from every build on the real API.
 */
export interface CashItem { id: string; name: string; price: string }
export interface CodePair { id: string; first: string; second: string }

export const OTHER_BILLERS = ['Facility', 'Anesthesia', 'Pathology lab'] as const;
export type OtherBiller = (typeof OTHER_BILLERS)[number];
export const VISIT_KINDS = ['Colonoscopy', 'EGD', 'Clinic visit'] as const;
export type VisitKind = (typeof VISIT_KINDS)[number];

export const COPAY_TYPES = ['Specialist visit copay', 'Outpatient surgery copay', 'No copay'] as const;
export type CopayType = (typeof COPAY_TYPES)[number];

/** Fixed by the practice, not a choice on this screen: the estimate maths applies it to every visit marked as a preventive screening colonoscopy. */
export const SCREENING_RULE = 'Preventive screening colonoscopy: no deductible is charged. Coinsurance and copay stay as the plan says.';
/** How the agent decides in network or out of network. The clinic's contract list is only the fallback. */
export const NETWORK_RULE = "The agent works out in network or out of network for each plan from the payer's answer, also for small plans. When the payer does not say, it uses the clinic's contract list, and billing can correct the result.";
/** Fixed by the practice: every estimate says so. */
export const PAYMENT_RULE = 'The full amount is due in one payment. No payment plans are offered.';

/** Warnings the agent can raise. `always`: a missing number is never sent, whatever is chosen here. */
export const WARNINGS = [
  { id: 'figure', label: 'The plan left out the deductible, coinsurance or copay', always: true },
  { id: 'price', label: 'No contract price for a code', always: true },
  { id: 'inactive', label: 'The insurance is inactive and the patient was not reached for new details', always: true },
  { id: 'authorization', label: 'Authorization is needed and not on file' },
  { id: 'referral', label: 'Primary care referral is needed and not on file' },
  { id: 'network', label: 'The provider is out of network' },
  { id: 'modifier', label: 'A modifier or follow-up period may change the price' },
  { id: 'liability', label: "Workers' compensation or auto insurance may be the payer" },
] as const;
export type WarningId = (typeof WARNINGS)[number]['id'];

export interface EstimateRules {
  cash: CashItem[];
  others: Record<VisitKind, OtherBiller[]>;
  pairs: CodePair[];
  copay: Record<VisitKind, CopayType>;
  /** At the yearly maximum: collect nothing and ask the biller to verify, or still collect the visit copay. */
  atMaximum: 'nothing' | 'copay';
  blocks: WarningId[];
  /** The procedure codes usually billed for each kind of visit, so a booked visit can be priced before staff code it. */
  codes: Record<VisitKind, string>;
}

/**
 * A price list as the reader got it from a scan. It is shown beside the file before it is used: a letter read for a
 * digit would otherwise price every estimate wrong. Nothing is used until a person from billing confirms it.
 */
export interface ImportRow { id: string; code: string; price: string }
export const SAMPLE_IMPORT: { file: string; inUse: string; rows: ImportRow[] } = {
  file: 'Blue Horizon Health 2027 fee schedule (scan).pdf',
  inUse: 'the list confirmed on 09-02-2026',
  rows: [
    { id: '1', code: '45378', price: '412.00' },
    // The letter O read for a zero, and a digit the reader could not make out.
    { id: '2', code: '45380', price: '48O.00' },
    { id: '3', code: '43235', price: '298.00' },
    { id: '4', code: '4323?', price: '341.00' },
    { id: '5', code: '99204', price: '187.00' },
  ],
};

/**
 * What each plan needs before a visit, kept by billing. Payers often leave this out of their eligibility answer, so the
 * Coverage run reads it from here. A plan or procedure with no row is shown as "Payer did not say" and goes to billing.
 */
export const PLAN_RULES = [
  { plan: 'Summit Mutual PPO', referral: 'Not required', authorization: 'Colonoscopy, EGD, infusion' },
  { plan: 'Northstar Insurance PPO', referral: 'Not required', authorization: 'Colonoscopy, EGD' },
  { plan: 'Blue Horizon Health HMO', referral: 'Required', authorization: 'None' },
  { plan: 'Blue Horizon Health PPO', referral: 'Not required', authorization: 'None for EGD, infusion and clinic visits. No rule yet for other procedures' },
  { plan: 'Medicare', referral: 'Not required', authorization: 'None' },
] as const;

export const SAMPLE_RULES: EstimateRules = {
  // Rosa Delgado's visit on the coverage run has the first one (`features/schedule/data/coverage-run-data.ts`).
  cash: [{ id: 'c1', name: 'Nutrition counseling', price: '60' }, { id: 'c2', name: 'Hemorrhoid banding kit', price: '35' }],
  others: { Colonoscopy: ['Facility', 'Anesthesia', 'Pathology lab'], EGD: ['Facility', 'Anesthesia', 'Pathology lab'], 'Clinic visit': [] },
  pairs: [{ id: 'p1', first: '45378', second: '45380' }, { id: 'p2', first: '43235', second: '43239' }],
  copay: { Colonoscopy: 'Outpatient surgery copay', EGD: 'Outpatient surgery copay', 'Clinic visit': 'Specialist visit copay' },
  atMaximum: 'nothing',
  blocks: ['figure', 'price', 'inactive', 'authorization', 'referral'],
  codes: { Colonoscopy: '45378, 45380', EGD: '43235, 43239', 'Clinic visit': '99204' },
};
