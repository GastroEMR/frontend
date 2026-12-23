import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { Controller, useWatch, type Control, type FieldValues, type Path } from 'react-hook-form';
import { CustomCheckbox, CustomLabel, PinInput } from '../../../../components/common';
import { useSettingsPracticeUsersKioskPinRetrieve } from '../../../../sdk/settings-practice-users';
import { palette } from '../../../../theme/palette';
import SettingsFormSection from '../settings-form-section';
import type { KioskFormValues } from './user-form-schemas';

/**
 * Kiosk access for an account being onboarded or edited: the checkbox, and the
 * 4-digit PIN that will be asked when they leave kiosk mode. Shared by the
 * user and provider drawers. On an edit the current PIN shows as dots and is
 * fetched only when the eye is clicked (that read is audited).
 */
export default function KioskAccessSection<T extends FieldValues & KioskFormValues>({
  control,
  accountId,
}: {
  control: Control<T>;
  /** The account being edited; none when onboarding. */
  accountId?: string;
}) {
  const access = useWatch({ control, name: 'kioskAccess' as Path<T> }) as boolean;
  const pinSet = useWatch({ control, name: 'kioskPinSet' as Path<T> }) as boolean;
  const [revealed, setRevealed] = useState(false);
  const { data: response } = useSettingsPracticeUsersKioskPinRetrieve(accountId ?? '', {
    query: { enabled: Boolean(pinSet && revealed && accountId) },
  });
  const stored = response?.data;

  return (
    <SettingsFormSection title="Kiosk Access">
      <Controller
        name={'kioskAccess' as Path<T>}
        control={control}
        render={({ field }) => (
          <CustomCheckbox checked={Boolean(field.value)} onChange={field.onChange} label="Allow kiosk mode" />
        )}
      />
      {access && (
        <Box sx={{ mt: 2 }}>
          <CustomLabel label="Kiosk PIN" isRequired={!pinSet} />
          <Controller
            name={'kioskPin' as Path<T>}
            control={control}
            render={({ field, fieldState }) => (
              <PinInput
                value={(field.value as string) ?? ''}
                onChange={field.onChange}
                onBlur={field.onBlur}
                errorMessage={fieldState.error?.message}
                ariaLabel="Kiosk PIN"
                revealable
                // Blank in the form still means "keep it"; the stored PIN only fills the placeholder.
                placeholder={pinSet ? stored?.pin || '••••' : undefined}
                onRevealChange={setRevealed}
              />
            )}
          />
          <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.text.secondary }}>
            {revealed && stored && !stored.pin
              ? 'This PIN was set before PINs could be shown. Enter it again and save to make it viewable.'
              : pinSet ? 'Asked when leaving kiosk mode. Leave blank to keep the current PIN.' : 'Asked when leaving kiosk mode.'}
          </Typography>
        </Box>
      )}
    </SettingsFormSection>
  );
}
