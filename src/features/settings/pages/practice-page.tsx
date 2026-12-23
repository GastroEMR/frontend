import { useState } from 'react';
import { Badge, Box, IconButton, Popover } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import FilterListIcon from '@mui/icons-material/FilterList';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CustomButton,
  CustomSearchFilter,
  CustomSelect,
  EdgeScroller,
  PillTabs,
  SectionPlaceholder,
} from '../../../components/common';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { useExportRoles } from '../hooks/practice-hooks/practice-use-export-roles';
import { palette } from '../../../theme/palette';
import PracticeLocationsTab from '../components/practice-components/practice-locations-tab';
import type { LocationStatusFilter } from '../hooks/practice-hooks/practice-use-locations';

/** Status dropdown on the Locations tab; values are the API's `?status=`. */
const LOCATION_STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];
import PracticePrintTab from '../components/practice-components/practice-print-tab';
import PracticeProfileTab from '../components/practice-components/practice-profile-tab';
import PracticeRolesTab from '../components/practice-components/practice-roles-tab';
import PracticeUsersTab from '../components/practice-components/practice-users-tab';
import UserFiltersPanel from '../components/practice-components/user-filters-panel';
import {
  PRACTICE_TAB_ID_DEFAULT,
  PRACTICE_TAB_IDS,
  PRACTICE_TABS,
} from '../constants/practice-constants/practice-constants';
import {
  activeFilterCount,
  EMPTY_USER_FILTERS,
  type UserFilters,
} from '../hooks/practice-hooks/practice-use-users';
import type { PracticeTabId } from '../types';
import PermissionGate from '../../auth/components/permission-gate';
import { usePermissionCheck } from '../../auth/hooks/use-permissions';
import { requiredFor } from '../../navbar/nav-items';

const isPracticeTabId = (value: string | undefined): value is PracticeTabId =>
  value !== undefined && (PRACTICE_TAB_IDS as readonly string[]).includes(value);

/**
 * Practice settings: a tab per screen, with the selected one rendered below.
 *
 * The tab lives in the URL (`/settings/practice/<tab>`) rather than in component
 * state, so the Practice settings card's rows link straight to their screen and
 * a tab is shareable and survives a reload.
 *
 * This is a shell: each tab's screen lives in its own component, leaving the
 * page to own what is shared — the tab strip, the one search box, the filter
 * panel, and the create buttons whichever tab is open contributes.
 *
 * Every tab is built: Profile, Locations, Users, Roles & Responsibility and
 * Print Configuration.
 */
