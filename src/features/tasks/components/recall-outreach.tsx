import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { Navigate, useSearchParams } from 'react-router-dom';
import { CustomButton, CustomSelect } from '../../../components/common';
import { formatDateTime } from '../../../lib/formatters';
import PermissionGate from '../../auth/components/permission-gate';
import { TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { headingSx, quietSx } from '../../referrals/components/referral-fax-agent-styles';
import { isSetupStep } from '../constants/recall-outreach';
import { LIST_BUILT } from '../data/recall-outreach-data';
import { OUTREACH_PATIENTS, useRecallOutreach } from '../hooks/use-recall-outreach';
import RecallOutreachBatch from './recall-outreach-batch';
import RecallOutreachPatient from './recall-outreach-patient';
import RecallOutreachSetup from './recall-outreach-setup';
import { barSx, barTextSx, outreachSx, outreachTableSx, typeSelectSx } from './recall-outreach-styles';

/** The open outreach screen, in the URL so Back returns to the one before: a setup step, `batch`, or a patient's id. */
export const OUTREACH_PARAM = 'outreach';

const ALL_TYPES = 'all';
const TYPES = [...new Set(OUTREACH_PATIENTS.flatMap(({ recalls }) => recalls.map(({ type }) => type)))].sort();

/**
 * Recall outreach: the agent's overdue list above the recalls (`children`), the setup of a batch, and its progress.
 * A design on sample recalls (`data/recall-outreach-data.ts`): approving here changes these screens only.
 */
export default function RecallOutreach({ children, onSuccess }: { children: ReactNode; onSuccess: (message: string) => void }) {
  const run = useRecallOutreach();
  const { state, set, batch } = run;
  const [params, setParams] = useSearchParams();
  const view = params.get(OUTREACH_PARAM);
  const show = (next?: string, replace = false) => setParams({ tab: 'recalls', ...(next ? { [OUTREACH_PARAM]: next } : {}) }, { replace });

  if (view) {
    const setup = isSetupStep(view);
    const patient = batch.contacted.find(({ id }) => id === view);
    if (setup && !state.approvedAt) {
      return (
        <RecallOutreachSetup
          run={run}
          step={view}
          onStep={show}
          onBack={() => show()}
          onApprove={() => {
            run.approve();
            show('batch', true);
            onSuccess('Outreach batch approved.');
          }}
        />
      );
    }
    if (state.approvedAt && patient) return <RecallOutreachPatient patient={patient} run={run} onBack={() => show('batch')} />;
    if (state.approvedAt && view === 'batch') return <RecallOutreachBatch run={run} onOpen={show} onBack={() => show()} />;
    // A refresh starts the sample over, so an old link has no batch to open.
    return <Navigate to={state.approvedAt ? `?tab=recalls&${OUTREACH_PARAM}=batch` : '?tab=recalls'} replace />;
  }

  return (
    <Box sx={outreachSx}>
      <Box component="section" aria-label="Recall outreach agent" sx={barSx}>
        <Box sx={barTextSx}>
          <Typography component="h2" sx={headingSx}>{state.approvedAt ? 'Recall outreach is running' : 'Overdue recalls, ready to review'}</Typography>
          <Typography sx={quietSx}>
            {state.approvedAt
              ? `You approved a batch for ${batch.contacted.length} patients on ${formatDateTime(state.approvedAt)}.`
              : `The agent built this list on ${LIST_BUILT} at 06:00 AM and builds a new one every week. Nothing is sent until you approve.`}
          </Typography>
        </Box>
        <TonePill tone="neutral" label="Simulated" />
        {state.approvedAt ? (
          <CustomButton sx={buttonMd} onClick={() => show('batch')}>Open the batch</CustomButton>
        ) : (
          <>
            <Box sx={typeSelectSx}>
              <CustomSelect
                name="outreach-type"
                ariaLabel="Due for"
                placeholder="All recall types"
                height={38}
                fontSize="14px"
                enableDeselect={false}
                searchable={false}
                value={state.type || ALL_TYPES}
                items={[{ value: ALL_TYPES, label: 'All recall types' }, ...TYPES.map((type) => ({ value: type, label: type }))]}
                onChange={({ target }) => set({ type: target.value === ALL_TYPES ? '' : target.value, off: {} })}
              />
            </Box>
            <PermissionGate permission="tasks.generate_recall_letters">
              <CustomButton sx={buttonMd} onClick={() => show('patients')}>
                {`Start outreach for ${batch.recallCount} ${batch.recallCount === 1 ? 'recall' : 'recalls'}`}
              </CustomButton>
            </PermissionGate>
          </>
        )}
      </Box>
      <Box sx={outreachTableSx}>{children}</Box>
    </Box>
  );
}
