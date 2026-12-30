import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import {
  CustomButton, CustomDialog, CustomInput, CustomLabel, CustomSelect, DataTable, MaterialSymbol, type DataTableColumn,
} from '../../../components/common';
import { DATE_FORMAT, formatDateTime } from '../../../lib/formatters';
import { Link } from 'react-router-dom';
import { palette } from '../../../theme/palette';
import AgentWorking from '../../referrals/components/agent-working';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import {
  agentBodySx, agentFootSx, agentHeadSx, agentPanelSx, agentScrollSx, boxSx, checkedSx, effectsSx, fieldsSx, headingSx, historySx, quietSx, resultsSx, textSx, titleSx,
} from '../../referrals/components/referral-fax-agent-styles';
import { CHECKED_ON, clockOf, COVERAGE_DAY, type CoverageVisit } from '../data/coverage-run-data';
import {
  amountOf, benefitsOf, cashOf, coverageLock, coverageStatus, deskLineOf, factsOf, FIGURES, isClinicRule, lastCheck, money, sharesOf, sourceOf, wrongLock, type CoverageRun,
} from '../hooks/use-coverage-run';
import { COVERAGE_BADGE, WRONG_REASONS } from '../constants/coverage-run';
import { amountRowSx, amountSx, deskSx, factsSx, noteSx, visitBodySx, visitCardSx, visitHeadSx } from './coverage-run-styles';
import { SCREENING_RULE } from '../../settings/data/estimate-rules';
import PatientEstimate from './patient-estimate';
import AgentLookedAt from '../../settings/components/agent-looked-at';

const ESTIMATE_DAY = COVERAGE_DAY.format(DATE_FORMAT);

/** What approving does: said before it is done, then ticked off as the agent does it. */
const effectsOf = (visit: CoverageVisit) => [
  'Posts the estimate to the patient portal',
  'Tells the patient by email or text that an estimate is ready, with no visit details in the message. By text only when the patient agreed to texts',
  ...(visit.askFigures ? ['Saves the figures you entered, marked as entered by you'] : []),
  'Saves the estimate on the appointment, where the front desk sees it',
];

/** The price of the visit line by line, so staff can add it up by hand, and who else bills. */
function Price({ visit, run }: { visit: CoverageVisit; run: CoverageRun }) {
  const benefits = benefitsOf(visit, run.state);
  if (!benefits || !visit.lines) return null;
  const shares = sharesOf(visit, benefits);
  const cash = cashOf(visit);
  const rows = visit.lines.map((line, i) => ({ ...line, share: shares[i] }));
  const columns: DataTableColumn<(typeof rows)[number]>[] = [
    { id: 'service', label: 'Service', width: '32%', render: (line) => <>{line.name}<Box sx={quietSx}>{/^\d/.test(line.code) ? 'CPT' : 'HCPCS'} {line.code}</Box></> },
    { id: 'price', label: 'Price used', width: '14%', align: 'right', render: (line) => money(line.price) },
    { id: 'deductible', label: 'Deductible', width: '14%', align: 'right', render: (line) => money(line.share.deductible) },
    { id: 'coinsurance', label: 'Coinsurance', width: '14%', align: 'right', render: (line) => money(line.share.coinsurance) },
    { id: 'copay', label: 'Copay', width: '11%', align: 'right', render: (line) => money(line.share.copay) },
    { id: 'owes', label: 'Patient owes', width: '15%', align: 'right', render: (line) => <strong>{money(line.share.owes)}</strong> },
  ];
  return (
    <>
      <Box sx={boxSx}>
        <Box sx={amountRowSx}>
          <Typography component="h4" sx={titleSx}>Patient estimate</Typography>
          <Box component="span" sx={amountSx}>{amountOf(visit, run.state)}</Box>
        </Box>
        <Typography component="h4" sx={headingSx}>Covered and billed by us</Typography>
        <DataTable columns={columns} rows={rows} getRowKey={(line) => line.code} minWidth={620} tableLayout="fixed" ariaLabel="Estimate" />
        {rows.length > 1 ? (
          <Typography sx={quietSx}>
            {visit.together
              ? `Both are billed: ${shares.map(({ owes }) => money(owes)).join(' + ')} = ${amountOf(visit, run.state)}.`
              : 'Only one of these is billed, not both.'}
          </Typography>
        ) : null}
        {benefits.yearlyMax === 0 ? <Typography sx={quietSx}>Coinsurance and copay would apply, but the yearly maximum brings the amount to $0.</Typography> : null}
        {visit.screening ? <Typography sx={quietSx}>{SCREENING_RULE}</Typography> : null}
        <Typography sx={quietSx}>The full amount is due in one payment. No payment plan.</Typography>
      </Box>
      {cash ? (
        <Box sx={boxSx}>
          <Typography component="h4" sx={headingSx}>Not covered. The patient pays us directly.</Typography>
          <Box sx={amountRowSx}>
            <Box component="span" sx={textSx}>{cash.name}, flat price</Box>
            <strong>{money(cash.price)}</strong>
          </Box>
          <Typography sx={quietSx}>Included in the amount above. The deductible and yearly maximum do not apply to it.</Typography>
        </Box>
      ) : null}
      {visit.others ? (
        <Box sx={boxSx}>
          <Typography component="h4" sx={headingSx}>Billed by others. Do not collect.</Typography>
          <Typography sx={textSx}>{visit.others}</Typography>
        </Box>
      ) : null}
    </>
  );
}

