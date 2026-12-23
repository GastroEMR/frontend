import { Box, Typography } from '@mui/material';
import { CustomButton, ListEmptyState, MaterialSymbol, ProfilePhotoButton } from '../../../../components/common';
import { getPatientPortalProfileAvatarRetrieveUrl } from '../../../../sdk/patient-portal';
import { palette } from '../../../../theme/palette';
import { formatDate, formatPhone, formatSSN, maskSSN } from '../../../../lib/formatters';
import { usePatientProfile, useUpdateProfile } from '../hooks/use-patient-profile';
import { useProfileOutletContext } from '../profile-outlet-context';
import { languageName } from '../../../../lib/demographics';
import { formatAddress } from '../utils/format-address';
import MaskedValue from './masked-value';
import ProfileField from './profile-field';
import { ProfileDetailsSkeleton } from './profile-skeletons';

const card = {
  backgroundColor: palette.solid.white,
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: 2,
  overflow: 'hidden',
} as const;

/** A card's heading strip — a title, and whatever belongs at its right. */
function SectionHead({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1,
        px: { xs: 2, md: 3 },
        py: 2,
        borderBottom: `1px solid ${palette.neutral['10']}`,
      }}
    >
      <Typography
        component="h2"
        sx={{ fontSize: 16, fontWeight: 700, color: palette.text.primary }}
      >
        {title}
      </Typography>
      {action}
    </Box>
  );
}

/**
 * Fields that fill the width they are given.
 *
 * `auto-fit` rather than a fixed two columns: the old grid put ten short pairs
 * in two tall columns and left half the screen empty on a laptop, with the
 * label and its value a hand's width apart. This packs as many as fit and
 * keeps each label directly above its value.
 */
function FieldGrid({ children }: { children: React.ReactNode }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(13rem, 100%), 1fr))',
        columnGap: 3,
        rowGap: 2.5,
        px: { xs: 2, md: 3 },
        py: 2.5,
      }}
    >
      {children}
    </Box>
  );
}

/**
 * Profile Details — an identity header, the record, then the contact.
 *
 * THE NAME IS NO LONGER A FIELD. It was one row among ten, which made the
 * screen a table about nobody in particular; it is the heading now, with the
 * MRN and email beside it, because those three are what a patient checks they
 * are looking at their own record with. The rest is detail underneath.
 */
