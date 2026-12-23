import { useState } from 'react';
import { Box, Typography, type Theme } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { CustomButton, CustomDialog, MaterialSymbol, PinInput } from '../../../../components/common';
import { describeApiError } from '../../../../lib/api-error';
import { applyServerFieldErrors } from '../../../../lib/form-errors';
import { clearKioskLock } from '../../../../lib/kiosk-lock';
import { kioskExitSchema, type KioskExitValues } from '../../../../lib/kiosk-pin-schema';
import { useAuthKioskPinVerifyCreate } from '../../../../sdk/auth';
import { palette } from '../../../../theme/palette';

/**
 * The way out of kiosk mode: asks the signed-in staff member's 4-digit PIN,
 * checked by the server, before `onExit` runs. Opening kiosk mode asks nothing.
 */
export default function KioskExitButton({ label, onExit }: { label: string; onExit: () => void }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const verify = useAuthKioskPinVerifyCreate();
  const { control, handleSubmit, reset, setError: setFieldError } = useForm<KioskExitValues>({
    resolver: zodResolver(kioskExitSchema),
    defaultValues: { pin: '' },
  });

  const close = () => {
    reset();
    setError(null);
    setOpen(false);
  };

  const submit = handleSubmit(async ({ pin }) => {
    setError(null);
    try {
      await verify.mutateAsync({ data: { pin } });
      close();
      clearKioskLock();
      onExit();
    } catch (failure) {
      // "Incorrect PIN." lands under the box; a 429 has no field to sit on.
      if (!applyServerFieldErrors(failure, setFieldError, (field) => (field === 'pin' ? 'pin' : null))) {
        setError(describeApiError(failure, 'Could not check the PIN. Please try again.'));
      }
    }
  });

  return (
    <>
      <CustomButton variant="text" size="sm" icon={<MaterialSymbol name="logout" size={16} />} onClick={() => setOpen(true)}>
        {label}
      </CustomButton>
      {/* Above the full-screen signing flow (`zIndex.modal + 10`), or the prompt opens behind it. */}
      <CustomDialog
        open={open}
        onClose={close}
        title="Enter Kiosk PIN"
        width={360}
        sx={{ zIndex: (theme: Theme) => theme.zIndex.modal + 20 }}
      >
        <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <Controller
            name="pin"
            control={control}
            render={({ field, fieldState }) => (
              <PinInput
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                errorMessage={fieldState.error?.message}
                ariaLabel="Kiosk PIN"
                autoFocus
              />
            )}
          />
          {error && <Typography role="alert" sx={{ fontSize: 13, color: palette.negative.main }}>{error}</Typography>}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
            <CustomButton variant="outline" onClick={close}>Cancel</CustomButton>
            <CustomButton type="submit" loading={verify.isPending}>Exit</CustomButton>
          </Box>
        </Box>
      </CustomDialog>
    </>
  );
}
