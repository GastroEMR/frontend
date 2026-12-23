import { Box, Skeleton, Typography } from '@mui/material';
import { AuthedImage, UserAvatar } from '../../../../components/common';
import { formatDate, formatPhone } from '../../../../lib/formatters';
import { getSettingsPracticeUsersAvatarRetrieveUrl, getSettingsPracticeUsersSignatureRetrieveUrl } from '../../../../sdk/settings-practice-users';
import { palette } from '../../../../theme/palette';
import { useActiveLocationOptions } from '../../hooks/practice-hooks/practice-use-location-options';
import { USER_STATUS_META } from '../../constants/practice-constants/user-constants';
import { addressLines, type PracticeUser } from '../../types';
import { PracticeCard, PracticeChip } from '../practice-components/practice-view-parts';
import SettingsToneChip from '../settings-tone-chip';

export interface ProviderProfileTabProps {
  provider: PracticeUser;
}

/** A grey pill label with its value beside it — the shape every list here uses. */
function TaggedRow({ tag, children }: { tag: string; children: React.ReactNode }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 2, py: 0.5 }}>
      <Box
        component="span"
        sx={{
          minWidth: 88,
          flexShrink: 0,
          px: 1,
          py: 0.25,
          borderRadius: '4px',
          fontSize: 12,
          textAlign: 'center',
          color: palette.text.secondary,
          backgroundColor: palette.neutral['05'],
        }}
      >
        {tag}
      </Box>
      <Box sx={{ minWidth: 0, fontSize: 14, color: palette.text.primary, lineHeight: 1.6 }}>
        {children}
      </Box>
    </Box>
  );
}

/**
 * The signed-in provider's own profile, read-only.
 *
 * Built from the same `PracticeCard` parts the Practice profile
 * uses, so the two settings areas read as one product.
 */
