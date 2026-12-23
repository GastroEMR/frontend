import { useState } from 'react';
import { Box } from '@mui/material';
import dayjs, { type Dayjs } from '../../../../lib/dayjs';
import { CardSkeleton, CustomSelect, DatePickerField, ListEmptyState, PillTabs } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import { useArList, useArSummary, type ArKind } from '../../hooks/use-ar';
import BillingTable, { BillingTableHeader } from '../billing-table';
import { BillingSearch } from '../billing-toolbar';
import ArChart from './ar-chart';
import { ageingColumns } from './ar-columns';
import ArListing from './ar-listing';
import { BUCKET_WIDTHS, summaryRows, toArRow, totalsRow, type ArRow, type BucketWidth } from './ar-management-data';

type ArView = 'summary' | ArKind;

const VIEWS = [
  { value: 'summary' as const, label: 'Summary' },
  { value: 'patient' as const, label: 'Patient' },
  { value: 'insurance' as const, label: 'Insurance' },
];

/** The same card edge the worklist tables wear, for the chart. */
const cardSx = {
  backgroundColor: palette.solid.white,
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '8px',
  boxShadow: '0 1px 2px rgba(16, 24, 40, 0.05)',
};

/* One height for the dates and the select (the picker runs 44px, the select ~40px).
   `&&` outranks the picker's own `!important` height. */
const FIELD_HEIGHT_SX = {
  '&& .MuiInputBase-root, && .MuiPickersInputBase-root': { height: '40px !important', minHeight: 40, boxSizing: 'border-box' },
  '&& .MuiPickersSectionList-root': { py: 0 },
};
const DATE_SX = { ...FIELD_HEIGHT_SX, width: { xs: 'calc(50% - 4px)', sm: 200 } };

/**
 * AR Management — what is still owed, aged as of a date. Summary charts the
 * two sides, Patient and Insurance list who owes it (largest debt first, the
 * whole-set total pinned on top), and a name drills into the open invoices or
 * unsettled claims behind its row. The server does the aging
 * (`/api/billing/ar/…`), so every view adds up the same documents.
 */
export default function ArManagement() {
  const [view, setView] = useState<ArView>('summary');
  const [width, setWidth] = useState<BucketWidth>(30);
  // Required: the day ageing is counted to. Emptied (the text deleted) it is null — nothing is
  // loaded and no figures show until a date is back, so the list never belongs to a date not shown.
  const [asOf, setAsOf] = useState<Dayjs | null>(dayjs());
  // The date filter: billed on or after From, up to As of. Cleared = everything.
  const [since, setSince] = useState<Dayjs | null>(null);
  const [search, setSearch] = useState('');
  const [drill, setDrill] = useState<{ kind: ArKind; uuid: string } | null>(null);

  const query = { asOf: asOf?.format('YYYY-MM-DD') ?? '', since: since?.format('YYYY-MM-DD') ?? '', width };
  const summary = useArSummary(query, !!asOf && view === 'summary' && !drill);
  const list = useArList(view === 'summary' ? 'patient' : view, query, search, !!asOf && view !== 'summary' && !drill);

  if (drill) {
    return <ArListing kind={drill.kind} uuid={drill.uuid} query={query} onBack={() => setDrill(null)} />;
  }

  const controls = (
    <>
      {view !== 'summary' && (
        <BillingSearch key={view} onSearch={setSearch} placeholder={view === 'patient' ? 'Search by Patient Name, ID' : 'Search by Payer Name, ID'} />
      )}
      {/* Phone: From and As of share one row, half each (8px gap); the select takes the next row. */}
      <Box sx={DATE_SX}>
        <DatePickerField
          name="since"
          label="From"
          value={since}
          maxDate={asOf ?? dayjs()}
          showClearIcon
          onChange={(next) => setSince(next?.isValid() ? next : null)}
        />
      </Box>
      <Box sx={DATE_SX}>
        <DatePickerField
          name="asOf"
          label="As of"
          value={asOf}
          minDate={since ?? undefined}
          maxDate={dayjs()}
          showClearIcon={false}
          hasError={!asOf}
          errorMessage="As of date is required."
          onChange={(next) => setAsOf(next?.isValid() ? next : null)}
        />
      </Box>
      <Box sx={{ ...FIELD_HEIGHT_SX, width: { xs: '100%', sm: 160 } }}>
        <CustomSelect
          name="bucketWidth"
          placeholder="Select"
          ariaLabel="Ageing column width"
          value={String(width)}
          items={BUCKET_WIDTHS.map((w) => ({ value: String(w), label: `${w}-Day Columns` }))}
          onChange={(e) => setWidth(Number(e.target.value) as BucketWidth)}
        />
      </Box>
    </>
  );
  const header = (
    <BillingTableHeader
      left={<PillTabs value={view} options={VIEWS} onChange={(next) => { setView(next); setSearch(''); }} ariaLabel="AR view" variant="segmented" />}
      right={controls}
    />
  );

  if (view === 'summary') {
    const series = summaryRows(summary.data?.data);
    return (
      <Box sx={cardSx}>
        <Box sx={{ px: 2, py: 1.5 }}>{header}</Box>
        <Box sx={{ px: 2, pb: 3 }}>
          {!asOf ? <ListEmptyState icon="event" title="Choose an As of date" text="Ageing is counted to the As of date. Pick one to see what is owed." />
            : summary.isLoading ? <CardSkeleton fields={6} />
            : since && !series.patient.total && !series.insurance.total
              ? <ListEmptyState icon="search_off" title="No results found" text="Nothing is owed on documents billed in this date range. Clear the From date to see everything." />
              : <ArChart labels={series.labels} width={width} patient={series.patient} insurance={series.insurance} />}
        </Box>
      </Box>
    );
  }

  const isPatient = view === 'patient';
  // No As of date: the previous date's page (kept as placeholder data) must not show under an empty box.
  const data = asOf ? list.data : undefined;
  const labels = data?.labels ?? [];
  return (
    <BillingTable<ArRow>
      key={view}
      ariaLabel={isPatient ? 'Patient AR ageing' : 'Insurance AR ageing'}
      columns={ageingColumns({
        idLabel: isPatient ? 'Patient ID' : 'Payer ID',
        nameLabel: isPatient ? 'Patient Name' : 'Payer Name',
        bucketLabels: labels,
        avatar: isPatient,
        onOpen: (r) => setDrill({ kind: view, uuid: r.id }),
      })}
      rows={(data?.results ?? []).map(toArRow)}
      pinnedRow={data?.results.length ? totalsRow(data.totals, labels.length) : undefined}
      getRowKey={(r) => r.id}
      header={header}
      minWidth={1300}
      searched={search.trim() !== ''}
      filtered={!!since || !asOf}
      paging={list.paging}
      loading={!!asOf && list.isLoading}
      error={!!asOf && list.isError}
    />
  );
}
