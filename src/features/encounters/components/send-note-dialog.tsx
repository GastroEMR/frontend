import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton, CustomCheckbox, CustomDialog, CustomInput, CustomLabel, CustomSelect, MaterialSymbol, PillTabs } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { palette } from '../../../theme/palette';
import { TonePill } from '../../referrals/components/referral-badges';
import { checkedSx, headingSx, quietSx, textSx } from '../../referrals/components/referral-fax-agent-styles';
import { noteSx } from '../../schedule/components/coverage-run-styles';
import { SAMPLE_PRESCRIPTIONS, SAMPLE_RECEIVERS } from '../data/note-send-data';
import { addressLock, addressOf, prescriptionLock, receiversFor, sendLock, startChoice, type SendChoice, type SendHow, type SendWhat, type SentItem } from '../hooks/use-note-send';

const START: SendChoice = startChoice('note', 'fax');
const OTHER = 'other';

/**
 * From a signed note: send the note by fax or email, or fax a prescription written at the visit to the pharmacy.
 * A design on sample receivers and prescriptions (`data/note-send-data.ts`): nothing is sent.
 */
export default function SendNoteDialog({ open, noteTitle, patient, signed, sent, onSend, onClose }: {
  open: boolean;
  noteTitle: string;
  patient: string;
  signed: boolean;
  /** What already left from this note, newest first. */
  sent: SentItem[];
  onSend: (choice: SendChoice) => void;
  onClose: () => void;
}) {
  const [choice, setChoice] = useState(START);
  const [tried, setTried] = useState(false);
  const receivers = receiversFor(choice.what, choice.how);
  const lock = sendLock(choice, signed);

  /** A new kind or way starts from its first receiver, so the address is never left over from the other one. */
  const start = (what: SendWhat, how: SendHow) => {
    setChoice(startChoice(what, how, what === 'prescription' ? choice.prescriptions : []));
    setTried(false);
  };
  const pickReceiver = (id: string) => setChoice({ ...choice, receiver: id === OTHER ? undefined : id, to: addressOf(SAMPLE_RECEIVERS.find((row) => row.id === id), choice.how) });
  const close = () => { setChoice(START); setTried(false); onClose(); };

  return (
    <CustomDialog
      title="Send from this note"
      open={open}
      onClose={close}
      width={{ xs: '96vw', sm: 560 }}
      actions={(
        <>
          <CustomButton variant="outline" onClick={close}>Close</CustomButton>
          <CustomButton icon={<MaterialSymbol name="send" size={16} />} onClick={() => { setTried(true); if (lock) return; onSend(choice); setChoice(START); setTried(false); }}>
            {choice.how === 'fax' ? 'Send fax' : 'Send email'}
          </CustomButton>
        </>
      )}
    >
      <Box sx={{ display: 'grid', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Typography sx={textSx}>{noteTitle} of {patient}</Typography>
          <TonePill tone="neutral" label="Simulated" />
        </Box>

        <PillTabs ariaLabel="What to send" value={choice.what} options={[{ value: 'note', label: 'Signed visit note' }, { value: 'prescription', label: 'Prescription' }]} onChange={(what) => start(what, what === 'prescription' ? 'fax' : choice.how)} />

        {choice.what === 'note' ? (
          <PillTabs ariaLabel="How to send" value={choice.how} options={[{ value: 'fax', label: 'Fax' }, { value: 'email', label: 'Email' }]} onChange={(how) => start('note', how)} />
        ) : (
          <Box component="fieldset" sx={{ m: 0, p: 0, border: 0, display: 'grid', gap: 0.5 }}>
            <Typography component="legend" sx={[headingSx, { p: 0, mb: 0.5 }] as never}>Prescriptions written at this visit</Typography>
            {SAMPLE_PRESCRIPTIONS.map((prescription) => {
              const blocked = prescriptionLock(prescription);
              const { id, name, sig, quantity, refills } = prescription;
              return (
                <Box key={id} sx={{ display: 'grid', gap: '2px' }}>
                  <CustomCheckbox
                    label={name}
                    checked={choice.prescriptions.includes(id)}
                    disabled={Boolean(blocked)}
                    onChange={() => setChoice({ ...choice, prescriptions: choice.prescriptions.includes(id) ? choice.prescriptions.filter((row) => row !== id) : [...choice.prescriptions, id] })}
                  />
                  <Box component="span" sx={[quietSx, { pl: '30px' }] as never}>{blocked || `${sig}. ${quantity}, ${refills} refill${refills === 1 ? '' : 's'}.`}</Box>
                </Box>
              );
            })}
          </Box>
        )}

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
          <div>
            <CustomLabel label={choice.what === 'prescription' ? 'Pharmacy' : 'Send To'} />
            <CustomSelect
              name="send-receiver"
              placeholder="Select"
              ariaLabel={choice.what === 'prescription' ? 'Pharmacy' : 'Send To'}
              value={choice.receiver ?? OTHER}
              items={[...receivers.map(({ id, name, role }) => ({ value: id, label: `${name} (${role})` })), { value: OTHER, label: 'Someone else' }]}
              enableDeselect={false}
              searchable={false}
              fontSize="14px"
              onChange={(event) => pickReceiver(String(event.target.value))}
            />
          </div>
          <div>
            <CustomLabel label={choice.how === 'fax' ? 'Fax Number' : 'Email'} isRequired />
            <CustomInput
              name="send-to"
              placeholder={choice.how === 'fax' ? 'Enter Fax Number' : 'Enter Email'}
              value={choice.to}
              hasError={tried && Boolean(addressLock(choice))}
              onChange={(event) => setChoice({ ...choice, to: event.target.value })}
            />
          </div>
        </Box>

        {tried && lock ? <Typography role="alert" sx={{ fontSize: 13, color: palette.negative['70'] }}>{lock}</Typography> : null}

        <Box sx={noteSx()} role="note">
          <MaterialSymbol name="warning" size={18} />
          <div>
            <strong>{choice.what === 'note' ? 'Only this patient’s signed note is sent' : 'Fax is for pharmacies that do not take electronic prescriptions'}</strong>
            {choice.what === 'note'
              ? 'It goes with the practice cover sheet. The send is written to the chart with who sent it, to whom and when.'
              : 'The fax carries the prescriber’s name, license number and signature. A controlled substance never goes by fax from here.'}
          </div>
        </Box>

        {sent.length ? (
          <div>
            <Typography component="h3" sx={headingSx}>Sent from this note</Typography>
            {sent.map(({ id, label, sentAt }) => (
              <Box key={id} sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />{label}. By you at {dayjs(sentAt).format('hh:mm A')}.</Box>
            ))}
          </div>
        ) : null}
      </Box>
    </CustomDialog>
  );
}
