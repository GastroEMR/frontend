import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Typography } from '@mui/material';
import { AvatarUpload } from '../../../../components/common';
import { RHFInput, RHFSelect } from '../../../../components/common/rhf-wrappers';
import { toSelectItems } from '../../../../lib/select-options';
import { getPatientPortalProfileAvatarRetrieveUrl } from '../../../../sdk/patient-portal';
import { readPendingImage } from '../../../../lib/pending-image';
import { US_STATE_OPTIONS, stateName } from '../../../../lib/us-states';
import {
  GENDER_IDENTITY_OPTIONS, LANGUAGE_OPTIONS, SUPPORT_RELATIONSHIP_OPTIONS, languageLabel,
} from '../../../../lib/demographics';
import { palette } from '../../../../theme/palette';
import type { PatientMe } from '../../../../sdk/schemas';
import { useUpdateProfile } from '../hooks/use-patient-profile';
import { editProfileSchema, type EditProfileValues } from '../validation/profile-schemas';
import DrawerField from './drawer-field';
import FormSection, { SectionGrid } from './form-section';
import PortalFormDrawer from './portal-form-drawer';

/**
 * Edit Profile — the short list a patient may change about themselves.
 *
 * ⚠ THE ABSENT FIELDS ARE THE FEATURE. Name, email, DOB, SSN, gender, race and
 * ethnicity are shown on the screen behind this drawer and are NOT here,
 * because the API will not take them: they are identity and registration data
 * the practice verifies against a document, and a patient editing their own
 * DOB is how a chart stops matching its insurance claim. The backend enforces
 * it (`PatientMeUpdateSerializer` lists `fields`, never `exclude`); this form
 * simply does not offer what would be ignored.
 *
 * THE SHAPE IS THE REGISTRATION FORM'S. The desk fills this same record on
 * `patients/pages/patient-add-page.tsx` — a titled, collapsible card per
 * subject, a reflowing field grid, and a label component rather than a hand
 * paired one. This drawer was a flat run of fourteen fields with two bare
 * headings and an unlabelled first block; the same three subjects are now the
 * same three cards, so a patient and a registrar are reading one form in two
 * places rather than two forms.
 */
