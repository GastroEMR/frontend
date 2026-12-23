import { Box, Skeleton, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { palette } from '../../../theme/palette';
import type { MessageThread } from '../types';
import DashboardCard from './dashboard-card';
import DashboardChip from './dashboard-chip';
import {
  messageNameSx,
  messagePreviewSx,
  messageRowSx,
  messageWhenSx,
  unreadCountSx,
  unreadDotSx,
  viewAllSx,
} from './messages-card-styles';

/** Read-only inbox of unread threads; `unread` counts every thread, not just the rows shown. */
export default function MessagesCard({ threads, unread, isLoading }: { threads: MessageThread[]; unread: number; isLoading: boolean }) {

  return (
    <DashboardCard
      icon="chat_bubble"
      title="Messages"
      count={isLoading ? undefined : unread ? `${unread} unread` : 'All read'}
      action={
        <Box component={Link} to="/communications/chat" sx={viewAllSx}>
          View all
        </Box>
      }
      sx={{ flex: 1, height: { xs: 340, lg: 'auto' } }}
    >
      {isLoading &&
        Array.from({ length: 4 }, (_, i) => <Skeleton key={i} variant="rounded" height={48} sx={{ mx: 2, my: 1 }} />)}
      {!isLoading && threads.length === 0 && (
        <Typography sx={{ p: 2.5, fontSize: 13, color: palette.neutral['50'] }}>No unread messages.</Typography>
      )}
      {!isLoading && threads.map((t) => (
        <Box key={t.id} component={Link} to={`/communications/chat?thread=${t.id}`} sx={messageRowSx}>
          <Box sx={unreadDotSx(t.unread > 0)} aria-hidden="true" />
          <Box sx={messageNameSx}>
            <span>{t.name}</span>
            {t.urgent && <DashboardChip tone="negative">Urgent</DashboardChip>}
          </Box>
          <Typography sx={messageWhenSx}>{t.at}</Typography>
          <Typography sx={messagePreviewSx}>{t.preview}</Typography>
          {t.unread > 0 ? (
            <Box sx={unreadCountSx} title={`${t.unread} unread`}>
              {t.unread}
            </Box>
          ) : (
            <span />
          )}
        </Box>
      ))}
    </DashboardCard>
  );
}
