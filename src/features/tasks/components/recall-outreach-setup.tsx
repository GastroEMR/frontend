import { TonePill } from '../../referrals/components/referral-badges';
import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import {
  CustomButton, CustomCheckbox, CustomInput, CustomLabel, CustomTextArea, DataTable, MaterialSymbol, PillTabs, type DataTableColumn,
} from '../../../components/common';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import {
  agentBodySx, agentFootSx, agentPanelSx, agentScrollSx, boxSx, checkedSx, effectsSx, headingSx, quietSx, textSx, titleSx,
} from '../../referrals/components/referral-fax-agent-styles';
import { noteSx, visitCardSx, visitHeadSx } from '../../schedule/components/coverage-run-styles';
import { SETUP_STEPS, type SetupStep } from '../constants/recall-outreach';
import {
  CALL_DAY, CLINIC_EMAILS, CLINIC_TEXT, TEXT_LIMIT, FIRST_NAME, LEAVE_OUT_RULES, SECOND_EMAIL_DAY, shownDay, type EmailKey, type OutreachPatient,
} from '../data/recall-outreach-data';
import { batchSize, callReason, emailLock, privateWord, type RecallOutreachRun } from '../hooks/use-recall-outreach';
import Figures from './recall-outreach-figures';
import { emailSx, leftOutSx, outreachBodySx, reasonSx } from './recall-outreach-styles';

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
    { id: 'patient', label: 'Patient', width: '24%', render: ({ name, mrn, later }) => <><strong>{name}</strong><Box sx={quietSx}>MRN {mrn}</Box>{later ? <Box sx={quietSx}>{later}</Box> : null}</> },
    {
      id: 'type', label: 'Due for', width: '36%', cellSx: { whiteSpace: 'normal' },
      render: ({ recalls, missed }) => (
        <>
          {recalls.map(({ ref, type }) => <div key={ref}>{type}</div>)}
          {missed ? <div>Missed {missed.visit.toLowerCase()} on {shownDay(-missed.daysAgo)}</div> : null}
          {recalls.length + (missed ? 1 : 0) > 1 ? <Box sx={quietSx}>{missed ? 'A recall and a missed visit' : 'Two recalls'}, one message</Box> : null}
        </>
      ),
    },
    { id: 'due', label: 'Was due', width: '15%', render: ({ recalls, missed }) => shownDay(-(recalls[0]?.overdue ?? missed?.daysAgo ?? 0)) },
    { id: 'how', label: 'How', width: '25%', cellSx: { whiteSpace: 'normal' }, render: (patient) => <>{callReason(patient) ? 'Call task' : 'Email'}<Box sx={quietSx}>{callReason(patient) || 'Then a call if there is no reply'}</Box></> },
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
            <DataTable columns={columns} rows={batch.allowed} getRowKey={({ id }) => id} tableLayout="fixed" minWidth={680} ariaLabel="Patients to contact" />
          </Box>
        </Box>
        <Box component="section" aria-label="Left out" sx={agentPanelSx}>
          <Box sx={agentScrollSx}>
            <div>
              <Typography component="h3" sx={titleSx}>Left out: {plural(batch.leftOut.length, 'patient')}</Typography>
              <Typography sx={quietSx}>The agent checks these rules again before every message.</Typography>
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
        <CustomButton sx={buttonMd} disabled={!batch.contacted.length} onClick={onNext}>Next: message</CustomButton>
        <Box component="span" sx={quietSx}>{batch.contacted.length ? 'Nothing is sent yet.' : 'Nobody is selected.'}</Box>
      </Box>
    </>
  );
}

