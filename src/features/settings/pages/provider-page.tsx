import { useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import { useNavigate, useParams } from 'react-router-dom';
import { CustomButton, EdgeScroller, PillTabs } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { palette } from '../../../theme/palette';
import AddProviderDrawer from '../components/practice-components/add-provider-drawer';
import {
  toApiProvider,
  useMyDirectoryRecord,
  useUpdateProvider,
} from '../hooks/practice-hooks/practice-use-providers';
// notification tab — commented out with the tab; see provider-constants.
// import ProviderNotificationTab from '../components/provider-components/provider-notification-tab';
import ProviderPatientFlagTab from '../components/provider-components/provider-patient-flag-tab';
import ProviderPracticeTab from '../components/provider-components/provider-practice-tab';
import ProviderProfileTab from '../components/provider-components/provider-profile-tab';
import {
  PROVIDER_TAB_ID_DEFAULT,
  PROVIDER_TAB_IDS,
  PROVIDER_TABS,
} from '../constants/provider-constants/provider-constants';
import PracticeProfileSkeleton from '../components/practice-components/practice-profile-skeleton';
import { getApiErrorMessage } from '../../../api/error-message';
import type { ProviderTabId } from '../types';
import PermissionGate from '../../auth/components/permission-gate';

const isProviderTabId = (value: string | undefined): value is ProviderTabId =>
  value !== undefined && (PROVIDER_TAB_IDS as readonly string[]).includes(value);

/**
 * Provider settings: the signed-in provider's own preferences.
 *
 * One record, not a directory — Practice → Users is where every account lives.
 * Edit reuses the Add Provider drawer rather than a second copy of the same
 * thirty fields.
 */
export default function ProviderPage() {
  const navigate = useNavigate();
  const { tab } = useParams<{ tab: string }>();
  const { showSuccess, showError, snackbar } = useSnackbar();

  const activeTab: ProviderTabId = isProviderTabId(tab) ? tab : PROVIDER_TAB_ID_DEFAULT;

  /* Whoever the bearer token belongs to — this page is "my profile", so the
   * record is the token's answer rather than an id in the URL. */
  const { record: provider, isLoading } = useMyDirectoryRecord();
  const updateProvider = useUpdateProvider();

  const [isEditOpen, setIsEditOpen] = useState(false);
  /* Empty until the reader picks one, so the first assigned site wins by
   * default without an effect to set it once the fetch lands. */
  const [pickedLocationId, setPickedLocationId] = useState('');
  // notification tab: const [notifications, setNotifications] = useState(mockProviderNotifications);
  const [isFlagCreateOpen, setIsFlagCreateOpen] = useState(false);

  const assignedLocations = provider?.locations ?? [];
  const locationId = assignedLocations.includes(pickedLocationId)
    ? pickedLocationId
    : assignedLocations[0] ?? '';

  if (isLoading) return <PracticeProfileSkeleton />;

  /* Fetched and absent: the account is archived, or predates the directory.
   * Saying so beats a page of empty fields that reads as a broken profile. */
  if (!provider) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>
          Your account is not in the practice directory, so there is no profile to show.
        </Typography>
      </Box>
    );
  }

  /*
   * A staff account has a directory row but no clinical detail, so there is no
   * provider profile to show or edit. Worth naming rather than rendering an
   * empty tab with a working Edit button on it — that button would open the
   * thirty-field provider drawer against a record that has none of them.
   */
  const isProvider = provider.type === 'provider' && Boolean(provider.provider);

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
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: '1 1 420px', minWidth: 0 }}>
          <IconButton
            aria-label="Back to settings"
            onClick={() => navigate('/settings')}
            sx={{ color: palette.text.primary, p: 0.75, flexShrink: 0 }}
          >
            <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
          </IconButton>

          <EdgeScroller
            sx={{ flex: '1 1 auto', minWidth: 0 }}
            contentSx={{ display: 'flex' }}
            fadeColor={palette.neutral['05']}
            aria-label="Provider settings"
          >
            <PillTabs
              value={activeTab}
              options={PROVIDER_TABS.map((item) => ({ value: item.id, label: item.label }))}
              onChange={(next: ProviderTabId) => navigate(`/settings/provider/${next}`)}
              ariaLabel="Provider settings"
              variant="segmented"
            />
          </EdgeScroller>
        </Box>

        {activeTab === 'profile' && isProvider && (
          <CustomButton
            variant="outline"
            icon={<EditOutlinedIcon sx={{ fontSize: 16 }} />}
            onClick={() => setIsEditOpen(true)}
          >
            Edit Provider Profile
          </CustomButton>
        )}

        {/* A location is edited where locations live, not in a second copy of
            that sixty-field form. */}
        {activeTab === 'practice' && locationId && (
          <CustomButton
            variant="outline"
            icon={<EditOutlinedIcon sx={{ fontSize: 16 }} />}
            onClick={() => navigate(`/settings/practice/locations/${locationId}`)}
          >
            Edit Details
          </CustomButton>
        )}

        {/* notification tab — its Default/Save pair, commented out with it.
        {activeTab === 'notification' && (
          <Box sx={{ display: 'flex', gap: 1 }}>
            <CustomButton
              variant="outline"
              onClick={() => {
                setNotifications(mockProviderNotifications);
                showSuccess('Notification settings restored to the defaults.');
              }}
            >
              Default
            </CustomButton>
            <CustomButton onClick={() => showSuccess('Notification settings saved.')}>
              Save
            </CustomButton>
          </Box>
        )}
        */}

        {/* The flags are the practice's: any provider or staff account adds. */}
        {activeTab === 'patient-flag' && (
          <PermissionGate permission="settings.manage_patient_flags">
            <CustomButton
              icon={<AddIcon sx={{ fontSize: 18 }} />}
              onClick={() => setIsFlagCreateOpen(true)}
            >
              Add New Patient Flag
            </CustomButton>
          </PermissionGate>
        )}
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, mt: 1.5 }}>
        {activeTab === 'profile' ? (
          isProvider ? (
            <ProviderProfileTab provider={provider} />
          ) : (
            <Typography sx={{ p: 3, fontSize: 14, color: palette.text.secondary }}>
              Your account is a staff account, so it carries no provider profile. Your
              details are managed under Practice &rsaquo; Users.
            </Typography>
          )
        ) : activeTab === 'practice' ? (
          <ProviderPracticeTab
            locationIds={assignedLocations}
            selectedId={locationId}
            onSelect={setPickedLocationId}
          />
        ) : /* notification tab — this arm of the chain, commented out with it.
          activeTab === 'notification' ? (
          <ProviderNotificationTab
            groups={notifications}
            onToggle={(groupId, rowId, channel) =>
              setNotifications((current) =>
                current.map((group) =>
                  group.id === groupId
                    ? {
                        ...group,
                        rows: group.rows.map((row) =>
                          row.id === rowId ? { ...row, [channel]: !row[channel] } : row,
                        ),
                      }
                    : group,
                ),
              )
            }
          />
        ) : */ (
          <ProviderPatientFlagTab
            isCreateOpen={isFlagCreateOpen}
            onCloseCreate={() => setIsFlagCreateOpen(false)}
          />
        )}
      </Box>

      {/* The same drawer the Users tab creates providers with — this is one
          record, so it opens in edit mode against it. Never mounted for a staff
          account: it edits `providers/<uuid>/`, and there is no profile there. */}
      <AddProviderDrawer
        open={isEditOpen && isProvider}
        onClose={() => setIsEditOpen(false)}
        editing={provider}
        onSave={async (values) => {
          try {
            /* `PATCH providers/<profile uuid>/` — the same endpoint the Users
             * tab edits with. `profileId` is published on the row rather than
             * guessed: an account carries two ids and the wrong one edits
             * nothing. */
            const response = await updateProvider.mutateAsync({
              uuid: provider.profileId,
              data: toApiProvider(values),
            });
            showSuccess(response.data.message);
          } catch (error) {
            /* Rethrown so the drawer stays open with the reason on it —
             * `AddProviderDrawer` catches this and shows the server's own
             * sentence, which is the only thing that knows an NPI is taken. */
            showError(getApiErrorMessage(error, 'Could not save your profile.'));
            throw error;
          }
        }}
      />

      {snackbar}
    </Box>
  );
}
