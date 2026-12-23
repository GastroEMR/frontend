import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import {
  CustomButton, CustomDialog, CustomInput, CustomLabel, DataTable, MaterialSymbol, type DataTableColumn,
} from '../../../components/common';
import { DATE_FORMAT, formatDateTime } from '../../../lib/formatters';
import { AgentPill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import {
  agentBodySx, agentFootSx, agentHeadSx, agentPanelSx, agentScrollSx, boxSx, checkedSx, effectsSx, fieldsSx, headingSx, historySx, quietSx, resultsSx, textSx, titleSx,
} from '../../referrals/components/referral-fax-agent-styles';
import { CHECKED_ON, clockOf, COVERAGE_DAY, type CoverageVisit } from '../data/coverage-run-data';
import {
  amountOf, benefitsOf, coverageLock, coverageStatus, deskLineOf, FIGURES, money, sharesOf, type CoverageRun,
} from '../hooks/use-coverage-run';
import { COVERAGE_BADGE } from '../constants/coverage-run';
import { amountRowSx, amountSx, deskSx, factsSx, noteSx, visitBodySx, visitCardSx, visitHeadSx } from './coverage-run-styles';
import PatientEstimate from './patient-estimate';

const ESTIMATE_DAY = COVERAGE_DAY.format(DATE_FORMAT);

/** The price of the visit line by line, so staff can add it up by hand, and who else bills. */
function Price({ visit, run }: { visit: CoverageVisit; run: CoverageRun }) {
  const benefits = benefitsOf(visit, run.state);
  if (!benefits || !visit.lines) return null;
  const shares = sharesOf(visit, benefits);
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
      </Box>
      {visit.cash ? (
        <Box sx={boxSx}>
          <Typography component="h4" sx={headingSx}>Not covered. The patient pays us directly.</Typography>
          <Box sx={amountRowSx}>
            <Box component="span" sx={textSx}>{visit.cash.name}, flat price</Box>
            <strong>{money(visit.cash.price)}</strong>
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
                <li>Sends the estimate to the patient portal</li>
                <li>Emails the patient that an estimate is ready, with no visit details in the email</li>
                {visit.askFigures ? <li>Saves the figures you entered, marked as entered by you</li> : null}
                <li>Saves the estimate on the appointment, where the front desk sees it</li>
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
function Sent({ visit, run }: { visit: CoverageVisit; run: CoverageRun }) {
  const [preview, setPreview] = useState(false);
  const amount = amountOf(visit, run.state);
  return (
    <Box sx={agentScrollSx}>
      <div>
        <Typography component="h4" sx={titleSx}>Estimate sent to {visit.name}</Typography>
        <Typography sx={quietSx}>{visit.approvedBy ? `Approved by ${visit.approvedBy}.` : 'You approved this. The agent sent it.'}</Typography>
      </div>
      <Box component="ul" sx={resultsSx}>
        {[
          `Estimate of ${amount} posted to the patient portal`,
          'Email sent: "You have a new estimate"',
          ...(run.state.message[visit.id]?.trim() ? ['Your note was included'] : []),
          `Estimate saved on the ${ESTIMATE_DAY} appointment`,
        ].map((result) => (
          <li key={result}>
            <MaterialSymbol name="check_circle" size={16} />
            <span>{result}</span>
          </li>
        ))}
      </Box>
      <Box sx={deskSx}>
        <Typography component="h4" sx={headingSx}>For the front desk</Typography>
        {deskLineOf(visit, run.state)}
      </Box>
      <Box sx={boxSx}>
        <Typography component="h4" sx={headingSx}>History</Typography>
        <Box sx={{ ...historySx, gridTemplateColumns: '150px minmax(0, 1fr)' } as never}>
          <span>{CHECKED_ON} 06:00 AM</span>
          <span>Insurance agent checked coverage and prepared the estimate</span>
          <span>{visit.approvedBy ? `${CHECKED_ON} 08:41 AM` : formatDateTime(run.state.decidedAt[visit.id])}</span>
          <span>{visit.approvedBy ?? 'You'} approved</span>
        </Box>
      </Box>
      <Box sx={boxSx}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          <CustomButton sx={buttonMd} onClick={() => setPreview(true)}>See what the patient gets</CustomButton>
          {visit.approvedBy ? null : (
            <CustomButton variant="outline" sx={buttonMd} onClick={() => run.decide(visit, undefined)}>Withdraw estimate</CustomButton>
          )}
        </Box>
        {visit.approvedBy ? null : (
          <Typography sx={quietSx}>Withdrawing marks the estimate as withdrawn in the portal. The email that went out cannot be taken back.</Typography>
        )}
      </Box>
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
  return (
    <Box sx={visitCardSx}>
      <Box sx={visitHeadSx}>
        <CustomButton variant="outline" sx={buttonMd} onClick={onBack}>Back to list</CustomButton>
        <Typography component="h2" sx={titleSx}>{visit.name}</Typography>
        <Box component="span" sx={quietSx}>
          MRN {visit.mrn} · {visit.type} · {ESTIMATE_DAY} {clockOf(visit)} · {visit.provider}
        </Box>
      </Box>
      <Box sx={[agentBodySx, visitBodySx] as never}>
        <Box component="section" aria-label="What the payer said" sx={agentPanelSx}>
          <Box sx={agentScrollSx}>
            <div>
              <Typography component="h3" sx={headingSx}>What the payer said</Typography>
              <Typography sx={quietSx}>{visit.cover === 'none' ? 'Not asked' : `Asked ${CHECKED_ON} at 06:00 AM`}</Typography>
            </div>
            <Box component="dl" sx={factsSx}>
              {visit.facts.map(([label, value, flagged]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd data-flagged={flagged || undefined}>{value}</dd>
                </div>
              ))}
            </Box>
          </Box>
        </Box>
        <Box component="section" aria-label="Insurance agent" sx={agentPanelSx}>
          <Box sx={agentHeadSx}>
            <Typography component="h3" sx={headingSx}>Insurance agent</Typography>
            <AgentPill {...COVERAGE_BADGE[status]} />
          </Box>
          {stop ? (
            <Box sx={agentScrollSx}>
              <Typography component="h4" sx={titleSx}>{stop.title}</Typography>
              <Typography sx={textSx}>{stop.text}</Typography>
              {stopped ? (
                <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />{stop.done}</Box>
              ) : (
                <div><CustomButton sx={buttonMd} onClick={() => run.put('tasks', visit.id, true)}>{stop.action}</CustomButton></div>
              )}
            </Box>
          ) : null}
          {status === 'sent' ? <Sent visit={visit} run={run} /> : null}
          {status === 'dismissed' ? (
            <Box sx={agentScrollSx}>
              <Typography sx={textSx}>You dismissed the draft. Nothing was sent. You can still build the estimate by hand in gEstimator.</Typography>
              <div><CustomButton variant="outline" sx={buttonMd} onClick={() => run.decide(visit, undefined)}>Bring the draft back</CustomButton></div>
            </Box>
          ) : null}
          {!stop && (status === 'review' || status === 'person') ? (
            <Draft
              visit={visit}
              run={run}
              onSend={() => {
                run.decide(visit, 'sent');
                onSuccess(`Estimate for ${visit.name} approved and sent.`);
              }}
            />
          ) : null}
        </Box>
      </Box>
    </Box>
  );
}
