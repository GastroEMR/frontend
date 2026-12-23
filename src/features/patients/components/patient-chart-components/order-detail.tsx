import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import ScheduleIcon from '@mui/icons-material/Schedule';
import { CustomButton, type DocumentRow } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import PermissionGate from '../../../auth/components/permission-gate';
import { BLANK } from '../../constants/patient-chart-constants';
import {
  labBodyTextSx,
  labDetailCardSx,
  labDetailCountSx,
  labDetailNameSx,
  labDetailNavSx,
  labDetailSx,
  labDetailTitleSx,
  labKvGridSx,
  labKvLabelSx,
  labKvRowSx,
  labKvValueSx,
  labNoReportSx,
  labSectionTitleSx,
} from './lab-order-detail-styles';

type KvRows = [label: string, value: ReactNode][];

/** Label, then its value beside it — one column of the order header. */
function KvColumn({ rows }: { rows: KvRows }) {
  return (
    <Box>
      {rows.map(([label, value]) => (
        <Box key={label} sx={labKvRowSx}>
          <Typography sx={labKvLabelSx}>{label}</Typography>
          <Typography component="div" sx={labKvValueSx}>
            {value || BLANK}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

/** Upload Result — files a chart document and links it to the order. Same code as the order's other writes. */
export function UploadResultButton({ hasResult, disabled, onClick }: { hasResult: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <PermissionGate permission="chart.create_order">
      <CustomButton variant="outline" size="sm" icon={<FileUploadOutlinedIcon sx={{ fontSize: 16 }} />} disabled={disabled} onClick={onClick}>
        {hasResult ? 'Replace Result' : 'Upload Result'}
      </CustomButton>
    </PermissionGate>
  );
}

/** The order's uploaded result: the file with View, or the dashed "nothing yet" box. */
export function OrderResult({ result, onView }: { result: DocumentRow | null; onView: (row: DocumentRow) => void }) {
  if (!result) {
    return (
      <Box sx={labNoReportSx}>
        <ScheduleIcon sx={{ fontSize: 20 }} />
        No result uploaded yet.
      </Box>
    );
  }
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, border: `1px solid ${palette.neutral['10']}`, borderRadius: '8px' }}>
      <DescriptionOutlinedIcon sx={{ color: palette.neutral['60'] }} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ ...labKvValueSx, fontWeight: 500 }}>{result.name}</Typography>
        <Typography sx={labDetailCountSx}>
          {[result.formatLabel, result.sizeLabel, `Uploaded by ${result.uploadedBy} on ${result.date}`].join(' · ')}
        </Typography>
      </Box>
      <Box data-no-print>
        <CustomButton variant="text" size="sm" onClick={() => onView(result)}>View</CustomButton>
      </Box>
    </Box>
  );
}

/**
 * One imaging or non-visit order opened from the chart's Orders tab: its name,
 * status and one-line summary, two columns of details, and its result — the
 * lab order detail's layout.
 */
export default function OrderDetail({
  backLabel, title, statusChip, summary, columns, notes, result, uploadDisabled, onUpload, onViewResult, onBack,
}: {
  backLabel: string;
  title: string;
  statusChip: ReactNode;
  summary: string;
  columns: [KvRows, KvRows];
  notes?: string;
  result: DocumentRow | null;
  uploadDisabled: boolean;
  onUpload: () => void;
  onViewResult: (row: DocumentRow) => void;
  onBack: () => void;
}) {
  return (
    <Box sx={labDetailSx}>
      <Box data-no-print>
        <CustomButton variant="text" size="sm" icon={<ChevronLeftIcon sx={{ fontSize: 16 }} />} onClick={onBack}>
          {backLabel}
        </CustomButton>
      </Box>

      <Box sx={labDetailNavSx}>
        <Box sx={{ ...labDetailTitleSx, gap: 1, minWidth: 0, flex: 1 }}>
          <Typography component="h3" sx={{ ...labDetailNameSx, flexShrink: 0 }}>{title}</Typography>
          {statusChip}
          <Typography sx={{ ...labDetailCountSx, minWidth: 0, overflowWrap: 'anywhere' }}>{summary}</Typography>
        </Box>
        <Box data-no-print>
          <UploadResultButton hasResult={Boolean(result)} disabled={uploadDisabled} onClick={onUpload} />
        </Box>
      </Box>

      <Box sx={labDetailCardSx}>
        <Box sx={labKvGridSx}>
          <KvColumn rows={columns[0]} />
          <KvColumn rows={columns[1]} />
        </Box>
        {notes && (
          <>
            <Typography sx={labSectionTitleSx}>Notes</Typography>
            <Typography sx={{ ...labBodyTextSx, whiteSpace: 'pre-wrap' }}>{notes}</Typography>
          </>
        )}
        <Typography sx={{ ...labSectionTitleSx, mb: 1 }}>Result</Typography>
        <OrderResult result={result} onView={onViewResult} />
      </Box>
    </Box>
  );
}
