import { Box, Typography } from '@mui/material';
import dayjs from '../../../../lib/dayjs';
import {
  CustomButton,
  CustomCheckbox,
  CustomInput,
  CustomMultiAutoComplete,
  DatePickerField,
} from '../../../../components/common';
import { useDraftFilters } from '../../../../hooks/use-draft-filters';
import { usePayerMultiPick } from '../../../../hooks/use-payer-search';
import { palette } from '../../../../theme/palette';
import { PATIENT_STATUS_OPTIONS } from '../../constants/patient-add-constants';
import { COVERAGE_OPTIONS, INSURANCE_OPTIONS, PORTAL_STATUS_OPTIONS } from '../../constants/patient-directory-constants';
import { EMPTY_PATIENT_FILTERS, activeFilterCount } from '../../hooks/use-patients-table';
import type { PatientFilters, PatientStatus } from '../../types';
import { filterFieldSx } from './patient-directory-styles';
import { toIsoDate } from '../../../../lib/formatters';

export interface PatientDirectoryFiltersPanelProps {
  filters: PatientFilters;
  onChange: (next: PatientFilters) => void;
  onDone: () => void;
}

/** One group of options under a small heading, as the leads panel has. */
function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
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

const toggled = <T,>(list: T[], value: T): T[] =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

/**
 * Checkbox groups, the last-appointment range, then the "find a patient" block. Nothing applies until
 * `Done`; closing the popover discards the draft.
 */
export default function PatientDirectoryFiltersPanel(props: PatientDirectoryFiltersPanelProps) {
  const { filters, onChange, onDone } = useDraftFilters(props);
  const payerPick = usePayerMultiPick(filters.payers, (payers) => onChange({ ...filters, payers }));
  const insuredOnly = filters.insurance.length === 1 && filters.insurance[0] === 'Insured';
  const checkboxes = <T extends string>(options: readonly T[], key: 'statuses' | 'insurance' | 'coverage' | 'portal') =>
    options.map((option) => (
      <Box key={option} sx={{ py: 0.375 }}>
        <CustomCheckbox
          checked={(filters[key] as string[]).includes(option)}
          onChange={() => onChange({ ...filters, [key]: toggled(filters[key] as string[], option) })}
          label={option}
        />
      </Box>
    ));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', maxHeight: 460 }}>
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          px: 2,
          '& > *:last-of-type': { borderBottom: 'none' },
        }}
      >
        <FilterGroup title="Status">
          {checkboxes(PATIENT_STATUS_OPTIONS as PatientStatus[], 'statuses')}
        </FilterGroup>
        <FilterGroup title="Insurance">
          {checkboxes(INSURANCE_OPTIONS, 'insurance')}
          {insuredOnly && (
            <Box sx={{ ...filterFieldSx, pt: 1 }}>
              <CustomMultiAutoComplete {...payerPick} placeholder="Select" ariaLabel="Insurance Carrier" />
            </Box>
          )}
        </FilterGroup>
        <FilterGroup title="Coverage">{checkboxes(COVERAGE_OPTIONS, 'coverage')}</FilterGroup>
        <FilterGroup title="Patient Portal">{checkboxes(PORTAL_STATUS_OPTIONS, 'portal')}</FilterGroup>
        <FilterGroup title="Last Appointment">
          <Box sx={filterFieldSx}>
            <DatePickerField
              label="From Date"
              value={filters.lastAppointmentFrom ? dayjs(filters.lastAppointmentFrom) : null}
              disableFuture
              maxDate={filters.lastAppointmentTo ? dayjs(filters.lastAppointmentTo) : undefined}
              onChange={(date) => onChange({ ...filters, lastAppointmentFrom: toIsoDate(date) })}
              fontSize="14px"
            />
            <DatePickerField
              label="To Date"
              value={filters.lastAppointmentTo ? dayjs(filters.lastAppointmentTo) : null}
              disableFuture
              minDate={filters.lastAppointmentFrom ? dayjs(filters.lastAppointmentFrom) : undefined}
              onChange={(date) => onChange({ ...filters, lastAppointmentTo: toIsoDate(date) })}
              fontSize="14px"
            />
          </Box>
        </FilterGroup>

        <FilterGroup title="Find a patient">
          <Box sx={filterFieldSx}>
            <CustomInput
              name="patient-filter-name"
              placeholder="Patient Name"
              value={filters.name}
              onChange={(event) => onChange({ ...filters, name: event.target.value })}
            />
            <CustomInput
              name="patient-filter-mrn"
              placeholder="MRN"
              value={filters.mrn}
              isNumeric
              onChange={(event) => onChange({ ...filters, mrn: event.target.value })}
            />
            {/* The picker displays DATE_FORMAT for free; state keeps the wire's ISO. */}
            <DatePickerField
              label="Date of Birth"
              value={filters.dob ? dayjs(filters.dob) : null}
              disableFuture
              onChange={(date) => onChange({ ...filters, dob: toIsoDate(date) })}
              fontSize="14px"
            />
          </Box>
        </FilterGroup>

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
          disabled={activeFilterCount(filters) === 0}
          onClick={() => onChange(EMPTY_PATIENT_FILTERS)}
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
