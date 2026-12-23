import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import PinOutlinedIcon from '@mui/icons-material/PinOutlined';
import { getApiErrorMessage } from '../../../api/error-message';
import { CustomButton } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { palette } from '../../../theme/palette';
import { useKioskAccess } from '../../auth/hooks/use-permissions';
import {
  AddProviderDrawer,
  AddUserDrawer,
  PracticeProfileSkeleton,
  toApiProvider,
  toApiStaff,
  useMyDirectoryRecord,
  useUpdateProvider,
  useUpdateStaff,
} from '../../settings';
import ChangeKioskPinDrawer from '../components/change-kiosk-pin-drawer';
import ChangePasswordDrawer from '../components/change-password-drawer';
import ProviderProfile from '../components/provider-profile';
import UserProfile from '../components/user-profile';

/**
 * My Profile — the signed-in person's own record, whoever they are.
 *
 * Reached from the navbar avatar rather than from Settings, because this is not
 * an administrative screen: Settings → Practice → Users is where somebody else's
 * account is managed, and this is where you read and correct your own.
 *
 * Which record it shows is the bearer token's answer, never an id in the URL —
 * a client that had to look its own id up first would be one round trip and one
 * wrong guess away from showing somebody else's profile.
 */
export default function ProfilePage() {
  const { showSuccess, showError, snackbar } = useSnackbar();
  const { record: user, isLoading } = useMyDirectoryRecord();
  const updateProvider = useUpdateProvider();
  const updateStaff = useUpdateStaff();

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);
  const [isKioskPinOpen, setIsKioskPinOpen] = useState(false);
  const kioskAccess = useKioskAccess();

  if (isLoading) return <PracticeProfileSkeleton />;

  /* Fetched and absent: the account is archived, or predates the directory.
   * Saying so beats a page of empty fields that reads as a broken profile. */
  if (!user) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>
          Your account is not in the practice directory, so there is no profile to show.
        </Typography>
      </Box>
    );
  }

  /* The clinical detail's presence *is* the provider/staff distinction, so it
   * decides both which view renders and which drawer edits it — the provider
   * drawer PATCHes `providers/<uuid>/`, where a staff account has no row. */
  const isProvider = user.type === 'provider' && Boolean(user.provider);

  /* Editing yourself has one failure worth handling: the server rejecting the
   * save. Rethrowing keeps the drawer open with the reason on it, since only the
   * server knows an NPI is already taken. */
  const saved = (message: string) => {
    showSuccess(message);
    setIsEditOpen(false);
  };

  const failed = (error: unknown) => {
    showError(getApiErrorMessage(error, 'Could not save your profile.'));
    throw error;
  };

  return (
    <Box
      sx={{
        px: { xs: 1, sm: 2 },
        py: { xs: 1, sm: 2 },
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          flexShrink: 0,
          mb: 1.5,
        }}
      >
        <Typography sx={{ fontSize: 18, fontWeight: 600, color: palette.text.primary }}>
          My Profile
        </Typography>

        {/* Both kinds of account can be edited here — the drawer differs, not
            the right to correct your own record. */}
        {/* On a phone the buttons wrap; stretching each row to the full width
            keeps the wrapped rows even instead of ragged. */}
        <Box
          sx={(theme) => ({
            display: 'flex',
            flexWrap: 'wrap',
            gap: 1.5,
            [theme.breakpoints.down('sm')]: {
              width: '100%',
              '& > div': { flex: '1 1 auto' },
              '& button': { width: '100%' },
            },
          })}
        >
          {kioskAccess && (
            <CustomButton
              variant="outline"
              icon={<PinOutlinedIcon sx={{ fontSize: 16 }} />}
              onClick={() => setIsKioskPinOpen(true)}
            >
              Change Kiosk PIN
            </CustomButton>
          )}
          <CustomButton
            variant="outline"
            icon={<LockOutlinedIcon sx={{ fontSize: 16 }} />}
            onClick={() => setIsPasswordOpen(true)}
          >
            Change Password
          </CustomButton>
          <CustomButton
            variant="outline"
            icon={<EditOutlinedIcon sx={{ fontSize: 16 }} />}
            onClick={() => setIsEditOpen(true)}
          >
            Edit Profile
          </CustomButton>
        </Box>
      </Box>

      <ChangePasswordDrawer open={isPasswordOpen} onClose={() => setIsPasswordOpen(false)} />
      <ChangeKioskPinDrawer
        open={isKioskPinOpen}
        onClose={() => setIsKioskPinOpen(false)}
        onChanged={() => showSuccess('Your kiosk PIN has been changed.')}
      />

      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 0.25, pb: 0.5 }}>
        {isProvider ? <ProviderProfile user={user} /> : <UserProfile user={user} />}
      </Box>

      {isProvider ? (
        <AddProviderDrawer
          open={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          editing={user}
          showKioskAccess={false}
          onSave={async (values) => {
            try {
              /* `profileId` rather than `id`: an account carries two ids, and
               * the account's edits nothing on the provider row. */
              const response = await updateProvider.mutateAsync({
                uuid: user.profileId,
                data: toApiProvider(values),
              });
              saved(response.data.message);
            } catch (error) {
              failed(error);
            }
          }}
        />
      ) : (
        <AddUserDrawer
          open={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          editing={user}
          showKioskAccess={false}
          onSave={async (values) => {
            try {
              const response = await updateStaff.mutateAsync({
                uuid: user.profileId,
                data: toApiStaff(values),
              });
              saved(response.data.message);
            } catch (error) {
              failed(error);
            }
          }}
        />
      )}

      {snackbar}
    </Box>
  );
}
