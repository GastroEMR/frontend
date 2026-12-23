import { Box, Link, Typography } from '@mui/material';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import { AuthedImage } from '../../../../components/common';
import { formatPhone } from '../../../../lib/formatters';
import { getSettingsPracticeProfilesLogoRetrieveUrl } from '../../../../sdk/settings-practice-profiles';
import { palette } from '../../../../theme/palette';
import { addressLines, type PracticeProfile } from '../../types';
import SettingsStackedField from '../settings-stacked-field';
import { PracticeChip } from './practice-view-parts';

export interface PracticeSummaryCardProps {
  profile: PracticeProfile;
}

/**
 * The left column: who this entity is and how to reach it.
 *
 * Stacked rather than in label/value columns like the cards beside it — the
 * column is narrow, and a fixed label column here would leave a phone number
 * wrapping across two lines.
 */
export default function PracticeSummaryCard({ profile }: PracticeSummaryCardProps) {
  const lines = addressLines(profile.physicalAddress);

  return (
    <Box
      sx={{
        p: 2,
        borderRadius: '12px',
        border: `1px solid ${palette.neutral['10']}`,
        backgroundColor: palette.background.default,
      }}
    >
      {/* The logo, or the space it will occupy. An empty frame rather than
          nothing, so the profile does not visibly reflow once one is uploaded. */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: 120,
          mb: 2,
          borderRadius: '8px',
          backgroundColor: palette.neutral['05'],
          overflow: 'hidden',
        }}
      >
        {profile.logoUrl ? (
          <AuthedImage
            path={getSettingsPracticeProfilesLogoRetrieveUrl(profile.id)}
            version={profile.logoUrl}
            alt={`${profile.name} logo`}
            sx={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
          />
        ) : (
          <ImageOutlinedIcon sx={{ fontSize: 28, color: palette.text.disabled }} />
        )}
      </Box>

      <Typography
        component="h2"
        sx={{ fontSize: 16, fontWeight: 600, lineHeight: 1.4, color: palette.text.primary }}
      >
        {profile.name}
      </Typography>

      <Box sx={{ mt: 0.75, mb: 2 }}>
        <PracticeChip label={profile.specialty} />
      </Box>

      <SettingsStackedField label="Group NPI Number">{profile.groupNpi}</SettingsStackedField>

      <Box sx={{ mb: 1.75 }}>
        <Typography sx={{ fontSize: 12, color: palette.text.secondary, lineHeight: 1.5 }}>
          Website
        </Typography>
        {profile.website ? (
          // Actionable rather than plain text: this column exists to be used, and
          // `https://` is prefixed because the stored value omits the scheme —
          // without it the browser treats it as a relative path.
          <Link
            href={`https://${profile.website.replace(/^https?:\/\//, '')}`}
            target="_blank"
            rel="noopener noreferrer"
            sx={{ fontSize: 14, color: palette.primary['80'], wordBreak: 'break-all' }}
          >
            {profile.website}
          </Link>
        ) : (
          <Typography sx={{ fontSize: 14, color: palette.text.disabled }}>—</Typography>
        )}
      </Box>

      <SettingsStackedField label="Contact Person">{profile.contactPerson}</SettingsStackedField>

      <SettingsStackedField label="Contact Number">{formatPhone(profile.contactNumber)}</SettingsStackedField>

      <Box sx={{ mb: 1.75 }}>
        <Typography sx={{ fontSize: 12, color: palette.text.secondary, lineHeight: 1.5 }}>
          Email
        </Typography>
        {profile.email ? (
          <Link
            href={`mailto:${profile.email}`}
            sx={{ fontSize: 14, color: palette.primary['80'], wordBreak: 'break-all' }}
          >
            {profile.email}
          </Link>
        ) : (
          <Typography sx={{ fontSize: 14, color: palette.text.disabled }}>—</Typography>
        )}
      </Box>

      <Box>
        <Typography sx={{ fontSize: 12, color: palette.text.secondary, lineHeight: 1.5 }}>
          Physical Address
        </Typography>
        {lines.length > 0 ? (
          lines.map((line) => (
            <Typography
              key={line}
              sx={{ fontSize: 14, color: palette.text.primary, lineHeight: 1.6 }}
            >
              {line}
            </Typography>
          ))
        ) : (
          <Typography sx={{ fontSize: 14, color: palette.text.disabled }}>—</Typography>
        )}
      </Box>
    </Box>
  );
}
