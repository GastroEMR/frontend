import { balanceLabel, CREDIT_HINT } from '../billing-format';

/** A ledger's Amount: "Debit 70.00" owed, "Credit 15.00" money held for the patient (what it is on hover). */
export default function BalanceCell({ value }: { value: string }) {
  const credit = Number(value) < 0;
  return <span title={credit ? CREDIT_HINT : undefined}>{balanceLabel(value)}</span>;
}
