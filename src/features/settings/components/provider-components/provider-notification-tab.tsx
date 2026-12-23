import { Box, Typography, useMediaQuery, useTheme } from '@mui/material';
import { CustomCheckbox, DataTable, type DataTableColumn } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import {
  NOTIFICATION_CHANNELS,
  type NotificationChannel,
  type NotificationGroup,
  type NotificationPreference,
} from '../../types';

export interface ProviderNotificationTabProps {
  groups: NotificationGroup[];
  onToggle: (groupId: string, rowId: string, channel: NotificationChannel) => void;
}

const CHANNEL_LABELS: Record<NotificationChannel, string> = {
  push: 'Push',
  text: 'Text',
  email: 'Email',
};

/**
 * Which events reach this provider, and on which channel.
 *
 * One table per group rather than one long table: the group is the only way to
 * find a row in a list of thirty-odd events, and a heading scans faster than a
 * repeated group column would.
 */
export default function ProviderNotificationTab({
  groups,
  onToggle,
}: ProviderNotificationTabProps) {
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));

  const columnsFor = (groupId: string): DataTableColumn<NotificationPreference>[] => [
    {
      id: 'title',
      label: 'Title',
      width: '55%',
      render: (row) => row.title,
    },
    ...NOTIFICATION_CHANNELS.map((channel) => ({
      id: channel,
      label: CHANNEL_LABELS[channel],
      width: '15%',
      align: 'center' as const,
      render: (row: NotificationPreference) => (
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <CustomCheckbox
            checked={row[channel]}
            showText={false}
            onChange={() => onToggle(groupId, row.id, channel)}
            // Screen readers otherwise hear thirty identical "checkbox"es.
            aria-label={`${CHANNEL_LABELS[channel]} — ${row.title}`}
          />
        </Box>
      ),
    })),
  ];

  return (
    <Box
      sx={{
        height: '100%',
        minHeight: 0,
        overflowY: 'auto',
        px: 0.25,
        pb: 0.5,
        display: 'flex',
        flexDirection: 'column',
        gap: 2.5,
      }}
    >
      {groups.map((group) => (
        <Box key={group.id}>
          <Typography
            component="h2"
            sx={{ mb: 1, fontSize: 14, fontWeight: 600, color: palette.text.primary }}
          >
            {group.title}
          </Typography>
          <DataTable
            columns={columnsFor(group.id)}
            rows={group.rows}
            getRowKey={(row) => row.id}
            tableLayout="fixed"
            minWidth={isBelowSm ? 0 : 560}
          />
        </Box>
      ))}
    </Box>
  );
}
