import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import {
  CardSkeleton,
  CustomDialog,
  DataTable,
  ListEmptyState,
  MaterialSymbol,
  PillTabs,
  type DataTableColumn,
} from '../../../../components/common';
import { formatDate, formatDateTime } from '../../../../lib/formatters';
import type { EligibilityCheckResponse, EligibilityStatusEnum, EstimateEligibility } from '../../../../sdk/schemas';
import SettingsToneChip, { type ChipTone } from '../../../settings/components/settings-tone-chip';
import { codeLabel, groupBenefits, moneyOrNA, type BenefitGroup, type BenefitLevel, type BenefitNetwork, type BenefitRow } from './eligibility-benefits';
import {
  errorTextSx,
  factGridSx,
  filtersSx,
  headerMetaSx,
  mismatchSx,
  mutedTextSx,
  onFileNoteSx,
  reportSx,
  sectionSx,
  sectionTitleSx,
  statusLineSx,
  summaryValueSx,
  tableTitleSx,
  tileBigSx,
  tileGridSx,
  tileRowSx,
  tileSx,
  tileTitleSx,
} from './eligibility-styles';

const STATUS: Record<EligibilityStatusEnum, { label: string; tone: ChipTone }> = {
  active: { label: 'Active', tone: 'positive' },
  inactive: { label: 'Inactive', tone: 'negative' },
  no_coverage: { label: 'No coverage', tone: 'neutral' },
  error: { label: 'Error', tone: 'warning' },
};

export function EligibilityStatusChip({ status }: { status: EligibilityStatusEnum }) {
  return <SettingsToneChip label={STATUS[status].label} tone={STATUS[status].tone} />;
}

/** The chip, when it was checked, and the one note an on-file or failed answer needs. */
export function EligibilityStatusLine({ check }: { check: Pick<EstimateEligibility, 'status' | 'source' | 'checked_at' | 'error_message'> }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box sx={statusLineSx}>
        <EligibilityStatusChip status={check.status} />
        <Typography sx={mutedTextSx}>Checked {formatDateTime(check.checked_at)}</Typography>
      </Box>
      {check.source === 'on_file' && (
        <Box role="note" sx={onFileNoteSx}>
          <MaterialSymbol name="info" size={16} />
          Policy on file — not checked with the payer
        </Box>
      )}
      {check.status === 'error' && check.error_message && <Typography sx={errorTextSx}>{check.error_message}</Typography>}
    </Box>
  );
}

const NETWORKS = [
  { value: 'in', label: 'In-Network' },
  { value: 'out', label: 'Out-of-Network' },
] as const;
const LEVELS = [
  { value: 'IND', label: 'Individual' },
  { value: 'FAM', label: 'Family' },
] as const;
const TABLES: { group: Exclude<BenefitGroup, 'other'>; title: string }[] = [
  { group: 'copay', title: 'Copay' },
  { group: 'coinsurance', title: 'Coinsurance' },
  { group: 'deductible', title: 'Deductible' },
  { group: 'oop', title: 'Out-of-pocket' },
];
const COLUMNS: DataTableColumn<BenefitRow>[] = [
  { id: 'service', label: 'Service', width: '34%', render: (row) => row.service },
  { id: 'period', label: 'Period', width: '16%', render: (row) => row.period || '—' },
  { id: 'value', label: 'Amount', width: '14%', render: (row) => row.value },
  { id: 'notes', label: 'Information', width: '36%', render: (row) => row.notes || '—' },
];

const dates = (start: string | null, end: string | null) =>
  start || end ? `${start ? formatDate(start) : 'N/A'} → ${end ? formatDate(end) : 'N/A'}` : '—';

/** `payer`: what the payer returned when it differs from the value on file — shown under it as a warning. */
function Fact({ label, value, payer }: { label: string; value: React.ReactNode; payer?: string }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={mutedTextSx}>{label}</Typography>
      <Typography component="div" sx={summaryValueSx}>{value || '—'}</Typography>
      {payer && (
        <Box role="alert" sx={mismatchSx}>
          <MaterialSymbol name="warning" size={16} />
          Payer returned {payer} — does not match insurance on file
        </Box>
      )}
    </Box>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Box component="section" sx={sectionSx}>
      <Typography sx={sectionTitleSx}>{title}</Typography>
      {children}
    </Box>
  );
}

/** A tile: one big figure, or labelled rows (Total / Remaining). */
function Tile({ title, big, rows }: { title: string; big?: string; rows?: [string, string][] }) {
  return (
    <Box sx={tileSx}>
      <Typography sx={tileTitleSx}>{title}</Typography>
      {big !== undefined && <Typography sx={tileBigSx}>{big}</Typography>}
      {rows?.map(([label, value]) => (
        <Box key={label} sx={tileRowSx}>
          <span>{label}</span>
          <Box component="span" sx={{ fontWeight: 600, color: 'text.primary' }}>{value}</Box>
        </Box>
      ))}
    </Box>
  );
}

