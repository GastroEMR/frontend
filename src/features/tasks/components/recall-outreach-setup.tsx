import { TonePill } from '../../referrals/components/referral-badges';
import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import {
  CustomButton, CustomCheckbox, CustomLabel, CustomSelect, CustomTextArea, DataTable, MaterialSymbol, PillTabs, type DataTableColumn,
} from '../../../components/common';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import {
  agentBodySx, agentFootSx, agentPanelSx, agentScrollSx, boxSx, checkedSx, effectsSx, headingSx, quietSx, textSx, titleSx,
} from '../../referrals/components/referral-fax-agent-styles';
import { noteSx, visitCardSx, visitHeadSx } from '../../schedule/components/coverage-run-styles';
import { TEAMS, type Team } from '../../settings/data/ai-agents';
import { SETUP_STEPS, type SetupStep } from '../constants/recall-outreach';
import {
  CALL_DAY, CLINIC_TEXT, TEXT_GAPS, TEXT_LIMIT, FIRST_NAME, LEAVE_OUT_RULES, SECOND_TEXT_DAY, shownDay, type OutreachPatient,
} from '../data/recall-outreach-data';
import { batchSize, callReason, privateWord, textLock, type RecallOutreachRun } from '../hooks/use-recall-outreach';
import Figures from './recall-outreach-figures';
import { leftOutSx, noticeSx, outreachBodySx, reasonSx, typeSelectSx } from './recall-outreach-styles';

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Step 1: whom the agent would contact, and whom it leaves out and why. */
function Patients({ run, onNext }: { run: RecallOutreachRun; onNext: () => void }) {
  const { state, set, batch } = run;
  const [rules, setRules] = useState(false);
  const columns: DataTableColumn<OutreachPatient>[] = [
    {
      id: 'use', label: 'Use', width: 60,
      render: ({ id, name }) => <CustomCheckbox showText={false} aria-label={`Contact ${name}`} checked={!state.off[id]} onChange={(on) => set({ off: { ...state.off, [id]: !on } })} />,
    },
    { id: 'patient', label: 'Patient', width: '20%', render: ({ name, mrn, later }) => <><strong>{name}</strong><Box sx={quietSx}>MRN {mrn}</Box>{later ? <Box sx={quietSx}>{later}</Box> : null}</> },
    {
      id: 'type', label: 'Due for', width: '27%', cellSx: { whiteSpace: 'normal' },
      render: ({ recalls, missed }) => (
        <>
          {recalls.map(({ ref, type }) => <div key={ref}>{type}</div>)}
          {missed ? <div>Missed {missed.visit.toLowerCase()} on {shownDay(-missed.daysAgo)}</div> : null}
          {recalls.length + (missed ? 1 : 0) > 1 ? <Box sx={quietSx}>{missed ? 'A recall and a missed visit' : 'Two recalls'}, one text</Box> : null}
        </>
      ),
    },
    { id: 'due', label: 'Was due', width: '12%', render: ({ recalls, missed }) => shownDay(-(recalls[0]?.overdue ?? missed?.daysAgo ?? 0)) },
    { id: 'how', label: 'How', width: '19%', cellSx: { whiteSpace: 'normal' }, render: (patient) => <>{callReason(patient) ? 'Call task' : 'Text'}<Box sx={quietSx}>{callReason(patient) || 'Then a second text, then a call'}</Box></> },
    {
      id: 'pcp', label: 'Fax to PCP', width: '22%', cellSx: { whiteSpace: 'normal' },
      // The PCP gets the recall notice. A call task or a missed visit with no recall sends no fax.
      render: (patient) => (callReason(patient) || !patient.recalls.length ? '—' : patient.pcp ? <>{patient.pcp.name}<Box sx={quietSx}>Fax {patient.pcp.fax}</Box></> : 'No PCP on file'),
    },
  ];
  return (
    <>
      <Box sx={[agentBodySx, outreachBodySx] as never}>
        <Box component="section" aria-label="Will be contacted" sx={agentPanelSx}>
          <Box sx={agentScrollSx}>
            <div>
              <Typography component="h3" sx={titleSx}>Will be contacted: {plural(batch.contacted.length, 'patient')}</Typography>
              <Typography sx={quietSx}>Untick anyone you do not want to contact.</Typography>
            </div>
            <DataTable columns={columns} rows={batch.allowed} getRowKey={({ id }) => id} tableLayout="fixed" minWidth={820} ariaLabel="Patients to contact" />
          </Box>
        </Box>
        <Box component="section" aria-label="Left out" sx={agentPanelSx}>
          <Box sx={agentScrollSx}>
            <div>
              <Typography component="h3" sx={titleSx}>Left out: {plural(batch.leftOut.length, 'patient')}</Typography>
              <Typography sx={quietSx}>The agent checks these rules again before every text. A patient who cannot be texted is skipped, and the recall stays on the list for staff.</Typography>
            </div>
            {batch.leftOut.map(({ id, name, mrn, leftOut }) => (
              <Box key={id} sx={leftOutSx}>
                <Typography sx={headingSx}>{name}</Typography>
                <Box sx={quietSx}>MRN {mrn}</Box>
                <Box sx={reasonSx}>{leftOut?.why}</Box>
                {leftOut?.booked && !state.closed[id] ? (
                  <CustomButton variant="outline" sx={buttonMd} onClick={() => set({ closed: { ...state.closed, [id]: true } })}>Mark recall as booked</CustomButton>
                ) : null}
                {state.closed[id] ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />Recall marked as booked</Box> : null}
              </Box>
            ))}
            <Typography sx={quietSx}>Sample limit: 3 messages per patient in 30 days, counting every agent. The clinic sets the number.</Typography>
            <div>
              <CustomButton variant="outline" sx={buttonMd} aria-expanded={rules} onClick={() => setRules(!rules)}>{rules ? 'Hide the rules' : 'Who the agent leaves out'}</CustomButton>
            </div>
            {rules ? <Box sx={effectsSx}><ul>{LEAVE_OUT_RULES.map((rule) => <li key={rule}>{rule}</li>)}</ul></Box> : null}
          </Box>
        </Box>
      </Box>
      <Box sx={agentFootSx}>
        <CustomButton sx={buttonMd} disabled={!batch.contacted.length} onClick={onNext}>Next: recall notice</CustomButton>
        <Box component="span" sx={quietSx}>{batch.contacted.length ? 'Nothing is sent yet.' : 'Nobody is selected.'}</Box>
      </Box>
    </>
  );
}