export default function ProviderProfileTab({ provider: user }: ProviderProfileTabProps) {
  /* The record stores locations as ids; the chips show a name and the site's
   * own colour. Every location, not just the active ones — a provider assigned
   * to a site that has since closed still worked there. */
  const { byId: locationsById, isLoading: locationsLoading } = useActiveLocationOptions();
  const locationName = (id: string) => locationsById.get(id)?.name ?? id;
  const locationColor = (id: string) =>
    locationsById.get(id)?.color || palette.neutral['20'];

  const detail = user.provider;
  if (!detail) return null;

  const fullName = [detail.prefix, user.firstName, detail.middleName, user.lastName]
    .filter(Boolean)
    .join(' ');

  /*
   * Two independent columns, not a two-column grid: on a grid every row is as
   * tall as its tallest card, so a short Licenses card leaves a band of empty
   * page above the card beneath it. Stacked columns let each card start where
   * the one above it ended.
   */
  const twoUp = {
    display: 'grid',
    gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
    gap: 1.25,
    alignItems: 'start',
  };

  const column = { display: 'flex', flexDirection: 'column', gap: 1.25, minWidth: 0 };

  return (
    <Box
      sx={{
        height: '100%',
        minHeight: 0,
        overflowY: 'auto',
        px: 0.25,
        pb: 0.5,
        display: 'flex',
        flexDirection: 'column',
        gap: 1.25,
      }}
    >
      <PracticeCard title="Basic Details">
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
          <UserAvatar
            path={user.avatarUrl ? getSettingsPracticeUsersAvatarRetrieveUrl(user.id) : null}
            version={user.avatarUrl}
            firstName={user.firstName}
            lastName={user.lastName}
            size={44}
          />
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 16, fontWeight: 600, color: palette.text.primary }}>
              {fullName}
              {detail.suffix ? `, ${detail.suffix}` : ''}
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 0.5 }}>
              <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
                {[detail.title, detail.specialty].filter(Boolean).join(' · ')}
              </Typography>
              {detail.isCertified && <PracticeChip label="Certified healthcare professional" />}
            </Box>
          </Box>
        </Box>

        {/* Four across: these are short values, and a two-column grid would
            leave half the card empty. */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'repeat(2, minmax(0, 1fr))',
              md: 'repeat(4, minmax(0, 1fr))',
              lg: 'repeat(6, minmax(0, 1fr))',
            },
            gap: 2,
            pt: 2,
            borderTop: `1px solid ${palette.divider}`,
          }}
        >
          {[
            ['Prefix', detail.prefix],
            ['First Name', user.firstName],
            ['Middle Name', detail.middleName],
            ['Last Name', user.lastName],
            ['Suffix', detail.suffix],
            ['Title', detail.title],
            ['Date of Birth', detail.dateOfBirth ? formatDate(detail.dateOfBirth) : ''],
            ['Gender', detail.gender],
            ['Type', user.type === 'provider' ? 'Provider' : 'User'],
            ['Specialty', detail.specialty],
          ].map(([label, value]) => (
            <Box key={label}>
              <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>{label}</Typography>
              <Typography sx={{ fontSize: 14, color: palette.text.primary }}>
                {value || <Box component="span" sx={{ color: palette.text.disabled }}>—</Box>}
              </Typography>
            </Box>
          ))}

          <Box>
            <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>Status</Typography>
            <Box sx={{ mt: 0.25 }}>
              <SettingsToneChip
                label={USER_STATUS_META[user.status].label}
                tone={USER_STATUS_META[user.status].tone}
              />
            </Box>
          </Box>
        </Box>
      </PracticeCard>

      <Box sx={twoUp}>
        <Box sx={column}>
          <PracticeCard title="Identifications">
            {detail.identifications.map((row) => (
              <TaggedRow key={row.id} tag={row.label}>
                {row.value}
              </TaggedRow>
            ))}
          </PracticeCard>

          <PracticeCard title="Emails">
            {detail.emails.map((row) => (
              <TaggedRow key={row.id} tag={row.label}>
                {row.value}
              </TaggedRow>
            ))}
          </PracticeCard>

          <PracticeCard title="Addresses">
            {detail.addresses.map((row) => (
              <TaggedRow key={row.id} tag={row.label}>
                {addressLines(row).join(', ')}
              </TaggedRow>
            ))}
          </PracticeCard>
        </Box>

        <Box sx={column}>
          <PracticeCard title="Licenses">
            {detail.licenses.map((row) => (
              <Box key={row.id} sx={{ mb: 1.5, '&:last-of-type': { mb: 0 } }}>
                <Typography sx={{ fontSize: 14, fontWeight: 500, color: palette.text.primary }}>
                  {row.licenseNumber}
                </Typography>
                {/* One line under the number: taxonomy and the period it covers
                    are only ever read together with it. */}
                <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
                  Taxonomy number {row.taxonomyNumber} · Start date{' '}
                  {row.startDate ? formatDate(row.startDate) : '—'} · End date{' '}
                  {row.endDate ? formatDate(row.endDate) : 'no expiry'}
                </Typography>
              </Box>
            ))}
          </PracticeCard>

          <PracticeCard title="Contact Numbers">
            {detail.contactNumbers.map((row) => (
              <TaggedRow key={row.id} tag={row.label}>
                {formatPhone(row.value)}
              </TaggedRow>
            ))}
          </PracticeCard>

          <PracticeCard title="Working Locations">
            {user.locations.length === 0 ? (
              <Typography sx={{ fontSize: 14, color: palette.text.disabled }}>
                No locations assigned
              </Typography>
            ) : locationsLoading ? (
              user.locations.map((id) => (
                <Skeleton key={id} variant="rounded" width={160} height={20} sx={{ my: 0.75, borderRadius: '999px' }} />
              ))
            ) : (
              user.locations.map((id) => (
                <Box key={id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 0.5 }}>
                  {/* The swatch, because that is how this provider is picked out
                      on that location's schedule. */}
                  <Box
                    sx={{
                      width: 28,
                      height: 14,
                      flexShrink: 0,
                      borderRadius: '3px',
                      backgroundColor: locationColor(id),
                      boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.12)',
                    }}
                  />
                  <Typography sx={{ fontSize: 14 }}>{locationName(id)}</Typography>
                </Box>
              ))
            )}
          </PracticeCard>
        </Box>
      </Box>

      <PracticeCard title="Signature">
        {/* The signature itself, not its address. This printed the raw string
            from when the value was a data URL — a URL nobody would want on
            screen, so an icon and the text stood in for it. It is a real image
            URL now, so it can simply be the image, as the view drawer shows
            it. */}
        {user.signatureUrl ? (
          <AuthedImage
            path={getSettingsPracticeUsersSignatureRetrieveUrl(user.id)}
            version={user.signatureUrl}
            alt={`${fullName} signature`}
            sx={{
              maxHeight: 64,
              maxWidth: '100%',
              objectFit: 'contain',
              display: 'block',
              // On white, because that is the ground it is printed on.
              backgroundColor: palette.background.default,
              borderRadius: '4px',
              border: `1px solid ${palette.neutral['10']}`,
              p: 0.5,
            }}
          />
        ) : (
          <Typography sx={{ fontSize: 14, color: palette.text.disabled }}>
            No signature uploaded
          </Typography>
        )}
      </PracticeCard>

      <PracticeCard title="Notes">
        <Typography sx={{ fontSize: 14, color: palette.text.primary, lineHeight: 1.6 }}>
          {detail.notes}
        </Typography>
      </PracticeCard>
    </Box>
  );
}
