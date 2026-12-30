import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton, CustomDialog, CustomSelect, DataTable, MaterialSymbol, PillTabs, type DataTableColumn } from '../../../components/common';
import DateTimeField from '../../../components/common/date-time-field/date-time-field';
import dayjs, { type Dayjs } from '../../../lib/dayjs';
import { formatPhone } from '../../../lib/formatters';
import { CALL_WITHIN_HOURS, REACH_OUTS, shownTime } from '../../leads/data/screening-data';
import { callBy } from '../../leads/hooks/use-screening';
import { factsSx } from '../../schedule/components/coverage-run-styles';
import type { ListedReferral } from '../data/referral-list-data';
import type { AgentState } from '../hooks/use-fax-agent';
import { callMark, canClose, conversionByProvider, listedReferrals, referralStatus, REPORT_PERIODS, STATUS_TONE, useReferralList, type ProviderConversion, type ReferralList as ReferralListStore, type ReportPeriod } from '../hooks/use-referral-list';
import { TonePill } from './referral-badges';
import { buttonMd, dialogWidth } from './referral-control-styles';
import { checkedSx, headingSx, quietSx } from './referral-fax-agent-styles';
import { detailRowSx, detailSx, listHeadSx, listNoteSx, listPageSx, listTitleSx, reachCellSx, subLineSx } from './referral-list-styles';

const dayTime = (iso: string) => dayjs(iso).format('MMM D, hh:mm A');
/** What a call can end in. Scheduling itself is recorded with the appointment date. */
const REACH_RESULTS = ['Reached, will schedule', 'No answer', 'No answer, voicemail left', 'Wrong number'];

