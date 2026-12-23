import { Box, Typography } from '@mui/material';
import { CustomButton, CustomCheckbox, CustomRadio } from '../../../../components/common';
import { useDraftFilters } from '../../../../hooks/use-draft-filters';
import { palette } from '../../../../theme/palette';
import { useSettingsPracticeRolesList } from '../../../../sdk/settings-practice-roles';
import {
  ALL_ROLES_PAGE_SIZE,
  ROLE_TYPE_LABELS,
} from '../../constants/practice-constants/role-constants';
import { USER_STATUS_META, USER_TYPE_META } from '../../constants/practice-constants/user-constants';
import {
  activeFilterCount,
  EMPTY_USER_FILTERS,
  toggleFilterValue,
  type UserFilterGroup,
  type UserFilters,
} from '../../hooks/practice-hooks/practice-use-users';
import type { PracticeUserStatus, PracticeUserType, RoleType } from '../../types';

export interface UserFiltersPanelProps {
  filters: UserFilters;
  onChange: (next: UserFilters) => void;
  onDone: () => void;
}

const headingSx = {
  mb: 0.75,
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: palette.text.secondary,
} as const;

const LAST_LOGIN_OPTIONS = [
  { value: 'logged_in', label: 'Logged in' },
  { value: 'never', label: 'Never logged in' },
] as const;

/** One group of checkboxes under a small heading. */
function FilterGroup({
  title,
  options,
  selected,
  onToggle,
}: {
  title: string;
  options: { value: string; label: string }[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <Box sx={{ py: 1.5, borderBottom: `1px solid ${palette.divider}` }}>
      <Typography sx={headingSx}>{title}</Typography>

      {options.map((option) => (
        <Box key={option.value} sx={{ py: 0.375 }}>
          <CustomCheckbox
            checked={selected.includes(option.value)}
            onChange={() => onToggle(option.value)}
            label={option.label}
          />
        </Box>
      ))}
    </Box>
  );
}

/**
 * Type, role and status, as checkbox groups, then Last Login as a radio pair.
 *
 * Checkboxes rather than dropdowns because narrowing a staff list is nearly
 * always "these two roles" rather than "this one" — and because with the role
 * list at tens of entries, seeing them is more useful than opening a select
 * to discover what exists.
 *
 * The roles are the practice's own access roles (the Roles tab), fetched
 * whole and sub-grouped by type — clinical, staff — so the list can be
 * skimmed by discipline rather than read end to end.
 */
export default function UserFiltersPanel(props: UserFiltersPanelProps) {
  const { filters, onChange, onDone } = useDraftFilters(props);
  const toggle = (group: UserFilterGroup, value: string) =>
    onChange(toggleFilterValue(filters, group, value));

  const rolesQuery = useSettingsPracticeRolesList({ page_size: ALL_ROLES_PAGE_SIZE });
  const roles = rolesQuery.data?.data.results ?? [];

  const filterCount = activeFilterCount(filters);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', maxHeight: 'min(460px, calc(100vh - 120px))' }}>
      {/* The groups scroll; the footer does not — with thirty-odd roles, Clear
          and Done would otherwise be a long way from where you finished. */}
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          px: 2,
          // The last group's rule would double up against the footer's border.
          '& > *:last-of-type': { borderBottom: 'none' },
        }}
      >
        <FilterGroup
          title="Type"
          options={(Object.keys(USER_TYPE_META) as PracticeUserType[]).map((type) => ({
            value: type,
            label: USER_TYPE_META[type].label,
          }))}
          selected={filters.types}
          onToggle={(value) => toggle('types', value)}
        />

        {(Object.keys(ROLE_TYPE_LABELS) as RoleType[]).map((type) => (
          <FilterGroup
            key={type}
            title={`Role — ${ROLE_TYPE_LABELS[type].toLowerCase()}`}
            options={roles
              .filter((role) => role.type === type)
              .map((role) => ({ value: role.uuid, label: role.name }))}
            selected={filters.roles}
            onToggle={(value) => toggle('roles', value)}
          />
        ))}

        <FilterGroup
          title="Status"
          options={(Object.keys(USER_STATUS_META) as PracticeUserStatus[]).map((status) => ({
            value: status,
            label: USER_STATUS_META[status].label,
          }))}
          selected={filters.statuses}
          onToggle={(value) => toggle('statuses', value)}
        />

        <Box sx={{ py: 1.5, borderBottom: `1px solid ${palette.divider}` }}>
          <Typography sx={headingSx}>Last Login</Typography>
          {LAST_LOGIN_OPTIONS.map((option) => (
            <Box key={option.value} sx={{ py: 0.375 }}>
              <CustomRadio
                name="user-last-login"
                value={option.value}
                label={option.label}
                checked={filters.lastLogin === option.value}
                onChange={() => onChange({ ...filters, lastLogin: option.value })}
              />
            </Box>
          ))}
        </Box>
      </Box>

      <Box
        sx={{
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          px: 2,
          py: 1.25,
          borderTop: `1px solid ${palette.divider}`,
          backgroundColor: palette.background.default,
        }}
      >
        <CustomButton
          variant="text"
          size="sm"
          disabled={filterCount === 0}
          onClick={() => onChange(EMPTY_USER_FILTERS)}
        >
          Clear
        </CustomButton>
        <CustomButton size="sm" onClick={onDone}>
          Done
        </CustomButton>
      </Box>
    </Box>
  );
}
