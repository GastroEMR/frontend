import { useState, type KeyboardEvent, type MouseEvent, type UIEvent } from 'react';
import { Badge, Box, Button, CircularProgress, IconButton, Menu, Skeleton, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { MaterialSymbol } from '../../../components/common';
import { LOAD_MORE_EDGE } from '../../../components/common/custom-auto-complete/custom-auto-complete';
import { formatDateTime } from '../../../lib/formatters';
import { notificationUrl } from '../../../hooks/use-push-registration';
import type { PortalNotification } from '../../../sdk/schemas';
import {
  bellBadgeSx,
  bellEmptySx,
  bellHeaderSx,
  bellMarkAllSx,
  bellMenuPaperSx,
  bellRowBodySx,
  bellRowSx,
  bellRowTimeSx,
  bellRowTitleSx,
  iconButtonSx,
} from './patient-portal-layout-styles';
import { usePortalNotifications } from './use-portal-notifications';

/**
 * The top bar's bell and the list it opens.
 *
 * The badge counts the unread (KAN-1997: the design's dot became a number so
 * the patient sees how many are new, and watches it fall one at a time).
 *
 * READ ONE AT A TIME: clicking a row marks that row read — and opens its
 * `data.url` when it has one — so the rest stay bold until they are opened.
 * Mark all as read is the explicit way out; closing the menu reads nothing.
 */
export default function PatientPortalBell() {
  const { notifications, isLoading, isLoadingMore, loadMore, unreadCount, markRead, markAllRead, isMarking } = usePortalNotifications();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const navigate = useNavigate();

  // Near the bottom of the menu, the next page comes in under the rows already shown (KAN-2076).
  const scroll = (event: UIEvent<HTMLElement>) => {
    const el = event.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < LOAD_MORE_EDGE) loadMore();
  };

  const open = (notification: PortalNotification) => {
    if (!notification.read_at) markRead(notification.uuid);
    setAnchor(null);
    const url = notificationUrl(notification.data);
    if (url) navigate(url);
  };

  return (
    <>
      <IconButton
        onClick={(event: MouseEvent<HTMLElement>) => setAnchor(event.currentTarget)}
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-haspopup="menu"
        sx={{ ...iconButtonSx, position: 'relative' }}
      >
        <Badge badgeContent={unreadCount} sx={bellBadgeSx}>
          <MaterialSymbol name="notifications" size={22} />
        </Badge>
      </IconButton>

      <Menu
        anchorEl={anchor}
        open={anchor !== null}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: bellMenuPaperSx, onScroll: scroll }, list: { disablePadding: true } }}
      >
        <Box sx={bellHeaderSx}>
          Notifications
          {unreadCount > 0 && (
            <Button size="small" disableRipple sx={bellMarkAllSx} onClick={markAllRead} disabled={isMarking}>
              Mark all as read
            </Button>
          )}
        </Box>

        {isLoading &&
          [0, 1, 2].map((row) => (
            <Box key={row} sx={bellRowSx(false)}>
              <Skeleton width="60%" />
              <Skeleton width="90%" />
            </Box>
          ))}

        {!isLoading && notifications.length === 0 && (
          <Typography sx={bellEmptySx}>No notifications yet.</Typography>
        )}

        {notifications.map((notification) => {
          const isUnread = !notification.read_at;
          return (
            <Box
              key={notification.uuid}
              role="menuitem"
              tabIndex={0}
              onClick={() => open(notification)}
              onKeyDown={(event: KeyboardEvent<HTMLElement>) => event.key === 'Enter' && open(notification)}
              sx={bellRowSx(isUnread)}
            >
              <Typography sx={bellRowTitleSx(isUnread)}>{notification.title}</Typography>
              <Typography sx={bellRowBodySx}>{notification.body}</Typography>
              <Typography sx={bellRowTimeSx}>{formatDateTime(notification.created_at)}</Typography>
            </Box>
          );
        })}

        {isLoadingMore && (
          <Box role="status" aria-label="Loading more notifications" sx={{ display: 'flex', justifyContent: 'center', py: 1.5 }}>
            <CircularProgress size={20} />
          </Box>
        )}
      </Menu>
    </>
  );
}
