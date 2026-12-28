import { Box, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import dayjs from '../../../lib/dayjs';
import { palette } from '../../../theme/palette';
import PermissionGate from '../../auth/components/permission-gate';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { headingSx, quietSx } from '../../referrals/components/referral-fax-agent-styles';
import { COVERAGE_BADGE } from '../constants/coverage-run';
import { COVERAGE_DAY } from '../data/coverage-run-data';
import { COVERAGE_VISITS, coverageStatus, deskLineOf, useCoverageRun } from '../hooks/use-coverage-run';
import type { AppointmentDetailRow } from '../types';
import { deskSx } from './coverage-run-styles';

/**
 * The insurance agent's line for the front desk, on the appointment they check
 * in and collect from. A design on the dummy data: nothing on any other visit.
 */
export default function CoverageDeskLine({ appointment, onLeave }: { appointment: AppointmentDetailRow; onLeave: () => void }) {
  const { state } = useCoverageRun();
  const visit = COVERAGE_VISITS.find(({ mrn }) => mrn === appointment.patient.mrn);
  if (!visit || !dayjs(appointment.start_datetime).isSame(COVERAGE_DAY, 'day')) return null;
  const status = coverageStatus(visit, state);
  return (
    <Box component="section" aria-label="For the front desk" sx={{ ...deskSx, display: 'grid', gap: 1 } as never}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <Typography component="h3" sx={headingSx}>For the front desk</Typography>
        <AgentPill {...COVERAGE_BADGE[status]} />
        <TonePill tone="neutral" label="Simulated" />
      </Box>
      <span>{deskLineOf(visit, state)}</span>
      {status === 'sent' || status === 'alone' ? <Typography sx={quietSx}>This is for the whole visit. "Due today" under Payment is the copay only.</Typography> : null}
      <PermissionGate permission="schedule.run_eligibility_check">
        <Box component={Link} to={`/schedule/coverage?visit=${visit.id}`} onClick={onLeave} sx={{ justifySelf: 'start', fontWeight: 600, color: palette.primary['80'] }}>
          Open in Coverage run
        </Box>
      </PermissionGate>
    </Box>
  );
}
