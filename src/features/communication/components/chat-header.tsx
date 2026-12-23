import { useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Box, IconButton, Typography, useMediaQuery, useTheme } from '@mui/material';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import NorthEastRoundedIcon from '@mui/icons-material/NorthEastRounded';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import { palette } from '../../../theme/palette';
import { formatDate, formatPhone } from '../../../lib/formatters';
import ContactAvatar from './contact-avatar';
import RoleChip from './role-chip';
import ConversationInfoCards from './conversation-info-cards';
import type { ChatConversation } from '../data/chat-types';

interface ChatHeaderProps {
  chat: ChatConversation;
  /** Back to the list — rendered under `md` only, where the thread replaces it. */
  onBack?: () => void;
  /** Opens the patient's chart. Omitted when there is no chart to open. */
  onOpenProfile?: () => void;
  /** Opens the members panel. Group threads only — the name and the avatar
   *  stack both become the trigger. */
  onOpenMembers?: () => void;
}

/** "Label: value" inline meta item. */
function Meta({ label, value }: { label: string; value: string }) {
  return (
    <Typography component="span" sx={{ fontSize: 12.5, color: palette.text.secondary }}>
      {label}:{' '}
      <Box component="span" sx={{ color: palette.text.primary, fontWeight: 500 }}>
        {value}
      </Box>
    </Typography>
  );
}

/** Overlapping member avatars + "+N" for a group header. */
function GroupAvatars({ members, total }: { members: { name: string; avatarUrl: string }[]; total: number }) {
  const shown = members.slice(0, 5);
  const extra = total - shown.length;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center' }}>
      {shown.map(({ name, avatarUrl }, i) => (
        <Box key={name} sx={{ ml: i === 0 ? 0 : '-8px', border: `2px solid ${palette.solid.white}`, borderRadius: '50%' }}>
          <ContactAvatar name={name} src={avatarUrl} size={24} />
        </Box>
      ))}
      {extra > 0 && (
        <Typography sx={{ fontSize: 12.5, color: palette.text.secondary, ml: 0.75 }}>+{extra}</Typography>
      )}
    </Box>
  );
}

/**
 * Chat conversation header (Figma): patients show demographics + Patient Profile
 * + appointment cards; clinicians show a compact name/phone/email; groups show
 * the group name and its member avatars.
 */
export default function ChatHeader({ chat, onBack, onOpenProfile, onOpenMembers }: ChatHeaderProps) {
  const isGroup = chat.tab === 'groups';
  const isPatient = chat.tab === 'patients';
  // Below md the header shows just the avatar and name; the arrow in the middle opens the rest.
  const compact = useMediaQuery(useTheme().breakpoints.down('md'));
  // Keyed by chat, so switching conversations starts collapsed again.
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const expanded = expandedId === chat.id;
  const collapsed = compact && !expanded;
  const membersTrigger = isGroup && onOpenMembers
    ? {
        role: 'button' as const,
        tabIndex: 0,
        onClick: onOpenMembers,
        onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onOpenMembers();
          }
        },
        sx: { cursor: 'pointer', borderRadius: '6px', '&:hover': { opacity: 0.75 } },
      }
    : {};

  return (
    <>
      {/* Identity row — white strip. */}
      <Box sx={{ flexShrink: 0, px: { xs: 2, sm: 3 }, py: 2, backgroundColor: palette.solid.white, borderBottom: `1px solid ${palette.neutral['10']}` }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        {onBack && (
          <IconButton size="small" aria-label="Back to conversations" onClick={onBack} sx={{ display: { xs: 'inline-flex', md: 'none' }, ml: -1 }}>
            <ArrowBackRoundedIcon sx={{ fontSize: 22, color: palette.text.primary }} />
          </IconButton>
        )}
        {isGroup ? (
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: '50%',
              backgroundColor: palette.primary['00'],
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <GroupsRoundedIcon sx={{ fontSize: 22, color: palette.primary.main }} />
          </Box>
        ) : (
          <ContactAvatar name={chat.name} src={chat.avatarUrl} size={40} />
        )}

        <Box sx={{ flex: 1, minWidth: 0 }}>
          {/* On a group the name and the avatar stack are one control that opens
              the members panel; on a 1:1 they stay inert text. */}
          <Box {...membersTrigger}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
              <Typography sx={{ fontSize: 15, fontWeight: 600, color: palette.text.primary }}>
                {chat.name}
                {chat.mrn ? ` (${chat.mrn})` : ''}
              </Typography>
              {chat.role && <RoleChip label={chat.role} tone="muted" />}
            </Box>
            {isGroup && !collapsed && (
              <Box sx={{ mt: 0.5 }}>
                <GroupAvatars members={chat.members ?? []} total={chat.memberCount ?? 0} />
              </Box>
            )}
          </Box>
          {!isGroup && !collapsed && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, mt: 0.25 }}>
              {isPatient && <Meta label="DOB" value={formatDate(chat.dob)} />}
              <Meta label="Phone" value={formatPhone(chat.phone)} />
              <Meta label="Email" value={chat.email ?? '-'} />
            </Box>
          )}
        </Box>

        {isPatient && !collapsed && (
          <Box
            component="button"
            type="button"
            onClick={onOpenProfile}
            sx={{
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.5,
              fontSize: 13,
              fontWeight: 500,
              color: palette.primary.main,
              // Phones: its own row, so the name and meta keep the full width.
              flexBasis: { xs: '100%', sm: 'auto' },
              p: 0,
            }}
          >
            Patient Profile
            <NorthEastRoundedIcon sx={{ fontSize: 15 }} />
          </Box>
        )}
      </Box>

      {compact && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mb: -1.5, mt: 0.5 }}>
          <IconButton
            size="small"
            aria-expanded={expanded}
            aria-label={expanded ? 'Hide conversation details' : 'Show conversation details'}
            onClick={() => setExpandedId(expanded ? null : chat.id)}
            sx={{ p: 0, transform: expanded ? 'rotate(180deg)' : 'none', color: palette.text.secondary }}
          >
            <KeyboardArrowDownRoundedIcon />
          </IconButton>
        </Box>
      )}
      </Box>

      {/* Info cards — on the grey chat surface. */}
      {chat.infoCards.length > 0 && !collapsed && (
        <Box sx={{ flexShrink: 0, px: { xs: 2, sm: 3 }, pt: 2, pb: 0.5, backgroundColor: '#F7F7F7' }}>
          <ConversationInfoCards cards={chat.infoCards} />
        </Box>
      )}
    </>
  );
}
