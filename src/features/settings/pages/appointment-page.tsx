import { useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CustomSearchFilter,
  EdgeScroller,
  PillTabs,
} from '../../../components/common';
import { palette } from '../../../theme/palette';
import AppointmentAvailabilityTable from '../components/appointment-components/appointment-availability-table';
import AppointmentFiltersPopover from '../components/appointment-components/appointment-filters-popover';
import AppointmentStatusTab from '../components/appointment-components/appointment-status-tab';
import AppointmentTypesTab from '../components/appointment-components/appointment-types-tab';
import CancellationPolicyTab from '../components/appointment-components/cancellation-policy-tab';
import {
  APPOINTMENT_TAB_ID_DEFAULT,
  APPOINTMENT_TAB_IDS,
  APPOINTMENT_TABS,
} from '../constants/appointment-constants/appointment-constants';
import {
  EMPTY_PROVIDER_FILTER,
  type ProviderFilter,
} from '../hooks/appointment-hooks/appointment-use-availability-table';
import type { AppointmentTabId, ProviderAvailability } from '../types';

const isAppointmentTabId = (value: string | undefined): value is AppointmentTabId =>
  value !== undefined && (APPOINTMENT_TAB_IDS as readonly string[]).includes(value);

/** What the shared search box matches on, per searchable tab. */
const SEARCH_PLACEHOLDER: Partial<Record<AppointmentTabId, string>> = {
  availability: 'Search by provider name',
  types: 'Search by appointment type',
  status: 'Search by status name',
};

/**
 * Appointment settings: a tab per screen, with the selected one rendered below
 * the strip.
 *
 * The tab lives in the URL (`/settings/appointment/<tab>`) rather than in
 * component state, so the Appointment settings card's rows link straight to
 * their screen and a tab is shareable and survives a reload.
 *
 * This is a shell: each tab's screen lives in its own component, leaving the
 * page to own what is shared — the tab strip, the one search box, and the
 * toolbar actions whichever tab is open contributes.
 */
export default function AppointmentPage() {
  const navigate = useNavigate();
  const { tab } = useParams<{ tab: string }>();

  const activeTab: AppointmentTabId = isAppointmentTabId(tab) ? tab : APPOINTMENT_TAB_ID_DEFAULT;

  /*
   * One search box in the toolbar serves whichever tab offers one, so the text
   * lives here. Switching tabs clears it — carrying a query across screens would
   * silently hide rows on arrival.
   */
  const [query, setQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState<ProviderFilter>(EMPTY_PROVIDER_FILTER);

  const handleTabChange = (next: AppointmentTabId) => {
    setQuery('');
    setProviderFilter(EMPTY_PROVIDER_FILTER);
    navigate(`/settings/appointment/${next}`);
  };

  const handleSelectProvider = (provider: ProviderAvailability) => {
    navigate(`/settings/appointment/availability/${provider.id}`);
  };

  /** The list tabs are searchable; Availability alone has a filter. */
  const isSearchable =
    activeTab === 'availability' || activeTab === 'status' || activeTab === 'types';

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
      {/*
        Toolbar: back, title and tabs on the left; the tab's own controls on the
        right. Wraps as one unit below `md` so the controls stack under the tabs
        rather than squeezing them.
      */}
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
        <Box
          sx={{
            display: 'flex',
            // Below md the tabs take a row of their own under the title, rather
            // than squeezing into whatever the title leaves (~160px on a phone).
            flexWrap: { xs: 'wrap', md: 'nowrap' },
            alignItems: 'center',
            gap: 1,
            flex: { xs: '1 1 100%', md: '1 1 420px' },
            minWidth: 0,
          }}
        >
          <IconButton
            aria-label="Back to settings"
            onClick={() => navigate('/settings')}
            sx={{ color: palette.text.primary, p: 0.75, flexShrink: 0 }}
          >
            <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
          </IconButton>

          {/* A section heading inside the app shell, not a page banner — sized
              to sit under the navbar rather than compete with it. */}
          <Typography
            component="h1"
            sx={{
              fontSize: { xs: 16, sm: 18 },
              fontWeight: 600,
              color: palette.text.primary,
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            Appointment Settings
          </Typography>

          {/* Four tabs fit on a desktop toolbar but not beside a title on a
              tablet — the edge chevrons make the hidden ones reachable. */}
          <EdgeScroller
            sx={{ flex: { xs: '1 1 100%', md: '1 1 auto' }, minWidth: 0, ml: { md: 0.5 } }}
            contentSx={{ display: 'flex' }}
            fadeColor={palette.neutral['05']}
            aria-label="Appointment settings"
          >
            <PillTabs
              value={activeTab}
              options={APPOINTMENT_TABS.map((item) => ({ value: item.id, label: item.label }))}
              onChange={handleTabChange}
              ariaLabel="Appointment settings"
              variant="segmented"
            />
          </EdgeScroller>
        </Box>

        {isSearchable && (
          // Wraps so the search box and its filter button drop onto their own
          // rows on a phone rather than overflowing the toolbar.
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              // On a phone the filter wraps under the full-width search; keep it right.
              justifyContent: 'flex-end',
              gap: 1.5,
              minWidth: 0,
              // Own full row below md, so the search's 100% width spans the page.
              flex: { xs: '1 1 100%', md: '0 1 auto' },
            }}
          >
            {/* Keyed by tab so the input clears with the query it produced —
                `CustomSearchFilter` holds its own text, so resetting our state
                alone would leave a stale word sitting in the box. */}
            {isSearchable && (
              <CustomSearchFilter
                key={activeTab}
                textData={{ placeholder: SEARCH_PLACEHOLDER[activeTab] ?? 'Search', btnTitle: 'Search' }}
                onSearch={setQuery}
                hasStartSearchIcon
                // Its own row on a phone; the fixed 280 from sm up.
                width={{ xs: '100%', sm: '280px' }}
              />
            )}

            {activeTab === 'availability' && (
              <AppointmentFiltersPopover
                value={providerFilter}
                onChange={setProviderFilter}
              />
            )}

          </Box>
        )}
      </Box>

      {/* Content */}
      <Box sx={{ flex: 1, minHeight: 0, mt: 1.5 }}>
        {activeTab === 'availability' ? (
          <AppointmentAvailabilityTable
            query={query}
            providerFilter={providerFilter}
            onSelect={handleSelectProvider}
          />
        ) : activeTab === 'types' ? (
          <AppointmentTypesTab search={query} />
        ) : activeTab === 'status' ? (
          <AppointmentStatusTab query={query} />
        ) : (
          <CancellationPolicyTab />
        )}
      </Box>
    </Box>
  );
}