/** One referral, opened: what the fax said, the calls made, and the appointment. The front desk do all of it. */
function ReferralDetail({ row, list, onClose, onSuccess }: { row: ListedReferral; list: ReferralListStore; onClose: () => void; onSuccess: (message: string) => void }) {
  const [result, setResult] = useState(REACH_RESULTS[0]);
  const [when, setWhen] = useState<Dayjs | null>(null);
  const status = referralStatus(row);
  const mark = callMark(row);
  const made = row.reachOuts.length;
  const facts: [label: string, value: string][] = [
    ['Referring provider', `${row.referringProvider} · ${row.office}`],
    ['Reason for the referral', row.reason || 'Not on the fax'],
    ['Date of birth', row.dob ? dayjs(row.dob).format('MM-DD-YYYY') : 'Not on the fax'],
    ['Phone', row.phone ? formatPhone(row.phone) : 'Not on the fax'],
    ['Received', dayTime(row.received)],
    ...(row.appointment ? [['Appointment', `${shownTime(row.appointment)}, scheduled by the front desk`] as [string, string]] : []),
  ];
  return (
    <CustomDialog title={row.patient} open onClose={onClose} closeOnEscape width={dialogWidth('38rem')}>
      <Box sx={detailSx}>
        <Box sx={detailRowSx}>
          <TonePill tone={STATUS_TONE[status]} label={status} />
          {mark ? <TonePill {...mark} /> : null}
          <Box sx={{ ml: 'auto' }}><TonePill tone="neutral" label="Simulated" /></Box>
        </Box>
        <Box component="dl" sx={factsSx}>
          {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </Box>

        <Box sx={{ display: 'grid', gap: 0.75 }} role="group" aria-label="Reach-outs">
          <Typography component="h3" sx={headingSx}>Reach-outs</Typography>
          <Typography sx={quietSx}>
            {mark ? `${mark.label === 'Call overdue' ? 'No reach-out yet. The call was due by' : 'Call by'} ${dayTime(callBy(row.received))}: every referral is called within ${CALL_WITHIN_HOURS} hours, and none is more urgent than another.`
              : `${made} of ${REACH_OUTS.length} reach-outs made. The 2nd is the next working day, the 3rd 2 working days later.`}
          </Typography>
          {row.reachOuts.map(({ at, by, result: outcome }, index) => (
            <Box key={at} sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />{REACH_OUTS[index]} reach-out: {dayTime(at)}, {by}. {outcome}</Box>
          ))}
          {status === 'New' && made < REACH_OUTS.length ? (
            <Box sx={detailRowSx}>
              <Box sx={{ flex: '0 1 240px' }}>
                <CustomSelect name="reach-result" placeholder="Select" ariaLabel="Result of the reach-out" value={result} items={REACH_RESULTS.map((option) => ({ value: option, label: option }))} enableDeselect={false} searchable={false} fontSize="14px" onChange={(event) => setResult(String(event.target.value ?? ''))} />
              </Box>
              <CustomButton variant="outline" sx={buttonMd} onClick={() => { list.reachOut(row, 'You', result); onSuccess(`${REACH_OUTS[made]} reach-out saved on the referral.`); }}>Record {REACH_OUTS[made]} reach-out</CustomButton>
            </Box>
          ) : null}
          {canClose(row) ? (
            <Box sx={detailRowSx}>
              <Typography sx={quietSx}>Three reach-outs made. Record the appointment if a visit was agreed, or close the referral.</Typography>
              <CustomButton variant="outline" sx={buttonMd} onClick={() => { list.close(row); onSuccess('Referral closed: No reply.'); }}>Close: No reply</CustomButton>
            </Box>
          ) : null}
          {row.closed ? <Typography sx={quietSx}>Closed with &quot;No reply&quot; on {dayTime(row.closed)}. It stays on the list and counts as not scheduled.</Typography> : null}
        </Box>

        {status === 'New' ? (
          <Box sx={{ display: 'grid', gap: 0.75 }} role="group" aria-label="Appointment">
            <Typography component="h3" sx={headingSx}>Appointment</Typography>
            <Box sx={detailRowSx}>
              <Box sx={{ flex: '0 1 240px' }}><DateTimeField value={when} onChange={setWhen} minDateTime={dayjs(row.received)} label="Appointment Date" fontSize="14px" /></Box>
              <CustomButton sx={buttonMd} disabled={!when?.isValid()} onClick={() => { list.schedule(row, when!.toISOString()); onSuccess('Appointment date saved. The referral is Scheduled.'); }}>Save appointment date</CustomButton>
            </Box>
            <Typography sx={quietSx}>The front desk schedule the visit on the calendar. The date entered here shows on the list and counts the referral as converted.</Typography>
          </Box>
        ) : null}
        <Typography sx={quietSx}>The agent never calls and never screens a referral. The front desk screen, call and schedule.</Typography>
      </Box>
    </CustomDialog>
  );
}

const SUMMARY_COLUMNS: DataTableColumn<ProviderConversion>[] = [
  { id: 'provider', label: 'Referring Provider', width: '40%', render: ({ referringProvider }) => referringProvider },
  { id: 'received', label: 'Referrals Received', width: '20%', render: ({ received }) => received },
  { id: 'scheduled', label: 'Scheduled', width: '20%', render: ({ scheduled }) => scheduled },
  { id: 'rate', label: 'Conversion', width: '20%', render: ({ rate }) => `${rate}%` },
];

const LIST_COLUMNS: DataTableColumn<ListedReferral>[] = [
  { id: 'patient', label: 'Patient', width: '15%', render: ({ patient, reason }) => <><Box sx={{ fontWeight: 500 }}>{patient}</Box><Box sx={subLineSx}>{reason}</Box></> },
  { id: 'provider', label: 'Referring Provider', width: '17%', render: ({ referringProvider, office }) => <>{referringProvider}<Box sx={subLineSx}>{office}</Box></> },
  { id: 'received', label: 'Received', width: '12%', render: ({ received }) => dayTime(received) },
  { id: 'callBy', label: 'Call By', width: '14%', render: (row) => { const mark = callMark(row); return mark ? <TonePill {...mark} /> : '—'; } },
  {
    id: 'reachOuts', label: 'Reach-outs', width: '16%',
    render: ({ reachOuts }) => reachOuts.length ? <Box sx={reachCellSx}>{reachOuts.map(({ at }, index) => <div key={at}>{REACH_OUTS[index]}: {dayTime(at)}</div>)}</Box> : '—',
  },
  { id: 'appointment', label: 'Appointment', width: '14%', render: ({ appointment }) => (appointment ? shownTime(appointment) : '—') },
  { id: 'status', label: 'Status', width: '12%', render: (row) => { const status = referralStatus(row); return <TonePill tone={STATUS_TONE[status]} label={status} />; } },
];

/**
 * The Referral List tab: every referral (a new patient sent by another physician) with its call-by mark, reach-outs,
 * appointment date and status, and the conversion by referring provider. A design on sample rows
 * (`data/referral-list-data.ts`) and on the referral faxes filed in the fax agent demo: nothing is stored or sent.
 */
export default function ReferralList({ agentState, onSuccess }: { agentState: AgentState; onSuccess: (message: string) => void }) {
  const list = useReferralList();
  const [period, setPeriod] = useState<ReportPeriod>('week');
  const [openId, setOpenId] = useState('');
  const rows = listedReferrals(list.state, agentState);
  const open = rows.find(({ id }) => id === openId);
  const { days } = REPORT_PERIODS.find(({ value }) => value === period)!;

  return (
    <Box component="main" aria-label="Referral list" sx={listPageSx}>
      <Box component="section" aria-label="Conversion by referring provider" sx={{ display: 'grid', gap: '8px' }}>
        <Box sx={listHeadSx}>
          <Typography component="h2" sx={listTitleSx}>Conversion by Referring Provider</Typography>
          <PillTabs value={period} options={REPORT_PERIODS} onChange={setPeriod} ariaLabel="Report period" />
          <Box component="span" sx={listNoteSx}>Referrals received in the last {days} days, and how many have an appointment.</Box>
          <Box sx={{ ml: 'auto' }}><TonePill tone="neutral" label="Simulated" /></Box>
        </Box>
        <DataTable<ProviderConversion> columns={SUMMARY_COLUMNS} rows={conversionByProvider(rows, days)} getRowKey={({ referringProvider }) => referringProvider} ariaLabel="Conversion by referring provider" tableLayout="fixed" />
      </Box>
      <Box component="section" aria-label="Referrals" sx={{ display: 'grid', gap: '8px' }}>
        <Box sx={listHeadSx}>
          <Typography component="h2" sx={listTitleSx}>Referrals</Typography>
          <Box component="span" sx={listNoteSx}>A referral is a new patient sent by another physician. Filing a referral fax in Document In adds it here. Every referral is called within {CALL_WITHIN_HOURS} hours.</Box>
        </Box>
        <DataTable<ListedReferral> columns={LIST_COLUMNS} rows={rows} getRowKey={({ id }) => id} ariaLabel="Referrals" minWidth={1080} tableLayout="fixed" onRowClick={({ id }) => setOpenId(id)} />
      </Box>
      {open ? <ReferralDetail key={open.id} row={open} list={list} onClose={() => setOpenId('')} onSuccess={onSuccess} /> : null}
    </Box>
  );
}
