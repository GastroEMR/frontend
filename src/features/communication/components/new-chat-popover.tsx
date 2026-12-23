import { useState } from 'react';
import { Box, InputBase, Popover, Skeleton, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import CustomButton from '../../../components/common/custom-buttons/custom-buttons';
import { palette } from '../../../theme/palette';
import ContactAvatar from './contact-avatar';

/** One selectable person in the popover. */
export interface NewChatContact {
  id: string;
  name: string;
  avatarUrl?: string;
}

interface NewChatPopoverProps {
  anchorEl: HTMLElement | null;
  open: boolean;
  onClose: () => void;
  /** People to choose from. The page loads them. */
  contacts?: NewChatContact[];
  /** Heading above the list — "Recent Patient" or "Recent User". */
  heading?: string;
  /** Search box hint — names who the list holds, which follows the tab. */
  placeholder?: string;
  search?: string;
  onSearchChange?: (value: string) => void;
  loading?: boolean;
  /** Opens the thread. Omitting it leaves the popover read-only. */
  onStartChat?: (contactId: string) => void;
  /** Disables Start Chat while the conversation is being created. */
  starting?: boolean;
}

/** A selectable contact row with an avatar. */
function ContactRow({
  contact,
  selected,
  onSelect,
}: {
  contact: NewChatContact;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <Box
      onClick={onSelect}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        py: 0.75,
        px: 0.75,
        borderRadius: '8px',
        cursor: 'pointer',
        backgroundColor: selected ? palette.primary['00'] : 'transparent',
        '&:hover': { backgroundColor: selected ? palette.primary['00'] : palette.neutral['05'] },
      }}
    >
      <ContactAvatar name={contact.name} src={contact.avatarUrl} size={28} />
      <Typography sx={{ fontSize: 14, color: palette.text.primary }}>{contact.name}</Typography>
    </Box>
  );
}

/**
 * New Chat popover (Figma): search a person and pick one, then Start Chat.
 * Anchored under the New Chat button.
 *
 * Purely a view — the contact list, the search term and the create call all live
 * in the page.
 */
export default function NewChatPopover({
  anchorEl,
  open,
  onClose,
  contacts = [],
  heading = 'Recent Patient',
  placeholder = 'Search Patient...',
  search = '',
  onSearchChange,
  loading = false,
  onStartChat,
  starting = false,
}: NewChatPopoverProps) {
  // Pick a row, then Start Chat — disabled until someone is picked, like New
  // Group (KAN-1784). A pick the search has filtered out no longer counts, and
  // closing the popover forgets it.
  const [picked, setPicked] = useState<string | null>(null);
  if (!open && picked) setPicked(null);
  const selectedId = contacts.some((contact) => contact.id === picked) ? picked : null;

  return (
    <Popover
      open={open}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      slotProps={{ paper: { sx: { width: 320, maxWidth: 'calc(100vw - 32px)', borderRadius: '12px', mt: 1, p: 2 } } }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, border: `1px solid ${palette.neutral['10']}`, borderRadius: '8px', px: 1.5, height: 40, mb: 1.5 }}>
        <SearchIcon sx={{ fontSize: 18, color: palette.neutral['40'] }} />
        <InputBase
          placeholder={placeholder}
          value={search}
          onChange={(event) => onSearchChange?.(event.target.value)}
          sx={{ flex: 1, fontSize: 14 }}
        />
      </Box>

      <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.text.secondary, mb: 0.5 }}>
        {heading}
      </Typography>

      {loading ? (
        <Box>
          {[0, 1, 2].map((row) => (
            <Box key={row} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.75, px: 0.75 }}>
              <Skeleton variant="circular" width={28} height={28} />
              <Skeleton width="60%" sx={{ fontSize: 14 }} />
            </Box>
          ))}
        </Box>
      ) : contacts.length === 0 ? (
        <Typography sx={{ fontSize: 13, color: palette.text.secondary, py: 1.5 }}>
          No people found.
        </Typography>
      ) : (
        // Capped like New Group's list, so Start Chat stays on screen on a phone.
        <Box sx={{ maxHeight: 280, overflowY: 'auto' }}>
          {contacts.map((contact) => (
            <ContactRow
              key={contact.id}
              contact={contact}
              selected={contact.id === selectedId}
              onSelect={() => setPicked(contact.id)}
            />
          ))}
        </Box>
      )}

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1.5 }}>
        <CustomButton
          variant="primary"
          size="sm"
          disabled={!selectedId || starting}
          onClick={() => selectedId && onStartChat?.(selectedId)}
        >
          {starting ? 'Starting…' : 'Start Chat'}
        </CustomButton>
      </Box>
    </Popover>
  );
}
