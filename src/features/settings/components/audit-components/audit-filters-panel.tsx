import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import dayjs, { type Dayjs } from '../../../../lib/dayjs';
import {
  CustomButton,
  CustomCheckbox,
  CustomMultiAutoComplete,
  CustomRadio,
  DatePickerField,
  LookupDeniedHint,
} from '../../../../components/common';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { useSettingsAuditLogsEventsList } from '../../../../sdk/settings-audit';
import { usePatientSearch } from '../../../schedule/data/use-schedule-options';
import { useDraftFilters } from '../../../../hooks/use-draft-filters';
import { palette } from '../../../../theme/palette';
import {
  AUDIT_CATEGORY_OPTIONS,
  AUDIT_OUTCOME_OPTIONS,
  AUDIT_RANGE_OPTIONS,
  type AuditRange,
} from '../../constants/audit-constants/audit-constants';
import {
  activeAuditFilterCount,
  EMPTY_AUDIT_FILTERS,
  toggleAuditFilter,
  yearAfter,
  yearBefore,
  type AuditFilterGroup,
  type AuditFilters,
} from '../../hooks/audit-hooks/audit-use-log';

const ONE_YEAR_MESSAGE = 'Date range can be at most one year.';

export interface AuditFiltersPanelProps {
  filters: AuditFilters;
  /** The practice directory, as `{ value: uuid, label: name }`. */
  users: { value: string; label: string }[];
  onChange: (next: AuditFilters) => void;
  onDone: () => void;
}

/** A small uppercase heading over one filter control. */
function PickerGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Box sx={{ py: 1.5, borderBottom: `1px solid ${palette.divider}` }}>
      <Typography
        sx={{
          mb: 0.75,
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          color: palette.text.secondary,
        }}
      >
        {title}
      </Typography>
      {children}
    </Box>
  );
}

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
    <PickerGroup title={title}>
      {options.map((option) => (
        <Box key={option.value} sx={{ py: 0.375 }}>
          <CustomCheckbox
            checked={selected.includes(option.value)}
            onChange={() => onToggle(option.value)}
            label={option.label}
          />
        </Box>
      ))}
    </PickerGroup>
  );
}

/**
 * A date range, patient and event type as typeaheads (too many to tick), then
 * category, outcome and user as checkbox groups.
 *
 * The questions an audit is opened with — "when", "who", "what kind", "did it
 * work" — and checkboxes rather than dropdowns because the answer
 * is usually two of something, not one.
 */
export default function AuditFiltersPanel({ users, ...props }: AuditFiltersPanelProps) {
  const { filters, onChange, onDone } = useDraftFilters(props);
  const toggle = (group: AuditFilterGroup, value: string) =>
    onChange(toggleAuditFilter(filters, group, value));

  const setDate = (key: 'dateFrom' | 'dateTo', date: Dayjs | null) =>
    onChange({ ...filters, [key]: date?.isValid() ? date.format('YYYY-MM-DD') : '' });

  // Custom opens blank; switching range drops the picked dates (presets never read them).
  const setRange = (range: AuditRange) => {
    if (range !== filters.range) onChange({ ...filters, range, dateFrom: '', dateTo: '' });
  };

  const from = filters.dateFrom ? dayjs(filters.dateFrom) : null;
  const to = filters.dateTo ? dayjs(filters.dateTo) : null;

  const count = activeAuditFilterCount(filters);

  const [patientTerm, setPatientTerm] = useState('');
  const patients = usePatientSearch(useDebouncedValue(patientTerm, 300));
  const [eventTerm, setEventTerm] = useState('');
  const debouncedEventTerm = useDebouncedValue(eventTerm.trim(), 300);
  const events = useSettingsAuditLogsEventsList(debouncedEventTerm ? { search: debouncedEventTerm } : undefined);
  const eventOptions = (events.data?.data ?? []).map((event) => ({ key: event, value: event }));

  return (
    <Box sx={{ width: { xs: 260, sm: 300 }, px: 2, pb: 1.5, maxHeight: '70vh', overflowY: 'auto' }}>
      <PickerGroup title="Date Range">
        {AUDIT_RANGE_OPTIONS.map((option) => (
          <Box key={option.value} sx={{ py: 0.375 }}>
            <CustomRadio
              name="audit-date-range"
              value={option.value}
              label={option.label}
              checked={filters.range === option.value}
              onChange={() => setRange(option.value)}
            />
          </Box>
        ))}
        {/* Stacked, not side by side: the panel is too narrow for two
            MM-DD-YYYY fields in one row, and a half-shown date reads as
            nothing picked (see lead-filters-panel.tsx). Held to one year,
            the most the API reads. */}
        {filters.range === 'custom' && (
          <Box sx={{ display: 'grid', gap: 1, pt: 1 }}>
            <DatePickerField
              label="From"
              value={from}
              minDate={yearBefore(to ?? dayjs())}
              minDateMessage={ONE_YEAR_MESSAGE}
              maxDate={to ?? undefined}
              disableFuture
              onChange={(date) => setDate('dateFrom', date)}
              showClearIcon
            />
            <DatePickerField
              label="To"
              value={to}
              minDate={from ?? undefined}
              maxDate={from ? yearAfter(from) : undefined}
              maxDateMessage={ONE_YEAR_MESSAGE}
              disableFuture
              onChange={(date) => setDate('dateTo', date)}
              showClearIcon
            />
          </Box>
        )}
      </PickerGroup>
      <PickerGroup title="Patient">
        <CustomMultiAutoComplete
          ariaLabel="Patient"
          options={patients.options}
          value={filters.patients}
          loading={patients.loading}
          placeholder="Select"
          onChange={(picked) => onChange({ ...filters, patients: picked })}
          onInputChange={setPatientTerm}
          onLoadMore={patients.loadMore}
        />
        {patients.denied && <LookupDeniedHint thing="patient search" />}
      </PickerGroup>
      <PickerGroup title="Event Type">
        <CustomMultiAutoComplete
          ariaLabel="Event Type"
          options={eventOptions}
          value={filters.events}
          loading={events.isFetching}
          placeholder="Select"
          onChange={(picked) => onChange({ ...filters, events: picked })}
          onInputChange={setEventTerm}
        />
      </PickerGroup>
      <FilterGroup
        title="Category"
        options={AUDIT_CATEGORY_OPTIONS}
        selected={filters.categories}
        onToggle={(value) => toggle('categories', value)}
      />
      <FilterGroup
        title="Outcome"
        options={AUDIT_OUTCOME_OPTIONS}
        selected={filters.outcomes}
        onToggle={(value) => toggle('outcomes', value)}
      />
      <FilterGroup
        title="User"
        options={users}
        selected={filters.users}
        onToggle={(value) => toggle('users', value)}
      />

      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, pt: 1.5 }}>
        {/* Disabled when nothing is on, so the button never looks like it did
            something it didn't. */}
        <CustomButton
          variant="text"
          disabled={count === 0}
          onClick={() => onChange(EMPTY_AUDIT_FILTERS)}
        >
          Clear all
        </CustomButton>
        <CustomButton onClick={onDone}>Done</CustomButton>
      </Box>
    </Box>
  );
}