export default function PracticePage() {
  const navigate = useNavigate();
  const { tab } = useParams<{ tab: string }>();

  // Only the tabs the role may open (KAN-2456) — each has its own code in `ROUTE_PERMISSIONS`. A bare
  // `/settings/practice` opens the first of them, not a Profile the role may not read.
  const can = usePermissionCheck();
  const { showError, snackbar } = useSnackbar();
  const { exportRoles, isExporting } = useExportRoles(showError);
  const tabs = PRACTICE_TABS.filter((item) => can(requiredFor(`/settings/practice/${item.id}`)));
  const activeTab: PracticeTabId = isPracticeTabId(tab) ? tab : (tabs[0]?.id ?? PRACTICE_TAB_ID_DEFAULT);

  /* Owned here rather than inside the tab: the Edit Details button lives in this
   * toolbar, so this is where "the edit drawer is open" belongs. */
  const [isEditOpen, setIsEditOpen] = useState(false);

  /* Which create form the toolbar has asked for. Owned here because the two
   * buttons live in this toolbar; the Users tab renders the drawers. */
  const [creating, setCreating] = useState<'provider' | 'user' | null>(null);

  /* Creating the role itself is not built — only its permissions are. Saying so
   * beats a button that opens nothing. */
  const [isAddRoleOpen, setIsAddRoleOpen] = useState(false);

  /* The Print Configuration tab's create drawer, opened from this toolbar. */
  const [isAddPrintOpen, setIsAddPrintOpen] = useState(false);

  /*
   * The search box and the filter panel sit in this toolbar, so their state
   * lives here rather than in the tab below — one toolbar for the page,
   * whichever list is open, exactly as the appointment page works.
   */
  const [search, setSearch] = useState('');
  // Typing filters a long list; each keystroke should not re-sort it.
  const query = useDebouncedValue(search.trim(), 250);
  const [userFilters, setUserFilters] = useState<UserFilters>(EMPTY_USER_FILTERS);
  const [locationStatus, setLocationStatus] = useState<LocationStatusFilter>('all');
  /*
   * The anchor is held in state rather than a ref: `Popover` reads it while this
   * component renders, and a ref read during render is both a stale-value hazard
   * and against the repo's lint.
   */
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);

  /** Only the two list tabs have anything to search. */
  const isSearchable =
    activeTab === 'locations' ||
    activeTab === 'users' ||
    activeTab === 'roles' ||
    activeTab === 'print-configuration';
  const filterCount = activeFilterCount(userFilters);

  const handleTabChange = (next: PracticeTabId) => {
    setIsEditOpen(false);
    setCreating(null);
    // Carrying a query or a filter across lists would silently hide rows on
    // arrival, which reads as missing data rather than as a filter.
    setSearch('');
    setIsAddRoleOpen(false);
    setIsAddPrintOpen(false);
    setUserFilters(EMPTY_USER_FILTERS);
    setLocationStatus('all');
    navigate(`/settings/practice/${next}`);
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
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            // Its own row below md, so the tab strip gets the full width to
            // scroll in rather than sharing it with four buttons.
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

          {/* Five tabs, two of them long — the edge chevrons make the ones that
              overflow reachable rather than letting them squeeze. */}
          <EdgeScroller
            sx={{ flex: '1 1 auto', minWidth: 0 }}
            contentSx={{ display: 'flex' }}
            fadeColor={palette.neutral['05']}
            aria-label="Practice settings"
          >
            <PillTabs
              value={activeTab}
              options={tabs.map((item) => ({ value: item.id, label: item.label }))}
              onChange={handleTabChange}
              ariaLabel="Practice settings"
              variant="segmented"
            />
          </EdgeScroller>
        </Box>

        {/*
          The tab's own controls: search, filters, then whatever it creates.

          This row used to be `flexShrink: 0` with no `minWidth`, which is what
          pushed the page sideways below ~730px: a 300px search plus three
          buttons is about 700px of content that had been told never to shrink,
          so `flexWrap` on the parent had nothing to work with and the buttons
          left the screen. It shrinks and wraps now, and takes a row of its own
          on small screens.
        */}
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 1.5,
            flex: { xs: '1 1 100%', md: '0 1 auto' },
            minWidth: 0,
          }}
        >
          {/* Keyed by tab so the input clears with the query it produced —
              `CustomSearchFilter` holds its own text, so resetting our state
              alone would leave a stale word sitting in the box. */}
          {isSearchable && (
            <CustomSearchFilter
              key={activeTab}
              textData={{
                placeholder:
                  activeTab === 'users'
                    ? 'Search by name, email, phone...'
                    : activeTab === 'roles'
                      ? 'Search By Role Name and Description'
                      : activeTab === 'print-configuration'
                        ? 'Search by configuration name or description...'
                        : 'Search by name, city or address...',
                btnTitle: 'Search',
              }}
              onSearch={setSearch}
              hasStartSearchIcon
              // Full width on its own row on a phone; a fixed 320 from sm up,
              // just wide enough for the roles placeholder.
              width={{ xs: '100%', sm: '320px' }}
            />
          )}

          {activeTab === 'profile' && (
            <PermissionGate permission="settings.edit_practice_profile">
              <CustomButton
                icon={<EditOutlinedIcon sx={{ fontSize: 16 }} />}
                onClick={() => setIsEditOpen(true)}
              >
                Edit Details
              </CustomButton>
            </PermissionGate>
          )}

          {/* Twenty-seven characters is what makes this toolbar wrap next to the
              search box. The short label says the same thing on the screen that
              cannot afford the long one. */}
          {activeTab === 'print-configuration' && (
            <PermissionGate permission="settings.manage_print_configurations">
              <CustomButton
                icon={<AddIcon sx={{ fontSize: 16 }} />}
                onClick={() => setIsAddPrintOpen(true)}
                aria-label="Add New Print Configuration"
              >
                <Box component="span" sx={{ display: { xs: 'none', md: 'inline' } }}>
                  Add New Print Configuration
                </Box>
                <Box component="span" sx={{ display: { xs: 'inline', md: 'none' } }}>
                  Add Configuration
                </Box>
              </CustomButton>
            </PermissionGate>
          )}

          {activeTab === 'roles' && (
            <PermissionGate permission="users.export_roles">
              <CustomButton
                variant="outline"
                icon={<FileDownloadOutlinedIcon sx={{ fontSize: 16 }} />}
                onClick={() => void exportRoles(query)}
                loading={isExporting}
              >
                Export
              </CustomButton>
            </PermissionGate>
          )}

          {activeTab === 'roles' && (
            <PermissionGate permission="users.add_role">
              <CustomButton
                icon={<AddIcon sx={{ fontSize: 16 }} />}
                onClick={() => setIsAddRoleOpen(true)}
              >
                Add Role
              </CustomButton>
            </PermissionGate>
          )}

          {/* Locations filter by lifecycle server-side, like the master tabs. */}
          {activeTab === 'locations' && (
            <Box sx={{ flex: { xs: '1 1 96px', sm: '0 0 150px' }, minWidth: 0 }}>
              <CustomSelect
                name="location-status-filter"
                enableDeselect={false}
                placeholder="Select"
                value={locationStatus}
                items={LOCATION_STATUS_FILTER_OPTIONS}
                onChange={(event) => setLocationStatus(event.target.value as LocationStatusFilter)}
                bgWhite
              />
            </Box>
          )}

          {activeTab === 'locations' && (
            <PermissionGate permission="settings.add_location">
              <CustomButton
                icon={<AddIcon sx={{ fontSize: 16 }} />}
                onClick={() => navigate('/settings/practice/locations/new')}
              >
                Add New Location
              </CustomButton>
            </PermissionGate>
          )}

          {/* Two entry points, because they collect different things: a provider
              carries an NPI, a taxonomy and a licence that staff do not. */}
          {activeTab === 'users' && (
            // On a phone the three buttons share their row edge to edge rather
            // than huddling on one side of it; from sm up they keep their size.
            <Box
              sx={{
                display: 'flex',
                gap: 1.5,
                flex: { xs: '1 1 100%', sm: '0 0 auto' },
                '& > *': { flex: { xs: '1 1 auto', sm: '0 0 auto' } },
                // Every wrapper between the flex item and its button (the Badge's,
                // CustomButton's own div, PermissionGate's denied spans) has to widen too.
                '& > * *:has(button), & button': { width: { xs: '100%', sm: 'auto' } },
              }}
            >
              {/* The button carries a count while filters are applied — a panel
                  that closes without a trace is how a short list gets reported
                  as missing data. */}
              <Badge
                badgeContent={filterCount}
                color="primary"
                invisible={filterCount === 0}
                sx={{ '& .MuiBadge-badge': { fontSize: 10, height: 16, minWidth: 16 } }}
              >
                <CustomButton
                  variant="outline"
                  icon={<FilterListIcon sx={{ fontSize: 16 }} />}
                  onClick={(event) => setFilterAnchor(event.currentTarget)}
                  aria-label={filterCount ? `Filters, ${filterCount} applied` : 'Filters'}
                >
                  Filters
                </CustomButton>
              </Badge>
              <PermissionGate permission="users.add_provider">
                <CustomButton
                  variant="outline"
                  icon={<AddIcon sx={{ fontSize: 16 }} />}
                  onClick={() => setCreating('provider')}
                >
                  Add Provider
                </CustomButton>
              </PermissionGate>
              <PermissionGate permission="users.add_user">
                <CustomButton
                  icon={<AddIcon sx={{ fontSize: 16 }} />}
                  onClick={() => setCreating('user')}
                >
                  Add User
                </CustomButton>
              </PermissionGate>
            </Box>
          )}
        </Box>
      </Box>

      {/* `minWidth: 0` — a flex child otherwise refuses to shrink below its
          content, which for the 1400px users table means the page scrolls
          sideways instead of the table scrolling inside its own frame. */}
      <Box sx={{ flex: 1, minHeight: 0, minWidth: 0, mt: 1.5 }}>
        {activeTab === 'profile' ? (
          <PracticeProfileTab isEditOpen={isEditOpen} onCloseEdit={() => setIsEditOpen(false)} />
        ) : activeTab === 'locations' ? (
          <PracticeLocationsTab query={query} statusFilter={locationStatus} />
        ) : activeTab === 'roles' ? (
          <PracticeRolesTab
            query={query}
            isCreateOpen={isAddRoleOpen}
            onCloseCreate={() => setIsAddRoleOpen(false)}
          />
        ) : activeTab === 'print-configuration' ? (
          <PracticePrintTab
            query={query}
            isCreateOpen={isAddPrintOpen}
            onCloseCreate={() => setIsAddPrintOpen(false)}
          />
        ) : activeTab === 'users' ? (
          <PracticeUsersTab
            query={query}
            filters={userFilters}
            creating={creating}
            onCloseCreate={() => setCreating(null)}
          />
        ) : (
          <SectionPlaceholder
            title={PRACTICE_TABS.find((item) => item.id === activeTab)?.label ?? 'Practice'}
            description="This settings screen is coming soon."
          />
        )}
      </Box>

      {/*
        The three chip columns, which are what a staff list is narrowed by. The
        free-text columns are covered by the search box beside it.
      */}
      <Popover
        open={filterAnchor !== null}
        anchorEl={filterAnchor}
        onClose={() => setFilterAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: {
              mt: 1,
              width: 300,
              // Never wider than the phone it opens on.
              maxWidth: 'calc(100vw - 32px)',
              borderRadius: '10px',
              border: `1px solid ${palette.neutral['10']}`,
              boxShadow: '0px 8px 24px rgba(0, 0, 0, 0.12)',
            },
          },
        }}
      >
        <UserFiltersPanel
          filters={userFilters}
          onChange={setUserFilters}
          onDone={() => setFilterAnchor(null)}
        />
      </Popover>
      {snackbar}
    </Box>
  );
}
