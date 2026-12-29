import { useEffect, useEffectEvent, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import { CustomButton, DataTable, PillTabs, type DataTableColumn } from '../../../components/common';
import { DATE_FORMAT } from '../../../lib/formatters';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { headingSx, progressSx, quietSx } from '../../referrals/components/referral-fax-agent-styles';
import { COVERAGE_BADGE } from '../constants/coverage-run';
import { clockOf, COVERAGE_DAY, type CoverageVisit } from '../data/coverage-run-data';
import { amountOf, COVERAGE_VISITS, coverageStatus, lastCheck, LIST, useCoverageRun, type CoverageStatus } from '../hooks/use-coverage-run';
import { COVER, visitHeadSx } from './coverage-run-styles';
import AgentModeNote from '../../settings/components/agent-mode-note';
import CoverageVisitDetail from './coverage-visit';

type View = 'all' | Exclude<CoverageStatus, 'changed' | 'dismissed' | 'withdrawn'>;
const VIEWS: { value: View; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'review', label: 'Needs approval' },
  { value: 'person', label: 'Needs a person' },
  { value: 'waiting', label: 'Waiting for payer' },
  { value: 'sent', label: 'Sent' },
  { value: 'alone', label: 'Sent by agent' },
];

/** The open visit, in the URL so Back returns to the list. */
const VISIT_PARAM = 'visit';

/** The simulated wait for the list, and for each payer's answer. */
const LOAD_MS = 900;
const ANSWER_MS = 350;
const TOTAL = COVERAGE_VISITS.length;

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

  const loading = !run.state.opened[LIST];
  const loaded = useEffectEvent(() => run.put('opened', LIST, true));
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => loaded(), LOAD_MS);
    return () => clearTimeout(timer);
  }, [loading]);

  // How many visits the agent has checked again so far; undefined when it is not checking.
  const [checked, setChecked] = useState<number>();
  const step = useEffectEvent((count: number) => {
    if (count < TOTAL) { setChecked(count + 1); return; }
    setChecked(undefined);
    const changed = run.state.checkedAt ? 0 : COVERAGE_VISITS.filter(({ recheck }) => recheck).length;
    run.checkedAgain();
    onSuccess(changed ? 'Coverage checked again. 1 sent estimate has a new amount and needs approval.' : 'Coverage checked again. Nothing changed.');
  });
  useEffect(() => {
    if (checked === undefined) return;
    const timer = setTimeout(() => step(checked), ANSWER_MS);
    return () => clearTimeout(timer);
  }, [checked]);
  // Without insurance on file there is no payer to ask.
  const checking = (visit: CoverageVisit) => checked !== undefined && visit.cover !== 'none' && COVERAGE_VISITS.indexOf(visit) >= checked;

  if (open) return <CoverageVisitDetail key={open.id} visit={open} run={run} onBack={() => show()} onSuccess={onSuccess} />;

  const statusOf = (visit: CoverageVisit) => coverageStatus(visit, run.state);
  const inView = (visit: CoverageVisit, id: View) => id === 'all' || statusOf(visit) === id || (id === 'review' && statusOf(visit) === 'changed');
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
          {visit.later ? <Box sx={quietSx}>{visit.later}</Box> : null}
        </>
      ),
    },
    { id: 'type', label: 'Visit', width: '17%', render: (visit) => <>{visit.type}<Box sx={quietSx}>{visit.provider}</Box></> },
    {
      id: 'cover', label: 'Coverage', width: '18%',
      render: (visit) => <><Box sx={checking(visit) ? undefined : { fontWeight: 600, color: COVER[visit.cover].color }}>{checking(visit) ? 'Asking the payer' : COVER[visit.cover].label}</Box><Box sx={quietSx}>{visit.payer}</Box></>,
    },
    { id: 'amount', label: 'Patient estimate', width: '13%', align: 'right', render: (visit) => <strong>{(!checking(visit) && amountOf(visit, run.state)) || '—'}</strong> },
    { id: 'check', label: 'To check', width: '15%', render: (visit) => (checking(visit) ? '—' : visit.askFigures && amountOf(visit, run.state) ? 'Figures typed in by you' : visit.check) },
    { id: 'status', label: 'Agent', width: '13%', render: (visit) => (checking(visit) ? <AgentPill tone="info" label="Checking" /> : <AgentPill {...COVERAGE_BADGE[statusOf(visit)]} />) },
  ];

  return (
    <DataTable<CoverageVisit>
      ariaLabel="Coverage run"
      columns={columns}
      rows={rows}
      loading={loading}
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
            {checked === undefined ? (
              <Typography sx={quietSx}>
                The agent checked coverage for {TOTAL} visits on {lastCheck(run.state)}. It checks again the day before. A dash means there is no amount to show yet.
              </Typography>
            ) : (
              <>
                <Typography role="status" sx={quietSx}>Checking coverage again: {checked} of {TOTAL} visits</Typography>
                <Box sx={[progressSx(checked / TOTAL), { mt: '6px', maxWidth: 420 }] as never} aria-hidden />
              </>
            )}
          </Box>
          <CustomButton variant="outline" sx={buttonMd} loading={checked !== undefined} disabled={loading} onClick={() => setChecked(0)}>
            {checked === undefined ? 'Check all again' : 'Checking'}
          </CustomButton>
          <PillTabs
            value={view}
            options={VIEWS.map(({ value, label }) => ({ value, label: `${label} (${COVERAGE_VISITS.filter((visit) => inView(visit, value)).length})` }))}
            onChange={setView}
            ariaLabel="Coverage run views"
          />
          <TonePill tone="neutral" label="Simulated" />
          <AgentModeNote agent="insurance" name="The insurance agent" alone="It sends an estimate with no approval when the plan answered and every amount is known. The rest still comes to a person." />
        </Box>
      }
    />
  );
}
