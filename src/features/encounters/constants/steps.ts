import type { CurrentStepEnum } from '../../../sdk/schemas';

export type StepKey = CurrentStepEnum;

export interface Substep {
  id: string;
  label: string;
  /** The design's tooltip note on the rail. */
  note?: string;
}

export interface Step {
  id: StepKey;
  label: string;
  /** Who signs this step's documents — the badge on the rail. */
  role: 'RN' | 'CRNA' | 'MD' | 'Front desk';
  substeps: readonly Substep[];
}

/** Each step's substeps, listed once: the rail, the step's tab strip and its routing all read these. */
export const INTRA_SUBSTEPS = [
  { id: 'times', label: 'Times' }, { id: 'vitals', label: 'Vitals' }, { id: 'aldrete', label: 'Aldrete' },
  { id: 'iv', label: 'IV' }, { id: 'oxygen', label: 'Oxygen' }, { id: 'meds-given', label: 'Medication administered' },
  { id: 'med-inventory', label: 'Medication inventory' }, { id: 'to-recovery', label: 'Discharge' },
] as const;
export const PROCEDURE_SUBSTEPS = [
  { id: 'patient-consent', label: 'Patient consent' }, { id: 'pre-op', label: 'Pre-op' },
  { id: 'orders', label: 'Orders', note: 'The standing pre-procedure set and the medications it may call on — no specific dosing' },
  { id: 'procedure-report', label: 'Procedure' }, { id: 'discharge', label: 'Discharge' },
] as const;
export const POST_PROCEDURE_SUBSTEPS = [
  { id: 'complications', label: 'Complications' }, { id: 'specimens', label: 'Pathology' }, { id: 'letters', label: 'Note' },
] as const;
export type IntraTab = (typeof INTRA_SUBSTEPS)[number]['id'];
export type ProcedureSubstep = (typeof PROCEDURE_SUBSTEPS)[number]['id'];
export type PostProcedureTab = (typeof POST_PROCEDURE_SUBSTEPS)[number]['id'];

/** A step's substeps as tab options (`PillTabs`). */
export const tabsOf = <T extends string>(substeps: readonly { id: T; label: string }[]) => substeps.map((s) => ({ value: s.id, label: s.label }));
/** The substep a route names, or the step's first one. */
export const substepOr = <T extends string>(substeps: readonly { id: T }[], id: string | null | undefined): T =>
  substeps.find((s) => s.id === id)?.id ?? substeps[0].id;

/** The seven steps of the day, in the order the design's rail lists them. */
export const STEPS: readonly Step[] = [
  { id: 'checklist', label: 'Pre-procedure checklist', role: 'RN', substeps: [] },
  { id: 'intra', label: 'Intra-procedure Management', role: 'RN', substeps: INTRA_SUBSTEPS },
  {
    id: 'pre-anaesthesia', label: 'Pre-anaesthesia assessment', role: 'CRNA',
    substeps: [{ id: 'anaes-consent', label: 'Anesthesia consent' }, { id: 'anaes-preop', label: 'Anesthesia pre-op & orders', note: 'Assessment and the standing order set — every medication, no specific dosing' }],
  },
  { id: 'post-anaesthesia', label: 'Post-anaesthesia', role: 'CRNA', substeps: [] },
  { id: 'procedure', label: 'Procedure', role: 'MD', substeps: PROCEDURE_SUBSTEPS },
  // The provider discharges (KAN-854); the rail no longer says Front desk (KAN-1986).
  { id: 'checkout', label: 'Patient check-out', role: 'MD', substeps: [] },
  { id: 'post-procedure', label: 'Post-procedure', role: 'MD', substeps: POST_PROCEDURE_SUBSTEPS },
];

export const stepById = (id: string) => STEPS.find((s) => s.id === id);
