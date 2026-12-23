import { Box } from '@mui/material';
import {
  CustomButton,
  CustomMultiSelect,
  FilterGroup,
  listFilterPanelBodySx,
  listFilterPanelFooterSx,
} from '../../../components/common';
import { useDraftFilters } from '../../../hooks/use-draft-filters';
import { useProviderOptions } from '../../schedule/data/use-schedule-options';
import {
  activeRecallFilterCount,
  EMPTY_RECALL_FILTERS,
  RECALL_STATUS_META,
  RECALL_UNIT_OPTIONS,
} from '../constants/tasks-constants';
import type { RecallFilters } from '../types';
import type { RecallDisplayStatusEnum } from '../../../sdk/schemas';

export interface RecallFiltersPanelProps {
  filters: RecallFilters;
  onChange: (next: RecallFilters) => void;
  onDone: () => void;
}

export default function RecallFiltersPanel(props: RecallFiltersPanelProps) {
  const { filters, onChange, onDone } = useDraftFilters(props);
  const providers = useProviderOptions();
  const statuses = (Object.keys(RECALL_STATUS_META) as RecallDisplayStatusEnum[]).map((k) => ({ key: k, value: RECALL_STATUS_META[k].label }));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', maxHeight: 460 }}>
      <Box sx={listFilterPanelBodySx}>
        <FilterGroup title="Provider">
          <CustomMultiSelect placeholder="Select" enableSearch options={providers.options.map((o) => ({ key: o.value, value: o.label }))} value={filters.providers} onChange={(next) => onChange({ ...filters, providers: next })} />
        </FilterGroup>
        <FilterGroup title="Location">
          <CustomMultiSelect placeholder="Select" options={RECALL_UNIT_OPTIONS} value={filters.businessUnits} onChange={(next) => onChange({ ...filters, businessUnits: next as typeof filters.businessUnits })} />
        </FilterGroup>
        <FilterGroup title="Status">
          <CustomMultiSelect placeholder="Select" options={statuses} value={filters.statuses} onChange={(next) => onChange({ ...filters, statuses: next as RecallDisplayStatusEnum[] })} />
        </FilterGroup>
      </Box>
      <Box sx={listFilterPanelFooterSx}>
        <CustomButton variant="text" size="sm" disabled={activeRecallFilterCount(filters) === 0} onClick={() => onChange(EMPTY_RECALL_FILTERS)}>
          Clear
        </CustomButton>
        <CustomButton size="sm" onClick={onDone}>Apply</CustomButton>
      </Box>
    </Box>
  );
}
