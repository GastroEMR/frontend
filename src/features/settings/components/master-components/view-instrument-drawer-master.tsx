import { Box, Typography } from '@mui/material';
import BuildOutlinedIcon from '@mui/icons-material/BuildOutlined';
import dayjs from '../../../../lib/dayjs';
import { CustomButton } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import { isOutForRepair, type Instrument } from '../../types';
import MasterDetailDrawer, { DetailHeader, DetailRow, DetailSection } from '../settings-detail-drawer';
import StatusChip from './master-status-chip';
import { DATE_FORMAT } from '../../../../lib/formatters';

export interface ViewInstrumentDrawerProps {
  /** The row to show. `null` closes the drawer — there is nothing to display. */
  instrument: Instrument | null;
  onClose: () => void;
  /** Swaps this drawer for the repair log of the same instrument. */
  onOpenRepairs: (instrument: Instrument) => void;
}

/**
 * Read-only detail view for a single instrument.
 *
 * The repair log is not inlined — it is a list with its own actions, and it
 * already has a drawer. This one summarises it and hands over.
 */
export default function ViewInstrumentDrawerMaster({
  instrument,
  onClose,
  onOpenRepairs,
}: ViewInstrumentDrawerProps) {
  const repairCount = instrument?.repairs.length ?? 0;
  /** Newest first, so the head of the list is the most recent repair. */
  const lastRepair = instrument?.repairs[0];

  return (
    <MasterDetailDrawer
      open={instrument !== null}
      title="Instrument Details"
      onClose={onClose}
      secondaryAction={
        instrument && (
          <CustomButton
            variant="outline"
            icon={<BuildOutlinedIcon sx={{ fontSize: 16 }} />}
            onClick={() => onOpenRepairs(instrument)}
          >
            Repair history
          </CustomButton>
        )
      }
    >
      {instrument && (
        <>
          <DetailHeader
            title={instrument.name}
            subtitle={[instrument.manufacturer, instrument.model].filter(Boolean).join(' · ')}
            status={<StatusChip status={instrument.status} />}
          />

          <DetailSection title="Instrument">

            {/* Monospace: serials are read off a label and compared character by
                character, which proportional type makes harder. */}
            <DetailRow label="Serial Number">
              <Box component="span" sx={{ fontFamily: 'monospace', fontSize: 13 }}>
                {instrument.serialNumber}
              </Box>
            </DetailRow>

            <DetailRow label="Date in Service">
              {instrument.dateInService ? dayjs(instrument.dateInService).format(DATE_FORMAT) : ''}
            </DetailRow>
          </DetailSection>

          <DetailSection title="Repairs">
            <DetailRow label="Logged">
              {repairCount === 0 ? 'None' : `${repairCount} ${repairCount === 1 ? 'repair' : 'repairs'}`}
            </DetailRow>

            <DetailRow label="Most Recent">
              {lastRepair ? dayjs(lastRepair.repairDate).format(DATE_FORMAT) : ''}
            </DetailRow>

            {/* The one state that stops the instrument being usable today, so it
                is called out rather than left to be inferred from a missing
                return date buried in the log. */}
            <DetailRow label="Availability">
              {isOutForRepair(instrument) ? (
                <Typography component="span" sx={{ fontSize: 14, color: palette.warning['70'] }}>
                  Out for repair
                </Typography>
              ) : (
                'In service'
              )}
            </DetailRow>
          </DetailSection>
        </>
      )}
    </MasterDetailDrawer>
  );
}
