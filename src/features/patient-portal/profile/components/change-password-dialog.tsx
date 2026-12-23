import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { ChangePasswordFields } from '../../../../components/common';
import PortalFormDrawer from './portal-form-drawer';
import { clearSession } from '../../../auth/auth-storage';
import { PATIENT_AUTH_PREFIX } from '../../../auth/auth-paths';
import { useChangePassword } from '../hooks/use-patient-profile';
import {
  changePasswordSchema,
  type ChangePasswordValues,
} from '../validation/profile-schemas';

/**
 * Change Password — current, new, confirm.
 *
 * The confirm field never leaves the browser: the API takes one new password,
 * because confirming a typo is a job for the form that collected it.
 *
 * ON SUCCESS THE USER IS SIGNED OUT, and that is not a rough edge. The server
 * ends every session and un-trusts every remembered browser when a password
 * changes — this one included, because a password is most often changed
 * BECAUSE it may be known. Staying on the screen with a dead token would just
 * 401 on the next click, so the dialog says what happened and sends them to
 * sign in.
 */
export default function ChangePasswordDialog({
  open,
  onClose,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  /** The backend's reason, toasted by the page — the drawer has no snackbar of its own. */
  onError: (message: string) => void;
}) {
  const navigate = useNavigate();

  const { control, handleSubmit, reset } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current_password: '', new_password: '', confirm_password: '' },
  });

  const mutation = useChangePassword((response) => {
    clearSession();
    // The server's own sentence, shown on the sign-in page it sends us to.
    const detail = (response.data as { detail?: string } | undefined)?.detail;
    navigate(`${PATIENT_AUTH_PREFIX}/login`, {
      replace: true,
      state: { notice: detail || 'Your password has been changed. Please sign in again.' },
    });
  }, onError);

  const close = () => {
    reset();
    onClose();
  };

  const onSubmit = handleSubmit((values) => {
    mutation.mutate({
      // `confirm_password` is deliberately not sent.
      data: {
        current_password: values.current_password,
        new_password: values.new_password,
      },
    });
  });

  return (
    <PortalFormDrawer
      open={open}
      title="Change Password"
      onClose={close}
      onSubmit={onSubmit}
      submitLabel="Change Password"
      isSubmitting={mutation.isPending}
      width={{ xs: '100vw', sm: '440px' }}
    >
      <ChangePasswordFields control={control} />
    </PortalFormDrawer>
  );
}
