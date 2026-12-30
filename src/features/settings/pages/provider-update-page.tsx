import { useState, type ReactNode } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import { useNavigate } from 'react-router-dom';
import { CustomButton, CustomDialog, CustomInput, CustomLabel, CustomSelect, DataTable, MaterialSymbol, listPageSx, listToolbarSx, type DataTableColumn } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import dayjs from '../../../lib/dayjs';
import { formatPhoneNumber } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd, buttonSm } from '../../referrals/components/referral-control-styles';
import AgentModeNote from '../components/agent-mode-note';
import ProviderDirectoryPicker from '../components/provider-directory-picker';
import {
  CHECK_MONTHS, DEFAULT_RADIUS, FIELD_LABEL, RADIUS_OPTIONS, SOURCE_LABEL, type DirectoryProvider, type ReferringProvider,
} from '../data/provider-update';
import { modeOf } from '../hooks/use-ai-agents';
import {
  AGENT_ID, DIRECTORY, changeState, changesOf, contactOf, inRadius, nextCheck, outcomeOf, useProviderUpdate, valueLock, type Change, type ChangeState, type Outcome,
} from '../hooks/use-provider-update';
import { headingSx, quietSx, scrollSx, sheetSx } from './estimate-rules-styles';

const day = (value: string) => dayjs(value).format('MM-DD-YYYY');
const wrapSx = { whiteSpace: 'normal' } as const;

const OUTCOME: Record<Outcome, Parameters<typeof TonePill>[0]> = {
  unchanged: { tone: 'success', label: 'Checked, nothing changed' },
  review: { tone: 'warning', label: 'Change to review' },
  updated: { tone: 'info', label: 'Updated' },
  call: { tone: 'critical', label: 'Call the office' },
  confirmed: { tone: 'success', label: 'Confirmed by phone' },
  inactive: { tone: 'neutral', label: 'Not active' },
};

const DECIDED: Record<Exclude<ChangeState, 'waiting'>, ReactNode> = {
  approved: <TonePill tone="success" label="Approved" />,
  rejected: <TonePill tone="neutral" label="Rejected" />,
  alone: <AgentPill tone="info" label="Saved by agent" />,
};

function Section({ title, why, children }: { title: string; why: string; children: ReactNode }) {
  return (
    <Box component="section" aria-label={title} sx={{ py: 3, '& + &': { borderTop: `1px solid ${palette.neutral['10']}` } }}>
      <Typography component="h2" sx={headingSx}>{title}</Typography>
      <Typography sx={[quietSx, { mt: 0.5, mb: 1.5, maxWidth: 860 }]}>{why}</Typography>
      {children}
    </Box>
  );
}

/** Edit the new value before it is saved, for example to pick the website's number over the registry's. */
function EditChange({ change, onSave, onClose }: { change: Change; onSave: (value: string) => void; onClose: () => void }) {
  const [value, setValue] = useState(change.proposed);
  const [tried, setTried] = useState(false);
  const lock = valueLock(change.field, value);
  return (
    <CustomDialog
      open title={`Edit ${FIELD_LABEL[change.field]}`} width={{ xs: '92vw', sm: 480 }} onClose={onClose}
      actions={(
        <>
          <CustomButton variant="outline" onClick={onClose}>Cancel</CustomButton>
          <CustomButton onClick={() => { setTried(true); if (!lock) onSave(change.field === 'address' ? value.trim() : formatPhoneNumber(value)); }}>Save and approve</CustomButton>
        </>
      )}
    >
      <Box sx={{ display: 'grid', gap: 1.5, p: 2 }}>
        <Typography sx={quietSx}>{change.provider.name}. On record: {change.old}</Typography>
        <Box>
          <CustomLabel label={`New ${FIELD_LABEL[change.field]}`} isRequired />
          <CustomInput name="change-value" placeholder="Enter the new value" value={value} phone={change.field !== 'address'} hasError={tried && Boolean(lock)} errorMessage={tried ? lock || undefined : undefined} onChange={(event) => setValue(event.target.value)} />
        </Box>
      </Box>
    </CustomDialog>
  );
}

/** The directory picker as a demo: select a provider, the fields fill in, and the provider joins the list. */
function AddFromDirectory({ radius, onAdd, onClose }: { radius: number; onAdd: (provider: DirectoryProvider) => void; onClose: () => void }) {
  const [picked, setPicked] = useState<DirectoryProvider>();
  return (
    <CustomDialog
      open title="Add from Directory" width={{ xs: '92vw', sm: 640 }} onClose={onClose}
      actions={(
        <>
          <CustomButton variant="outline" onClick={onClose}>Cancel</CustomButton>
          <CustomButton disabled={!picked} onClick={() => picked && onAdd(picked)}>Add to provider list</CustomButton>
        </>
      )}
    >
      <Box sx={{ display: 'grid', gap: 2, p: 2 }}>
        <Typography sx={quietSx}>For a self-referred patient, or a referral with no referring provider. Select the provider and the fields fill in. Nothing is typed.</Typography>
        <ProviderDirectoryPicker radius={radius} onPick={setPicked} />
      </Box>
    </CustomDialog>
  );
}

