import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import type { Path } from 'react-hook-form';
import {
  AvatarUpload,
  CustomDrawer,
  CustomLabel,
  CustomMultiSelect,
} from '../../../../components/common';
import { RHFInput, RHFSelect } from '../../../../components/common/rhf-wrappers';
import { readPendingImage } from '../../../../lib/pending-image';
import { getSettingsPracticeUsersAvatarRetrieveUrl } from '../../../../sdk/settings-practice-users';
import { palette } from '../../../../theme/palette';
import { useActiveLocationOptions } from '../../hooks/practice-hooks/practice-use-location-options';
import { usePracticeRoleOptions } from '../../hooks/practice-hooks/practice-use-role-options';
import { getSession } from '../../../auth/auth-storage';
import OwnRoleHint from './own-role-hint';
import type { PracticeUser } from '../../types';
import SettingsFormSection from '../settings-form-section';
import { DrawerFormFooter } from '../../../../components/common';
import { applyServerFieldErrors } from '../../../../lib/form-errors';
import { describeApiError } from '../../../../lib/api-error';
import { usePrefillOnOpen } from '../../hooks/practice-hooks/practice-use-prefill';
import KioskAccessSection from './kiosk-access-section';
import { addUserSchema, type AddUserFormValues } from './user-form-schemas';

export interface AddUserDrawerProps {
  open: boolean;
  onClose: () => void;
  /**
   * The account being edited, or null to create a new one. Decides the title,
   * the button and whether `onSave` PATCHes or POSTs.
   */
  editing?: PracticeUser | null;
  /**
   * Persists the account. The drawer stays open until this resolves, so a
   * rejection — a duplicate email, which only the server can know now that the
   * directory is paginated — is shown against the form that caused it rather
   * than disappearing with it.
   */
  onSave: (values: AddUserFormValues) => Promise<void>;
  /** Off on My Profile: kiosk access is granted by an admin, never by yourself. */
  showKioskAccess?: boolean;
}

/** The API's field names, as paths into this form. A rename, nothing more. */
const FIELD_PATHS: Record<string, Path<AddUserFormValues>> = {
  first_name: 'firstName',
  last_name: 'lastName',
  email: 'email',
  phone: 'phone',
  /* Both land on the one select. `role` is derived from it, so a rejection of
     either is a rejection of the same choice. */
  role: 'accessRole',
  access_role: 'accessRole',
  status: 'status',
  avatar_url: 'avatarUrl',
  locations: 'locations',
  kiosk_pin: 'kioskPin',
};

const EMPTY_VALUES: AddUserFormValues = {
  avatarUrl: '',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  role: '',
  accessRole: '',
  locations: [],
  /* Not on the form. "Pending" is derived, not stored: a row kept `active` with
   * no `password_set_at` displays as Pending and turns Active by itself once
   * they set a password. Storing `pending` pins it there for ever. */
  status: 'active',
  kioskAccess: false,
  kioskPin: '',
  kioskPinSet: false,
};

/**
 * One directory row -> the form's own shape.
 *
 * `role` is a staff member's job title. On a *provider* row the same field
 * carries their specialty, so this would quietly load the wrong thing — the
 * caller only ever opens this drawer for `type === 'user'`, and the guard below
 * says so out loud rather than leaving that a matter of trust.
 *
 * The Role select is keyed on `accessRole` now. `role` is still read back so a
 * save that happens before the roles list arrives round-trips the title the
 * record already carried rather than blanking it.
 */
const valuesFrom = (user: PracticeUser): AddUserFormValues => ({
  avatarUrl: user.avatarUrl ?? '',
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  phone: user.phone ?? '',
  role: user.type === 'user' ? user.role : '',
  accessRole: user.accessRole ?? '',
  locations: [...(user.locations ?? [])],
  // See EMPTY_VALUES: `pending` is derived, never stored, so never sent back.
  status: user.status === 'pending' ? 'active' : user.status,
  kioskAccess: user.kioskAccess,
  kioskPin: '',
  // The server never gives access without a PIN, so access means one is on file.
  kioskPinSet: user.kioskAccess,
});

