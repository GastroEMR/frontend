import { useEffect, useMemo, useState } from 'react';
import { Box, IconButton, InputBase, Skeleton, Typography } from '@mui/material';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import SearchIcon from '@mui/icons-material/Search';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import PersonAddAltOutlinedIcon from '@mui/icons-material/PersonAddAltOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import CustomButton from '../../../components/common/custom-buttons/custom-buttons';
import CustomInput from '../../../components/common/custom-input/custom-input';
import { palette } from '../../../theme/palette';
import PermissionGate from '../../auth/components/permission-gate';
import ContactAvatar from './contact-avatar';
import Chip from './role-chip';
import type { NewGroupContact } from './new-group-popover';
import type { ConversationParticipant } from '../../../sdk/schemas';

interface GroupMembersDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Group name shown in the identity block and used in the delete confirmation. */
  name: string;
  members: ConversationParticipant[];
  /** Person uuid of the creator — the row that gets the Admin chip. */
  createdBy: string | null;
  /** Whether the viewer created this group. Gates every management action. */
  isOwner: boolean;
  /** People the Add Members picker can offer, already filtered to the group's type. */
  contacts?: NewGroupContact[];
  contactSearch: string;
  onContactSearchChange: (value: string) => void;
  contactsLoading?: boolean;
  /** Resolves once saved; rejects on failure, which keeps the editor open with the draft. */
  onRename: (name: string) => Promise<void>;
  onAddMembers: (personIds: string[]) => void | Promise<void>;
  onRemoveMember: (member: ConversationParticipant) => void;
  onDeleteGroup: () => void;
  renaming?: boolean;
  adding?: boolean;
  /** Server-side failure from the last action. */
  error?: string | null;
}

const SEARCH_BOX = {
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '8px',
  px: 1.5,
  height: 40,
} as const;

/**
 * Members panel for a group conversation: who is in it, and — for the creator —
 * renaming, adding, removing and deleting.
 *
 * Rendered inside the chat body rather than as an MUI Drawer, so it is exactly
 * as tall as the conversation cards beside it and row menus are not fighting a
 * portal's z-index. The parent supplies `position: relative`.
 *
 * Presentational: every API call lives in the page. The panel keeps only its own
 * UI state (which pane is showing, the name draft, the pending add selection),
 * which is why those reset whenever it closes.
 */