/**
 * Settings → AI Agents → Provider Update: the referring provider list, the 6-month contact check and the changes it
 * prepared. A design on sample data (`data/provider-update.ts`): nothing is looked up and no record is changed.
 */
export default function ProviderUpdatePage() {
  const navigate = useNavigate();
  const { providers, decisions, calls, approve, reject, call, addFromDirectory } = useProviderUpdate();
  const { showSuccess, showError, snackbar } = useSnackbar();
  const [radius, setRadius] = useState<number>(DEFAULT_RADIUS);
  const [editing, setEditing] = useState<Change>();
  const [adding, setAdding] = useState(false);
  const mode = modeOf(AGENT_ID);
  const changes = providers.flatMap(changesOf);
  const toCall = providers.filter(({ result }) => result !== 'found');
  const waiting = changes.filter((change) => changeState(change, mode, decisions) === 'waiting').length;
  const lastRun = providers.map(({ lastChecked }) => lastChecked).sort().at(-1);
  const nextDue = providers.map(({ lastChecked }) => nextCheck(lastChecked)).sort()[0];

  const changeColumns: DataTableColumn<Change>[] = [
    { id: 'provider', label: 'Provider', width: '17%', render: ({ provider, field }) => <><Box sx={{ fontWeight: 600, ...wrapSx }}>{provider.name}</Box><Box sx={quietSx}>{FIELD_LABEL[field]}</Box></> },
    { id: 'old', label: 'Old Value', width: '16%', render: ({ old }) => <Box sx={wrapSx}>{old}</Box> },
    {
      id: 'new', label: 'New Value', width: '16%',
      render: (change) => <Box sx={{ fontWeight: 600, ...wrapSx }}>{decisions[change.id]?.value ?? change.proposed}</Box>,
    },
    {
      id: 'source', label: 'Source', width: '27%',
      render: ({ found, agree }) => (
        <Box sx={wrapSx}>
          <div>{SOURCE_LABEL.npi}: {found.npi ?? 'not shown'}</div>
          <div>{SOURCE_LABEL.website}: {found.website ?? 'not shown'}</div>
          <Box sx={{ mt: 0.5 }}><TonePill tone={agree ? 'success' : 'warning'} label={agree ? 'Both sources agree' : 'Sources do not agree'} /></Box>
        </Box>
      ),
    },
    {
      id: 'actions', label: 'Actions', width: '24%',
      render: (change) => {
        const state = changeState(change, mode, decisions);
        if (state !== 'waiting') return DECIDED[state];
        return (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
            <CustomButton sx={buttonSm} aria-label={`Approve the new ${FIELD_LABEL[change.field].toLowerCase()} of ${change.provider.name}`} onClick={() => { approve(change); showSuccess(`${FIELD_LABEL[change.field]} updated for ${change.provider.name}. Referrals and faxes now use it.`); }}>Approve</CustomButton>
            <CustomButton variant="outline" sx={buttonSm} onClick={() => setEditing(change)}>Edit</CustomButton>
            <CustomButton variant="outline" sx={buttonSm} onClick={() => { reject(change); showSuccess('Change rejected. The record stays as it was.'); }}>Reject</CustomButton>
          </Box>
        );
      },
    },
  ];

  const providerColumns: DataTableColumn<ReferringProvider>[] = [
    { id: 'name', label: 'Provider', width: '20%', render: (row) => <><Box sx={{ fontWeight: 600, ...wrapSx }}>{row.name}</Box><Box sx={{ ...quietSx, ...wrapSx }}>{row.specialty} · NPI {row.npi}</Box></> },
    { id: 'practice', label: 'Practice', width: '24%', render: (row) => <Box sx={wrapSx}>{row.practice}<Box sx={quietSx}>{contactOf(row, mode, decisions).address}</Box></Box> },
    { id: 'phone', label: 'Phone', width: '12%', render: (row) => contactOf(row, mode, decisions).phone },
    { id: 'fax', label: 'Fax', width: '12%', render: (row) => contactOf(row, mode, decisions).fax },
    { id: 'checked', label: 'Last Checked', width: '10%', render: (row) => day(row.lastChecked) },
    { id: 'next', label: 'Next Check', width: '10%', render: (row) => (calls[row.id] === 'inactive' ? '-' : day(nextCheck(row.lastChecked))) },
    { id: 'outcome', label: 'Result', width: '12%', render: (row) => <TonePill {...OUTCOME[outcomeOf(row, mode, decisions, calls)]} /> },
  ];

  return (
    <Box sx={listPageSx}>
      <Box sx={listToolbarSx}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <IconButton aria-label="Back to settings" onClick={() => navigate('/settings')} sx={{ color: palette.text.primary, p: 0.75 }}>
            <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
          </IconButton>
          <Typography component="h1" sx={{ fontSize: 18, fontWeight: 600, color: palette.text.primary }}>Referring Provider Update</Typography>
          <TonePill tone="neutral" label="Simulated" />
        </Box>
        <CustomButton sx={buttonMd} icon={<MaterialSymbol name="add" size={18} />} onClick={() => setAdding(true)}>Add from directory</CustomButton>
      </Box>
      <AgentModeNote agent={AGENT_ID} name="Referring provider update" alone="It saves a change alone only when the NPI registry and the provider's website show the same value. Every other change waits for staff." />

      <Box sx={sheetSx}>
        <Box sx={scrollSx}>
          <Section title="Contact check" why={`Every ${CHECK_MONTHS} months the agent looks each referring provider up in the NPI registry by NPI, and on the provider's own website. It compares the phone number, fax number and address with the record. The agent never contacts a provider's office.`}>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 2, md: 5 }, fontSize: 14, color: palette.neutral['80'] }}>
              <div><Box sx={quietSx}>Providers in the list</Box><strong>{providers.length}</strong></div>
              <div><Box sx={quietSx}>Last checked</Box><strong>{lastRun ? day(lastRun) : '-'}</strong></div>
              <div><Box sx={quietSx}>Next check</Box><strong>{nextDue ? day(nextDue) : '-'}</strong></div>
              <div><Box sx={quietSx}>Changes waiting for staff</Box><strong>{waiting}</strong></div>
              <div><Box sx={quietSx}>Offices to call</Box><strong>{toCall.filter(({ id }) => !calls[id]).length}</strong></div>
            </Box>
          </Section>

          <Section title="Changes to review" why="Each change shows the old value and the new value side by side, with where the agent found it. Approve, edit or reject. Fully autonomous, the agent saves alone only when the NPI registry and the website show the same value.">
            <DataTable ariaLabel="Changes to review" columns={changeColumns} rows={changes} getRowKey={(change) => change.id} tableLayout="fixed" minWidth={900} />
          </Section>

          <Section title="Not found, or retired" why="The agent could not confirm these providers. Staff call the provider's office to confirm, then update the record or mark the provider not active. The agent never contacts the office.">
            <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1.5, fontSize: 14, color: palette.neutral['80'] }}>
              {toCall.map((row) => (
                <Box component="li" key={row.id} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
                  <Box sx={{ flex: '1 1 320px' }}>
                    <strong>{row.name}</strong>, {row.practice}. {row.result === 'retired' ? 'The NPI registry shows this provider as retired.' : 'Not found in the NPI registry or on a website.'}
                    <Box sx={quietSx}>Call {row.phone} to confirm.</Box>
                  </Box>
                  {calls[row.id] ? <TonePill {...OUTCOME[calls[row.id]!]} /> : (
                    <>
                      <CustomButton variant="outline" sx={buttonSm} onClick={() => { call(row.id, 'confirmed'); showSuccess(`${row.name} confirmed by phone. The record stays active.`); }}>Confirmed by phone</CustomButton>
                      <CustomButton variant="outline" sx={buttonSm} onClick={() => { call(row.id, 'inactive'); showSuccess(`${row.name} marked not active.`); }}>Mark not active</CustomButton>
                    </>
                  )}
                </Box>
              ))}
              {toCall.length ? null : <Typography sx={quietSx}>None. Every provider was found.</Typography>}
            </Box>
          </Section>

          <Section title="Provider list" why="The referring providers of the practice, with the day of the last check and of the next one. An approved change shows here at once.">
            <DataTable ariaLabel="Referring providers" columns={providerColumns} rows={providers} getRowKey={(row) => row.id} tableLayout="fixed" minWidth={980} />
          </Section>

          <Section title="Directory" why="Providers within a set mile radius of the office, by specialty, filled from the NPI registry. Staff select a provider and the fields fill in, for a self-referred patient or a referral with no referring provider.">
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 2 }}>
              <Box sx={{ width: 220 }}>
                <CustomLabel label="Radius From the Office" />
                <CustomSelect
                  name="directory-radius" placeholder="Select" ariaLabel="Radius from the office" value={String(radius)} enableDeselect={false} searchable={false}
                  items={RADIUS_OPTIONS.map((miles) => ({ value: String(miles), label: `${miles} miles${miles === DEFAULT_RADIUS ? ' (suggested default)' : ''}` }))}
                  onChange={(event) => setRadius(Number(event.target.value))}
                />
              </Box>
              <Typography sx={[quietSx, { pb: 1 }]}>{inRadius(DIRECTORY, radius).length} of {DIRECTORY.length} sample providers are within {radius} miles.</Typography>
            </Box>
          </Section>
        </Box>
      </Box>

      {editing ? <EditChange change={editing} onClose={() => setEditing(undefined)} onSave={(value) => { approve(editing, value); setEditing(undefined); showSuccess(`${FIELD_LABEL[editing.field]} updated for ${editing.provider.name}. Referrals and faxes now use it.`); }} /> : null}
      {adding ? (
        <AddFromDirectory
          radius={radius} onClose={() => setAdding(false)}
          onAdd={(provider) => {
            if (addFromDirectory(provider)) { setAdding(false); showSuccess(`${provider.name} added to the provider list.`); } else showError(`${provider.name} is already in the provider list.`);
          }}
        />
      ) : null}
      {snackbar}
    </Box>
  );
}
