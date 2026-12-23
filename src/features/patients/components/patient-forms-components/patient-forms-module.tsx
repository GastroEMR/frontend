import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { Box, Button, CircularProgress, Typography } from '@mui/material';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import TaskAltOutlinedIcon from '@mui/icons-material/TaskAltOutlined';
import SendOutlinedIcon from '@mui/icons-material/SendOutlined';
import TabletMacOutlinedIcon from '@mui/icons-material/TabletMacOutlined';
import {
  CustomButton,
  DataTable,
  documentLinkSx,
  type DataTableColumn,
} from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import { formatDate } from '../../../../lib/formatters';
import { getKioskLock } from '../../../../lib/kiosk-lock';
import type { PatientInterview } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { INTERVIEW_TONE, subjectOf, usePatientInterview } from '../../hooks/use-patient-interview';
import type { ChartPatient } from '../../types';
import PatientToneChip from '../patient-add-components/patient-tone-chip';
import { ModuleFrame } from '../patient-chart-components/chart-primitives';
import InterviewPrintSheet from '../patient-chart-components/interview-print-sheet';
import InterviewKioskFlow from './interview-kiosk-flow';
import PatientInterviewFormDrawer from './patient-interview-form-drawer';
import PatientInterviewReviewDialog from './patient-interview-review-dialog';
import { useItemGate, useKioskAccess } from '../../../auth/hooks/use-permissions';
import PermissionGate from '../../../auth/components/permission-gate';

/** One row of the Forms list. One form exists today; the row shape is the list's. */
interface FormRow {
  uuid: string;
  name: string;
  kind: string;
  status: PatientInterview['status'];
  statusLabel: string;
  sent: string;
  /** "Submitted 09-17-2026 · Dana Ward", "Reviewed …", or "—". */
  progress: string;
  interview: PatientInterview;
}

const toRow = (interview: PatientInterview): FormRow => ({
  uuid: interview.uuid,
  name: 'Patient Interview Form',
  kind: 'Intake Form',
  status: interview.status,
  statusLabel: interview.status_display,
  sent: formatDate(interview.created_at),
  progress: interview.reviewed_at
    ? `Reviewed ${formatDate(interview.reviewed_at)} · ${interview.reviewed_by_name}`
    : interview.submitted_at
      ? `Submitted ${formatDate(interview.submitted_at)}${interview.entered_from_paper ? ' · from paper' : interview.signed_name ? ` · ${interview.signed_name}` : ''}`
      : '—',
  interview,
});

type Pending = { kind: 'open' | 'review'; row: FormRow } | null;

/**
 * Forms tab: every form on the chart, one row each, like Documents.
 *
 * A row opens in a drawer — read-only once the patient has signed, editable
 * while it is still with them — and the kebab carries the rest: review and
 * print. Nothing is sent or reviewed without a click that says so. One form
 * exists today; the list is the shape the next one lands in.
 */
