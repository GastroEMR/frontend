import { useEffect, useEffectEvent, useState, type ComponentProps, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { Navigate, useSearchParams } from 'react-router-dom';
import { CustomButton, CustomSelect } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { formatDateTime } from '../../../lib/formatters';
import { getTasksRecallsListQueryKey, tasksRecallsList, tasksRecallsPartialUpdate } from '../../../sdk/tasks';
import PermissionGate from '../../auth/components/permission-gate';
import AgentWorking from '../../referrals/components/agent-working';
import { TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { agentScrollSx, headingSx, quietSx, titleSx } from '../../referrals/components/referral-fax-agent-styles';
import { visitCardSx, visitHeadSx } from '../../schedule/components/coverage-run-styles';
import { isSetupStep } from '../constants/recall-outreach';
import { LIST_BUILT, MISSED } from '../data/recall-outreach-data';
import { batchSize, OUTREACH_PATIENTS, useRecallOutreach } from '../hooks/use-recall-outreach';
import RecallOutreachBatch from './recall-outreach-batch';
import RecallOutreachPatient from './recall-outreach-patient';
import RecallOutreachSetup from './recall-outreach-setup';
import { barSx, barTextSx, outreachSx, outreachTableSx, typeSelectSx } from './recall-outreach-styles';
import AgentModeNote from '../../settings/components/agent-mode-note';

/** The open outreach screen, in the URL so Back returns to the one before: a setup step, `batch`, or a patient's id. */
export const OUTREACH_PARAM = 'outreach';

const ALL_TYPES = 'all';
const TYPES = [...new Set(OUTREACH_PATIENTS.flatMap(({ recalls }) => recalls.map(({ type }) => type)))].sort();
/** Missed visits are not recalls, so they are one more choice after the recall types. */
const HAS_MISSED = OUTREACH_PATIENTS.some(({ missed }) => missed);

const PREPARE_STEPS = [
  'Finding overdue recalls',
  'Finding missed visits with no new time',
  'Checking who already has a visit booked',
  'Checking who can be texted',
  'Checking opt-outs and provider notes',
  'Checking the message limit for each patient',
  'Finding the PCP on each chart',
  'Preparing the recall notice',
];

/** The agent at work, where its result will be. */
function Working({ name, onBack, ...work }: { name: string; onBack: () => void } & ComponentProps<typeof AgentWorking>) {
  return (
    <Box sx={{ ...visitCardSx, height: '100%' } as never}>
      <Box sx={visitHeadSx}>
        <CustomButton variant="outline" sx={buttonMd} onClick={onBack}>Back to recalls</CustomButton>
        <Typography component="h2" sx={titleSx}>{name}</Typography>
        <Box sx={{ ml: 'auto', flex: 'none' }}><TonePill tone="neutral" label="Simulated" /></Box>
      </Box>
      <Box sx={agentScrollSx}><AgentWorking {...work} /></Box>
    </Box>
  );
}

/**
 * Recall outreach: the agent's list above the recalls (`children`), the setup of a batch, and its progress. The list is
 * the overdue recalls and the missed visits that still have no new time: one batch, so nobody gets two messages.
 * A design on sample recalls (`data/recall-outreach-data.ts`): approving here changes these screens only.
 */
export default function RecallOutreach({ children, onSuccess }: { children: ReactNode; onSuccess: (message: string) => void }) {
  const run = useRecallOutreach();
  const { state, set, batch } = run;
  const [params, setParams] = useSearchParams();
  const view = params.get(OUTREACH_PARAM);
  // The batch is approved and the agent is sending it.
  const [sending, setSending] = useState(false);
  const queryClient = useQueryClient();
  /** On the sample data the recalls table shows the texts that just went out, as the real sends would stamp them on the server. */
  const stampTexted = async () => {
    const refs = batch.texted.flatMap(({ recalls }) => recalls.map(({ ref }) => ref));
    const { data } = await tasksRecallsList({ page_size: 100 });
    const stamp = { last_contacted_at: dayjs().toISOString(), last_contacted_via: 'text' };
    await Promise.all(data.results.filter(({ reference }) => refs.includes(reference)).map(({ uuid }) => tasksRecallsPartialUpdate(uuid, stamp as never)));
    await queryClient.invalidateQueries({ queryKey: getTasksRecallsListQueryKey() });
  };
  // The agent started this batch alone, from Settings: the table catches up the first time it is on screen.
  const catchUp = useEffectEvent(() => { set({ stamped: true }); void stampTexted().catch(() => undefined); });
  const unstamped = Boolean(state.alone && !state.stamped);
  useEffect(() => { if (unstamped) catchUp(); }, [unstamped]);
  const show = (next?: string, replace = false) => setParams({ tab: 'recalls', ...(next ? { [OUTREACH_PARAM]: next } : {}) }, { replace });

  if (view) {
    const setup = isSetupStep(view);
    const patient = batch.contacted.find(({ id }) => id === view);
    if (setup && !state.approvedAt && !state.prepared) {
      return <Working name="New outreach" onBack={() => show()} title="Preparing the list" steps={PREPARE_STEPS} onDone={() => set({ prepared: true })} />;
    }
    if (setup && !state.approvedAt) {
      return (
        <RecallOutreachSetup
          run={run}
          step={view}
          onStep={show}
          onBack={() => show()}
          onApprove={() => {
            run.approve();
            void stampTexted().catch(() => undefined);
            setSending(true);
            show('batch', true);
          }}
        />
      );
    }
    if (state.approvedAt && patient) return <RecallOutreachPatient patient={patient} run={run} onBack={() => show('batch')} />;
    if (state.approvedAt && view === 'batch' && sending) {
      return (
        <Working
          name="Outreach batch"
          onBack={() => show()}
          title="Starting the outreach"
          steps={[
            ...batch.texted.map(({ name }) => `Texting the recall notice to ${name}`),
            ...batch.faxed.map(({ name, pcp }) => `Faxing the recall notice to ${pcp?.name}, the PCP of ${name}`),
            ...batch.called.map(({ name }) => `Creating a call task for ${name}`),
          ]}
          pace={500}
          onDone={() => {
            setSending(false);
            onSuccess('Outreach batch approved and started.');
          }}
        />
      );
    }
    if (state.approvedAt && view === 'batch') return <RecallOutreachBatch run={run} onOpen={show} onBack={() => show()} />;
    // A refresh starts the sample over, so an old link has no batch to open.
    return <Navigate to={state.approvedAt ? `?tab=recalls&${OUTREACH_PARAM}=batch` : '?tab=recalls'} replace />;
  }

  return (
    <Box sx={outreachSx}>
      <Box component="section" aria-label="Recall outreach agent" sx={barSx}>
        <Box sx={barTextSx}>
          <Typography component="h2" sx={headingSx}>{state.approvedAt ? 'Recall outreach batch' : HAS_MISSED ? 'Overdue recalls and missed visits, ready to review' : 'Overdue recalls, ready to review'}</Typography>
          <Typography sx={quietSx}>
            {state.approvedAt
              ? `${state.alone ? 'The agent started a batch on its own' : 'You approved a batch'} for ${batch.contacted.length} patients on ${formatDateTime(state.approvedAt)}.${state.alone && !state.looked ? ' Nobody has looked at it yet.' : ''}`
              : `The agent built this list on ${LIST_BUILT} at 06:00 AM and builds a new one every week. Nothing is sent until you approve. The batch is every overdue recall of the type chosen here${HAS_MISSED ? ', and every missed visit that still has no new time' : ''}: the table's filters only change what you see.`}
          </Typography>
        </Box>
        <TonePill tone="neutral" label="Simulated" />
        <AgentModeNote agent="recall" name="The recall agent" alone="It starts each weekly batch itself, with the wording the practice already approved, for patients the contact rules do not leave out, up to the daily limit." still="In this demo a batch bigger than the limit waits for staff." />
        {state.approvedAt ? (
          <CustomButton sx={buttonMd} onClick={() => show('batch')}>Open the batch</CustomButton>
        ) : (
          <>
            <Box sx={typeSelectSx}>
              <CustomSelect
                name="outreach-type"
                ariaLabel="Due for"
                placeholder={HAS_MISSED ? 'All recalls and missed visits' : 'All recall types'}
                height={38}
                fontSize="14px"
                enableDeselect={false}
                searchable={false}
                value={state.type || ALL_TYPES}
                items={[{ value: ALL_TYPES, label: HAS_MISSED ? 'All recalls and missed visits' : 'All recall types' }, ...[...TYPES, ...(HAS_MISSED ? [MISSED] : [])].map((type) => ({ value: type, label: type }))]}
                onChange={({ target }) => set({ type: target.value === ALL_TYPES ? '' : target.value, off: {}, prepared: false })}
              />
            </Box>
            <PermissionGate permission="tasks.generate_recall_letters">
              <CustomButton sx={buttonMd} onClick={() => show('patients')}>
                {`Start outreach for ${batchSize(batch)}`}
              </CustomButton>
            </PermissionGate>
          </>
        )}
      </Box>
      <Box sx={outreachTableSx}>{children}</Box>
    </Box>
  );
}
