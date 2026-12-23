import { money } from '../billing-format';
import ReasonConfirm from './reason-confirm';

/** Write Off with its required reason — from the invoice list and from a patient account's charges alike. */
export default function WriteOffConfirm({ number, amount, onWriteOff, onClose }: {
  number: string;
  amount: string;
  onWriteOff: (reason: string) => Promise<void>;
  onClose: () => void;
}) {
  return (
    <ReasonConfirm
      title="Write Off Balance?"
      label="Reason"
      confirmLabel="Write Off"
      destructive
      message={<>The {money(amount, { symbol: true })} left on <strong>{number}</strong> will be written off and no longer collected.</>}
      onConfirm={onWriteOff}
      onClose={onClose}
    />
  );
}
