import dayjs from '../../../../lib/dayjs';
import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton, CustomDialog, CustomLabel, CustomTextArea, DialogFooter, MaterialSymbol } from '../../../../components/common';
import { msg } from '../../../../lib/field-schemas';
import { DATETIME_FORMAT, formatPhone } from '../../../../lib/formatters';
import type { PortalAppointment } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { cancellationFeeLabel, cancellationFeeShort, hoursUntil, noticeWindowLabel } from '../utils/appointment-format';
import { detailsBoxSx, feeNoticeSx } from './appointment-styles';

const bodySx = { fontSize: 14, lineHeight: 1.6, color: palette.text.secondary };

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <>
      <Typography component="span" sx={{ fontSize: 14, color: palette.text.secondary }}>{label}</Typography>
      <Typography component="span" sx={{ fontSize: 14, color: palette.text.primary }}>{value}</Typography>
    </>
  );
}

/**
 * "Cancel this appointment?" — what it costs (from the practice's cancellation
 * policy, as the server applies it to this visit now), what is being cancelled,
 * and the free alternative. The patient must say why (kept for staff, KAN-1891).
 * Inside the notice window the confirm button names the fee, and pressing it
 * is the patient accepting it.
 */
export default function CancelAppointmentDialog({ appointment: a, cancelling, onKeep, onCancel }: {
  appointment: PortalAppointment;
  cancelling: boolean;
  onKeep: () => void;
  onCancel: (reason: string, acceptFee: boolean) => void;
}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const confirm = () => {
    if (!reason.trim()) { setError(msg.required('Reason')); return; }
    onCancel(reason.trim(), feeDue);
  };
  const policy = a.cancellation;
  const feeDue = policy.fee_due;
  const virtual = a.visit_mode === 'telehealth';
  const hours = hoursUntil(a.start_datetime);

  return (
    <CustomDialog open title="Cancel this appointment?" width={{ xs: '92vw', sm: 608 }} onClose={() => { if (!cancelling) onKeep(); }}>
      <Box sx={{ display: 'grid', gap: 2, pt: 1 }}>
        {feeDue && (
          <Box sx={feeNoticeSx}>
            <MaterialSymbol name="info" size={18} color={palette.warning['70']} />
            <Box>
              <Typography sx={{ fontSize: 14, fontWeight: 600, color: 'inherit' }}>
                Cancelling now will be charged {cancellationFeeLabel(policy)}.
              </Typography>
              <Typography sx={{ fontSize: 14, lineHeight: 1.6, color: 'inherit', mt: 0.25 }}>
                This visit starts in {hours} {hours === 1 ? 'hour' : 'hours'}, inside the practice&apos;s{' '}
                {noticeWindowLabel(policy)} notice window. The fee will appear on your next statement.
              </Typography>
            </Box>
          </Box>
        )}

        <Box sx={detailsBoxSx}>
          <Detail label="Appointment Mode" value={virtual ? 'Virtual' : 'In-Person'} />
          <Detail
            label="Date & Time"
            value={`${dayjs(a.start_datetime).format(DATETIME_FORMAT)} (${a.duration_minutes} Mins)`}
          />
          <Detail label="Provider Name" value={a.provider.name} />
          <Detail label="Location" value={virtual ? 'Video visit' : (a.location_address || a.location?.name || '—')} />
        </Box>

        <Box>
          <CustomLabel label="Reason" isRequired />
          <CustomTextArea
            name="reason"
            placeholder="Tell the clinic why you're cancelling"
            value={reason}
            onChange={(e) => { setReason(e.target.value); setError(null); }}
            minRow={3}
            maxLength={2000}
            hasError={Boolean(error)}
            errorMessage={error ?? undefined}
          />
        </Box>

        <Typography sx={bodySx}>
          <Box component="span" sx={{ fontWeight: 600, color: palette.text.primary }}>Not going to make it?</Box>{' '}
          Rescheduling is free at any time{feeDue ? ', including inside the notice window' : ''} — use Reschedule
          Appointment instead{a.location_phone ? `, or call the practice on ${formatPhone(a.location_phone)}` : ''}.
        </Typography>
        <Typography sx={bodySx}>
          Simply not attending without cancelling is recorded as a no-show — cancelling lets the practice give the
          slot to someone else.
        </Typography>

        <DialogFooter>
          <CustomButton variant="outline" disabled={cancelling} onClick={onKeep}>Keep Appointment</CustomButton>
          <CustomButton variant="danger" loading={cancelling} onClick={confirm}>
            {feeDue ? `Cancel and Accept ${cancellationFeeShort(policy)} Fee` : 'Cancel Appointment'}
          </CustomButton>
        </DialogFooter>
      </Box>
    </CustomDialog>
  );
}
