import { Box, Typography } from '@mui/material';
import { CustomButton, DataTable, MaterialSymbol, type DataTableColumn } from '../../../components/common';
import { TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { checkedSx, headingSx, quietSx } from '../../referrals/components/referral-fax-agent-styles';
import { shownDay } from '../data/recall-outreach-data';
import { useReminders } from '../hooks/use-reminders';

/** Reminders: the staff's own to-do list, apart from recalls. Nothing here is sent to anyone. A design on sample rows. */
export default function RemindersList() {
  const { rows, markDone } = useReminders();
  const columns: DataTableColumn<(typeof rows)[number]>[] = [
    { id: 'due', label: 'Due date', width: '16%', render: ({ due, done }) => <>{shownDay(due)}{due < 0 && !done ? <Box sx={quietSx}>Overdue</Box> : null}</> },
    { id: 'note', label: 'Note', width: '46%', cellSx: { whiteSpace: 'normal' }, render: ({ note }) => note },
    { id: 'for', label: 'For', width: '16%', render: (row) => row.for },
    {
      id: 'done', label: 'Status', width: '22%',
      render: ({ id, done }) => (done
        ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />Done</Box>
        : <CustomButton variant="outline" sx={buttonMd} onClick={() => markDone(id)}>Mark as done</CustomButton>),
    },
  ];
  return (
    <DataTable
      ariaLabel="Reminders"
      columns={columns}
      rows={rows}
      getRowKey={({ id }) => id}
      tableLayout="fixed"
      minWidth={720}
      fillHeight
      header={
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 12px' }}>
          <Box sx={{ flex: '1 1 320px' }}>
            <Typography component="h2" sx={headingSx}>Reminders</Typography>
            <Typography sx={quietSx}>An internal to-do list for staff. A reminder sends nothing to the patient or to anyone else. Recalls are a separate list.</Typography>
          </Box>
          <TonePill tone="neutral" label="Simulated" />
        </Box>
      }
    />
  );
}
