import { Box, Typography } from '@mui/material';
import CallOutlinedIcon from '@mui/icons-material/CallOutlined';
import FingerprintOutlinedIcon from '@mui/icons-material/FingerprintOutlined';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import StickyNote2OutlinedIcon from '@mui/icons-material/StickyNote2Outlined';
import { formatPhone } from '../../../lib/formatters';
import { getSettingsPracticeUsersSignatureRetrieveUrl } from '../../../sdk/settings-practice-users';
import { palette } from '../../../theme/palette';
import { addressLines, type PracticeUser } from '../../settings';
import ProfileIdentityCard from './profile-identity-card';
import ProfileLabelledListCard from './profile-labelled-list-card';
import ProfileLicensesCard from './profile-licenses-card';
import ProfileLocationsCard from './profile-locations-card';
import ProfilePersonalCard from './profile-personal-card';
import ProfileSection from './profile-section';
import ProfileSignatureCard from './profile-signature-card';
import { NoneYet } from './profile-parts';

export interface ProviderProfileProps {
  /** A provider account — one whose `provider` detail is present. */
  user: PracticeUser;
}

/**
 * A provider's own record, read-only — composition only, so this file stays the
 * running order of the page.
 *
 * Shows exactly what `AddProviderDrawer` collects. The row also carries
 * credentialing, payer enrolments, supervision and scope, but no form here fills
 * them in, so they would read as values appearing from nowhere.
 */
export default function ProviderProfile({ user }: ProviderProfileProps) {
  const detail = user.provider;
  if (!detail) return null;

  /* Two independent columns, not a two-column grid: a grid makes every row as
   * tall as its tallest card, leaving bands of empty page. */
  const twoUp = {
    display: 'grid',
    gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
    gap: 1.5,
    alignItems: 'start',
  };
  const column = { display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0 };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <ProfileIdentityCard user={user} />
      <ProfilePersonalCard user={user} />

      <Box sx={twoUp}>
        <Box sx={column}>
          <ProfileLabelledListCard
            title="Identifications"
            icon={FingerprintOutlinedIcon}
            rows={detail.identifications}
            emptyLabel="No identifiers recorded"
          />
          <ProfileLabelledListCard
            title="Emails"
            icon={MailOutlineIcon}
            rows={detail.emails}
            emptyLabel="No email addresses recorded"
          />
          <ProfileLabelledListCard
            title="Addresses"
            icon={HomeOutlinedIcon}
            // Flattened here because only this caller knows an address is five
            // columns that have to close up around the empty ones.
            rows={detail.addresses.map((row) => ({
              id: row.id,
              label: row.label,
              value: addressLines(row).join(', '),
            }))}
            emptyLabel="No addresses recorded"
          />
        </Box>

        <Box sx={column}>
          <ProfileLabelledListCard
            title="Contact Numbers"
            icon={CallOutlinedIcon}
            rows={detail.contactNumbers.map((row) => ({
              id: row.id,
              label: row.label,
              value: formatPhone(row.value),
            }))}
            emptyLabel="No contact numbers recorded"
          />
          <ProfileLicensesCard licenses={detail.licenses} />
          <ProfileLocationsCard locationIds={user.locations} />
        </Box>
      </Box>

      <ProfileSignatureCard
        // Off the account row: the API resolves whichever profile the account
        // has, and the copy inside `provider` is the one the edit form prefills.
        signatureUrl={user.signatureUrl || detail.signatureUrl}
        path={getSettingsPracticeUsersSignatureRetrieveUrl(user.id)}
        name={`${user.firstName} ${user.lastName}`.trim()}
        credentials={detail.suffix || detail.title}
      />

      <ProfileSection title="Notes" icon={StickyNote2OutlinedIcon}>
        {detail.notes ? (
          <Typography sx={{ fontSize: 14, color: palette.text.primary, lineHeight: 1.6 }}>
            {detail.notes}
          </Typography>
        ) : (
          <NoneYet label="No notes recorded" />
        )}
      </ProfileSection>
    </Box>
  );
}