/** Step 2: the practice's settings for the recall notice, and the text as a patient reads it. */
function Message({ run, onNext }: { run: RecallOutreachRun; onNext: () => void }) {
  const { state, set, batch } = run;
  const word = privateWord(state.text);
  const locked = textLock(state);
  const reader = batch.texted[0]?.name;
  return (
    <>
      <Box sx={agentBodySx}>
        <Box component="section" aria-label="Recall notice settings" sx={agentPanelSx}>
          <Box sx={agentScrollSx}>
            <Typography component="h3" sx={titleSx}>Recall notice settings</Typography>
            <Typography sx={quietSx}>The practice sets these once. They stay for the next batch.</Typography>
            <div>
              <CustomLabel label="Recall wording" />
              <CustomTextArea name="outreach-text" ariaLabel="Recall wording" placeholder="Recall wording" minRow={4} maxRow={8} value={state.text} onChange={(event) => set({ text: event.target.value })} />
              <Typography sx={quietSx}>{state.text.length} of {TEXT_LIMIT} characters: one text message. Both texts use this wording.</Typography>
            </div>
            {state.text !== CLINIC_TEXT ? (
              <Box sx={noteSx()}>
                <MaterialSymbol name="warning" size={18} />
                <div><strong>You changed the wording the practice approved.</strong></div>
                <CustomButton variant="outline" sx={buttonMd} onClick={() => set({ text: CLINIC_TEXT })}>Restore it</CustomButton>
              </Box>
            ) : null}
            <Box sx={noteSx(!word)} role="status">
              <MaterialSymbol name={word ? 'warning' : 'check_circle'} size={18} />
              <div>
                <strong>{word ? `Take out “${word}”.` : 'Does not name a procedure or condition'}</strong>
                {word ? 'It tells anyone who sees the text what the visit is for.' : null}
              </div>
            </Box>
            <div>
              <CustomLabel label="Days between the two texts" />
              <Box sx={typeSelectSx}>
                <CustomSelect
                  name="outreach-gap"
                  ariaLabel="Days between the two texts"
                  placeholder="Days"
                  height={38}
                  fontSize="14px"
                  enableDeselect={false}
                  searchable={false}
                  value={String(state.gapDays)}
                  items={TEXT_GAPS.map((days) => ({ value: String(days), label: `${days} days` }))}
                  onChange={({ target }) => set({ gapDays: Number(target.value) })}
                />
              </Box>
              <Typography sx={quietSx}>Suggested default: {SECOND_TEXT_DAY} days. The sample dates on these screens stay at {SECOND_TEXT_DAY} days.</Typography>
            </div>
            <div>
              <CustomLabel label="Who approves" />
              <Box sx={typeSelectSx}>
                <CustomSelect
                  name="outreach-approver"
                  ariaLabel="Who approves"
                  placeholder="Team"
                  height={38}
                  fontSize="14px"
                  enableDeselect={false}
                  searchable={false}
                  value={state.approver}
                  items={TEAMS.map((team) => ({ value: team, label: team }))}
                  onChange={({ target }) => set({ approver: target.value as Team })}
                />
              </Box>
              <Typography sx={quietSx}>Suggested default: Nurse. This team approves the wording and the patients before anything is sent.</Typography>
            </div>
          </Box>
        </Box>
        <Box component="section" aria-label="What the patient sees" sx={agentPanelSx}>
          <Box sx={agentScrollSx}>
            <Typography component="h3" sx={titleSx}>What {reader ?? 'the patient'} sees</Typography>
            <Box sx={noticeSx}>{state.text.replaceAll(FIRST_NAME, reader?.split(' ')[0] ?? FIRST_NAME)}</Box>
            <Typography sx={quietSx}>A text message from the clinic&apos;s number. A patient who replies STOP gets no more recall notices.</Typography>
            <Typography component="h3" sx={titleSx}>What the PCP gets</Typography>
            <Typography sx={textSx}>The same recall notice by fax, sent when the patient is texted. A patient with no PCP on file gets the text only.</Typography>
          </Box>
        </Box>
      </Box>
      <Box sx={agentFootSx}>
        <CustomButton sx={buttonMd} disabled={Boolean(locked)} onClick={onNext}>Next: approve</CustomButton>
        {locked ? <Box component="span" sx={quietSx}>{locked}</Box> : null}
      </Box>
    </>
  );
}

