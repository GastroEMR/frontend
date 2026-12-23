import { useState, type ReactNode } from 'react';
import { useQueries } from '@tanstack/react-query';
import { createPortal } from 'react-dom';
import { Badge, Box, Popover } from '@mui/material';
// An SVG: `filter_alt` is missing from the webfont subset (see complications-page).
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined';
import {
  CustomButton,
  CustomMultiAutoComplete,
  CustomMultiSelect,
  CustomSearchFilter,
  DatePickerField,
  FilterGroup,
  listFilterPanelBodySx,
  listFilterPanelFooterSx,
  listFilterPopoverPaperSx,
} from '../../../components/common';
import { useDraftFilters } from '../../../hooks/use-draft-filters';
import { usePayerMultiPick } from '../../../hooks/use-payer-search';
import dayjs from '../../../lib/dayjs';
import { getPatientsRetrieveQueryOptions } from '../../../sdk/patients';
import { usePatientPick } from '../hooks/use-invoices';
import type { BillingFilters } from './billing-format';

/**
 * Puts a tab's controls in the page header, right of the tab strip.
 *
 * Which buttons belong there depends on the tab and on what it has ticked, so
 * the tab renders them; the page only owns the slot (`actionsEl`).
 */
export function BillingToolbar({ el, children }: { el: HTMLElement | null; children: ReactNode }) {
  return el ? createPortal(children, el) : null;
}

/** `initialValue`: the search the box reopens with (one kept in the URL), so the box shows what the list is filtered by. */
export function BillingSearch({ onSearch, initialValue, placeholder = 'Search' }: { onSearch: (text: string) => void; initialValue?: string; placeholder?: string }) {
  return (
    <CustomSearchFilter
      textData={{ placeholder }}
      onSearch={onSearch}
      initialValue={initialValue}
      hasStartSearchIcon
      width={{ xs: '100%', sm: '260px' }}
    />
  );
}

/** The tab's batch verb: disabled until something is ticked, then it counts them. */
export function BulkButton({ label, count, onClick, loading, disabled }: { label: string; count: number; onClick: () => void; loading?: boolean; disabled?: boolean }) {
  return (
    <CustomButton disabled={disabled || count === 0} onClick={onClick} loading={loading}>
      {count ? `${label} (${count})` : label}
    </CustomButton>
  );
}

export interface FilterSpec {
  key: string;
  label: string;
  /**
   * A plain string is its own label; `{key, value}` when the API takes an id (`key`) and people read a name (`value`).
   * `'payers'` / `'patients'`: the payer master / the patients by uuid, searched as typed — too many to list.
   * `'dates'`: a From / To pair, held as `[from, to]` (`YYYY-MM-DD`, either may be empty).
   */
  options: (string | { key: string; value: string })[] | 'payers' | 'patients' | 'dates';
}

function PayerFilter({ value, onChange }: { value: string[]; onChange: (uuids: string[]) => void }) {
  return <CustomMultiAutoComplete {...usePayerMultiPick(value, onChange)} placeholder="Select" ariaLabel="Payer" />;
}

function PatientFilter({ value, onChange }: { value: string[]; onChange: (uuids: string[]) => void }) {
  const [search, setSearch] = useState('');
  const { options, loading } = usePatientPick(search);
  // A pick keeps its name after the search moves on.
  const picked = useQueries({ queries: value.map((uuid) => getPatientsRetrieveQueryOptions(uuid)) });
  const nameOf = (uuid: string) => {
    const patient = picked.find((query) => query.data?.data.uuid === uuid)?.data?.data;
    return options.find((o) => o.key === uuid)?.value ?? (patient ? `${patient.first_name} ${patient.last_name} — MRN ${patient.mrn}` : '');
  };
  return (
    <CustomMultiAutoComplete
      options={options}
      loading={loading}
      onInputChange={setSearch}
      value={value.map((key) => ({ key, value: nameOf(key) }))}
      onChange={(next) => onChange(next.map((option) => option.key))}
      placeholder="Select"
      ariaLabel="Patient"
    />
  );
}

/**
 * From / To; both empty clears the question. A date the field refuses (To before From, a future day) never
 * reaches the draft, so the range tells the panel (`onInvalid`) and Apply waits — the list is never filtered by
 * half a range the box does not show.
 */
