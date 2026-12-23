import { useState } from 'react';
import { Box } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { ChangePasswordFields, CustomDrawer, DrawerFormFooter } from '../../../components/common';
import { describeApiError } from '../../../lib/api-error';
import { changePasswordSchema, type ChangePasswordValues } from '../../../lib/change-password-schema';
import { useAuthPasswordChangeCreate } from '../../../sdk/auth';
import { clearSession } from '../../auth/auth-storage';

/**
 * Same form as the portal's change-password dialog. Success signs you out:
 * the server ends every session on a change, and the login page says so.
 */
export default function ChangePasswordDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const { control, handleSubmit, reset } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current_password: '', new_password: '', confirm_password: '' },
  });

  const mutation = useAuthPasswordChangeCreate({
    mutation: {
      onSuccess: () => {
        clearSession();
        navigate('/login', {
          replace: true,
          state: { notice: 'Your password has been changed. Please sign in again.' },
        });
      },
      // Raw DRF field errors, not the `{error}` envelope.
      onError: (failure) =>
        setError(describeApiError(failure, 'Could not change your password. Please try again.')),
    },
  });

  const close = () => {
    reset();
    setError(null);
    onClose();
  };

  // `confirm_password` is deliberately not sent.
  const submit = handleSubmit(({ current_password, new_password }) =>
    mutation.mutate({ data: { current_password, new_password } }),
  );

  return (
    <CustomDrawer
      open={open}
      title="Change Password"
      onClose={close}
      drawerWidth={{ xs: '100vw', sm: '420px', md: '440px' }}
    >
      <Box
        component="form"
        onSubmit={submit}
        noValidate
        sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%', pb: 2 }}
      >
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <ChangePasswordFields control={control} />
        </Box>
        <DrawerFormFooter
          error={error}
          isSaving={mutation.isPending}
          saveLabel="Change Password"
          onCancel={close}
          sticky
        />
      </Box>
    </CustomDrawer>
  );
}
