import { useState } from 'react';
import { Box, InputBase, Popover, Skeleton, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import CustomButton from '../../../components/common/custom-buttons/custom-buttons';
import CustomInput from '../../../components/common/custom-input/custom-input';
import { palette } from '../../../theme/palette';
import ContactAvatar from './contact-avatar';
import RoleChip from './role-chip';

/** One selectable person from the recipients directory — practice people and patients alike. */
export interface NewGroupContact {
  id: string;
  name: string;
  avatarUrl?: string;
  /** Tags the row, so a patient is told apart from a colleague in the mixed list. */
  isPatient?: boolean;
}

interface NewGroupPopoverProps {
  anchorEl: HTMLElement | null;
  open: boolean;
  onClose: () => void;
  name: string;
  onNameChange: (value: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
  /** People to choose from — the page loads the whole directory (providers, staff, patients). */
  contacts?: NewGroupContact[];
  selectedIds?: string[];
  onToggleMember?: (id: string) => void;
  loading?: boolean;
  onCreate?: () => void;
  creating?: boolean;
  /** Server-side failure, e.g. a member the group does not accept. */
  error?: string | null;
}

/** A selectable member row — tick and tint when chosen. */
function ContactRow({
  contact,
  selected,
  onToggle,
}: {
  contact: NewGroupContact;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <Box
      onClick={onToggle}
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
      <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: 14, color: palette.text.primary }}>
        {contact.name}
      </Typography>
      {contact.isPatient && <RoleChip label="Patient" tone="muted" />}
      {selected && <CheckCircleRoundedIcon sx={{ fontSize: 18, color: palette.primary.main }} />}
    </Box>
  );
}

/**
 * New Group popover (Figma): name the group, search people and select one or
 * more — providers, staff and patients in any mix — then Create Group. Anchored
 * under the New Group button. There is no type to pick: the server derives it
 * from the members. Purely a view: the directory, the search term and the
 * create call live in the page.
 */
export default function NewGroupPopover({
  anchorEl,
  open,
  onClose,
  name,
  onNameChange,
  search,
  onSearchChange,
  contacts = [],
  selectedIds = [],
  onToggleMember,
  loading = false,
  onCreate,
  creating = false,
  error = null,
}: NewGroupPopoverProps) {
  // The API needs both: a name, and at least one member besides you. Errors show only after a Create click.
  const [attempted, setAttempted] = useState(false);
  if (!open && attempted) setAttempted(false);
  const nameError = attempted && !name.trim() ? 'Group name is required.' : undefined;
  const membersError = attempted && selectedIds.length === 0 ? 'Select at least one user.' : undefined;

  const handleCreate = () => {
    setAttempted(true);
    if (name.trim() && selectedIds.length > 0) onCreate?.();
  };

  return (
    <Popover
      open={open}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      slotProps={{ paper: { sx: { width: 380, maxWidth: 'calc(100vw - 32px)', borderRadius: '12px', mt: 1, p: 2 } } }}
    >
      <Box sx={{ mb: 1.5 }}>
        <CustomInput
          name="group-name"
          placeholder="Group Name"
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          maxLength={255}
          required
          hasError={Boolean(nameError)}
          errorMessage={nameError}
          bgWhite
        />
      </Box>

      <Box sx={{ mb: 1.5 }}>
        <Box
          sx={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            border: `1px solid ${membersError ? palette.negative.main : palette.neutral['10']}`,
            borderRadius: '8px',
            px: 1.5,
            height: 40,
          }}
        >
          <SearchIcon sx={{ fontSize: 18, color: palette.neutral['40'] }} />
          <InputBase
            placeholder="Add 1 or more Users"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            sx={{ flex: 1, fontSize: 14 }}
          />
        </Box>
        {membersError && (
          <Typography sx={{ fontSize: 12, color: palette.negative.main, mt: 0.5 }}>{membersError}</Typography>
        )}
      </Box>

      <Box sx={{ maxHeight: 280, overflowY: 'auto' }}>
        {loading ? (
          [0, 1, 2].map((row) => (
            <Box key={row} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.75, px: 0.75 }}>
              <Skeleton variant="circular" width={28} height={28} />
              <Skeleton width="60%" sx={{ fontSize: 14 }} />
            </Box>
          ))
        ) : contacts.length === 0 ? (
          <Typography sx={{ fontSize: 13, color: palette.text.secondary, py: 1.5 }}>
            No people found.
          </Typography>
        ) : (
          contacts.map((contact) => (
            <ContactRow
              key={contact.id}
              contact={contact}
              selected={selectedIds.includes(contact.id)}
              onToggle={() => onToggleMember?.(contact.id)}
            />
          ))
        )}
      </Box>

      {error && (
        <Typography sx={{ fontSize: 12.5, color: palette.negative.main, mt: 1 }}>{error}</Typography>
      )}

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          mt: 1.5,
        }}
      >
        <Typography sx={{ fontSize: 12.5, color: palette.text.secondary }}>
          {selectedIds.length > 0 ? `${selectedIds.length} selected` : ''}
        </Typography>
        <CustomButton variant="primary" size="sm" disabled={creating} onClick={handleCreate}>
          {creating ? 'Creating…' : 'Create Group'}
        </CustomButton>
      </Box>
    </Popover>
  );
}
