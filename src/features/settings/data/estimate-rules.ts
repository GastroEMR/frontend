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

/** Warnings the agent can raise. `always`: a missing number is never sent, whatever is chosen here. */
export const WARNINGS = [
  { id: 'figure', label: 'The plan left out the deductible, coinsurance or copay', always: true },
  { id: 'price', label: 'No contract price for a code', always: true },
  { id: 'inactive', label: 'Coverage is not active', always: true },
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
}

export const SAMPLE_RULES: EstimateRules = {
  // Rosa Delgado's visit on the coverage run has the first one (`features/schedule/data/coverage-run-data.ts`).
  cash: [{ id: 'c1', name: 'Nutrition counseling', price: '60' }, { id: 'c2', name: 'Hemorrhoid banding kit', price: '35' }],
  others: { Colonoscopy: ['Facility', 'Anesthesia', 'Pathology lab'], EGD: ['Facility', 'Anesthesia', 'Pathology lab'], 'Clinic visit': [] },
  pairs: [{ id: 'p1', first: '45378', second: '45380' }, { id: 'p2', first: '43235', second: '43239' }],
  copay: { Colonoscopy: 'Outpatient surgery copay', EGD: 'Outpatient surgery copay', 'Clinic visit': 'Specialist visit copay' },
  atMaximum: 'nothing',
  blocks: ['figure', 'price', 'inactive', 'authorization', 'referral'],
};
