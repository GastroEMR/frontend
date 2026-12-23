import { Box, Typography } from '@mui/material';
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import { formatDate } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import { SettingsToneChip, type ProviderLicense } from '../../settings';
import { expiryStatus } from '../date-status';
import ProfileSection from './profile-section';
import { NoneYet } from './profile-parts';

export interface ProfileLicensesCardProps {
  licenses: ProviderLicense[];
}

/**
 * The licences this provider practises under, problems first. An expired licence
 * is the commonest reason a credentialled provider quietly stops being billable,
 * so lapsed and lapsing ones sort to the top and carry a chip.
 */
export default function ProfileLicensesCard({ licenses }: ProfileLicensesCardProps) {
  const rows = licenses
    .map((license) => ({ license, expiry: expiryStatus(license.endDate) }))
    // Flagged licences first — `map` already gave us a copy to sort in place.
    .sort((a, b) => Number(Boolean(b.expiry)) - Number(Boolean(a.expiry)));

  const flagged = rows.filter((row) => row.expiry).length;

  return (
    <ProfileSection
      title="Licenses"
      icon={ArticleOutlinedIcon}
      action={
        flagged > 0 ? (
          <SettingsToneChip label={`${flagged} needs attention`} tone="warning" />
        ) : undefined
      }
    >
      {rows.length === 0 ? (
        <NoneYet label="No licenses recorded" />
      ) : (
        rows.map(({ license, expiry }) => (
          <Box
            key={license.id}
            sx={{
              py: 1,
              borderBottom: `1px solid ${palette.neutral['05']}`,
              '&:first-of-type': { pt: 0 },
              '&:last-of-type': { pb: 0, borderBottom: 'none' },
            }}
          >
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
              <Typography sx={{ fontSize: 14, fontWeight: 500, color: palette.text.primary }}>
                {license.licenseNumber}
              </Typography>
              {expiry && <SettingsToneChip label={expiry.label} tone={expiry.tone} />}
            </Box>
            {/* One line under the number: the taxonomy and the period it covers
                are only ever read together with it. */}
            <Typography sx={{ mt: 0.25, fontSize: 12, color: palette.text.secondary }}>
              Taxonomy {license.taxonomyNumber || '—'} ·{' '}
              {license.startDate ? formatDate(license.startDate) : '—'} to{' '}
              {license.endDate ? formatDate(license.endDate) : 'no expiry'}
            </Typography>
          </Box>
        ))
      )}
    </ProfileSection>
  );
}
