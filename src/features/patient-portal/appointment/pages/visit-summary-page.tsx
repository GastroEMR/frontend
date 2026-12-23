import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import dayjs from '../../../../lib/dayjs';
import { Link as RouterLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Box, Link, Skeleton, Typography } from '@mui/material';
import { CustomButton, MaterialSymbol } from '../../../../components/common';
import { usePatientPortalAppointmentsSummaryRetrieve } from '../../../../sdk/patient-portal-appointments';
import type { PortalAppointment } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { noteValues, signerLabel, toVisitNoteTemplate, type VisitNoteValue } from '../../../encounters';
import { usePatientProfile } from '../../profile/hooks/use-patient-profile';
import { sectionTitleSx } from '../components/appointment-styles';
import VisitSummaryBody from '../components/visit-summary-body';
import VisitSummaryPrintSheet from '../components/visit-summary-print-sheet';
import { buildVisitSummary, VISIT_DETAIL_SOURCES, type BandCell } from '../utils/visit-summary';
import { DATE_FORMAT, DATETIME_FORMAT } from '../../../../lib/formatters';

const PAST_LIST = '/patient/appointment';

const visitDateTime = (a: PortalAppointment) =>
  `${dayjs(a.start_datetime).format(DATETIME_FORMAT)}${a.duration_minutes ? ` (${a.duration_minutes} Mins)` : ''}`;

/** The note's own facts that are not in the appointment: Referring Physician(s), Nurse(s), Staff — when the clinician filled them. */
function noteDetailCells(fields: { key: string; label: string; source?: string }[], values: Record<string, VisitNoteValue>): BandCell[] {
  return fields
    .filter((field) => VISIT_DETAIL_SOURCES.has(field.source ?? ''))
    .map((field) => ({ label: field.label, value: values[field.key] }))
    .filter((cell): cell is BandCell => typeof cell.value === 'string' && cell.value.trim() !== '');
}

/**
 * Visit Summary — one completed visit, as the design's patient-facing page lays it out
 * (fadel-gastro-ehr patient/visit-summary): Visit Details, then the signed note's answers grouped
 * into the design's sections. Reached from Past Appointment → View Visit Summary; only what the
 * signed note and the signed procedure reports hold is shown.
 */
export default function VisitSummaryPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const backTo = `${PAST_LIST}${from ?? ''}`;
  const uuid = params.get('appointment') ?? '';
  const summary = usePatientPortalAppointmentsSummaryRetrieve({ appointment: uuid }, { query: { enabled: Boolean(uuid), retry: false } });
  const { profile } = usePatientProfile();
  const [exporting, setExporting] = useState<'print' | 'download' | null>(null);
  const [exportFailed, setExportFailed] = useState(false);

  const data = summary.data?.status === 200 ? summary.data.data : null;
  const appointment = data?.appointment ?? null;
  const note = data?.note ?? null;
  const { template, values } = useMemo(() => {
    if (!note) return { template: null, values: {} as Record<string, VisitNoteValue> };
    const shaped = toVisitNoteTemplate(note.template, new Map(note.catalog.map((field) => [field.key, field])));
    return { template: shaped, values: noteValues(shaped, (note.answers ?? {}) as Record<string, VisitNoteValue>) };
  }, [note]);
  const cards = useMemo(() => buildVisitSummary(template, values, data?.procedures ?? []), [template, values, data?.procedures]);

  const exportPdf = (mode: 'print' | 'download') => {
    setExportFailed(false);
    setExporting(mode);
  };

  const back = (
    <Link component={RouterLink} to={backTo} underline="hover" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontSize: 14, color: palette.text.secondary }}>
      <MaterialSymbol name="chevron_left" size={18} /> Past appointments
    </Link>
  );

  if (summary.isLoading) {
    return (
      <Box sx={{ display: 'grid', gap: 2 }}>
        {back}
        <Skeleton variant="rounded" height={48} width={280} />
        <Skeleton variant="rounded" height={180} />
        <Skeleton variant="rounded" height={260} />
      </Box>
    );
  }

  if (!appointment) {
    // Not one of the record's completed visits (cancelled, upcoming, someone else's) or a stale link.
    return (
      <Box sx={{ display: 'grid', gap: 2, justifyItems: 'start' }}>
        {back}
        <Typography component="h1" sx={sectionTitleSx}>No visit summary</Typography>
        <Typography sx={{ fontSize: 15, color: palette.text.secondary }}>
          We couldn't find a summary for that visit. Only completed visits have one, and the link may be out of date.
        </Typography>
        <CustomButton variant="outline" onClick={() => navigate(backTo)}>Back to past appointments</CustomButton>
      </Box>
    );
  }

  const fields = template ? template.sections.flatMap((section) => section.fields) : [];
  const details: BandCell[] = [
    { label: 'Date & Time', value: visitDateTime(appointment) },
    { label: 'Provider', value: appointment.provider.name },
    { label: 'Visit Mode', value: appointment.visit_mode === 'telehealth' ? 'Virtual' : 'In-Person' },
    { label: 'Location', value: appointment.location_address || appointment.location?.name || '—' },
    ...(note?.signed_name ? [{ label: 'Summary written by', value: signerLabel(note.signed_name, note.signer_role) }] : []),
    ...(note?.signed_at ? [{ label: 'Published', value: dayjs(note.signed_at).format(DATE_FORMAT) }] : []),
    ...noteDetailCells(fields, values),
    ...(appointment.reason ? [{ label: 'Reason For Visit', value: appointment.reason, full: true }] : []),
  ];

  return (
    <Box sx={{ display: 'grid', gap: 2, pb: 2 }}>
      {back}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1.5 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h1" sx={{ ...sectionTitleSx, fontSize: { xs: 22, md: 24 } }}>Visit Summary</Typography>
          {appointment.reason && <Typography sx={{ mt: 0.5, fontSize: 15, color: palette.text.secondary }}>{appointment.reason}</Typography>}
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="print" size={16} />} disabled={exporting !== null} onClick={() => exportPdf('print')}>
            {exporting === 'print' ? 'Preparing…' : 'Print'}
          </CustomButton>
          <CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="download" size={16} />} disabled={exporting !== null} onClick={() => exportPdf('download')}>
            {exporting === 'download' ? 'Downloading…' : 'Download'}
          </CustomButton>
        </Box>
      </Box>
      {exportFailed && (
        <Typography role="alert" sx={{ fontSize: 14, color: palette.negative.main }}>We couldn't create the PDF. Please try again.</Typography>
      )}

      <Box sx={{ display: 'grid', gap: 2 }}>
        <VisitSummaryBody details={details} cards={cards} phone={appointment.location_phone} />
      </Box>

      {exporting && createPortal(
        // Off-screen rather than hidden: `elementToPdf` measures real layout, which `display: none` has not.
        <Box aria-hidden sx={{ position: 'fixed', left: '-10000px', top: 0 }}>
          <VisitSummaryPrintSheet
            details={details}
            cards={cards}
            phone={appointment.location_phone}
            patient={profile}
            startDatetime={appointment.start_datetime}
            mode={exporting}
            onDone={(ok) => { setExporting(null); setExportFailed(!ok); }}
          />
        </Box>,
        document.body,
      )}
    </Box>
  );
}