/** The agent's draft: what to check first, the price, and what approving does. */
function Draft({ visit, run, onSend }: { visit: CoverageVisit; run: CoverageRun; onSend: () => void }) {
  const { state, put } = run;
  const locked = coverageLock(visit, state);
  const typed = Boolean(visit.askFigures && !locked);
  const notes = typed ? [] : visit.notes ?? [];
  return (
    <>
      <Box sx={agentScrollSx}>
        <Typography sx={textSx}>
          {typed ? 'You entered the missing figures. The agent has worked out the amount. Check it, then approve.' : visit.summary}
        </Typography>

        {notes.length ? (
          <Box sx={boxSx}>
            <Typography component="h4" sx={headingSx}>Before you send</Typography>
            {notes.map((note) => {
              const key = `${visit.id}.${note.title}`;
              return (
                <Box key={key} sx={noteSx(note.good)}>
                  <MaterialSymbol name={note.good ? 'check_circle' : 'warning'} size={18} />
                  <div>
                    <strong>{note.title}</strong>
                    {note.text}
                  </div>
                  {note.task && !state.tasks[key] ? (
                    <CustomButton variant="outline" sx={buttonMd} onClick={() => put('tasks', key, true)}>Create task</CustomButton>
                  ) : null}
                  {state.tasks[key] ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />Task created for {note.task}</Box> : null}
                </Box>
              );
            })}
          </Box>
        ) : null}

        {visit.askFigures ? (
          <Box sx={boxSx}>
            <Typography component="h4" sx={headingSx}>Figures the payer left out</Typography>
            <Box sx={fieldsSx}>
              {FIGURES.map(({ key, label }) => (
                <Box key={key}>
                  <CustomLabel label={label} />
                  <CustomInput
                    name={key}
                    ariaLabel={label}
                    placeholder="Not sent"
                    isDecimal
                    maxDecimals={2}
                    value={state.figures[visit.id]?.[key] ?? ''}
                    onChange={(event) => put('figures', visit.id, { ...state.figures[visit.id], [key]: event.target.value })}
                  />
                </Box>
              ))}
            </Box>
            <Typography sx={quietSx}>
              {typed ? 'Entered by you. The estimate updates as you type.' : 'Coinsurance is 100% or less. If a figure really is zero, type 0.'}
            </Typography>
          </Box>
        ) : null}

        <Price visit={visit} run={run} />

        {locked ? null : (
          <>
            <Box>
              <CustomLabel label="Note for the patient (optional)" />
              <CustomInput
                name="patient-note"
                ariaLabel="Note for the patient (optional)"
                placeholder="The patient reads this with the estimate"
                value={state.message[visit.id] ?? ''}
                onChange={(event) => put('message', visit.id, event.target.value)}
              />
            </Box>
            <Box sx={deskSx}>
              <Typography component="h4" sx={headingSx}>What the front desk will see</Typography>
              {deskLineOf(visit, { ...state, decision: { [visit.id]: 'sent' } })}
            </Box>
            <Box sx={effectsSx}>
              <Typography component="h4" sx={headingSx}>When you approve</Typography>
              <ul>
                {effectsOf(visit).map((effect) => <li key={effect}>{effect}</li>)}
              </ul>
            </Box>
          </>
        )}
      </Box>
      <Box sx={agentFootSx}>
        <CustomButton sx={buttonMd} disabled={Boolean(locked)} onClick={onSend}>Approve and send estimate</CustomButton>
        <CustomButton variant="outline" sx={buttonMd} onClick={() => run.decide(visit, 'dismissed')}>Dismiss draft</CustomButton>
        {locked ? <Box component="span" sx={quietSx}>{locked}</Box> : null}
      </Box>
    </>
  );
}