/**
 * Create *and* edit form for one staff account, in a right-hand drawer.
 *
 * Sectioned the same way the detail views are, so a record and the form that
 * creates it look like one product rather than two.
 */
export default function AddUserDrawer({
  open,
  onClose,
  editing = null,
  onSave,
  showKioskAccess = true,
}: AddUserDrawerProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  /* The sites this person can be assigned to, from the API. Built here rather
   * than at module load, which is what kept this list on the mock array. */
  const { options: locationOptions } = useActiveLocationOptions();
  /* The roles the practice has defined — both what the account is called and
   * what it may do, which are now one choice. Staff only: this drawer onboards
   * the front desk and the back office, and a clinical role here would put
   * somebody who never sees a patient in the chart. */
  const { roles, options: roleOptions } = usePracticeRoleOptions('staff');
  /* Nobody changes their own role — the API refuses it too (KAN-2074). */
  const isSelf = Boolean(editing) && editing?.id === getSession()?.uuid;

  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { isDirty },
  } = useForm<AddUserFormValues>({
    resolver: zodResolver(addUserSchema),
    defaultValues: EMPTY_VALUES,
    // Re-validate as the user fixes a field, so a corrected email clears its
    // error without waiting for another submit.
    mode: 'onTouched',
  });

  usePrefillOnOpen(open, editing, isDirty, reset, valuesFrom, EMPTY_VALUES, () =>
    setSubmitError(null),
  );

  /* The chosen role, for the operations below the select and for the job title
   * saved alongside it. `undefined` until something is picked. */
  const accessRole = useWatch({ control, name: 'accessRole' });
  const selectedRole = roles.find((role) => role.value === accessRole);


  const requestClose = () => {
    setSubmitError(null);
    onClose();
  };

  const submit = handleSubmit(async (values) => {
    setSubmitError(null);
    setIsSaving(true);
    try {
      // A `blob:` preview until now — read into the payload, so the account
      // and its photo are saved in one request.
      const avatarUrl = await readPendingImage(values.avatarUrl, { maxEdge: 512 });

      /* The job title the directory prints, taken from the role that was
         picked. Derived rather than asked for, so the label and the permission
         set behind it cannot drift apart. Falls back to whatever the record
         already carried, which only matters if the roles list has not loaded —
         and the select could not have been used in that case anyway. */
      const role = selectedRole?.label ?? values.role;

      await onSave({ ...values, avatarUrl, role });
      onClose();
    } catch (error) {
      /* A rejected field gets its message under its own box — a duplicate
         email is the common one here. The footer speaks only for what could
         not be placed. */
      const allPlaced = applyServerFieldErrors(
        error,
        setError,
        (field) => FIELD_PATHS[field] ?? null,
      );
      setSubmitError(
        allPlaced ? null : describeApiError(error, 'This user could not be saved. Please try again.'),
      );
    } finally {
      setIsSaving(false);
    }
  });

  return (
    <CustomDrawer
      open={open}
      title={editing ? 'Edit User Profile' : 'Add User'}
      onClose={requestClose}
      /*
        Wider than it was at 560px. Every card in here is a two-up row, and
        at that width an email and a phone number each had barely 230px —
        long addresses ran out of box mid-domain. 44rem gives each side of a
        row about 320px, and still reads as the short form it is beside the
        provider drawer's 60rem.
      */
      drawerWidth={{ xs: '100vw', sm: '92vw', md: '44rem' }}
    >
      <Box
        component="form"
        onSubmit={submit}
        noValidate
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        {/* Scroller outside, stack inside — one box doing both makes the cards
            flex items, which shrink instead of scrolling. */}
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 0.25, mx: -0.25 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pb: 1 }}>
          <SettingsFormSection title="Basic Information">
            {/* Above the names, because the initials it falls back to are
                drawn from them — the two belong together. */}
            <Box sx={{ mb: 2.5 }}>
              <Controller
                name="avatarUrl"
                control={control}
                render={({ field }) => (
                  <AvatarUpload
                    value={field.value}
                    onChange={field.onChange}
                    path={editing ? getSettingsPracticeUsersAvatarRetrieveUrl(editing.id) : undefined}
                    /* Bigger than the 84px default: this is the only picture on
                       the form and it leads the card, where the provider
                       drawer's sits in a narrow lane beside five name fields. */
                    size={104}
                  />
                )}
              />
            </Box>

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                gap: 2,
              }}
            >
              <Box>
                <CustomLabel label="First Name" isRequired />
                <RHFInput<AddUserFormValues>
                  name="firstName"
                  control={control}
                  placeholder="First name"
                  autoComplete="off"
                  mask="name"
                  bgWhite
                />
              </Box>
              <Box>
                <CustomLabel label="Last Name" isRequired />
                <RHFInput<AddUserFormValues>
                  name="lastName"
                  control={control}
                  placeholder="Last name"
                  autoComplete="off"
                  mask="name"
                  bgWhite
                />
              </Box>
            </Box>
          </SettingsFormSection>

          <SettingsFormSection title="Contact Information">
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                gap: 2,
              }}
            >
              <Box>
                <CustomLabel label="Email" isRequired />
                <RHFInput<AddUserFormValues>
                  name="email"
                  control={control}
                  placeholder="name@example.com"
                  autoComplete="off"
                  isEmail
                  mask="email"
                  maxLength={254}
                  bgWhite
                />
                {/* Said out loud, because it is the reason the field is
                    required at all. */}
                <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.text.secondary }}>
                  The invitation is sent here.
                </Typography>
              </Box>
              <Box>
                <CustomLabel label="Phone" />
                {/*
                  `phone` turns on CustomInput's mask: it stores clean digits
                  and displays `(555) 555-5555`. Without it the placeholder
                  promised a format the field never applied, and the number
                  was saved however it happened to be typed — which the table
                  then reformatted anyway, so two records entered the same way
                  could be stored differently.
                */}
                <RHFInput<AddUserFormValues>
                  name="phone"
                  control={control}
                  placeholder="(555) 555-5555"
                  phone
                  bgWhite
                />
              </Box>
            </Box>
          </SettingsFormSection>

          <SettingsFormSection title="Role & Location">
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                gap: 2,
              }}
            >
              {/*
                One role, not two. This used to be a job title picked from a
                static list of thirty beside a separate Access Role, which let a
                practice hire a "Receptionist" holding the Billing Specialist
                permission set with nothing on screen showing the mismatch. The
                roles the practice actually defines are named for the job
                anyway — Front Desk, Scheduler, Physician — so the two lists
                were the same list, kept apart and free to disagree.
              */}
              <Box>
                <CustomLabel label="Role" isRequired />
                <RHFSelect<AddUserFormValues> enableDeselect={false}
                  name="accessRole"
                  control={control}
                  placeholder="Select"
                  items={roleOptions}
                  // Tens of roles is a list to type into, not scroll.
                  searchable
                  searchPlaceholder="Search roles..."
                  isDisabled={isSelf}
                  bgWhite
                  fontSize="14px"
                />
                {isSelf && <OwnRoleHint />}
              </Box>

              <Box>
                <CustomLabel label="Location" />
                {/*
                  Several, not one: front-desk staff cover more than one site,
                  and an account tied to a single location would leave them
                  invisible at the others.
                */}
                <Controller
                  name="locations"
                  control={control}
                  render={({ field }) => (
                    <CustomMultiSelect
                      placeholder="Select"
                      options={locationOptions}
                      value={field.value}
                      onChange={field.onChange}
                      enableSearch
                      bgWhite
                      fontSize="14px"
                    />
                  )}
                />
              </Box>
            </Box>
          </SettingsFormSection>

          {showKioskAccess && <KioskAccessSection control={control} accountId={editing?.id} />}
          </Box>
        </Box>

        <DrawerFormFooter
          error={submitError}
          isSaving={isSaving}
          saveLabel={editing ? 'Save changes' : 'Add User'}
          onCancel={requestClose}
        />
      </Box>
    </CustomDrawer>

  );
}