function DateRangeFilter({ value, onChange, onInvalid }: { value: string[]; onChange: (range: string[]) => void; onInvalid: (invalid: boolean) => void }) {
  const [from = '', to = ''] = value;
  const [errors, setErrors] = useState({ from: false, to: false });
  const set = (next: [string, string]) => onChange(next[0] || next[1] ? next : []);
  const day = (text: string) => (text ? dayjs(text) : null);
  const report = (side: 'from' | 'to') => (message: string | null) => {
    const next = { ...errors, [side]: !!message };
    setErrors(next);
    onInvalid(next.from || next.to);
  };
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
      <DatePickerField label="From" value={day(from)} maxDate={day(to) ?? undefined} disableFuture
        maxDateMessage="From date must be on or before the To date." onError={report('from')}
        onChange={(date) => set([date?.isValid() ? date.format('YYYY-MM-DD') : '', to])} />
      <DatePickerField label="To" value={day(to)} minDate={day(from) ?? undefined} disableFuture
        minDateMessage="To date must be on or after the From date." onError={report('to')}
        onChange={(date) => set([from, date?.isValid() ? date.format('YYYY-MM-DD') : ''])} />
    </Box>
  );
}

/** The funnel: one multi-select per question the tab can be narrowed by. */
export function BillingFilterButton({ specs, value, onChange, clearApplies, iconOnly }: {
  specs: FilterSpec[];
  value: BillingFilters;
  onChange: (next: BillingFilters) => void;
  /** Clear takes effect on the list at once, without pressing Apply. */
  clearApplies?: boolean;
  /** Just the funnel, no "Filters" text (the tooltip says it). */
  iconOnly?: boolean;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const count = Object.values(value).filter((picked) => picked.length).length;

  return (
    <>
      <Badge badgeContent={count} color="primary" invisible={count === 0} sx={{ '& .MuiBadge-badge': { fontSize: 10, height: 16, minWidth: 16 } }}>
        <CustomButton
          variant="outline"
          icon={<FilterAltOutlinedIcon sx={{ fontSize: 18 }} />}
          onClick={(e) => setAnchor(e.currentTarget)}
          aria-label={count ? `Filters, ${count} applied` : 'Filters'}
          tooltip={iconOnly ? 'Filters' : undefined}
        >
          {iconOnly ? undefined : 'Filters'}
        </CustomButton>
      </Badge>
      <Popover
        open={anchor !== null}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: listFilterPopoverPaperSx } }}
      >
        <FilterPanel specs={specs} filters={value} onChange={onChange} onDone={() => setAnchor(null)} clearApplies={clearApplies} />
      </Popover>
    </>
  );
}

function FilterPanel(props: { specs: FilterSpec[]; filters: BillingFilters; onChange: (next: BillingFilters) => void; onDone: () => void; clearApplies?: boolean }) {
  const { filters, onChange, onDone } = useDraftFilters(props);
  // Date ranges whose box holds a date it refused: Apply waits until they are fixed or cleared.
  const [invalid, setInvalid] = useState<Record<string, boolean>>({});
  const blocked = Object.values(invalid).some(Boolean);
  // Clear remounts the fields: a refused date is only text in its box, never in the draft, so emptying the draft alone would leave it.
  const [round, setRound] = useState(0);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', maxHeight: 460 }}>
      <Box key={round} sx={listFilterPanelBodySx}>
        {props.specs.map((spec) => (
          <FilterGroup key={spec.key} title={spec.label}>
            {spec.options === 'payers' ? (
              <PayerFilter value={filters[spec.key] ?? []} onChange={(next) => onChange({ ...filters, [spec.key]: next })} />
            ) : spec.options === 'patients' ? (
              <PatientFilter value={filters[spec.key] ?? []} onChange={(next) => onChange({ ...filters, [spec.key]: next })} />
            ) : spec.options === 'dates' ? (
              <DateRangeFilter value={filters[spec.key] ?? []} onChange={(next) => onChange({ ...filters, [spec.key]: next })}
                onInvalid={(bad) => setInvalid((now) => ({ ...now, [spec.key]: bad }))} />
            ) : (
              <CustomMultiSelect
                placeholder="Select"
                options={spec.options.map((option) => (typeof option === 'string' ? { key: option, value: option } : option))}
                value={filters[spec.key] ?? []}
                onChange={(next) => onChange({ ...filters, [spec.key]: next })}
              />
            )}
          </FilterGroup>
        ))}
      </Box>
      <Box sx={listFilterPanelFooterSx}>
        <CustomButton variant="text" size="sm" disabled={!blocked && !Object.values(filters).some((v) => v.length)} onClick={() => { onChange({}); setInvalid({}); setRound((n) => n + 1); if (props.clearApplies) props.onChange({}); }}>
          Clear
        </CustomButton>
        <CustomButton size="sm" disabled={blocked} onClick={onDone}>Apply</CustomButton>
      </Box>
    </Box>
  );
}
