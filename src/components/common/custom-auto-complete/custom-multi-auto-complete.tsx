import { Autocomplete, Box, Checkbox, Chip, CircularProgress, TextField, Tooltip, Typography } from '@mui/material';
import { useState, type UIEvent } from 'react';
import SearchIcon from '@mui/icons-material/Search';
import StarIcon from '@mui/icons-material/Star';
import { palette } from '../../../theme/palette';
import { LOAD_MORE_EDGE, type AutoCompleteOption } from './custom-auto-complete';

export interface CustomMultiAutoCompleteProps {
  options: AutoCompleteOption[];
  /** The picked options themselves, so a pick stays labelled after the search that found it is gone. */
  value: AutoCompleteOption[];
  onChange: (picked: AutoCompleteOption[]) => void;
  /** Fired as the user types — the caller runs the search. */
  onInputChange: (text: string) => void;
  loading?: boolean;
  placeholder?: string;
  disabled?: boolean;
  hasError?: boolean;
  errorMessage?: string;
  ariaLabel?: string;
  /** Paged searches: asked for the next page as the list nears its end. */
  onLoadMore?: () => void;
  /** One line, whatever is picked: the first pick as a chip, then "+N" — for a search beside a table that lists the picks. */
  compact?: boolean;
  /** At most `max` picks: once reached, the rest of the list is greyed out and says `message` on hover. */
  limit?: { max: number; message: string };
  /** Highlight the first row as the user types, so Enter picks it. Only for lists filtered on the screen. */
  autoHighlight?: boolean;
}

/** `CustomAutoComplete`'s many-picks sibling: same server-driven search, a ticked list like `CustomMultiSelect`, chips for the picks. */
export default function CustomMultiAutoComplete({
  options,
  value,
  onChange,
  onInputChange,
  loading = false,
  placeholder = 'Select',
  disabled = false,
  hasError = false,
  errorMessage,
  ariaLabel,
  onLoadMore,
  compact = false,
  limit,
  autoHighlight = false,
}: CustomMultiAutoCompleteProps) {
  const full = !!limit && value.length >= limit.max;
  // Compact: while something is typed the summary steps aside, so the search text has the whole box.
  const [typed, setTyped] = useState('');
  // MUI empties the typed text whenever `value` is a new array, and callers rebuild theirs on every render
  // (each keystroke re-renders them), so typing never stuck (KAN-1900, KAN-2017). Same picks → same array.
  const [picks, setPicks] = useState(value);
  const samePicks = picks.length === value.length && picks.every((o, i) => o.key === value[i].key && o.value === value[i].value && o.chip === value[i].chip);
  if (!samePicks) setPicks(value);
  return (
    <Box>
      <Autocomplete
        multiple
        options={options}
        value={samePicks ? picks : value}
        disabled={disabled}
        loading={loading}
        filterOptions={(x) => x}
        disableCloseOnSelect
        autoHighlight={autoHighlight}
        // Chips: the short form when there is one. Rows render themselves below, so the list is unaffected.
        getOptionLabel={(option) => option.chip ?? option.value}
        isOptionEqualToValue={(a, b) => a.key === b.key}
        onChange={(event, next, reason) => {
          // Enter adds the highlighted row, never removes one: on a row already picked MUI's Enter unticks it,
          // so typing a picked code then Enter silently dropped it (KAN-2017). A click or Backspace still removes.
          if (autoHighlight && reason === 'removeOption' && 'key' in event && event.key === 'Enter') return;
          onChange(next);
        }}
        onInputChange={(_, text, reason) => {
          setTyped(text);
          if (reason === 'input') onInputChange(text);
          // MUI empties the box after a pick, on blur and on clear: the search goes with it, or the
          // list keeps the last search's rows under an empty box (KAN-1976).
          else if (text === '') onInputChange('');
        }}
        noOptionsText="No matches"
        size="small"
        slotProps={{
          chip: { size: 'small' },
          listbox: {
            // A page that fits without a scrollbar can never be scrolled to its end: ask for the next one straight away.
            ref: (list: HTMLElement | null) => {
              if (list && onLoadMore && list.scrollHeight - list.clientHeight < LOAD_MORE_EDGE) onLoadMore();
            },
            onScroll: (event: UIEvent<HTMLElement>) => {
              const list = event.currentTarget;
              if (onLoadMore && list.scrollHeight - list.scrollTop - list.clientHeight < LOAD_MORE_EDGE) onLoadMore();
            },
          },
        }}
        renderTags={compact ? (picked, getTagProps) => picked.length && !typed ? (
          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, flexShrink: 0, maxWidth: '50%' }}>
            {(() => { const { key, ...chip } = getTagProps({ index: 0 }); return <Chip key={key} {...chip} size="small" label={picked[0].chip ?? picked[0].value} sx={{ maxWidth: '100%' }} />; })()}
            {picked.length > 1 && (
              <Typography component="span" sx={{ fontSize: 13, fontWeight: 600, color: palette.text.secondary, whiteSpace: 'nowrap' }}>
                +{picked.length - 1}
              </Typography>
            )}
          </Box>
        ) : null : undefined}
        renderOption={(props, option, { selected }) => {
          // Not MUI's disabled option: that turns the pointer off, and the tooltip saying why could never open.
          const blocked = full && !selected;
          const row = (
            <li
              {...props}
              key={option.key}
              aria-disabled={blocked || undefined}
              onClick={blocked ? undefined : props.onClick}
              style={{ padding: 0, ...(blocked && { opacity: 0.5, cursor: 'not-allowed' }) }}
            >
              <Checkbox checked={selected} disabled={blocked} size="small" />
              <Typography sx={{ fontSize: 14, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {option.value}
              </Typography>
              {option.favorite && <StarIcon sx={{ fontSize: 16, color: palette.warning['50'], mx: 1, flexShrink: 0 }} />}
            </li>
          );
          return blocked && limit ? <Tooltip key={option.key} title={limit.message} placement="left">{row}</Tooltip> : row;
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            placeholder={placeholder}
            error={hasError}
            inputProps={{ ...params.inputProps, 'aria-label': ariaLabel }}
            InputProps={{
              ...params.InputProps,
              startAdornment: (
                <>
                  <SearchIcon sx={{ fontSize: 18, color: palette.neutral['40'], ml: 0.5 }} />
                  {params.InputProps.startAdornment}
                </>
              ),
              endAdornment: (
                <>
                  {loading ? <CircularProgress size={16} /> : null}
                  {params.InputProps.endAdornment}
                </>
              ),
            }}
            sx={{
              '& .MuiOutlinedInput-root': {
                backgroundColor: palette.solid.white,
                borderRadius: '8px',
                fontSize: 14,
                minHeight: 40,
                // Three rows of chips, then scroll — the field never grows past its neighbours.
                maxHeight: 96,
                overflowY: 'auto',
                alignItems: 'flex-start',
                // Compact: always one line, the typed text beside the chip.
                ...(compact && {
                  height: 40, maxHeight: 40, flexWrap: 'nowrap', overflow: 'hidden', alignItems: 'center',
                  '& .MuiAutocomplete-input': { minWidth: '72px !important', flexGrow: 1 },
                }),
              },
              '& .MuiOutlinedInput-notchedOutline': { borderColor: hasError ? palette.negative.main : palette.neutral['10'] },
            }}
          />
        )}
      />
      {hasError && errorMessage && (
        <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.negative.main }}>{errorMessage}</Typography>
      )}
    </Box>
  );
}