/** Step 3: everything one approval sets off. */
function Approve({ run, onApprove }: { run: RecallOutreachRun; onApprove: () => void }) {
  const { state, batch } = run;
  const { texted, faxed, noPcp, called, contacted, people } = batch;
  const locked = contacted.length ? textLock(state) : 'Nobody is selected.';
  const plan = [
    ...(texted.length ? [{ day: 0, what: 'Recall notice by text, now', who: plural(texted.length, 'patient') }] : []),
    ...(faxed.length + noPcp.length ? [{ day: 0, what: 'Recall notice by fax to the PCP', who: `${plural(faxed.length, 'PCP')}${noPcp.length ? `. No PCP on file for ${plural(noPcp.length, 'patient')}: no fax` : ''}` }] : []),
    ...(called.length ? [{ day: 0, what: 'Call task for the front desk', who: `${plural(called.length, 'patient')} who missed a procedure or two visits in a row` }] : []),
    ...(texted.length ? [
      { day: SECOND_TEXT_DAY, what: 'Recall notice by text, a second time', who: 'Only patients who have not booked' },
      { day: CALL_DAY, what: 'Call task for the front desk', who: 'Only patients who still have not booked' },
    ] : []),
  ];
  const columns: DataTableColumn<(typeof plan)[number]>[] = [
    { id: 'date', label: 'Date', width: '20%', render: ({ day }) => shownDay(day) },
    { id: 'what', label: 'What happens', width: '38%', render: ({ what }) => <strong>{what}</strong> },
    { id: 'who', label: 'Who', width: '42%', cellSx: { whiteSpace: 'normal' }, render: ({ who }) => who },
  ];
  return (
    <>
      <Box sx={[agentBodySx, outreachBodySx] as never}>
        <Box component="section" aria-label="What you are approving" sx={agentPanelSx}>
          <Box sx={agentScrollSx}>
            <Typography component="h3" sx={titleSx}>What you are approving</Typography>
            <Figures items={[[texted.length, 'get the recall notice by text'], [faxed.length, 'faxed to the PCP'], [noPcp.length, 'no PCP on file'], [called.length, 'get a call from staff'], [people.length - contacted.length, 'left out']]} />
            <DataTable columns={columns} rows={plan} getRowKey={({ day, what }) => `${day} ${what}`} tableLayout="fixed" minWidth={560} ariaLabel="What happens and when" />
            <Typography sx={quietSx}>One approval covers the whole batch. You can stop it at any time. Step 1 lists each PCP and fax number.</Typography>
          </Box>
        </Box>
        <Box component="section" aria-label="When the agent stops" sx={agentPanelSx}>
          <Box sx={agentScrollSx}>
            <Box sx={boxSx}>
              <Typography component="h3" sx={titleSx}>The agent stops when</Typography>
              <Box sx={effectsSx}>
                <ul>
                  <li><strong>The patient books.</strong> The recall or the missed visit closes.</li>
                  <li><strong>The patient replies STOP.</strong> All recall notices stop.</li>
                  <li><strong>The text is not delivered.</strong> The front desk gets a call task.</li>
                  <li><strong>The patient writes to us.</strong> A nurse gets a task. The agent never answers.</li>
                </ul>
              </Box>
              <Typography sx={textSx}>Who approves: {state.approver}. This agent works with staff, so the wording and the patients are approved before anything is sent.</Typography>
            </Box>
          </Box>
        </Box>
      </Box>
      <Box sx={agentFootSx}>
        <CustomButton sx={buttonMd} disabled={Boolean(locked)} onClick={onApprove}>
          {texted.length ? `Approve and send ${plural(texted.length, 'text')}` : `Approve and create ${plural(called.length, 'call task')}`}
        </CustomButton>
        {locked ? <Box component="span" sx={quietSx}>{locked}</Box> : null}
      </Box>
    </>
  );
}

