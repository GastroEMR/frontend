import { useState } from 'react';
import { Box, Skeleton, Typography } from '@mui/material';
import { CustomButton, CustomCheckbox, CustomDialog } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import { useInterviewDiff, type InterviewChange } from '../../hooks/use-patient-interview';

const show = (value: InterviewChange['record'] | InterviewChange['proposed']) =>
  value === true ? 'Yes' : value === false ? 'No' : value === null || value === '' ? '—' : String(value);

/**
 * "Mark reviewed": the demographic answers that differ from the record, each
 * with a box — ticked by default — and the record is only written for the
 * ticked ones. An empty list is still a review; it just changes nothing.
 *
 * Stacked cards on a phone, a Field · Record · Form table from `sm`.
 */
export default function PatientInterviewReviewDialog({
  patientUuid,
  isSaving,
  onClose,
  onConfirm,
}: {
  patientUuid: string;
  isSaving: boolean;
  onClose: () => void;
  onConfirm: (accept: Record<string, string | boolean>) => Promise<void>;
}) {
  const { changes, isLoading } = useInterviewDiff(patientUuid, true);
  const [rejected, setRejected] = useState<Set<string>>(new Set());

  const toggle = (field: string, keep: boolean) =>
    setRejected((current) => {
      const next = new Set(current);
      if (keep) next.delete(field);
      else next.add(field);
      return next;
    });

  const confirm = () =>
    onConfirm(
      Object.fromEntries(
        changes.filter((change) => !rejected.has(change.field)).map((change) => [change.field, change.proposed]),
      ),
    );

  return (
    <CustomDialog title="Review interview form" open onClose={onClose} width="38rem">
      <Box sx={{ display: 'grid', gap: 2 }}>
        {isLoading ? (
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Skeleton variant="text" width="90%" />
            {[0, 1, 2].map((row) => (
              <Skeleton key={row} variant="rounded" height={40} />
            ))}
          </Box>
        ) : (
          <Typography sx={{ fontSize: 13, color: palette.text.secondary, lineHeight: 1.5 }}>
            {changes.length === 0
              ? 'The form agrees with the patient record. Marking it reviewed changes nothing on the record.'
              : 'These answers differ from the patient record. Keep a box ticked to update the record with the form’s answer; untick to keep what the record says.'}
          </Typography>
        )}

        {changes.length > 0 && (
          <Box
            component="ul"
            sx={{ listStyle: 'none', m: 0, p: 0, border: `1px solid ${palette.stroke['03']}`, borderRadius: '10px', overflow: 'hidden' }}
          >
            <Box
              sx={{
                display: { xs: 'none', sm: 'grid' },
                gridTemplateColumns: 'auto minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 1fr)',
                gap: 1.5,
                px: 1.5,
                py: 0.75,
                fontSize: 12,
                fontWeight: 600,
                color: palette.text.secondary,
                backgroundColor: palette.stroke['02'],
              }}
            >
              <span /> <span>Field</span> <span>Record</span> <span>Form</span>
            </Box>
            {changes.map((change) => {
              const keep = !rejected.has(change.field);
              return (
                <Box
                  component="li"
                  key={change.field}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: 'auto minmax(0, 1fr)', sm: 'auto minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 1fr)' },
                    gap: { xs: 1, sm: 1.5 },
                    alignItems: 'center',
                    px: 1.5,
                    py: 1.25,
                    borderTop: `1px solid ${palette.stroke['02']}`,
                    opacity: keep ? 1 : 0.6,
                  }}
                >
                  <CustomCheckbox aria-label={`Accept ${change.label}`} checked={keep} onChange={(next) => toggle(change.field, next)} />
                  <Typography sx={{ fontSize: 14, fontWeight: 500, color: palette.text.primary }}>{change.label}</Typography>
                  <Typography sx={{ fontSize: 13, color: palette.text.secondary, gridColumn: { xs: 2, sm: 'auto' } }}>
                    <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>Record: </Box>
                    {show(change.record)}
                  </Typography>
                  <Typography sx={{ fontSize: 13, fontWeight: 500, color: palette.primary['80'], gridColumn: { xs: 2, sm: 'auto' } }}>
                    <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' }, color: palette.text.secondary, fontWeight: 400 }}>Form: </Box>
                    {show(change.proposed)}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        )}

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5, pt: 1.5, borderTop: `1px solid ${palette.stroke['02']}` }}>
          <CustomButton variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </CustomButton>
          <CustomButton onClick={() => void confirm()} loading={isSaving} disabled={isLoading}>
            Mark reviewed
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
