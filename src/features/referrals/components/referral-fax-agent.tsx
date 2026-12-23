import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton, CustomInput, CustomLabel, CustomRadio, CustomSelect, MaterialSymbol, PillTabs } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { FAX_TYPES, NEW_CHART, type AgentFax, type AgentPage, type AgentPatient, type FaxType } from '../data/fax-agent-data';
import {
  AGENT_BADGE,
  agentEmail,
  editKey,
  effectsOf,
  lockReason,
  patientStatus,
  resultsOf,
  type AgentStatus,
  type FaxAgent,
} from '../hooks/use-fax-agent';
import { AgentPill, TonePill } from './referral-badges';
import { bannerSx } from './referral-fax-styles';
import {
  agentBodySx,
  agentFootSx,
  agentHeadSx,
  agentPanelSx,
  agentScrollSx,
  boxSx,
  chartOptionSx,
  checkedSx,
  checkSx,
  conflictSx,
  effectsSx,
  fieldsSx,
  headingSx,
  historySx,
  paperLineSx,
  paperRuleSx,
  paperSx,
  paperWrapSx,
  progressSx,
  quietSx,
  resultsSx,
  sectionHeadSx,
  textSx,
  titleSx,
} from './referral-fax-agent-styles';
import { buttonMd } from './referral-control-styles';

const time = (iso: string | undefined) => (iso ? dayjs(iso).format('hh:mm A') : '');

/** The fax's page, with the line the agent is unsure of marked until someone checks it. */
function FaxPage({ page, marked }: { page: AgentPage; marked?: string }) {
  return (
    <Box component="section" aria-label="Fax page" sx={paperWrapSx}>
      <Box sx={sectionHeadSx}>
        <Box component="span" sx={quietSx}>{page.label}</Box>
        <Box component="span" sx={quietSx}>Original fax</Box>
      </Box>
      <Box sx={paperSx}>
        <strong>{page.head}</strong>
        <Box sx={page.unreadable ? { filter: 'blur(2.5px)', opacity: 0.45 } : undefined}>
          <Box sx={paperRuleSx}>{page.sub}</Box>
          {page.lines.map(([label, value]) => (
            <Box key={label} sx={paperLineSx(label === marked)}>
              <span>{label}</span>
              <strong>{value}</strong>
            </Box>
          ))}
          <Box sx={{ mt: '16px' }}>{page.note}</Box>
        </Box>
      </Box>
    </Box>
  );
}

/** The proposal for one patient: what was read, which chart, what approving does. */
function Proposal({ patient, agent, onApprove }: { patient: AgentPatient; agent: FaxAgent; onApprove: () => void }) {
  const { state, put } = agent;
  const { check } = patient;
  const confirmed = Boolean(state.confirmed[patient.id]);
  const choice = state.choice[patient.id];
  const locked = lockReason(patient, state);

  return (
    <>
      <Box sx={agentScrollSx}>
        <Typography sx={textSx}>{patient.summary}</Typography>

        <Box sx={boxSx}>
          <Box sx={sectionHeadSx}>
            <Typography component="h4" sx={headingSx}>What the agent read</Typography>
            <Box component="span" sx={quietSx}>{patient.readNote}</Box>
          </Box>
          <Box sx={fieldsSx}>
            {patient.fields.map(({ label, value }) => (
              <Box key={label}>
                <CustomLabel label={label} />
                <CustomInput
                  name={editKey(patient, label)}
                  ariaLabel={label}
                  placeholder="Not on the fax"
                  value={state.edits[editKey(patient, label)] ?? value}
                  onChange={(event) => put('edits', editKey(patient, label), event.target.value)}
                />
              </Box>
            ))}
          </Box>
          {check && !confirmed ? (
            <Box sx={checkSx}>
              <span>
                <strong>{check.field}:</strong> {check.text}
              </span>
              <CustomButton variant="outline" sx={buttonMd} onClick={() => put('confirmed', patient.id, true)}>
                Confirm {check.field}
              </CustomButton>
            </Box>
          ) : null}
          {check && confirmed ? (
            <Box sx={checkedSx}>
              <MaterialSymbol name="check_circle" size={16} />
              {check.field} confirmed by you
            </Box>
          ) : null}
          {agentEmail(patient, state) === '' ? (
            <Typography sx={quietSx}>No email on the fax. You can still approve: the chart keeps a note, and no portal invite goes out.</Typography>
          ) : null}
        </Box>

        <Box sx={boxSx} role="radiogroup" aria-label="Which chart?">
          <Typography component="h4" sx={headingSx}>Which chart?</Typography>
          {patient.options.map((option) => (
            <Box key={option.id} sx={chartOptionSx(choice === option.id)} onClick={() => put('choice', patient.id, option.id)}>
              <CustomRadio
                name={`chart-${patient.id}`}
                label={option.title}
                checked={choice === option.id}
                onChange={() => put('choice', patient.id, option.id)}
              />
              <Box component="span" sx={option.conflict ? conflictSx : quietSx}>{option.note}</Box>
            </Box>
          ))}
          {patient.options.some((option) => option.conflict && option.id === choice) ? (
            <Typography role="alert" sx={conflictSx}>{patient.conflictText}</Typography>
          ) : null}
          {patient.optionsNote ? <Typography sx={quietSx}>{patient.optionsNote}</Typography> : null}
        </Box>

        <Box sx={effectsSx}>
          <Typography component="h4" sx={headingSx}>When you approve</Typography>
          <ul>
            {effectsOf(patient, state).map((effect) => <li key={effect}>{effect}</li>)}
          </ul>
        </Box>
      </Box>

      <Box sx={agentFootSx}>
        <CustomButton sx={buttonMd} disabled={Boolean(locked)} onClick={onApprove}>
          {choice === NEW_CHART ? 'Approve and create chart' : 'Approve and file'}
        </CustomButton>
        <CustomButton variant="outline" sx={buttonMd} onClick={() => agent.decide(patient, 'dismissed')}>
          Dismiss draft
        </CustomButton>
        {locked ? <Box component="span" sx={quietSx}>{locked}</Box> : null}
      </Box>
    </>
  );
}

