import { useState, type KeyboardEvent } from 'react';
import { Box, Typography } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import { CustomButton, CustomTextArea, UserAvatar } from '../../../components/common';
import { palette } from '../../../theme/palette';
import { getSettingsPracticeUsersAvatarRetrieveUrl } from '../../../sdk/settings-practice-users';
import { getSession } from '../../auth/auth-storage';
import PermissionGate from '../../auth/components/permission-gate';
import { useMyDirectoryRecord } from '../../settings/hooks/practice-hooks/practice-use-providers';
import { commentWhen } from '../constants/tasks-constants';
import type { TaskEvent } from '../types';
import { DATETIME_FORMAT } from '../../../lib/formatters';

export interface TaskCommentsProps {
  events: TaskEvent[];
  posting: boolean;
  onPost: (body: string) => Promise<void>;
}

const split = (name: string) => {
  const [first = '', ...rest] = name.split(' ');
  return { first, last: rest.join(' ') };
};

const cardSx = (mine: boolean) => ({
  border: `1px solid ${mine ? palette.primary['20'] : palette.stroke['02']}`,
  borderRadius: '10px',
  backgroundColor: mine ? palette.primary['00'] : palette.solid.white,
  px: 1.5,
  py: 1.25,
});

/** W7: composer card on top (Ctrl/⌘+Enter posts), then the thread newest first as cards. */
export default function TaskComments({ events, posting, onPost }: TaskCommentsProps) {
  const me = getSession();
  // Own directory row, for the picture on the composer — the session carries no photo.
  const { record: myRow } = useMyDirectoryRecord();
  const [body, setBody] = useState('');
  const [open, setOpen] = useState(false);
  const comments = events.filter((e) => e.kind === 'comment').slice().reverse();
  const mine = split(me?.full_name ?? '');

  const post = async () => {
    const text = body.trim();
    if (!text) return;
    await onPost(text);
    setBody('');
    setOpen(false);
  };

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); void post(); }
    if (event.key === 'Escape' && !body.trim()) { event.stopPropagation(); setOpen(false); }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box sx={{ ...cardSx(false), display: 'flex', gap: 1.25, alignItems: 'flex-start' }} onFocus={() => setOpen(true)} onKeyDown={onKey}>
        <UserAvatar
          path={myRow?.avatarUrl ? getSettingsPracticeUsersAvatarRetrieveUrl(myRow.id) : null}
          version={myRow?.avatarUrl}
          firstName={mine.first}
          lastName={mine.last}
          size={32}
        />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <CustomTextArea name="comment" placeholder="Write a comment…" minRow={open ? 3 : 1} value={body} onChange={(e) => setBody(e.target.value)} />
          {open && (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 1 }}>
              <Typography sx={{ fontSize: 11, color: palette.text.disabled }}>Ctrl + Enter to post</Typography>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <CustomButton variant="outline" size="sm" onClick={() => { setBody(''); setOpen(false); }} disabled={posting}>Cancel</CustomButton>
                <PermissionGate permission="tasks.work_task">
                  <CustomButton size="sm" loading={posting} disabled={!body.trim()} onClick={() => void post()}>Comment</CustomButton>
                </PermissionGate>
              </Box>
            </Box>
          )}
        </Box>
      </Box>

      {comments.length === 0 ? (
        <Typography sx={{ fontSize: 13, color: palette.text.disabled, py: 2, textAlign: 'center' }}>
          Nothing said about this task yet. Start the conversation above.
        </Typography>
      ) : (
        <>
          <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
            {comments.length} {comments.length === 1 ? 'comment' : 'comments'} · newest first
          </Typography>
          {comments.map((c) => {
            const author = c.actor?.full_name ?? 'System';
            const { first, last } = split(author);
            const own = c.actor?.uuid === me?.uuid;
            return (
              <Box key={c.uuid} sx={{ display: 'flex', gap: 1.25, alignItems: 'flex-start' }}>
                <UserAvatar
                  path={c.actor?.avatar_url ? getSettingsPracticeUsersAvatarRetrieveUrl(c.actor.uuid) : null}
                  version={c.actor?.avatar_url}
                  firstName={first}
                  lastName={last}
                  size={32}
                />
                <Box sx={{ ...cardSx(own), flex: 1, minWidth: 0 }}>
                  <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1, mb: 0.5 }}>
                    <Typography noWrap sx={{ fontSize: 13, fontWeight: 600, color: palette.text.primary }}>
                      {author}{own && <Box component="span" sx={{ ml: 0.75, fontSize: 11, fontWeight: 500, color: palette.primary['80'] }}>You</Box>}
                    </Typography>
                    <Typography title={dayjs(c.created_at).format(DATETIME_FORMAT)} sx={{ fontSize: 11, color: palette.text.disabled, flexShrink: 0 }}>
                      {commentWhen(c.created_at)}
                    </Typography>
                  </Box>
                  <Typography sx={{ fontSize: 13, lineHeight: 1.55, color: palette.text.primary, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{c.detail}</Typography>
                </Box>
              </Box>
            );
          })}
        </>
      )}
    </Box>
  );
}
