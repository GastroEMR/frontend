import { z } from 'zod';
import dayjs from '../../../../lib/dayjs';
import type { DiagnosisRow } from '../../types';
import { isNotFuture, msg, required, requiredDate, text } from '../../../../lib/field-schemas';
import { pastDate } from './history-form-schemas';

export const HISTORICAL_RESOLVE_DATE = 'Resolve Date is required for a Historical diagnosis.';
export const ACTIVE_RESOLVE_DATE = 'Resolve Date cannot be set for an Active diagnosis.';

export const diagnosisFormSchema = z
  .object({
    /** The ICD-10 row's uuid from the coding master. */
    icdUuid: required('Diagnosis'),
    type: required('Type'),
    status: required('Status'),
    onsetDate: requiredDate('Onset Date').refine(isNotFuture, msg.notFuture('Onset Date')),
    resolveDate: pastDate('Resolve Date'),
    note: text('Note', 500),
  })
  .superRefine((v, ctx) => {
    if (v.status === 'Historical' && !v.resolveDate) {
      ctx.addIssue({ code: 'custom', path: ['resolveDate'], message: HISTORICAL_RESOLVE_DATE });
      return;
    }
    if (v.status === 'Active' && v.resolveDate) {
      ctx.addIssue({ code: 'custom', path: ['resolveDate'], message: ACTIVE_RESOLVE_DATE });
      return;
    }
    if (v.resolveDate && v.onsetDate && !dayjs(v.resolveDate).isAfter(v.onsetDate, 'day')) {
      ctx.addIssue({ code: 'custom', path: ['resolveDate'], message: msg.after('Resolve Date', 'Onset Date') });
    }
  });

export type DiagnosisFormValues = z.infer<typeof diagnosisFormSchema>;

/** `K21.9 — Gastro-oesophageal reflux disease …`, as the table and picker read it. */
export const diagnosisLabel = (row: Pick<DiagnosisRow, 'code' | 'description'>) => `${row.code} — ${row.description}`;
