import { useState, type ReactNode } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined';
import dayjs from '../../../lib/dayjs';
import { CustomButton, CustomLabel, CustomMultiSelect, DatePickerField } from '../../../components/common';
import { useDraftFilters } from '../../../hooks/use-draft-filters';
import { toIsoDate } from '../../../lib/formatters';
import type { SelectOption } from '../../../lib/select-options';
import { palette } from '../../../theme/palette';
import { clearedFilters, countPicked } from '../constants/filter-options';
import type { DateRange } from '../types';
import { pullTabSx } from './pull-tab';

export interface FilterField<K extends string> {
  key: K;
  label: string;
  placeholder: string;
  options: SelectOption[];
}

interface FilterPanelProps<K extends string> {
  fields: FilterField<K>[];
  filters: Record<K, string[]> & DateRange;
  /** `cleared` is set by Clear filters, so a caller drops any draft of its own instead of applying it. */
  onFilterChange: (next: Record<K, string[]> & DateRange, cleared?: boolean) => void;
  onClose: () => void;
  /** Above the fields — the Appointments tab's month grid. */
  top?: ReactNode;
  /** Label of a From / To pair under the fields; omitted, the rail has none. */
  dateLabel?: string;
  /** Something besides the selects that Clear resets (the Appointments tab's day). */
  canClear?: boolean;
}

const toMulti = (options: SelectOption[]) => options.map((o) => ({ key: o.value, value: o.label }));

/**
 * The scheduler's left filter rail (design), shared by its tabs: a header with the count of set filters, then one
 * multi-select per field, edited as a draft that Apply commits (Clear commits immediately). The page keeps it mounted
 * and only hides it, so collapsing drops picks that were never applied.
 */
export default function FilterPanel<K extends string>({ fields, filters, onFilterChange, onClose, top, dateLabel, canClear }: FilterPanelProps<K>) {
  const { filters: draft, onChange: setDraft, onDone: apply } = useDraftFilters({ filters, onChange: onFilterChange });
  const activeCount = countPicked(filters);
  // A date the picker refuses (02-30-2026) never reaches the draft, so Apply waits until it is fixed or cleared —
  // applying the rest would filter by a range nobody asked for (KAN-2016). Clear / collapse remount the pickers.
  const [invalid, setInvalid] = useState({ from: false, to: false });
  const [resetKey, setResetKey] = useState(0);
  // Checked here rather than as the pickers' min/max, which could only say "Invalid date.".
  const backwards = Boolean(draft.from && draft.to && draft.to < draft.from);
  const resetPickers = () => {
    setInvalid({ from: false, to: false });
    setResetKey((key) => key + 1);
  };
  // Every list the filters hold is emptied, not only the fields shown: a hidden one (Provider, for a provider's own
  // login) left out came back `undefined` and broke the URL writer. Anything else (the time zone) is kept.
  const empty = clearedFilters(filters);
  const clear = () => {
    setDraft(empty);
    onFilterChange(empty, true);
    resetPickers();
  };

  return (
    <Box sx={{ position: 'relative', width: '100%', height: '100%' }}>
      {/* Outside the scrolling panel, so it neither covers the fields nor scrolls away with them. */}
      <ButtonBase aria-label="Collapse filters" onClick={() => { setDraft(filters); resetPickers(); onClose(); }} disableRipple sx={pullTabSx}>
        <ChevronLeftIcon sx={{ fontSize: 16 }} />
      </ButtonBase>
      <Box
        sx={{
          width: '100%',
          height: '100%',
          backgroundColor: palette.solid.white,
          border: `1px solid ${palette.neutral['10']}`,
          borderRadius: '6px',
          display: 'flex',
          flexDirection: 'column',
          overflowY: 'auto',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, py: 1.5, borderBottom: `1px solid ${palette.stroke['02']}` }}>
          <FilterAltOutlinedIcon sx={{ fontSize: 18, color: palette.neutral['60'] }} />
          <Typography sx={{ fontSize: 15, fontWeight: 600, color: palette.text.primary }}>Filters</Typography>
          {activeCount > 0 && (
            <Box component="span" sx={{ minWidth: 20, height: 20, px: 0.5, borderRadius: '10px', bgcolor: palette.primary.main, color: palette.solid.white, fontSize: 11, fontWeight: 600, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
              {activeCount}
            </Box>
          )}
        </Box>

        <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {top}
          {fields.map((field) => (
            <Box key={field.key}>
              <CustomLabel label={field.label} />
              <CustomMultiSelect
                placeholder="Select"
                options={toMulti(field.options)}
                value={draft[field.key]}
                onChange={(values) => setDraft({ ...draft, [field.key]: values })}
                enableSearch={field.options.length > 8}
                bgWhite
              />
            </Box>
          ))}

          {dateLabel && (
            <Box>
              <CustomLabel label={dateLabel} />
              <Box key={resetKey} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <DatePickerField
                  label="From" value={draft.from ? dayjs(draft.from) : null} showClearIcon
                  onChange={(date) => setDraft({ ...draft, from: toIsoDate(date) })}
                  onError={(message) => setInvalid((now) => ({ ...now, from: Boolean(message) }))}
                />
                <DatePickerField
                  label="To" value={draft.to ? dayjs(draft.to) : null} showClearIcon
                  hasError={backwards}
                  errorMessage="From date must be on or before To date."
                  onChange={(date) => setDraft({ ...draft, to: toIsoDate(date) })}
                  onError={(message) => setInvalid((now) => ({ ...now, to: Boolean(message) }))}
                />
              </Box>
            </Box>
          )}

          {/* CustomButton is <div><button/></div>: on phones the two share the row equally. */}
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              '& > div': { flex: { xs: '1 1 0', sm: '0 0 auto' }, display: 'flex' },
              '& button': { width: { xs: '100%', sm: 'auto' } },
            }}
          >
            <CustomButton variant="outline" size="sm" disabled={activeCount === 0 && !canClear} onClick={clear}>
              Clear filters
            </CustomButton>
            {/* Apply also folds the panel, so the filtered list is in full view (KAN-1830). */}
            <CustomButton size="sm" disabled={invalid.from || invalid.to || backwards} onClick={() => { apply(); onClose(); }}>
              Apply
            </CustomButton>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
