import { Box } from '@mui/material';
import {
  CustomButton,
  CustomCheckbox,
  CustomMultiSelect,
  FilterGroup,
  listFilterPanelBodySx,
  listFilterPanelFooterSx,
} from '../../../components/common';
import { useDraftFilters } from '../../../hooks/use-draft-filters';
import type { TaskSummary } from '../../../sdk/schemas';
import {
  activeTaskFilterCount,
  EMPTY_TASK_FILTERS,
  TASK_PRIORITY_META,
  TASK_STATUS_META,
  TASK_TYPE_LABELS,
} from '../constants/tasks-constants';
import { useRecipientOptions } from '../hooks/tasks-use-pickers';
import type { TaskFilters, TaskTab } from '../types';

export interface TaskFiltersPanelProps {
  tab: Exclude<TaskTab, 'recalls'>;
  filters: TaskFilters;
  /** `own` = a provider: no Assigned to / Ownership groups (W12). */
  summary?: TaskSummary;
  onChange: (next: TaskFilters) => void;
  onDone: () => void;
}

const OWNERSHIP = [
  { value: 'unowned', label: 'Unowned' },
  { value: 'mine', label: 'Owned by me' },
  { value: 'other', label: 'Owned by another user' },
] as const;

const keys = <T extends string>(meta: Record<T, unknown>) => Object.keys(meta) as T[];

/** W8: every filter as a multi-select or a checkbox; the draft applies on Done. */
export default function TaskFiltersPanel({ tab, summary, ...props }: TaskFiltersPanelProps) {
  const { filters, onChange, onDone } = useDraftFilters(props);
  const all = tab === 'all';
  const practiceWide = summary?.scope !== 'own';
  const recipients = useRecipientOptions(all && practiceWide);
  const byType = summary?.by_type ?? {};

  const multi = <T extends string>(
    title: string,
    key: keyof TaskFilters,
    options: { key: T; value: string }[],
  ) => (
    <FilterGroup title={title}>
      <CustomMultiSelect
        placeholder="Select"
        options={options}
        value={filters[key] as string[]}
        onChange={(next) => onChange({ ...filters, [key]: next })}
        enableSearch={options.length > 8}
      />
    </FilterGroup>
  );

  const check = (label: string, key: 'showFuture' | 'sentByMe') => (
    <Box sx={{ py: 0.375 }}>
      <CustomCheckbox checked={filters[key]} onChange={(checked) => onChange({ ...filters, [key]: checked })} label={label} />
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', maxHeight: 520 }}>
      <Box sx={listFilterPanelBodySx}>
        {all && practiceWide && (
          <FilterGroup title="Assigned to">
            <CustomMultiSelect
              placeholder="Select"
              enableSearch
              options={recipients.options}
              value={[...filters.assignedTo.map((id) => `user:${id}`), ...filters.assignedRoles.map((id) => `role:${id}`)]}
              onChange={(next) =>
                onChange({
                  ...filters,
                  assignedTo: next.filter((k) => k.startsWith('user:')).map((k) => k.slice(5)),
                  assignedRoles: next.filter((k) => k.startsWith('role:')).map((k) => k.slice(5)),
                })
              }
            />
          </FilterGroup>
        )}
        {multi('Priority', 'priorities', keys(TASK_PRIORITY_META).map((k) => ({ key: k, value: TASK_PRIORITY_META[k].label })))}
        {multi('Type', 'types', keys(TASK_TYPE_LABELS).map((k) => ({
          key: k, value: byType[k] ? `${TASK_TYPE_LABELS[k]} (${byType[k]})` : TASK_TYPE_LABELS[k],
        })))}
        {multi('Status', 'statuses', keys(TASK_STATUS_META).map((k) => ({ key: k, value: TASK_STATUS_META[k].label })))}
        {all && practiceWide && multi('Ownership', 'ownership', OWNERSHIP.map((o) => ({ key: o.value, value: o.label })))}
        {/* All Tasks already lists every status; the checkboxes only widen My Tasks. */}
        {tab === 'mine' && (
          <FilterGroup title="Show">
            {check('Show future-dated', 'showFuture')}
            {check('Tasks I sent', 'sentByMe')}
          </FilterGroup>
        )}
      </Box>
      <Box sx={listFilterPanelFooterSx}>
        <CustomButton variant="text" size="sm" disabled={activeTaskFilterCount(filters) === 0} onClick={() => onChange(EMPTY_TASK_FILTERS)}>
          Clear
        </CustomButton>
        <CustomButton size="sm" onClick={onDone}>Apply</CustomButton>
      </Box>
    </Box>
  );
}