/** Step 2: the two emails, and the first one as a patient reads it. */
function Message({ run, onNext }: { run: RecallOutreachRun; onNext: () => void }) {
  const { state, set, batch } = run;
  const [key, setKey] = useState<EmailKey>('first');
  const email = state.emails[key];
  const clinic = CLINIC_EMAILS[key];
  const word = privateWord(email);
  const locked = emailLock(state);
  const put = (part: Partial<typeof email>) => set({ emails: { ...state.emails, [key]: { ...email, ...part } } });
  const reader = batch.emailed[0]?.name;
  return (
    <>
      <Box sx={agentBodySx}>
        <Box component="section" aria-label="What we send" sx={agentPanelSx}>
          <Box sx={agentScrollSx}>
            <Typography component="h3" sx={titleSx}>What we send</Typography>
            <div>
              <PillTabs
                value={key}
                options={[{ value: 'first', label: 'First email' }, { value: 'second', label: 'Second email' }]}
                onChange={setKey}
                ariaLabel="Emails"
              />
            </div>
            <Typography sx={quietSx}>{key === 'first' ? 'Goes out when you approve.' : `Goes out on ${shownDay(SECOND_EMAIL_DAY)}, only to patients who have not booked.`}</Typography>
            {key === 'second' ? <Typography sx={quietSx}>Patients who agreed to texts also get this text that day: “{CLINIC_TEXT}” ({CLINIC_TEXT.length} of {TEXT_LIMIT} characters: one text message.)</Typography> : null}
            <div>
              <CustomLabel label="Subject" />
              <CustomInput name="outreach-subject" ariaLabel="Subject" placeholder="Subject" value={email.subject} onChange={(event) => put({ subject: event.target.value })} />
            </div>
            <div>
              <CustomLabel label="Message" />
              <CustomTextArea name="outreach-body" ariaLabel="Message" placeholder="Message" minRow={9} maxRow={16} value={email.body} onChange={(event) => put({ body: event.target.value })} />
            </div>
            {email.subject !== clinic.subject || email.body !== clinic.body ? (
              <Box sx={noteSx()}>
                <MaterialSymbol name="warning" size={18} />
                <div><strong>You changed the clinic wording.</strong></div>
                <CustomButton variant="outline" sx={buttonMd} onClick={() => put(clinic)}>Restore it</CustomButton>
              </Box>
            ) : null}
            <Box sx={noteSx(!word)} role="status">
              <MaterialSymbol name={word ? 'warning' : 'check_circle'} size={18} />
              <div>
                <strong>{word ? `Take out “${word}”.` : 'Does not name a procedure or condition'}</strong>
                {word ? 'It tells anyone who sees the email what the visit is for.' : null}
              </div>
            </Box>
          </Box>
        </Box>
        <Box component="section" aria-label="What the patient sees" sx={agentPanelSx}>
          <Box sx={agentScrollSx}>
            <Typography component="h3" sx={titleSx}>What {reader ?? 'the patient'} sees</Typography>
            <Box sx={emailSx}>
              <Typography sx={titleSx}>{email.subject}</Typography>
              <Typography sx={{ ...quietSx, mb: 1.5 } as never}>From GastroEMR Main Clinic</Typography>
              {email.body.replaceAll(FIRST_NAME, reader?.split(' ')[0] ?? FIRST_NAME)}
              <Typography sx={{ ...quietSx, mt: 2 } as never}>Nobody reads replies to this email. If you feel unwell, call us. In an emergency, call 911.</Typography>
              <Typography sx={{ ...quietSx, textDecoration: 'underline' } as never}>Stop these reminders</Typography>
            </Box>
            <Typography sx={quietSx}>The last lines are added to every email and cannot be edited, so each patient can always opt out. All wording here is a sample for the clinic&apos;s compliance lead to approve.</Typography>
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
  const { emailed, called, contacted, people } = batch;
  const locked = contacted.length ? emailLock(state) : 'Nobody is selected.';
  const plan = [
    ...(emailed.length ? [{ day: 0, what: 'First email, now', who: plural(emailed.length, 'patient') }] : []),
    ...(called.length ? [{ day: 0, what: 'Call task for the front desk', who: `${plural(called.length, 'patient')} with no email, or who missed a procedure or two visits in a row` }] : []),
    ...(emailed.length ? [
      { day: SECOND_EMAIL_DAY, what: 'Second email', who: 'Only patients who have not booked' },
      { day: SECOND_EMAIL_DAY, what: 'Text message', who: `Of those, only patients who agreed to texts (${emailed.filter(({ texts }) => texts).length} in this batch)` },
      { day: CALL_DAY, what: 'Call task for the front desk', who: 'Only patients who still have not booked' },
    ] : []),
  ];
  const columns: DataTableColumn<(typeof plan)[number]>[] = [
    { id: 'date', label: 'Date', width: '20%', render: ({ day }) => shownDay(day) },
    { id: 'what', label: 'What happens', width: '38%', render: ({ what }) => <strong>{what}</strong> },
    { id: 'who', label: 'Who', width: '42%', render: ({ who }) => who },
  ];
  return (
    <>
      <Box sx={[agentBodySx, outreachBodySx] as never}>
        <Box component="section" aria-label="What you are approving" sx={agentPanelSx}>
          <Box sx={agentScrollSx}>
            <Typography component="h3" sx={titleSx}>What you are approving</Typography>
            <Figures items={[[emailed.length, 'get an email'], [called.length, 'get a call from staff'], [people.length - contacted.length, 'left out']]} />
            <DataTable columns={columns} rows={plan} getRowKey={({ day, what }) => `${day} ${what}`} tableLayout="fixed" minWidth={560} ariaLabel="What happens and when" />
            <Typography sx={quietSx}>One approval covers the whole batch. You can stop it at any time. The 7-day gaps are sample values.</Typography>
          </Box>
        </Box>
        <Box component="section" aria-label="When the agent stops" sx={agentPanelSx}>
          <Box sx={agentScrollSx}>
            <Box sx={boxSx}>
              <Typography component="h3" sx={titleSx}>The agent stops when</Typography>
              <Box sx={effectsSx}>
                <ul>
                  <li><strong>The patient books.</strong> The recall or the missed visit closes.</li>
                  <li><strong>The patient opts out.</strong> All reminders stop.</li>
                  <li><strong>The email bounces.</strong> The front desk gets a call task.</li>
                  <li><strong>The patient writes to us.</strong> A nurse gets a task. The agent never answers.</li>
                </ul>
              </Box>
              <Typography sx={textSx}>This agent works with staff, so a person approves each batch.</Typography>
            </Box>
          </Box>
        </Box>
      </Box>
      <Box sx={agentFootSx}>
        <CustomButton sx={buttonMd} disabled={Boolean(locked)} onClick={onApprove}>
          {emailed.length ? `Approve and send ${plural(emailed.length, 'email')}` : `Approve and create ${plural(called.length, 'call task')}`}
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