export default function GroupMembersDrawer({
  open,
  onClose,
  name,
  members,
  createdBy,
  isOwner,
  contacts = [],
  contactSearch,
  onContactSearchChange,
  contactsLoading = false,
  onRename,
  onAddMembers,
  onRemoveMember,
  onDeleteGroup,
  renaming = false,
  adding = false,
  error = null,
}: GroupMembersDrawerProps) {
  const [pane, setPane] = useState<'list' | 'add'>('list');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(name);
  const [memberSearch, setMemberSearch] = useState('');
  const [addSelected, setAddSelected] = useState<string[]>([]);

  // Reopening must not show the previous visit's half-finished edits.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (open) return;
    setPane('list');
    setEditingName(false);
    setMemberSearch('');
    setAddSelected([]);
  }, [open]);

  useEffect(() => setNameDraft(name), [name]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const visibleMembers = useMemo(() => {
    const term = memberSearch.trim().toLowerCase();
    if (!term) return members;
    return members.filter((member) => member.person.name.toLowerCase().includes(term));
  }, [members, memberSearch]);

  // Already in the group? Adding them again is a no-op server-side, so keep them
  // out of the picker rather than offering a choice that does nothing.
  const existing = useMemo(
    () => new Set(members.map((member) => member.person.uuid).filter(Boolean)),
    [members],
  );
  const addable = contacts.filter((contact) => !existing.has(contact.id));

  /** Clear the picks once the add lands; a failure keeps them so they can retry. */
  const submitAdd = async () => {
    try {
      await onAddMembers(addSelected);
      setAddSelected([]);
      setPane('list');
    } catch {
      // The page surfaces the reason through `error`.
    }
  };

  // Belt and braces: anyone who ended up in the group by another route stops
  // being selectable, so a stale tick cannot keep inflating the count.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setAddSelected((current) => current.filter((id) => !existing.has(id)));
  }, [existing]);
  /* eslint-enable react-hooks/set-state-in-effect */

  if (!open) return null;

  return (
    <>
      {/* Dims only the chat body, so the page header stays usable. */}
      <Box
        onClick={onClose}
        sx={{
          position: 'absolute',
          inset: 0,
          borderRadius: '12px',
          backgroundColor: 'rgba(16, 24, 40, 0.32)',
          zIndex: 2,
        }}
      />

      <Box
        sx={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          width: { xs: '100%', sm: 440 },
          zIndex: 3,
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          backgroundColor: palette.solid.white,
          borderRadius: '12px',
          boxShadow: '-8px 0 24px rgba(16, 24, 40, 0.12)',
        }}
      >
        {/* Header */}
        <Box
          sx={{
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            px: 2.5,
            py: 2,
            borderBottom: `1px solid ${palette.neutral['10']}`,
          }}
        >
          <Typography sx={{ fontSize: 16, fontWeight: 600, color: palette.text.primary }}>
            Members
          </Typography>
          <IconButton size="small" aria-label="Close members panel" onClick={onClose}>
            <CloseOutlinedIcon sx={{ fontSize: 20, color: palette.text.secondary }} />
          </IconButton>
        </Box>

        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            px: 2.5,
            py: 2,
          }}
        >
          {/* Identity */}
          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: '50%',
                flexShrink: 0,
                backgroundColor: palette.primary['00'],
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <GroupsRoundedIcon sx={{ fontSize: 24, color: palette.primary.main }} />
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              {editingName ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <CustomInput
                    name="group-name"
                    placeholder="Group Name"
                    value={nameDraft}
                    onChange={(event) => setNameDraft(event.target.value)}
                    maxLength={255}
                    bgWhite
                  />
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <CustomButton
                      variant="primary"
                      size="sm"
                      disabled={!nameDraft.trim() || renaming}
                      onClick={() => {
                        onRename(nameDraft.trim()).then(() => setEditingName(false), () => undefined);
                      }}
                    >
                      {renaming ? 'Saving…' : 'Save'}
                    </CustomButton>
                    <CustomButton
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setNameDraft(name);
                        setEditingName(false);
                      }}
                    >
                      Cancel
                    </CustomButton>
                  </Box>
                </Box>
              ) : (
                <>
                  <Typography noWrap sx={{ fontSize: 15, fontWeight: 600, color: palette.text.primary }}>
                    {name}
                  </Typography>
                  <Typography sx={{ fontSize: 12.5, color: palette.text.secondary }}>
                    Group{isOwner ? ' • Created by you' : ''}
                  </Typography>
                </>
              )}
            </Box>
          </Box>

          {isOwner && pane === 'list' && !editingName && (
            <Box sx={{ display: 'flex', gap: 1 }}>
              <PermissionGate permission="communications.create_group_chat">
                <CustomButton
                  variant="outline"
                  size="sm"
                  icon={<PersonAddAltOutlinedIcon sx={{ fontSize: 17 }} />}
                  onClick={() => setPane('add')}
                >
                  Add Members
                </CustomButton>
              </PermissionGate>
              <PermissionGate permission="communications.create_group_chat">
                <CustomButton
                  variant="outline"
                  size="sm"
                  icon={<EditOutlinedIcon sx={{ fontSize: 16 }} />}
                  onClick={() => setEditingName(true)}
                >
                  Edit Group
                </CustomButton>
              </PermissionGate>
            </Box>
          )}

          {error && (
            <Typography sx={{ fontSize: 12.5, color: palette.negative.main }}>{error}</Typography>
          )}

          {pane === 'list' ? (
            <>
              <Box sx={SEARCH_BOX}>
                <SearchIcon sx={{ fontSize: 18, color: palette.neutral['40'] }} />
                <InputBase
                  placeholder="Search members..."
                  value={memberSearch}
                  onChange={(event) => setMemberSearch(event.target.value)}
                  sx={{ flex: 1, fontSize: 14 }}
                />
              </Box>

              <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.text.secondary }}>
                Members ({members.length})
              </Typography>

              <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
                {visibleMembers.length === 0 ? (
                  <Typography sx={{ fontSize: 13, color: palette.text.secondary, py: 2 }}>
                    No members found.
                  </Typography>
                ) : (
                  visibleMembers.map((member) => (
                    <Box key={member.uuid} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 1 }}>
                      <ContactAvatar name={member.person.name} src={member.person.avatar_url} size={32} />
                      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <Typography noWrap sx={{ fontSize: 14, color: palette.text.primary }}>
                          {member.person.name}
                        </Typography>
                        {member.person.uuid === createdBy ? (
                          <Chip label="Admin" />
                        ) : member.person_type === 'PATIENT' ? (
                          <Chip label="Patient" tone="muted" />
                        ) : (
                          member.job_role && <Chip label={member.job_role.name} tone="muted" />
                        )}
                      </Box>
                      {/* The creator cannot be removed, and only the creator removes anyone. */}
                      {isOwner && member.person.uuid !== createdBy && (
                        <PermissionGate permission="communications.create_group_chat">
                          <IconButton
                            size="small"
                            aria-label={`Remove ${member.person.name} from group`}
                            onClick={() => onRemoveMember(member)}
                          >
                            <DeleteOutlineIcon sx={{ fontSize: 18, color: palette.negative.main }} />
                          </IconButton>
                        </PermissionGate>
                      )}
                    </Box>
                  ))
                )}
              </Box>

              {isOwner && (
                <Box sx={{ flexShrink: 0, pt: 1.5, borderTop: `1px solid ${palette.neutral['10']}` }}>
                  <PermissionGate permission="communications.create_group_chat">
                    <CustomButton
                      variant="outline"
                      icon={<DeleteOutlineIcon sx={{ fontSize: 17 }} />}
                      onClick={onDeleteGroup}
                      fullWidth
                      sx={{
                        width: '100%',
                        color: palette.negative.main,
                        borderColor: palette.negative.main,
                      }}
                    >
                      Delete Group
                    </CustomButton>
                  </PermissionGate>
                  <Typography
                    sx={{ mt: 0.75, fontSize: 12, color: palette.text.secondary, textAlign: 'center' }}
                  >
                    Deleting a group cannot be undone.
                  </Typography>
                </Box>
              )}
            </>
          ) : (
            <>
              <Box sx={SEARCH_BOX}>
                <SearchIcon sx={{ fontSize: 18, color: palette.neutral['40'] }} />
                <InputBase
                  placeholder="Search people..."
                  value={contactSearch}
                  onChange={(event) => onContactSearchChange(event.target.value)}
                  sx={{ flex: 1, fontSize: 14 }}
                />
              </Box>

              <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
                {contactsLoading ? (
                  [0, 1, 2].map((row) => (
                    <Box key={row} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 0.75, px: 0.75 }}>
                      <Skeleton variant="circular" width={32} height={32} />
                      <Skeleton width="60%" sx={{ fontSize: 14 }} />
                    </Box>
                  ))
                ) : addable.length === 0 ? (
                  <Typography sx={{ fontSize: 13, color: palette.text.secondary, py: 2 }}>
                    No one left to add.
                  </Typography>
                ) : (
                  addable.map((contact) => {
                    const selected = addSelected.includes(contact.id);
                    return (
                      <Box
                        key={contact.id}
                        onClick={() =>
                          setAddSelected((current) =>
                            selected ? current.filter((id) => id !== contact.id) : [...current, contact.id],
                          )
                        }
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1.25,
                          py: 0.75,
                          px: 0.75,
                          borderRadius: '8px',
                          cursor: 'pointer',
                          backgroundColor: selected ? palette.primary['00'] : 'transparent',
                          '&:hover': {
                            backgroundColor: selected ? palette.primary['00'] : palette.neutral['05'],
                          },
                        }}
                      >
                        <ContactAvatar name={contact.name} src={contact.avatarUrl} size={32} />
                        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: 14, color: palette.text.primary }}>
                          {contact.name}
                        </Typography>
                        {contact.isPatient && <Chip label="Patient" tone="muted" />}
                        {selected && (
                          <CheckCircleRoundedIcon sx={{ fontSize: 18, color: palette.primary.main }} />
                        )}
                      </Box>
                    );
                  })
                )}
              </Box>

              <Box
                sx={{
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1,
                  pt: 1.5,
                  borderTop: `1px solid ${palette.neutral['10']}`,
                }}
              >
                <CustomButton variant="outline" size="sm" onClick={() => setPane('list')}>
                  Back
                </CustomButton>
                <CustomButton
                  variant="primary"
                  size="sm"
                  disabled={addSelected.length === 0 || adding}
                  onClick={submitAdd}
                >
                  {adding ? 'Adding…' : `Add${addSelected.length ? ` (${addSelected.length})` : ''}`}
                </CustomButton>
              </Box>
            </>
          )}
        </Box>
      </Box>
    </>
  );
}
