import { Box } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import {
  CustomButton,
  CustomCheckbox,
  CustomRadio,
  DatePickerField,
  FilterGroup,
  listFilterPanelBodySx,
  listFilterPanelFooterSx,
} from '../../../components/common';
import { useDraftFilters } from '../../../hooks/use-draft-filters';
import { LEAD_SOURCES, LEAD_STATUS_META } from '../data/leads-mock-data';
import { EMPTY_LEAD_FILTERS, activeFilterCount } from '../hooks/use-leads-table';
import type { LeadDateRange, LeadFilters, LeadStatus, LeadTab } from '../types';

export interface LeadFiltersPanelProps {
  tab: LeadTab;
  filters: LeadFilters;
  onChange: (next: LeadFilters) => void;
  onDone: () => void;
}

const DATE_OPTIONS: { value: Exclude<LeadDateRange, ''>; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: 'custom', label: 'Custom range' },
];

const toggled = <T,>(list: T[], value: T): T[] =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

/**
 * Status, Source and Date submitted — three questions with a handful of
 * answers each, shown as the answers rather than as dropdowns hiding them.
 * The custom range only appears once "Custom range" is the date's answer.
 * Status is inbox-only: the Rejected tab already IS a status.
 */
export default function LeadFiltersPanel({ tab, ...props }: LeadFiltersPanelProps) {
  const { filters, onChange, onDone } = useDraftFilters(props);
  const statusOptions = (Object.keys(LEAD_STATUS_META) as LeadStatus[]).filter(
    (status) => status !== 'rejected',
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', maxHeight: 460 }}>
      <Box sx={listFilterPanelBodySx}>
        {tab === 'active' && (
          <FilterGroup title="Status">
            {statusOptions.map((status) => (
              <Box key={status} sx={{ py: 0.375 }}>
                <CustomCheckbox
                  checked={filters.statuses.includes(status)}
                  onChange={() => onChange({ ...filters, statuses: toggled(filters.statuses, status) })}
                  label={LEAD_STATUS_META[status].label}
                />
              </Box>
            ))}
          </FilterGroup>
        )}

        <FilterGroup title="Source">
          {LEAD_SOURCES.map((source) => (
            <Box key={source} sx={{ py: 0.375 }}>
              <CustomCheckbox
                checked={filters.sources.includes(source)}
                onChange={() => onChange({ ...filters, sources: toggled(filters.sources, source) })}
                label={source}
              />
            </Box>
          ))}
        </FilterGroup>

        <FilterGroup title="Date submitted">
          {DATE_OPTIONS.map((option) => (
            <Box key={option.value} sx={{ py: 0.375 }}>
              <CustomRadio
                name="lead-date-submitted"
                label={option.label}
                value={option.value}
                checked={filters.date === option.value}
                onChange={() => onChange({ ...filters, date: option.value })}
              />
            </Box>
          ))}

          {filters.date === 'custom' && (
            // Stacked, not side by side: the panel is too narrow for two
            // MM-DD-YYYY fields in one row, and a half-shown date reads as
            // nothing picked. Scrolled into view because they sit at the
            // bottom of the panel's scroll area.
            <Box ref={(node: HTMLElement | null) => node?.scrollIntoView({ block: 'nearest' })} sx={{ display: 'grid', gap: 1, mt: 1 }}>
              <DatePickerField
                label="From"
                value={filters.from ? dayjs(filters.from) : null}
                maxDate={filters.to ? dayjs(filters.to) : undefined}
                onChange={(date) =>
                  onChange({ ...filters, from: date ? date.format('YYYY-MM-DD') : null })
                }
                fontSize="14px"
              />
              <DatePickerField
                label="To"
                value={filters.to ? dayjs(filters.to) : null}
                minDate={filters.from ? dayjs(filters.from) : undefined}
                onChange={(date) =>
                  onChange({ ...filters, to: date ? date.format('YYYY-MM-DD') : null })
                }
                fontSize="14px"
              />
            </Box>
          )}
        </FilterGroup>
      </Box>

      <Box sx={listFilterPanelFooterSx}>
        <CustomButton
          variant="text"
          size="sm"
          disabled={activeFilterCount(filters) === 0}
          onClick={() => onChange(EMPTY_LEAD_FILTERS)}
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
