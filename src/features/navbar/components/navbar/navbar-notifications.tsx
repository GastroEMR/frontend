import { useState, type MouseEvent, type UIEvent } from 'react';
import { Badge, Box, Button, CircularProgress, IconButton, Menu, MenuItem, Skeleton, Typography } from '@mui/material';
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNone';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { MaterialSymbol } from '../../../../components/common';
import { formatDateTime } from '../../../../lib/formatters';
import { useChatSocket } from '../../../../hooks/use-chat-socket';
import { notificationUrl } from '../../../../hooks/use-push-registration';
import { invalidateTasks } from '../../../tasks/hooks/tasks-cache';
import { getChatConversationsListQueryKey } from '../../../../sdk/chat';
import { getReferralsFaxInboundDocumentsListQueryKey } from '../../../../sdk/referrals-fax';
import { getReferralsMailInboundListQueryKey } from '../../../../sdk/referrals-mail';
import { DASHBOARD_THREAD_PARAMS } from '../../../dashboard/hooks/use-dashboard-threads';
import type { PortalNotification } from '../../../../sdk/schemas';
import { useStaffNotifications } from './use-staff-notifications';
import {
  bellBadgeSx,
  emptySx,
  emptyTextSx,
  headerCountSx,
  headerSx,
  headerTitleSx,
  listSx,
  loadingMoreSx,
  markAllSx,
  menuPaperSx,
  rowBodySx,
  rowSx,
  rowTextSx,
  rowTimeSx,
  rowTitleSx,
  unreadDotSx,
} from './navbar-notifications-styles';

/** How close to the bottom (px) the menu asks for the next page. */
const LOAD_MORE_EDGE = 80;

/** The loader lands under the fold of a list already scrolled to its end: bring it into view.
 *  Module-level, so React calls it once, when the loader mounts. */
const reveal = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' });

/**
 * The navbar bell: stored notices (`/api/notifications/`) — scheduling, tasks
 * and the rest — unread ones tinted and dotted, kept across reloads; clicking
 * one marks it read and opens its `data.url`. The badge counts the unread.
 * The row's time is `created_at` in the browser's zone (KAN-1993), like the patient bell.
 * A `notification.created` (or task) nudge on `/ws/notifications/` means a bell row was just
 * written, so the list refetches at once — time clock notices from the cron included, in a browser
 * that refused push (KAN-1998); a push does the same through the service worker.
 */
export default function NavbarNotifications({ color }: { color: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const stored = useStaffNotifications();
  const count = stored.unreadCount;

  useChatSocket(null, {
    onTaskEvent: ({ task }) => {
      void stored.refresh();
      void invalidateTasks(queryClient, task.uuid); // the list, badges and open panel too: a cancel or reopen shows with no refresh
    },
    // The dashboard's Messages card only — the chat page refetches its own list on this event.
    onConversationUpdated: () => {
      void queryClient.invalidateQueries({ queryKey: getChatConversationsListQueryKey(DASHBOARD_THREAD_PARAMS) });
    },
    // A fax the cron stored (or an emailed referral) shows on an open Referrals screen with no click.
    onNotificationCreated: () => { void stored.refresh(); },
    onReferralReceived: ({ channel }) => {
      const queryKey = channel === 'fax' ? getReferralsFaxInboundDocumentsListQueryKey() : getReferralsMailInboundListQueryKey();
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const openStored = (notification: PortalNotification) => {
    if (!notification.read_at) stored.markRead(notification.uuid);
    setAnchor(null);
    const url = notificationUrl(notification.data);
    if (url) navigate(url);
  };

  // Near the bottom of the menu, the next page comes in under the rows already shown.
  const scroll = (e: UIEvent<HTMLElement>) => {
    const el = e.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < LOAD_MORE_EDGE) stored.loadMore();
  };

  const isEmpty = !stored.isLoading && stored.notifications.length === 0;

  return (
    <>
      <IconButton size="small" sx={{ color }} aria-label={count ? `Notifications, ${count} new` : 'Notifications'} onClick={(e: MouseEvent<HTMLElement>) => setAnchor(e.currentTarget)}>
        <Badge badgeContent={count} color="error" sx={bellBadgeSx}>
          <NotificationsNoneIcon fontSize="small" />
        </Badge>
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={anchor !== null}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: menuPaperSx, onScroll: scroll }, list: { disablePadding: true } }}
      >
        <Box sx={headerSx}>
          <Typography sx={headerTitleSx}>Notifications</Typography>
          {count > 0 && <Typography component="span" sx={headerCountSx}>{count} new</Typography>}
          {count > 0 && (
            <Button size="small" disableRipple sx={markAllSx} onClick={stored.markAllRead} disabled={stored.isMarking}>
              Mark all as read
            </Button>
          )}
        </Box>

        <Box sx={listSx}>
          {stored.isLoading && [0, 1, 2].map((row) => (
            <Box key={row} sx={rowSx(false)}>
              <Box sx={rowTextSx}>
                <Skeleton width="55%" />
                <Skeleton width="90%" />
              </Box>
            </Box>
          ))}

          {isEmpty && (
            <Box sx={emptySx}>
              <MaterialSymbol name="notifications" size={32} />
              <Typography sx={emptyTextSx}>You're all caught up.</Typography>
            </Box>
          )}

          {stored.notifications.map((notification) => {
            const isUnread = !notification.read_at;
            return (
              <MenuItem key={notification.uuid} onClick={() => openStored(notification)} sx={rowSx(isUnread)}>
                <Box sx={rowTextSx}>
                  <Typography sx={rowTitleSx(isUnread)}>{notification.title}</Typography>
                  <Typography sx={rowBodySx}>{notification.body}</Typography>
                  <Typography sx={rowTimeSx}>{formatDateTime(notification.created_at)}</Typography>
                </Box>
                {isUnread && <Box sx={unreadDotSx} aria-hidden />}
              </MenuItem>
            );
          })}

          {stored.isLoadingMore && (
            <Box ref={reveal} sx={loadingMoreSx} role="status" aria-label="Loading more notifications">
              <CircularProgress size={20} />
            </Box>
          )}
        </Box>
      </Menu>
    </>
  );
}
