import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { DataTable, PillTabs, type DataTableColumn } from '../../../components/common';
import { palette } from '../../../theme/palette';
import { TonePill } from '../../referrals/components/referral-badges';
import { REPORTS } from '../constants/report-catalogue';
import { CONVERSION_PERIODS, SAMPLE_CONVERSION, conversionOf, conversionTotal, type ConversionPeriod, type ConversionRow } from '../data/referral-conversion-data';
import { GLENWOOD_CONNECTED, GLENWOOD_NOTE } from '../data/report-schedules-data';
import ReportHeaderActions from './report-header-actions';

const quietSx = { fontSize: 13, color: palette.neutral['60'] };
const scheduleLink = <Box component={Link} to="/reports/scheduled" sx={{ fontWeight: 600, color: palette.primary.main }}>Scheduled Reports</Box>;

const COLUMNS: DataTableColumn<ConversionRow>[] = [
  { id: 'provider', label: 'Referring Provider', width: '28%', render: (row) => row.provider },
  { id: 'practice', label: 'Practice', width: '30%', render: (row) => row.practice },
  { id: 'received', label: 'Referrals Received', width: '14%', render: (row) => row.received },
  { id: 'scheduled', label: 'Scheduled', width: '14%', render: (row) => row.scheduled },
  { id: 'rate', label: 'Conversion', width: '14%', render: (row) => conversionOf(row) },
];

/** Referral conversion by referring provider: received, scheduled and the rate. A design on sample rows. */
export function ReferralConversionReport() {
  const [period, setPeriod] = useState<ConversionPeriod>('Previous month');
  const rows = SAMPLE_CONVERSION[period];
  const total = conversionTotal(rows);
  return (
    <>
      <ReportHeaderActions>
        <TonePill tone="neutral" label="Simulated" />
        <PillTabs value={period} options={CONVERSION_PERIODS.map((value) => ({ value, label: value }))} onChange={(value) => setPeriod(value as ConversionPeriod)} ariaLabel="Period" />
      </ReportHeaderActions>
      <Typography sx={{ ...quietSx, mb: 1.5 }}>
        Referrals received from each referring provider, how many were scheduled, and the conversion rate. Runs on the EMR&apos;s own data. Send it every week or every month from {scheduleLink}.
      </Typography>
      <DataTable columns={COLUMNS} rows={rows} getRowKey={(row) => row.provider} ariaLabel="Referral conversion by referring provider" minWidth={760} />
      <Typography sx={{ mt: 1.5, fontSize: 14, fontWeight: 600, color: palette.neutral['80'] }}>
        Total: {total.received} received, {total.scheduled} scheduled, {conversionOf(total)} conversion
      </Typography>
    </>
  );
}

/** A billing or claim report that is pulled from the billing software. Nothing to show until Glenwood is connected. */
export function GlenwoodReport({ id }: { id: string }) {
  const label = REPORTS.find((entry) => entry.id === id)?.label ?? id;
  return (
    <>
      <ReportHeaderActions>
        <TonePill tone="neutral" label="Simulated" />
      </ReportHeaderActions>
      <Box sx={{ display: 'grid', gap: 1, justifyItems: 'start', maxWidth: 640 }}>
        <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, color: palette.neutral['80'] }}>{label}</Typography>
        <TonePill tone={GLENWOOD_CONNECTED ? 'success' : 'warning'} label={GLENWOOD_CONNECTED ? 'Glenwood connected' : GLENWOOD_NOTE} />
        <Typography sx={{ fontSize: 14, color: palette.neutral['80'] }}>
          Data source: Billing software (Glenwood). Billing stays with the billing company, and this report is pulled from Glenwood.
        </Typography>
        <Typography sx={quietSx}>
          Glenwood is not connected yet, so there is nothing to show. A schedule for this report can be saved in {scheduleLink} now. It runs once the connection is there.
        </Typography>
      </Box>
    </>
  );
}