/** After approval: what was done, who did it, and the way back. */
function Filed({ fax, patient, agent }: { fax: AgentFax; patient: AgentPatient; agent: FaxAgent }) {
  const received = dayjs(fax.received);
  return (
    <Box sx={agentScrollSx}>
      <div>
        <Typography component="h4" sx={titleSx}>{patient.name} is filed</Typography>
        <Typography sx={quietSx}>{fax.approvedBy ? `Approved by ${fax.approvedBy}.` : 'You approved this. The agent did the rest.'}</Typography>
      </div>
      <Box component="ul" sx={resultsSx}>
        {resultsOf(patient, agent.state).map((result) => (
          <li key={result}>
            <MaterialSymbol name="check_circle" size={16} />
            <span>{result}</span>
          </li>
        ))}
      </Box>
      <Box sx={boxSx}>
        <Typography component="h4" sx={headingSx}>History</Typography>
        <Box sx={historySx}>
          <span>{received.add(1, 'minute').format('hh:mm A')}</span>
          <span>Fax agent read the fax and proposed filing</span>
          <span>{fax.approvedBy ? received.add(14, 'minute').format('hh:mm A') : time(agent.state.decidedAt[patient.id])}</span>
          <span>{fax.approvedBy ?? 'You'} approved</span>
        </Box>
      </Box>
      {fax.approvedBy ? null : (
        <Box sx={boxSx}>
          <div>
            <CustomButton variant="outline" sx={buttonMd} onClick={() => agent.decide(patient, undefined)}>
              Undo filing
            </CustomButton>
          </div>
          <Typography sx={quietSx}>Takes the pages back out and returns this to Needs approval.</Typography>
        </Box>
      )}
    </Box>
  );
}

/** The agent has nothing to approve: still reading, stopped for a person, or set aside as advertising. */
function Stopped({ fax, status, agent }: { fax: AgentFax; status: AgentStatus; agent: FaxAgent }) {
  const { state, put } = agent;
  if (status === 'working') {
    const again = state.retyped[fax.id];
    return (
      <Box sx={agentScrollSx}>
        <Typography component="h4" sx={titleSx}>{again ? `Reading again as: ${again}` : `Reading page 2 of ${fax.pages}`}</Typography>
        <Box sx={progressSx} aria-hidden />
        <Typography sx={textSx}>The draft appears here once the agent has read every page.</Typography>
        {again ? (
          <div>
            <CustomButton variant="outline" sx={buttonMd} onClick={() => put('retyped', fax.id, undefined)}>
              Go back to the first type
            </CustomButton>
          </div>
        ) : null}
      </Box>
    );
  }
  if (status === 'filtered') {
    return (
      <Box sx={agentScrollSx}>
        <Typography component="h4" sx={titleSx}>This looks like advertising.</Typography>
        <Typography sx={textSx}>No patient is named. The agent moved it out of the main list. Nothing was deleted.</Typography>
        <div>
          <CustomButton variant="outline" sx={buttonMd} onClick={() => put('restored', fax.id, true)}>
            Move to the main list
          </CustomButton>
        </div>
      </Box>
    );
  }
  const taken = state.taken[fax.id];
  return (
    <Box sx={agentScrollSx}>
      <Typography component="h4" sx={titleSx}>{fax.person?.title}</Typography>
      <Typography sx={textSx}>{fax.person?.text}</Typography>
      {taken ? (
        <Box sx={checkedSx}>
          <MaterialSymbol name="check_circle" size={16} />
          Assigned to you at {time(taken)}
        </Box>
      ) : (
        <div>
          <CustomButton sx={buttonMd} onClick={() => put('taken', fax.id, dayjs().toISOString())}>
            Take this fax
          </CustomButton>
        </div>
      )}
    </Box>
  );
}

