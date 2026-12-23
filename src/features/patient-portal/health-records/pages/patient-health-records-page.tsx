import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import { Clip, CustomButton, DataTable, Paginator, PillTabs, type DataTableColumn } from '../../../../components/common';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import { downloadCsv, toCsv, type CsvColumn } from '../../../../lib/csv';
import { formatDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import type { ClinicalMedication, PatientAllergy, PatientMedication } from '../../../../sdk/schemas';
import PortalTag, { type PortalTagTone } from '../../components/portal-tag';
import {
  fetchAllAllergies,
  fetchAllCurrentMedications,
  fetchAllPastMedications,
  usePortalHealthRecords,
  type HealthRecordsTab,
  type MedicationScope,
} from '../hooks/use-portal-health-records';

const TABS = [
  { value: 'medications', label: 'Medications' },
  { value: 'allergies', label: 'Allergies' },
] as const;

const orBlank = (iso: string | null | undefined) => (iso ? formatDate(iso) : '');

// One list per tab, shared by the table and the CSV so the two never disagree.
const ALLERGY_CSV: CsvColumn<PatientAllergy>[] = [
  { header: 'Allergies', value: (row) => row.allergen },
  { header: 'Type', value: (row) => row.allergy_type },
  { header: 'Reaction', value: (row) => row.reaction },
  { header: 'Severity', value: (row) => row.severity },
  { header: 'Onset Date', value: (row) => orBlank(row.onset_date) },
  { header: 'Recorded Date', value: (row) => orBlank(row.created_at) },
  { header: 'Recorded By', value: (row) => row.created_by_name },
  { header: 'Note', value: (row) => row.note ?? '' },
];

// The provider chart's severity colours (KAN-2059).
const SEVERITY_TONE: Record<string, PortalTagTone> = { Mild: 'info', Moderate: 'warning', Severe: 'negative' };

// Free text is one line, cut with … and shown whole on hover, so a long entry cannot stretch the table (KAN-2059).
const clip = (maxWidth: number, text: (row: PatientAllergy) => string | undefined) => (row: PatientAllergy) => {
  const value = text(row);
  return value ? <Clip text={value} maxWidth={maxWidth} /> : '—';
};
const ALLERGY_RENDER: Record<string, DataTableColumn<PatientAllergy>['render']> = {
  Allergies: clip(160, (row) => row.allergen),
  Type: clip(120, (row) => row.allergy_type),
  Reaction: clip(140, (row) => row.reaction),
  Severity: (row) => (row.severity ? <PortalTag label={row.severity} tone={SEVERITY_TONE[row.severity] ?? 'neutral'} /> : '—'),
  Note: clip(140, (row) => row.note),
};

// ponytail: the chart keeps no pharmacy or stop record, so those columns read '—'
// until a medication-list table exists and the portal reads it instead.
const notRecorded = () => '';

// Current is the chart's Active list (KAN-2519): the triage list, infusion and open procedure doses.
const CURRENT_MEDICATION_CSV: CsvColumn<ClinicalMedication>[] = [
  { header: 'Medication', value: (row) => row.name },
  { header: 'Dose', value: (row) => row.dose },
  { header: 'Schedule', value: (row) => row.frequency },
  { header: 'Source', value: (row) => [row.phase, row.visit_type].filter(Boolean).join(' · ') },
  { header: 'Prescriber', value: (row) => row.recorded_by },
  { header: 'Pharmacy', value: notRecorded },
  { header: 'Start Date', value: (row) => orBlank(row.visit_date) },
];

const PAST_MEDICATION_CSV: CsvColumn<PatientMedication>[] = [
  { header: 'Medication', value: (row) => row.name },
  { header: 'Dose', value: (row) => row.dose },
  { header: 'Schedule', value: notRecorded },
  { header: 'Source', value: (row) => row.procedure },
  { header: 'Prescriber', value: notRecorded },
  { header: 'Pharmacy', value: notRecorded },
  { header: 'Start Date', value: (row) => orBlank(row.given_on) },
  { header: 'End Date', value: notRecorded },
  { header: 'Reason Stopped', value: notRecorded },
  { header: 'Stopped By', value: notRecorded },
];

const SCOPES = [
  { value: 'active', label: 'Current Medications' },
  { value: 'past', label: 'Past Medications' },
] as const;

const toColumns = <T,>(csv: CsvColumn<T>[]): DataTableColumn<T>[] =>
  csv.map((column) => ({ id: column.header, label: column.header, render: (row) => column.value(row) || '—' }));

const ALLERGY_COLUMNS = toColumns(ALLERGY_CSV).map((column) => ({ ...column, render: ALLERGY_RENDER[column.id] ?? column.render }));
const CURRENT_MEDICATION_COLUMNS = toColumns(CURRENT_MEDICATION_CSV);
const PAST_MEDICATION_COLUMNS = toColumns(PAST_MEDICATION_CSV);

/**
 * Health Records — what the patient takes, and what they cannot be given.
 * Read-only: the practice records both on the chart.
 */
export default function PatientHealthRecordsPage() {
  const [tab, setTab] = useState<HealthRecordsTab>('medications');
  const [scope, setScope] = useState<MedicationScope>('active');
  const [downloading, setDownloading] = useState(false);
  const { showError, snackbar } = useSnackbar();
  const { allergies, currentMedications, pastMedications, count, isLoading, isError, page, rowsPerPage, goToPage, setRowsPerPage } =
    usePortalHealthRecords(tab, scope);

  const download = () => {
    setDownloading(true);
    const done =
      tab === 'allergies'
        ? fetchAllAllergies().then((rows) => downloadCsv('allergies.csv', toCsv(rows, ALLERGY_CSV)))
        : scope === 'active'
          ? fetchAllCurrentMedications().then((rows) => downloadCsv('current-medications.csv', toCsv(rows, CURRENT_MEDICATION_CSV)))
          : fetchAllPastMedications().then((rows) => downloadCsv('past-medications.csv', toCsv(rows, PAST_MEDICATION_CSV)));
    done
      .catch((error) => showError(describeApiError(error, `Could not download your ${tab}.`)))
      .finally(() => setDownloading(false));
  };

  const scopeTabs = <PillTabs value={scope} options={SCOPES} onChange={setScope} ariaLabel="Medications" variant="segmented" />;
  const footer = (
    <Paginator
      page={page}
      totalPages={Math.ceil(count / rowsPerPage)}
      totalRecord={count}
      defaultSize={rowsPerPage}
      onPageChange={(_, next) => goToPage(next)}
      onRecordsPerPageChange={setRowsPerPage}
    />
  );

  return (
    // Fills `main` so the table can pin its paginator to the bottom; the 360px
    // floor keeps a few rows visible on a short phone, where `main` scrolls instead.
    <Box sx={{ display: 'grid', gridTemplateRows: 'auto auto minmax(360px, 1fr)', gap: 2, height: '100%' }}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          // Stacked on a phone: the button sits on the right under the heading.
          alignItems: { xs: 'flex-end', sm: 'center' },
          justifyContent: 'space-between',
          gap: 1.5,
        }}
      >
        <Typography
          component="h1"
          sx={{ alignSelf: { xs: 'stretch', sm: 'auto' }, fontSize: { xs: 20, md: 23 }, fontWeight: 700, letterSpacing: '-0.015em', color: palette.text.primary }}
        >
          Health Records
        </Typography>
        <CustomButton
            variant="outline"
            icon={<FileDownloadOutlinedIcon sx={{ fontSize: 16 }} />}
            disabled={downloading || count === 0}
            onClick={download}
          >
            Download {tab === 'allergies' ? 'Allergies' : 'Medications'}
          </CustomButton>
      </Box>

      <Box>
        <PillTabs value={tab} options={TABS} onChange={setTab} ariaLabel="Health records" />
      </Box>

      {isError ? (
        <Typography sx={{ fontSize: 14, color: palette.negative.main }}>
          We couldn't load your {tab}. Please try again.
        </Typography>
      ) : tab === 'allergies' ? (
        <DataTable<PatientAllergy>
          key="allergies"
          columns={ALLERGY_COLUMNS}
          rows={allergies}
          getRowKey={(row) => row.uuid}
          loading={isLoading}
          minWidth={1040}
          fillHeight
          footer={footer}
          footerWhenEmpty
        />
      ) : scope === 'active' ? (
        <DataTable<ClinicalMedication>
          key="active"
          columns={CURRENT_MEDICATION_COLUMNS}
          rows={currentMedications}
          getRowKey={(row) => row.key}
          loading={isLoading}
          minWidth={840}
          header={scopeTabs}
          fillHeight
          footer={footer}
          footerWhenEmpty
        />
      ) : (
        <DataTable<PatientMedication>
          key="past"
          columns={PAST_MEDICATION_COLUMNS}
          rows={pastMedications}
          getRowKey={(row) => row.uuid}
          loading={isLoading}
          minWidth={1120}
          header={scopeTabs}
          fillHeight
          footer={footer}
          footerWhenEmpty
        />
      )}

      {snackbar}
    </Box>
  );
}
