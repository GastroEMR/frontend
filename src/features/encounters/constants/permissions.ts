import type { DocKeyEnum } from '../../../sdk/schemas';
import type { PermissionRequirement } from '../../navbar/nav-items';
import type { LogKey } from './logs';

/**
 * The code each procedure document / log needs — any one of them. Mirrors `DOC_SAVE_CODES`, `DOC_SIGN_CODES` and
 * `LOG_CODES` in the backend's `encounters/procedure/views.py`; UX only, the API refuses the action either way.
 */
const CHECKLIST = 'encounters.complete_checklist';
const PRE_ANAESTHESIA = 'encounters.record_pre_anaesthesia';
const INTRA = 'encounters.record_intra_anaesthesia';
export const REPORT_PERMISSION = 'encounters.document_procedure_report';
export const PRINT_PROCEDURE_FORMS = 'encounters.print_procedure_forms';
/** The practice default (checklist, report details): Set Default. Using or previewing one is a read. */
export const SET_DEFAULT_PERMISSION = 'encounters.set_default_checklist';

/** Save (PUT) a document, by its key. */
export const DOC_SAVE_PERMISSION: Record<DocKeyEnum, PermissionRequirement> = {
  checklist: CHECKLIST,
  'to-recovery': CHECKLIST,
  'patient-consent': CHECKLIST,
  'pre-op': [CHECKLIST, 'encounters.fit_to_proceed'],
  'anaes-consent': PRE_ANAESTHESIA,
  'anaes-preop': PRE_ANAESTHESIA,
  'post-anaesthesia': [PRE_ANAESTHESIA, INTRA],
  orders: 'encounters.anaesthesia_orders',
  discharge: 'encounters.discharge_patient',
  checkout: 'encounters.discharge_patient',
};

/**
 * Sign, Sign again (withdraw) a document: the save code, except anaesthesia and discharge have their own. Sign Encounter
 * (`encounters.sign_encounter`, staff roles only) signs every document too.
 */
const DOC_OWN_SIGN_PERMISSION: Record<DocKeyEnum, PermissionRequirement> = {
  ...DOC_SAVE_PERMISSION,
  'anaes-consent': 'encounters.sign_anaesthesia',
  'anaes-preop': 'encounters.sign_anaesthesia',
  'post-anaesthesia': 'encounters.sign_anaesthesia',
  discharge: 'encounters.sign_discharge',
  checkout: 'encounters.sign_discharge',
};
export const DOC_SIGN_PERMISSION = Object.fromEntries(
  Object.entries(DOC_OWN_SIGN_PERMISSION).map(([key, code]) => [key, [code, 'encounters.sign_encounter'].flat()]),
) as unknown as Record<DocKeyEnum, PermissionRequirement>;

/** Add, edit, delete or end a log row, by the log's key. */
export const LOG_PERMISSION: Record<LogKey, PermissionRequirement> = {
  times: [INTRA, REPORT_PERMISSION],
  vitals: INTRA,
  aldrete: INTRA,
  iv: INTRA,
  oxygen: INTRA,
  'meds-given': [INTRA, 'encounters.anaesthesia_orders', 'encounters.record_med_count'],
  'med-orders': 'encounters.anaesthesia_orders',
  specimens: REPORT_PERMISSION,
  complications: REPORT_PERMISSION,
  letters: PRINT_PROCEDURE_FORMS,
};
