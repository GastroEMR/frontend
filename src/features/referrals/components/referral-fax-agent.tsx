import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import { CustomButton, CustomInput, CustomLabel, CustomRadio, CustomSelect, MaterialSymbol, PillTabs } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { palette } from '../../../theme/palette';
import { chartDocumentsPath, FAX_TYPES, NEW_CHART, type AgentFax, type AgentPage, type AgentPatient, type FaxType } from '../data/fax-agent-data';
import {
  AGENT_BADGE,
  agentEmail,
  editKey,
  effectsOf,
  filingSteps,
  lockReason,
  patientStatus,
  readingSteps,
  filedTo,
  resultsOf,
  type AgentStatus,
  type FaxAgent,
  watchedSender,
  senderOf,
} from '../hooks/use-fax-agent';
import AgentLookedAt from '../../settings/components/agent-looked-at';
import AgentWorking from './agent-working';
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
  quietSx,
  resultsSx,
  sectionHeadSx,
  textSx,
  titleSx,
} from './referral-fax-agent-styles';
import { buttonMd } from './referral-control-styles';
import AgentModeNote from '../../settings/components/agent-mode-note';
import { matchOf, requestFor } from '../../leads/hooks/use-screening';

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

/** The same patient also asked for a visit themselves: the referring office faxes the chart note and hands them the card. */
function RequestNote({ patient }: { patient: AgentPatient }) {
  const found = requestFor(patient.extracted);
  if (!found) return null;
  const from = `${found.screening.source === 'QR card' ? 'the QR card' : 'the referral link'} at ${time(found.screening.received)}`;
  // A possible match stays a question until staff answer it on the lead.
  const decided = matchOf(found.match, found.screening.phone);
  if (decided === 'other') return null;
  return (
    <Typography sx={quietSx}>
      {found.match === 'sure' ? `This patient also sent a request from ${from}. ` : decided === 'same' ? `Staff confirmed that the request from ${from} is from this patient. ` : `A request from ${from} may be from this patient: the last name and phone are the same. Check the birth date, then say on the lead whether it is the same patient. `}
      <Box component={Link} to="/leads/active" sx={{ fontWeight: 600, color: palette.primary.main }}>See {found.screening.first} {found.screening.last} in Leads</Box>
    </Typography>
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
        <RequestNote patient={patient} />

        <Box sx={boxSx}>
          <Box sx={sectionHeadSx}>
            <Typography component="h4" sx={headingSx}>What the agent read</Typography>
            <Box component="span" sx={quietSx}>{patient.readNote}</Box>
          </Box>
          <Box sx={fieldsSx}>
            {patient.fields.map(({ label, value, mark }) => (
              <Box key={label}>
                <CustomLabel label={label} />
                <CustomInput
                  name={editKey(patient, label)}
                  ariaLabel={label}
                  placeholder="Not on the fax"
                  value={state.edits[editKey(patient, label)] ?? value}
                  onChange={(event) => put('edits', editKey(patient, label), event.target.value)}
                />
                {mark && state.edits[editKey(patient, label)] === undefined ? <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.warning['70'] }}>{mark}</Typography> : null}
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
  const mrn = filedTo(fax, patient, agent.state);
  const chart = patient.options.find(({ id }) => id === mrn);
  return (
    <Box sx={agentScrollSx}>
      <div>
        <Typography component="h4" sx={titleSx}>{patient.name} is filed</Typography>
        <Typography sx={quietSx}>{fax.approvedBy ? `Approved by ${fax.approvedBy}.` : agent.state.alone[patient.id] ? `Nobody approved this. The agent runs fully autonomous, and ${agent.state.choice[patient.id] === NEW_CHART ? 'no chart looked similar to this referral, so it created one' : 'the name and birth date matched exactly one chart'}.` : 'You approved this. The agent did the rest.'}</Typography>
      </div>
      <Box component="ul" sx={resultsSx}>
        {resultsOf(patient, agent.state).map((result) => (
          <li key={result}>
            <MaterialSymbol name="check_circle" size={16} />
            <span>{result}</span>
          </li>
        ))}
      </Box>
      <RequestNote patient={patient} />
      {agent.state.alone[patient.id] ? <AgentLookedAt at={agent.state.looked[patient.id]} undo="Undo filing" onLook={() => agent.look(patient)} /> : null}
      {chart ? <Typography sx={quietSx}><Box component={Link} to={chartDocumentsPath(chart.title)} sx={{ fontWeight: 600, color: palette.primary.main }}>See the pages in the chart</Box> (Documents)</Typography> : null}
      <Box sx={boxSx}>
        <Typography component="h4" sx={headingSx}>History</Typography>
        <Box sx={historySx}>
          <span>{time(agent.state.read[fax.id]) || received.add(1, 'minute').format('hh:mm A')}</span>
          <span>Fax agent read the fax and proposed filing</span>
          <span>{fax.approvedBy ? received.add(14, 'minute').format('hh:mm A') : time(agent.state.decidedAt[patient.id])}</span>
          <span>{agent.state.alone[patient.id] ? 'Fax agent filed it on its own' : `${fax.approvedBy ?? 'You'} approved`}</span>
        </Box>
      </Box>
      {fax.approvedBy ? null : (
        <Box sx={boxSx}>
          <div>
            <CustomButton variant="outline" sx={buttonMd} onClick={() => agent.decide(patient, undefined)}>
              Undo filing
            </CustomButton>
          </div>
          <Typography sx={quietSx}>Takes the pages back out, closes the task and returns this to Needs approval. A portal invite that already went out cannot be taken back.</Typography>
        </Box>
      )}
    </Box>
  );
}

/** The agent has nothing to approve: still reading, read again as the wrong type, stopped for a person, or set aside as advertising. */
function Stopped({ fax, status, agent }: { fax: AgentFax; status: AgentStatus; agent: FaxAgent }) {
  const { state, put } = agent;
  const again = state.retyped[fax.id];
  const goBack = again ? (
    <div>
      <CustomButton
        variant="outline"
        sx={buttonMd}
        onClick={() => {
          put('read', fax.id, dayjs().toISOString());
          put('retyped', fax.id, undefined);
        }}
      >
        Go back to the first type
      </CustomButton>
    </div>
  ) : null;
  if (status === 'working') {
    return (
      <Box sx={agentScrollSx}>
        <AgentWorking
          title={again ? `Reading again as: ${again}` : 'Reading this fax'}
          steps={readingSteps(fax, again)}
          onDone={() => {
            put('read', fax.id, dayjs().toISOString());
            put('opened', fax.id, true);
          }}
        />
        {goBack}
      </Box>
    );
  }
  if (again) {
    return (
      <Box sx={agentScrollSx}>
        <Typography component="h4" sx={titleSx}>This does not read as: {again}.</Typography>
        <Typography sx={textSx}>The agent could not find what that type needs, so it drafted nothing. Go back to the first type, or use Process document to finish this fax by hand.</Typography>
        {goBack}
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
          Assigned to you at {time(taken)}. Finish it with Process document, or reject it from the menu.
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
  // The patient whose approval the agent is carrying out.
  const [filing, setFiling] = useState('');
  const patient = fax.patients.find(({ id }) => id === open);
  const reading = status === 'working';
  const retyped = agent.state.retyped[fax.id];
  const own = patient && !reading && (!retyped || retyped === fax.type) ? patientStatus(fax, patient, agent.state) : undefined;
  const sender = watchedSender(fax, agent.state);
  const senderNote = senderOf(fax, agent.state)?.note;
  // Filed with nobody approving, and nobody has looked at this patient yet.
  const unseen = patient && own === 'done' && agent.state.alone[patient.id] && !agent.state.looked[patient.id];
  const page = (reading ? fax.page : undefined) ?? patient?.page ?? fax.page;
  const opening = !reading && !agent.state.opened[fax.id];
  const isFiling = Boolean(patient) && filing === open;
  const unchecked = patient?.check && own === 'review' && !agent.state.confirmed[patient.id] ? patient.check.field : undefined;

  const approve = (approved: AgentPatient) => {
    agent.decide(approved, 'done');
    setFiling(approved.id);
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
            {isFiling ? <AgentPill tone="info" label="Filing" /> : <AgentPill {...AGENT_BADGE[unseen ? 'alone' : own ?? status]} />}
            <Box sx={{ ml: 'auto' }}>
              <TonePill tone="neutral" label="Simulated" />
            </Box>
            <AgentModeNote agent="fax" name="The fax agent" alone="It files a fax with no approval when every patient on it matches exactly one chart, or is a referral with a name and birth date that no chart looks similar to. A second possible chart or an unsure field still comes to a person." />
            {sender ? <Box sx={{ ...quietSx, width: '100%' } as never}>Staff corrected {sender.corrected} of the last {sender.faxes} faxes from {sender.from}, so the agent never files this sender’s faxes alone.</Box> : null}
            {senderNote ? <Box sx={{ ...quietSx, width: '100%' } as never}><strong>Note for faxes from this sender:</strong> {senderNote}</Box> : null}
          </Box>
          {own === 'review' && !opening ? (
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
                    if (event.target.value === fax.type) return;
                    agent.put('read', fax.id, '');
                    agent.put('retyped', fax.id, event.target.value as FaxType);
                  }}
                />
              </Box>
              <Box component="span" sx={quietSx}>{retyped && retyped === fax.type ? 'Corrected by you. The agent read the fax again.' : 'Wrong? Change it and the agent reads the fax again.'}</Box>
            </Box>
          ) : null}
          {fax.patients.length > 1 && own && !opening ? (
            <Box sx={agentHeadSx}>
              <Box component="span" sx={quietSx}>{fax.patients.length} patients in this fax. {fax.patients.every(({ id }) => agent.state.alone[id]) ? 'The agent filed each one on its own.' : 'Approve each one separately.'}</Box>
              <PillTabs
                value={open}
                options={fax.patients.map(({ id, name }) => ({ value: id, label: name }))}
                onChange={setOpen}
                ariaLabel="Patient in this fax"
              />
            </Box>
          ) : null}

          {opening ? (
            <Box sx={agentScrollSx}>
              <AgentWorking
                title="Opening this fax"
                steps={['Loading what the agent read', ...(fax.patients.length ? ['Loading the matching charts'] : [])]}
                pace={500}
                onDone={() => agent.put('opened', fax.id, true)}
              />
            </Box>
          ) : (
            <>
              {patient && own === 'review' ? <Proposal key={patient.id} patient={patient} agent={agent} onApprove={() => approve(patient)} /> : null}
              {patient && own === 'done' && !isFiling ? <Filed fax={fax} patient={patient} agent={agent} /> : null}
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
              {patient && isFiling ? (
                <Box sx={agentScrollSx}>
                  <AgentWorking
                    key={patient.id}
                    title={`Filing ${patient.name}`}
                    steps={filingSteps(patient, agent.state)}
                    pace={900}
                    onDone={() => {
                      setFiling('');
                      onSuccess(`${patient.name} approved and filed.`);
                    }}
                  />
                </Box>
              ) : null}
            </>
          )}
        </Box>
      </Box>
    </>
  );
}
