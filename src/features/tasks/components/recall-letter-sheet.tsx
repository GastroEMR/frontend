import { Box, Typography } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import { DATE_FORMAT, formatDate } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import { PrintSheetPreview, type PrintConfiguration } from '../../settings';
import { patientName } from '../constants/tasks-constants';
import type { Recall } from '../types';

/** One recall letter under the chosen letterhead — what goes on paper. */
export default function RecallLetterSheet({ recall, config }: { recall: Recall; config: PrintConfiguration }) {
  const name = patientName(recall.patient);
  return (
    <PrintSheetPreview config={config} asPage>
      <Box sx={{ fontSize: 13, lineHeight: 1.7, color: palette.text.primary, '& p': { m: 0, mb: 1.5 } }}>
        <p>{dayjs().format(DATE_FORMAT)}</p>
        <p>Dear {name},</p>
        <p>
          Our records show you are due for <strong>{recall.recall_type.activity || recall.recall_type.name}</strong>
          {recall.provider ? ` with ${recall.provider.full_name}` : ''} around <strong>{formatDate(recall.due_date)}</strong>.
        </p>
        {recall.note && <p>{recall.note}</p>}
        <p>Please call the office to schedule your appointment. If you have already booked, thank you — no further action is needed.</p>
        <p>Sincerely,</p>
        <p>{recall.provider?.full_name ?? 'The care team'}</p>
        <Typography sx={{ fontSize: 10, color: palette.text.disabled, mt: 3 }}>
          {recall.reference} · MRN {recall.patient.mrn}
        </Typography>
      </Box>
    </PrintSheetPreview>
  );
}
