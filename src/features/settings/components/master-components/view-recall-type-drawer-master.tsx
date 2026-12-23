import { formatRecallTimeframe, type RecallType } from '../../types';
import MasterDetailDrawer, { DetailHeader, DetailRow, DetailSection } from '../settings-detail-drawer';
import StatusChip from './master-status-chip';

export interface ViewRecallTypeDrawerProps {
  /** The row to show. `null` closes the drawer — there is nothing to display. */
  recall: RecallType | null;
  onClose: () => void;
}

/** Read-only detail view for a single recall type. */
export default function ViewRecallTypeDrawerMaster({
  recall,
  onClose,
}: ViewRecallTypeDrawerProps) {
  return (
    <MasterDetailDrawer
      open={recall !== null}
      title="Recall Type Details"
      onClose={onClose}
      width={{ xs: '100vw', sm: '440px', md: '480px' }}
    >
      {recall && (
        <>
          <DetailHeader
            title={recall.name}
            subtitle={recall.activity}
            status={<StatusChip status={recall.status} />}
          />

          <DetailSection title="Recall">
            {/* The same phrase the list column shows, built from the stored count
                and unit so the two can never disagree. */}
            <DetailRow label="Timeframe">{formatRecallTimeframe(recall)}</DetailRow>

            <DetailRow label="Description">{recall.description}</DetailRow>
          </DetailSection>
        </>
      )}
    </MasterDetailDrawer>
  );
}
