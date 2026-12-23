import { useEffect, useRef } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { fieldErrorsFrom } from '../../../../lib/api-error';
import {
  CustomButton,
  CustomDrawer,
  DialogFooter,
  CustomLabel,
} from '../../../../components/common';
import { RHFInput, RHFSelect } from '../../../../components/common/rhf-wrappers';
import { palette } from '../../../../theme/palette';
import {
  OPEN_24_HOURS_OPTIONS,
  PHARMACY_TYPE_OPTIONS,
} from '../../constants/master-constants/master-constants';
import SettingsStateSelect from '../settings-state-select';
import {
  buildAddPharmacySchema,
  type AddPharmacyValues,
} from './add-pharmacy-schema-master';

export type { AddPharmacyValues };

export interface AddPharmacyDrawerProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: AddPharmacyValues) => void | Promise<void>;
  /** The parent's create/update request is in flight: lock the footer. */
  isSaving?: boolean;
  /** Values to open with. Present means editing; absent means creating. */
  initialValues?: AddPharmacyValues | null;
}

const EMPTY_VALUES: AddPharmacyValues = {
  name: '',
  contactPerson: '',
  email: '',
  open24Hours: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  zip: '',
  phone: '',
  fax: '',
  rcopiaId: '',
  type: '',
};

/** Section heading, matching the design's grouped form. */
const SectionHeading = ({ children }: { children: React.ReactNode }) => (
  <Typography
    sx={{
      mt: 3,
      mb: 2,
      pb: 1,
      fontSize: 14,
      fontWeight: 600,
      color: palette.text.primary,
      borderBottom: `1px solid ${palette.divider}`,
      '&:first-of-type': { mt: 0 },
    }}
  >
    {children}
  </Typography>
);

/**
 * Create and edit form for the Pharmacy master list, in a right-hand drawer.
 *
 * Wider than the other master drawers because the first section puts four
 * fields on one row. The grid steps 1 → 2 → 4 columns rather than holding four
 * at every width, so the drawer stays usable when it is the full width of a
 * phone.
 */
