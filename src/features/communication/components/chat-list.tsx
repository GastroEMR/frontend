import { useState, type MouseEvent } from 'react';
import { Badge, Box, Chip, IconButton, Menu, MenuItem, Skeleton, Typography } from '@mui/material';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import PeopleAltOutlinedIcon from '@mui/icons-material/PeopleAltOutlined';
import NotificationsNoneOutlinedIcon from '@mui/icons-material/NotificationsNoneOutlined';
import CustomInput from '../../../components/common/custom-input/custom-input';
import { palette } from '../../../theme/palette';
import ContactAvatar from './contact-avatar';
import RoleChip from './role-chip';
import type { ChatConversation } from '../data/chat-types';
import { CHAT_FILTERS, type ChatFilter } from '../data/chat-filters';

interface ChatListProps {
  chats: ChatConversation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  search: string;
  /** Search box hint — names what the current tab lists. */
  searchPlaceholder?: string;
  onSearchChange: (value: string) => void;
  /** Active quick filters; picking an active one again clears it. */
  filter: readonly ChatFilter[];
  onFilterChange: (value: ChatFilter) => void;
  /** First load of the list — rows are skeletons until it lands. */
  loading?: boolean;
}


/** A row's shape while the list loads: avatar, name, preview. */
function RowSkeleton() {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 2, py: 1.5, borderBottom: `1px solid ${palette.neutral['05']}` }}>
      <Skeleton variant="circular" width={40} height={40} />
      <Box sx={{ flex: 1 }}>
        <Skeleton width="45%" height={18} />
        <Skeleton width="80%" height={14} />
      </Box>
    </Box>
  );
}

/**
 * Left pane of the Chat page (Figma): search + a filter menu (Urgent / Unread,
 * multi-select), then the conversation list — avatar (group icon for groups),
 * name, timestamp, preview and an unread badge.
 */
export default function ChatList({ chats, selectedId, onSelect, search, searchPlaceholder = 'Search...', onSearchChange, filter, onFilterChange, loading = false }: ChatListProps) {
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const openFilters = (event: MouseEvent<HTMLElement>) => setFilterAnchor(event.currentTarget);
  const closeFilters = () => setFilterAnchor(null);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%' }}>
      <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 1, px: 2, py: 2 }}>
        <Box sx={{ flex: 1, minWidth: 0, '& > div > .MuiTypography-root': { display: 'none' } }}>
          <CustomInput
            name="chat-search"
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            hasStartSearchIcon
            bgWhite
          />
        </Box>
        <IconButton
          aria-label="Filter chats"
          aria-haspopup="menu"
          aria-expanded={filterAnchor !== null}
          onClick={openFilters}
          sx={{
            border: `1px solid ${filter.length ? palette.primary.main : palette.neutral['10']}`,
            borderRadius: '8px',
            width: 40,
            height: 40,
            backgroundColor: filter.length ? palette.primary['00'] : 'transparent',
          }}
        >
          {/* A count on the icon, so a filtered list never looks like a short one (KAN-1798). */}
          <Badge badgeContent={filter.length} color="primary" sx={{ '& .MuiBadge-badge': { fontSize: 10, height: 16, minWidth: 16 } }}>
            <TuneOutlinedIcon sx={{ fontSize: 20, color: filter.length ? palette.primary.main : palette.text.secondary }} />
          </Badge>
        </IconButton>
        <Menu
          anchorEl={filterAnchor}
          open={filterAnchor !== null}
          onClose={closeFilters}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{ paper: { sx: { minWidth: 160, mt: 0.5 } } }}
        >
          {CHAT_FILTERS.map((option) => {
            const active = filter.includes(option);
            return (
              <MenuItem
                key={option}
                selected={active}
                onClick={() => {
                  onFilterChange(option);
                  closeFilters();
                }}
                sx={{ fontSize: 14, gap: 1.5, justifyContent: 'space-between' }}
              >
                {option}
                {active && <CheckRoundedIcon sx={{ fontSize: 18, color: palette.primary.main }} />}
              </MenuItem>
            );
          })}
        </Menu>
      </Box>

      {filter.length > 0 && (
        <Box sx={{ flexShrink: 0, display: 'flex', gap: 0.75, px: 2, pb: 1 }}>
          {/* Picking an active filter again is what clears it. */}
          {filter.map((option) => (
            <Chip key={option} label={option} size="small" color="primary" variant="outlined" onDelete={() => onFilterChange(option)} />
          ))}
        </Box>
      )}

      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        {loading ? (
          [0, 1, 2, 3, 4, 5].map((index) => <RowSkeleton key={index} />)
        ) : chats.length === 0 ? (
          <Box sx={{ py: 6, textAlign: 'center' }}>
            <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>
              {filter.length ? `No ${filter.join(' and ').toLowerCase()} conversations` : 'No conversations'}
            </Typography>
          </Box>
        ) : (
          chats.map((chat) => {
            const active = chat.id === selectedId;
            const isGroup = chat.tab === 'groups';
            return (
              <Box
                key={chat.id}
                component="button"
                type="button"
                onClick={() => onSelect(chat.id)}
                sx={{
                  width: '100%',
                  textAlign: 'left',
                  cursor: 'pointer',
                  border: 'none',
                  borderLeft: `3px solid ${active ? palette.primary.main : 'transparent'}`,
                  borderBottom: `1px solid ${palette.neutral['05']}`,
                  backgroundColor: active ? '#F1F7FF' : 'transparent',
                  px: 2,
                  py: 1.5,
                  display: 'flex',
                  gap: 1.25,
                  alignItems: 'flex-start',
                  '&:hover': { backgroundColor: active ? '#F1F7FF' : palette.neutral['05'] },
                }}
              >
                {isGroup ? (
                  <Box sx={{ width: 40, height: 40, borderRadius: '50%', backgroundColor: palette.primary['00'], display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <GroupsRoundedIcon sx={{ fontSize: 22, color: palette.primary.main }} />
                  </Box>
                ) : (
                  <ContactAvatar name={chat.name} src={chat.avatarUrl} size={40} />
                )}

                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
                      <Typography noWrap sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
                        {chat.name}
                      </Typography>
                      {chat.role && <RoleChip label={chat.role} tone="muted" />}
                      {isGroup && (
                        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, flexShrink: 0 }}>
                          <PeopleAltOutlinedIcon sx={{ fontSize: 14, color: palette.neutral['40'] }} />
                          <Typography sx={{ fontSize: 12, color: palette.neutral['40'] }}>{chat.memberCount}</Typography>
                        </Box>
                      )}
                    </Box>
                    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}>
                      {chat.hasUrgent && (
                        <NotificationsNoneOutlinedIcon sx={{ fontSize: 15, color: palette.negative.main }} />
                      )}
                      <Typography sx={{ fontSize: 12, color: palette.neutral['40'] }}>{chat.timestamp}</Typography>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mt: 0.25 }}>
                    <Typography sx={{ fontSize: 13, color: palette.text.secondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {chat.preview}
                    </Typography>
                    {chat.unread ? (
                      <Box sx={{ flexShrink: 0, minWidth: 18, height: 18, px: 0.5, borderRadius: '9px', backgroundColor: palette.primary.main, color: palette.solid.white, fontSize: 11, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {chat.unread}
                      </Box>
                    ) : null}
                  </Box>
                </Box>
              </Box>
            );
          })
        )}
      </Box>
    </Box>
  );
}