/** After approval: what went out, who approved it, and the line for the front desk. */
/** A sent estimate that turned out wrong: staff record the right amount and why. It stays sent; the biller reads the list. */
function WrongReport({ visit, run }: { visit: CoverageVisit; run: CoverageRun }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState<string>(WRONG_REASONS[0]);
  const [tried, setTried] = useState(false);
  const report = run.state.wrong[visit.id];
  const lock = wrongLock(amount);
  if (report) {
    return <Box sx={noteSx()} role="status"><MaterialSymbol name="warning" size={18} /><div><strong>Reported as wrong on {formatDateTime(report.at)}</strong>It should have been {money(Number(report.amount))}. {report.reason}. The biller sees this under Settings &gt; Estimate Rules.</div></Box>;
  }
  if (!open) return <div><CustomButton variant="outline" sx={buttonMd} onClick={() => setOpen(true)}>This estimate was wrong</CustomButton></div>;
  return (
    <Box sx={boxSx}>
      <Typography component="h4" sx={headingSx}>This estimate was wrong</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '160px minmax(0, 1fr)' }, gap: '12px' }}>
        <Box>
          <CustomLabel label="It should have been ($)" />
          <CustomInput name={`wrong-amount-${visit.id}`} placeholder="Amount" value={amount} bgWhite hasError={tried && Boolean(lock)} onChange={(event) => setAmount(event.target.value)} />
        </Box>
        <Box>
          <CustomLabel label="Why" />
          <CustomSelect name={`wrong-reason-${visit.id}`} placeholder="Select" ariaLabel="Why the estimate was wrong" value={reason} items={WRONG_REASONS.map((item) => ({ value: item, label: item }))} enableDeselect={false} searchable={false} onChange={(event) => setReason(event.target.value as string)} />
        </Box>
      </Box>
      {tried && lock ? <Typography role="alert" sx={{ fontSize: 13, color: palette.negative['70'] }}>{lock}</Typography> : null}
      <Box sx={{ display: 'flex', gap: '10px' }}>
        <CustomButton sx={buttonMd} onClick={() => { setTried(true); if (!lock) run.reportWrong(visit, amount, reason); }}>Save report</CustomButton>
        <CustomButton variant="outline" sx={buttonMd} onClick={() => setOpen(false)}>Cancel</CustomButton>
      </Box>
      <Typography sx={quietSx}>Nothing is sent to the patient. The estimate stays as it went out; withdraw it separately if needed.</Typography>
    </Box>
  );
}