export default function ProfileDetailsTab() {
  const { profile, isLoading, isError } = usePatientProfile();
  const { onEditProfile } = useProfileOutletContext();
  // Errors surface under the badge; the hook's own toast callbacks are not needed.
  const savePhoto = useUpdateProfile(() => {}, () => {});

  if (isLoading) return <ProfileDetailsSkeleton />;

  if (isError || !profile) {
    return (
      <ListEmptyState
        icon="warning"
        title="Could not load your profile"
        text="Something went wrong fetching your record. Try again in a moment."
      />
    );
  }

  const contact = profile.emergency_contact;
  const guarantor = profile.guarantor;
  const [firstName = '', ...rest] = profile.name.split(' ').filter(Boolean);
  const lastName = rest.join(' ');

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box sx={card}>
        {/* The identity band: who this record is, before what is in it. */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: { xs: 2, md: 3 },
            px: { xs: 2, md: 3 },
            py: 3,
            backgroundColor: palette.primary['00'],
            borderBottom: `1px solid ${palette.neutral['10']}`,
          }}
        >
          {/*
            The photograph if there is one, the initials if there is not.

            Initials are the right fallback HERE, unlike in the Edit Profile
            picker where the name is already in the boxes alongside: this band
            is the "am I looking at my own record" check, and with the guarantor
            switcher a parent may be looking at somebody else's.

            `aria-hidden` either way — the name is the next element, so a screen
            reader announcing "HW" or "photo of Henna West" first would only
            make the reader hear the name twice.
          */}
          <ProfilePhotoButton
            firstName={firstName}
            lastName={lastName}
            size={80}
            path={profile.avatar_url ? getPatientPortalProfileAvatarRetrieveUrl() : null}
            version={profile.avatar_url}
            onSave={(avatarUrl) => savePhoto.mutateAsync({ data: { avatar_url: avatarUrl } })}
          />

          <Box sx={{ minWidth: 0 }}>
            <Typography
              component="h2"
              sx={{
                fontSize: { xs: 18, md: 22 },
                fontWeight: 700,
                color: palette.text.primary,
                lineHeight: 1.2,
              }}
            >
              {profile.name}
            </Typography>
            <Box
              sx={{
                mt: 0.75,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: { xs: 1, sm: 2 },
              }}
            >
              <Meta icon="person" value={`MRN ${profile.mrn}`} />
              <Meta icon="mail" value={profile.email} />
              <Meta icon="calendar_month" value={formatDate(profile.dob)} />
            </Box>
          </Box>
        </Box>

        <FieldGrid>
          <ProfileField label="Contact Number" value={formatPhone(profile.contact_number)} stacked />
          <ProfileField label="Gender" value={profile.gender} stacked />
          <ProfileField label="Languages" value={languageName(profile.languages)} stacked />
          <ProfileField label="Race" value={profile.race} stacked />
          <ProfileField label="Ethnicity" value={profile.ethnicity} stacked />
          <ProfileField
            label="SSN"
            value={
              <MaskedValue
                masked={maskSSN(profile.ssn)}
                revealed={formatSSN(profile.ssn)}
                label="Social Security number"
              />
            }
            stacked
          />
          {/* Last and full width — an address is the one value here long
              enough to be cut off in a narrow column. */}
          <Box sx={{ gridColumn: '1 / -1' }}>
            <ProfileField label="Address" value={formatAddress(profile.address)} stacked />
          </Box>
        </FieldGrid>
      </Box>

      {/*
        Only on a record that HAS one, which in practice means a minor's — an
        adult is their own guarantor and the chart says so by carrying no row.
        Read-only, and with no empty state: this is not something a patient
        sets, it is something the practice recorded, so an "Add guarantor"
        button would offer a door that does not exist.
      */}
      {guarantor && (
        <Box sx={card}>
          <SectionHead title="Guarantor" />
          <Box sx={{ px: { xs: 2, md: 3 }, pt: 2 }}>
            <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
              The person responsible for this record. Letters about it, including
              the invitation to this portal, go to them.
            </Typography>
          </Box>
          <FieldGrid>
            <ProfileField label="Name" value={guarantor.name} stacked />
            <ProfileField label="Relationship" value={guarantor.relationship} stacked />
            <ProfileField
              label="Contact Number"
              value={formatPhone(guarantor.phone)}
              stacked
            />
            <ProfileField label="Email ID" value={guarantor.email} stacked />
          </FieldGrid>
        </Box>
      )}

      <Box sx={card}>
        <SectionHead
          title="Emergency Contact"
          action={
            <CustomButton
              variant="text"
              size="sm"
              icon={<MaterialSymbol name={contact ? 'edit' : 'add'} size={16} />}
              onClick={onEditProfile}
            >
              {contact ? 'Edit' : 'Add contact'}
            </CustomButton>
          }
        />

        {contact ? (
          <FieldGrid>
            <ProfileField
              label="Name"
              value={`${contact.first_name} ${contact.last_name}`}
              stacked
            />
            <ProfileField label="Relationship" value={contact.relationship} stacked />
            <ProfileField label="Contact Number" value={formatPhone(contact.phone)} stacked />
            <ProfileField label="Email ID" value={contact.email} stacked />
          </FieldGrid>
        ) : (
          // An empty state with the way out of it, rather than a sentence
          // telling the patient to ask somebody else.
          <Box sx={{ display: 'grid', justifyItems: 'center', gap: 1, px: 3, py: 5 }}>
            <Box sx={{ color: palette.primary['40'], display: 'flex' }}>
              <MaterialSymbol name="group" size={32} />
            </Box>
            <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
              No emergency contact yet
            </Typography>
            <Typography
              sx={{ maxWidth: 380, textAlign: 'center', fontSize: 13, color: palette.text.secondary }}
            >
              Tell us who to call if we cannot reach you.
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
}

/** One icon'd fact in the identity band. */
function Meta({ icon, value }: { icon: 'person' | 'mail' | 'calendar_month'; value: string }) {
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
      <Box sx={{ flexShrink: 0, color: palette.primary['80'], display: 'flex' }}>
        <MaterialSymbol name={icon} size={15} />
      </Box>
      <Typography
        sx={{
          fontSize: 13,
          color: palette.text.secondary,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {value}
      </Typography>
    </Box>
  );
}
