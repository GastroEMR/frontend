import { Box, Typography } from '@mui/material';
import { CustomButton, CustomDialog, MaterialSymbol } from '../../../../components/common';
import { palette } from '../../../../theme/palette';

interface CheckInCompleteDialogProps {
  open: boolean;
  patientName: string;
  summary: [string, string][];
  busy: boolean;
  onPrint: () => void;
  onDownload: () => void;
  /** The X: just closes, staying on the check-in screen (KAN-2002). */
  onClose: () => void;
  /** Back to the appointments: the visit is Ready for encounter. */
  onBack: () => void;
}

/** Check-In Complete (design `doneModal`, success tone): what was recorded, a copy, then back to the schedule. */
export default function CheckInCompleteDialog({
  open, patientName, summary, busy, onPrint, onDownload, onClose, onBack,
}: CheckInCompleteDialogProps) {
  return (
    <CustomDialog
      open={open}
      onClose={onClose}
      width={{ xs: '92vw', sm: 560 }}
      title={
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: palette.positive.main }}>
          <MaterialSymbol name="check_circle" size={22} />
          <span>Check-In Complete</span>
        </Box>
      }
    >
      <Typography sx={{ fontSize: 14, color: palette.text.primary, mb: 2 }}>
        {patientName} is checked in and ready for the encounter.
      </Typography>
      <Box component="dl" sx={{ m: 0, border: `1px solid ${palette.neutral['10']}`, borderRadius: '10px', overflow: 'hidden' }}>
        {summary.map(([label, value], i) => (
          <Box
            key={label}
            sx={{
              display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '10rem 1fr' }, gap: { xs: 0.25, sm: 2 }, px: 2, py: 1,
              backgroundColor: i % 2 ? palette.solid.white : palette.neutral['05'],
            }}
          >
            <Typography component="dt" sx={{ fontSize: 13, color: palette.text.secondary }}>{label}</Typography>
            <Typography component="dd" sx={{ m: 0, fontSize: 13, color: palette.text.primary, overflowWrap: 'anywhere' }}>{value}</Typography>
          </Box>
        ))}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mt: 3 }}>
        <CustomButton variant="outline" icon={<MaterialSymbol name="print" size={16} />} onClick={onPrint} disabled={busy}>
          Print record
        </CustomButton>
        <CustomButton variant="outline" icon={<MaterialSymbol name="download" size={16} />} onClick={onDownload} disabled={busy}>
          Download
        </CustomButton>
        <Box sx={{ flex: 1 }} />
        <CustomButton onClick={onBack}>Back to Schedule</CustomButton>
      </Box>
    </CustomDialog>
  );
}