function Sent({ visit, run }: { visit: CoverageVisit; run: CoverageRun }) {
  const [preview, setPreview] = useState(false);
  const amount = amountOf(visit, run.state);
  // Sent before the demo started, and not decided again since.
  const seeded = visit.approvedBy && !run.state.decision[visit.id];
  return (
    <Box sx={agentScrollSx}>
      <div>
        <Typography component="h4" sx={titleSx}>Estimate sent to {visit.name}</Typography>
        <Typography sx={quietSx}>{seeded ? `Approved by ${visit.approvedBy}.` : run.state.alone[visit.id] ? 'Nobody approved this. The agent runs fully autonomous: the plan answered and every amount is known.' : 'You approved this. The agent sent it.'}</Typography>
      </div>
      <Box component="ul" sx={resultsSx}>
        {[
          `Estimate of ${amount} posted to the patient portal`,
          'Email or text sent: "You have a new estimate". By text only when the patient agreed to texts',
          ...(run.state.message[visit.id]?.trim() ? ['Your note was included'] : []),
          `Estimate saved on the ${ESTIMATE_DAY} appointment`,
        ].map((result) => (
          <li key={result}>
            <MaterialSymbol name="check_circle" size={16} />
            <span>{result}</span>
          </li>
        ))}
      </Box>
      {run.state.alone[visit.id] ? <AgentLookedAt at={run.state.looked[visit.id]} undo="Withdraw estimate" onLook={() => run.look(visit)} /> : null}
      <Box sx={deskSx}>
        <Typography component="h4" sx={headingSx}>For the front desk</Typography>
        {deskLineOf(visit, run.state)}
      </Box>
      <Box sx={boxSx}>
        <Typography component="h4" sx={headingSx}>History</Typography>
        <Box sx={{ ...historySx, gridTemplateColumns: '150px minmax(0, 1fr)' } as never}>
          <span>{CHECKED_ON} 06:00 AM</span>
          <span>Insurance agent checked coverage and prepared the estimate</span>
          <span>{seeded ? `${CHECKED_ON} 08:41 AM` : formatDateTime(run.state.decidedAt[visit.id])}</span>
          <span>{seeded ? `${visit.approvedBy} approved` : run.state.alone[visit.id] ? 'Insurance agent sent it on its own' : 'You approved'}</span>
        </Box>
      </Box>
      <Box sx={boxSx}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          <CustomButton sx={buttonMd} onClick={() => setPreview(true)}>See what the patient gets</CustomButton>
          {seeded ? null : (
            <CustomButton variant="outline" sx={buttonMd} onClick={() => run.decide(visit, 'withdrawn')}>Withdraw estimate</CustomButton>
          )}
        </Box>
        {seeded ? null : (
          <Typography sx={quietSx}>Withdrawing marks the estimate as withdrawn in the portal. The email or text that went out cannot be taken back.</Typography>
        )}
      </Box>
      <WrongReport visit={visit} run={run} />
      <CustomDialog title="What the patient sees" open={preview} onClose={() => setPreview(false)} closeOnEscape width={440}>
        <PatientEstimate visit={visit} state={run.state} />
      </CustomDialog>
    </Box>
  );
}