export default function PatientFormsModule({ patient }: { patient: ChartPatient }) {
  const gate = useItemGate();
  const { showSuccess, showError, snackbar } = useSnackbar();
  const { interview, isLoading, send, review, enterFromPaper, saveDraft, submitFromKiosk, isSaving } =
    usePatientInterview(patient.uuid);
  // Kiosk mode: this device turned to the patient (no email → no portal). A
  // reload while the patient has it reopens their screen, not the chart.
  const kioskAccess = useKioskAccess();
  const { pathname } = useLocation();
  const [kiosk, setKiosk] = useState(() => getKioskLock() === pathname);
  const [pending, setPending] = useState<Pending>(null);
  // Truthy while a PDF is being built off-screen for this chart's form — see
  // the hidden `InterviewPrintSheet` mount below.
  const [printing, setPrinting] = useState(false);

  const rows = interview ? [toRow(interview)] : [];

  const run = (action: () => Promise<unknown>, done: string, failed: string) =>
    action()
      .then(() => {
        showSuccess(done);
        setPending(null);
      })
      .catch((error) => showError(describeApiError(error, failed)));

  const open = (row: FormRow) => setPending({ kind: 'open', row });

  const columns: DataTableColumn<FormRow>[] = [
    {
      id: 'name',
      label: 'Form',
      width: '30%',
      render: (row) => (
        <Button variant="text" disableRipple sx={documentLinkSx} onClick={() => open(row)}>
          {row.name}
        </Button>
      ),
    },
    { id: 'kind', label: 'Type', width: '12%', render: (row) => row.kind },
    {
      id: 'status',
      label: 'Status',
      width: '14%',
      align: 'center',
      render: (row) => <PatientToneChip label={row.statusLabel} tone={INTERVIEW_TONE[row.status]} />,
    },
    { id: 'sent', label: 'Sent', width: '14%', render: (row) => row.sent },
    {
      id: 'progress',
      label: 'Progress',
      width: '22%',
      render: (row) => (
        <Typography sx={{ fontSize: 14, color: palette.text.primary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {row.progress}
        </Typography>
      ),
    },
    {
      id: 'actions',
      label: 'Action',
      width: '8%',
      align: 'center',
      render: (row) => {
        const locked = row.status === 'SUBMITTED' || row.status === 'REVIEWED';
        return (
          <ActionMenu
            ariaLabel={`Actions for ${row.name}`}
            items={[
              locked
                ? { label: 'View', icon: <VisibilityOutlinedIcon />, onClick: () => open(row) }
                : gate({ label: 'Fill in', icon: <EditOutlinedIcon />, onClick: () => open(row), disabled: patient.locked }, 'chart.send_form'),
              ...(!locked && kioskAccess
                ? [gate({ label: 'Fill in kiosk mode', icon: <TabletMacOutlinedIcon />, onClick: () => setKiosk(true), disabled: patient.locked }, 'chart.send_form')]
                : []),
              ...(row.status === 'SUBMITTED'
                ? [gate({ label: 'Mark reviewed', icon: <TaskAltOutlinedIcon />, onClick: () => setPending({ kind: 'review', row }), disabled: patient.locked }, 'chart.send_form')]
                : []),
              {
                label: 'Print',
                icon: printing ? <CircularProgress size={16} /> : <PrintOutlinedIcon />,
                disabled: printing,
                // No navigation, no new tab: the sheet below builds the PDF
                // off-screen and hands it straight to the system print
                // dialog — the desk never leaves the Forms tab.
                onClick: () => setPrinting(true),
              },
            ]}
          />
        );
      },
    },
  ];

  return (
    <ModuleFrame
      title="Forms"
      actions={
        !interview && !isLoading && (
          <PermissionGate permission="chart.send_form">
            <CustomButton
              size="sm"
              icon={<SendOutlinedIcon sx={{ fontSize: 16 }} />}
              onClick={() => run(send, 'Interview form sent.', 'Could not send the form.')}
              loading={isSaving}
              disabled={patient.locked}
            >
              Send interview form
            </CustomButton>
          </PermissionGate>
        )
      }
    >
      <DataTable<FormRow>
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.uuid}
        loading={isLoading}
        minWidth={720}
        tableLayout="fixed"
      />

      {kiosk && interview && (
        <InterviewKioskFlow
          interview={interview}
          subject={subjectOf(patient)}
          onSubmit={submitFromKiosk}
          onSaveDraft={saveDraft}
          onFinished={() => { setKiosk(false); showSuccess('Interview form submitted. Review it from the Forms tab.'); }}
          onExit={(saved) => { setKiosk(false); if (saved) showSuccess('Kiosk mode closed. The answers were saved as a draft.'); }}
        />
      )}
      {pending?.kind === 'open' && (
        <PatientInterviewFormDrawer
          key={pending.row.uuid}
          interview={pending.row.interview}
          patientUuid={patient.uuid}
          subject={subjectOf(patient)}
          isSaving={isSaving}
          onClose={() => setPending(null)}
          onSave={(answers, signature, signedName) =>
            run(() => enterFromPaper(answers, signature, signedName), 'Interview form saved and reviewed.', 'Could not save the form.')
          }
          onSaveDraft={(answers, signature, signedName) =>
            run(() => saveDraft(answers, signature, signedName), 'Draft saved.', 'Could not save the draft.')
          }
        />
      )}
      {pending?.kind === 'review' && (
        <PatientInterviewReviewDialog
          patientUuid={patient.uuid}
          isSaving={isSaving}
          onClose={() => setPending(null)}
          onConfirm={(accept) => run(() => review(accept), 'Interview form reviewed.', 'Could not review the form.')}
        />
      )}
      {printing &&
        createPortal(
          // Off-screen, not `display: none` — `elementToPdf` measures real
          // layout, which a hidden element has none of.
          <Box sx={{ position: 'fixed', left: '-10000px', top: 0 }}>
            <InterviewPrintSheet
              uuid={patient.uuid}
              onDone={(ok) => {
                setPrinting(false);
                if (!ok) showError('Could not generate the PDF. Please try again.');
              }}
            />
          </Box>,
          document.body,
        )}
      <Box>{snackbar}</Box>
    </ModuleFrame>
  );
}
