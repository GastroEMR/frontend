import type { ReactNode } from 'react';
import { Box } from '@mui/material';
import {
  CustomButton,
  CustomLabel,
  CustomRadio,
  CustomSelect,
  DatePickerField,
  FilterGroup,
  listFilterPanelBodySx,
  listFilterPanelFooterSx,
} from '../../../../components/common';
import { useDraftFilters } from '../../../../hooks/use-draft-filters';
import { PERIODS } from '../../constants/time-report-constants/time-report-constants';
import {
  activeFilterCount,
  EMPTY_REPORT_FILTERS,
  type Employee,
  type ReportFilters,
} from '../../hooks/time-report-hooks/use-time-report';

interface Props<F extends ReportFilters> {
  filters: F;
  onChange: (next: Partial<F>) => void;
  employees: Employee[];
  showEmployee: boolean;
  onDone: () => void;
  /** More groups under Employee — the Time Exceptions report's type and status. */
  renderExtra?: (filters: F, onChange: (patch: Partial<F>) => void) => ReactNode;
  /** What Clear resets to, and what counts as answered (defaults: the Time Report's). */
  emptyFilters?: Partial<F>;
  countActive?: (filters: F) => number;
}

/**
 * Date range and Employee, behind the toolbar's Filters button.
 *
 * The presets are shown as their answers rather than folded into a dropdown —
 * the same shape the leads panel uses. Employee stays a searchable select: a
 * practice has more names than a panel can list.
 */
export default function TimeReportFiltersPanel<F extends ReportFilters>({
  employees,
  showEmployee,
  renderExtra,
  emptyFilters = EMPTY_REPORT_FILTERS as Partial<F>,
  countActive = activeFilterCount,
  ...props
}: Props<F>) {
  const { filters, onChange: setDraft, onDone } = useDraftFilters<F>(props);
  // The date range and employee are every report's; `renderExtra` patches its own fields.
  const onChange = (patch: Partial<ReportFilters>) => setDraft((d) => ({ ...d, ...patch }));
  const onExtraChange = (patch: Partial<F>) => setDraft((d) => ({ ...d, ...patch }));
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', maxHeight: 460 }}>
      <Box sx={listFilterPanelBodySx}>
        <FilterGroup title="Date range">
          {PERIODS.map((option) => (
            <Box key={option.value} sx={{ py: 0.375 }}>
              <CustomRadio
                name="time-report-period"
                label={option.label}
                value={option.value}
                checked={filters.period === option.value}
                onChange={() => onChange({ period: option.value })}
              />
            </Box>
          ))}

          {/* Stacked, not side by side: `MM-DD-YYYY` plus a calendar icon does
              not fit half of a 320px panel, and a clipped date is worse than a
              second line. */}
          {filters.period === 'custom' && (
            <Box sx={{ display: 'grid', gap: 1, mt: 1 }}>
              <Box sx={{ minWidth: 0 }}>
                <CustomLabel label="Start Date" />
                <DatePickerField
                  value={filters.from}
                  maxDate={filters.to ?? undefined}
                  onChange={(date) => date && onChange({ from: date })}
                  showClearIcon={false}
                  fontSize="14px"
                />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <CustomLabel label="End Date" />
                <DatePickerField
                  value={filters.to}
                  minDate={filters.from ?? undefined}
                  onChange={(date) => date && onChange({ to: date })}
                  showClearIcon={false}
                  fontSize="14px"
                />
              </Box>
            </Box>
          )}
        </FilterGroup>

        {showEmployee && (
          <FilterGroup title="Employee">
            <CustomSelect
              name="employee"
              placeholder="Select"
              value={filters.employee ?? ''}
              enableDeselect
              bgWhite
              searchable
              items={employees.map((row) => ({ value: row.uuid, label: row.name }))}
              onChange={(event) => onChange({ employee: event.target.value || null })}
            />
          </FilterGroup>
        )}
        {renderExtra?.(filters, onExtraChange)}
      </Box>

      <Box sx={listFilterPanelFooterSx}>
        <CustomButton
          variant="text"
          size="sm"
          disabled={countActive(filters) === 0}
          onClick={() => onExtraChange(emptyFilters)}
        >
          Clear
        </CustomButton>
        {/* A custom range needs both ends before it can apply — they start blank. */}
        <CustomButton
          size="sm"
          disabled={filters.period === 'custom' && !(filters.from && filters.to)}
          onClick={onDone}
        >
          Done
        </CustomButton>
      </Box>
    </Box>
  );
}
