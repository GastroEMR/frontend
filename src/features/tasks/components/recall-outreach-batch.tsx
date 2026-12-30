import { useState } from 'react';
import { Box, Typography, useMediaQuery, type Theme } from '@mui/material';
import { CustomButton, DataTable, MaterialSymbol, PillTabs, type DataTableColumn } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { formatDateTime } from '../../../lib/formatters';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { quietSx, textSx, titleSx } from '../../referrals/components/referral-fax-agent-styles';
import { visitHeadSx } from '../../schedule/components/coverage-run-styles';
import AgentLookedAt from '../../settings/components/agent-looked-at';
import { OUTREACH_BADGE } from '../constants/recall-outreach';
import { CALL_DAY, SAMPLE_DAYS, SECOND_TEXT_DAY, shownDay, type OutreachStatus } from '../data/recall-outreach-data';
import { progressOf, type RecallOutreachRun } from '../hooks/use-recall-outreach';
import Figures from './recall-outreach-figures';
import { linkSx, urgentSx } from './recall-outreach-styles';

/** The simulated wait for the batch on another sample date. */
const MOVE_MS = 900;

const STOP = 'Stop this batch';

const ORDER = Object.keys(OUTREACH_BADGE) as OutreachStatus[];

function nextLine(day: number, halted: boolean): string {
  if (halted) return 'You stopped this batch. No more texts go out. Call tasks stay open.';
  if (day >= CALL_DAY) return 'Both texts have gone out. Only the call tasks are left.';
  return day >= SECOND_TEXT_DAY
    ? `Next: call tasks on ${shownDay(CALL_DAY)} for patients who have not booked.`
    : `Next: the recall notice a second time by text on ${shownDay(SECOND_TEXT_DAY)}, to patients who have not booked.`;
}

/** An approved batch: who booked, who needs a person, and what goes out next. */
export default function RecallOutreachBatch({ run, onOpen, onBack }: { run: RecallOutreachRun; onOpen: (id: string) => void; onBack: () => void }) {
  const { state, set, batch } = run;
  const { day, halted } = state;
  const [moving, setMoving] = useState<number>();
  const moveTo = (next: number) => {
    setMoving(next);
    setTimeout(() => {
      set({ day: next });
      setMoving(undefined);
    }, MOVE_MS);
  };
  // On a phone the header alone fills the screen, so the batch scrolls as one instead of only its rows.
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'));
  const rows = batch.contacted
    .map((patient) => ({ patient, now: progressOf(patient, state) }))
    .sort((a, b) => ORDER.indexOf(a.now.status) - ORDER.indexOf(b.now.status));
  const count = (...statuses: OutreachStatus[]) => rows.filter(({ now }) => statuses.includes(now.status)).length;
  const urgent = rows.find(({ now }) => now.status === 'person')?.patient;

  const columns: DataTableColumn<(typeof rows)[number]>[] = [
    {
      id: 'patient', label: 'Patient', width: '19%',
      render: ({ patient }) => (
        <>
          <Box component="button" type="button" onClick={(event) => { event.stopPropagation(); onOpen(patient.id); }} sx={linkSx}>{patient.name}</Box>
          <Box sx={quietSx}>MRN {patient.mrn}</Box>
          {patient.later ? <Box sx={quietSx}>{patient.later}</Box> : null}
        </>
      ),
    },
    { id: 'type', label: 'Due for', width: '23%', render: ({ patient: { recalls, missed } }) => (recalls.length > 1 ? `${recalls.length} recalls` : recalls[0]?.type ?? `Missed ${missed?.visit.toLowerCase()}`) },
    { id: 'provider', label: 'Provider', width: '15%', render: ({ patient }) => patient.recalls[0]?.provider ?? patient.missed?.provider },
    { id: 'step', label: 'Last step', width: '11%', render: ({ now }) => now.step },
    { id: 'latest', label: 'Latest', width: '19%', render: ({ now }) => now.latest },
    { id: 'status', label: 'Agent', width: '13%', render: ({ now }) => <AgentPill {...OUTREACH_BADGE[now.status]} /> },
  ];

  return (
    <Box sx={{ height: '100%', overflowY: wide ? 'visible' : 'auto' }}>
      <DataTable
        ariaLabel="Outreach batch"
        columns={columns}
        rows={rows}
        loading={moving !== undefined}
        getRowKey={({ patient }) => patient.id}
        onRowClick={({ patient }) => onOpen(patient.id)}
        tableLayout="fixed"
        minWidth={1080}
        fillHeight={wide}
        header={
          <Box sx={{ display: 'grid', gap: '12px' }}>
            <Box sx={{ ...visitHeadSx, p: 0, borderBottom: 0 } as never}>
              <CustomButton variant="outline" sx={buttonMd} onClick={onBack}>Back to recalls</CustomButton>
              <Typography component="h2" sx={titleSx}>Outreach batch</Typography>
              <TonePill tone="neutral" label="Simulated" />
              <Box component="span" sx={{ ...quietSx, flex: '1 1 260px' } as never}>{state.alone ? 'The agent started it on its own on' : 'You approved it on'} {formatDateTime(state.approvedAt)}</Box>
              {/* A stopped batch does not move on, so there is no later day to show. */}
              {halted ? null : (
                <>
                  <Box component="span" sx={quietSx}>Sample date</Box>
                  <PillTabs value={String(moving ?? day)} options={SAMPLE_DAYS.map((offset) => ({ value: String(offset), label: shownDay(offset) }))} onChange={(value) => moveTo(Number(value))} ariaLabel="Sample date" />
                </>
              )}
            </Box>
            {state.alone && !halted && day < CALL_DAY ? <AgentLookedAt at={state.looked} undo={STOP} onLook={() => set({ looked: dayjs().toISOString() })} /> : null}
            {urgent ? (
              <Box sx={urgentSx} role="status">
                <MaterialSymbol name="warning" size={18} />
                <div><strong>{urgent.name} wrote back. {state.taken ? 'You have the nurse task.' : 'The agent has not answered.'}</strong> Nurse task due by 09:15 AM.</div>
                <CustomButton variant="outline" sx={buttonMd} onClick={() => onOpen(urgent.id)}>Open patient</CustomButton>
              </Box>
            ) : null}
            <Figures
              items={[
                [`${count('booked')} of ${rows.length}`, 'booked'],
                [count('person'), count('person') === 1 ? 'needs a person' : 'need a person'],
                [count('call'), count('call') === 1 ? 'call task open' : 'call tasks open'],
                [count('sent', 'waiting'), 'texted, no booking yet'],
                [count('out', 'closed'), 'opted out or closed'],
                [batch.faxed.length, 'faxed to the PCP'],
                [batch.noPcp.length, 'no PCP on file'],
              ]}
            />
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 12px' }}>
              <Typography sx={{ ...textSx, flex: '1 1 300px' } as never}>{moving === undefined ? nextLine(day, halted) : `Loading what the agent has done by ${shownDay(moving)}`}</Typography>
              {halted ? <CustomButton sx={buttonMd} onClick={() => set({ halted: false })}>Restart this batch</CustomButton> : null}
              {!halted && day < CALL_DAY ? <CustomButton variant="outline" sx={buttonMd} onClick={() => set({ halted: true })}>{STOP}</CustomButton> : null}
            </Box>
          </Box>
        }
      />
    </Box>
  );
}
