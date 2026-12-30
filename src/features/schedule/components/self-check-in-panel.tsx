import { useEffect, useEffectEvent, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { Link, useSearchParams } from 'react-router-dom';
import { CustomButton, DataTable, MaterialSymbol, PillTabs, type DataTableColumn } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { DATE_FORMAT, TIME_FORMAT } from '../../../lib/formatters';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { headingSx, quietSx } from '../../referrals/components/referral-fax-agent-styles';
import { DESK_STAFF, FORMS, type CheckInVisit } from '../data/self-check-in-data';
import { CHECK_INS, LIST, SELF_CHECK_IN_BADGE, statusOf, useSelfCheckIn, type SelfCheckInStatus } from '../hooks/use-self-check-in';
import { noteSx, visitHeadSx } from './coverage-run-styles';
import AgentModeNote from '../../settings/components/agent-mode-note';
import SelfCheckInVisit from './self-check-in-visit';

type View = 'all' | Exclude<SelfCheckInStatus, 'done'>;
const VIEWS: { value: View; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'help', label: 'Needs front desk' },
  { value: 'unsent', label: 'Link not sent' },
  { value: 'approve', label: 'New card' },
  { value: 'alone', label: 'Replaced by agent' },
  { value: 'arrived', label: 'Arrived' },
  { value: 'here', label: 'Says they are here' },
  { value: 'ready', label: 'Done at home' },
  { value: 'waiting', label: 'Link sent' },
];

/** The open visit, in the URL so Back returns to the list. */
const VISIT_PARAM = 'visit';
const LOAD_MS = 900;

/**
 * Self check-in: today's visits with how far each patient got by themselves. A design on sample visits
 * (`data/self-check-in-data.ts`): what is done here, or on the patient page, changes these two screens only.
 */
export default function SelfCheckInPanel({ searchTerm, onSuccess }: { searchTerm: string; onSuccess: (message: string) => void }) {
  const run = useSelfCheckIn();
  const [view, setView] = useState<View>('all');
  const [params, setParams] = useSearchParams();
  const open = CHECK_INS.find(({ id }) => id === params.get(VISIT_PARAM));
  const show = (id?: string) => setParams((current) => {
    if (id) current.set(VISIT_PARAM, id); else current.delete(VISIT_PARAM);
    return current;
  });

  const loading = !run.state.opened[LIST];
  const loaded = useEffectEvent(() => run.open(LIST));
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => loaded(), LOAD_MS);
    return () => clearTimeout(timer);
  }, [loading]);

  if (open) return <SelfCheckInVisit key={open.id} visit={open} run={run} onBack={() => show()} onSuccess={onSuccess} />;

  const status = (visit: CheckInVisit) => statusOf(visit, run.progressOf(visit));
  const rows = CHECK_INS.filter((visit) => (view === 'all' || status(visit) === view)
    && `${visit.first} ${visit.last} ${visit.mrn}`.toLowerCase().includes(searchTerm.toLowerCase()));

  const columns: DataTableColumn<CheckInVisit>[] = [
    { id: 'time', label: 'Time', width: '9%', render: ({ time }) => dayjs(`2000-01-01T${time}`).format(TIME_FORMAT) },
    {
      id: 'patient', label: 'Patient', width: '19%',
      render: (visit) => (
        <>
          <Box
            component="button"
            type="button"
            onClick={(event) => { event.stopPropagation(); show(visit.id); }}
            sx={{ p: 0, border: 0, background: 'none', font: 'inherit', fontWeight: 600, color: 'primary.main', cursor: 'pointer', textAlign: 'left' }}
          >
            {visit.first} {visit.last}
          </Box>
          <Box sx={quietSx}>MRN {visit.mrn}</Box>
          {visit.later ? <Box sx={quietSx}>{visit.later}</Box> : null}
        </>
      ),
    },
    { id: 'type', label: 'Visit', width: '19%', render: (visit) => <>{visit.type}<Box sx={quietSx}>{visit.location}</Box></> },
    { id: 'from', label: 'Checked in by', width: '13%', render: (visit) => { const progress = run.progressOf(visit); return progress.helped ? DESK_STAFF : ({ link: 'Phone link', tablet: 'Kiosk', none: '—' })[progress.from ?? 'none']; } },
    { id: 'forms', label: 'Forms signed', width: '11%', render: (visit) => `${run.progressOf(visit).signed?.length ?? 0} of ${FORMS.length}` },
    { id: 'copay', label: 'Copay', width: '10%', render: (visit) => <>{({ paid: 'Paid', desk: 'Pay at desk', none: '—' })[run.progressOf(visit).copay ?? 'none']}{visit.balance ? <Box sx={quietSx}>Balance {visit.balance} {run.progressOf(visit).balancePaid ? 'paid' : 'due'}</Box> : null}</> },
    { id: 'status', label: 'Agent', width: '19%', render: (visit) => <AgentPill {...SELF_CHECK_IN_BADGE[status(visit)]} /> },
  ];

  return (
    <DataTable<CheckInVisit>
      ariaLabel="Self check-in"
      columns={columns}
      rows={rows}
      loading={loading}
      getRowKey={(visit) => visit.id}
      onRowClick={(visit) => show(visit.id)}
      tableLayout="fixed"
      minWidth={1000}
      fillHeight
      searched={Boolean(searchTerm)}
      filtered={view !== 'all'}
      header={
        <Box sx={{ display: 'grid', gap: 1 }}>
          <Box sx={{ ...visitHeadSx, p: 0, borderBottom: 0 } as never}>
            <Box sx={{ flex: '1 1 320px' }}>
              <Typography component="h2" sx={headingSx}>Today, {dayjs().format(DATE_FORMAT)}</Typography>
              <Typography sx={quietSx}>Patients check in at home from a link, or on the lobby tablet. The agent shows the copay, flags any balance on the account, marks them Arrived and stops when a person is needed.</Typography>
            </Box>
            <TonePill tone="neutral" label="Simulated" />
            <Link to="/self-check-in"><CustomButton variant="outline" sx={buttonMd}>Open the tablet</CustomButton></Link>
            <PillTabs value={view} options={VIEWS} onChange={setView} ariaLabel="Self check-in views" />
            <AgentModeNote agent="check-in" name="The check-in agent" alone="It replaces the insurance on file from a new card only when the plan confirms the new policy is active." />
          </Box>
          {run.state.stranger ? (
            <Box sx={noteSx()} role="status">
              <MaterialSymbol name="warning" size={18} />
              <div>
                <strong>Someone at the tablet needs help.</strong>
                The tablet could not find their visit at {run.state.stranger} and asked them to see the front desk. It never says why, or whose name it knows.
              </div>
              <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.setStranger(true); onSuccess('Marked as helped.'); }}>I helped them</CustomButton>
            </Box>
          ) : null}
        </Box>
      }
    />
  );
}