export default function AddPharmacyDrawerMaster({
  open,
  onClose,
  onSubmit,
  isSaving = false,
  initialValues = null,
}: AddPharmacyDrawerProps) {
  const isEditing = initialValues !== null;

  const {
    control,
    handleSubmit,
    reset,
    setError,
  } = useForm<AddPharmacyValues>({
    resolver: zodResolver(buildAddPharmacySchema()),
    defaultValues: EMPTY_VALUES,
    mode: 'onTouched',
  });

  const formRef = useRef<HTMLFormElement>(null);

  /*
   * `CustomDrawer` keeps its children mounted, so the form is never remounted:
   * it has to be loaded on each open, or the previous pharmacy's values would
   * still be sitting in the fields.
   */
  useEffect(() => {
    if (!open) return;

    reset(initialValues ?? EMPTY_VALUES);

    // One frame's delay: the drawer's own focus management runs as it opens and
    // would otherwise pull focus straight back off the field.
    const frame = requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open, initialValues, reset]);

  const closeAndReset = () => {
    reset(initialValues ?? EMPTY_VALUES);
    onClose();
  };


  /* Awaited so a server rejection keeps the drawer open with the values in
     hand. The API owns the duplicate check (same name + phone) because the
     list is paginated and this form never sees every row. The boxes it names
     go red without a sentence under each: the rule spans two inputs and the
     parent's toast already says it once. RCopia ID is one field, so its
     sentence ("RCopia ID already exists.") sits under the box. */
  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
    } catch (error) {
      Object.entries(fieldErrorsFrom(error)).forEach(([field, message], index) => {
        const options = { shouldFocus: index === 0 };
        if (field === 'rcopia_id') {
          setError('rcopiaId', { type: 'server', message }, options);
        } else if (field in EMPTY_VALUES) {
          setError(field as keyof AddPharmacyValues, { type: 'server' }, options);
        }
      });
      return;
    }
    closeAndReset();
  });

  return (
    <CustomDrawer
      open={open}
      title={isEditing ? 'Edit Pharmacy' : 'Add Pharmacy'}
      onClose={closeAndReset}
      // Sized to the four-across first row: at 840px each of those fields still
      // holds a readable value rather than truncating its own placeholder.
      drawerWidth={{ xs: '100vw', sm: '90vw', md: '760px', lg: '840px' }}
    >
      <Box
        component="form"
        ref={formRef}
        onSubmit={submit}
        noValidate
        sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%', pb: 2 }}
      >
        <Box sx={{ flex: 1 }}>
          <SectionHeading>Pharmacy Information</SectionHeading>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(2, 1fr)',
                lg: 'repeat(4, 1fr)',
              },
              columnGap: 2,
              rowGap: 2.5,
            }}
          >
            <Box>
              <CustomLabel label="Pharmacy Name" isRequired />
              <RHFInput<AddPharmacyValues>
                name="name"
                control={control}
                placeholder="Enter Pharmacy Name"
                bgWhite
                autoComplete="off"
              />
            </Box>
            <Box>
              <CustomLabel label="Contact Person" />
              <RHFInput<AddPharmacyValues>
                name="contactPerson"
                control={control}
                placeholder="Contact person"
                bgWhite
                autoComplete="off"
              />
            </Box>
            <Box>
              <CustomLabel label="Email" />
              <RHFInput<AddPharmacyValues>
                name="email"
                control={control}
                placeholder="name@example.com"
                bgWhite
                isEmail
                autoComplete="off"
              />
            </Box>
            <Box>
              <CustomLabel label="Open 24 Hours" />
              <RHFSelect<AddPharmacyValues>
                name="open24Hours"
                control={control}
                placeholder="Select"
                items={OPEN_24_HOURS_OPTIONS}
                bgWhite
                enableDeselect
              />
            </Box>
          </Box>

          <SectionHeading>Address Information</SectionHeading>
          <Box sx={{ mb: 2.5 }}>
            <CustomLabel label="Address Line 1" />
            <RHFInput<AddPharmacyValues>
              name="addressLine1"
              control={control}
              placeholder="Street Address"
              bgWhite
              autoComplete="off"
            />
          </Box>
          <Box sx={{ mb: 2.5 }}>
            <CustomLabel label="Address Line 2" />
            <RHFInput<AddPharmacyValues>
              name="addressLine2"
              control={control}
              placeholder="Suite, building, etc."
              bgWhite
              autoComplete="off"
            />
          </Box>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr 1fr' },
              columnGap: 2,
              rowGap: 2.5,
            }}
          >
            <Box>
              <CustomLabel label="City" />
              <RHFInput<AddPharmacyValues>
                name="city"
                control={control}
                placeholder="City"
                bgWhite
                autoComplete="off"
              />
            </Box>
            <Box>
              <CustomLabel label="State" />
              <SettingsStateSelect<AddPharmacyValues> name="state" control={control} />
            </Box>
            <Box>
              <CustomLabel label="ZIP" />
              <RHFInput<AddPharmacyValues>
                name="zip"
                control={control}
                placeholder="ZIP"
                bgWhite
                zipCode
                autoComplete="off"
              />
            </Box>
          </Box>

          <SectionHeading>Contact Information</SectionHeading>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              columnGap: 2,
              rowGap: 2.5,
            }}
          >
            <Box>
              <CustomLabel label="Phone Number" />
              {/* `phone` formats as it is typed, so the list stores one shape
                  rather than however each entry was keyed in. */}
              <RHFInput<AddPharmacyValues>
                name="phone"
                control={control}
                placeholder="(555) 555-5555"
                bgWhite
                phone
                autoComplete="off"
              />
            </Box>
            <Box>
              <CustomLabel label="Fax Number" />
              <RHFInput<AddPharmacyValues>
                name="fax"
                control={control}
                placeholder="(555) 555-5555"
                bgWhite
                phone
                autoComplete="off"
              />
            </Box>
          </Box>

          <SectionHeading>Classification</SectionHeading>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              columnGap: 2,
              rowGap: 2.5,
            }}
          >
            <Box>
              <CustomLabel label="Pharmacy Type" />
              <RHFSelect<AddPharmacyValues>
                name="type"
                control={control}
                placeholder="Select"
                items={PHARMACY_TYPE_OPTIONS}
                bgWhite
                enableDeselect
              />
            </Box>
            <Box>
              <CustomLabel label="RCopia ID" />
              <RHFInput<AddPharmacyValues>
                name="rcopiaId"
                control={control}
                placeholder="Enter RCopia ID"
                bgWhite
                autoComplete="off"
              />
            </Box>
          </Box>
        </Box>

        <DialogFooter>
          {(formId) => (
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 1.5,
                pt: 2,
                pb: 2,
                backgroundColor: palette.background.default,
                borderTop: `1px solid ${palette.divider}`,
              }}
            >
              <CustomButton variant="outline" onClick={closeAndReset} disabled={isSaving}>
                Cancel
              </CustomButton>
              <CustomButton type="submit" form={formId} loading={isSaving}>
                {isEditing ? 'Save' : 'Add'}
              </CustomButton>
            </Box>
          )}
        </DialogFooter>
      </Box>
    </CustomDrawer>

  );
}
