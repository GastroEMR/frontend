import { Box, IconButton, Skeleton, Typography } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import { useNavigate, useParams } from 'react-router-dom';
import { EdgeScroller, PillTabs, SectionPlaceholder } from '../../../components/common';
import { palette } from '../../../theme/palette';
import AvailabilityBlockDaysTab from '../components/appointment-components/availability-block-days-tab';
import AvailabilityDaySlotsTab from '../components/appointment-components/availability-day-slots-tab';
import {
  AVAILABILITY_PREFERENCE_TAB_DEFAULT,
  AVAILABILITY_PREFERENCE_TAB_IDS,
  AVAILABILITY_PREFERENCE_TABS,
  type AvailabilityPreferenceTabId,
} from '../constants/appointment-constants/availability-constants';
import { useSettingsAvailabilityProvidersSlotsRetrieve } from '../../../sdk/settings-availability';

const isPreferenceTabId = (value: string | undefined): value is AvailabilityPreferenceTabId =>
  value !== undefined && (AVAILABILITY_PREFERENCE_TAB_IDS as readonly string[]).includes(value);

/**
 * One provider's availability preferences: when they work, and when they don't.
 *
 * Both the provider and the tab live in the URL
 * (`/settings/appointment/availability/<providerId>/<tab>`), so a link to a
 * specific provider's block days is shareable and survives a reload.
 *
 * The two tabs are two different jobs on the same subject — Day Slots is the
 * recurring pattern, Block Days is the exceptions to it — which is why they are
 * tabs rather than one long screen.
 */
export default function AppointmentAvailabilityPage() {
  const navigate = useNavigate();
  const { providerId, tab } = useParams<{ providerId: string; tab: string }>();

  const activeTab: AvailabilityPreferenceTabId = isPreferenceTabId(tab)
    ? tab
    : AVAILABILITY_PREFERENCE_TAB_DEFAULT;

  // The same query the Day Slots tab runs, so the name costs no extra request.
  const slotsQuery = useSettingsAvailabilityProvidersSlotsRetrieve(providerId ?? '', {
    query: { enabled: Boolean(providerId), retry: false },
  });

  const handleTabChange = (next: AvailabilityPreferenceTabId) => {
    navigate(`/settings/appointment/availability/${providerId}/${next}`);
  };

  /*
   * A hand-typed or stale provider id is a real way to arrive here (the
   * endpoint 404s). Saying so is better than rendering "undefined Availability
   * Preferences" over someone else's rota.
   */
  if (!providerId || slotsQuery.isError) {
    return (
      <Box sx={{ px: { xs: 1, sm: 2 }, py: { xs: 1, sm: 2 }, height: '100%' }}>
        <SectionPlaceholder
          title="Provider not found"
          description="This provider is not in the availability list. Go back and pick one from there."
        />
      </Box>
    );
  }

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
          gap: 1,
          flexShrink: 0,
        }}
      >
        <IconButton
          aria-label="Back to the availability list"
          onClick={() => navigate('/settings/appointment/availability')}
          sx={{ color: palette.text.primary, p: 0.75, flexShrink: 0 }}
        >
          <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
        </IconButton>

        <Typography
          component="h1"
          sx={{
            fontSize: { xs: 15, sm: 18 },
            fontWeight: 600,
            color: palette.text.primary,
            // Wraps on a phone rather than being truncated: the provider's name
            // is the one thing on this screen that says whose rota it is.
            whiteSpace: { xs: 'normal', md: 'nowrap' },
            flexShrink: 1,
            minWidth: 0,
          }}
        >
          {slotsQuery.data ? `${slotsQuery.data.data.provider_name} Availability Preferences` : <Skeleton width={200} />}
        </Typography>

        <EdgeScroller
          sx={{
            // Its own line below `sm`, so the tabs are never squeezed against a
            // long name.
            flex: { xs: '1 1 100%', md: '1 1 auto' },
            minWidth: 0,
            ml: { md: 0.5 },
          }}
          contentSx={{ display: 'flex' }}
          fadeColor={palette.neutral['05']}
          aria-label="Availability preferences"
        >
          <PillTabs
            value={activeTab}
            options={AVAILABILITY_PREFERENCE_TABS.map((item) => ({
              value: item.id,
              label: item.label,
            }))}
            onChange={handleTabChange}
            ariaLabel="Availability preferences"
            variant="segmented"
          />
        </EdgeScroller>
      </Box>

      {/*
        Keyed by provider so moving between two providers remounts the tab with
        that provider's own state. Without it the hooks would keep the previous
        provider's edits, which is the worst possible failure on this screen.
      */}
      <Box sx={{ flex: 1, minHeight: 0, mt: 1.5 }}>
        {activeTab === 'day-slots' ? (
          <AvailabilityDaySlotsTab key={providerId} providerId={providerId} />
        ) : (
          <AvailabilityBlockDaysTab key={providerId} providerId={providerId} />
        )}
      </Box>
    </Box>
  );
}
