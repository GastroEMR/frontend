import { Box, Typography } from '@mui/material';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import { UserAvatar } from '../../../components/common';
import { formatPhone } from '../../../lib/formatters';
import { getSettingsPracticeUsersAvatarRetrieveUrl } from '../../../sdk/settings-practice-users';
import { palette } from '../../../theme/palette';
import {
  roleTone,
  SettingsToneChip,
  USER_STATUS_META,
  USER_TYPE_META,
  type PracticeUser,
} from '../../settings';

export interface ProfileIdentityCardProps {
  user: PracticeUser;
}

/** Email and phone read as contact details, so they get their glyph beside them. */
function ContactLine({
  icon: Icon,
  children,
}: {
  icon: typeof MailOutlineIcon;
  children: React.ReactNode;
}) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.75,
        minWidth: 0,
        fontSize: 13,
        color: palette.text.secondary,
      }}
    >
      <Icon sx={{ fontSize: 15, flexShrink: 0 }} />
      <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{children}</Box>
    </Box>
  );
}

/** Who this is and how their account stands — the band at the top of both views. */
export default function ProfileIdentityCard({ user }: ProfileIdentityCardProps) {
  const detail = user.provider;

  /* The full name including the parts only a provider has. `filter(Boolean)`
   * rather than a template, so a record with no prefix or middle name closes up
   * instead of printing double spaces. */
  const fullName = [detail?.prefix, user.firstName, detail?.middleName, user.lastName]
    .filter(Boolean)
    .join(' ');

  const status = USER_STATUS_META[user.status];
  const type = USER_TYPE_META[user.type];

  return (
    <Box
      sx={{
        borderRadius: '12px',
        border: `1px solid ${palette.neutral['10']}`,
        backgroundColor: palette.background.default,
        overflow: 'hidden',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: { xs: 2, sm: 2.5 },
          px: { xs: 2, sm: 3 },
          py: 2.5,
          background: `linear-gradient(180deg, ${palette.primary['00']} 0%, ${palette.neutral['05']} 100%)`,
          borderBottom: `1px solid ${palette.divider}`,
        }}
      >
        <Box
          sx={{
            // Flex, not block: the avatar is inline-flex, and on a block's line
            // box it sits on the baseline, leaving a descender gap under it
            // that made the ring an egg.
            display: 'flex',
            flexShrink: 0,
            p: 0.5,
            borderRadius: '50%',
            backgroundColor: palette.background.default,
            boxShadow: `0 0 0 1px ${palette.neutral['10']}`,
          }}
        >
          <UserAvatar
            path={user.avatarUrl ? getSettingsPracticeUsersAvatarRetrieveUrl(user.id) : null}
            version={user.avatarUrl}
            firstName={user.firstName}
            lastName={user.lastName}
            size={72}
          />
        </Box>

        <Box sx={{ minWidth: 0, flex: '1 1 260px' }}>
          <Typography sx={{ fontSize: 22, fontWeight: 600, color: palette.text.primary, lineHeight: 1.3 }}>
            {fullName}
            {detail?.suffix ? `, ${detail.suffix}` : ''}
          </Typography>

          <Typography sx={{ mt: 0.25, fontSize: 13, color: palette.text.secondary }}>
            {[detail?.title, detail?.specialty || user.role].filter(Boolean).join(' · ')}
          </Typography>

          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1.25 }}>
            <SettingsToneChip label={type.label} tone={type.tone} />
            <SettingsToneChip label={status.label} tone={status.tone} />
            {/* Staff only. A provider's role *is* their specialty — the same
                value the subtitle already shows — so a third chip repeating it
                is noise. The staff form collects role as its own field. */}
            {!detail && <SettingsToneChip label={user.role} tone={roleTone(user.role)} />}
            {/* The access role from Settings → Users — what this account may do,
                not what they are. Skipped only when it reads the same as the job
                title chip beside it. */}
            {user.accessRoleName && user.accessRoleName !== (detail ? '' : user.role) && (
              <SettingsToneChip label={user.accessRoleName} tone={roleTone(user.accessRoleName)} />
            )}
          </Box>
        </Box>

        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: 0.75,
            minWidth: 0,
            flex: '0 1 auto',
            pl: { xs: 0, sm: 2 },
            borderLeft: { xs: 'none', sm: `1px solid ${palette.neutral['10']}` },
          }}
        >
          {/* The login address — the first email row the form collected. */}
          <ContactLine icon={MailOutlineIcon}>{user.email}</ContactLine>
          {/* Staff only, for the same reason as the role chip: the staff form
              has a phone field, the provider form has a Contact Numbers list,
              and that list has its own card further down. */}
          {!detail && <ContactLine icon={PhoneOutlinedIcon}>{formatPhone(user.phone)}</ContactLine>}
        </Box>
      </Box>
    </Box>
  );
}
