import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import { DataTable, PillTabs, type DataTableColumn } from '../../../components/common';
import { DATE_FORMAT } from '../../../lib/formatters';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { headingSx, quietSx } from '../../referrals/components/referral-fax-agent-styles';
import { COVERAGE_BADGE } from '../constants/coverage-run';
import { CHECKED_ON, clockOf, COVERAGE_DAY, type CoverageVisit } from '../data/coverage-run-data';
import { amountOf, COVERAGE_VISITS, coverageStatus, useCoverageRun, type CoverageStatus } from '../hooks/use-coverage-run';
import { COVER, visitHeadSx } from './coverage-run-styles';
import CoverageVisitDetail from './coverage-visit';

type View = 'all' | Exclude<CoverageStatus, 'dismissed'>;
const VIEWS: { value: View; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'review', label: 'Needs approval' },
  { value: 'person', label: 'Needs a person' },
  { value: 'waiting', label: 'Waiting for payer' },
  { value: 'sent', label: 'Sent' },
];

/** The open visit, in the URL so Back returns to the list. */
const VISIT_PARAM = 'visit';

/**
 * Coverage run: a day's visits with what the insurance agent found, opened one
 * by one to approve the estimate. A design on sample visits
 * (`data/coverage-run-data.ts`): approving here changes this screen only.
 */
export default function CoverageRunPanel({ searchTerm, onSuccess }: { searchTerm: string; onSuccess: (message: string) => void }) {
  const run = useCoverageRun();
  const [view, setView] = useState<View>('all');
  const [params, setParams] = useSearchParams();
  const open = COVERAGE_VISITS.find(({ id }) => id === params.get(VISIT_PARAM));
  const show = (id?: string) => setParams((current) => {
    if (id) current.set(VISIT_PARAM, id); else current.delete(VISIT_PARAM);
    return current;
  });

  if (open) return <CoverageVisitDetail key={open.id} visit={open} run={run} onBack={() => show()} onSuccess={onSuccess} />;

  const statusOf = (visit: CoverageVisit) => coverageStatus(visit, run.state);
  const inView = (visit: CoverageVisit, id: View) => id === 'all' || statusOf(visit) === id;
  const rows = COVERAGE_VISITS.filter((visit) => inView(visit, view)
    && `${visit.name} ${visit.mrn} ${visit.provider}`.toLowerCase().includes(searchTerm.toLowerCase()));

  const columns: DataTableColumn<CoverageVisit>[] = [
    { id: 'time', label: 'Time', width: '8%', render: clockOf },
    {
      id: 'patient', label: 'Patient', width: '16%',
      render: (visit) => (
        <>
          <Box
            component="button"
            type="button"
            onClick={(event) => { event.stopPropagation(); show(visit.id); }}
            sx={{ p: 0, border: 0, background: 'none', font: 'inherit', fontWeight: 600, color: 'primary.main', cursor: 'pointer', textAlign: 'left' }}
          >
            {visit.name}
          </Box>
          <Box sx={quietSx}>MRN {visit.mrn}</Box>
        </>
      ),
    },
    { id: 'type', label: 'Visit', width: '17%', render: (visit) => <>{visit.type}<Box sx={quietSx}>{visit.provider}</Box></> },
    {
      id: 'cover', label: 'Coverage', width: '18%',
      render: (visit) => <><Box sx={{ fontWeight: 600, color: COVER[visit.cover].color }}>{COVER[visit.cover].label}</Box><Box sx={quietSx}>{visit.payer}</Box></>,
    },
    { id: 'amount', label: 'Patient estimate', width: '13%', align: 'right', render: (visit) => <strong>{amountOf(visit, run.state) || '—'}</strong> },
    { id: 'check', label: 'To check', width: '15%', render: (visit) => (visit.askFigures && amountOf(visit, run.state) ? 'Figures typed in by you' : visit.check) },
    { id: 'status', label: 'Agent', width: '13%', render: (visit) => <AgentPill {...COVERAGE_BADGE[statusOf(visit)]} /> },
  ];

  return (
    <DataTable<CoverageVisit>
      ariaLabel="Coverage run"
      columns={columns}
      rows={rows}
      getRowKey={(visit) => visit.id}
      onRowClick={(visit) => show(visit.id)}
      tableLayout="fixed"
      minWidth={1080}
      fillHeight
      searched={Boolean(searchTerm)}
      filtered={view !== 'all'}
      header={
        <Box sx={{ ...visitHeadSx, p: 0, borderBottom: 0 } as never}>
          <Box sx={{ flex: '1 1 340px' }}>
            <Typography component="h2" sx={headingSx}>{COVERAGE_DAY.format(`dddd, ${DATE_FORMAT}`)}</Typography>
            <Typography sx={quietSx}>
              The agent checked coverage for {COVERAGE_VISITS.length} visits on {CHECKED_ON} at 06:00 AM. It checks again the day before. A dash means there is no amount to show yet.
            </Typography>
          </Box>
          <PillTabs
            value={view}
            options={VIEWS.map(({ value, label }) => ({ value, label: `${label} (${COVERAGE_VISITS.filter((visit) => inView(visit, value)).length})` }))}
            onChange={setView}
            ariaLabel="Coverage run views"
          />
          <TonePill tone="neutral" label="Simulated" />
        </Box>
      }
    />
  );
}
