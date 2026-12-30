import { useState } from 'react';
import { Box } from '@mui/material';
import { CustomButton, CustomDialog, CustomInput, CustomLabel, CustomSelect } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { FAX_TYPES, type AgentFax } from '../data/fax-agent-data';
import { DESK_STAFF, FAX_TEAMS } from '../data/fax-desk-data';
import { bucketCounts, bucketLock, bucketOf, dueOf, staffName, workByLock, workDays, type FaxDesk } from '../hooks/use-fax-desk';
import { TonePill } from './referral-badges';
import { buttonSm, dialogWidth } from './referral-control-styles';
import { bucketAddSx, bucketChipsSx, bucketLabelSx, bucketRowSx, deskLineSx, deskLockSx, deskNoteSx, deskStripSx, faxTypesSx } from './referral-fax-desk-styles';
import { chipSx } from './referral-queue-styles';

const today = () => dayjs().format('YYYY-MM-DD');

/** Under the fax header: which bucket it is in, who works it and by which day. A design on the sample faxes. */
export function FaxDeskStrip({ fax, desk, onSuccess }: { fax: AgentFax; desk: FaxDesk; onSuccess: (message: string) => void }) {
  const [lock, setLock] = useState('');
  const item = desk.state.items[fax.id];
  const urgent = Boolean(fax.alert);
  const select = (name: string, label: string, value: string, items: { value: string; label: string }[], onPick: (value: string) => void) => (
    <div>
      <CustomLabel label={label} />
      <CustomSelect name={`${name}-${fax.id}`} placeholder="Select" ariaLabel={label} value={value} items={items} enableDeselect={false} searchable={false} fontSize="14px" onChange={(event) => onPick(String(event.target.value ?? ''))} />
    </div>
  );
  return (
    <Box component="section" aria-label="Fax desk" sx={deskStripSx}>
      {select('desk-bucket', 'Bucket', bucketOf(fax, desk.state), desk.state.buckets.map((bucket) => ({ value: bucket, label: bucket })), (bucket) => {
        desk.change(fax.id, { bucket });
        onSuccess(`Moved to ${bucket}.`);
      })}
      {select('desk-owner', 'Assigned To', item?.to ?? '', DESK_STAFF.map(({ id, name }) => ({ value: id, label: name })), (to) => {
        desk.change(fax.id, { to });
        onSuccess(`Assigned to ${staffName(to)}.`);
      })}
      {select('desk-day', 'Work By', item?.workBy ?? '', workDays(today()), (workBy) => {
        const reason = workByLock(workBy, today(), urgent);
        setLock(reason);
        if (reason) return;
        desk.change(fax.id, { workBy });
        onSuccess(`Work-by day set: ${dueOf(workBy, today())?.label.toLowerCase()}.`);
      })}
      {lock ? <Box role="alert" sx={deskLockSx}>{lock}</Box> : null}
      <Box sx={deskNoteSx}>
        {item?.workBy && item.workBy < today() ? `This was due ${dayjs(item.workBy).format('MM-DD-YYYY')} and is still open. ` : ''}
        Simulated. The agent puts each fax in the bucket for its type; staff can move it. This type is worked by: {desk.state.types[fax.type].team}. Nothing here files or sends the fax.
      </Box>
    </Box>
  );
}

/** On a queue card: bucket, owner and day. */
export function FaxDeskLine({ fax, desk }: { fax: AgentFax; desk: FaxDesk }) {
  const item = desk.state.items[fax.id];
  const due = dueOf(item?.workBy, today());
  return (
    <Box sx={deskLineSx}>
      <span>{bucketOf(fax, desk.state)}</span>
      <span>·</span>
      <span>{desk.state.types[fax.type].team}</span>
      <span>·</span>
      <span>{staffName(item?.to) ?? 'No owner'}</span>
      {due ? <TonePill tone={due.tone} label={due.label} /> : null}
    </Box>
  );
}

/** One-time setup: staff teach the agent each fax type, the bucket it goes to and who works it. */
function FaxTypesDialog({ desk, onClose }: { desk: FaxDesk; onClose: () => void }) {
  const select = (type: string, label: string, value: string, options: readonly string[], onPick: (value: string) => void) => (
    <CustomSelect name={`${label}-${type}`} placeholder="Select" ariaLabel={`${label} for ${type}`} value={value} items={options.map((option) => ({ value: option, label: option }))} enableDeselect={false} searchable={false} fontSize="14px" onChange={(event) => onPick(String(event.target.value ?? ''))} />
  );
  return (
    <CustomDialog title="Fax types" open onClose={onClose} closeOnEscape width={dialogWidth('40rem')}>
      <Box sx={faxTypesSx}>
        <Box component="p">Simulated. Teach the agent each fax type: the bucket it goes to and who works it. A fax staff already moved stays where it is.</Box>
        <Box component="span" role="columnheader">Fax Type</Box>
        <Box component="span" role="columnheader">Bucket</Box>
        <Box component="span" role="columnheader">Who Works It</Box>
        {FAX_TYPES.map((type) => (
          <Box key={type} sx={{ display: 'contents' }}>
            <span>{type}</span>
            {select(type, 'Bucket', desk.state.types[type].bucket, desk.state.buckets, (bucket) => desk.setType(type, { bucket }))}
            {select(type, 'Who works it', desk.state.types[type].team, FAX_TEAMS, (team) => desk.setType(type, { team }))}
          </Box>
        ))}
      </Box>
    </CustomDialog>
  );
}

/** Under the quick views: one chip per bucket with its count, a way to add a bucket, and the fax types setup. */
export function BucketChips({ faxes, desk, bucket, onBucketChange }: { faxes: AgentFax[]; desk: FaxDesk; bucket: string; onBucketChange: (bucket: string) => void }) {
  const [adding, setAdding] = useState(false);
  const [teaching, setTeaching] = useState(false);
  const [name, setName] = useState('');
  const [tried, setTried] = useState(false);
  const counts = bucketCounts(faxes, desk.state);
  const lock = bucketLock(name, desk.state.buckets);
  const close = () => { setAdding(false); setName(''); setTried(false); };
  return (
    <Box role="group" aria-label="Buckets" sx={bucketRowSx}>
      <Box sx={bucketChipsSx}>
        <Box component="span" sx={bucketLabelSx}>Buckets</Box>
        {['', ...desk.state.buckets].map((item) => (
          <Box key={item} component="button" type="button" aria-pressed={item === bucket} sx={chipSx(item === bucket)} onClick={() => onBucketChange(item)}>
            {item ? `${item} ${counts[item]}` : 'All'}
          </Box>
        ))}
        {adding ? null : <Box component="button" type="button" sx={chipSx(false)} onClick={() => setAdding(true)}>+ New bucket</Box>}
        <Box component="button" type="button" sx={chipSx(false)} onClick={() => setTeaching(true)}>Fax types</Box>
      </Box>
      {teaching ? <FaxTypesDialog desk={desk} onClose={() => setTeaching(false)} /> : null}
      {adding ? (
        <Box sx={bucketAddSx}>
          <CustomInput name="bucket-name" placeholder="Bucket Name" value={name} maxLength={30} hasError={tried && Boolean(lock)} errorMessage={tried ? lock : undefined} onChange={(event) => setName(event.target.value)} />
          <CustomButton size="sm" sx={buttonSm} onClick={() => { setTried(true); if (lock) return; desk.addBucket(name); close(); }}>Add</CustomButton>
          <CustomButton variant="outline" size="sm" sx={buttonSm} onClick={close}>Cancel</CustomButton>
        </Box>
      ) : null}
    </Box>
  );
}
