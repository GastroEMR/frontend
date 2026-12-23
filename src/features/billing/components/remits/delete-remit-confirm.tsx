import { useRemitActions } from '../../hooks/use-remits';
import ReasonConfirm from '../payments/reason-confirm';

/**
 * Delete Remit with its required reason — for a remit added here by mistake (the API's `can_delete`: keyed in or
 * read from an 835, nothing posted yet). Its claims go back to where they stood; the reason lands on their
 * timelines and in the audit log. From the Remits list and from Remit Details alike.
 */
export default function DeleteRemitConfirm({ uuid, number, onDeleted, onClose }: {
  uuid: string;
  /** The remit as the screen names it (its ERA control number). */
  number: string;
  onDeleted: (message: string) => void;
  onClose: () => void;
}) {
  const { remove } = useRemitActions();
  return (
    <ReasonConfirm
      title="Delete Remit?"
      label="Reason"
      confirmLabel="Delete"
      destructive
      message={<>Remit <strong>{number}</strong> will be removed from the list and its claims go back to their earlier status. It can be added again afterwards.</>}
      onConfirm={async (reason) => {
        const { data } = await remove.mutateAsync({ uuid, data: { reason } });
        onDeleted(data.message);
      }}
      onClose={onClose}
    />
  );
}