function Result({ check }: { check: EligibilityCheckResponse }) {
  const [network, setNetwork] = useState<BenefitNetwork>('in');
  const [level, setLevel] = useState<BenefitLevel>('IND');
  const groups = groupBenefits(check.benefits, { network, level });
  const { summary, insured } = check;
  const coveragePeriod = check.plan_begin || check.plan_end
    ? dates(check.plan_begin, check.plan_end)
    : dates(check.effective_start || null, check.effective_end || null);

  return (
    <Box sx={reportSx}>
      <EligibilityStatusLine check={check} />

      <Section title="Patient Information">
        <Box sx={factGridSx}>
          <Fact label="Patient Name" value={check.patient.name} />
          <Fact label="Date of Birth" value={check.patient.dob ? formatDate(check.patient.dob) : ''} />
          <Fact label="Subscriber Relationship" value={codeLabel(check.relationship)} />
          <Fact label="Insurance Type" value={codeLabel(check.coverage_order)} />
        </Box>
      </Section>

      <Section title="Insured Information">
        <Box sx={factGridSx}>
          <Fact label="Insured Name" value={insured.name} />
          <Fact label="Member ID" value={insured.member_id} />
          <Fact label="Date of Birth" value={insured.dob ? formatDate(insured.dob) : ''} payer={insured.payer_dob ? formatDate(insured.payer_dob) : ''} />
          <Fact label="Gender" value={insured.sex} />
          <Fact label="Relationship to Patient" value={codeLabel(check.relationship)} />
          <Fact label="Address" value={insured.address} />
          <Fact label="Group Number" value={insured.group_number} payer={insured.payer_group_number} />
          <Fact label="Coverage Period" value={coveragePeriod} />
        </Box>
      </Section>

      <Section title="Carrier Information">
        <Box sx={factGridSx}>
          <Fact label="Carrier Name" value={check.payer} />
          <Fact label="Payer ID" value={check.payer_id} />
          <Fact label="Payer Type" value={check.payer_type} />
        </Box>
      </Section>

      <Section title="Coverage Details">
        <Box sx={factGridSx}>
          <Fact label="Plan Name" value={check.plan_name || check.plan} />
          <Fact label="Member ID" value={check.member_id} />
          <Fact label="Group Number" value={insured.group_number} payer={insured.payer_group_number} />
          <Fact label="Group Name" value={check.group_name} />
          <Fact label="Coverage Period" value={coveragePeriod} />
          <Fact label="Service Date" value={formatDate(check.service_date)} />
        </Box>
      </Section>

      <Section title="Benefits Summary (In-Network, Individual)">
        <Box sx={tileGridSx}>
          <Tile title="Deductible" rows={[['Total', moneyOrNA(summary.deductible_total)], ['Remaining', moneyOrNA(summary.deductible_remaining)]]} />
          <Tile title="Copay" big={moneyOrNA(summary.copay)} />
          <Tile title="Co-insurance" big={summary.coinsurance_percent === null ? 'N/A' : `${Number(summary.coinsurance_percent)}%`} />
          <Tile title="Out of Pocket" rows={[['Total', moneyOrNA(summary.oop_total)], ['Remaining', moneyOrNA(summary.oop_remaining)]]} />
        </Box>
      </Section>

      <Section title="Plan Details">
        {check.benefits.length === 0 ? (
          <ListEmptyState
            icon="inbox"
            title="No benefit details"
            text={check.source === 'on_file'
              ? 'Copay, coinsurance and deductible come from the payer once Claim.MD is set up.'
              : 'The payer sent no benefit details for this policy.'}
          />
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={filtersSx}>
              <PillTabs value={network} options={NETWORKS} onChange={setNetwork} ariaLabel="Network" />
              <PillTabs value={level} options={LEVELS} onChange={setLevel} ariaLabel="Level" variant="segmented" />
            </Box>
            {TABLES.map(({ group, title }) => (
              <DataTable<BenefitRow>
                key={group}
                header={<Typography sx={tableTitleSx}>{title}</Typography>}
                columns={COLUMNS}
                rows={groups[group]}
                getRowKey={(row) => row.key}
                tableLayout="fixed"
                minWidth={560}
                filtered
              />
            ))}
          </Box>
        )}
      </Section>
    </Box>
  );
}

interface EligibilityResultDialogProps {
  open: boolean;
  /** Null while the payer is being asked. */
  check: EligibilityCheckResponse | null;
  onClose: () => void;
}

/** One eligibility answer: status, plan and dates, and the payer's copay / coinsurance / deductible / out-of-pocket. */
export default function EligibilityResultDialog({ open, check, onClose }: EligibilityResultDialogProps) {
  return (
    <CustomDialog
      open={open}
      onClose={onClose}
      closeOnEscape
      width={{ xs: '96vw', md: 900 }}
      title={
        <Box sx={headerMetaSx}>
          <span>Eligibility Report</span>
          {check && <EligibilityStatusChip status={check.status} />}
          {check && (
            <Typography component="span" sx={mutedTextSx}>
              {[check.coverage_order && `${codeLabel(check.coverage_order)} Insurance`, `Checked ${formatDate(check.checked_at)}`].filter(Boolean).join(' • ')}
            </Typography>
          )}
        </Box>
      }
    >
      {check ? (
        <Result key={check.uuid} check={check} />
      ) : (
        <Box>
          <CardSkeleton fields={3} />
          <CardSkeleton fields={4} />
        </Box>
      )}
    </CustomDialog>
  );
}
