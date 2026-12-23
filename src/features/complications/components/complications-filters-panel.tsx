import { Box } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import {
  CustomButton,
  CustomMultiSelect,
  DatePickerField,
  FilterGroup,
  listFilterPanelBodySx,
  listFilterPanelFooterSx,
} from '../../../components/common';
import { useDraftFilters } from '../../../hooks/use-draft-filters';
import { toIsoDate } from '../../../lib/formatters';
import type { ComplicationTypeEnum } from '../../../sdk/schemas';
import { useProviderOptions } from '../../schedule/data/use-schedule-options';
import { activeComplicationFilterCount, COMPLICATION_TYPE_META, EMPTY_COMPLICATION_FILTERS } from '../constants/complications-constants';
import type { ComplicationFilters } from '../types';

export interface ComplicationsFiltersPanelProps {
  filters: ComplicationFilters;
  onChange: (next: ComplicationFilters) => void;
  onDone: () => void;
}

const TYPE_OPTIONS = (Object.keys(COMPLICATION_TYPE_META) as ComplicationTypeEnum[]).map((k) => ({ key: k, value: COMPLICATION_TYPE_META[k].label }));

/** Date range, type, and the provider of rows mirrored from an encounter. */
export default function ComplicationsFiltersPanel(props: ComplicationsFiltersPanelProps) {
  const { filters, onChange, onDone } = useDraftFilters(props);
  const providers = useProviderOptions();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', maxHeight: 460 }}>
      <Box sx={listFilterPanelBodySx}>
        <FilterGroup title="Date range">
          {/* Stacked: side by side, two pickers with clear icons squeezed below their own width in the popover (KAN-1959). */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <DatePickerField label="From" value={filters.from ? dayjs(filters.from) : null} maxDate={filters.to ? dayjs(filters.to) : undefined} onChange={(date) => onChange({ ...filters, from: toIsoDate(date) })} showClearIcon />
            <DatePickerField label="To" value={filters.to ? dayjs(filters.to) : null} minDate={filters.from ? dayjs(filters.from) : undefined} onChange={(date) => onChange({ ...filters, to: toIsoDate(date) })} showClearIcon />
          </Box>
        </FilterGroup>
        <FilterGroup title="Complication type">
          <CustomMultiSelect placeholder="Select" options={TYPE_OPTIONS} value={filters.types} onChange={(next) => onChange({ ...filters, types: next as ComplicationTypeEnum[] })} />
        </FilterGroup>
        {/* "Provider", like the table's column (KAN-1959). */}
        <FilterGroup title="Provider">
          <CustomMultiSelect
            placeholder="Select" enableSearch value={filters.physicians}
            options={providers.options.map((o) => ({ key: o.value, value: o.label }))}
            onChange={(next) => onChange({ ...filters, physicians: next })}
          />
        </FilterGroup>
      </Box>
      <Box sx={listFilterPanelFooterSx}>
        <CustomButton variant="text" size="sm" disabled={activeComplicationFilterCount(filters) === 0} onClick={() => onChange(EMPTY_COMPLICATION_FILTERS)}>
          Clear
        </CustomButton>
        <CustomButton size="sm" onClick={onDone}>Apply</CustomButton>
      </Box>
    </Box>
  );
}