export default function EditProfileDialog({
  open,
  onClose,
  profile,
  onSaved,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  profile: PatientMe;
  /** Toasted by the page: this drawer closes on success and would take its own snackbar with it. */
  onSaved: () => void;
  onError: (message: string) => void;
}) {

  const { control, handleSubmit, reset } = useForm<EditProfileValues>({
    resolver: zodResolver(editProfileSchema),
    defaultValues: {
      avatar_url: profile.avatar_url ?? '',
      mobile_phone: profile.contact_number ?? '',
      home_phone: profile.home_phone ?? '',
      work_phone: profile.work_phone ?? '',
      // 'en' → 'English (en)', the option the dropdown holds.
      preferred_language: languageLabel(profile.languages ?? ''),
      pronouns: profile.pronouns ?? '',
      gender_identity: profile.gender_identity ?? '',
      ec_first_name: profile.emergency_contact?.first_name ?? '',
      ec_last_name: profile.emergency_contact?.last_name ?? '',
      ec_relationship: profile.emergency_contact?.relationship ?? '',
      ec_phone: profile.emergency_contact?.phone ?? '',
      ec_email: profile.emergency_contact?.email ?? '',
      line1: profile.address?.line1 ?? '',
      line2: profile.address?.line2 ?? '',
      city: profile.address?.city ?? '',
      // Through the same translation the registration form uses: a record
      // written before the dropdown existed holds "ND", and the select has no
      // such option — it would open blank and save the state away.
      state: stateName(profile.address?.state),
      zip: profile.address?.zip ?? '',
    },
  });

  const mutation = useUpdateProfile(() => {
    onClose();
    onSaved();
  }, onError);

  // Once any part of the contact is filled, four of its fields become
  // required (the schema's rule) — the marks appear with it.
  const ecStarted = useWatch({
    control,
    name: ['ec_first_name', 'ec_last_name', 'ec_relationship', 'ec_phone', 'ec_email'],
  }).some(Boolean);

  const close = () => {
    reset();
    onClose();
  };

  const onSubmit = handleSubmit(async (values) => {
    // Omitted entirely when every field is blank — sending an empty object
    // would fail the API's all-or-nothing check, and "I did not touch it" is
    // what a blank section means.
    const hasContact = Boolean(
      values.ec_first_name || values.ec_last_name || values.ec_relationship ||
      values.ec_phone || values.ec_email,
    );

    /*
     * The picture becomes bytes only HERE, at save.
     *
     * The picker handed the form a `blob:` URL, which renders instantly and
     * costs no network; `readPendingImage` turns it into the `data:` URL the
     * record carries, and passes an already-stored bucket URL straight back so
     * re-saving does not re-upload a photograph that has not changed. Doing it
     * at pick time instead is what used to leave orphans in the bucket whenever
     * somebody cancelled the drawer.
     */
    let avatarUrl: string;
    try {
      avatarUrl = await readPendingImage(values.avatar_url, { maxEdge: 512 });
    } catch {
      onError('That image could not be read. Try choosing it again.');
      return;
    }

    mutation.mutate({
      data: {
        avatar_url: avatarUrl,
        ...(hasContact
          ? {
              emergency_contact: {
                first_name: values.ec_first_name,
                last_name: values.ec_last_name,
                relationship: values.ec_relationship,
                phone: values.ec_phone,
                email: values.ec_email,
              },
            }
          : {}),
        mobile_phone: values.mobile_phone,
        home_phone: values.home_phone,
        work_phone: values.work_phone,
        preferred_language: values.preferred_language,
        pronouns: values.pronouns,
        gender_identity: values.gender_identity,
        address: {
          line1: values.line1,
          line2: values.line2,
          city: values.city,
          state: values.state,
          zip: values.zip,
          country: profile.address?.country || 'United States',
        },
      },
    });
  });

  return (
    <PortalFormDrawer
      open={open}
      title="Edit Profile"
      onClose={close}
      onSubmit={onSubmit}
      submitLabel="Save Changes"
      isSubmitting={mutation.isPending}
      width={{ xs: '100vw', sm: '90vw', md: '640px' }}
    >
      <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
        Your name, date of birth and other registration details are kept by the practice —
        contact them to change those.
      </Typography>

      {/*
        First, because it is the one thing on this form that is purely the
        patient's own — everything below is a fact the practice also holds and
        has to reconcile. `Controller` rather than an RHF wrapper: there is no
        `RHFAvatar`, and one control does not earn one.
      */}
      <FormSection title="Profile picture" icon="image">
        <Controller
          name="avatar_url"
          control={control}
          render={({ field }) => (
            <AvatarUpload
              value={field.value}
              onChange={field.onChange}
              label=""
              size={96}
              path={getPatientPortalProfileAvatarRetrieveUrl()}
            />
          )}
        />
      </FormSection>

      {/* The block that used to have no heading at all: it simply began after
          the note above, so the first six fields belonged to nothing. */}
      <FormSection title="How to reach you" icon="person">
        <SectionGrid>
          <DrawerField label="Contact Number" required>
            <RHFInput<EditProfileValues>
              name="mobile_phone" control={control} placeholder="(000) 000-0000" phone bgWhite
            />
          </DrawerField>
          <DrawerField label="Home Phone">
            <RHFInput<EditProfileValues>
              name="home_phone" control={control} placeholder="(000) 000-0000" phone bgWhite
            />
          </DrawerField>
          <DrawerField label="Work Phone">
            <RHFInput<EditProfileValues>
              name="work_phone" control={control} placeholder="(000) 000-0000" phone bgWhite
            />
          </DrawerField>
          {/* The same closed lists the registration form uses, so the portal
              and the desk write the same values into the same columns. */}
          <DrawerField label="Languages">
            <RHFSelect<EditProfileValues>
              name="preferred_language"
              control={control}
              placeholder="Select"
              items={toSelectItems(LANGUAGE_OPTIONS)}
              bgWhite
            />
          </DrawerField>
          <DrawerField label="Pronouns">
            <RHFInput<EditProfileValues>
              name="pronouns" control={control} placeholder="Enter pronouns" bgWhite
            />
          </DrawerField>
          <DrawerField label="Gender Identity">
            <RHFSelect<EditProfileValues>
              name="gender_identity"
              control={control}
              placeholder="Select"
              items={toSelectItems(GENDER_IDENTITY_OPTIONS)}
              bgWhite
            />
          </DrawerField>
        </SectionGrid>
      </FormSection>

      <FormSection title="Address" icon="location_on" tone="info">
        <SectionGrid>
          {/* Full width: a street line is the one value here long enough to be
              cut off in a shared column, exactly as on the read-only screen. */}
          <DrawerField label="Street Address" required sx={{ gridColumn: '1 / -1' }}>
            <RHFInput<EditProfileValues>
              name="line1" control={control} placeholder="Street Address" bgWhite
            />
          </DrawerField>
          <DrawerField label="Apartment / Suite" sx={{ gridColumn: '1 / -1' }}>
            <RHFInput<EditProfileValues>
              name="line2" control={control} placeholder="Apt, Suite, Unit (Optional)" bgWhite
            />
          </DrawerField>
          <DrawerField label="City" required>
            <RHFInput<EditProfileValues> name="city" control={control} placeholder="Enter city" bgWhite />
          </DrawerField>
          {/*
            A SEARCHABLE SELECT, not a text box. It was free text here while the
            desk's own form has always used this list, so a patient could write
            "ND", "N.D." or "north dakota" into the column a registrar fills
            from a dropdown — and the two halves of one address would disagree
            for a chart nobody had noticed.
          */}
          <DrawerField label="State" required>
            <RHFSelect<EditProfileValues> enableDeselect={false}
              name="state"
              control={control}
              placeholder="Select"
              searchable
              items={toSelectItems(US_STATE_OPTIONS)}
              bgWhite
            />
          </DrawerField>
          <DrawerField label="ZIP Code" required>
            <RHFInput<EditProfileValues>
              name="zip" control={control} placeholder="00000" zipCode bgWhite
            />
          </DrawerField>
        </SectionGrid>
      </FormSection>

      <FormSection
        title="Emergency Contact"
        icon="group"
        tone="warning"
        note="Who we should call if we cannot reach you. Leave it all blank to skip — but once you start, the name, relationship and number are needed."
      >
        <SectionGrid>
          <DrawerField label="First Name" required={ecStarted}>
            <RHFInput<EditProfileValues>
              name="ec_first_name" control={control} placeholder="Enter first name" bgWhite
            />
          </DrawerField>
          <DrawerField label="Last Name" required={ecStarted}>
            <RHFInput<EditProfileValues>
              name="ec_last_name" control={control} placeholder="Enter last name" bgWhite
            />
          </DrawerField>
          <DrawerField label="Relationship" required={ecStarted}>
            <RHFSelect<EditProfileValues> enableDeselect={!ecStarted}
              name="ec_relationship"
              control={control}
              placeholder="Select"
              items={toSelectItems(SUPPORT_RELATIONSHIP_OPTIONS)}
              bgWhite
            />
          </DrawerField>
          <DrawerField label="Contact Number" required={ecStarted}>
            <RHFInput<EditProfileValues>
              name="ec_phone" control={control} placeholder="(000) 000-0000" phone bgWhite
            />
          </DrawerField>
          <DrawerField label="Email ID" sx={{ gridColumn: '1 / -1' }}>
            <RHFInput<EditProfileValues>
              name="ec_email" control={control} placeholder="name@example.com" isEmail bgWhite
            />
          </DrawerField>
        </SectionGrid>
      </FormSection>
    </PortalFormDrawer>
  );
}
