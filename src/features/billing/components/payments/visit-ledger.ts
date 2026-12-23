import { formatDate } from '../../../../lib/formatters';
import type { VisitLedger } from '../../../../sdk/schemas';

/** A visit ledger's key: its appointment, or `account` for the money tied to no visit. */
export const visitLedgerKey = (ledger: Pick<VisitLedger, 'appointment'>) => ledger.appointment ?? 'account';

/** What a visit's ledger is called: its date of service, or — for money tied to no visit — "No Appointment". */
export const visitLedgerLabel = (ledger: Pick<VisitLedger, 'service_date'>) =>
  (ledger.service_date ? formatDate(ledger.service_date) : 'No Appointment');