/**
 * The Fax Intake Agent beside the fax it read. A design on sample faxes
 * (`data/fax-agent-data.ts`): approving here changes this screen only.
 */
export default function ReferralFaxAgent({
  fax,
  status,
  agent,
  onSuccess,
}: {
  fax: AgentFax;
  status: AgentStatus;
  agent: FaxAgent;
  onSuccess: (message: string) => void;
}) {
  const [open, setOpen] = useState(fax.patients[0]?.id ?? '');
  const patient = fax.patients.find(({ id }) => id === open);
  const own = patient && status !== 'working' ? patientStatus(fax, patient, agent.state) : undefined;
  const page = patient?.page ?? fax.page;
  const unchecked = patient?.check && own === 'review' && !agent.state.confirmed[patient.id] ? patient.check.field : undefined;

  const approve = (approved: AgentPatient) => {
    agent.decide(approved, 'done');
    onSuccess(`${approved.name} approved and filed.`);
  };

  return (
    <>
      {fax.alert ? (
        <Box role="alert" sx={bannerSx('critical')}>
          <MaterialSymbol name="error" size={16} />
          <span>{fax.alert}</span>
        </Box>
      ) : null}
      <Box sx={agentBodySx}>
        {page ? <FaxPage page={page} marked={unchecked} /> : null}
        <Box component="section" aria-label="Fax agent" sx={agentPanelSx}>
          <Box sx={agentHeadSx}>
            <Typography component="h3" sx={headingSx}>Fax agent</Typography>
            <AgentPill {...AGENT_BADGE[own ?? status]} />
            <Box sx={{ ml: 'auto' }}>
              <TonePill tone="neutral" label="Simulated" />
            </Box>
          </Box>
          {own === 'review' ? (
            <Box sx={agentHeadSx}>
              <Box component="span" sx={quietSx}>Type</Box>
              <Box sx={{ flex: '0 1 230px' }}>
                <CustomSelect
                  name="fax-type"
                  placeholder="Select"
                  ariaLabel="Fax type. Change it if the agent got it wrong"
                  value={fax.type}
                  items={FAX_TYPES.map((type) => ({ value: type, label: type }))}
                  enableDeselect={false}
                  searchable={false}
                  fontSize="14px"
                  onChange={(event) => {
                    if (event.target.value !== fax.type) agent.put('retyped', fax.id, event.target.value as FaxType);
                  }}
                />
              </Box>
              <Box component="span" sx={quietSx}>Wrong? Change it and the agent reads the fax again.</Box>
            </Box>
          ) : null}
          {fax.patients.length > 1 && status !== 'working' ? (
            <Box sx={agentHeadSx}>
              <Box component="span" sx={quietSx}>{fax.patients.length} patients in this fax. Approve each one separately.</Box>
              <PillTabs
                value={open}
                options={fax.patients.map(({ id, name }) => ({ value: id, label: name }))}
                onChange={setOpen}
                ariaLabel="Patient in this fax"
              />
            </Box>
          ) : null}

          {patient && own === 'review' ? <Proposal key={patient.id} patient={patient} agent={agent} onApprove={() => approve(patient)} /> : null}
          {patient && own === 'done' ? <Filed fax={fax} patient={patient} agent={agent} /> : null}
          {patient && own === 'dismissed' ? (
            <Box sx={agentScrollSx}>
              <Typography sx={textSx}>You dismissed the agent's draft. Nothing was filed. Use Process document to finish this fax by hand.</Typography>
              <div>
                <CustomButton variant="outline" sx={buttonMd} onClick={() => agent.decide(patient, undefined)}>
                  Bring the draft back
                </CustomButton>
              </div>
            </Box>
          ) : null}
          {own ? null : <Stopped fax={fax} status={status} agent={agent} />}
        </Box>
      </Box>
    </>
  );
}