/** One visit of the coverage run: the payer's answer on the left, the agent on the right. */
export default function CoverageVisitDetail({
  visit, run, onBack, onSuccess,
}: {
  visit: CoverageVisit;
  run: CoverageRun;
  onBack: () => void;
  onSuccess: (message: string) => void;
}) {
  const status = coverageStatus(visit, run.state);
  const { stop } = visit;
  const stopped = run.state.tasks[visit.id];
  // The agent carrying out what staff just clicked.
  const [working, setWorking] = useState<'sending' | 'asking'>();
  const opened = run.state.opened[visit.id];
  const facts = factsOf(visit, run.state);
  return (
    <Box sx={visitCardSx}>
      <Box sx={visitHeadSx}>
        <CustomButton variant="outline" sx={buttonMd} onClick={onBack}>Back to list</CustomButton>
        <Typography component="h2" sx={titleSx}>{visit.name}</Typography>
        <Box component="span" sx={quietSx}>
          MRN {visit.mrn} · {visit.type} · {ESTIMATE_DAY} {clockOf(visit)} · {visit.provider}{visit.later ? ` · ${visit.later}` : ''}
        </Box>
        <Box sx={{ ml: 'auto', flex: 'none' }}><TonePill tone="neutral" label="Simulated" /></Box>
      </Box>
      {opened ? (
        <Box sx={[agentBodySx, visitBodySx] as never}>
          <Box component="section" aria-label="What the payer said" sx={agentPanelSx}>
            <Box sx={agentScrollSx}>
              <div>
                <Typography component="h3" sx={headingSx}>What the payer said</Typography>
                <Typography sx={quietSx}>{visit.cover === 'none' ? 'Not asked' : `Asked ${lastCheck(run.state)}`}</Typography>
              </div>
              <Box component="dl" sx={factsSx}>
                {facts.filter(([label]) => !isClinicRule(label)).map(([label, value, flagged]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd data-flagged={flagged || undefined}>{value}{sourceOf(label, value) ? <Box component="span" sx={{ display: 'block', fontSize: 12, fontWeight: 400, color: palette.neutral['60'] }}>{sourceOf(label, value)}</Box> : null}</dd>
                  </div>
                ))}
              </Box>
              {facts.some(([label]) => isClinicRule(label)) ? (
                <>
                  <div>
                    <Typography component="h3" sx={headingSx}>From the clinic&apos;s rules</Typography>
                    <Typography sx={quietSx}>Payers often leave these out of their answer, so the clinic&apos;s own rule decides. Billing keeps the rules in <Link to="/settings/ai-agents/estimate-rules">Estimate Rules</Link>.</Typography>
                  </div>
                  <Box component="dl" sx={factsSx}>
                    {facts.filter(([label]) => isClinicRule(label)).map(([label, value, flagged]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd data-flagged={flagged || undefined}>{value}<Box component="span" sx={{ display: 'block', fontSize: 12, fontWeight: 400, color: palette.neutral['60'] }}>{sourceOf(label, value)}</Box></dd>
                      </div>
                    ))}
                  </Box>
                </>
              ) : null}
            </Box>
          </Box>
          <Box component="section" aria-label="Insurance agent" sx={agentPanelSx}>
            <Box sx={agentHeadSx}>
              <Typography component="h3" sx={headingSx}>Insurance agent</Typography>
              {working ? <AgentPill tone="info" label={working === 'sending' ? 'Sending' : 'Asking'} /> : <AgentPill {...COVERAGE_BADGE[status]} />}
            </Box>
            {working === 'asking' ? (
              <Box sx={agentScrollSx}>
                <AgentWorking
                  title="Asking the payer again"
                  steps={[`Sending the question to ${visit.payer}`, 'Waiting for an answer']}
                  pace={1500}
                  onDone={() => {
                    setWorking(undefined);
                    run.put('tasks', visit.id, true);
                  }}
                />
              </Box>
            ) : null}
            {stop && !working ? (
              <Box sx={agentScrollSx}>
                <Typography component="h4" sx={titleSx}>{stop.title}</Typography>
                <Typography sx={textSx}>{stop.text}</Typography>
                {/* The task is the agent's own step; only asking the payer again is a click. */}
                {stopped || visit.cover !== 'waiting' ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />{stop.done}</Box> : null}
                {visit.cover === 'waiting' ? <div><CustomButton sx={buttonMd} onClick={() => setWorking('asking')}>{stop.action}</CustomButton></div> : null}
              </Box>
            ) : null}
            {working === 'sending' ? (
              <Box sx={agentScrollSx}>
                <AgentWorking
                  title={`Sending the estimate to ${visit.name}`}
                  steps={effectsOf(visit)}
                  pace={900}
                  onDone={() => {
                    setWorking(undefined);
                    onSuccess(`Estimate for ${visit.name} approved and sent.`);
                  }}
                />
              </Box>
            ) : null}
            {(status === 'sent' || status === 'alone') && !working ? <Sent visit={visit} run={run} /> : null}
            {status === 'withdrawn' ? (
              <Box sx={agentScrollSx}>
                <Typography component="h4" sx={titleSx}>You withdrew this estimate</Typography>
                <Typography sx={textSx}>The portal now shows it as withdrawn, at {formatDateTime(run.state.decidedAt[visit.id])}. The email or text that went out cannot be taken back, so tell the patient if the amount was wrong.</Typography>
                <div><CustomButton variant="outline" sx={buttonMd} onClick={() => run.decide(visit, undefined)}>Prepare it again</CustomButton></div>
              </Box>
            ) : null}
            {status === 'dismissed' ? (
              <Box sx={agentScrollSx}>
                <Typography sx={textSx}>You dismissed the draft. Nothing was sent. You can still build the estimate by hand in gEstimator.</Typography>
                <div><CustomButton variant="outline" sx={buttonMd} onClick={() => run.decide(visit, undefined)}>Bring the draft back</CustomButton></div>
              </Box>
            ) : null}
            {status === 'changed' ? (
              <Box sx={noteSx()} role="status">
                <MaterialSymbol name="warning" size={18} />
                <div><strong>The amount changed after it was sent</strong>The patient has {amountOf(visit, { ...run.state, checkedAt: '' })}. The check on {lastCheck(run.state)} gives {amountOf(visit, run.state)}. Nothing was withdrawn: the patient keeps the first estimate until you approve this one.</div>
              </Box>
            ) : null}
            {!stop && (status === 'review' || status === 'changed' || status === 'person') ? (
              <Draft
                visit={visit}
                run={run}
                onSend={() => {
                  run.decide(visit, 'sent');
                  setWorking('sending');
                }}
              />
            ) : null}
          </Box>
        </Box>
      ) : (
        <Box sx={agentScrollSx}>
          <AgentWorking
            title="Opening this visit"
            steps={[
              ...(visit.cover === 'none' ? ['Loading the appointment'] : ['Loading what the payer said']),
              ...(visit.lines ? ['Loading the prices'] : []),
              'Loading what the agent prepared',
            ]}
            pace={450}
            onDone={() => run.put('opened', visit.id, true)}
          />
        </Box>
      )}
    </Box>
  );
}
