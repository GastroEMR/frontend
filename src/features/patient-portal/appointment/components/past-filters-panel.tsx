import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import dayjs from '../../../../lib/dayjs';
import { CustomButton, CustomCheckbox, DatePickerField } from '../../../../components/common';
import { useDraftFilters } from '../../../../hooks/use-draft-filters';
import { toIsoDate } from '../../../../lib/formatters';
import { usePatientPortalAppointmentsPastStatusesList } from '../../../../sdk/patient-portal-appointments';
import { palette } from '../../../../theme/palette';
import { usePastFilterOptions, type PastPanelFilters } from '../hooks/use-portal-appointments';

const toggled = (list: string[], value: string) =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

/** One group under a small heading, as the EHR's Patients filter panel has. */
function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Box sx={{ py: 1.5, borderBottom: `1px solid ${palette.divider}`, '&:last-of-type': { borderBottom: 'none' } }}>
      <Typography sx={{ mb: 0.75, fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: palette.text.secondary }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

type ListKey = 'providers' | 'appointmentTypes' | 'statuses';

/** Provider, appointment type, status and visit-date range for Past Appointment. Nothing applies until Done; closing discards the draft. */
export default function PastFiltersPanel(props: { filters: PastPanelFilters; onChange: (next: PastPanelFilters) => void; onDone: () => void }) {
  const { filters, onChange, onDone } = useDraftFilters(props);
  // The statuses the patient's past visits are actually in, named as the list names them, so every status in the
  // table can be filtered by the same words and none the patient never sees is offered (KAN-2051 / KAN-2052).
  const statuses = usePatientPortalAppointmentsPastStatusesList().data?.data ?? [];
  const options = usePastFilterOptions();
  // A date the picker refuses (02/30/2026) never reaches the draft, so Done waits until it is fixed or cleared —
  // applying the rest would show a range the patient did not ask for (KAN-2053). Clear remounts the pickers.
  const [invalid, setInvalid] = useState({ from: false, to: false });
  const [resetKey, setResetKey] = useState(0);
  // Checked here rather than as the pickers' min/max, which could only say "Invalid date." (KAN-2055).
  const backwards = Boolean(filters.dateFrom && filters.dateTo && filters.dateTo < filters.dateFrom);
  const clear = () => {
    onChange({ statuses: [], providers: [], appointmentTypes: [], dateFrom: '', dateTo: '' });
    setInvalid({ from: false, to: false });
    setResetKey((key) => key + 1);
  };

  // KAN-2054: only the patient's own providers / visit types; a group with none is left out.
  const checklist = (title: string, key: ListKey, items: { value: string; label: string }[]) => items.length > 0 && (
    <FilterGroup title={title}>
      {items.map((o) => (
        <Box key={o.value} sx={{ py: 0.375 }}>
          <CustomCheckbox
            label={o.label}
            checked={filters[key].includes(o.value)}
            onChange={() => onChange({ ...filters, [key]: toggled(filters[key], o.value) })}
          />
        </Box>
      ))}
    </FilterGroup>
  );
  const asItems = (list: { uuid: string; name: string }[]) => list.map((o) => ({ value: o.uuid, label: o.name }));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', maxHeight: 460 }}>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 2 }}>
        {checklist('Appointment Type', 'appointmentTypes', asItems(options.appointmentTypes))}
        {checklist('Provider', 'providers', asItems(options.providers))}
        {checklist('Status', 'statuses', asItems(statuses))}
        <FilterGroup title="Visit Date">
          <Box key={resetKey} sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 0.5 }}>
            <DatePickerField
              label="From Date" disableFuture fontSize="14px"
              value={filters.dateFrom ? dayjs(filters.dateFrom) : null}
              onChange={(date) => onChange({ ...filters, dateFrom: toIsoDate(date) })}
              onError={(message) => setInvalid((now) => ({ ...now, from: Boolean(message) }))}
            />
            <DatePickerField
              label="To Date" disableFuture fontSize="14px"
              value={filters.dateTo ? dayjs(filters.dateTo) : null}
              hasError={backwards}
              errorMessage="From Date must be on or before To Date."
              onChange={(date) => onChange({ ...filters, dateTo: toIsoDate(date) })}
              onError={(message) => setInvalid((now) => ({ ...now, to: Boolean(message) }))}
            />
          </Box>
        </FilterGroup>
      </Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 2, py: 1.25, borderTop: `1px solid ${palette.divider}`, backgroundColor: palette.background.default }}>
        <CustomButton variant="outline" size="sm" onClick={clear}>Clear</CustomButton>
        <CustomButton size="sm" onClick={onDone} disabled={invalid.from || invalid.to || backwards}>Done</CustomButton>
      </Box>
    </Box>
  );
}
