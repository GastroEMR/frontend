import { useState } from 'react';
import { Box } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, type Path } from 'react-hook-form';
import { CustomDrawer, CustomLabel, DrawerFormFooter, PinInput } from '../../../components/common';
import { RHFInput } from '../../../components/common/rhf-wrappers';
import { describeApiError } from '../../../lib/api-error';
import { applyServerFieldErrors } from '../../../lib/form-errors';
import { changeKioskPinSchema, type ChangeKioskPinValues } from '../../../lib/kiosk-pin-schema';
import { useAuthKioskPinCreate } from '../../../sdk/auth';

const PIN_FIELDS: { name: Path<ChangeKioskPinValues>; label: string }[] = [
  { name: 'new_pin', label: 'New PIN' },
  { name: 'confirm_pin', label: 'Confirm PIN' },
];

/** Change your own kiosk PIN — the one asked when leaving kiosk mode — behind your account password. */
export default function ChangeKioskPinDrawer({ open, onClose, onChanged }: {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const mutation = useAuthKioskPinCreate();
  const { control, handleSubmit, reset, setError: setFieldError } = useForm<ChangeKioskPinValues>({
    resolver: zodResolver(changeKioskPinSchema),
    defaultValues: { password: '', new_pin: '', confirm_pin: '' },
  });

  const close = () => {
    reset();
    setError(null);
    onClose();
  };

  // `confirm_pin` is deliberately not sent.
  const submit = handleSubmit(async ({ password, new_pin }) => {
    setError(null);
    try {
      await mutation.mutateAsync({ data: { password, new_pin } });
      close();
      onChanged();
    } catch (failure) {
      const placed = applyServerFieldErrors(failure, setFieldError, (field) =>
        field === 'password' || field === 'new_pin' ? field : null,
      );
      if (!placed) setError(describeApiError(failure, 'Could not change your kiosk PIN. Please try again.'));
    }
  });

  return (
    <CustomDrawer open={open} title="Change Kiosk PIN" onClose={close} drawerWidth={{ xs: '100vw', sm: '420px', md: '440px' }}>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%', pb: 2 }}>
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Box>
            <CustomLabel label="Password" isRequired />
            <RHFInput<ChangeKioskPinValues>
              name="password"
              control={control}
              placeholder="Your account password"
              isPassword
              autoComplete="current-password"
              bgWhite
            />
          </Box>
          {PIN_FIELDS.map(({ name, label }) => (
            <Box key={name}>
              <CustomLabel label={label} isRequired />
              <Controller
                name={name}
                control={control}
                render={({ field, fieldState }) => (
                  <PinInput
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    errorMessage={fieldState.error?.message}
                    ariaLabel={label}
                  />
                )}
              />
            </Box>
          ))}
        </Box>
        <DrawerFormFooter error={error} isSaving={mutation.isPending} saveLabel="Change PIN" onCancel={close} sticky />
      </Box>
    </CustomDrawer>
  );
}
