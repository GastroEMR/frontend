import { Box, Skeleton } from '@mui/material';
import { CustomButton, LookupDeniedHint } from '../../../../components/common';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import type { EnrollmentStatusEnum, EnrollTypeEnum } from '../../../../sdk/schemas';
import PermissionGate from '../../../auth/components/permission-gate';
import { ENROLL_TYPES } from '../../constants/master-constants/master-constants';
import { usePayerEnrollments } from '../../hooks/master-hooks/master-use-payers-table';
import { addressLines, type Payer } from '../../types';
import MasterDetailDrawer, { DetailHeader, DetailRow, DetailSection } from '../settings-detail-drawer';
import SettingsToneChip, { type ChipTone } from '../settings-tone-chip';
import StatusChip from './master-status-chip';

export interface ViewPayerDrawerProps {
  /** The row to show. `null` closes the drawer — there is nothing to display. */
  payer: Payer | null;
  onClose: () => void;
}

const STATUS: Record<EnrollmentStatusEnum, { label: string; tone: ChipTone }> = {
  not_started: { label: 'Not Started', tone: 'neutral' },
  requested: { label: 'Requested', tone: 'info' },
  pending: { label: 'Pending', tone: 'caution' },
  enrolled: { label: 'Enrolled', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'critical' },
};

/**
 * One row per billing entity (Clinic, ASC) × ERA / Claims / Eligibility. "Enroll"
 * asks Claim.MD for its one-time enrollment form and opens it in a new tab; the
 * webhook moves the status on from there.
 */
function EnrollmentSection({ payer }: { payer: Payer }) {
  const { practices, enrollments, isLoading, denied, enroll } = usePayerEnrollments(payer.id);
  const { showError, snackbar } = useSnackbar();

  const start = async (practice: string, type: EnrollTypeEnum) => {
    try {
      const res = await enroll.mutateAsync({ data: { practice, payer: payer.id, enroll_type: type } });
      window.open(res.data.link_url, '_blank', 'noopener');
    } catch (error) {
      showError(describeApiError(error, 'The enrollment could not be started. Please try again.'));
    }
  };

  let body;
  if (denied) {
    body = <Box sx={{ px: 2, py: 1.25 }}><LookupDeniedHint thing="payer enrollments" /></Box>;
  } else if (isLoading) {
    body = <Box sx={{ px: 2, py: 1 }}>{[0, 1, 2].map((i) => <Skeleton key={i} height={32} />)}</Box>;
  } else {
    body = practices.flatMap((practice) =>
      ENROLL_TYPES.map(({ type, label }) => {
        const row = enrollments.find((e) => e.practice === practice.uuid && e.enroll_type === type);
        const canEnroll = row?.status !== 'enrolled';
        const sent = enroll.variables?.data;
        const isThisPending = enroll.isPending && sent?.practice === practice.uuid && sent.enroll_type === type;
        return (
          <DetailRow key={`${practice.uuid}-${type}`} label={`${practice.short_name} · ${label}`}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <SettingsToneChip {...STATUS[row?.status ?? 'not_started']} />
              {canEnroll && (
                <PermissionGate permission="settings.edit_payer_master">
                  <CustomButton
                    size="sm"
                    variant="outline"
                    loading={isThisPending}
                    disabled={enroll.isPending}
                    onClick={() => void start(practice.uuid, type)}
                  >
                    Enroll
                  </CustomButton>
                </PermissionGate>
              )}
            </Box>
          </DetailRow>
        );
      }),
    );
  }

  return (
    <DetailSection title="Enrollment">
      {body}
      {snackbar}
    </DetailSection>
  );
}

/** Read-only detail view for a single payer. */
export default function ViewPayerDrawerMaster({ payer, onClose }: ViewPayerDrawerProps) {
  return (
    <MasterDetailDrawer
      open={payer !== null}
      title="Payer Details"
      onClose={onClose}
      width={{ xs: '100vw', sm: '440px', md: '480px' }}
    >
      {payer && (
        <>
          <DetailHeader
            title={payer.name}
            subtitle={payer.type}
            status={<StatusChip status={payer.status} />}
          />

          <DetailSection title="Payer">
            {/* The payer's own identifier, and the one staff quote on the phone —
                monospace so a transposed digit is easier to spot. */}
            <DetailRow label="Payer ID">
              <Box component="span" sx={{ fontFamily: 'monospace', fontSize: 13 }}>
                {payer.payerId}
              </Box>
            </DetailRow>
            <DetailRow label="Claims Address">{addressLines(payer).join(', ')}</DetailRow>
          </DetailSection>

          <EnrollmentSection payer={payer} />
        </>
      )}
    </MasterDetailDrawer>
  );
}