/** A new outreach batch, in three steps. Nothing leaves the clinic before the last one. */
export default function RecallOutreachSetup({
  run, step, onStep, onBack, onApprove,
}: {
  run: RecallOutreachRun;
  step: SetupStep;
  onStep: (step: SetupStep) => void;
  onBack: () => void;
  onApprove: () => void;
}) {
  return (
    <Box sx={{ ...visitCardSx, height: '100%' } as never}>
      <Box sx={visitHeadSx}>
        <CustomButton variant="outline" sx={buttonMd} onClick={onBack}>Back to recalls</CustomButton>
        <Typography component="h2" sx={titleSx}>New outreach</Typography>
        <Box component="span" sx={{ ...quietSx, flex: 1 } as never}>{batchSize(run.batch)}, {plural(run.batch.people.length, 'patient')}</Box>
        <Box sx={{ flex: 'none' }}><TonePill tone="neutral" label="Simulated" /></Box>
        <PillTabs value={step} options={SETUP_STEPS} onChange={onStep} ariaLabel="Outreach steps" />
      </Box>
      {step === 'patients' ? <Patients run={run} onNext={() => onStep('message')} /> : null}
      {step === 'message' ? <Message run={run} onNext={() => onStep('approve')} /> : null}
      {step === 'approve' ? <Approve run={run} onApprove={onApprove} /> : null}
    </Box>
  );
}
