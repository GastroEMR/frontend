import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton, MaterialSymbol } from '../../../../components/common';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { palette } from '../../../../theme/palette';
import NewMessageDialog from '../components/new-message-dialog';
import ThreadList from '../components/thread-list';
import ThreadPane from '../components/thread-pane';
import { usePatientMessages } from '../hooks/use-patient-messages';

const paneSx = {
  backgroundColor: palette.solid.white,
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: 2,
  overflow: 'hidden',
  minHeight: 0,
  minWidth: 0,
};

/**
 * MESSAGES — a patient's 1:1 threads with the care team.
 *
 * Two panes side by side from `md`: the list, and the open thread. Under `md`
 * (phone and tablet) one pane at a time, each filling the page so nothing but
 * the list / the log scrolls: the list until a thread is picked, then the
 * thread with a back arrow beside the heading. Hidden with CSS, not unmounted,
 * so a resize never drops a draft. The selection is the URL's `?thread=`;
 * nothing opens on its own because opening marks it read.
 */
export default function PatientMessagesPage() {
  const { showError, snackbar } = useSnackbar();
  const messages = usePatientMessages({ onError: showError });
  const [composeOpen, setComposeOpen] = useState(false);
  const open = Boolean(messages.selectedId);

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, flexShrink: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
          {open && (
            <Box sx={{ display: { xs: 'block', md: 'none' } }}>
              <CustomButton
                variant="outline"
                size="sm"
                icon={<MaterialSymbol name="arrow_back" size={16} />}
                aria-label="Back to conversations"
                onClick={() => messages.select(null)}
              />
            </Box>
          )}
          <Typography component="h1" sx={{ fontSize: { xs: 20, md: 23 }, fontWeight: 700, color: palette.text.primary, m: 0 }}>
            Messages
          </Typography>
        </Box>
        <CustomButton variant="primary" icon={<MaterialSymbol name="add" size={16} />} onClick={() => setComposeOpen(true)}>
          New Message
        </CustomButton>
      </Box>

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: 'minmax(0,1fr)', md: '22rem minmax(0,1fr)' },
          gridTemplateRows: 'minmax(0,1fr)',
        }}
      >
        <Box sx={{ ...paneSx, display: { xs: open ? 'none' : 'block', md: 'block' } }}>
          <ThreadList
            threads={messages.threads}
            selectedId={messages.selectedId}
            onSelect={messages.select}
            search={messages.search}
            onSearchChange={messages.setSearch}
            urgent={messages.urgent}
            onToggleUrgent={messages.toggleUrgent}
            unread={messages.unread}
            onToggleUnread={messages.toggleUnread}
            onClearFilters={messages.clearFilters}
            isLoading={messages.listLoading}
            isError={messages.listError}
          />
        </Box>
        <Box sx={{ ...paneSx, display: { xs: open ? 'flex' : 'none', md: 'flex' }, flexDirection: 'column' }}>
          {/* Remounted per thread so a draft never follows you into another one. */}
          <ThreadPane
            key={messages.selectedId ?? 'none'}
            selectedId={messages.selectedId}
            name={messages.selectedName}
            avatarUrl={messages.selectedAvatarUrl}
            locked={Boolean(messages.detail?.is_locked)}
            rows={messages.rows}
            isLoading={messages.detailLoading}
            isError={messages.detailError}
            hasMore={messages.hasMore}
            loadingOlder={messages.loadingOlder}
            onLoadOlder={() => void messages.loadOlder()}
            onSend={messages.send}
            sending={messages.sending}
          />
        </Box>
      </Box>

      <NewMessageDialog open={composeOpen} onClose={() => setComposeOpen(false)} onPick={messages.startThread} starting={messages.starting} />
      {snackbar}
    </Box>
  );
}
