import { useState, type ReactNode } from 'react';
import { Box, IconButton, Tab, Tabs, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import RemoveIcon from '@mui/icons-material/Remove';
import ScheduleIcon from '@mui/icons-material/Schedule';
import { CustomButton, DataTable, type DataTableColumn, type DocumentRow } from '../../../../components/common';
import { formatDate } from '../../../../lib/formatters';
import { BLANK } from '../../constants/patient-chart-constants';
import { icdLabels } from '../../hooks/use-patient-lab-orders';
import type { ChartPatient, LabOrder, LabOrderTest, LabResult } from '../../types';
import {
  labAbnormalSx,
  labBodyTextSx,
  labDetailCardSx,
  labDetailCountSx,
  labDetailNameSx,
  labDetailNavSx,
  labDetailSx,
  labDetailTabsSx,
  labDetailTitleSx,
  labKvGridSx,
  labKvLabelSx,
  labKvRowSx,
  labKvValueSx,
  labNoReportSx,
  labResultsSx,
  labSectionMetaSx,
  labSectionTitleSx,
  labZoomButtonSx,
  labZoomSx,
} from './lab-order-detail-styles';
import { OrderResult, UploadResultButton } from './order-detail';

export type LabOrderView = 'report' | 'requisition';
type View = LabOrderView;

const RESULT_COLUMNS: DataTableColumn<LabResult>[] = [
  { id: 'category', label: 'Category', render: (row) => row.category },
  { id: 'result', label: 'Result', render: (row) => <Box component="span" sx={row.abnormal ? labAbnormalSx : undefined}>{row.result}</Box> },
  { id: 'range', label: 'Normal Range', render: (row) => row.range },
];

/** Label, then its value beside it — one column of the report / requisition header. */
function KvColumn({ rows }: { rows: [label: string, value: ReactNode][] }) {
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

function Report({ test, patient }: { test: LabOrderTest; patient: ChartPatient }) {
  const report = test.report;
  if (!report) {
    return (
      <Box sx={labNoReportSx}>
        <ScheduleIcon sx={{ fontSize: 20 }} />
        No report yet — this result has not been received.
      </Box>
    );
  }
  return (
    <>
      <Box sx={labKvGridSx}>
        <KvColumn
          rows={[
            ['Patient', patient.fullName],
            ['Number', patient.mrn],
            ['Age', patient.age === null ? '' : `${patient.age} years`],
            ['Gender', patient.birthSex],
            ['Existing conditions', report.conditions],
          ]}
        />
        <KvColumn
          rows={[
            ['Requesting doctor', report.requestingDoctor],
            ['Clinic', report.clinic],
            ['Collection date', formatDate(report.collectionDate)],
            ['Received date', formatDate(report.receivedDate)],
            ['Report date', formatDate(report.reportDate)],
          ]}
        />
      </Box>
      <Typography sx={labSectionTitleSx}>Laboratory Results</Typography>
      <Typography sx={labSectionMetaSx}>Sample: {report.sample}</Typography>
      <Typography sx={labSectionTitleSx}>{report.panel}</Typography>
      <Box sx={labResultsSx}>
        <DataTable<LabResult> columns={RESULT_COLUMNS} rows={report.results} getRowKey={(row) => row.category} />
      </Box>
    </>
  );
}

function Requisition({ order, test, patient }: { order: LabOrder; test: LabOrderTest; patient: ChartPatient }) {
  return (
    <>
      <Box sx={labKvGridSx}>
        <KvColumn
          rows={[
            ['Patient', patient.fullName],
            ['Test', test.name],
            ['ICD code', icdLabels(test)],
          ]}
        />
        <KvColumn
          rows={[
            ['Ordering provider', order.orderedBy],
            ['Lab', test.lab],
            ['Ordered on', formatDate(order.recordedDate)],
          ]}
        />
      </Box>
      <Typography sx={labSectionTitleSx}>Patient Instructions</Typography>
      <Typography sx={labBodyTextSx}>{order.instructions}</Typography>
    </>
  );
}

/**
 * One order opened: step through its tests with the arrows, each shown as the
 * lab's report or the requisition that went out.
 */
export default function LabOrderDetail({ order, patient, initialView = 'report', uploadDisabled, onUpload, onViewResult, onBack }: {
  /** Which tab it opens on — the row menu's View Report / View Requisition. */
  initialView?: View;
  order: LabOrder;
  patient: ChartPatient;
  uploadDisabled: boolean;
  onUpload: () => void;
  onViewResult: (row: DocumentRow) => void;
  onBack: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [view, setView] = useState<View>(initialView);
  const [zoom, setZoom] = useState(1);
  const test = order.tests[index] as LabOrderTest | undefined;
  const step = (by: number) => setZoom((z) => Math.min(2, Math.max(0.5, Math.round((z + by) * 100) / 100)));

  return (
    <Box sx={labDetailSx}>
      <Box data-no-print>
        <CustomButton variant="text" size="sm" icon={<ChevronLeftIcon sx={{ fontSize: 16 }} />} onClick={onBack}>
          All Lab Orders
        </CustomButton>
      </Box>

      <Box sx={labDetailNavSx}>
        {/* A result uploaded without an order has no tests to step through. */}
        {test ? (
          <Box sx={labDetailTitleSx}>
            <IconButton size="small" aria-label="Previous test" disabled={index === 0} onClick={() => setIndex(index - 1)} data-no-print>
              <ChevronLeftIcon />
            </IconButton>
            <Typography component="h3" sx={labDetailNameSx}>
              {test.name}
            </Typography>
            <IconButton size="small" aria-label="Next test" disabled={index === order.tests.length - 1} onClick={() => setIndex(index + 1)} data-no-print>
              <ChevronRightIcon />
            </IconButton>
            <Typography sx={labDetailCountSx}>
              Test {index + 1} of {order.tests.length} · {order.name}
            </Typography>
          </Box>
        ) : (
          <Box sx={{ ...labDetailTitleSx, gap: 1 }}>
            <Typography component="h3" sx={labDetailNameSx}>{order.name}</Typography>
            <Typography sx={labDetailCountSx}>Uploaded without lab order</Typography>
          </Box>
        )}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }} data-no-print>
          {test && (
            <Tabs value={view} onChange={(_, next: View) => setView(next)} sx={labDetailTabsSx} aria-label="Lab order view">
              <Tab value="report" label="Report" />
              <Tab value="requisition" label="Requisition" />
            </Tabs>
          )}
          {!order.standalone && <UploadResultButton hasResult={false} disabled={uploadDisabled} onClick={onUpload} />}
        </Box>
      </Box>

      <Box sx={labDetailCardSx}>
        {test && (
          <Box sx={{ zoom }}>
            {view === 'report' ? <Report test={test} patient={patient} /> : <Requisition order={order} test={test} patient={patient} />}
          </Box>
        )}
        {/* The whole order's uploaded results, below whichever test is shown. */}
        <Typography sx={{ ...labSectionTitleSx, mt: test ? 2 : 0, mb: 1 }}>Uploaded Results</Typography>
        {order.results.length === 0 ? (
          <OrderResult result={null} onView={onViewResult} />
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {order.results.map((result) => (
              <Box key={result.uuid}>
                <OrderResult result={result.document} onView={onViewResult} />
                <Typography sx={{ ...labSectionMetaSx, mt: 0.75 }}>
                  {[
                    `Recorded ${formatDate(result.recordedOn)} ${result.recordedTime}`,
                    result.labName,
                    result.reviewer && `Reviewed by ${result.reviewer}`,
                  ].filter(Boolean).join(' · ')}
                </Typography>
                {result.note && <Typography sx={{ ...labBodyTextSx, mt: 0.5, whiteSpace: 'pre-wrap' }}>{result.note}</Typography>}
              </Box>
            ))}
          </Box>
        )}
      </Box>

      <Box sx={labZoomSx} data-no-print>
        <IconButton size="small" aria-label="Zoom out" sx={labZoomButtonSx} onClick={() => step(-0.1)}>
          <RemoveIcon sx={{ fontSize: 14 }} />
        </IconButton>
        {Math.round(zoom * 100)}%
        <IconButton size="small" aria-label="Zoom in" sx={labZoomButtonSx} onClick={() => step(0.1)}>
          <AddIcon sx={{ fontSize: 14 }} />
        </IconButton>
      </Box>
    </Box>
  );
}
